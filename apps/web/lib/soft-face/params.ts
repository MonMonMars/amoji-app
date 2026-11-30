// Soft face — pure state → parameters.
//
// This is the original 2D illustrated face ("Mira"). It is NOT a copy of any
// existing app's art: no image, audio, sprite sheet or traced shape is used.
// Everything is Canvas 2D geometry authored here, in the same class as a warm
// illustrated human face (sclera + iris + lids + brows + lips), not a
// reproduction of any character.
//
// The module is deliberately renderer-free so it can be unit tested and
// benchmarked in Node:
//   emotion hints (lib/face-emotion.ts) ─┐
//   voice level (lib/speech.ts)          ├─▶ advanceSoftFace() ─▶ pose ─▶ painter
//   chat status / gaze / reduced motion  ┘
//
// Every landmark is expressed in units of `s = min(w, h)` (see layout.ts), so
// the same numbers stay circular and proportional at any CSS box.
//
// One rAF loop per face lives in components/SoftFaceCompanion.tsx — this file
// never schedules timers.

export type SoftFaceStatus = 'idle' | 'thinking' | 'speaking' | 'listening';

/** Channels the face actually moves. All unit-scaled, no pixels here. */
export interface SoftFaceTargets {
  /** 1 = resting open, >1 wide, 0 shut. Blink multiplies this. */
  lid: number;
  /** −0.4 (pressed down) … 1 (raised). */
  browRaise: number;
  /** −1 inner ends down (anger) … 1 inner ends up (sad / worried). */
  browTilt: number;
  /** −1 left brow lifted … 1 right brow lifted. */
  browAsym: number;
  /** −1 corners pulled down … 1 corners lifted. */
  smile: number;
  /** 0 … 1 aperture. Driven by voice, not by the emotion table alone. */
  mouthOpen: number;
  /** 0 … 1 narrower / rounder (surprise, disgust, anger press). */
  pucker: number;
  /** 0 … 1 cheek warmth. */
  blush: number;
  /** 0 … 1 cheek lift under the eyes (joy). Can go negative for sorrow. */
  cheekLift: number;
  /** 0 … 1 nose wrinkle (disgust). */
  noseWrinkle: number;
  gazeX: number;
  gazeY: number;
  /** Idle bob amplitude scale. */
  bounce: number;
}

export interface SoftFacePose extends SoftFaceTargets {
  /** 0 open … 1 fully shut. Already folded out of `lid`. */
  blink: number;
  /** Vertical idle bob in s-units. */
  bob: number;
  /** Visible aperture after blink/silence gating, 0 … 1. */
  aperture: number;
  /** 0 wide … 1 round. Viseme-ish shaping while speaking. */
  mouthRound: number;
  /** Effective mouth half-width multiplier. */
  mouthWidth: number;
}

export interface SoftFaceInput {
  /** `faceHintsFromEmotion()` output — the same hints the robot face gets. */
  hints?: Record<string, number> | null;
  /** The same ChatStatus the status plate shows. */
  status?: SoftFaceStatus;
  /** `sampleSpeech().mouth` (0 … 1), or 0 in silence. */
  voice?: number;
  /** Gaze target −1 … 1, same convention as AmojiFace.setLook(). */
  lookX?: number;
  lookY?: number;
  reducedMotion?: boolean;
}

