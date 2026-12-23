// J-209 — quiet NPC idle-pose rotation + clean recovery after poke bursts
// and strange movement.
//
// Owner request (verbatim, 2026-12-23):
// "about the poke response, now is very fast, I like it, but after a multi
// poke, the person will blended in strange shape.  can you please update the
// idle pose every time after many poke or after some strange movement or after
// a certain time.  I think we can update and change the idle pose every 10 to
// 20 seconds, same as many NPC in the game, if no interaction for 10 seconds,
// it will change idle poses."
//
// Two jobs, one explicit clock:
//   1. Recovery: a rapid multi-poke burst (or sustained strange motion:
//      grab/dance/sing/poke overlap) leaves the cached additive bases and
//      FootPlanter lean in a blended shape. Once the motion settles, the
//      canvas re-anchors those layers and re-blends the idle.
//   2. Rotation: after 10 s with no interaction, advance to another calm stand
//      every 10–20 s (full jitter). The clip choice still goes through
//      `nextQuietMotionClip` so J-081's same-author-family guard is intact.

import { POKE_REACTION_MS } from './poke-hit';
import { nextQuietMotionClip } from './idle-motion-cadence';

/** No interaction for this long before the NPC pose rotation may fire. */
export const IDLE_POSE_QUIET_MS = 10_000;

/** Shortest dwell on one pose before the next rotation. */
export const IDLE_POSE_ROTATE_MIN_MS = 10_000;

/** Longest dwell on one pose before the next rotation (full jitter). */
export const IDLE_POSE_ROTATE_MAX_MS = 20_000;

/** Pokes closer together than this belong to the same burst. */
export const IDLE_POKE_BURST_WINDOW_MS = 4_000;

/** Pokes in one burst that mark it as a multi-poke. */
export const IDLE_POKE_BURST_MIN = 3;

/** Wait for the LAST poke recoil to finish, then a short settle. */
export const IDLE_POKE_RECOVERY_SETTLE_MS = POKE_REACTION_MS + 250;

/** Continuous boost/grab/performance this long counts as strange motion. */
export const IDLE_STRESS_SUSTAIN_MS = 2_500;

/** Let the skeleton settle after sustained motion stops before re-anchoring. */
export const IDLE_STRESS_RECOVERY_SETTLE_MS = 250;

const HOLD_REFRESH_MS = 250;

export type IdleRecoveryReason = 'poke-burst' | 'strange-motion';
export type IdlePoseRng = () => number;

