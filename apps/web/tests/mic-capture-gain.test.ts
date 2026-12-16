/**
 * J-154…J-159 — live capture gain into STT bytes (PCM WAV, not AAC).
 * J-159: rewrite — AudioWorklet-first + silent MSD sink; ScriptProcessor
 * must write outputBuffer (the .475 hole).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  MIC_CAPTURE_GAIN_MAX,
  MIC_PCM_KEEPALIVE_GAIN,
  MIC_PCM_WORKLET_NAME,
  captureGainForPeak,
} from '../lib/mic-capture-gain';
import { STT_GAIN_TARGET_PEAK, STT_SILENCE_PEAK } from '../lib/speech-to-text';

describe('J-154/J-155 captureGainForPeak', () => {
  it('boosts the owner quiet peak 0.012 toward −3 dBFS, capped', () => {
    const g = captureGainForPeak(0.012);
    expect(g).toBeGreaterThan(1);
    expect(g).toBeLessThanOrEqual(MIC_CAPTURE_GAIN_MAX);
    expect(g).toBeCloseTo(Math.min(MIC_CAPTURE_GAIN_MAX, STT_GAIN_TARGET_PEAK / 0.012), 5);
    expect(0.012 * g).toBeLessThanOrEqual(STT_GAIN_TARGET_PEAK + 1e-6);
  });

  it('leaves true silence and already-loud speech alone', () => {
    expect(captureGainForPeak(0)).toBe(1);
    expect(captureGainForPeak(STT_SILENCE_PEAK / 2)).toBe(1);
    expect(captureGainForPeak(0.5)).toBe(1);
  });
});

describe('J-159 PCM capture model — one truth for STT bytes', () => {
  const root = join(__dirname, '..');
  const src = () => readFileSync(join(root, 'lib/mic-capture-gain.ts'), 'utf8');

  it('prefers AudioWorklet, falls back to ScriptProcessor that writes outputBuffer', () => {
    const text = src();
    expect(text).toContain('createGainedRecordTap');
    expect(text).toContain('createGainedRecordTapWhenReady');
    expect(text).toContain('awaitSharedAudioRunning');
    expect(text).toContain('AudioWorkletNode');
    expect(text).toContain(MIC_PCM_WORKLET_NAME);
    expect(text).toContain('createScriptProcessor');
    expect(text).toContain('takeWav');
    expect(text).toContain('encodeMonoPcm16Wav');
    expect(text).toContain("ctx.state !== 'running'");
    // The .475 hole: keep-alive GainNode on zero outputBuffer is not a keep-alive.
    expect(text).toMatch(/outputBuffer\.getChannelData/);
    expect(text).toMatch(/\.fill\(0\)/);
    expect(text).toContain('MIC_PCM_KEEPALIVE_GAIN');
    expect(MIC_PCM_KEEPALIVE_GAIN).toBeGreaterThan(0);
    // Gain applied in JS / worklet when buffering.
    expect(text).toMatch(/input\[i\]!\s*\*\s*g|input\[i\]\s*\*\s*g/);
    // Explicit lifecycle phases (rule 16 model).
    expect(text).toContain("export type PcmCapturePhase = 'off' | 'live' | 'dead'");
    expect(text).toContain('backend(): PcmCaptureBackend');
    expect(text).toContain('phase(): PcmCapturePhase');
  });

  it('uses MediaStreamDestination as silent sink only — never MediaRecorder stream', () => {
    const text = src();
    // Allowed as a silent pull sink (not speakers / not AAC encode).
    expect(text).toContain('createMediaStreamDestination');
    expect(text).toMatch(/Silent sink|silent sink|MediaStreamDestination/);
    // Returned stream for MediaRecorder must stay RAW mic.
    expect(text).toMatch(/stream:\s*raw/);
    expect(text).not.toMatch(/stream:\s*sink\.stream/);
    expect(text).not.toMatch(/stream:\s*dest\.stream/);
    // Must not reconnect mic PCM into speakers (AEC / .475 destination path).
    expect(text).not.toMatch(/keepAlive\.connect\(ctx\.destination\)/);
    expect(text).not.toMatch(/processor\.connect\(keepAlive\)/);
    expect(text).not.toMatch(/mute\.gain\.value\s*=\s*0/);
  });

  it('WhenReady tries worklet before ScriptProcessor', () => {
    const text = src();
    const whenReady = text.indexOf('export async function createGainedRecordTapWhenReady');
    expect(whenReady).toBeGreaterThan(-1);
    const body = text.slice(whenReady);
    const workletCall = body.indexOf('createWorkletPcmTap');
    const scriptCall = body.indexOf('createScriptPcmTap');
    expect(workletCall).toBeGreaterThan(-1);
    expect(scriptCall).toBeGreaterThan(-1);
    expect(workletCall).toBeLessThan(scriptCall);
  });
});

describe('J-155/J-156 wiring — PCM WAV owns STT; peak is honest', () => {
  it('always-on prefers takeWav and never multiplies peak by theoretical gain', () => {
    const root = join(__dirname, '..');
    const text = readFileSync(join(root, 'lib/mic-always-on.ts'), 'utf8');
    expect(text).toContain('createGainedRecordTapWhenReady');
    expect(text).toContain('takeWav');
    expect(text).toContain('peekWav');
    expect(text).toContain('clearPcm');
    expect(text).not.toMatch(/segPeak\s*\*\s*\(recordTap/);
    expect(text).not.toMatch(/ev\.peak\s*\?\?\s*0\)\s*\*\s*\(recordTap/);
    expect(text).toMatch(/measuredPeak\s*\?\?\s*ev\.peak/);
    expect(text).toMatch(/await createGainedRecordTapWhenReady\(stream\)/);
    expect(text.indexOf('analyser.running?.()')).toBeLessThan(
      text.lastIndexOf('createGainedRecordTapWhenReady(stream)'),
    );
  });

  it('mic-session awaits PCM tap ready; MediaRecorder stays on raw granted', () => {
    const root = join(__dirname, '..');
    const text = readFileSync(join(root, 'lib/mic-session.ts'), 'utf8');
    expect(text).toContain('createGainedRecordTapWhenReady');
    expect(text).toContain('takeWav');
    expect(text).toContain('clearPcm');
    expect(text).toMatch(/await createGainedRecordTapWhenReady\(granted\)/);
    expect(text).toMatch(/const recordStream = granted/);
    expect(text).toMatch(/runTranscribe\(blob,\s*measuredPeak\)/);
  });

  it('shared PCM→WAV path is browser-agnostic; mime forks stay on MediaRecorder only', () => {
    const root = join(__dirname, '..');
    const gain = readFileSync(join(root, 'lib/mic-capture-gain.ts'), 'utf8');
    const cap = readFileSync(join(root, 'lib/audio-capability.ts'), 'utf8');
    // One STT owner for Safari + Chrome — no UA fork inside the PCM model.
    expect(gain).not.toMatch(/userAgent|isAppleTouch|webkitSpeechRecognition/);
    expect(gain).toContain('encodeMonoPcm16Wav');
    // Capability still picks Safari mp4 vs Chrome webm for the AAC/webm fallback.
    expect(cap).toContain('audio/mp4');
    expect(cap).toContain('audio/webm;codecs=opus');
    expect(cap).toContain('recorderMimeCandidates');
  });
});
