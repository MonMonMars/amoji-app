'use client';
/**
 * The record-and-transcribe microphone — ONE explicit lifecycle.
 *
 * WHY THIS EXISTS
 * ---------------
 * On iPhone Safari the Web Speech recogniser cannot carry a chat conversation:
 * Apple's implementation is prefix-only, requires the system Dictation
 * service, and silently ends after one utterance — so `continuous = true` is a
 * promise the platform does not keep. The owner's 2026-12-07 report ("both
 * voice and mic not working in my iphone safari, but both working in my PC
 * chrome") is exactly that: a mic button that looks alive and hears nothing.
 *
 * This module replaces the recogniser on iOS with a real microphone: record
 * with `MediaRecorder` (mp4 on Safari, webm/opus on Chrome — chosen by
 * `isTypeSupported`, never hard-coded), stop on silence or on a second tap,
 * upload one file, and deliver the transcript.
 *
 * The lifecycle is a small tagged union — `idle → requesting → recording →
 * uploading → idle | failed` — because this subsystem has already burned weeks
 * of the owner's time with boolean flags and stray `setTimeout` retries
 * (Bible rule 16). Every timer here belongs to exactly one transition and is
 * cleared when that transition ends.
 *
 * NOTHING here decodes, guesses or invents speech. A recording that produces
 * no words is reported as `empty`, and a service that does not answer as
 * `service` — the room says which.
 *
 * `.386` — THE RECORDER MUST PROVE IT IS RECORDING.
 * --------------------------------------------------
 * The owner's `.385` phone printed `recorder-plain · watchdog` after 22 s.
 * `getUserMedia` had resolved, the liveness gate had passed, `start()` had not
 * thrown — and the recorder still settled at `inactive` without ever entering
 * `recording` (iOS hands back a "ghost" stream that is live for one instant).
 * Two lies followed: `stopAndTranscribe` returned without settling when it saw
 * an inactive recorder, and the engine had already set `captured = true` from
 * the phase string alone. Now the recorder is OBSERVED in `recording` with a
 * live, unmuted track inside a settle window, `onCaptured` is the only thing
 * that may mean "we have audio", the track is watched for `ended`/`mute`, and
 * `stop()` always settles.
 */

import { createDefaultAudioContext } from './audio-output';
import { readAudioSessionType } from './audio-session';
import { classifyMicError, type MicIssue } from './mic-recovery';
import { transcribeAudio, type SttError, type SttResult } from './speech-to-text';
import {
  MIC_PLAIN_CONSTRAINTS,
  beginCapture,
  requestCaptureStream,
  type CaptureLease,
} from './voice-session';

/** The `DOMException` / `MediaRecorder` / `Error` name, or '' when it has none. */
export function errorName(err: unknown): string {
  const name = (err as { name?: unknown } | null | undefined)?.name;
  return typeof name === 'string' ? name : '';
}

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
  /** the recording exceeded the upload ceiling */
  | 'too-long'
  /** anything else */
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

/** The only way a recorder state changes. Late callbacks are ignored. */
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

/** `getUserMedia` / `MediaRecorder` failures reuse the mic vocabulary. */
export function recorderReasonFromMicIssue(issue: MicIssue): RecorderReason {
  switch (issue) {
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
    case 'too-long':
    case 'error':
    default:
      return 'error';
  }
}

/** Endpointer tuning. One short breath must not end the turn. */
export const RECORDER_SILENCE_MS = 1_600;
export const RECORDER_MAX_MS = 20_000;
/** Below this RMS the microphone is hearing room tone, not a voice. */
export const RECORDER_SILENCE_RMS = 0.012;

