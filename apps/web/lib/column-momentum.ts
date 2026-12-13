// J-131 (owner 2026-12-13) — momentum for the one long left pose column.
//
// Owner, asked how the column should behave after pruning:
//   「all buttons at the chat room, all use one long scrollable list, one list
//    for pose, one list for voice.」
// and on the feel: the list must not stop dead the instant he lifts off.
//
// WHY THIS EXISTS
// `lib/wheel-nav.ts` `handleColumnWheel()` moves a rail by the wheel delta and
// stops — correct for a 10-chip poke rail, wrong for a 147-row pose list where a
// flick should glide. This module adds the glide: the notch still lands where the
// wheel is (no lag), and a decaying tail continues from where it landed. Touch
// keeps the browser's own inertia — we never take over a finger scroll.
//
// This is NOT the cast board's momentum job (J-117). It shares no code with it
// and touches no other surface; it is the one column that grew from 27 rows to
// the whole pose library.
//
// Everything here is pure: give it a scrollTop, a velocity and a delta-time and
// it returns the next numbers. No DOM, no timers — so "momentum decays to rest"
// is a test, not a claim.

/** Fraction of a wheel notch carried on as per-ms velocity. */
export const COLUMN_WHEEL_CARRY = 0.003;
/** Fastest carried velocity, px/ms (1440 px/s) — a firm flick, never a jump. */
export const COLUMN_MAX_VELOCITY = 2.4;
/** Below this the glide stops and the column is at rest (0.36 px/frame). */
export const COLUMN_MIN_VELOCITY = 0.02;
/**
 * Exponential decay rate per ms. Half-life ≈ 198 ms, and total extra travel for
 * a carried velocity `v` is `v / COLUMN_MOMENTUM_DECAY` ≈ 286 ms worth — a
 * typical 100 px notch carries ~86 px further, which reads as momentum and still
 * lands within one screen.
 */
export const COLUMN_MOMENTUM_DECAY = 0.0035;
/** A pointer that moved further than this on touch was a scroll, not a tap. */
export const TAP_SLOP_PX = 8;
/** Frame-time cap, matching the rails' other rAF loops. */
export const MOMENTUM_MAX_DT_MS = 50;

export function clampVelocity(v: number): number {
  // NaN has no direction, so it contributes nothing. An infinite velocity is a
  // direction with no magnitude — clamp it to the finite cap rather than drop it.
  if (Number.isNaN(v)) return 0;
  return Math.min(COLUMN_MAX_VELOCITY, Math.max(-COLUMN_MAX_VELOCITY, v));
}

/**
 * A wheel notch's contribution to the carried velocity. Sign follows the notch,
 * magnitude is capped, so a trackpad's momentum tail cannot fling the list.
 */
export function velocityFromWheelDelta(delta: number): number {
  if (!Number.isFinite(delta) || delta === 0) return 0;
  return clampVelocity(delta * COLUMN_WHEEL_CARRY);
}

/** Apply one wheel notch: instant landing plus the carried tail. */
export function applyWheelNotch(
  state: { top: number; velocity: number; max: number },
  delta: number,
): { top: number; velocity: number; consumed: boolean } {
  const max = Math.max(0, state.max);
  if (max <= 0 || !Number.isFinite(delta) || delta === 0) {
    return { top: state.top, velocity: 0, consumed: false };
  }
  const landing = Math.min(max, Math.max(0, state.top + delta));
  const consumed = Math.abs(landing - state.top) >= 0.5;
  if (!consumed) return { top: state.top, velocity: 0, consumed: false };
  // At the very end there is nothing left to glide through.
  const hitEnd = landing <= 0 || landing >= max;
  return {
    top: landing,
    velocity: hitEnd ? 0 : clampVelocity(state.velocity + velocityFromWheelDelta(delta)),
    consumed: true,
  };
}

export type MomentumFrame = {
  top: number;
  velocity: number;
  /** True when the glide is over — the caller must cancel its rAF loop. */
  stopped: boolean;
};

/**
 * One animation frame of decay: move by `velocity * dt`, then shrink the
 * velocity exponentially. Stops at either end and when it falls under the floor,
 * so the column always comes to rest instead of creeping.
 */
export function momentumFrame(
  state: { top: number; velocity: number; max: number },
  dtMs: number,
): MomentumFrame {
  const max = Math.max(0, state.max);
  const dt = Math.min(MOMENTUM_MAX_DT_MS, Math.max(0, Number.isFinite(dtMs) ? dtMs : 0));
  if (max <= 0 || dt === 0) return { top: state.top, velocity: 0, stopped: true };

  const moved = state.top + state.velocity * dt;
  const top = Math.min(max, Math.max(0, moved));
  const hitEnd = top <= 0 || top >= max;
  const velocity = hitEnd ? 0 : state.velocity * Math.exp(-COLUMN_MOMENTUM_DECAY * dt);
  const stopped = velocity === 0 || Math.abs(velocity) < COLUMN_MIN_VELOCITY;
  return { top, velocity: stopped ? 0 : velocity, stopped };
}

/**
 * Was this pointer gesture a scroll rather than a tap? A drag must never select
 * a chip: `ChatIdlePokeRails` asks this before it fires `onPick`.
 */
export function gestureWasDrag(dx: number, dy: number, slop: number = TAP_SLOP_PX): boolean {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return false;
  return Math.hypot(dx, dy) > slop;
}
