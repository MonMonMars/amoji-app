import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  BREATHING_HEAD_IDLE_CLIP_IDS,
  IDLE_HEAD_BREATH_OMEGA,
  IDLE_HEAD_BREATH_PERIOD_S,
  IDLE_HEAD_BREATH_PITCH_RAD,
  IDLE_HEAD_BREATH_ROLL_PHASE,
  IDLE_HEAD_BREATH_ROLL_RAD,
  IDLE_HEAD_BREATH_YAW_PHASE,
  IDLE_HEAD_BREATH_YAW_RAD,
  RETIRED_GAZE_HEAD_STEP_RAD,
  idleHeadBreathAt,
  idleHeadBreathMaxStepRad,
  isBreathingHeadIdleClip,
} from '../lib/idle-head-breath';
import { pinIdleHeadTracks } from '../lib/idle-amplitude';
import {
  RELAXED_CURL,
  RELAXED_FINGER_CURL_MAX_RAD,
  RELAXED_FINGER_CURL_MIN_RAD,
} from '../lib/vrm/avatar';
import { BlinkClock } from '../lib/vrm/blink';
import {
  idleRailClipIdAt,
  OWNER_NORMAL_IDLE_DEFAULT_RAIL_NUMBER,
} from '../lib/idle-rail-ship-set';
import { NORMAL_IDLE_RANKED_CLIP_IDS } from '../lib/idle-rail-poses';

/**
 * J-112 — the owner's four points, encoded:
 *
 *  > 「use idle pose 10, but change the finger to relex fingers, and change the
 *  >  head movement where no sudden head move, only breathing moves」
 *  > 「keep the eys blinks」
 *
 *  1. no sudden head motion — per-frame delta stays tiny over a long run, and
 *     the motion is non-zero (calm, not frozen);
 *  2. only breathing drives it — one pure sinusoid on a long breath clock,
 *     no high-frequency/saccade component;
 *  3. fingers relaxed — every joint inside a real band, not flat, not a claw;
 *  4. blinks still fire at a natural cadence in the SAME long run;
 *  5. the resting clip really is rail 10.
 *
 * The blink assertions are the guard on his second message: a future agent who
 * "calms the head" by switching the face/blink layer off fails this file.
 */

const ROOT = path.resolve(import.meta.dirname, '..');
const avatarSrc = fs.readFileSync(path.join(ROOT, 'lib/vrm/avatar.ts'), 'utf8');
const canvasSrc = fs.readFileSync(path.join(ROOT, 'components/CompanionCanvas.tsx'), 'utf8');
const headSrc = fs.readFileSync(path.join(ROOT, 'lib/idle-head-breath.ts'), 'utf8');

const FPS = 60;
const DEG = Math.PI / 180;
/** 60 s of simulated resting — "a phone left running for minutes". */
const RUN_SEC = 60;

/** Fresh output object every sample (idleHeadBreathAt reuses one by default). */
const sample = (tMs: number) => idleHeadBreathAt(tMs, { pitch: 0, yaw: 0, roll: 0 });

