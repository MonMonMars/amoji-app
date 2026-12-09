'use client';
/**
 * The chat microphone lifecycle — ONE state machine.
 *
 * WHY THIS EXISTS
 * ---------------
 * The mic used to be four independent booleans in ChatPanel: `listening` (glow),
 * `micDismissed` (off after a tap), `micIssue` (failure copy) and `micModeRef`
 * (the synchronous "is it on?" flag). Nothing kept them consistent, so the two
 * owner-visible bugs were structural, not cosmetic:
 *
 *   - the orb could glow (`listening === true`) while the recognizer was dead,
 *     because the glow was set before anything proved the session attached;
 *   - a failure could latch (`micDismissed`) with the button looking inert, and
 *     a stale callback could leave `listening` on over a session that no longer
 *     existed.
 *
 * A single tagged union makes both states impossible to represent:
 *
 *   off ──request──▶ requesting ──opened──▶ armed ⇄ listening
 *                        │                     │
 *                        └──── fail ───▶ failed(reason) ◀──┘
 *
 * `armed` and `failed` are different branches of one union, so a state can
 * never be both "on" and "failed". The button glows only for `armed` /
 * `listening`, i.e. only after the session actually started.
 *
 * PURE MODULE: no React, no browser API. ChatPanel owns the ref mirror and the
 * side effects; this file owns the rules, so the rules can be tested directly.
 */
import type { MicIssue } from './mic-recovery';

/** Coarse reason a mic attempt failed — the categories the UI reasons about. */
export type MicFailureReason =
  | 'denied' // site permission / recognizer permission withheld
  | 'busy' // another app or a stale track holds the device
  | 'no-device' // no capture hardware
  | 'constraint' // the browser rejected OUR audio options
  | 'network' // the speech service is unreachable (the mic itself is fine)
  | 'unsupported' // no SpeechRecognition / no mediaDevices / insecure context
  | 'error'; // anything else — always retryable

export type MicPhase = 'off' | 'requesting' | 'armed' | 'listening' | 'failed';

export type MicState =
  | { phase: 'off' }
  | { phase: 'requesting' }
  | { phase: 'armed' }
  | { phase: 'listening' }
  | {
      phase: 'failed';
      /** Coarse bucket for UI branching. */
      reason: MicFailureReason;
      /** The detailed classification that drives the actionable copy. */
      issue: MicIssue;
    };

export type MicEvent =
  /** The user tapped on, or an auto-open is starting a fresh attempt. */
  | { type: 'request' }
  /** The capture probe passed and the recognizer session was created. */
  | { type: 'opened' }
  /** Real speech detected — the user holds the floor. */
  | { type: 'speech-start' }
  /** The user stopped talking; the session is still live. */
  | { type: 'speech-end' }
  /** The attempt failed; `issue` is the classifier's result. */
  | { type: 'fail'; issue: MicIssue }
  /** The user turned voice mode off, or the panel is tearing down. */
  | { type: 'turn-off' }
  /** Clear a failed / pending state without starting a session. */
  | { type: 'reset' };

/**
 * Stable identity for the payload-free states. Reusing one object lets the
 * caller skip a React re-render when a transition is a no-op (`next === prev`).
 */
export const MIC_OFF: MicState = { phase: 'off' };
const MIC_REQUESTING: MicState = { phase: 'requesting' };
const MIC_ARMED: MicState = { phase: 'armed' };
const MIC_LISTENING: MicState = { phase: 'listening' };

