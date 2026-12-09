'use client';
/**
 * The record-and-transcribe adapter — a THIN translation layer, not a second
 * microphone lifecycle.
 *
 * REWRITTEN 2026-12-08 (Bible rule 16; owner: 「I suggest rewrite the mic
 * program」). This file used to own its own timers and its own truth:
 * `verifyTimer` sampled `recorder.state` ONCE at 400 ms, `maxTimer` called
 * `stopAndTranscribe`, `onstop` was assumed to fire, and `abandon`/`settleTimer`
 * raced the engine's watchdog. Whichever callback fired last rewrote the
 * reason. That is the seam that was rewritten.
 *
 * The model now lives in `lib/mic-state.ts` (pure reducer) and the device owner
 * in `lib/mic-session.ts` (one getUserMedia, one MediaRecorder, one release,
 * every deadline). What remains here is the vocabulary the rest of the app
 * already speaks (`RecorderPhase`, `RecorderReason`, `RecordingHandle`) and the
 * translation between it and the model. If a reason appears here, it came from
 * the model — nothing in this file may invent or overwrite one.
 */

import { type MicCaptureIntent, type MicFailureCode, type MicSessionState } from './mic-state';
import { startMicCapture } from './mic-session';
import type { MicIssue } from './mic-recovery';
import type { SttError } from './speech-to-text';

/* The vocabulary and the pure helpers are shared with the model. Re-exported
 * here so every existing importer keeps working without a second copy. */
export {
  MIC_CAPTURE_PROOF_MS as RECORDER_SETTLE_MS,
  MIC_MAX_TURN_MS as RECORDER_MAX_MS,
  MIC_MIN_TURN_MS as RECORDER_MIN_MS,
  MIC_MUTE_GRACE_MS as RECORDER_MUTE_GRACE_MS,
  MIC_PROBE_MS as RECORDER_PROBE_MS,
  MIC_SILENCE_MS as RECORDER_SILENCE_MS,
  MIC_SILENCE_RMS as RECORDER_SILENCE_RMS,
  MIC_SPEECH_FRAMES as RECORDER_SPEECH_FRAMES,
  MIC_SPEECH_PROBE_MS as SPEECH_PROBE_MS,
  MIC_STREAM_DEAD_RETRY_MS as STREAM_DEAD_RETRY_MS,
  MIC_TIMESLICE_MS as RECORDER_TIMESLICE_MS,
  MIC_TURN_MS as RECORDER_TURN_MS,
  audioTrackOf,
  errorName,
  micCeilingFor,
  rmsLevel,
  streamAudioState,
  type MicCaptureIntent,
  type StreamAudioState,
} from './mic-state';

/* ------------------------------------------------------------------ *
 * The recorder's UI vocabulary (unchanged: the room, the orb and the
 * tap table all read these)
 * ------------------------------------------------------------------ */

export type RecorderPhase = 'idle' | 'requesting' | 'recording' | 'uploading' | 'failed';

export type RecorderReason =
  /** site permission / OS permission refused */
  | 'denied'
  /** another app or a stale track holds the microphone */
  | 'busy'
  /** no capture hardware */
  | 'no-device'
  /** the browser rejected our audio constraints */
  | 'constraint'
  /** this browser has no MediaRecorder at all */
  | 'no-recorder'
  /** the transcription endpoint refused / is not deployed */
  | 'service'
  /** the upload never reached the service */
  | 'network'
  /** the recording contained no transcribable speech */
  | 'empty'
  /**
   * the route delivered no speech at all — the microphone opened but the
   * input device heard nothing. Distinct from `empty` (the service heard
   * nothing) because the copy must name the input route, not the service.
   */
  | 'silent-route'
  /** the recording exceeded the upload ceiling */
  | 'too-long'
  /** anything else — a ghost stream, a dead track, a timeout */
  | 'error';

export interface RecorderState {
  phase: RecorderPhase;
  /** set only on `failed` */
  reason: RecorderReason | null;
}

export type RecorderEvent =
  /** the user tapped the mic */
  | { type: 'request' }
  /** the stream opened and the recorder is actually recording */
  | { type: 'live' }
  /** the user tapped again (or the endpointer fired) */
  | { type: 'stop' }
  /** one recording has been produced and is being transcribed */
  | { type: 'upload' }
  /** transcription finished (caller decides what the words mean) */
  | { type: 'transcribed' }
  /** the attempt failed */
  | { type: 'fail'; reason: RecorderReason }
  /** clear a failed / finished state */
  | { type: 'reset' };

export const RECORDER_IDLE: RecorderState = { phase: 'idle', reason: null };
const RECORDER_REQUESTING: RecorderState = { phase: 'requesting', reason: null };
const RECORDER_LIVE: RecorderState = { phase: 'recording', reason: null };
const RECORDER_UPLOADING: RecorderState = { phase: 'uploading', reason: null };