describe('J-112 point 1 — the head never moves suddenly, but is never frozen', () => {
  it('per-step head delta stays under 0.5°/frame at 60 fps over a 60 s run', () => {
    // Why 0.5°/frame: this is the bound the job names as "small"; a step needs
    // one frame to be seen, so a 0.5° single-frame jump is the ceiling for
    // "no sudden move". The authored breath is ~17× smaller than that.
    let maxStep = 0;
    let prev = sample(0);
    for (let i = 1; i <= RUN_SEC * FPS; i++) {
      const cur = sample((i * 1000) / FPS);
      maxStep = Math.max(
        maxStep,
        Math.abs(cur.pitch - prev.pitch),
        Math.abs(cur.yaw - prev.yaw),
        Math.abs(cur.roll - prev.roll),
      );
      prev = cur;
    }
    expect(maxStep).toBeLessThan(0.5 * DEG);
    // And the analytic bound is honest: the measurement may not exceed it.
    expect(maxStep).toBeLessThanOrEqual(idleHeadBreathMaxStepRad(FPS) * 1.01);
  });

  it('the head still moves — "calm" is not "frozen"', () => {
    let minP = Infinity, maxP = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    for (let i = 0; i <= RUN_SEC * FPS; i++) {
      const s = sample((i * 1000) / FPS);
      minP = Math.min(minP, s.pitch); maxP = Math.max(maxP, s.pitch);
      minY = Math.min(minY, s.yaw); maxY = Math.max(maxY, s.yaw);
    }
    // Pitch is the breathing rise/fall: 2 × 1.15° ≈ 2.3° peak-to-peak.
    expect(maxP - minP).toBeGreaterThan(1.5 * DEG);
    expect(maxP - minP).toBeLessThan(4 * DEG);
    expect(maxY - minY).toBeGreaterThan(0.8 * DEG);
  });

  it('the OLD gaze/saccade head path would fail this bound (the failure that was fixed)', () => {
    // Old chain: gaze.x is a STEP between −0.6 and +0.6 every 0.3–2.6 s
    // (packages/emotion-core/src/saccade.ts), mapped ×0.3 into headYaw and
    // ×0.3 again by the clip-mode additive in avatar.ts applyClipHeadAdd.
    // Two opposite saccades therefore moved the head 6.19° in ONE frame.
    expect(RETIRED_GAZE_HEAD_STEP_RAD).toBeCloseTo(0.108, 3);
    expect(RETIRED_GAZE_HEAD_STEP_RAD).toBeGreaterThan(0.5 * DEG);
    // And it is 10× the whole authored breath per-frame budget, so the test
    // above provably rejects the old behaviour rather than passing by luck.
    expect(RETIRED_GAZE_HEAD_STEP_RAD).toBeGreaterThan(idleHeadBreathMaxStepRad(FPS) * 100);
  });

  it('the clip cannot reintroduce a head angle: its head/neck keys are pinned', () => {
    const q0 = new THREE.Quaternion().identity();
    const qA = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0.3, -0.1));
    const qB = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.25, 0.1, 0.2));
    const qC = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, -0.4, 0.15));
    const keys = [qA, qB, qC];
    const times = [0, 0.5, 1];
    const values = keys.flatMap((q) => [q.x, q.y, q.z, q.w]);
    const head = new THREE.QuaternionKeyframeTrack('J_Bip_C_Head.quaternion', times, [...values]);
    const neck = new THREE.QuaternionKeyframeTrack('J_Bip_C_Neck.quaternion', times, [...values]);
    const spine = new THREE.QuaternionKeyframeTrack('J_Bip_C_Spine.quaternion', times, [...values]);
    const clip = new THREE.AnimationClip('IdleRpmFStanding001', 1, [head, neck, spine]);
    const spineBefore = Array.from(spine.values);

    pinIdleHeadTracks(clip);

    // Every head/neck key is now the first key → the mixer contributes a
    // CONSTANT head, so crossfades / swap blends / the 28 s refresh can only
    // interpolate toward the same angle.
    for (const track of [head, neck]) {
      for (let i = 4; i + 3 < track.values.length; i += 4) {
        expect(track.values[i]).toBeCloseTo(track.values[0]!, 7);
        expect(track.values[i + 1]).toBeCloseTo(track.values[1]!, 7);
        expect(track.values[i + 2]).toBeCloseTo(track.values[2]!, 7);
        expect(track.values[i + 3]).toBeCloseTo(track.values[3]!, 7);
      }
    }
    // Non-head bones are untouched — this is a head fix, not an idle rewrite.
    expect(Array.from(spine.values)).toEqual(spineBefore);
  });
});

