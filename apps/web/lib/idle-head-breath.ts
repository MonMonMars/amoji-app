// J-112 — the resting idle's head is owned by BREATHING, never by a clip key
// or by the gaze/saccade channel. One explicit model, one clock, no steps.
//
// Owner, verbatim (2026-12-13):
//   「use idle pose 10, but change the finger to relex fingers, and change the
//    head movement where no sudden head move, only breathing moves」
//   「keep the eys blinks」 / 「keep the eye blinks」
//
// What he was seeing on rail 10 (`IdleRpmFStanding001`, the NORMAL default
// since J-095) was NOT the clip: measured from the shipped VRMA its own head
// track moves only 7.8° over its 16.2 s loop with a 0.42°/frame step, and the
// idle damp already cuts that to 10 %. The old head path mixed the emotion
// engine's `gaze` saccade into the head (`frame.body.headYaw + gaze.x * 0.3`,
// then the clip-mode additive at 0.3), and a saccade is a STEP: `gaze.x` jumps
// between −0.6 and +0.6 instantly every 0.3–2.6 s, which moves the head up to
// 6.2° in the same frame — the "head moves weird like a bird" the owner named
// on this very rail on 2026-12-07, and the "sudden head move" of 2026-12-13.
//
// The replacement is authored, not suppressed: one slow breath clock sampled
// from the SAME `frame.t` the torso already breathes on, at two torso breaths
// (8.8 s) so there is no visible beat under 6–8 s. Amplitudes are a couple of
// degrees at most. `pinIdleHeadTracks()` (lib/idle-amplitude.ts) holds the
// clip's head/neck keys at their first frame, so a clip swap, a crossfade or
// the 28 s joint refresh can never reintroduce a head angle under the driver.
//
// Blinks are deliberately NOT part of this module: they live on the morph
// layer (`lib/vrm/blink.ts` → `avatar.updateBlink`) and keep running exactly
// as before. tests/idle-head-breath.test.ts is the guard for his second
// message — it fails if the face layer stops blinking.

/**
 * Clip ids whose resting head is driven by the breath clock below.
 *
 * Rail 10 = `IdleRpmFStanding001` (`lib/idle-rail-ship-set.ts`
 * `OWNER_IDLE_RAIL_CLIP_IDS[9]`; resolve with `idleRailClipIdAt(10)` — the
 * owner reads 1-based numbers printed on the chat room's LEFT idle rail, not
 * `lib/idle-library.ts` numbers and not C-codes).
 */
export const BREATHING_HEAD_IDLE_CLIP_IDS: ReadonlySet<string> = new Set([
  'IdleRpmFStanding001',
]);

export function isBreathingHeadIdleClip(clipId: string | null | undefined): boolean {
  return !!clipId && BREATHING_HEAD_IDLE_CLIP_IDS.has(clipId);
}

/**
 * Two torso breaths: the torso breathing in `mapFrameToVrm` is 4.4 s, so the
 * head rises and falls across a pair of them. 8.8 s is deliberately slower
 * than the "no visible beat under ~6–8 s" floor.
 */
export const IDLE_HEAD_BREATH_PERIOD_S = 8.8;

/** rad/s for the breath clock. */
export const IDLE_HEAD_BREATH_OMEGA = (2 * Math.PI) / IDLE_HEAD_BREATH_PERIOD_S;

/** Amplitude in radians: ~1.15° pitch, ~0.69° yaw, ~0.46° roll. */
export const IDLE_HEAD_BREATH_PITCH_RAD = 0.020;
export const IDLE_HEAD_BREATH_YAW_RAD = 0.012;
export const IDLE_HEAD_BREATH_ROLL_RAD = 0.008;

/** Fixed phase offsets so the three axes never sum into a visible nod. */
export const IDLE_HEAD_BREATH_YAW_PHASE = 1.7;
export const IDLE_HEAD_BREATH_ROLL_PHASE = 2.9;

export interface IdleHeadBreath {
  pitch: number;
  yaw: number;
  roll: number;
}

const _out: IdleHeadBreath = { pitch: 0, yaw: 0, roll: 0 };

/**
 * The ONLY head motion a resting idle is allowed: a continuous, bounded
 * sinusoid on the breathing clock. Pure function of time, so the same `t`
 * always yields the same head — no state, no rng, no saccade.
 */
export function idleHeadBreathAt(tMs: number, out: IdleHeadBreath = _out): IdleHeadBreath {
  const t = Number.isFinite(tMs) ? tMs : 0;
  const phase = (t / 1000) * IDLE_HEAD_BREATH_OMEGA;
  out.pitch = Math.sin(phase) * IDLE_HEAD_BREATH_PITCH_RAD;
  out.yaw = Math.sin(phase + IDLE_HEAD_BREATH_YAW_PHASE) * IDLE_HEAD_BREATH_YAW_RAD;
  out.roll = Math.sin(phase + IDLE_HEAD_BREATH_ROLL_PHASE) * IDLE_HEAD_BREATH_ROLL_RAD;
  return out;
}

/**
 * Analytic upper bound on |Δθ| between two frames of the whole breath, in
 * radians. `Σ Aᵢ · ω · dt` — every axis sampled, worst case aligned.
 */
export function idleHeadBreathMaxStepRad(fps = 60): number {
  const rate = Number.isFinite(fps) && fps > 0 ? fps : 60;
  return (IDLE_HEAD_BREATH_OMEGA / rate)
    * (IDLE_HEAD_BREATH_PITCH_RAD + IDLE_HEAD_BREATH_YAW_RAD + IDLE_HEAD_BREATH_ROLL_RAD);
}

/**
 * The retired step source, kept as an exported constant so the guard test can
 * prove the new path is calmer than the old one instead of asserting it in
 * prose. Old chain: gaze.x (±0.6) → `headYaw` (×0.3) → clip-mode additive
 * (×0.3) = ±0.054 rad; two opposite saccades are 0.108 rad (6.19°) in one
 * frame.
 */
export const RETIRED_GAZE_HEAD_STEP_RAD = 0.6 * 0.3 * 0.3 * 2;
