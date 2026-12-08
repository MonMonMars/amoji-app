'use client';
/**
 * What one tap on the hero microphone must do — ONE decision table.
 *
 * WHY THIS EXISTS (owner 2026-12-08, iPhone Safari, live `.385`)
 * -------------------------------------------------------------
 * Verbatim: 「但是問題是在手機上的Safari連按那個mic 的按鈕也按不到，
 * microphone的按鈕完全是死的，完全沒有反應，按鈕完全是死，那不是microphone
 * 的問題吧」 — "on iPhone Safari you cannot even press the mic button; it is
 * completely dead, no response at all. That is not a microphone problem."
 *
 * He was right, and the proof is this module's most important row. On the
 * recorder path (iPhone Safari) `ChatPanel.mic()` used to read a saved handle
 * and, when that handle was not *live*, call `handle.cancel()` and `return`.
 * The handle was cleared **only** by the turn's own `onResult`, and a cancelled
 * turn never produces one — so the FIRST tap that arrived while the capture was
 * still opening (the second press of "連按", a repeated press because nothing
 * seemed to happen) wedged the ref with a dead handle. From then on every tap
 * took that branch, cancelled an already-cancelled handle and returned before
 * any audio code ran: no state change, no notice, no glow. The button was
 * genuinely dead for the rest of the session while the microphone itself was
 * fine. That is why three audio-internals rewrites never fixed his report.
 *
 * The rule the table encodes: a handle may only ever mean "one turn is running
 * RIGHT NOW". A tap over anything else is a fresh attempt, never a silent no-op.
 *
 * PURE MODULE: no React, no browser API. `ChatPanel` executes the plan; the
 * rules live here so they can be tested directly — including the wedge above.
 */
import type { RecorderPhase } from './mic-recorder';
import type { MicIssue } from './mic-recovery';

/** Which capture family this browser/device uses (lib/audio-capability.ts). */
export type MicTapPath = 'recorder' | 'speech-recognition' | 'none';

export interface MicTapInput {
  path: MicTapPath;
  /** Capability's reason when nothing can capture at all. */
  captureBlocked?: 'no-capture' | 'no-transcriber' | null;
  /** Is a recorder turn handle held right now? (the ref, not React state) */
  hasHandle: boolean;
  /** The recorder phase mirrored in the async ref. */
  recorderPhase: RecorderPhase;
}

export type MicTapPlan =
  /** Nothing can capture on this browser: say which, never light a dead orb. */
  | { kind: 'unavailable'; issue: MicIssue }
  /** A turn IS recording: this tap is the second tap that ends it. */
  | { kind: 'stop' }
  /**
   * Start a fresh turn. `discardHandle` is true when the caller is holding a
   * handle that must be cancelled first — a request that never settled, a turn
   * that already finished, or a previous cancel. It can never be dropped on
   * the floor without the ref being cleared, or the button latches dead.
   */
  | { kind: 'start'; discardHandle: boolean }
  /** The recogniser path (PC Chrome) — unchanged behaviour. */
  | { kind: 'voice-mode' };

/** The recorder-only half of the table, kept separate so it is readable. */
export function planRecorderTap(input: {
  hasHandle: boolean;
  recorderPhase: RecorderPhase;
}): MicTapPlan {
  if (input.hasHandle && input.recorderPhase === 'recording') return { kind: 'stop' };
  // A handle in any other phase is NOT a live turn:
  //  · 'requesting' — the capture is still opening (this is the wedge);
  //  · 'uploading'  — the words are in flight, but a tap must still work;
  //  · 'idle'/'failed' — the turn is over and its handle was never cleared.
  // Cancel it, clear it, and treat THIS tap as the attempt the user asked for.
  return { kind: 'start', discardHandle: input.hasHandle };
}

export function planMicTap(input: MicTapInput): MicTapPlan {
  if (input.path === 'none') {
    return {
      kind: 'unavailable',
      issue: input.captureBlocked === 'no-capture' ? 'no-media-devices' : 'no-speech-api',
    };
  }
  if (input.path === 'recorder') {
    return planRecorderTap({ hasHandle: input.hasHandle, recorderPhase: input.recorderPhase });
  }
  return { kind: 'voice-mode' };
}

/* ------------------------------------------------------------------ *
 * The bounds on a recorder turn
 * ------------------------------------------------------------------ *
 * A turn that never reports back must not leave the orb silently "asking"
 * forever: that reads exactly like the dead button the owner reported. Two
 * budgets, both cleared by the turn's own terminal result:
 *
 *  · OPEN  — tap → "recording". `getUserMedia` is the one call that can hang
 *            without an error (an OS dialog dismissed by a call, a wedged
 *            capture device). 12 s is many times a real open on a phone.
 *  · TURN  — tap → result. The recorder's own ceiling is 20 s of audio, so a
 *            whole turn (record + upload + transcribe) fits well inside 45 s.
 *
 * These are the panel's own bookkeeping; the recorder/engine keep their
 * internal timers untouched (another agent owns that seam).
 */
export const MIC_OPEN_TIMEOUT_MS = 12_000;
export const MIC_TURN_TIMEOUT_MS = 45_000;

export type MicTurnWatchdog = 'open' | 'turn';

/**
 * True when a turn that started `elapsedMs` ago has overrun its budget.
 * `recording` means the capture opened, so only the longer budget applies.
 */
export function micTurnOverrun(elapsedMs: number, recording: boolean): MicTurnWatchdog | null {
  if (elapsedMs >= MIC_TURN_TIMEOUT_MS) return 'turn';
  if (!recording && elapsedMs >= MIC_OPEN_TIMEOUT_MS) return 'open';
  return null;
}
