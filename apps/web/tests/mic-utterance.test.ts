/**
 * J-173 — one endpointer model replaces three silence knobs.
 */
import { describe, expect, it } from 'vitest';
import {
  ENDPOINT_MS,
  MIC_SILENCE_MS,
  RECORDER_TRAIL_MS,
  RECOGNIZER_TRAIL_MS,
  TURN_TRAIL_MS,
  VAD_END_MS,
  createUtterance,
  utteranceStep,
} from '../lib/mic-utterance';
import { VAD_END_MS as vadFromActivity } from '../lib/voice-activity';

describe('mic-utterance (J-173 last patch)', () => {
  it('exports one trail per backend — no duplicate knobs', () => {
    expect(VAD_END_MS).toBe(RECORDER_TRAIL_MS);
    expect(vadFromActivity).toBe(RECORDER_TRAIL_MS);
    expect(MIC_SILENCE_MS).toBe(TURN_TRAIL_MS);
    expect(ENDPOINT_MS).toBe(RECOGNIZER_TRAIL_MS);
    expect(RECORDER_TRAIL_MS).toBe(1_800);
    expect(TURN_TRAIL_MS).toBe(1_500);
    expect(RECOGNIZER_TRAIL_MS).toBe(1_600);
  });

  it('does not close before the trail elapses on a mid-breath pause', () => {
    let s = createUtterance();
    let t = 0;
    const trail = 1_800;
    ({ state: s } = utteranceStep(s, t, true, trail, 20_000));
    expect(s.phase).toBe('open');
    t += 500;
    for (let i = 0; i < 12; i += 1) {
      const step = utteranceStep(s, t, false, trail, 20_000);
      s = step.state;
      t += 100;
      if (i < 11) expect(step.event).toBeNull();
    }
    expect(t).toBeLessThan(1_800);
    expect(s.phase).toBe('trailing');
    while (t < 2_500) {
      const step = utteranceStep(s, t, false, trail, 20_000);
      s = step.state;
      if (step.event === 'end') break;
      t += 100;
    }
    expect(t).toBeGreaterThanOrEqual(1_800);
  });
});