/** Map the detailed classifier vocabulary onto the coarse state-machine reason. */
export function micFailureReason(issue: MicIssue): MicFailureReason {
  switch (issue) {
    case 'denied':
      // A blocked recognizer service means the user must also act, but it is
      // still a permission-style stop, not a hardware or network fault.
      return 'denied';
    case 'service-blocked':
      // 'service-not-allowed' — dictation/speech service switched off. Without
      // this case it fell through to 'error' and the notice told the owner the
      // mic was broken instead of naming the service switch.
      return 'denied';
    case 'busy':
      return 'busy';
    case 'no-device':
      return 'no-device';
    case 'constraint':
      return 'constraint';
    case 'service-unreachable':
      return 'network';
    case 'transcribe-unavailable':
      // The phone mic path needs our transcription endpoint; it did not answer.
      // It is a transport fault like the recognizer's, not a broken device.
      return 'network';
    case 'heard-nothing':
      // The device, permission and service all worked; the recording was silent.
      return 'error';
    case 'insecure':
    case 'no-media-devices':
    case 'no-speech-api':
    case 'no-recorder':
      return 'unsupported';
    default:
      return 'error';
  }
}

/**
 * The only way a MicState changes. Unknown / impossible events are ignored so
 * a late callback (a recognizer that ended after the user already turned the
 * mic off) cannot resurrect a session.
 */
export function transitionMic(state: MicState, event: MicEvent): MicState {
  switch (event.type) {
    case 'request':
      // Starting is meaningful only from a resting state. A live session and a
      // pending request are already on their way.
      return state.phase === 'off' || state.phase === 'failed' ? MIC_REQUESTING : state;
    case 'opened':
      // Only the in-flight request can open. A probe that resolves after the
      // user turned the mic off must not turn it back on.
      return state.phase === 'requesting' ? MIC_ARMED : state;
    case 'speech-start':
      return state.phase === 'armed' ? MIC_LISTENING : state;
    case 'speech-end':
      return state.phase === 'listening' ? MIC_ARMED : state;
    case 'fail':
      // A failure is always expressible. `reason` and `issue` live on the same
      // branch as `phase`, so `failed` can never coexist with `armed`.
      return { phase: 'failed', reason: micFailureReason(event.issue), issue: event.issue };
    case 'turn-off':
    case 'reset':
      // Always the canonical MIC_OFF object: callers compare by identity to
      // skip a re-render, and a fresh `{ phase: 'off' }` would defeat that.
      return MIC_OFF;
    default:
      return state;
  }
}

/** True only when a session is genuinely on (or the user is talking into it). */
export function isMicLive(state: MicState): boolean {
  return state.phase === 'armed' || state.phase === 'listening';
}

/** True while a capture request/session start is in flight. */
export function isMicRequesting(state: MicState): boolean {
  return state.phase === 'requesting';
}

/**
 * True when the microphone OWNS the page's audio session right now — a live
 * session, a capture still opening, or a recorder handle that is mounted.
 *
 * WHY THIS EXISTS (owner, 2026-12-09)
 * -----------------------------------
 * `isMicLive` answers "is the orb lit", which is `armed`/`listening` only. The
 * idle-talk gate needs a slightly wider question: from the instant he taps
 * until the turn is delivered, nothing else may take the exclusive iOS audio
 * session. That includes `requesting` (the `getUserMedia` is in flight) and a
 * recorder handle that is still `recording` before the machine caught up.
 *
 * The second argument is the recorder ref, passed as a boolean so this stays
 * pure (no React, no browser API).
 */
export function micOccupiesAudio(state: MicState, recorderHandle = false): boolean {
  return recorderHandle || state.phase === 'requesting' || isMicLive(state);
}

/** True when the last attempt failed. */
export function isMicFailed(state: MicState): state is Extract<MicState, { phase: 'failed' }> {
  return state.phase === 'failed';
}

/** The detailed issue behind a failure, or null when there is none. */
export function micFailedIssue(state: MicState): MicIssue | null {
  return state.phase === 'failed' ? state.issue : null;
}

/**
 * The single "is this state a problem the user must see?" predicate. Kept here
 * so the UI never has to re-derive whether a failure is worth a notice.
 */
export function micNeedsAttention(state: MicState): boolean {
  return state.phase === 'failed';
}
