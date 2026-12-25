import { describe, expect, it } from 'vitest';
import {
  createIdleCadence,
  idleLineDue,
  noteIdleInteraction,
  noteIdleSpoken,
} from '../lib/idle-cadence';
import {
  IDLE_MOTION_FIRST_MS,
  IDLE_MOTION_MAX_MS,
  IDLE_MOTION_MIN_MS,
  createIdleMotionCadence,
  idleMotionDue,
  nextQuietMotionClip,
  noteIdleMotionBeat,
  pickIdleMotionDelay,
  resetIdleMotion,
} from '../lib/idle-motion-cadence';

describe('idle motion cadence — independent of speech', () => {
  it('dwells in a jittered 18–34 s window', () => {
    expect(pickIdleMotionDelay(() => 0)).toBe(IDLE_MOTION_MIN_MS);
    expect(pickIdleMotionDelay(() => 1)).toBe(IDLE_MOTION_MAX_MS);
    expect(pickIdleMotionDelay(() => 0.5)).toBe((IDLE_MOTION_MIN_MS + IDLE_MOTION_MAX_MS) / 2);
  });

  it('keeps moving through a long quiet stretch while speech stays silent', () => {
    let motion = createIdleMotionCadence(0, () => 0.5);
    let speech = createIdleCadence(0, () => 1); // 5 minute draw
    let motionTicks = 0;
    let speechTicks = 0;
    for (let t = 2_000; t <= 600_000; t += 2_000) {
      if (idleMotionDue(motion, t)) {
        motionTicks += 1;
        motion = noteIdleMotionBeat(motion, t, () => 0.5);
      }
      if (idleLineDue(speech, t)) {
        speechTicks += 1;
        speech = noteIdleSpoken(speech, t, { idle: true }, () => 1);
      }
    }
    // Regression guard for "more idle move, less idle talk".
    expect(motionTicks).toBeGreaterThanOrEqual(10);
    expect(speechTicks).toBeLessThanOrEqual(2);
    expect(motionTicks).toBeGreaterThan(speechTicks * 5);
  });

  it('interaction holds the body for the first-beat window', () => {
    const at = 50_000;
    const s = resetIdleMotion(at, () => 0);
    expect(s.anchorAt).toBe(at);
    expect(s.pendingDelayMs).toBe(IDLE_MOTION_FIRST_MS);
    expect(idleMotionDue(s, at + IDLE_MOTION_FIRST_MS - 1)).toBe(false);
    expect(idleMotionDue(s, at + IDLE_MOTION_FIRST_MS)).toBe(true);
  });

  it('a user poke does not stop the motion clock from re-arming', () => {
    let s = resetIdleMotion(0, () => 0);
    const t = IDLE_MOTION_FIRST_MS + IDLE_MOTION_MIN_MS;
    expect(idleMotionDue(s, t)).toBe(true);
    s = noteIdleMotionBeat(s, t, () => 0);
    expect(idleMotionDue(s, t + 1)).toBe(false);
    expect(idleMotionDue(s, t + IDLE_MOTION_MIN_MS)).toBe(true);
  });
});

describe('nextQuietMotionClip — calm, same-family, never a banned clip', () => {
  it('picks a different calm stand from the same author family', () => {
    expect(
      nextQuietMotionClip(
        ['IdleMixamoIdle', 'IdleMixamoBreathing', 'IdleMixamoStanding'],
        'IdleMixamoIdle',
        0,
      ),
    ).toBe('IdleMixamoBreathing');
    expect(
      nextQuietMotionClip(
        ['IdleMixamoIdle', 'IdleMixamoBreathing', 'IdleMixamoStanding'],
        'IdleMixamoIdle',
        1,
      ),
    ).toBe('IdleMixamoStanding');
  });

  it('never returns the clip already on stage', () => {
    expect(nextQuietMotionClip(['IdleMixamoIdle'], 'IdleMixamoIdle', 3)).toBeNull();
    expect(nextQuietMotionClip([], 'IdleMixamoIdle', 0)).toBeNull();
  });

  it('refuses cross-family swaps (frankenstein mid-pose guard)', () => {
    expect(
      nextQuietMotionClip(['IdleInnersceneSam', 'IdleMixamoIdle'], 'IdleInnersceneSam', 0),
    ).toBeNull();
  });

  it('never rotates dance / banned / retired / farewell clips', () => {
    expect(
      nextQuietMotionClip(
        ['IdleMixamoIdle', 'Dance', 'IdleBreathCalm', 'IdleSassy', 'IdleRpmFStanding001', 'HelloWave'],
        'IdleMixamoIdle',
        0,
      ),
    ).toBeNull();
  });

  it('ignores unknown / non-playable ids', () => {
    expect(
      nextQuietMotionClip(['IdleMixamoIdle', 'NotARealClip'], 'IdleMixamoIdle', 0),
    ).toBeNull();
  });
});
