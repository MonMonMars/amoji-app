/**
 * J-154 / J-155 / J-156 — live capture gain into STT bytes (PCM WAV, not AAC).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  MIC_CAPTURE_GAIN_MAX,
  MIC_PCM_KEEPALIVE_GAIN,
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

describe('J-155/J-156 wiring — PCM WAV owns STT; peak is honest', () => {
  it('mic-capture-gain buffers PCM via ScriptProcessor, not MediaStreamDestination', () => {
    const root = join(__dirname, '..');
    const src = readFileSync(join(root, 'lib/mic-capture-gain.ts'), 'utf8');
    expect(src).toContain('createGainedRecordTap');
    expect(src).toContain('createGainedRecordTapWhenReady');
    expect(src).toContain('awaitSharedAudioRunning');
    expect(src).toContain('createScriptProcessor');
    expect(src).toContain('takeWav');
    expect(src).toContain('encodeMonoPcm16Wav');
    expect(src).toContain("ctx.state !== 'running'");
    // J-156: keep-alive must be non-zero (WebKit skips mute=0 graphs).
    expect(src).toContain('MIC_PCM_KEEPALIVE_GAIN');
    expect(MIC_PCM_KEEPALIVE_GAIN).toBeGreaterThan(0);
    expect(src).not.toMatch(/mute\.gain\.value\s*=\s*0/);
    // Gain is applied in JS when buffering (not GainNode into MediaRecorder).
    expect(src).toMatch(/input\[i\]!\s*\*\s*g/);
    // The .470 failure mode: destination → MediaRecorder.
    expect(src).not.toMatch(/createMediaStreamDestination/);
  });

  it('always-on prefers takeWav and never multiplies peak by theoretical gain', () => {
    const root = join(__dirname, '..');
    const src = readFileSync(join(root, 'lib/mic-always-on.ts'), 'utf8');
    expect(src).toContain('createGainedRecordTapWhenReady');
    expect(src).toContain('takeWav');
    expect(src).toContain('peekWav');
    expect(src).toContain('clearPcm');
    // The .470 lie that disabled J-151:
    expect(src).not.toMatch(/segPeak\s*\*\s*\(recordTap/);
    expect(src).not.toMatch(/ev\.peak\s*\?\?\s*0\)\s*\*\s*\(recordTap/);
    expect(src).toMatch(/measuredPeak\s*\?\?\s*ev\.peak/);
    // Tap built only after graph is running (await ready).
    expect(src).toMatch(/await createGainedRecordTapWhenReady\(stream\)/);
    expect(src.indexOf('analyser.running?.()')).toBeLessThan(
      src.lastIndexOf('createGainedRecordTapWhenReady(stream)'),
    );
  });

  it('mic-session awaits PCM tap ready; MediaRecorder stays on raw granted', () => {
    const root = join(__dirname, '..');
    const src = readFileSync(join(root, 'lib/mic-session.ts'), 'utf8');
    expect(src).toContain('createGainedRecordTapWhenReady');
    expect(src).toContain('takeWav');
    expect(src).toContain('clearPcm');
    expect(src).toMatch(/await createGainedRecordTapWhenReady\(granted\)/);
    expect(src).toMatch(/const recordStream = granted/);
    expect(src).toMatch(/runTranscribe\(blob,\s*measuredPeak\)/);
  });
});