describe('J-112 point 2 — only the breathing phase drives the head', () => {
  it('is one slow sinusoid on the breathing clock, with no independent motion', () => {
    // Breath period ≥ 6 s: no visible beat inside the owner's floor.
    expect(IDLE_HEAD_BREATH_PERIOD_S).toBeGreaterThanOrEqual(6);
    // A pure function of `t`: the same time always gives the same head.
    expect(sample(1234)).toEqual(sample(1234));
    // Periodicity: t and t + T are identical to float noise.
    const a = sample(500);
    const b = sample(500 + IDLE_HEAD_BREATH_PERIOD_S * 1000);
    expect(Math.abs(a.pitch - b.pitch)).toBeLessThan(1e-9);
    expect(Math.abs(a.yaw - b.yaw)).toBeLessThan(1e-9);
    expect(Math.abs(a.roll - b.roll)).toBeLessThan(1e-9);
    // Analytic identity: pitch is exactly A·sin(ωt), yaw/roll are the same
    // wave with a fixed phase offset. Any second oscillator or noise term
    // would break this equality.
    for (let i = 0; i < 50; i++) {
      const t = i * 137.5;
      const p = (t / 1000) * IDLE_HEAD_BREATH_OMEGA;
      const s = sample(t);
      expect(s.pitch).toBeCloseTo(Math.sin(p) * IDLE_HEAD_BREATH_PITCH_RAD, 12);
      expect(s.yaw).toBeCloseTo(Math.sin(p + IDLE_HEAD_BREATH_YAW_PHASE) * IDLE_HEAD_BREATH_YAW_RAD, 12);
      expect(s.roll).toBeCloseTo(Math.sin(p + IDLE_HEAD_BREATH_ROLL_PHASE) * IDLE_HEAD_BREATH_ROLL_RAD, 12);
    }
  });

  it('the dominant frequency is the breath and nothing faster', () => {
    // Zero-crossing estimate over the run. A saccade/jitter component would
    // add crossings; the estimate would collapse well under 6 s.
    let crossings = 0;
    let prev = sample(0).pitch;
    for (let i = 1; i <= RUN_SEC * FPS; i++) {
      const cur = sample((i * 1000) / FPS).pitch;
      if ((prev < 0 && cur >= 0) || (prev >= 0 && cur < 0)) crossings++;
      prev = cur;
    }
    const estimatedPeriod = (2 * RUN_SEC) / crossings;
    expect(estimatedPeriod).toBeGreaterThanOrEqual(7.5);
    expect(estimatedPeriod).toBeLessThanOrEqual(10.5);
  });

  it('the canvas reads the breath for the resting idle and drops the gaze channels there', () => {
    expect(canvasSrc).toContain('const breathingHeadIdle = !perfAction && !gameView && !handDrag');
    expect(canvasSrc).toContain('&& isBreathingHeadIdleClip(idleClipId);');
    expect(canvasSrc).toContain('const headBreath = breathingHeadIdle ? idleHeadBreathAt(frame.t) : null;');
    // headX / headY / headZ are zeroed for the breathing idle (no gaze step).
    expect(canvasSrc).toContain('headX: breathingHeadIdle');
    expect(canvasSrc).toContain('headY: breathingHeadIdle');
    // The breath rides the ADDITIVE channels, which are applied at full size.
    expect(canvasSrc).toContain('headPitchAdd: (headBreath?.pitch ?? 0) + skHeadX + starPitch,');
    expect(canvasSrc).toContain('headYawAdd: (headBreath?.yaw ?? 0) + (breathingHeadIdle ? starYaw : 0),');
    expect(canvasSrc).toContain('headRollAdd: (headBreath?.roll ?? 0) + skHeadZ,');
    // The old resting channels are gone from that expression.
    expect(canvasSrc).not.toContain('headPitchAdd: skHeadX + starPitch,');
    // And the additive writer supports the new yaw channel at full strength.
    expect(avatarSrc).toContain('const oy = clampField(p.headY * 0.3 + (p.headYawAdd ?? 0), [-HEAD_ADD_ROM.y, HEAD_ADD_ROM.y] as const);');
  });
});

describe('J-112 point 3 — the resting fingers are relaxed, not stiff and not a claw', () => {
  it('every calibrated joint sits inside the relaxed band', () => {
    // Band: 0.10 rad (5.7°) floor — below this the hand reads as the model's
    // stiff splayed bind pose; 0.45 rad (25.8°) ceiling — beyond it a resting
    // hand reads as a claw/fist (a real claw is ≥ ~1.0 rad).
    expect(RELAXED_FINGER_CURL_MIN_RAD).toBeCloseTo(0.10, 5);
    expect(RELAXED_FINGER_CURL_MAX_RAD).toBeCloseTo(0.45, 5);
    for (const [finger, curls] of Object.entries(RELAXED_CURL)) {
      for (const [i, curl] of curls.entries()) {
        expect(curl, `${finger} phalanx ${i}`).toBeGreaterThanOrEqual(RELAXED_FINGER_CURL_MIN_RAD);
        expect(curl, `${finger} phalanx ${i}`).toBeLessThanOrEqual(RELAXED_FINGER_CURL_MAX_RAD);
      }
    }
    // The relaxed read is a soft curl, not a flat hand: the middle joint of
    // the index is ~17°, comfortably at rest but clearly not straight.
    expect(RELAXED_CURL.Index[1]).toBeGreaterThan(14 * DEG);
    expect(RELAXED_CURL.Index[1]).toBeLessThan(22 * DEG);
  });

  it('the resting idle overrides the clip fingers with the full relaxed curl', () => {
    // Full idle = slerp all the way to base·delta (the calibrated curl), so a
    // clip that bakes its own finger keys cannot keep them stiff.
    expect(avatarSrc).toContain('const bend = fullIdle ? 1 : FINGER_BEND;');
    expect(avatarSrc).toContain('_fgTgt.copy(e.base).multiply(e.delta);');
    expect(canvasSrc).toContain('const relaxedIdle = !perfAction && boost === 0 && !gameView && !handDrag;');
    expect(canvasSrc).toContain('avatar.smoothFingers(dt / 1000, relaxedIdle);');
  });
});

