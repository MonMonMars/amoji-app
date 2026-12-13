/**
 * J-138 — WHAT A DEAD HELD CAPTURE MEANS, AS ONE TABLE.
 *
 * Owner (2026-12-13), of the iPhone microphone:
 *
 *   「the mic in iphone still not stable, sometimes can work, but most of the
 *     time not working, and it stoppes very soon even it works」
 *
 * Asked when it stops he answered 「no pattern」 — not when she talks, not after
 * a pause, not after a fixed time. A random early stop is not a timer; it is
 * the platform ending the track at an arbitrary moment (an iOS audio-route
 * change, an interruption, the screen locking, another app taking the one
 * audio session).
 *
 * Two answers have already shipped and both were wrong for him:
 *
 *   1. J-101 latched always-on OFF for the whole load on the first
 *      `track-ended`. One transient hiccup became "this phone's mic is
 *      broken", and the room never listened by itself again.
 *   2. Requiring a tap to come back contradicts what he asked for
 *      (「no need to press the mic button」). He should not have to notice a
 *      dead orb.
 *
 * So the rule is stated once, here, and the caller only performs it:
 *
 *   - a session that died of a PLATFORM hiccup is reopened, automatically and a
 *     bounded number of times — his voice must not need a press;
 *   - a session that was refused (permission, no track, no recorder) is NOT
 *     reopened: no number of retries creates a user gesture, so the orb is
 *     turned off and the next tap takes the path that works without one;
 *   - once the budget is spent the orb is turned OFF. Never a lit orb over a
 *     capture that cannot hear, and never an automatic retry loop holding the
 *     one iOS session.
 */
export type CaptureLossCause =
  | 'track-ended'
  | 'no-track'
  | 'denied'
  | 'busy'
  | 'other';

export interface CaptureLossInput {
  /** The engine's `failed` note, verbatim (`onPhase(phase, note)`). */
  note: string;
  /** Automatic restarts already spent since the owner's last real attempt. */
  restartsSoFar: number;
}

export type CaptureRecoveryDecision =
  | { action: 'restart'; attempt: number; cause: CaptureLossCause }
  | { action: 'fallback'; cause: CaptureLossCause };

/**
 * Two. One route change must not need the owner's finger; a microphone that can
 * no longer be opened must not become a retry loop that holds the device and
 * drains the battery.
 */
export const MAX_CAPTURE_RESTARTS = 2;

/** Which failure notes mean "the platform hiccupped", and which mean "a tap". */
export function captureLossCause(note: string): CaptureLossCause {
  const raw = (note ?? '').trim();
  if (raw === 'track-ended') return 'track-ended';
  if (raw === 'no-track') return 'no-track';
  if (raw === 'busy' || raw === 'capture-busy') return 'busy';
  if (raw === 'NotAllowedError' || raw === 'SecurityError' || raw === 'denied') return 'denied';
  return 'other';
}

/**
 * THE TABLE. Pure on purpose: the caller owns the effects (dispatch, copy,
 * timers), this owns the decision — one explicit model rather than an `if` per
 * call site (rule 16).
 */
export function decideCaptureRecovery(input: CaptureLossInput): CaptureRecoveryDecision {
  const cause = captureLossCause(input.note);
  const spent = Math.max(0, Math.trunc(input.restartsSoFar));
  // Only a track the PLATFORM ended is worth reopening without a gesture: the
  // permission and the device were already proven by the session that armed.
  if (cause === 'track-ended' && spent < MAX_CAPTURE_RESTARTS) {
    return { action: 'restart', attempt: spent + 1, cause };
  }
  return { action: 'fallback', cause };
}
