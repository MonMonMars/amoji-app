'use client';
/**
 * THE MICROPHONE MACHINE — one pure model of capture truth.
 *
 * WHY THIS FILE EXISTS (Bible rule 16; the owner's own instruction)
 * ---------------------------------------------------------------
 * Owner, 2026-12-07: 「the mic working fine now, so that next time we better
 * rewrite the program rather than fix the old program for weeks. rewrite only
 * takes few hours. fixing takes few weeks. keep this in record」
 * Owner, 2026-12-08, after `.390` shipped: 「Mic Still not working」 /
 * 「I suggest rewrite the mic program」.
 *
 * Owner, 2026-12-09, iPhone Chrome, CHAT ROOM (a second, distinct defect):
 * 「If I keep pressing the mic button in the chat room. It will turn off
 * immediately. But I have a very short period of time to speak on mic. And
 * mic button and mic turned off again.」
 *
 * That is at least five "still not working" returns after fixes. The old seam
 * was a set of cooperating callbacks, and every wait in it was delegated to a
 * callback the platform is not obliged to fire:
 *
 *   - `mic-recorder.ts` sampled `recorder.state` ONCE at 400 ms (`verifyTimer`);
 *     a stream that looked healthy at 400 ms and died at 1.2 s was never
 *     re-checked, so the turn ran to its 20 s ceiling;
 *   - `stopAndTranscribe` assumed `recorder.onstop` would arrive. WebKit's
 *     `MediaRecorder.stop()` can be accepted, flip `state` to `inactive`, and
 *     never fire `onstop` — the turn then had no owner at all;
 *   - the only guaranteed timer was the engine's watchdog at `maxMs + 2 s`,
 *     and it called `done({ detail: 'watchdog:<state>' })` immediately AFTER
 *     `handle.stop()`, so the worse, anonymous reason won the race against the
 *     recorder's own (better) settle. That is the exact defect the owner kept
 *     reading: `recorder-plain · watchdog:inactive`.
 *
 * So the truth moves here: a PURE reducer, `state + event → state`, with no
 * I/O and no hidden timers. Every waiting phase has a deadline the machine
 * owns; every terminal state carries the REASON and the EVIDENCE that produced
 * it, and that pair is the single source of the user-visible detail string.
 *
 *   off ─request→ requesting ─stream-open→ opening ─recorder-start→ live
 *                   │                       │                          │
 *                   └────── fail ───────────┴─── stop/ceiling ─→ stopping ─blob→ transcribing ─transcribed→ off
 *                                                                     │                  │
 *                                         failed{code, detail, issue} ◀┴──────────────────┘
 *
 * DEADLINES (all owned by this machine, none by a callback):
 *   requesting 12 s · opening 2.5 s · proof 0.4 s (re-armed every 0.2 s) ·
 *   mute grace 0.6 s · stopping 2 s · transcribing 15 s ·
 *   live = the TURN ceiling (25 s), or the PROBE ceiling (1.5 s) for the gate.
 *
 * PROBE vs TURN — the 2026-12-09 split.
 * -------------------------------------
 * A probe is the pre-chat gate's 1.5 s self-test. A turn is a human speaking.
 * They were the same knob (`SPEECH_PROBE_MS` was one forgotten argument away
 * from every turn), so the vocabulary now has two NAMED ceilings and one
 * resolver (`micCeilingFor`) that can never hand a turn a probe's budget.
 *
 * Impossible states are unrepresentable, not merely unobserved:
 *   - `failure` only exists on the `failed` branch;
 *   - `captured` can be true only while recording (the liveness proof);
 *   - a late event for a turn that already settled is dropped by the guard in
 *     every case below (see `micSessionSettled`).
 *
 * The runtime that executes this model is `lib/mic-session.ts`.
 */

import { readAudioSessionType } from './audio-session';
import type { MicIssue } from './mic-recovery';

/* ------------------------------------------------------------------ *
 * Numbers the owner can see on screen
 * ------------------------------------------------------------------ */

/**
 * THE PRE-CHAT GATE'S SELF-TEST BUDGET. A probe, never a turn.
 *
 * The gate only has to prove the device produces audio, so 1.5 s is plenty and
 * a slow answer is a failure worth naming. This number is exported ONLY through
 * the probe entry points; `StartRecordingOptions` / `MicTurnOptions` cannot
 * fall back to it (see `micCeilingFor`) — that fallback is what made "probe
 * constant reused as the product's recording turn" possible in the first place.
 */
