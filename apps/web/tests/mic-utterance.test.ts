/**
 * J-173 — one endpointer model replaces three silence knobs.
 * J-198 — two-stage close: speculative `settle` cut, `resume` cancels it,
 * `end` commits at the tighter trailing silence.
 */
import { describe, expect, it } from 'vitest';
import {
  ENDPOINT_MS,
  MIC_SILENCE_MS,
  RECORDER_SETTLE_MS,
  RECORDER_TRAIL_MS,
  RECOGNIZER_TRAIL_MS,
  TURN_TRAIL_MS,
  VAD_END_MS,
  createUtterance,
  utteranceStep,
} from '../lib/mic-utterance';
import { VAD_END_MS as vadFromActivity, RECORDER_SETTLE_MS as settleFromActivity } from '../lib/voice-activity';

describe('mic-utterance (J-173 last patch, J-198 latency)', () => {
  it('exports one trail per backend — no duplicate knobs', () => {
    expect(VAD_END_MS).toBe(RECORDER_TRAIL_MS);
    expect(vadFromActivity).toBe(RECORDER_TRAIL_MS);
    expect(settleFromActivity).toBe(RECORDER_SETTLE_MS);
    expect(MIC_SILENCE_MS).toBe(TURN_TRAIL_MS);
    expect(ENDPOINT_MS).toBe(RECOGNIZER_TRAIL_MS);
    // J-198 tightened the commit trail to 1 200 ms; J-225 moves the close cut
    // to the first confirmed quiet VAD frame (100 ms = two quiet ticks) so
    // Whisper's RTT overlaps as much of the anti-cut tail as possible.
    // PC Web Speech keeps its own 1 600 ms window untouched.
    expect(RECORDER_TRAIL_MS).toBe(1_200);
    expect(RECORDER_SETTLE_MS).toBe(100);
    expect(TURN_TRAIL_MS).toBe(1_000);
    expect(RECOGNIZER_TRAIL_MS).toBe(1_600);
    expect(RECORDER_SETTLE_MS).toBeLessThan(RECORDER_TRAIL_MS);
  });

  it('does not close before the trail elapses on a mid-breath pause', () => {
    let s = createUtterance();
    const start = 0;
    ({ state: s } = utteranceStep(s, start, true, 1_200, 20_000));
    expect(s.phase).toBe('open');
    let endedAt: number | null = null;
    for (let t = 500; t < 2_500; t += 100) {
      const step = utteranceStep(s, t, false, 1_200, 20_000);
      s = step.state;
      if (step.event === 'end') { endedAt = t; break; }
      if (t - 500 < 1_100) expect(s.phase).toBe('trailing');
    }
    expect(endedAt).not.toBeNull();
    expect((endedAt ?? 0) - 500).toBeGreaterThanOrEqual(1_200);
  });

  it('emits one speculative settle at 100 ms quiet (first confirmed frame), then commits at 1 200 ms', () => {
    let s = createUtterance();
    let t = 0;
    ({ state: s } = utteranceStep(s, t, true, RECORDER_TRAIL_MS, 20_000, RECORDER_SETTLE_MS));
    t += 100; // transition into quiet
    const events: Array<{ at: number; event: string | null }> = [];
    for (let i = 0; i < 16; i += 1) {
      const step = utteranceStep(s, t, false, RECORDER_TRAIL_MS, 20_000, RECORDER_SETTLE_MS);
      s = step.state;
      events.push({ at: t, event: step.event });
      t += 100;
    }
    const settles = events.filter((e) => e.event === 'settle');
    expect(settles).toHaveLength(1);
    expect(settles[0]!.at).toBeGreaterThanOrEqual(RECORDER_SETTLE_MS);
    expect(settles[0]!.at).toBeLessThan(RECORDER_TRAIL_MS);
    const end = events.find((e) => e.event === 'end');
    expect(end?.at).toBeGreaterThanOrEqual(RECORDER_TRAIL_MS);
    expect(end!.at - settles[0]!.at).toBeGreaterThanOrEqual(600);
  });

  it('voice returning after settle emits resume, keeps the same utterance, and re-settles later', () => {
    let s = createUtterance();
    let t = 0;
    ({ state: s } = utteranceStep(s, t, true, RECORDER_TRAIL_MS, 20_000, RECORDER_SETTLE_MS));
    t += 500;
    let settled = false;
    for (let i = 0; i < 8; i += 1) {
      const step = utteranceStep(s, t, false, RECORDER_TRAIL_MS, 20_000, RECORDER_SETTLE_MS);
      s = step.state;
      if (step.event === 'settle') settled = true;
      t += 100;
    }
    expect(settled).toBe(true);
    // Voice returns before commit: NOT an end, NOT a new start.
    const resumed = utteranceStep(s, t, true, RECORDER_TRAIL_MS, 20_000, RECORDER_SETTLE_MS);
    expect(resumed.event).toBe('resume');
    expect(resumed.state.phase).toBe('open');
    expect(resumed.state.settleSent).toBe(false);
    expect(resumed.state.startedAt).toBe(0); // same segment continues
    s = resumed.state;
    t += 400;
    // A second quiet run gets one fresh settle cut.
    let secondSettleAt: number | null = null;
    for (let i = 0; i < 16; i += 1) {
      const step = utteranceStep(s, t, false, RECORDER_TRAIL_MS, 20_000, RECORDER_SETTLE_MS);
      s = step.state;
      if (step.event === 'settle' && secondSettleAt === null) secondSettleAt = t;
      if (step.event === 'end') break;
      t += 100;
    }
    expect(secondSettleAt).not.toBeNull();
  });

  it('settle is opt-in: PC Web Speech 5-arg calls never get a settle event', () => {
    let s = createUtterance();
    let t = 0;
    ({ state: s } = utteranceStep(s, t, true, RECOGNIZER_TRAIL_MS, 20_000));
    let endedAt: number | null = null;
    for (let q = 500; q < 3_000; q += 100) {
      const step = utteranceStep(s, q, false, RECOGNIZER_TRAIL_MS, 20_000);
      s = step.state;
      if (step.event === 'end') { endedAt = q; break; }
      expect(step.event).toBeNull();
    }
    expect(endedAt).not.toBeNull();
    expect((endedAt ?? 0) - 500).toBeGreaterThanOrEqual(RECOGNIZER_TRAIL_MS);
  });
});
