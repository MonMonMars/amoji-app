/**
 * J-154 — live capture gain into MediaRecorder (not post-hoc AAC decode).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  MIC_CAPTURE_GAIN_MAX,
  captureGainForPeak,
} from '../lib/mic-capture-gain';
import { STT_GAIN_TARGET_PEAK, STT_SILENCE_PEAK } from '../lib/speech-to-text';

describe('J-154 captureGainForPeak', () => {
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

describe('J-154 wiring — gain reaches MediaRecorder', () => {
  it('always-on records the gained tap stream, not only the raw mic', () => {
    const root = join(__dirname, '..');
    const src = readFileSync(join(root, 'lib/mic-always-on.ts'), 'utf8');
    expect(src).toContain('createGainedRecordTap');
    expect(src).toContain('recordTap?.stream');
    expect(src).toContain('setGainFromPeak');
    // VAD must stay on the raw stream — gain is record-only.
    expect(src).toMatch(/buildAnalyser\(stream\)/);
    expect(src).toMatch(/new MediaRecorder\(recordStream/);
  });

  it('mic-session MediaRecorder uses the gained destination stream', () => {
    const root = join(__dirname, '..');
    const src = readFileSync(join(root, 'lib/mic-session.ts'), 'utf8');
    expect(src).toContain('createGainedRecordTap');
    expect(src).toContain('recordTap?.stream ?? granted');
    expect(src).toMatch(/new RecorderCtor\(recordStream/);
  });

  it('mic-capture-gain module exists and does not raise MIC_SILENCE_RMS', () => {
    const root = join(__dirname, '..');
    const src = readFileSync(join(root, 'lib/mic-capture-gain.ts'), 'utf8');
    expect(src).toContain('createGainedRecordTap');
    expect(src).toContain('MediaStreamDestination');
    expect(src).not.toMatch(/MIC_SILENCE_RMS\s*=/);
  });
});