export const MIC_PROBE_MS = 1_500;

/**
 * A REAL UTTERANCE'S CEILING — the chat room's recorder turn.
 *
 * Why 25 s: a spoken chat line is a sentence or two; 25 s at Cantonese speech
 * rate is ~100 characters, far beyond a message. It is also chosen from the
 * panel's own bookkeeping: `MIC_TURN_TIMEOUT_MS` (45 s, `lib/mic-tap.ts`) bounds
 * record + upload + transcribe, and 25 s of audio + the 15 s transcribe deadline
 * = 40 s, so the machine always settles before the panel gives up on it. The
 * old general-purpose constant was 20 s — already a ceiling, not a probe — but
 * it was shared with `runRecorderProbe`'s default, which is what let the two
 * meanings drift apart.
 *
 * The endpointer ends a turn much earlier in practice; this is the guarantee
 * that a turn can never be cut off mid-sentence by a timer.
 */
export const MIC_TURN_MS = 25_000;

/**
 * No TURN may be shorter than this. A turn that cannot outlive its own silence
 * window could never end by silence — it would always be cut off by the timer,
 * which is precisely the owner's "very short period of time to speak". A caller
 * that asks for less is clamped up to this (and the clamp is tested).
 */
export const MIC_MIN_TURN_MS = 3_400;

/** How long a recorder gets to PROVE it is recording (a live, unmuted track). */
export const MIC_CAPTURE_PROOF_MS = 400;
/** How often the liveness heartbeat re-reads the track and the recorder. */
export const MIC_CAPTURE_HEARTBEAT_MS = 200;
/** How long a `muted` track must stay muted before it counts as dead. */
export const MIC_MUTE_GRACE_MS = 600;
/** The timeslice given to `recorder.start()` so WebKit flushes chunks. */
export const MIC_TIMESLICE_MS = 1_000;
/** The recorder's own ceiling for one utterance. */
export const MIC_MAX_TURN_MS = MIC_TURN_MS;
/**
 * Silence endpointer window after speech has been armed.
 *
 * J-154 / research: ChatGPT `server_vad` defaults to 500 ms, Gemini recommends
 * 500–800 ms, Grok's LiveKit plugin ships 200 ms. Our old 2 400 ms alone burned
 * the whole conversational latency budget before upload.
 *
 * J-164: always-on uses `VAD_END_MS` (1.2 s). The turn-path ceiling tracks the
 * same band at 1 000 ms (test lock ≤ 1 000) so a tap-to-talk pause does not
 * clip 「only a small part」 of the owner's sentence.
 */
export const MIC_SILENCE_MS = 1_000;
/**
 * Legacy absolute RMS reference (−38.4 dBFS). The turn endpointer no longer
 * gates on this alone — it uses the relative floor from `lib/voice-activity.ts`
 * (M-1: do not raise this on a guess). Kept exported so older diagnostics and
 * comments that name the constant still resolve.
 */
export const MIC_SILENCE_RMS = 0.012;
/**
 * HOW LONG A TURN MAY BE COMPLETELY SILENT BEFORE IT IS NAMED.
 *
 * The owner's 2026-12-09 measurement proved the failing route (a Bluetooth ear
 * ring) delivers NO speech at all: the recorder runs, the blob is ~145 KB, and
 * the service hears silence. With only the 25 s ceiling such a turn makes him
 * wait half a minute to be told nothing — measured as 「it keep turn off very
 * soon」 and 「the mic not working well」.
 *
 * Four seconds of a live, measured, untouched-open microphone with not one
 * voiced frame (relative-floor VAD) is conclusive enough to name the route, and
 * long enough that a person who taps and then thinks before speaking is not
 * cut off. A turn that DOES contain speech never uses this: it keeps the
 * normal `MIC_SILENCE_MS` ending after he stops talking.
 */
export const MIC_SILENT_ROUTE_MS = 4_000;
/**
 * Frames of speech (~120 ms each) required before silence may end a turn. One
 * click or the tail of an echo must not arm the endpointer; without this, the
 * first stray sample plus `MIC_SILENCE_MS` closes the mic mid-sentence.
 */
export const MIC_SPEECH_FRAMES = 2;
/** The beat iOS needs after a released track before the next stream is real. */
export const MIC_STREAM_DEAD_RETRY_MS = 200;
/** The gate's self-test budget (compatibility alias of `MIC_PROBE_MS`). */
export const MIC_SPEECH_PROBE_MS = MIC_PROBE_MS;

