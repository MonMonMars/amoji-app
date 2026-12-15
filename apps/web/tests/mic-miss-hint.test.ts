/**
 * J-154 — escalating miss copy (Google conversation-design No Match pattern).
 */
import { describe, expect, it } from 'vitest';
import {
  MIC_MISS_MAX_ATTEMPT,
  micMissAttemptOf,
  micMissHint,
  nextMicMissAttempt,
} from '../lib/mic-miss-hint';

describe('micMissHint escalation', () => {
  it('clamps attempts into 1…3', () => {
    expect(micMissAttemptOf(0)).toBe(1);
    expect(micMissAttemptOf(1)).toBe(1);
    expect(micMissAttemptOf(2)).toBe(2);
    expect(micMissAttemptOf(3)).toBe(3);
    expect(micMissAttemptOf(99)).toBe(3);
    expect(MIC_MISS_MAX_ATTEMPT).toBe(3);
  });

  it('nextMicMissAttempt advances then sticks at 3', () => {
    expect(nextMicMissAttempt(0)).toBe(1);
    expect(nextMicMissAttempt(1)).toBe(2);
    expect(nextMicMissAttempt(2)).toBe(3);
    expect(nextMicMissAttempt(3)).toBe(3);
  });

  it('never repeats the same string across levels (yue)', () => {
    const a = micMissHint('yue', 1);
    const b = micMissHint('yue', 2);
    const c = micMissHint('yue', 3);
    expect(a).toContain('再講一次');
    expect(b).toContain('近啲');
    expect(c).toMatch(/撳住|打字/);
    expect(new Set([a, b, c]).size).toBe(3);
  });

  it('level 1 keeps the shipped calm English miss', () => {
    expect(micMissHint('en', 1)).toBe("I didn't catch that — say it again?");
  });

  it('level 3 offers hold-to-speak or type in every language', () => {
    for (const lang of ['en', 'yue', 'zh', 'ja'] as const) {
      const line = micMissHint(lang, 3);
      expect(line.length).toBeGreaterThan(8);
      expect(line).not.toBe(micMissHint(lang, 1));
      expect(line).not.toBe(micMissHint(lang, 2));
    }
  });
});
