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
 *   off ─request→ requesting ─stream→ opening ─start→ live
 *                    │                  │               ├─stop→ stopping ─blob→ transcribing ─→ off
 *                    └── fail ──────────┴───────────────┘        │              │
 *                                failed{code, detail, issue} ◀────┴──────────────┘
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

/** How long a recorder gets to PROVE it is recording (a live, unmuted track). */
export const MIC_CAPTURE_PROOF_MS = 400;
/** How often the liveness heartbeat re-reads the track and the recorder. */
export const MIC_CAPTURE_HEARTBEAT_MS = 200;
/** How long a `muted` track must stay muted before it counts as dead. */
export const MIC_MUTE_GRACE_MS = 600;
/** The timeslice given to `recorder.start()` so WebKit flushes chunks. */
export const MIC_TIMESLICE_MS = 1_000;
/** The recorder's own ceiling for one utterance. */
export const MIC_MAX_TURN_MS = 20_000;
/** Silence endpointer tuning — one breath must not end the turn. */
export const MIC_SILENCE_MS = 1_600;
export const MIC_SILENCE_RMS = 0.012;
/** The beat iOS needs after a released track before the next stream is real. */
export const MIC_STREAM_DEAD_RETRY_MS = 200;
/** The gate's self-test budget: long enough to produce a real blob. */
export const MIC_SPEECH_PROBE_MS = 1_500;

/**
 * Every phase that WAITS has a deadline. The machine schedules it on entry and
 * cancels it on exit — never a callback that may not fire.
 *
 * `live` is deliberately absent: its deadline is the turn's own `maxMs`
 * (default `MIC_MAX_TURN_MS`), which the caller may shorten for a probe.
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
export function micDeadlineFor(phase: MicSessionPhase, maxMs: number = MIC_MAX_TURN_MS): number | null {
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

interface MicBaseState {
  /** Monotonic id; a late event from an older turn can be recognised. */
  readonly turn: number;
  /** The ladder rung that owns this turn, for `recorder-plain · …`. */
  readonly strategy: string | null;
  /** True only after liveness was PROVEN (see `proven`). */
  readonly captured: boolean;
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
  /** the user tapped off, the endpointer fired, or the turn cap was reached */
  | { type: 'stop' }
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

function failedFrom(
  state: MicBaseState,
  event: { code: MicFailureCode; evidence?: string; issue?: MicIssue },
): MicSessionState {
  return {
    phase: 'failed',
    turn: state.turn,
    strategy: state.strategy,
    captured: state.captured,
    failure: {
      code: event.code,
      detail: micFailureDetail(event.code, event.evidence),
      issue: event.issue ?? micIssueForCode(event.code),
    },
  };
}

function offAfter(state: MicBaseState): MicSessionState {
  return { phase: 'off', turn: state.turn, strategy: null, captured: false };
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
      return state.phase === 'live' ? { ...state, phase: 'stopping' } : state;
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
      return state.phase === 'live' ? { ...state, phase: 'stopping' } : state;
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