/**
 * Which question a capture answers: "does this device work at all?" (probe) or
 * "what did the owner just say?" (turn). Required, so no caller can be silent
 * about it.
 */
export type MicCaptureIntent = 'turn' | 'probe';

/**
 * THE ONLY place a capture's budget is decided. A turn never inherits a probe.
 *
 *  - `probe` → the requested budget, or `MIC_PROBE_MS` (1.5 s).
 *  - `turn`  → the requested budget, or `MIC_TURN_MS` (25 s); anything below
 *              `MIC_MIN_TURN_MS` is clamped up, because a turn shorter than its
 *              silence window is a caller bug, not a product decision.
 */
export function micCeilingFor(intent: MicCaptureIntent, requested?: number): number {
  if (intent === 'probe') return requested && requested > 0 ? requested : MIC_PROBE_MS;
  const asked = requested && requested > 0 ? requested : MIC_TURN_MS;
  return Math.max(asked, MIC_MIN_TURN_MS);
}

/**
 * Every phase that WAITS has a deadline. The machine schedules it on entry and
 * cancels it on exit — never a callback that may not fire.
 *
 * `live` is deliberately absent: its deadline is the capture's own ceiling
 * (see `micCeilingFor`), which is a turn's 25 s or a probe's 1.5 s.
 */
export const MIC_PHASE_DEADLINES = {
  /** tap → `getUserMedia` resolved (a permission prompt can hang). */
  requesting: 12_000,
  /** stream acquired → recorder constructed and started. */
  opening: 2_500,
  /** stop issued → the blob/`onstop` delivered. WebKit may never send it. */
  stopping: 2_000,
  /** upload + relay. */
  transcribing: 15_000,
} as const;

export type MicDeadlineId = keyof typeof MIC_PHASE_DEADLINES | 'live' | 'proof';

/** The deadline for a phase, or null when the phase does not wait. */
export function micDeadlineFor(phase: MicSessionPhase, maxMs: number = MIC_TURN_MS): number | null {
  if (phase === 'live') return maxMs;
  if (phase === 'requesting' || phase === 'opening' || phase === 'stopping' || phase === 'transcribing') {
    return MIC_PHASE_DEADLINES[phase];
  }
  return null;
}

/* ------------------------------------------------------------------ *
 * Vocabulary
 * ------------------------------------------------------------------ */

export type MicSessionPhase =
  | 'off'
  | 'requesting'
  | 'opening'
  | 'live'
  | 'stopping'
  | 'transcribing'
  | 'failed';

/**
 * Every way a capture can end badly. The names are stable on purpose: the
 * owner's reports use them (`inactive-no-data`, `track-ended`, `track-muted`,
 * `open-timeout`; a bare `watchdog` is gone), and a previous build's detail can
 * still be recognised in a new one.
 */
export type MicFailureCode =
  /** site/OS permission refused */
  | 'denied'
  /** another app or a stale track holds the device */
  | 'busy'
  /** no capture hardware */
  | 'no-device'
  /** the browser rejected our audio constraints */
  | 'constraint'
  /** not a secure context */
  | 'insecure'
  /** no capture API at all */
  | 'unsupported'
  /** MediaRecorder missing / refused every shape */
  | 'no-recorder'
  /** `getUserMedia` rejected — the raw `DOMException.name` is the detail */
  | 'capture-refused'
  /** the stream came back already `ended` (iOS ghost stream) */
  | 'dead-stream'
  /** the turn never left `requesting` (the permission prompt hung) */
  | 'open-timeout'
  /** the stream existed but the recorder never started */
  | 'start-timeout'
  /** the recorder never entered `recording`, or died without data */
  | 'inactive-no-data'
  /** the track ended mid-turn */
  | 'track-ended'
  /** the track stayed muted past the grace window */
  | 'track-muted'
  /** `MediaRecorder.onerror` */
  | 'recorder-error'
  /** the recording held no transcribable speech */
  | 'empty'
  /**
   * EVERY frame of the turn was below the speech threshold: the microphone
   * opened, recorded, and the route delivered no voice at all. This is not
   * "the service heard nothing" (`empty`) and it is not a device/permission
   * failure — it is the INPUT ROUTE, named with its label.
   */
  | 'silent-route'
  /** the recording exceeded the upload ceiling */
  | 'too-long'
  /** the transcription endpoint refused / is not deployed */
  | 'service'
  /** the upload never reached the service */
  | 'network'
  /** upload + relay outlived their deadline */
  | 'transcribe-timeout'
  /** anything else */
  | 'error';