export interface SoftFaceState {
  /** Monotonic face clock, advanced by dt only (never wall-clock). */
  time: number;
  /** Smoothed channels — the values the painter reads. */
  lid: number;
  browRaise: number;
  browTilt: number;
  browAsym: number;
  smile: number;
  pucker: number;
  blush: number;
  cheekLift: number;
  noseWrinkle: number;
  gazeX: number;
  gazeY: number;
  bounce: number;
  mouthOpen: number;
  /** True while a voice sample is above the silence floor. */
  speaking: boolean;
  /** Viseme-ish timer phase, advanced only while speaking. */
  speechPhase: number;
  /** Idle micro-saccade offset (added to `gazeX/Y`). */
  saccadeX: number;
  saccadeY: number;
  saccadeTargetX: number;
  saccadeTargetY: number;
  nextSaccadeAt: number;
  saccadeCount: number;
  /** Blink machine. `blinkFactor` 1 = shut. */
  blinkFactor: number;
  blinkStartAt: number;
  lastBlinkAt: number;
  nextBlinkAt: number;
  blinkCount: number;
  blinking: boolean;
  /** Reduced motion: one-frame closure marker. */
  instantBlinkAt: number;
  /** Temporary reaction (poke / laugh / move) layered over the mood. */
  reaction: string;
  reactionUntil: number;
  reactionIntensity: number;
  /** True while the user asked for reduced motion. */
  reduced: boolean;
  /** Scratch target object — reused every frame, never allocated. */
  targets: SoftFaceTargets;
  /** Scratch pose object — reused every frame. */
  pose: SoftFacePose;
  /** Scratch hint map for the status/reaction layer. */
  scratchHints: Record<string, number>;
}

export const BLINK_CLOSE_MS = 70;
export const BLINK_HOLD_MS = 18;
export const BLINK_OPEN_MS = 150;
export const BLINK_REFRACTORY_MS = 240;
export const BLINK_MIN_GAP_MS = 2200;
export const BLINK_MAX_GAP_MS = 5200;
/** One frame of silence is a closed mouth (see tests). */
export const SILENCE_FLOOR = 0.001;

const NEUTRAL_TARGETS: SoftFaceTargets = {
  lid: 1,
  browRaise: 0,
  browTilt: 0,
  browAsym: 0,
  smile: 0.08,
  mouthOpen: 0,
  pucker: 0,
  blush: 0.06,
  cheekLift: 0,
  noseWrinkle: 0,
  gazeX: 0,
  gazeY: 0,
  bounce: 0.5,
};

export const SOFT_FACE_NEUTRAL: Readonly<SoftFaceTargets> = Object.freeze({ ...NEUTRAL_TARGETS });

/**
 * THE one table to tune expression. Values are absolute targets, blended by
 * hint weight; anything omitted keeps its neutral value.
 *
 * Tests assert the landmark direction of each of the five core moods, so a
 * sign flip (sad corners lifting, angry brows rising) cannot ship silently.
 */
export const SOFT_FACE_EMOTIONS: Readonly<Record<string, Partial<SoftFaceTargets>>> = Object.freeze({
  joy: { lid: 0.74, browRaise: 0.16, smile: 0.92, blush: 0.3, cheekLift: 0.85, mouthOpen: 0.05, bounce: 0.8 },
  excitement: { lid: 1.1, browRaise: 0.44, smile: 0.74, blush: 0.22, cheekLift: 0.5, mouthOpen: 0.12, bounce: 1 },
  love: { lid: 0.7, browRaise: 0.1, smile: 0.8, blush: 0.72, cheekLift: 0.7, gazeY: -0.05 },
  contentment: { lid: 0.58, browRaise: 0.06, smile: 0.5, blush: 0.26, cheekLift: 0.45 },
  pride: { lid: 0.68, browRaise: 0.22, smile: 0.66, blush: 0.2, cheekLift: 0.55 },
  sadness: { lid: 0.62, browRaise: 0.16, browTilt: 0.92, smile: -0.74, blush: 0.05, cheekLift: -0.25, gazeY: 0.42 },
  shame: { lid: 0.58, browTilt: 0.6, smile: -0.5, blush: 0.5, gazeY: 0.55 },
  guilt: { lid: 0.6, browTilt: 0.55, smile: -0.42, blush: 0.42, gazeY: 0.35 },
  anger: { lid: 0.52, browRaise: -0.3, browTilt: -0.98, smile: -0.36, pucker: 0.42, noseWrinkle: 0.35, blush: 0.14 },
  jealousy: { lid: 0.52, browTilt: -0.6, smile: -0.28, pucker: 0.24, gazeX: 0.18 },
  disgust: { lid: 0.66, browTilt: -0.3, smile: -0.56, noseWrinkle: 0.95, pucker: 0.2 },
  contempt: { lid: 0.55, browTilt: -0.35, browAsym: 0.35, smile: 0.12, gazeX: 0.22 },
  surprise: { lid: 1.38, browRaise: 0.95, smile: 0.04, mouthOpen: 0.55, pucker: 0.62, blush: 0.12, bounce: 0.7 },
  fear: { lid: 1.28, browRaise: 0.72, browTilt: 0.5, smile: -0.35, mouthOpen: 0.24, blush: 0.08 },
  embarrassment: { lid: 0.72, browTilt: 0.34, smile: 0.2, blush: 0.95, gazeY: 0.3 },
  confusion: { lid: 0.9, browAsym: 0.85, browRaise: 0.12, smile: -0.08, mouthOpen: 0.08, gazeX: -0.2 },
  relief: { lid: 0.56, smile: 0.46, browRaise: 0.12, blush: 0.16 },
  boredom: { lid: 0.5, browTilt: -0.2, smile: -0.16, gazeX: 0.3, bounce: 0.25 },
});