/**
 * THE SETTLE WINDOW (`.386`).
 *
 * `recorder.start()` returning is NOT proof that a recording exists. On iOS a
 * "ghost" stream can pass the liveness gate (the track still says
 * `readyState === 'live'` at that instant), accept a `MediaRecorder`, accept
 * `start()` — and then settle at `state === 'inactive'` without ever entering
 * `'recording'`. `.385`'s phone reported `recorder-plain · watchdog` after 22 s
 * for exactly that: the max timer fired, saw an inactive recorder, and
 * returned without settling (the turn was then unwakeable, and `captured` had
 * already lied).
 *
 * So within this window the recorder must be OBSERVED in `recording` with a
 * live, unmuted track. Anything else abandons the rung immediately instead of
 * waiting out the turn.
 */
export const RECORDER_SETTLE_MS = 400;

/**
 * The timeslice given to `recorder.start()`. A bare `start()` lets WebKit
 * buffer the whole turn, so a track that dies mid-turn loses the audio; a
 * one-second timeslice flushes `dataavailable` regularly and keeps `onstop`
 * carrying data. The chunks are still concatenated in one `Blob`.
 */
export const RECORDER_TIMESLICE_MS = 1_000;

/**
 * How long a `muted` track must stay muted before it counts as dead. WebKit
 * mutes for a beat while the audio session activates, so a bare `mute` event
 * is not a failure — a mute that outlives this window is.
 */
export const RECORDER_MUTE_GRACE_MS = 600;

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

export interface RecordingResult {
  /** the words the service returned, already trimmed */
  text?: string;
  error?: RecorderReason;
  /**
   * The RAW reason, never a guess: the `DOMException.name` from
   * `getUserMedia`, the `MediaRecorder` error name, or `stt:<SttError>`.
   * This is what `data-mic-detail` shows the owner, so a future report names
   * the failing layer instead of "the mic does not work".
   */
  detail?: string;
}

export interface RecordingHandle {
  /** stop now and transcribe what was captured */
  stop(): void;
  /** drop the session without transcribing (tap-off / unmount) */
  cancel(): void;
  /**
   * Diagnostics ONLY: the `MediaRecorder` state observed right now
   * (`recording`, `paused`, `inactive`, or `no-recorder`). The engine's
   * watchdog suffixes it (`watchdog:inactive`) so a future phone report names
   * what the recorder was doing when the turn gave up.
   */
  diagnostic?(): string;
}

export interface StartRecordingOptions {
  lang: string;
  /** a mime `MediaRecorder.isTypeSupported` accepted (lib/audio-capability) */
  mime: string;
  /**
   * Exactly what `getUserMedia` is asked for. Defaults to the PLAIN request
   * (`{ audio: true }`): the tuned echo-cancellation toggles throw
   * `OverconstrainedError` on some iOS configurations, and a rejected
   * constraint must never be the first thing the owner's phone is asked for.
   */
  constraints?: MediaStreamConstraints;
  onResult: (result: RecordingResult) => void;
  /** every lifecycle transition, so the orb can stay truthful */
  onState?: (state: RecorderState) => void;
  /**
   * Fired ONCE, and only after the recorder has been OBSERVED in `recording`
   * while its track was still live and unmuted (the settle window). This —
   * never a phase string — is what "we truly have audio" means upstream: a
   * rung that never reached `recording` must be allowed to descend, and a
   * phase that merely says `recording` is not evidence.
   */
  onCaptured?: () => void;
  /** injectable for tests */
  transcribe?: (blob: Blob, lang: string) => Promise<SttResult>;
  maxMs?: number;
  silenceMs?: number;
}

/* ------------------------------------------------------------------ *
 * The stream liveness gate
 * ------------------------------------------------------------------ */

/**
 * How long iOS needs after a released track before the next stream is real.
 * Right after a previous capture closes, WebKit can resolve `getUserMedia`
 * with a track that is already `ended` — a "ghost" stream that no
 * `MediaRecorder` can attach to. A fresh request after this beat is live.
 */
export const STREAM_DEAD_RETRY_MS = 200;

export interface StreamAudioState {
  /** False only when the audio track is provably dead (or missing). */
  live: boolean;
  /** `live,muted=false` — the `track:` segment of a failure line. */
  label: string;
}

