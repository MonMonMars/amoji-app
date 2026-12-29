/**
 * J-138 — WHAT TO DO WHEN THE HELD CAPTURE ENDS.
 *
 * Owner (2026-12-13): 「the mic in iphone still not stable, sometimes can work,
 * but most of the time not working, and it stoppes very soon even it works」.
 * Asked when it stops he answered 「no pattern」, so the stop is not a timer:
 * it is the platform ending a session at an arbitrary moment (a route change,
 * an interruption, the screen locking, another capture taking the one iOS
 * audio session).
 *
 * Two wrong answers have shipped already:
 *   1. J-101 latched always-on OFF for the whole load on the first
 *      `track-ended`. A transient hiccup became "this phone's mic is broken".
 *   2. The latch was cleared ONLY by a tap, so the owner had to notice a dead
 *      orb and press it — his 「most of the time not working」.
 *
 * The right answer is a POLICY, stated once and testable, not an `if` per call
 * site:
 *   - a session that dies of a PLATFORM hiccup is restarted, a bounded number
 *     of times, with no tap (his voice should not need a press);
 *   - a session that never had a measurable graph, or was refused permission,
 *     is NOT restarted: no number of automatic retries creates a user gesture,
 *     so the orb is turned off and his next tap takes the per-turn path that
 *     works without one;
 *   - once the restart budget is spent the orb is turned OFF. Never a lit orb
 *     over a capture that cannot hear.
 */
export type CaptureLossCause =
  | 'track-ended'
  | 'track-muted'
  | 'graph-suspended'
  | 'graph-interrupted'
  | 'pcm-dead'
  | 'no-track'
  | 'denied'
  | 'busy'
  | 'other';

export interface CaptureLossInput {
  /** The engine's `failed` note, verbatim (`onPhase(phase, note)`). */
  note: string;
  /** Restarts already spent since the owner's last real attempt. */
  restartsSoFar: number;
}

export type CaptureRecoveryDecision =
  | { action: 'restart'; attempt: number; cause: CaptureLossCause }
  | { action: 'fallback'; cause: CaptureLossCause };

/**
 * Two. A single route change must not need the owner's finger, but a mic that
 * can no longer be opened must not become an automatic retry loop that holds
 * the device and drains the battery.
 */
export const MAX_CAPTURE_RESTARTS = 2;

/** Which failure notes mean "try again", and which mean "a tap is the cure". */
export function captureLossCause(note: string): CaptureLossCause {
  const raw = (note ?? '').trim();
  if (raw === 'track-ended') return 'track-ended';
  if (raw === 'track-muted') return 'track-muted';
  // J-231: an ALREADY-ARMED session whose graph/track died mid-conversation
  // (iOS interruption / route change) is a platform hiccup and is restarted,
  // bounded. graph-suspended stays a start-time refusal that needs a gesture.
  if (raw === 'analyser-suspended') return 'graph-interrupted';
  if (raw === 'graph-suspended') return 'graph-suspended';
  // J-160: both PCM backends failed liveness — retry will not invent a graph.
  if (raw === 'pcm-dead' || raw === 'pcm-silent' || raw === 'no-pcm') return 'pcm-dead';
  if (raw === 'no-track') return 'no-track';
  if (raw === 'busy' || raw === 'capture-busy') return 'busy';
  if (raw === 'NotAllowedError' || raw === 'SecurityError' || raw === 'denied') return 'denied';
  return 'other';
}

/**
 * THE TABLE. Pure on purpose: the caller owns the effects (dispatch, copy,
 * timers), this owns the decision (rule 16 — one explicit model).
 */
export function decideCaptureRecovery(input: CaptureLossInput): CaptureRecoveryDecision {
  const cause = captureLossCause(input.note);
  const spent = Math.max(0, Math.trunc(input.restartsSoFar));
  // A platform hiccup on a session that WAS armed: reopen it, bounded.
  // The others cannot be cured without a fresh user gesture (a suspended
  // AudioContext, a permission verdict) or without a capture slot (busy).
  if (
    (cause === 'track-ended' || cause === 'track-muted' || cause === 'graph-interrupted')
    && spent < MAX_CAPTURE_RESTARTS
  ) {
    return { action: 'restart', attempt: spent + 1, cause };
  }
  return { action: 'fallback', cause };
}
