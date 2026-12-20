/**
 * J-154…J-160 — live capture gain into STT bytes (PCM WAV, not AAC).
 * J-159: rewrite — AudioWorklet-first + silent MSD sink; ScriptProcessor
 * must write outputBuffer (the .475 hole).
 * J-160: prove PCM frames before arming; no transferable worklet port;
 * dead worklet must fall back to ScriptProcessor (Safari + Chrome).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  MIC_CAPTURE_GAIN_MAX,
  MIC_PCM_KEEPALIVE_GAIN,
  MIC_PCM_PROOF_MS,
  MIC_PCM_WORKLET_NAME,
  captureGainForPeak,
  provePcmTapLive,
  type GainedRecordTap,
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

  it('proves PCM frames before returning a tap; dead worklet falls back', () => {
    const text = src();
    expect(text).toContain('provePcmTapLive');
    expect(text).toContain('MIC_PCM_PROOF_MS');
    expect(MIC_PCM_PROOF_MS).toBeGreaterThanOrEqual(200);
    // Worklet → proof → disconnect on fail → ScriptProcessor (not silent arm).
    const whenReady = text.indexOf('export async function createGainedRecordTapWhenReady');
    const body = text.slice(whenReady);
    expect(body).toContain('provePcmTapLive');
    expect(body).toContain('tap.disconnect()');
    // No transferable ArrayBuffer on the worklet port (Safari empty-sample hole).
    expect(text).not.toMatch(/postMessage\(\{\s*type:\s*'pcm'[\s\S]*?\},\s*\[\s*copy\.buffer\s*\]\)/);
  });
});

describe('J-160 provePcmTapLive', () => {
  it('accepts a tap that delivers frames and clears the proof buffer', async () => {
    let frames = 0;
    let cleared = 0;
    const tap: GainedRecordTap = {
      stream: {} as MediaStream,
      backend: () => 'worklet',
      phase: () => (frames > 0 ? 'live' : 'off'),
      gain: () => 1,
      setGainFromPeak: () => 1,
      clearPcm: () => {
        cleared += 1;
        frames = 0;
        // After arm, the next pcmFrames poll sees a callback.
        setTimeout(() => {
          frames = 128;
        }, 5);
      },
      pcmFrames: () => frames,
      peekWav: () => null,
      takeWav: () => null,
      disconnect: () => {},
    };
    await expect(provePcmTapLive(tap, 80, 10)).resolves.toBe(true);
    expect(cleared).toBeGreaterThanOrEqual(2); // arm + drop proof samples
  });

  it('rejects a tap that never delivers frames', async () => {
    const tap: GainedRecordTap = {
      stream: {} as MediaStream,
      backend: () => 'script',
      phase: () => 'live',
      gain: () => 1,
      setGainFromPeak: () => 1,
      clearPcm: () => {},
      pcmFrames: () => 0,
      peekWav: () => null,
      takeWav: () => null,
      disconnect: () => {},
    };
    await expect(provePcmTapLive(tap, 60, 15)).resolves.toBe(false);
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
    expect(text).toContain('startSegment');
    expect(text).toContain('bufferedPeak');
    expect(text).not.toMatch(/segPeak\s*\*\s*\(recordTap/);
    expect(text).not.toMatch(/ev\.peak\s*\?\?\s*0\)\s*\*\s*\(recordTap/);
    expect(text).toMatch(/measuredPeak\s*\?\?\s*ev\.peak/);
    expect(text).toContain('createGainedRecordTapWhenReady');
    expect(text).toMatch(/opts\.createRecordTap\s*\?\?\s*createGainedRecordTapWhenReady/);
    expect(text).toMatch(/await makeTap\(stream\)/);
    expect(text.indexOf('analyser.running?.()')).toBeLessThan(
      text.lastIndexOf('await makeTap(stream)'),
    );
    // J-160: never arm a held session without a live PCM tap.
    expect(text).toContain("emitPhase('failed', 'pcm-dead')");
    expect(text).toMatch(/pcm:\s*pcmBackend\(\)/);
    expect(text).toContain('createRecordTap');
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
    // J-160: turn intent refuses a dead PCM tap instead of quiet AAC.
    expect(text).toContain("captureEvidence('pcm-dead'");
    expect(text).toContain("opts.intent === 'turn'");
    expect(text).toMatch(/pcm:\$\{pcm\}/);
  });

  it('phone-shaped harnesses can inject a live tap without a Web Audio graph', () => {
    const root = join(__dirname, '..');
    const text = readFileSync(join(root, 'lib/mic-capture-gain.ts'), 'utf8');
    expect(text).toContain('__setCreateGainedRecordTapForTests');
    expect(text).toContain('createGainedRecordTapForTests');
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