/** The `MicIssue` the existing notices / copy already know. */
const ISSUE_FOR_CODE: Readonly<Record<MicFailureCode, MicIssue>> = {
  denied: 'denied',
  busy: 'busy',
  'no-device': 'no-device',
  constraint: 'constraint',
  insecure: 'insecure',
  unsupported: 'no-speech-api',
  'no-recorder': 'no-recorder',
  'capture-refused': 'error',
  'dead-stream': 'error',
  'open-timeout': 'error',
  'start-timeout': 'error',
  'inactive-no-data': 'error',
  'track-ended': 'error',
  'track-muted': 'error',
  'recorder-error': 'error',
  empty: 'heard-nothing',
  'silent-route': 'silent-route',
  'too-long': 'error',
  service: 'transcribe-unavailable',
  network: 'service-unreachable',
  'transcribe-timeout': 'transcribe-unavailable',
  error: 'error',
};

export function micIssueForCode(code: MicFailureCode): MicIssue {
  return ISSUE_FOR_CODE[code] ?? 'error';
}

/**
 * These codes describe an event the platform named itself, so the RAW name
 * leads the detail (`NotAllowedError`, `DeadStream`, `MediaRecorderError`)
 * exactly as the owner has always read it. Every other code leads with its own
 * stable name.
 */
const EVIDENCE_LED_CODES: ReadonlySet<MicFailureCode> = new Set<MicFailureCode>([
  'capture-refused',
  'dead-stream',
  'recorder-error',
]);

/** `NotReadableError · track:live,muted=false · session:play-and-record` */
export function captureEvidence(raw: string, trackLabel?: string): string {
  const parts = [(raw || '').trim() || 'unknown'];
  if (trackLabel) parts.push(`track:${trackLabel}`);
  // `session:` is omitted where the platform has no Audio Session API: it is a
  // fact about the browser, not about the failure, and it only lengthened
  // every line on desktop Chrome.
  const session = readAudioSessionType();
  if (session !== 'unsupported') parts.push(`session:${session}`);
  return parts.join(' · ');
}

/**
 * THE user-visible reason. Pure: the same code + evidence always yields the
 * same string, in the gate and in the chat room.
 */
export function micFailureDetail(code: MicFailureCode, evidence?: string): string {
  const extra = (evidence ?? '').trim();
  if (EVIDENCE_LED_CODES.has(code)) return extra || code;
  return extra ? `${code} · ${extra}` : code;
}

export interface MicFailure {
  readonly code: MicFailureCode;
  /** The single source of the visible detail: `inactive-no-data · track:…`. */
  readonly detail: string;
  readonly issue: MicIssue;
}

/**
 * WHY a turn stopped recording. It is a fact about the turn, not a failure, and
 * it must survive into the detail when the recording turns out to hold no
 * words: 「the mic closed because it heard silence」 and 「the mic closed because
 * the track was muted」 are different sentences to the owner.
 */
export type MicStopCause = 'tap' | 'silence' | 'ceiling' | 'recorder-ended';

interface MicBaseState {
  /** Monotonic id; a late event from an older turn can be recognised. */
  readonly turn: number;
  /** The ladder rung that owns this turn, for `recorder-plain · …`. */
  readonly strategy: string | null;
  /** True only after liveness was PROVEN (see `proven`). */
  readonly captured: boolean;
  /** Why this turn left `live`; null while it has not (or after a reset). */
  readonly stoppedBy: MicStopCause | null;
}

export type MicSessionState =
  | (MicBaseState & { readonly phase: 'off' })
  | (MicBaseState & { readonly phase: 'requesting' | 'opening' | 'stopping' | 'transcribing' | 'live' })
  | (MicBaseState & { readonly phase: 'failed'; readonly failure: MicFailure });

export type MicSessionEvent =
  /** a tap (or an auto probe) starts a turn; the strategy names the rung */
  | { type: 'request'; strategy: string }
  /** `getUserMedia` resolved with a stream that is not provably dead */
  | { type: 'stream-open' }
  /** the recorder was constructed and `start()` returned */
  | { type: 'recorder-start' }
  /** liveness proof: recorder `recording` + track live and unmuted */
  | { type: 'proven' }
  /**
   * The turn's recording is over. `because` is the OBSERVED cause: the owner
   * tapped (`tap`), the endpointer heard the end of the utterance (`silence`),
   * the turn's ceiling was reached (`ceiling`), or the recorder stopped itself
   * (`recorder-ended`).
   */
  | { type: 'stop'; because?: MicStopCause }
  /** `onstop` delivered a non-empty blob */
  | { type: 'blob' }
  /** the service returned a transcript */
  | { type: 'transcribed' }
  /** any failure, with the raw evidence that names it */
  | { type: 'fail'; code: MicFailureCode; evidence?: string; issue?: MicIssue }
  /** the deadline that belongs to the current phase expired */
  | { type: 'timeout'; deadline: MicDeadlineId; evidence?: string }
  /** the owner put the microphone away: no result, no notice */
  | { type: 'cancel' }
  /** clear a finished/failed state without starting a capture */
  | { type: 'reset' };

