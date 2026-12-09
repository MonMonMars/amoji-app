'use client';
/**
 * LET THE AUDIO SESSION SETTLE BEFORE CAPTURE ASKS FOR IT (owner, 2026-12-09).
 *
 * WHY THIS FILE EXISTS
 * --------------------
 * iOS gives a page ONE exclusive audio session (`AVAudioSession`) shared by
 * every `<audio>` element, every `AudioContext` and every capture track. The
 * owner's report is the mechanism in full:
 *
 *   「the character start idle talking and jam the mic button again and the pop
 *    up comes again … the mic button never working」
 *
 * When her voice (or a music bed) is audible at the moment he taps, the app
 * calls `stopSpeakingForInterrupt()` and then `getUserMedia` in the same task.
 * `stopSpeaking()` *requests* teardown — it pauses elements and clears queues —
 * but WebKit settles the session on a later turn of the event loop. Capture
 * that opens into that gap can be reconfigured out from under itself, and the
 * track arrives already dead (or dies on the first playback transition).
 *
 * THE RULE
 * --------
 *   - Nothing audible at the tap → no wait at all. This is the desktop path and
 *     the common phone path; it must not gain a millisecond of latency.
 *   - Something audible → poll until it is quiet, then ONE extra settled beat
 *     (a `paused === true` element is not yet a settled session), bounded by a
 *     hard budget so a stuck element can never wedge the microphone.
 *
 * PURE MODULE apart from the injected `sleep`: no DOM, no globals, fully
 * testable, and it never throws.
 */

/** Longest we will ever delay a turn to let playback finish tearing down. */
export const CAPTURE_SETTLE_BUDGET_MS = 400;

/** One event-loop beat per poll — long enough for WebKit to reconfigure. */
export const CAPTURE_SETTLE_STEP_MS = 40;

/**
 * The one settled beat after the last audible moment. WebKit delivers the
 * element's `pause`/`ended` before the session is actually released, so a
 * capture that starts on the same tick still lands in the old session.
 */
export const CAPTURE_SETTLE_QUIET_BEAT_MS = 80;

export interface CaptureSettleResult {
  /** How long the turn waited before asking for capture. 0 on the fast path. */
  waitedMs: number;
  /** `false` only when the budget expired with audio still audible. */
  settled: boolean;
  /** Was anything audible when the tap arrived? */
  wasPlaying: boolean;
}

export interface CaptureSettleInput {
  /** Is anything audible RIGHT NOW (call this at the tap). */
  isPlaying: () => boolean;
  /** Monotonic clock. */
  now: () => number;
  /** Injected so tests control time and no real timers run. */
  sleep: (ms: number) => Promise<void>;
  budgetMs?: number;
  stepMs?: number;
  quietBeatMs?: number;
}

/**
 * Resolve once the page's audio has actually gone quiet, or the budget expires.
 * Never rejects: a capture must not be blocked by a broken audio element.
 */
export async function settleCaptureAfterPlayback(
  input: CaptureSettleInput,
): Promise<CaptureSettleResult> {
  const budget = input.budgetMs ?? CAPTURE_SETTLE_BUDGET_MS;
  const step = input.stepMs ?? CAPTURE_SETTLE_STEP_MS;
  const quietBeat = input.quietBeatMs ?? CAPTURE_SETTLE_QUIET_BEAT_MS;

  let wasPlaying = false;
  try {
    wasPlaying = input.isPlaying();
  } catch {
    wasPlaying = false;
  }
  // The fast path: nothing was playing, so there is nothing to settle. This is
  // every desktop turn and most phone turns — it must stay synchronous-shaped.
  if (!wasPlaying) return { waitedMs: 0, settled: true, wasPlaying: false };

  const startedAt = input.now();
  let settled = false;
  try {
    for (;;) {
      const elapsed = Math.max(0, input.now() - startedAt);
      let playing = false;
      try {
        playing = input.isPlaying();
      } catch {
        playing = false;
      }
      if (!playing) {
        settled = true;
        break;
      }
      if (elapsed >= budget) break;
      await input.sleep(Math.min(step, Math.max(0, budget - elapsed)));
    }
    if (settled) {
      // One more beat: a paused element is not a released session.
      await input.sleep(Math.min(quietBeat, Math.max(0, budget - (input.now() - startedAt))));
    }
  } catch {
    settled = false;
  }
  return {
    waitedMs: Math.max(0, Math.round(input.now() - startedAt)),
    settled,
    wasPlaying: true,
  };
}