/** The audio track behind a stream, or null when it carries none. */
export function audioTrackOf(
  stream: MediaStream | null | undefined,
): MediaStreamTrack | null {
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
 * Is this stream able to carry a recording right now?
 *
 * Only an explicit `readyState === 'ended'` (or a stream with no audio track)
 * counts as dead. A missing `readyState` (a test stub, or a browser that does
 * not expose it) is treated as live: guessing "dead" there would cost the
 * owner a needless second capture.
 *
 * `muted` is NOT a failure — iOS reports `muted: true` for a moment while the
 * session activates — but it is reported, because it is the difference between
 * "the phone gave us nothing" and "we attached a recorder to a muted track".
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
function stopStreamTracks(stream: MediaStream | null | undefined): void {
  try {
    stream?.getTracks().forEach((track) => {
      try { track.stop(); } catch { /* ignore */ }
    });
  } catch { /* ignore */ }
}

/**
 * The capture-layer failure line: `<raw> · track:<readyState>,muted=<bool> ·
 * session:<audioSession.type>`.
 *
 * Composed BEFORE `cleanup()` releases the lease, because releasing restores
 * the audio session — reading the type afterwards would always say `playback`
 * and tell the next report nothing.
 *
 * `session:` is omitted on a platform with no Audio Session API (desktop
 * Chrome): `session:unsupported` is not a fact about the failure, it is a fact
 * about the browser, and it made every existing detail line longer for nothing.
 */
function captureDetail(raw: string, trackLabel?: string): string {
  const parts = [(raw || '').trim() || 'unknown'];
  if (trackLabel) parts.push(`track:${trackLabel}`);
  const session = readAudioSessionType();
  if (session !== 'unsupported') parts.push(`session:${session}`);
  return parts.join(' · ');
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
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return null;
  const md = (navigator as { mediaDevices?: { getUserMedia?: unknown } }).mediaDevices;
  const RecorderCtor = (window as unknown as { MediaRecorder?: typeof MediaRecorder }).MediaRecorder;
  if (!md || typeof md.getUserMedia !== 'function' || typeof RecorderCtor !== 'function') {
    return null;
  }

  // THE capture slot. If another client (a recognizer session, a probe, a
  // leftover VAD) holds the device, do not open a second stream: report
  // `busy` asynchronously so the caller can say something true.
  const lease: CaptureLease | null = beginCapture('recorder', 'mic-recorder');
  if (!lease) {
    queueMicrotask(() => {
      try { opts.onResult({ error: 'busy', detail: 'CaptureConflict' }); } catch { /* UI must not break */ }
    });
    return { stop: () => {}, cancel: () => {} };
  }

  let state = RECORDER_IDLE;
  let stream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let analyser: AnalyserNode | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let levels: Float32Array<ArrayBuffer> | null = null;
  let pollTimer: ReturnType<typeof setInterval> | undefined;
  let maxTimer: ReturnType<typeof setTimeout> | undefined;
  let silenceSince: number | null = null;
  let sawSpeech = false;
  let cancelled = false;
  let finished = false;
  let mime = opts.mime;
  /** The settle window: the recorder must PROVE it is recording inside it. */
  let verifyTimer: ReturnType<typeof setTimeout> | undefined;
  /** The beat the device gets after its stream was stopped, before we settle. */
  let settleTimer: ReturnType<typeof setTimeout> | undefined;
  /** A `mute` event that outlives the grace window is a dead track. */
  let muteGraceTimer: ReturnType<typeof setTimeout> | undefined;
  let watchedTrack: MediaStreamTrack | null = null;
  /** `stop()` was issued; `onstop` now owns the outcome. */
  let stopRequested = false;
  /** `onCaptured` has fired — the recorder was seen recording for real. */
  let capturedConfirmed = false;

  const setState = (next: RecorderState) => {
    state = next;
    try { opts.onState?.(next); } catch { /* UI must not break the recorder */ }
  };
  const dispatch = (event: RecorderEvent) => {
    const next = transitionRecorder(state, event);
    if (next !== state) setState(next);
    return next;
  };

  const clearTurnTimers = () => {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = undefined; }
    if (maxTimer) { clearTimeout(maxTimer); maxTimer = undefined; }
    if (verifyTimer) { clearTimeout(verifyTimer); verifyTimer = undefined; }
    if (settleTimer) { clearTimeout(settleTimer); settleTimer = undefined; }
  };

  /**
   * Detach BEFORE any teardown: our own `track.stop()` must never look like
   * the platform ending the turn.
   */
  const detachTrackWatch = () => {
    if (muteGraceTimer) { clearTimeout(muteGraceTimer); muteGraceTimer = undefined; }
    const track = watchedTrack;
    watchedTrack = null;
    if (!track || typeof track.removeEventListener !== 'function') return;
    try { track.removeEventListener('ended', onTrackEnded); } catch { /* ignore */ }
    try { track.removeEventListener('mute', onTrackMuted); } catch { /* ignore */ }
    try { track.removeEventListener('unmute', onTrackUnmuted); } catch { /* ignore */ }
  };

  const cleanup = () => {
    clearTurnTimers();
    if (levels) levels = null;
    try { source?.disconnect(); } catch { /* already gone */ }
    source = null;
    analyser = null;
    detachTrackWatch();
    stopStreamTracks(stream);
    stream = null;
    recorder = null;
    // Give the device back last: every exited path runs through cleanup().
    lease.release();
  };

  const finish = (result: RecordingResult) => {
    if (finished) return;
    finished = true;
    cleanup();
    try { opts.onResult(result); } catch { /* caller's problem, not ours */ }
  };

  /**
   * Abandon this rung WITHOUT producing a recording.
   *
   * Order matters. The track watch goes first, then the recorder's own
   * callbacks are silenced: stopping a track can make WebKit fire `onstop`
   * with an empty blob, and that would be reported as `empty` — read upstream
   * as "the room was quiet" and, for a probe, as a PASS. Then the stream is
   * stopped, the device gets `STREAM_DEAD_RETRY_MS` to come back (the same
   * beat the dead-stream retry uses), and only then does the rung settle so
   * the ladder can descend.
   */
  const abandon = (detail: string) => {
    if (finished || cancelled) return;
    detachTrackWatch();
    clearTurnTimers();
    const rec = recorder;
    if (rec) {
      try {
        rec.onstop = null;
        rec.ondataavailable = null;
        rec.onerror = null;
      } catch { /* a recorder we cannot silence is still abandoned */ }
    }
    stopStreamTracks(stream);
    settleTimer = setTimeout(() => {
      settleTimer = undefined;
      finish({ error: 'error', detail });
    }, STREAM_DEAD_RETRY_MS);
  };

  /**
   * The track IS the device. A recorder can look healthy while the track
   * behind it is gone, so the track is watched directly. `ended` settles at
   * once; a `mute` settles only after `RECORDER_MUTE_GRACE_MS`, because WebKit
   * mutes for a beat while the audio session activates.
   */
  const settleTrackDeath = (detail: string) => {
    if (finished || cancelled) return;
    detachTrackWatch();
    clearTurnTimers();
    const rec = recorder;
    if (rec) {
      try { rec.onstop = null; rec.ondataavailable = null; } catch { /* ignore */ }
    }
    try { if (rec && rec.state !== 'inactive') rec.stop(); } catch { /* ignore */ }
    finish({ error: 'error', detail });
  };

  const onTrackEnded = () => settleTrackDeath('track-ended');
  const onTrackMuted = () => {
    if (muteGraceTimer || finished || cancelled) return;
    muteGraceTimer = setTimeout(() => {
      muteGraceTimer = undefined;
      settleTrackDeath('track-muted');
    }, RECORDER_MUTE_GRACE_MS);
  };
  const onTrackUnmuted = () => {
    if (muteGraceTimer) { clearTimeout(muteGraceTimer); muteGraceTimer = undefined; }
  };

  const watchTrack = (granted: MediaStream) => {
    const track = audioTrackOf(granted);
    if (!track || typeof track.addEventListener !== 'function') return;
    watchedTrack = track;
    try { track.addEventListener('ended', onTrackEnded); } catch { /* ignore */ }
    try { track.addEventListener('mute', onTrackMuted); } catch { /* ignore */ }
    try { track.addEventListener('unmute', onTrackUnmuted); } catch { /* ignore */ }
  };

  /**
   * The settle window closes: did a recording actually open?
   *
   * This is the check that turns `.385`'s 22-second `watchdog` into a named
   * rung failure at ~0.4 s. `recorder.start()` returning, and the phase
   * machine saying `recording`, are both requests — neither is evidence.
   * Only `recorder.state === 'recording'` with a live, unmuted track is.
   */
  const verifyRecording = () => {
    verifyTimer = undefined;
    if (finished || cancelled || stopRequested) return;
    const recState = recorder?.state ?? 'inactive';
    const trackMuted = Boolean((watchedTrack as { muted?: boolean } | null)?.muted);
    const trackState = streamAudioState(stream);
    if (recState === 'recording' && trackState.live && !trackMuted) {
      if (capturedConfirmed) return;
      capturedConfirmed = true;
      try { opts.onCaptured?.(); } catch { /* diagnostics must not break capture */ }
      return;
    }
    // Not recording. Do not wait for the turn: name it, give the device back,
    // and let the ladder try the next rung.
    abandon(captureDetail(`never-recording:${recState}`, trackState.label));
  };

  /**
   * Stop and transcribe — and ALWAYS SETTLE.
   *
   * `.385`'s phone printed `recorder-plain · watchdog` after 22 s because this
   * function returned without ever calling `finish()` whenever the recorder
   * was already `inactive` (the iOS ghost stream, or a recorder that never
   * opened). No `onstop` was coming, so the turn was unwakeable and only the
   * engine's watchdog could end it — with a detail that named nothing.
   */
  const stopAndTranscribe = () => {
    if (finished || cancelled) { cleanup(); return; }
    if (stopRequested) return; // `onstop` owns the outcome from here
    clearTurnTimers();
    const rec = recorder;
    if (!rec) {
      finish({ error: 'no-recorder', detail: 'stop-without-recorder' });
      return;
    }
    if (rec.state === 'inactive') {
      // No `onstop` will ever fire for an inactive recorder. Say exactly that.
      finish({ error: 'error', detail: 'inactive-no-data' });
      return;
    }
    stopRequested = true;
    // The phase machine only knows `recording → uploading`. A stop that lands
    // before the settle window closed is still a live recorder, so name that
    // truthfully first (the engine's `captured` no longer reads the phase).
    if (state.phase !== 'recording') dispatch({ type: 'live' });
    dispatch({ type: 'stop' });
    try { rec.stop(); } catch (thrown) {
      stopRequested = false;
      finish({ error: 'error', detail: captureDetail(errorName(thrown) || 'MediaRecorder.stop') });
    }
  };

  // ---- the gesture task: ask for the microphone NOW -------------------------
  dispatch({ type: 'request' });

  /**
   * Open a stream that can actually carry a recording.
   *
   * `requestCaptureStream` calls getUserMedia in THIS task (no await in front
   * of it), which is the WebKit gesture requirement. The PLAIN request is the
   * default: one rejected constraint (OverconstrainedError) must never be the
   * first thing the phone is asked for.
   *
   * THE LIVENESS GATE: iOS can resolve `getUserMedia` with a track that is
   * already `ended` for a beat after the previous capture released the device.
   * Attaching a `MediaRecorder` to that ghost stream is a dead end, and
   * descending to another rung would only repeat it. So a dead stream is
   * stopped, the device is given `STREAM_DEAD_RETRY_MS` to settle, and the
   * request is made ONCE more — inside this rung, before any descent.
   */
  const acquireStream = async (): Promise<MediaStream> => {
    let dead: StreamAudioState | null = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      // Checked BEFORE each request too, not only after: a cancel that lands
      // during the dead-stream beat must not reopen the microphone just to
      // throw the stream away.
      if (cancelled) throw Object.assign(new Error('cancelled'), { name: 'AbortError' });
      const granted = await requestCaptureStream(lease, opts.constraints ?? MIC_PLAIN_CONSTRAINTS);
      if (cancelled) {
        stopStreamTracks(granted);
        throw Object.assign(new Error('cancelled'), { name: 'AbortError' });
      }
      const state = streamAudioState(granted);
      if (state.live) return granted;
      stopStreamTracks(granted);
      dead = state;
      if (attempt === 0) await new Promise<void>((r) => { setTimeout(r, STREAM_DEAD_RETRY_MS); });
    }
    throw Object.assign(new Error('dead stream'), {
      name: 'DeadStream',
      streamState: dead?.label ?? 'none',
    });
  };

  void acquireStream().then(
    (granted) => {
      if (cancelled) {
        stopStreamTracks(granted);
        dispatch({ type: 'reset' });
        return;
      }
      stream = granted;
      // Watch the track from the moment it exists: a track that dies during
      // construction or the settle window is a capture failure, not a turn.
      watchTrack(granted);
      // An options object is passed ONLY when there is a real mimeType for it:
      // `new MediaRecorder(stream, {})` buys nothing, and the Safari shape that
      // needed it never actually existed (the `.383` failure was `getUserMedia`
      // refusing the session, before any recorder was constructed).
      const recorderOptions: MediaRecorderOptions | undefined = mime ? { mimeType: mime } : undefined;
      try {
        recorder = recorderOptions
          ? new RecorderCtor(granted, recorderOptions)
          : new RecorderCtor(granted);
      } catch (thrown) {
        // The chosen mime was refused even though isTypeSupported said yes.
        // Retry once with the browser default rather than failing the turn.
        const refusal = errorName(thrown) || 'NotSupportedError';
        try {
          recorder = new RecorderCtor(granted);
          mime = recorder.mimeType || mime;
        } catch {
          finish({
            error: 'no-recorder',
            detail: captureDetail(refusal, streamAudioState(granted).label),
          });
          return;
        }
      }
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) chunks.push(event.data);
      };
      recorder.onerror = (event: Event) => {
        const raw = errorName((event as { error?: unknown }).error) || 'MediaRecorderError';
        dispatch({ type: 'fail', reason: 'error' });
        finish({ error: 'error', detail: captureDetail(raw, streamAudioState(granted).label) });
      };
      recorder.onstop = () => {
        // From here the outcome belongs to `onstop`; the settle window must
        // never fire an `abandon` over a transcription that is in flight.
        stopRequested = true;
        clearTurnTimers();
        // A recorder that stopped on its own (the timeslice made this more
        // likely) is still an upload, so the orb is not left saying recording.
        if (state.phase === 'recording') dispatch({ type: 'stop' });
        if (cancelled) { cleanup(); return; }
        const type = mime || chunks[0]?.type || 'audio/mp4';
        const blob = new Blob(chunks, { type });
        if (blob.size === 0) {
          finish({ error: 'empty', detail: 'empty-blob' });
          return;
        }
        const run = opts.transcribe ?? ((b: Blob, l: string) => transcribeAudio(b, { lang: l }));
        void run(blob, opts.lang)
          .then((result) => {
            if (cancelled) { cleanup(); return; }
            if (result.ok) {
              dispatch({ type: 'transcribed' });
              finish({ text: result.text });
            } else {
              const reason = recorderReasonFromStt(result.error);
              dispatch({ type: 'fail', reason });
              finish({ error: reason, detail: `stt:${result.error}` });
            }
          })
          .catch(() => {
            dispatch({ type: 'fail', reason: 'network' });
            finish({ error: 'network', detail: 'stt:threw' });
          });
      };

      try {
        // A TIMESLICE, not a bare start: WebKit otherwise buffers the whole
        // turn and a track that dies mid-recording takes every byte with it.
        // A one-second slice flushes `dataavailable` as it goes, so `onstop`
        // still carries the audio that was captured.
        recorder.start(RECORDER_TIMESLICE_MS);
      } catch {
        // An old WebKit that refuses the timeslice still records bare; only a
        // second failure is a recorder we cannot use.
        try {
          recorder.start();
        } catch (thrown) {
          finish({
            error: 'no-recorder',
            detail: captureDetail(
              errorName(thrown) || 'MediaRecorder.start',
              streamAudioState(granted).label,
            ),
          });
          return;
        }
      }
      dispatch({ type: 'live' });

      // ---- endpointer: one breath does not end the turn --------------------
      const maxMs = opts.maxMs ?? RECORDER_MAX_MS;
      const silenceMs = opts.silenceMs ?? RECORDER_SILENCE_MS;
      maxTimer = setTimeout(stopAndTranscribe, maxMs);
      // The settle window: the phase above is what we ASKED for; this is the
      // proof. It runs no later than the turn's own ceiling.
      verifyTimer = setTimeout(verifyRecording, Math.min(RECORDER_SETTLE_MS, maxMs));
      try {
        // The SHARED context, not a fresh one: a new AudioContext created in a
        // promise continuation is `suspended` (not a gesture task), and a
        // suspended graph returns silence from the analyser — the endpointer
        // would then only ever fire on the max timer. The shared context was
        // resumed inside the gate gesture.
        const ctx = createDefaultAudioContext();
        if (!ctx) throw new Error('no audio context');
        if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
        source = ctx.createMediaStreamSource(granted);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);
        levels = new Float32Array(analyser.fftSize);
        pollTimer = setInterval(() => {
          if (!analyser || !levels) return;
          analyser.getFloatTimeDomainData(levels);
          const level = rmsLevel(levels);
          const now = Date.now();
          if (level >= RECORDER_SILENCE_RMS) {
            sawSpeech = true;
            silenceSince = null;
            return;
          }
          if (!sawSpeech) return;
          if (silenceSince === null) {
            silenceSince = now;
            return;
          }
          if (now - silenceSince >= silenceMs) stopAndTranscribe();
        }, 120);
      } catch {
        // No endpointer (rare). The max timer and the second tap still end it.
        analyser = null;
        levels = null;
      }
    },
    (err: unknown) => {
      if (cancelled) {
        // The owner put the microphone away while the request (or the
        // dead-stream retry) was in flight: that is a cancel, not a failure.
        cleanup();
        dispatch({ type: 'reset' });
        return;
      }
      const reason = recorderReasonFromMicIssue(classifyMicError(err));
      const dead = (err as { streamState?: string }).streamState;
      dispatch({ type: 'fail', reason });
      // A dead-stream rung reports the track it was handed — that is the whole
      // difference between "iOS refused the request" and "iOS handed us a
      // corpse". `session:` says which audio-session type was declared.
      finish({
        error: reason,
        detail: dead
          ? captureDetail('DeadStream', dead)
          : captureDetail(errorName(err) || 'getUserMedia'),
      });
    },
  );

  return {
    stop: stopAndTranscribe,
    /** Diagnostics only — read by the engine's watchdog before it gives up. */
    diagnostic: () => recorder?.state ?? 'no-recorder',
    cancel: () => {
      cancelled = true;
      if (recorder && recorder.state !== 'inactive') {
        try { recorder.stop(); } catch { /* ignore */ }
      }
      cleanup();
      dispatch({ type: 'reset' });
    },
  };
}

/* ------------------------------------------------------------------ *
 * The speech self-test budget
 * ------------------------------------------------------------------ */

/**
 * Long enough to produce a real mp4 blob, short enough to feel like a check.
 * The probe itself now lives in `lib/mic-engine.ts` (`probeMicInput`), where
 * it is one rung of the capture-strategy ladder rather than a second, private
 * recorder lifecycle.
 */
export const SPEECH_PROBE_MS = 1_500;
