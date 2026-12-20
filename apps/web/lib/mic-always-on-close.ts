/**
 * ALWAYS-ON SESSION CLOSE — one explicit rule (J-181).
 *
 * Owner Pixel on live `.496`, iPhone Safari:
 *   mic#10 · tap→close 756ms · rule:always-on:closed · stop · route:iPhone咪高風
 *
 * The held iPhone capture is a SESSION, not a turn. J-174…J-180 kept patching
 * timers around a tap handler that still treated a press as "close now":
 *
 *   - auto-on (or a tap-on) starts `getUserMedia` + PCM proof (~0.5–2 s on iOS);
 *   - a tap while `isOn()` called `stopAlwaysOn()` immediately;
 *   - `closeSession('stop')` then `endSegment('stop')` uploaded whatever
 *     fraction of a sentence existed — 756 ms cannot be a finished utterance.
 *
 * Bible rule 16: this seam already failed after those ships. The close rule is
 * one model, not another millisecond knob.
 *
 * SESSION stays open until the owner leaves the room, the page hides for real,
 * or capture is unrecoverable. A tap never closes it. A clip produced because
 * the session was torn down (`cause: 'stop'`) is not uploaded.
 */

export type AlwaysOnTapDecision = 'start' | 'keep';

export type AlwaysOnSessionCloseReason =
  | 'tap'
  | 'leave-room'
  | 'lifecycle-hidden'
  | 'lifecycle-pagehide'
  | 'unrecoverable';

/**
 * A tap while the held session exists (preparing, opening, or armed) keeps
 * listening. Only a tap with no engine starts one. Turning the mic off is
 * leaving the room, not a second press that can land mid-`getUserMedia`.
 */
export function decideAlwaysOnTap(input: {
  hasEngine: boolean;
  isOn: boolean;
}): AlwaysOnTapDecision {
  if (!input.hasEngine) return 'start';
  return 'keep';
}

/** A tap is never a session ending. Every other named reason may close. */
export function alwaysOnSessionMayClose(reason: AlwaysOnSessionCloseReason): boolean {
  return reason !== 'tap';
}

/**
 * `stop` means the held session was torn down, not that he finished talking.
 * Those clips are truncated audio; Whisper on them returns English/Mandarin junk.
 */
export function alwaysOnSegmentMayUpload(segment: {
  cause: 'speech-end' | 'segment-max' | 'stop';
  ms: number;
}): boolean {
  if (segment.cause === 'stop') return false;
  return segment.ms > 0;
}
