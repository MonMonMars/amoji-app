// Momentum for the selection fan (J-117, owner 2026-12-13).
//
// The character rail is a transform pager (`components/ArcFan.tsx`): the cards
// are absolutely positioned and moved with `translateX`, centred on a
// fractional index. That means it is NOT a native scroll container and cannot
// borrow the platform's inertia. Before J-117 a drag stepped one card per
// 42 px threshold and simply stopped on pointerup, which is exactly what the
// owner reported: "it stop right away when I scrolling".
//
// These helpers are the hand-rolled replacement. Positions are fractional card
// indexes, velocities are cards per millisecond. The motion is an exponential
// decay (fast at the lift, easing out) with:
//   • a hard rest threshold, so it stops instead of gliding forever;
//   • a hard clamp at both ends, so it cannot fling past the first/last card;
//   • a bounded glide time, as a backstop for a violent flick;
//   • a short eased snap onto the nearest card slot, so rest is pixel-stable
//     (no buzz between two cards).
//
// `grabGlide` is the re-grab: it freezes the position and zeroes the carried
// velocity, so touching a moving ring catches it instead of adding to it.

/** Fractional card index → card `offset` in the fan. */
export type FanGlidePhase = 'coast' | 'snap' | 'rest';

export interface FanGlide {
  phase: FanGlidePhase;
  /** Fractional centre index (0 … count-1). */
  pos: number;
  /** Cards per millisecond while coasting; 0 in snap/rest. */
  velocity: number;
  /** Coast time so far (ms). */
  elapsed: number;
  /** Snap start/target, and how long the snap has run. */
  snapFrom: number;
  snapTo: number;
  snapElapsed: number;
}

export interface FanMomentumConfig {
  /** Exponential decay constant: larger coasts longer. */
  tauMs: number;
  /** Below this speed the throw is over (cards/ms; 0.0008 ≈ 0.8 card/s). */
  restVelocity: number;
  /** Ceiling on a lift, so a violent flick cannot teleport (≈30 cards/s). */
  maxVelocity: number;
  /** How far back a lift looks for finger samples. */
  sampleWindowMs: number;
  /** A finger that sat still this long before lifting does not coast. */
  liftFreshnessMs: number;
  /** Backstop: never coast longer than this. */
  maxGlideMs: number;
  /** Eased settle into the nearest card slot. */
  snapMs: number;
}

export const FAN_MOMENTUM: FanMomentumConfig = {
  tauMs: 320,
  restVelocity: 0.0008,
  maxVelocity: 0.03,
  sampleWindowMs: 90,
  liftFreshnessMs: 70,
  maxGlideMs: 1600,
  snapMs: 140,
};

/** One pointer sample, clientX against a `performance.now()` timeline. */
export interface FanSample {
  x: number;
  t: number;
}

/**
 * Lift velocity of the finger in cards/ms.
 *
 * Drag left (dx < 0) advances the ring (`next`), so the returned velocity is
 * the derivative of the card index, not of the finger. Only the trailing
 * `sampleWindowMs` is used, and a finger that paused before lifting returns 0 —
 * a hold-then-release must not fling.
 */
export function liftVelocity(
  samples: readonly FanSample[],
  stepPx: number,
  now: number,
  cfg: FanMomentumConfig = FAN_MOMENTUM,
): number {
  if (!(stepPx > 0) || samples.length < 2) return 0;
  const last = samples[samples.length - 1]!;
  if (now - last.t > cfg.liftFreshnessMs) return 0;
  const cutoff = last.t - cfg.sampleWindowMs;
  const recent = samples.filter((s) => s.t >= cutoff);
  if (recent.length < 2) return 0;
  const first = recent[0]!;
  const dt = last.t - first.t;
  if (!(dt > 0)) return 0;
  const pxPerMs = (last.x - first.x) / dt;
  const cardsPerMs = -pxPerMs / stepPx;
  if (!Number.isFinite(cardsPerMs)) return 0;
  return clampVelocity(cardsPerMs, cfg);
}

export function clampVelocity(v: number, cfg: FanMomentumConfig = FAN_MOMENTUM): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(-cfg.maxVelocity, Math.min(cfg.maxVelocity, v));
}

