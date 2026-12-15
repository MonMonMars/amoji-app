/**
 * J-154 / J-155 — live capture gain into STT bytes (PCM WAV, not AAC guesswork).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  MIC_CAPTURE_GAIN_MAX,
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

describe('J-155 wiring — PCM WAV owns STT; peak is honest', () => {
  it('mic-capture-gain buffers PCM via ScriptProcessor, not MediaStreamDestination', () => {
    const root = join(__dirname, '..');
    const src = readFileSync(join(root, 'lib/mic-capture-gain.ts'), 'utf8');
    expect(src).toContain('createGainedRecordTap');
    expect(src).toContain('createScriptProcessor');
    expect(src).toContain('takeWav');
    expect(src).toContain('encodeMonoPcm16Wav');
    expect(src).toContain("ctx.state !== 'running'");
    // The .470 failure mode: destination → MediaRecorder.
    expect(src).not.toMatch(/createMediaStreamDestination/);
  });

  it('always-on prefers takeWav and never multiplies peak by theoretical gain', () => {
    const root = join(__dirname, '..');
    const src = readFileSync(join(root, 'lib/mic-always-on.ts'), 'utf8');
    expect(src).toContain('createGainedRecordTap');
    expect(src).toContain('takeWav');
    expect(src).toContain('peekWav');
    expect(src).toContain('clearPcm');
    // The .470 lie that disabled J-151:
    expect(src).not.toMatch(/segPeak\s*\*\s*\(recordTap/);
    expect(src).not.toMatch(/ev\.peak\s*\?\?\s*0\)\s*\*\s*\(recordTap/);
    expect(src).toMatch(/measuredPeak\s*\?\?\s*ev\.peak/);
    // Tap built only after graph is running.
    expect(src).toMatch(/createGainedRecordTap\(stream\)/);
    expect(src.indexOf("analyser.running?.()")).toBeLessThan(src.lastIndexOf('createGainedRecordTap(stream)'));
  });

  it('mic-session MediaRecorder stays on raw granted; STT prefers takeWav', () => {
    const root = join(__dirname, '..');
    const src = readFileSync(join(root, 'lib/mic-session.ts'), 'utf8');
    expect(src).toContain('createGainedRecordTap');
    expect(src).toContain('takeWav');
    expect(src).toContain('clearPcm');
    expect(src).toMatch(/const recordStream = granted/);
    expect(src).toMatch(/runTranscribe\(blob,\s*measuredPeak\)/);
  });
});
