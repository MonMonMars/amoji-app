'use client';
// Input policy for the overlapping card fans (ArcFan).
//
// The fans used to step on any pointer delta larger than 42px horizontally.
// A vertical page scroll always carries some sideways finger drift, so a
// single scroll could fire many steps — and each step used to start a greeting
// (owner report 2026-11-25: "many many hi and hello at the same time").
//
// Stepping is now only a drag whose sideways travel clearly dominates. A
// scroll stays a scroll; nothing on the voice path sees it.

/** One pointer-move worth of step intent, or 'none'. */
export type FanDragIntent = 'prev' | 'next' | 'none';

/** Sideways travel needed before a drag counts as a step. */
export const FAN_DRAG_THRESHOLD = 42;
/**
 * Horizontal travel must beat vertical travel by this factor. 1.2 keeps a
 * deliberate fast swipe working while a mostly-vertical scroll (with drift)
 * never steps.
 */
export const FAN_DRAG_DOMINANCE = 1.2;

export function fanDragIntent(
  dx: number,
  dy: number,
  threshold = FAN_DRAG_THRESHOLD,
  dominance = FAN_DRAG_DOMINANCE,
): FanDragIntent {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return 'none';
  if (Math.abs(dx) < threshold) return 'none';
  if (Math.abs(dx) <= Math.abs(dy) * dominance) return 'none';
  // Drag left → next card, drag right → previous card (same as before).
  return dx < 0 ? 'next' : 'prev';
}

// ── Continuous pan + momentum (J-117, owner 2026-12-13) ─────────────────────
//
// The ring now follows the finger continuously and coasts after the lift, so
// the gesture has to claim an axis once instead of stepping every 42 px. The
// claim is deliberately small: it decides between "this is a sideways pan" and
// "this is the page scrolling", and the page must win a vertical scroll
// outright — the fan never calls preventDefault, it only stops tracking.

/** Travel before the gesture commits to an axis. */
export const FAN_DRAG_CLAIM = 8;
/**
 * Travel under which a release is still a tap. A real finger tap wanders a few
 * px; anything past this was a drag and must NOT select the card it ends on
 * (the classic inertia bug).
 */
export const FAN_TAP_SLOP = 10;

/** Which axis the gesture has claimed, or 'none' while still undecided. */
export type FanAxis = 'x' | 'y' | 'none';

/**
 * Claim the axis for a pointer gesture. Sideways must dominate by the same
 * `FAN_DRAG_DOMINANCE` factor the stepping policy used, so a scroll with
 * sideways drift still reads as a scroll.
 */
export function fanDragClaim(
  dx: number,
  dy: number,
  claim = FAN_DRAG_CLAIM,
  dominance = FAN_DRAG_DOMINANCE,
): FanAxis {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return 'none';
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax < claim && ay < claim) return 'none';
  if (ax >= claim && ax > ay * dominance) return 'x';
  if (ay >= claim && ay > ax * dominance) return 'y';
  return 'none';
}

/** True when this gesture must not be treated as a tap on a card. */
export function fanWasDrag(travel: number, slop = FAN_TAP_SLOP): boolean {
  return Number.isFinite(travel) && travel > slop;
}