export interface IdlePoseDirectorState {
  /** Last real interaction (pointer, poke, wheel, or a held room state). */
  lastInteractionAt: number;
  /** When the next automatic pose beat may land (quiet gate is separate). */
  nextRotationAt: number;
  /** Rotating index into the same-family candidate list. */
  rotationStep: number;
  lastPokeAt: number | null;
  pokeBurstCount: number;
  stressSince: number | null;
  stressSustained: boolean;
  pendingRecovery: IdleRecoveryReason | null;
  recoveryAt: number | null;
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

/** Full-jitter pose dwell in [10 s, 20 s]. */
export function pickIdlePoseRotationDelay(rng: IdlePoseRng = Math.random): number {
  const span = IDLE_POSE_ROTATE_MAX_MS - IDLE_POSE_ROTATE_MIN_MS;
  return IDLE_POSE_ROTATE_MIN_MS + clamp01(rng()) * span;
}

export function createIdlePoseDirector(
  now: number,
  _rng: IdlePoseRng = Math.random,
): IdlePoseDirectorState {
  return {
    lastInteractionAt: now,
    nextRotationAt: now + IDLE_POSE_QUIET_MS,
    rotationStep: 0,
    lastPokeAt: null,
    pokeBurstCount: 0,
    stressSince: null,
    stressSustained: false,
    pendingRecovery: null,
    recoveryAt: null,
  };
}

/** Any real user interaction restarts the 10 s quiet gate. */
export function noteIdleInteraction(
  state: IdlePoseDirectorState,
  now: number,
): IdlePoseDirectorState {
  return {
    ...state,
    lastInteractionAt: now,
    nextRotationAt: now + IDLE_POSE_QUIET_MS,
  };
}

/**
 * While speech, a game, a performance or a grab owns the body, keep pushing
 * the quiet anchor forward so a rotation cannot fire mid-reply or the instant
 * a performance ends. Throttled to 250 ms so a 60 fps loop allocates little.
 */
export function holdIdleRotation(
  state: IdlePoseDirectorState,
  now: number,
): IdlePoseDirectorState {
  if (now - state.lastInteractionAt < HOLD_REFRESH_MS) return state;
  return {
    ...state,
    lastInteractionAt: now,
    nextRotationAt: now + IDLE_POSE_QUIET_MS,
  };
}

/** True once she has been quiet ≥10 s and the current dwell has elapsed. */
export function idlePoseRotationDue(state: IdlePoseDirectorState, now: number): boolean {
  return now - state.lastInteractionAt >= IDLE_POSE_QUIET_MS && now >= state.nextRotationAt;
}

/** A pose beat landed (rotation or same-clip rebuild); draw the next 10–20 s. */
export function noteIdleRotation(
  state: IdlePoseDirectorState,
  now: number,
  rng: IdlePoseRng = Math.random,
): IdlePoseDirectorState {
  return {
    ...state,
    nextRotationAt: now + pickIdlePoseRotationDelay(rng),
    rotationStep: state.rotationStep + 1,
  };
}

/** Another writer (owner/content pin, recovery) changed the pose; keep step. */
export function deferIdleRotation(
  state: IdlePoseDirectorState,
  now: number,
  rng: IdlePoseRng = Math.random,
): IdlePoseDirectorState {
  return {
    ...state,
    nextRotationAt: now + pickIdlePoseRotationDelay(rng),
  };
}

/**
 * Record a committed poke. Pokes count as interaction; a burst of
 * `IDLE_POKE_BURST_MIN` within `IDLE_POKE_BURST_WINDOW_MS` schedules a clean
 * shape recovery once the final recoil has finished.
 */
export function noteIdlePoke(
  state: IdlePoseDirectorState,
  now: number,
): IdlePoseDirectorState {
  const inBurst =
    state.lastPokeAt !== null
    && now - state.lastPokeAt <= IDLE_POKE_BURST_WINDOW_MS;
  const pokeBurstCount = inBurst ? state.pokeBurstCount + 1 : 1;
  const next = noteIdleInteraction(state, now);
  if (pokeBurstCount < IDLE_POKE_BURST_MIN) {
    return { ...next, lastPokeAt: now, pokeBurstCount };
  }
  return {
    ...next,
    lastPokeAt: now,
    pokeBurstCount,
    pendingRecovery: state.pendingRecovery ?? 'poke-burst',
    recoveryAt: now + IDLE_POKE_RECOVERY_SETTLE_MS,
  };
}

/**
 * Track sustained body stress (overlapping poke boost, hand drag, perf clip,
 * mini-game, move). Stress that lasts beyond `IDLE_STRESS_SUSTAIN_MS` queues
 * one recovery after it stops.
 */
export function noteIdleStress(
  state: IdlePoseDirectorState,
  now: number,
  active: boolean,
): IdlePoseDirectorState {
  if (active) {
    if (state.stressSince === null) {
      return { ...state, stressSince: now, stressSustained: false };
    }
    if (!state.stressSustained && now - state.stressSince >= IDLE_STRESS_SUSTAIN_MS) {
      return { ...state, stressSustained: true };
    }
    return state;
  }
  if (state.stressSince === null) return state;
  const sustained =
    state.stressSustained || now - state.stressSince >= IDLE_STRESS_SUSTAIN_MS;
  if (!sustained) {
    return { ...state, stressSince: null, stressSustained: false };
  }
  const settleAt = now + IDLE_STRESS_RECOVERY_SETTLE_MS;
  return {
    ...state,
    stressSince: null,
    stressSustained: false,
    pendingRecovery: state.pendingRecovery ?? 'strange-motion',
    recoveryAt: state.recoveryAt === null ? settleAt : Math.min(state.recoveryAt, settleAt),
  };
}

/** Recovery reason once its settle timer has elapsed, else null. */
export function dueIdleRecovery(
  state: IdlePoseDirectorState,
  now: number,
): IdleRecoveryReason | null {
  if (!state.pendingRecovery || state.recoveryAt === null) return null;
  return now >= state.recoveryAt ? state.pendingRecovery : null;
}

/** Recovery ran: clear the burst/stress tracker for the next cycle. */
export function clearIdleRecovery(
  state: IdlePoseDirectorState,
): IdlePoseDirectorState {
  return {
    ...state,
    lastPokeAt: null,
    pokeBurstCount: 0,
    stressSince: null,
    stressSustained: false,
    pendingRecovery: null,
    recoveryAt: null,
  };
}

/**
 * Choose the next calm, same-family stand. Delegates to
 * `nextQuietMotionClip` so banned/retired/farewell/performance/cross-family
 * clips stay out (the frankenstein-blend guard).
 */
export function pickIdleRotationClip(
  availableIds: readonly string[],
  currentClipId: string | null | undefined,
  step: number,
): string | null {
  return nextQuietMotionClip(availableIds, currentClipId, step);
}
