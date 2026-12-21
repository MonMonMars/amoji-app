/**
 * J-154 — turn-path endpointer uses the relative floor model, not a fixed
 * absolute RMS that sat on the owner's −38 dBFS capture.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MIC_SILENCE_MS, MIC_SILENCE_RMS } from '../lib/mic-state';
import {
  VAD_FLOOR_EASE,
  VAD_FLOOR_MIN,
  VAD_FLOOR_RATIO,
  vadThreshold,
} from '../lib/voice-activity';

const sessionSrc = readFileSync(resolve(__dirname, '../lib/mic-session.ts'), 'utf8');

describe('turn-path relative floor (J-154)', () => {
  it('keeps MIC_SILENCE_RMS as a documented reference, not a raised guess', () => {
    // M-1: do not raise the absolute floor on a guess.
    expect(MIC_SILENCE_RMS).toBe(0.012);
  });

  it('silence window is conversational (≤1 s), not the old 2.4 s lag', () => {
    expect(MIC_SILENCE_MS).toBe(1_000);
  });

  it('mic-session imports and uses vadThreshold / floor ease', () => {
    expect(sessionSrc).toContain("from './voice-activity'");
    expect(sessionSrc).toContain('vadThreshold');
    expect(sessionSrc).toContain('VAD_FLOOR_EASE');
    expect(sessionSrc).toContain('noiseFloor');
    // Absolute compare against MIC_SILENCE_RMS must be gone from the poll.
    expect(sessionSrc).not.toMatch(/level\s*>=\s*MIC_SILENCE_RMS/);
  });

  it('seeded floor starts at VAD_FLOOR_MIN threshold (quieter than −38 dBFS bar)', () => {
    const seed = VAD_FLOOR_MIN / VAD_FLOOR_RATIO;
    expect(vadThreshold(seed)).toBe(VAD_FLOOR_MIN);
    // Owner-reported capture ≈ 0.012 RMS clears a 0.006 bar.
    expect(0.012).toBeGreaterThan(vadThreshold(seed));
    // Ease constant stays the always-on value (slow, never chases voice).
    expect(VAD_FLOOR_EASE).toBe(0.06);
  });
});
