'use client';
/**
 * WHEN MAY THE NO-AUDIO WATCHDOG BLAME A LINE? (J-215)
 *
 * Owner, 2026-12-23 (iPhone Safari): 「the mic button always suddenly has a pop
 * up, a pop up over the mic button, and say the device cannot voice out.」
 *
 * The popup was the `replayHint` chip: 8 s after a `speak()` attempt that never
 * fired an audio-START callback, `armNoAudioWatchdog` raised a floating
 * 「佢把聲出唔到嚟——撳任何地方重播」 chip over the microphone.
 *
 * Two normal transitions made it a false alarm:
 *
 *  1. A deliberate cut. `stopSpeaking()` / barge-in / mic open interrupt the
 *     queue, but the watchdog timer was NEVER cancelled and `lastSpeak` stayed
 *     valid — so a reply the app itself cut before it could sound popped the
 *     chip 8 s later, over the live mic. A cut is not silence.
 *  2. A backgrounded tab / normal iOS audio-session switch. Timers survive
 *     the hide, so returning (or a throttled timer firing late) could raise
 *     the chip for a line that was paused while hidden.
 *
 * The watchdog may only accuse a line that is still the current attempt, was
 * NOT deliberately stopped since it began, has not started audio, and is not
 * firing while the page is hidden. Pure + injectable so every branch is
 * testable without a phone or a timer.
 */

export interface ReplayNoticeState {
  /** A tier's audio-START callback fired at/after this attempt began. */
  audioStartedSinceAttempt: boolean;
  /** `lastSpeak` still points at this exact attempt (no newer line took over). */
  lineStillCurrent: boolean;
  /** `stopSpeaking` generation captured when the attempt began. */
  stopSeqAtAttempt: number;
  /** Current `stopSpeaking` generation. */
  stopSeqNow: number;
  /** Page hidden at the moment the watchdog fires (iOS background/session switch). */
  documentHidden?: boolean;
}

/** True only when the line really went silent although nobody stopped it. */
export function shouldRaiseReplayNotice(state: ReplayNoticeState): boolean {
  if (state.audioStartedSinceAttempt) return false;
  if (!state.lineStillCurrent) return false;
  if (state.stopSeqNow !== state.stopSeqAtAttempt) return false;
  if (state.documentHidden === true) return false;
  return true;
}

/**
 * Copy safety guard for the tap-to-replay chip: it describes ONE line that did
 * not play, never the device / browser losing its voice permanently.
 */
export function replayHintBlamesDevice(copy: string): boolean {
  return /device|browser|裝置|设备|端末|ブラウザ|cannot voice|無法出聲|无法出声|出唔到嚟/i.test(copy);
}