/** The shared object for `off` so callers can skip a no-op re-render. */
export const MIC_SESSION_OFF: MicSessionState = {
  phase: 'off',
  turn: 0,
  strategy: null,
  captured: false,
  stoppedBy: null,
};

/** True when the machine can no longer change (nothing is waiting). */
export function micSessionSettled(state: MicSessionState): boolean {
  return state.phase === 'off' || state.phase === 'failed';
}

/** True only while a recorder is genuinely live. */
export function micSessionLive(state: MicSessionState): boolean {
  return state.phase === 'live';
}

export function micSessionFailure(state: MicSessionState): MicFailure | null {
  return state.phase === 'failed' ? state.failure : null;
}

/**
 * `cause:silence` / `cause:ceiling` / `cause:tap` — the observed end of the
 * recording, for a detail line. A turn that produced no words must say WHY it
 * stopped: "the mic closed because it heard silence" and "the mic closed
 * because the track was muted" are different sentences to the owner.
 */
export function micStopCause(state: MicSessionState): string {
  return state.stoppedBy ? `cause:${state.stoppedBy}` : 'cause:none';
}

function failedFrom(
  state: MicBaseState,
  event: { code: MicFailureCode; evidence?: string; issue?: MicIssue },
): MicSessionState {
  return {
    phase: 'failed',
    turn: state.turn,
    strategy: state.strategy,
    captured: state.captured,
    stoppedBy: state.stoppedBy,
    failure: {
      code: event.code,
      detail: micFailureDetail(event.code, event.evidence),
      issue: event.issue ?? micIssueForCode(event.code),
    },
  };
}

function offAfter(state: MicBaseState): MicSessionState {
  return { phase: 'off', turn: state.turn, strategy: null, captured: false, stoppedBy: null };
}

/* ------------------------------------------------------------------ *
 * The reducer — the ONLY way the state changes
 * ------------------------------------------------------------------ */

/**
 * `state + event → state`. Every case guards its source phase, so a late
 * callback (a recorder that starts after a cancel, a blob after a failure, a
 * timeout that fires after the turn settled) is a no-op instead of a
 * resurrection.
 */
export function reduceMicSession(state: MicSessionState, event: MicSessionEvent): MicSessionState {
  switch (event.type) {
    case 'request': {
      // Only rest can start. A live turn, or a turn that is already opening,
      // is the owner pressing again — the tap table has already decided what
      // that press means; the machine must not open two captures.
      if (state.phase !== 'off' && state.phase !== 'failed') return state;
      return {
        phase: 'requesting',
        turn: state.turn + 1,
        strategy: event.strategy,
        captured: false,
        stoppedBy: null,
      };
    }
    case 'stream-open':
      return state.phase === 'requesting' ? { ...state, phase: 'opening' } : state;
    case 'recorder-start':
      return state.phase === 'opening' ? { ...state, phase: 'live' } : state;
    case 'proven':
      // Proof is only meaningful while that recording is live.
      return state.phase === 'live' && !state.captured ? { ...state, captured: true } : state;
    case 'stop':
      return state.phase === 'live'
        ? { ...state, phase: 'stopping', stoppedBy: event.because ?? 'tap' }
        : state;
    case 'blob':
      return state.phase === 'stopping' ? { ...state, phase: 'transcribing' } : state;
    case 'transcribed':
      return state.phase === 'transcribing' ? offAfter(state) : state;
    case 'fail':
      return micSessionSettled(state) ? state : failedFrom(state, event);
    case 'timeout':
      return applyTimeout(state, event);
    case 'cancel':
    case 'reset':
      return offAfter(state);
    default:
      return state;
  }
}

/**
 * Deadlines are events, not side effects. A deadline that arrives for a phase
 * that is no longer current is dropped — the runtime cannot settle a new turn
 * with an old turn's timer.
 */