/** Keep the centre inside the ring; never past the first or last card. */
export function clampPosition(pos: number, count: number): number {
  if (!Number.isFinite(pos)) return 0;
  if (count <= 1) return 0;
  return Math.max(0, Math.min(count - 1, pos));
}

/** The card slot the ring comes to rest on. */
export function settleIndex(pos: number, count: number): number {
  if (count <= 1) return 0;
  return Math.round(clampPosition(pos, count));
}

export function easeOutCubic(t: number): number {
  const k = Math.max(0, Math.min(1, t));
  return 1 - (1 - k) ** 3;
}

/**
 * Begin a coast from a lift. A throw too slow to carry, already on a slot,
 * rests immediately (tap / tiny nudge) instead of animating nothing.
 */
export function startGlide(
  pos: number,
  velocity: number,
  count: number,
  cfg: FanMomentumConfig = FAN_MOMENTUM,
): FanGlide {
  const clamped = clampPosition(pos, count);
  const v = clampVelocity(velocity, cfg);
  const target = settleIndex(clamped, count);
  const resting = Math.abs(v) < cfg.restVelocity && Math.abs(target - clamped) < 1e-6;
  if (resting) {
    return {
      phase: 'rest',
      pos: target,
      velocity: 0,
      elapsed: 0,
      snapFrom: target,
      snapTo: target,
      snapElapsed: 0,
    };
  }
  const coasting = Math.abs(v) >= cfg.restVelocity;
  return {
    phase: coasting ? 'coast' : 'snap',
    pos: clamped,
    velocity: coasting ? v : 0,
    elapsed: 0,
    snapFrom: clamped,
    snapTo: target,
    snapElapsed: 0,
  };
}

/**
 * Advance one frame. Pure: the caller owns the timeline. `dtMs` is capped so a
 * backgrounded tab does not integrate one huge step when it comes back.
 */
export function stepGlide(
  glide: FanGlide,
  dtMs: number,
  count: number,
  cfg: FanMomentumConfig = FAN_MOMENTUM,
): FanGlide {
  if (glide.phase === 'rest') return glide;
  const dt = Math.min(32, Math.max(0, Number.isFinite(dtMs) ? dtMs : 0));

  if (glide.phase === 'coast') {
    // Trapezoid integration of the decaying velocity: exact for the curve and
    // stable at any frame rate. `tau` sets how quickly the throw bleeds off.
    const velocity = glide.velocity * Math.exp(-dt / cfg.tauMs);
    const raw = glide.pos + ((glide.velocity + velocity) / 2) * dt;
    const pos = clampPosition(raw, count);
    const elapsed = glide.elapsed + dt;
    // End of the ring, end of the throw, or the backstop: settle now.
    if (pos !== raw || Math.abs(velocity) < cfg.restVelocity || elapsed >= cfg.maxGlideMs) {
      return {
        phase: 'snap',
        pos,
        velocity: 0,
        elapsed,
        snapFrom: pos,
        snapTo: settleIndex(pos, count),
        snapElapsed: 0,
      };
    }
    return { phase: 'coast', pos, velocity, elapsed, snapFrom: glide.snapFrom, snapTo: glide.snapTo, snapElapsed: 0 };
  }

  // snap: eased 140 ms landing on the slot, then genuinely at rest.
  const snapElapsed = glide.snapElapsed + dt;
  const k = Math.min(1, snapElapsed / cfg.snapMs);
  const pos = glide.snapFrom + (glide.snapTo - glide.snapFrom) * easeOutCubic(k);
  if (k >= 1) {
    return {
      phase: 'rest',
      pos: glide.snapTo,
      velocity: 0,
      elapsed: glide.elapsed,
      snapFrom: glide.snapFrom,
      snapTo: glide.snapTo,
      snapElapsed,
    };
  }
  return { ...glide, pos, snapElapsed };
}

/**
 * Re-grab. Touching a moving ring catches it where it is: the carried velocity
 * is dropped, nothing snaps, and the next flick starts from this position with
 * its own velocity (`startGlide` replaces, never adds).
 */
export function grabGlide(glide: FanGlide, count: number): FanGlide {
  return {
    phase: 'rest',
    pos: clampPosition(glide.pos, count),
    velocity: 0,
    elapsed: glide.elapsed,
    snapFrom: clampPosition(glide.pos, count),
    snapTo: settleIndex(glide.pos, count),
    snapElapsed: 0,
  };
}