/** Transient states own the face while the chat is in them (same as the SDK). */
export const SOFT_FACE_STATUS: Readonly<Record<Exclude<SoftFaceStatus, 'speaking'>, Partial<SoftFaceTargets>>> = Object.freeze({
  idle: {},
  thinking: { lid: 0.76, browAsym: 0.4, browRaise: 0.08, gazeX: -0.32, gazeY: -0.46, smile: 0.02 },
  listening: { lid: 1.06, browRaise: 0.16, smile: 0.14, gazeY: -0.04, blush: 0.1 },
});

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const num = (v: unknown, fallback: number): number =>
  (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** Deterministic pseudo-random in [0,1) — no Math.random, so tests and SSR agree. */
export function softFaceNoise(index: number, salt = 1): number {
  let h = (Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(salt, 0x85ebca6b)) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function resetTargets(out: SoftFaceTargets): void {
  out.lid = NEUTRAL_TARGETS.lid;
  out.browRaise = NEUTRAL_TARGETS.browRaise;
  out.browTilt = NEUTRAL_TARGETS.browTilt;
  out.browAsym = NEUTRAL_TARGETS.browAsym;
  out.smile = NEUTRAL_TARGETS.smile;
  out.mouthOpen = 0;
  out.pucker = 0;
  out.blush = NEUTRAL_TARGETS.blush;
  out.cheekLift = 0;
  out.noseWrinkle = 0;
  out.gazeX = 0;
  out.gazeY = 0;
  out.bounce = NEUTRAL_TARGETS.bounce;
}

function applyTarget(out: SoftFaceTargets, key: keyof SoftFaceTargets, value: number): void {
  out[key] = value;
}

/**
 * Blend emotion hint weights into a reusable target object.
 * Returns the dominant strength 0 … 1 (used to suppress idle motion).
 */
export function blendEmotionTargets(
  hints: Record<string, number> | null | undefined,
  out: SoftFaceTargets,
): number {
  resetTargets(out);
  if (!hints) return 0;
  let sum = 0;
  let top = 0;
  for (const key of Object.keys(hints)) {
    const w = clamp01(num(hints[key], 0));
    if (w < 0.08 || !SOFT_FACE_EMOTIONS[key]) continue;
    sum += w;
    if (w > top) top = w;
  }
  if (sum <= 0) return 0;
  const scale = Math.min(1, sum);
  for (const key of Object.keys(hints)) {
    const w = clamp01(num(hints[key], 0));
    if (w < 0.08) continue;
    const table = SOFT_FACE_EMOTIONS[key];
    if (!table) continue;
    const share = (w / sum) * scale;
    for (const channel of Object.keys(table) as (keyof SoftFaceTargets)[]) {
      const neutral = NEUTRAL_TARGETS[channel];
      out[channel] += ((table[channel] ?? neutral) - neutral) * share;
    }
  }
  return Math.min(1, top);
}

/** Copy a status override (thinking / listening) into the target object. */
export function applyStatusTargets(status: SoftFaceInput['status'], out: SoftFaceTargets): void {
  if (!status || status === 'speaking') return;
  const table = SOFT_FACE_STATUS[status];
  if (!table) return;
  for (const channel of Object.keys(table) as (keyof SoftFaceTargets)[]) {
    applyTarget(out, channel, table[channel] ?? NEUTRAL_TARGETS[channel]);
  }
}

/** Same contract as AmojiFace.setExpression(): a named state + hold window. */
export function setSoftFaceReaction(
  state: SoftFaceState,
  name: string,
  intensity = 1,
  holdMs = 700,
): void {
  if (!SOFT_FACE_EMOTIONS[name]) return;
  state.reaction = name;
  state.reactionIntensity = clamp01(intensity);
  state.reactionUntil = state.time + Math.max(0, holdMs);
}

export function createSoftFaceState(): SoftFaceState {
  return {
    time: 0,
    lid: NEUTRAL_TARGETS.lid,
    browRaise: 0,
    browTilt: 0,
    browAsym: 0,
    smile: NEUTRAL_TARGETS.smile,
    pucker: 0,
    blush: NEUTRAL_TARGETS.blush,
    cheekLift: 0,
    noseWrinkle: 0,
    gazeX: 0,
    gazeY: 0,
    bounce: NEUTRAL_TARGETS.bounce,
    mouthOpen: 0,
    speaking: false,
    speechPhase: 0,
    saccadeX: 0,
    saccadeY: 0,
    saccadeTargetX: 0,
    saccadeTargetY: 0,
    nextSaccadeAt: 900,
    saccadeCount: 0,
    blinkFactor: 0,
    blinkStartAt: -Infinity,
    lastBlinkAt: -Infinity,
    nextBlinkAt: 2400,
    blinkCount: 0,
    blinking: false,
    instantBlinkAt: -Infinity,
    reduced: false,
    reaction: '',
    reactionUntil: 0,
    reactionIntensity: 0,
    targets: { ...NEUTRAL_TARGETS },
    pose: {
      ...NEUTRAL_TARGETS,
      blink: 0,
      bob: 0,
      aperture: 0,
      mouthRound: 0,
      mouthWidth: 1,
    },
    scratchHints: {},
  };
}

const ease = (dt: number, tauMs: number): number => 1 - Math.exp(-dt / Math.max(1, tauMs));

function blinkScheduleGap(state: SoftFaceState): number {
  const n = softFaceNoise(state.blinkCount, 7);
  return BLINK_MIN_GAP_MS + n * (BLINK_MAX_GAP_MS - BLINK_MIN_GAP_MS);
}

function updateBlink(state: SoftFaceState, dt: number, reduced: boolean): void {
  if (reduced) {
    // No animation: a single-frame lid change, then straight back to open.
    if (state.time >= state.nextBlinkAt && state.time - state.lastBlinkAt >= BLINK_REFRACTORY_MS) {
      state.blinkFactor = 1;
      state.lastBlinkAt = state.time;
      state.blinkCount += 1;
      state.nextBlinkAt = state.time + blinkScheduleGap(state);
      state.instantBlinkAt = state.time;
    } else if (state.blinkFactor > 0) {
      state.blinkFactor = 0;
    }
    state.blinking = false;
    return;
  }

  if (!state.blinking && state.time >= state.nextBlinkAt) {
    if (state.time - state.lastBlinkAt >= BLINK_REFRACTORY_MS) {
      state.blinking = true;
      state.blinkStartAt = state.time;
      state.lastBlinkAt = state.time;
      state.blinkCount += 1;
      state.nextBlinkAt = state.time + blinkScheduleGap(state);
    } else {
      // Refractory: skip this trigger rather than fire a double blink.
      state.nextBlinkAt = state.time + BLINK_MIN_GAP_MS;
    }
  }

  if (!state.blinking) {
    state.blinkFactor += (0 - state.blinkFactor) * ease(dt, 30);
    if (state.blinkFactor < 0.001) state.blinkFactor = 0;
    return;
  }

  const elapsed = state.time - state.blinkStartAt;
  const closeEnd = BLINK_CLOSE_MS;
  const holdEnd = closeEnd + BLINK_HOLD_MS;
  const openEnd = holdEnd + BLINK_OPEN_MS;
  if (elapsed < closeEnd) {
    const k = elapsed / closeEnd;
    state.blinkFactor = k * k * (3 - 2 * k); // fast close, eased
  } else if (elapsed < holdEnd) {
    state.blinkFactor = 1;
  } else if (elapsed < openEnd) {
    const k = (elapsed - holdEnd) / BLINK_OPEN_MS;
    state.blinkFactor = 1 - k * k * (3 - 2 * k); // slower open
  } else {
    state.blinkFactor = 0;
    state.blinking = false;
  }
}

const SACCADE_MIN_MS = 520;
const SACCADE_MAX_MS = 1900;

function updateSaccade(state: SoftFaceState, dt: number, idle: boolean): void {
  if (!idle) {
    state.saccadeTargetX = 0;
    state.saccadeTargetY = 0;
  } else if (state.time >= state.nextSaccadeAt) {
    const n = state.saccadeCount++;
    state.saccadeTargetX = (softFaceNoise(n, 11) * 2 - 1) * 0.16;
    state.saccadeTargetY = (softFaceNoise(n, 29) * 2 - 1) * 0.1;
    state.nextSaccadeAt = state.time + SACCADE_MIN_MS + softFaceNoise(n, 41) * (SACCADE_MAX_MS - SACCADE_MIN_MS);
  }
  const k = ease(dt, 70);
  state.saccadeX += (state.saccadeTargetX - state.saccadeX) * k;
  state.saccadeY += (state.saccadeTargetY - state.saccadeY) * k;
}

/** Blend a named emotion table over the current targets (reaction layer). */
function applyReaction(state: SoftFaceState, out: SoftFaceTargets): void {
  if (!state.reaction || state.time >= state.reactionUntil) {
    state.reaction = '';
    return;
  }
  const table = SOFT_FACE_EMOTIONS[state.reaction];
  if (!table) return;
  const k = state.reactionIntensity;
  for (const channel of Object.keys(table) as (keyof SoftFaceTargets)[]) {
    const neutral = NEUTRAL_TARGETS[channel];
    out[channel] += ((table[channel] ?? neutral) - neutral) * k;
  }
}

/** Resolve the requested emotional targets for this frame into `state.targets`. */
export function resolveSoftFaceTargets(state: SoftFaceState, input: SoftFaceInput): number {
  const status = input.status ?? 'idle';
  const ownFace = status === 'thinking' || status === 'listening';
  const strength = ownFace
    ? 1
    : blendEmotionTargets(input.hints, state.targets);
  if (ownFace) {
    resetTargets(state.targets);
    applyStatusTargets(status, state.targets);
  }
  applyReaction(state, state.targets);
  return strength;
}

const silence = (v: number): boolean => !(v > SILENCE_FLOOR);

/**
 * Advance one frame. Mutates `state` only; returns the same state for chaining.
 * Pure w.r.t. inputs (the only clock is `state.time`).
 */
export function advanceSoftFace(
  state: SoftFaceState,
  input: SoftFaceInput,
  dtMs: number,
): SoftFaceState {
  const dt = clamp(num(dtMs, 0), 0, 64);
  state.time += dt;

  const strength = resolveSoftFaceTargets(state, input);
  const reduced = input.reducedMotion === true;
  state.reduced = reduced;
  updateBlink(state, dt, reduced);

  const voice = clamp01(num(input.voice, 0));
  const status = input.status ?? 'idle';
  const idle = strength < 0.06 && silence(voice) && status === 'idle' && !state.reaction;
  updateSaccade(state, dt, idle && !reduced);

  const kLid = ease(dt, 90);
  const kBrow = ease(dt, 110);
  const kMouth = ease(dt, 120);
  const kBlush = ease(dt, 220);
  const kGaze = ease(dt, 80);

  const t = state.targets;
  state.lid += (t.lid - state.lid) * kLid;
  state.browRaise += (t.browRaise - state.browRaise) * kBrow;
  state.browTilt += (t.browTilt - state.browTilt) * kBrow;
  state.browAsym += (t.browAsym - state.browAsym) * kBrow;
  state.smile += (t.smile - state.smile) * kMouth;
  state.pucker += (t.pucker - state.pucker) * kMouth;
  state.blush += (t.blush - state.blush) * kBlush;
  state.cheekLift += (t.cheekLift - state.cheekLift) * kBrow;
  state.noseWrinkle += (t.noseWrinkle - state.noseWrinkle) * kBrow;
  state.bounce += (t.bounce - state.bounce) * kBlush;
  state.gazeX += (clamp(t.gazeX + num(input.lookX, 0), -1, 1) - state.gazeX) * kGaze;
  state.gazeY += (clamp(t.gazeY + num(input.lookY, 0), -1, 1) - state.gazeY) * kGaze;

  // Lipsync: a silent frame is a closed mouth. A voiced frame attacks fast so
  // the aperture never lags a syllable; upstream (lib/speech.ts) already
  // smooths the signal, so there is no second metronome here.
  //
  // Silence still honours a *posed* mouth (surprise's small round "oh"), but a
  // closed pose snaps to zero on the same frame — the lipsync contract.
  if (silence(voice)) {
    state.speaking = false;
    const posed = clamp01(t.mouthOpen);
    if (posed <= 0.02) state.mouthOpen = 0;
    else state.mouthOpen += (posed - state.mouthOpen) * ease(dt, 90);
  } else {
    state.speaking = true;
    state.mouthOpen += (voice - state.mouthOpen) * ease(dt, 32);
    state.speechPhase += dt * (0.7 + voice * 0.9);
  }
  state.mouthOpen = clamp01(state.mouthOpen);

  writePose(state);
  return state;
}

/** Snapshot the smoothed channels into the reusable pose object. */
export function writePose(state: SoftFaceState): SoftFacePose {
  const p = state.pose;
  // Effective openness: blink is already folded in, so the painter and tests
  // read the same number.
  p.lid = clamp(state.lid * (1 - state.blinkFactor), 0, 1.5);
  p.browRaise = clamp(state.browRaise, -0.6, 1.2);
  p.browTilt = clamp(state.browTilt, -1, 1);
  p.browAsym = clamp(state.browAsym, -1, 1);
  p.smile = clamp(state.smile, -1, 1);
  p.pucker = clamp01(state.pucker);
  p.blush = clamp01(state.blush);
  p.cheekLift = clamp(state.cheekLift, -0.6, 1);
  p.noseWrinkle = clamp01(state.noseWrinkle);
  p.bounce = clamp01(state.bounce);
  p.blink = clamp01(state.blinkFactor);
  p.gazeX = clamp(state.gazeX + state.saccadeX, -1, 1);
  p.gazeY = clamp(state.gazeY + state.saccadeY, -1, 1);
  p.aperture = clamp01(state.mouthOpen);
  // Viseme-ish: while speaking the mouth alternates between wide and round,
  // so it is not one ellipse that only scales. Silence relaxes to neutral.
  const viseme = state.speaking
    ? 0.5 + 0.5 * Math.sin(state.speechPhase * 0.028 + p.aperture * 2.2)
    : 0.18;
  p.mouthRound = clamp01(p.pucker * 0.9 + viseme * (state.speaking ? 0.42 : 0.1));
  p.mouthWidth = 1 - 0.3 * p.pucker - 0.14 * (state.speaking ? viseme : 0) + 0.08 * Math.abs(p.smile);
  p.bob = state.reduced ? 0 : Math.sin(state.time * 0.00105) * 0.008 * (0.35 + 0.65 * p.bounce);
  return p;
}

/** Read a moment of the current pose (test/bench helper; no allocation). */
export function softFacePose(state: SoftFaceState): SoftFacePose {
  return writePose(state);
}