/** The only way a recorder UI state changes. Late callbacks are ignored. */
export function transitionRecorder(state: RecorderState, event: RecorderEvent): RecorderState {
  switch (event.type) {
    case 'request':
      // A tap opens a session only from rest. A live session ends with `stop`.
      return state.phase === 'idle' || state.phase === 'failed' ? RECORDER_REQUESTING : state;
    case 'live':
      // Only the in-flight request may start recording; a stream that arrives
      // after the user cancelled must not open the microphone.
      return state.phase === 'requesting' ? RECORDER_LIVE : state;
    case 'stop':
      return state.phase === 'recording' ? RECORDER_UPLOADING : state;
    case 'upload':
      return state.phase === 'recording' ? RECORDER_UPLOADING : state;
    case 'transcribed':
      return state.phase === 'uploading' ? RECORDER_IDLE : state;
    case 'fail':
      return { phase: 'failed', reason: event.reason };
    case 'reset':
      return state.phase === 'idle' ? state : RECORDER_IDLE;
    default:
      return state;
  }
}

export function isRecorderLive(state: RecorderState): boolean {
  return state.phase === 'recording';
}

/** Same question for a mirrored phase ref (React state is a tick stale). */
export function isRecorderPhaseLive(phase: RecorderPhase): boolean {
  return phase === 'recording';
}

export function isRecorderBusy(state: RecorderState): boolean {
  return state.phase === 'requesting' || state.phase === 'recording' || state.phase === 'uploading';
}

/**
 * The model's failure code in the recorder vocabulary. Every timeout and every
 * track/recorder death is `error` here because the room has one retryable
 * bucket for them; the exact name rides in `detail`, which is what the owner
 * reads.
 */
export function recorderReasonFromCode(code: MicFailureCode): RecorderReason {
  switch (code) {
    case 'denied':
      return 'denied';
    case 'busy':
      return 'busy';
    case 'no-device':
      return 'no-device';
    case 'constraint':
      return 'constraint';
    case 'no-recorder':
    case 'unsupported':
      return 'no-recorder';
    case 'service':
    case 'transcribe-timeout':
      return 'service';
    case 'network':
      return 'network';
    case 'empty':
      return 'empty';
    case 'silent-route':
      return 'silent-route';
    case 'too-long':
      return 'too-long';
    default:
      return 'error';
    }
}

/** `getUserMedia` / `MediaRecorder` failures reuse the mic vocabulary. */
export function recorderReasonFromMicIssue(issue: MicIssue): RecorderReason {
  switch (issue) {
    case 'silent-route':
      return 'silent-route';
    case 'denied':
      return 'denied';
    case 'busy':
      return 'busy';
    case 'no-device':
      return 'no-device';
    case 'constraint':
      return 'constraint';
    case 'no-speech-api':
    case 'no-media-devices':
      return 'no-recorder';
    default:
      return 'error';
  }
}

/** Transcription failures land in the chat notice as their own honest reason. */
export function recorderReasonFromStt(error: SttError): RecorderReason {
  switch (error) {
    case 'no-service':
      return 'service';
    case 'network':
      return 'network';
    case 'empty':
      return 'empty';
    case 'too-long':
      return 'too-long';
    case 'rejected':
      return 'service';
    default:
      return 'error';
  }
}

/**
 * The recorder's reason in the room's microphone vocabulary, so the same
 * notice, retry button and Settings path serve both capture paths.
 */
export function micIssueFromRecorderReason(reason: RecorderReason): MicIssue {
  switch (reason) {
    case 'denied':
      return 'denied';
    case 'busy':
      return 'busy';
    case 'no-device':
      return 'no-device';
    case 'constraint':
      return 'constraint';
    case 'no-recorder':
      return 'no-recorder';
    case 'service':
      return 'transcribe-unavailable';
    case 'network':
      return 'service-unreachable';
    case 'empty':
      return 'heard-nothing';
    case 'silent-route':
      return 'silent-route';
    case 'too-long':
    case 'error':
    default:
      return 'error';
  }
}

/* ------------------------------------------------------------------ *
 * The adapter
 * ------------------------------------------------------------------ */

export interface RecordingResult {
  /** the words the service returned, already trimmed */
  text?: string;
  error?: RecorderReason;
  /**
   * The input route the turn really recorded from (`iPhone咪高風`,
   * `OHR687 Acer Rose Gold Ear Ring`), when the browser exposes it. The room
   * uses it to name the device in the silent-route copy instead of blaming
   * the microphone.
   */
  route?: string;
  /** Why the recording stopped: `tap`, `silence`, `ceiling`, `recorder-ended`. */
  cause?: 'tap' | 'silence' | 'ceiling' | 'recorder-ended';
  /**
   * The RAW reason, never a guess and never overwritten by another layer:
   * `track-ended · track:ended,muted=false`, `inactive-no-data · recorder:…`,
   * `NotReadableError · track:… · session:…`. This is what `data-mic-detail`
   * shows the owner.
   */
  detail?: string;
}

