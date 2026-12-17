import { describe, expect, it } from 'vitest';
import { shouldPaintMicMissHint } from '../lib/mic-miss-hint';

describe('shouldPaintMicMissHint (J-161 idle false accuse)', () => {
  it('suppresses miss when the segment had no voiced frames', () => {
    expect(shouldPaintMicMissHint({ voicedFrames: 0, totalFrames: 40, peak: 0.004 })).toBe(false);
    expect(shouldPaintMicMissHint({ voicedFrames: 1, totalFrames: 40, peak: 0.02 })).toBe(false);
  });

  it('paints miss when local evidence shows he tried to speak', () => {
    expect(shouldPaintMicMissHint({ voicedFrames: 2, totalFrames: 40, peak: 0.05 })).toBe(true);
    expect(shouldPaintMicMissHint({ voicedFrames: 12, totalFrames: 40, peak: 0.2 })).toBe(true);
  });

  it('falls back to peak when frame counts are absent', () => {
    expect(shouldPaintMicMissHint({ peak: 0.004 })).toBe(false);
    expect(shouldPaintMicMissHint({ peak: 0.02 })).toBe(true);
  });

  it('keeps tap-path behaviour when evidence is omitted', () => {
    expect(shouldPaintMicMissHint()).toBe(true);
    expect(shouldPaintMicMissHint(null)).toBe(true);
  });
});
