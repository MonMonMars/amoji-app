'use client';
/**
 * WHEN MAY THE MIC FAILURE NOTICE BE PAINTED? (J-102)
 *
 * Owner, 2026-12-12: 「Still have those mic not working pop up. Delete them if
 * they are useless. Keep them or modify them if useful.」
 *
 * The room used to render the amber 🎤 notice for ANY `failed` state. Two of
 * those were not failures the owner had caused or could act on:
 *
 *  - a TRANSIENT one (`busy`, `error`, `service-unreachable`, `heard-nothing`,
 *    `silent-route`, `transcribe-unavailable`) — these clear on the next try,
 *    so a notice was a false alarm that vanished by itself;
 *  - any failure raised by an AUTOMATIC start (the room opening the mic on
 *    entry, a lifecycle re-arm) rather than by the owner's tap. He never asked
 *    for that capture, so a "mic not working" panel about it is noise.
 *
 * The notice is kept — it is the only surface that names the real Settings path
 * and offers Retry — but it now has to be EARNED, exactly like the sound notice
 * (J-100):
 *
 *   sticky + a real user tap            → show at once (actionable)
 *   sticky + an environment fact        → show (nothing to tap; it cannot work)
 *   transient + 2 consecutive tap fails → show (it is not a blip)
 *   anything else                       → stay quiet
 *
 * Pure: no React, no device, so every branch is testable without a phone.
 */
import type { MicIssue } from './mic-recovery';

/**
 * Issues that cannot fix themselves. A tap that hits one of these deserves the
 * full notice (Settings path + Retry) immediately.
 */
const STICKY: ReadonlySet<MicIssue> = new Set<MicIssue>([
  'denied',
  'no-speech-api',
  'insecure',
  'no-media-devices',
  'no-device',
  'no-recorder',
  'service-blocked',
  'constraint',
]);

/**
 * Issues that usually clear on the next attempt. Telling the owner about one of
 * them after a single try is the 「pop up at the beginning and disappear itself
 * soon」 pattern: the notice outlived the problem.
 */
const TRANSIENT: ReadonlySet<MicIssue> = new Set<MicIssue>([
  'busy',
  'error',
  'service-unreachable',
  'heard-nothing',
  'silent-route',
  'transcribe-unavailable',
]);

/** How many tap-initiated failures a transient issue needs before it is shown. */
export const MIC_TRANSIENT_STRIKES = 2;

export interface MicNoticeContext {
  /** The failing attempt was started by the owner's own tap. */
  fromUserTap: boolean;
  /** Consecutive failed attempts since the last successful open. */
  consecutiveFailures: number;
  /**
   * The issue is a FACT about this browser/device, discovered without any
   * attempt (the mount-time capability check). Nothing the owner can retry,
   * so it is shown even without a tap.
   */
  envFact?: boolean;
}

/** Should the room paint the mic failure notice right now? */
export function micNoticeWanted(issue: MicIssue, ctx: MicNoticeContext): boolean {
  const attempts = Math.max(0, Math.floor(ctx.consecutiveFailures));
  if (STICKY.has(issue)) {
    // A user-caused block, or an environment that cannot capture at all.
    if (ctx.fromUserTap || ctx.envFact) return true;
    // An automatic start that hit a sticky error is still worth ONE honest
    // line only after it has happened twice: one refusal can be a race with
    // another capture client, not a broken microphone.
    return attempts >= MIC_TRANSIENT_STRIKES;
  }
  if (TRANSIENT.has(issue)) {
    if (!ctx.fromUserTap) return false;
    return attempts >= MIC_TRANSIENT_STRIKES;
  }
  // An issue outside both sets: treat it as transient, never on the first blip.
  return ctx.fromUserTap && attempts >= MIC_TRANSIENT_STRIKES;
}

/** Is this issue one that clears by itself? Exported for copy-free callers. */
export function micIssueIsTransient(issue: MicIssue): boolean {
  return TRANSIENT.has(issue);
}