function applyTimeout(state: MicSessionState, event: { deadline: MicDeadlineId; evidence?: string }): MicSessionState {
  if (micSessionSettled(state)) return state;
  switch (event.deadline) {
    case 'requesting':
      return state.phase === 'requesting'
        ? failedFrom(state, {
            code: 'open-timeout',
            evidence: event.evidence ?? `waited:${MIC_PHASE_DEADLINES.requesting}ms`,
          })
        : state;
    case 'opening':
      return state.phase === 'opening'
        ? failedFrom(state, {
            code: 'start-timeout',
            evidence: event.evidence ?? `waited:${MIC_PHASE_DEADLINES.opening}ms`,
          })
        : state;
    case 'proof':
      // The recorder looks alive but has not PROVEN it. The one-shot sample
      // that used to live in `verifyRecording` could never catch a stream that
      // died after 400 ms; the heartbeat re-arms this deadline while the turn
      // is live, so a stream that dies at 1.2 s is caught at 1.2 s.
      return state.phase === 'live' && !state.captured
        ? failedFrom(state, { code: 'inactive-no-data', evidence: event.evidence })
        : state;
    case 'live':
      // The turn's own ceiling: not a failure, the stop this design expects.
      return state.phase === 'live'
        ? { ...state, phase: 'stopping', stoppedBy: 'ceiling' }
        : state;
    case 'stopping':
      // `stop()` was issued and no blob/`onstop` ever arrived. This is the exact
      // WebKit shape that used to be unwakeable, and it keeps the name the
      // owner already knows rather than inventing a new one.
      return state.phase === 'stopping'
        ? failedFrom(state, {
            code: 'inactive-no-data',
            evidence: event.evidence ?? `no-onstop · waited:${MIC_PHASE_DEADLINES.stopping}ms`,
          })
        : state;
    case 'transcribing':
      return state.phase === 'transcribing'
        ? failedFrom(state, {
            code: 'transcribe-timeout',
            evidence: event.evidence ?? `waited:${MIC_PHASE_DEADLINES.transcribing}ms`,
          })
        : state;
    default:
      return state;
  }
}

/* ------------------------------------------------------------------ *
 * Stream helpers — pure reads, shared by the runtime and the adapters
 * ------------------------------------------------------------------ */

export interface StreamAudioState {
  /** False only when the audio track is provably dead (or missing). */
  live: boolean;
  /** `live,muted=false` — the `track:` segment of a failure line. */
  label: string;
}

/** The audio track behind a stream, or null when it carries none. */
export function audioTrackOf(stream: MediaStream | null | undefined): MediaStreamTrack | null {
  if (!stream) return null;
  try {
    const tracks = typeof stream.getAudioTracks === 'function'
      ? stream.getAudioTracks()
      : stream.getTracks();
    return tracks[0] ?? null;
  } catch {
    return null;
  }
}

/**
 * A stream is dead only when the track explicitly says `ended` (or the stream
 * carries no audio track). A missing `readyState` (a stub, or a browser that
 * does not expose it) counts as live: guessing "dead" there would cost the
 * owner a needless second capture. `muted` is not death — WebKit mutes for a
 * beat while the session activates — but it is reported.
 */
export function streamAudioState(stream: MediaStream | null | undefined): StreamAudioState {
  if (!stream) return { live: false, label: 'none' };
  const track = audioTrackOf(stream);
  if (!track) return { live: false, label: 'no-audio-track' };
  const ready = (track as { readyState?: string }).readyState;
  const muted = Boolean((track as { muted?: boolean }).muted);
  return { live: ready !== 'ended', label: `${ready ?? 'live'},muted=${muted}` };
}

/** Stop every track on a stream (a refused / dead stream must not linger). */
export function stopStreamTracks(stream: MediaStream | null | undefined): void {
  try {
    stream?.getTracks().forEach((track) => {
      try { track.stop(); } catch { /* ignore */ }
    });
  } catch { /* ignore */ }
}

/** The `DOMException` / `MediaRecorder` / `Error` name, or '' when it has none. */
export function errorName(err: unknown): string {
  const name = (err as { name?: unknown } | null | undefined)?.name;
  return typeof name === 'string' ? name : '';
}

/** Root-mean-square of a normalised sample buffer (pure; used by the loop). */
export function rmsLevel(samples: Float32Array | ArrayLike<number>): number {
  const n = samples.length;
  if (!n) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const v = samples[i] as number;
    sum += v * v;
  }
  return Math.sqrt(sum / n);
}
