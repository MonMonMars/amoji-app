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
 */

import { createDefaultAudioContext } from './audio-output';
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
}

export interface StartRecordingOptions {
  lang: string;
  /** a mime `MediaRecorder.isTypeSupported` accepted (lib/audio-capability) */
  mime: string;
  /**
   * How the recorder is constructed. `'default'` omits the options argument
   * unless a mime was named; `'empty'` always passes an options object even
   * with no mime — for Safari builds that need one but reject every mime
   * `isTypeSupported` accepted (the "isTypeSupported lies" case).
   */
  mimeMode?: 'default' | 'empty';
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
  /** injectable for tests */
  transcribe?: (blob: Blob, lang: string) => Promise<SttResult>;
  maxMs?: number;
  silenceMs?: number;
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

  const setState = (next: RecorderState) => {
    state = next;
    try { opts.onState?.(next); } catch { /* UI must not break the recorder */ }
  };
  const dispatch = (event: RecorderEvent) => {
    const next = transitionRecorder(state, event);
    if (next !== state) setState(next);
    return next;
  };

  const cleanup = () => {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = undefined; }
    if (maxTimer) { clearTimeout(maxTimer); maxTimer = undefined; }
    if (levels) levels = null;
    try { source?.disconnect(); } catch { /* already gone */ }
    source = null;
    analyser = null;
    try {
      stream?.getTracks().forEach((track) => {
        try { track.stop(); } catch { /* ignore */ }
      });
    } catch { /* ignore */ }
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

  const stopAndTranscribe = () => {
    if (finished || cancelled) { cleanup(); return; }
    if (!recorder || recorder.state === 'inactive') { cleanup(); return; }
    if (pollTimer) { clearInterval(pollTimer); pollTimer = undefined; }
    if (maxTimer) { clearTimeout(maxTimer); maxTimer = undefined; }
    dispatch({ type: 'stop' });
    try { recorder.stop(); } catch {
      finish({ error: 'error' });
    }
  };

  // ---- the gesture task: ask for the microphone NOW -------------------------
  dispatch({ type: 'request' });
  // `requestCaptureStream` calls getUserMedia in THIS task (no await in
  // front of it), which is the WebKit gesture requirement. The PLAIN request
  // is the default: one rejected constraint (OverconstrainedError) must never
  // be the first thing the phone is asked for.
  const request = requestCaptureStream(
    lease,
    opts.constraints ?? MIC_PLAIN_CONSTRAINTS,
  ) as Promise<MediaStream>;

  request.then(
    (granted) => {
      if (cancelled) {
        granted.getTracks().forEach((t) => { try { t.stop(); } catch { /* ignore */ } });
        dispatch({ type: 'reset' });
        return;
      }
      stream = granted;
      // `mimeMode: 'empty'` passes an options object with no mimeType even
      // when the browser did not offer one we recognise.
      const recorderOptions: MediaRecorderOptions | undefined =
        mime ? { mimeType: mime } : opts.mimeMode === 'empty' ? {} : undefined;
      try {
        recorder = new RecorderCtor(granted, recorderOptions);
      } catch (thrown) {
        // The chosen mime was refused even though isTypeSupported said yes.
        // Retry once with the browser default rather than failing the turn.
        const refusal = errorName(thrown) || 'NotSupportedError';
        try {
          recorder = new RecorderCtor(granted);
          mime = recorder.mimeType || mime;
        } catch {
          finish({ error: 'no-recorder', detail: refusal });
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
        finish({ error: 'error', detail: raw });
      };
      recorder.onstop = () => {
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
        recorder.start();
      } catch (thrown) {
        finish({ error: 'no-recorder', detail: errorName(thrown) || 'MediaRecorder.start' });
        return;
      }
      dispatch({ type: 'live' });

      // ---- endpointer: one breath does not end the turn --------------------
      const maxMs = opts.maxMs ?? RECORDER_MAX_MS;
      const silenceMs = opts.silenceMs ?? RECORDER_SILENCE_MS;
      maxTimer = setTimeout(stopAndTranscribe, maxMs);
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
      const reason = recorderReasonFromMicIssue(classifyMicError(err));
      dispatch({ type: 'fail', reason });
      finish({ error: reason, detail: errorName(err) || 'getUserMedia' });
    },
  );

  return {
    stop: stopAndTranscribe,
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