describe('J-112 point 4 — blinks still fire (his second message, the guard)', () => {
  it('the blink clock fires at a natural cadence in the same 60 s run as the calm head', () => {
    // Deterministic RNG so the count is a number, not a coin toss.
    const mulberry32 = (seed: number) => () => {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const blink = new BlinkClock(2.4, 5.0, 0.16, mulberry32(112));
    let blinks = 0;
    let prevWeight = 0;
    let maxHeadStep = 0;
    let prevHead = sample(0);
    for (let i = 1; i <= RUN_SEC * FPS; i++) {
      const tMs = (i * 1000) / FPS;
      // The two layers advance together, exactly as in the real frame loop.
      const weight = blink.update(1 / FPS);
      if (prevWeight <= 0.5 && weight > 0.5) blinks++;
      prevWeight = weight;
      const head = sample(tMs);
      maxHeadStep = Math.max(
        maxHeadStep,
        Math.abs(head.pitch - prevHead.pitch),
        Math.abs(head.yaw - prevHead.yaw),
        Math.abs(head.roll - prevHead.roll),
      );
      prevHead = head;
    }
    // Natural resting blink rate: the clock's 2.4–5.0 s gaps are 12–25/min.
    // Fail on ZERO (face layer disabled) and on absurdly frequent (> 40/min).
    expect(blinks).toBeGreaterThanOrEqual(8);
    expect(blinks).toBeLessThanOrEqual(40);
    expect(blinks).toBeGreaterThan(0);
    // Same run: the head was calm throughout the 60 s.
    expect(maxHeadStep).toBeLessThan(0.5 * DEG);
  });

  it('the blink layer is untouched by the head fix', () => {
    // The blink is a morph/expression layer fed by avatar.update(); nothing in
    // the breathing-head module imports or drives it, and the frame loop must
    // keep calling the update that ticks the blink clock.
    expect(headSrc).not.toMatch(/from ['"][^'"]*blink/);
    expect(headSrc).not.toMatch(/\.blink\b/);
    expect(avatarSrc).toContain('this.updateBlink(dt);');
    expect(avatarSrc).toContain("const weight = capEyeExpression('blink', this.blink.update(dt), this.eyeProfile);");
    expect(canvasSrc).toContain('avatar.update(dt / 1000);');
  });
});

describe('J-112 point 5 — idle pose 10 is the clip actually at rest', () => {
  it('resolves rail 10 to IdleRpmFStanding001 and that is the ranked normal idle', () => {
    // The owner reads the 1-based number printed on the chat room's LEFT rail.
    expect(OWNER_NORMAL_IDLE_DEFAULT_RAIL_NUMBER).toBe(10);
    expect(idleRailClipIdAt(10)).toBe('IdleRpmFStanding001');
    expect(NORMAL_IDLE_RANKED_CLIP_IDS[0]).toBe('IdleRpmFStanding001');
    expect(isBreathingHeadIdleClip('IdleRpmFStanding001')).toBe(true);
    expect(BREATHING_HEAD_IDLE_CLIP_IDS.has('IdleRpmFStanding001')).toBe(true);
    // A different idle keeps its authored head — this is not a global switch.
    expect(isBreathingHeadIdleClip('lib_C38')).toBe(false);
    expect(isBreathingHeadIdleClip(null)).toBe(false);
  });

  it('the load path pins exactly that idle, not every clip', () => {
    expect(canvasSrc).toContain('if (isBreathingHeadIdleClip(src.id)) pinIdleHeadTracks(clip);');
  });
});