export interface RecordingHandle {
  /** stop now and transcribe what was captured */
  stop(): void;
  /** drop the session without transcribing (tap-off / unmount) */
  cancel(): void;
  /** Diagnostics ONLY: the `MediaRecorder` state observed right now. */
  diagnostic?(): string;
}

export interface StartRecordingOptions {
  lang: string;
  /** a mime `MediaRecorder.isTypeSupported` accepted (lib/audio-capability) */
  mime: string;
  /**
   * THE RECORDING'S CEILING, REQUIRED.
   *
   * There is deliberately no default here: a forgotten argument is a compile
   * error, not a silently shortened recording. The gate passes its probe budget
   * (`MIC_PROBE_MS`) with `intent: 'probe'`; the chat room passes the turn
   * ceiling (`MIC_TURN_MS`) with `intent: 'turn'`. `micCeilingFor` clamps a
   * turn up to `MIC_MIN_TURN_MS`, so the 1.5 s probe can never become a turn.
   */
  maxMs: number;
  /** `turn` (default) or `probe`; decides how `maxMs` is sanity-checked. */
  intent?: MicCaptureIntent;
  /**
   * Exactly what `getUserMedia` is asked for. Defaults to the PLAIN request
   * (`{ audio: true }`): the tuned toggles throw `OverconstrainedError` on
   * some iOS configurations, and a rejected constraint must never be the first
   * thing the owner's phone is asked for.
   */
  constraints?: MediaStreamConstraints;
  onResult: (result: RecordingResult) => void;
  /** every lifecycle transition, so the orb can stay truthful */
  onState?: (state: RecorderState) => void;
  /**
   * Fired ONCE, and only after the model observed the recorder in `recording`
   * with a live, unmuted track that survived the proof window. This — never a
   * phase string — is what "we truly have audio" means upstream.
   */
  onCaptured?: () => void;
  /** injectable for tests */
  transcribe?: (blob: Blob, lang: string) => Promise<import('./speech-to-text').SttResult>;
  silenceMs?: number;
}

/** Map the model's phase onto the recorder UI phase the app already renders. */
export function recorderStateOf(state: MicSessionState): RecorderState {
  switch (state.phase) {
    case 'off':
      return RECORDER_IDLE;
    case 'requesting':
    case 'opening':
      return RECORDER_REQUESTING;
    case 'live':
      // The orb may only glow once the capture is PROVEN. A recorder that
      // accepted `start()` and never opened (the iOS ghost stream) stays in
      // `requesting`, so a dead microphone cannot look live for 400 ms.
      return state.captured ? RECORDER_LIVE : RECORDER_REQUESTING;
    case 'stopping':
    case 'transcribing':
      return RECORDER_UPLOADING;
    case 'failed':
      return { phase: 'failed', reason: recorderReasonFromCode(state.failure.code) };
    default:
      return RECORDER_IDLE;
  }
}

/**
 * Start one recording.
 *
 * RETURNS SYNCHRONOUSLY and issues `getUserMedia` in this very task — that is
 * the gesture rule on WebKit. A caller must not `await` before calling this.
 * Returns null when the browser cannot record at all (old Safari): the caller
 * then reports the honest reason instead of lighting a dead mic.
 */
export function startRecording(opts: StartRecordingOptions): RecordingHandle | null {
  let last = RECORDER_IDLE;
  const capture = startMicCapture({
    intent: opts.intent ?? 'turn',
    lang: opts.lang,
    mime: opts.mime,
    constraints: opts.constraints,
    maxMs: opts.maxMs,
    silenceMs: opts.silenceMs,
    transcribe: opts.transcribe,
    onState: (state) => {
      const next = recorderStateOf(state);
      if (next.phase === last.phase && next.reason === last.reason) return;
      last = next;
      try { opts.onState?.(next); } catch { /* the UI must not break the recorder */ }
    },
    onCaptured: () => {
      try { opts.onCaptured?.(); } catch { /* diagnostics only */ }
    },
    onResult: (result) => {
      if (result.text !== undefined) {
        opts.onResult({
          text: result.text,
          ...(result.route ? { route: result.route } : {}),
          ...(result.cause ? { cause: result.cause } : {}),
        });
        return;
      }
      const code = result.code ?? 'error';
      // The raw classifier's answer wins when it is specific (`NotAllowedError`
      // is `denied`, not a generic `error`); otherwise the code is the truth
      // (`empty` is `empty`, `service` is `service`). Neither layer may invent
      // a reason the model did not produce.
      const byIssue = recorderReasonFromMicIssue(result.issue ?? 'error');
      opts.onResult({
        error: byIssue !== 'error' ? byIssue : recorderReasonFromCode(code),
        detail: result.detail,
        ...(result.route ? { route: result.route } : {}),
        ...(result.cause ? { cause: result.cause } : {}),
      });
    },
  });
  if (!capture) return null;
  return {
    stop: capture.stop,
    cancel: capture.cancel,
    diagnostic: capture.diagnostic,
  };
}
