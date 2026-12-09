'use client';
/**
 * The microphone engine — the whole input path as ONE explicit model.
 *
 * WHY THIS EXISTS (Bible rule 16, second rewrite of this seam)
 * -----------------------------------------------------------
 * The owner, 2026-12-08 (after `.382` shipped and the phone still failed):
 * "I suggest to write the mic program again if you cannot fix it within 24
 * hour". `.382` made ONE capture client own the phone, which was necessary but
 * not sufficient: the client it owned asked for the wrong thing.
 *
 * Every capture path asked `getUserMedia` for
 *
 *     { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
 *
 * and those three toggles are exactly what throws `OverconstrainedError` on
 * some iOS configurations — especially when the page's `AVAudioSession` is
 * already in `playAndRecord`, or on a Bluetooth route. `PreChatAudioGate`
 * then mapped anything that was not `blocked | busy | no-device` to the
 * catch-all `MicIssue = 'error'`, whose Cantonese copy is
 *
 *     「今次係一時失誤，唔係封鎖。再撳一次。」
 *
 * which is the sentence the owner was reading on his iPhone. The raw
 * `DOMException.name` was thrown away at the same time, so nobody could tell
 * which layer failed. Two defects, one shape: the input path had no model of
 * *what it asked for*, and no vocabulary for *what came back*.
 *
 * `.383` SHIPPED THAT MODEL — AND THE PHONE STILL FAILED, SAYING
 *
 *     recorder-basic-mime · InvalidStateError
 *
 * Three rungs, one identical failure, and the gate rendering the catch-all
 * `error` (not `unsupported`, which is what a `MediaRecorder` refusal maps to).
 * That combination can only mean `getUserMedia` itself rejected: the ladder
 * had descended past every recorder shape because no rung ever captured, and
 * `InvalidStateError` is the name `classifyMicError` does not know. The cause
 * is the page's own **audio session**: declaring `navigator.audioSession.type
 * = 'playback'` makes WebKit refuse capture with exactly that
 * `InvalidStateError` (w3c/audio-session#46). `lib/audio-session.ts` now owns
 * that type and hands the session to `play-and-record` for every capture, so
 * the ladder is tested against a device that is allowed to open at all. The
 * third rung also stopped passing `{}` — an options object with no mimeType was
 * never load-bearing.
 *
 * THE MODEL
 * ---------
 * A capture is one **strategy**, tried as an ordered ladder. Each rung is
 * self-contained and individually testable, and each answers with the raw
 * reason (`DOMException.name`, `MediaRecorder` error name, recognizer code,
 * `stt:<code>`) — never a generic string:
 *
 *   1. `recorder-plain`            MediaRecorder, `{ audio: true }`, no mime.
 *                                  FIRST, because the tuned toggles are the
 *                                  prime suspect and the browser default is the
 *                                  only request it cannot over-constrain.
 *   2. `recorder-tuned`            the tuned toggles + the platform mime.
 *   3. `recorder-basic-mime`       `{ audio: true }` and NO options object — a
 *                                  third honest attempt in a fresh task, after
 *                                  the audio-session handover and the
 *                                  stream-liveness gate have both run.
 *                                  (`.383` shipped `{}` here. It was never the
 *                                  fix: the phone failed inside
 *                                  `getUserMedia`, before any recorder existed,
 *                                  because the page had declared a `playback`
 *                                  audio session. See `lib/audio-session.ts`.)
 *   4. `recognizer-direct`         the browser recognizer with no preceding
 *                                  `getUserMedia` at all.
 *   5. `recognizer-direct-unsupported-guard`
 *                                  the same, with a 1.5 s "did it ever start?"
 *                                  watchdog so a dead recognizer fails fast
 *                                  instead of hanging.
 *
 * FAMILY, THEN LADDER
 * -------------------
 * `capabilityFromEnv()` already decides which FAMILY a device may use: Apple
 * records (`recorder`), PC Chrome recognises (`speech-recognition`). Rungs are
 * therefore filtered to the device's family, and the ladder may never cross
 * families mid-run. That is not a shortcut, it is the iOS rule: constructing a
 * recognizer right after releasing a capture track is the precise interleaving
 * that latched the audio session in `playAndRecord`. A recorder that cannot
 * open must be reported, not silently swapped for the recognizer in the same
 * gesture window.
 *
 * PC Chrome is the baseline and must not regress: its family ladder starts at
 * `recognizer-direct`, so the recognizer probe it already shipped is rung one,
 * byte for byte (`probeSpeechInputDetail`).
 *
 * ONE CAPTURE CLIENT
 * ------------------
 * `.382`'s invariant is preserved, not weakened. Every rung gets its capture
 * from `lib/voice-session.ts` (`beginCapture` / `requestCaptureStream` /
 * `constructRecognizer`), and the engine never opens the next rung until the
 * previous one has stopped every track, released its lease, and returned to a
 * fresh task. A rung that fails AFTER audio was captured terminates the run —
 * re-recording the user's utterance is never a "retry".
 *
 * THE WINNER IS REMEMBERED
 * ------------------------
 * The winning rung id is stored under `amoji.micStrategy.v1`; older keys are
 * purged on sight. A remembered winner is tried first (fast path) and a
 * failure always re-descends the whole ladder, so a stale pin can slow the
 * first attempt but can never lock the phone out of a working path.
 *
 * EVERYTHING IS VISIBLE
 * ---------------------
 * `formatMicDetail()` yields `recorder-plain · NotReadableError`. Both entry
 * points render it in tiny dim text with `data-mic-detail`, only on failure.
 * That is permanent instrumentation: the next owner report names the layer.
 */

import { detectAudioCapability, type AudioCapability } from './audio-capability';
import {
  listenContinuous,
  probeSpeechInputDetail,
  type ContinuousListenHandle,
  type ContinuousListenOptions,
} from './listen';
import {
  errorName,
  micIssueFromRecorderReason,
  startRecording,
  type RecorderPhase,
  type RecordingHandle,
  type RecordingResult,
} from './mic-recorder';
import { MIC_PROBE_MS } from './mic-state';
import { classifyMicError, type MicIssue } from './mic-recovery';
import type { SttResult } from './speech-to-text';
import {
  MIC_AUDIO_CONSTRAINTS,
  beginCapture,
  captureSnapshot,
  requestCaptureStream,
} from './voice-session';

/* ------------------------------------------------------------------ *
 * The ordered ladder
 * ------------------------------------------------------------------ */

export type MicFamily = 'recorder' | 'recognizer';

export type MicStrategyId =
  | 'recorder-plain'
  | 'recorder-tuned'
  | 'recorder-basic-mime'
  | 'recognizer-direct'
  | 'recognizer-direct-unsupported-guard';

export interface MicStrategy {
  id: MicStrategyId;
  family: MicFamily;
  /** recorder: EXACTLY what `getUserMedia` is asked for. */
  constraints?: MediaStreamConstraints;
  /**
   * recorder: which mime the `MediaRecorder` is constructed with.
   * `'none'` omits the options argument entirely, `'preferred'` passes the
   * platform mime from `capabilityFromEnv`.
   */
  mime?: 'none' | 'preferred';
  /** recognizer: the attach-probe budget (rung 5 is the fast watchdog). */
  watchdog?: { settleMs?: number; timeoutMs?: number };
}

/**
 * THE ladder, in the order this project asked for it. Family filtering happens
 * in `micLadderFor()`; the order here is the contract, and a test pins it.
 */
export const MIC_STRATEGIES: readonly MicStrategy[] = [
  { id: 'recorder-plain', family: 'recorder', constraints: { audio: true }, mime: 'none' },
  {
    id: 'recorder-tuned',
    family: 'recorder',
    constraints: { audio: MIC_AUDIO_CONSTRAINTS },
    mime: 'preferred',
  },
  {
    id: 'recorder-basic-mime',
    family: 'recorder',
    constraints: { audio: true },
    // NO options object. `{}` was never the fix: `.383`'s phone failed inside
    // `getUserMedia`, before a `MediaRecorder` existed, because the page had
    // declared a `playback` audio session (see `lib/audio-session.ts`). The id
    // is kept for continuity of `amoji.micStrategy.v1` and old reports; the
    // rung is now honestly "ask for the plainest possible capture again, in a
    // fresh task, after the session handover and the liveness gate".
    mime: 'none',
  },
  { id: 'recognizer-direct', family: 'recognizer' },
  {
    id: 'recognizer-direct-unsupported-guard',
    family: 'recognizer',
    // "started but no `start` event in 1.5 s is a failure, not a hang".
    watchdog: { settleMs: 400, timeoutMs: 1_500 },
  },
];

const STRATEGY_IDS = new Set<string>(MIC_STRATEGIES.map((s) => s.id));

export function isMicStrategyId(value: string | null | undefined): value is MicStrategyId {
  return typeof value === 'string' && STRATEGY_IDS.has(value);
}

/** The device's capture family, or null when it cannot capture at all. */
export function micFamilyFor(cap: AudioCapability): MicFamily | null {
  if (cap.capture === 'recorder') return 'recorder';
  if (cap.capture === 'speech-recognition') return 'recognizer';
  return null;
}

/**
 * The family's ladder, with a remembered winner promoted to the front.
 * A remembered id that is not in this family is ignored (never lock-out).
 */
export function micLadderFor(
  family: MicFamily,
  remembered: MicStrategyId | null = null,
): MicStrategy[] {
  const base = MIC_STRATEGIES.filter((s) => s.family === family);
  if (!remembered) return base;
  const winner = base.find((s) => s.id === remembered);
  if (!winner) return base;
  return [winner, ...base.filter((s) => s.id !== remembered)];
}

/* ------------------------------------------------------------------ *
 * Remembering the winner
 * ------------------------------------------------------------------ */

export const MIC_STRATEGY_KEY = 'amoji.micStrategy.v1';
/** Superseded keys — deleted on sight so no stale pin can weight the ladder. */
export const MIC_STRATEGY_STALE_KEYS = [
  'amoji.micStrategy',
  'amoji.micStrategy.v0',
  'amoji.micPath',
] as const;

export interface MicStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** The live `localStorage`, or null in node / private mode / a hostile WebView. */
export function micStorage(): MicStorage | null {
  try {
    if (typeof window === 'undefined') return null;
    const store = (window as { localStorage?: MicStorage }).localStorage;
    return store ?? null;
  } catch {
    return null;
  }
}

function safeRemove(storage: MicStorage, key: string): void {
  try { storage.removeItem(key); } catch { /* storage is best-effort */ }
}

export function readRememberedStrategy(
  storage: MicStorage | null = micStorage(),
): MicStrategyId | null {
  if (!storage) return null;
  // Purge every older key on sight, whether or not this read succeeds.
  for (const stale of MIC_STRATEGY_STALE_KEYS) safeRemove(storage, stale);
  let raw: string | null = null;
  try { raw = storage.getItem(MIC_STRATEGY_KEY); } catch { return null; }
  if (raw === null) return null;
  if (!isMicStrategyId(raw)) {
    safeRemove(storage, MIC_STRATEGY_KEY);
    return null;
  }
  return raw;
}

export function rememberStrategy(
  id: MicStrategyId,
  storage: MicStorage | null = micStorage(),
): void {
  if (!storage) return;
  try { storage.setItem(MIC_STRATEGY_KEY, id); } catch { /* best-effort */ }
}

export function forgetStrategy(storage: MicStorage | null = micStorage()): void {
  if (!storage) return;
  safeRemove(storage, MIC_STRATEGY_KEY);
}

/* ------------------------------------------------------------------ *
 * Results — every failure carries its own raw reason
 * ------------------------------------------------------------------ */

export interface MicAttempt {
  strategy: MicStrategyId;
  /**
   * True once the microphone really opened: the recorder was OBSERVED in
   * `recording` with a live, unmuted track (`onCaptured`), or the recognizer
   * attached. Never derived from a phase string — `.385`'s phone said
   * `captured: true` while nothing had ever been recorded, so the ladder never
   * descended. A failure with `captured: false` is a capture failure and may
   * descend; a failure with `captured: true` happened AFTER audio existed, and
   * re-recording would be a different request, not a retry.
   */
  captured: boolean;
  ok: boolean;
  text: string;
  error: MicIssue | null;
  /** RAW: `NotReadableError`, `OverconstrainedError`, `network`, `stt:empty`… */
  detail: string;
}

export interface MicOutcome {
  ok: boolean;
  captured: boolean;
  strategy: MicStrategyId | null;
  text: string;
  error: MicIssue | null;
  /** `recorder-plain · NotReadableError` on failure, `''` on success. */
  detail: string;
  attempts: MicAttempt[];
}

/** `recorder-plain · NotReadableError` — the string the owner will read. */
export function formatMicDetail(label: string | null, raw: string): string {
  const reason = (raw || '').trim() || 'unknown';
  return `${label ?? 'mic-engine'} · ${reason}`;
}

/** The raw name a rung could not supply, named honestly. */
const GUESSED_DETAIL: Partial<Record<MicIssue, string>> = {
  'no-speech-api': 'NoSpeechRecognition',
  'no-media-devices': 'NoGetUserMedia',
  insecure: 'InsecureContext',
  denied: 'NotAllowedError',
  'service-blocked': 'service-not-allowed',
  'service-unreachable': 'network',
  busy: 'Busy',
  'no-device': 'NotFoundError',
  constraint: 'OverconstrainedError',
  'no-recorder': 'MediaRecorder',
  'transcribe-unavailable': 'stt',
  'heard-nothing': 'empty',
  error: 'error',
};

function rawDetail(raw: string | undefined, issue: MicIssue | null): string {
  if (raw) return raw;
  return (issue && GUESSED_DETAIL[issue]) || 'unknown';
}

/* ------------------------------------------------------------------ *
 * The permission probe — one bare getUserMedia, released at once
 * ------------------------------------------------------------------ */

export interface MicPermissionProbe {
  captured: boolean;
  issue: MicIssue | null;
  /** raw `DOMException.name`, or `CaptureConflict` */
  detail: string;
}

/**
 * Ask for `{ audio: true }`, stop every track, release.
 *
 * DELIBERATELY NOT CAUGHT: when the single-capture guard refuses (dev/test)
 * this throws, so a second capture client is a failing test rather than a
 * quiet `busy`. Production never throws (`beginCapture` returns null there),
 * and the caller degrades to an honest busy.
 */
export function probeMicPermission(): Promise<MicPermissionProbe> {
  const lease = beginCapture('probe', 'mic-engine:permission');
  if (!lease) return Promise.resolve({ captured: false, issue: 'busy', detail: 'CaptureConflict' });
  return (async () => {
    try {
      // getUserMedia is invoked in THIS task (no await in front of it): WebKit
      // ties the permission prompt to the gesture.
      const stream = await requestCaptureStream(lease);
      try {
        stream.getTracks().forEach((track) => { try { track.stop(); } catch { /* ignore */ } });
      } catch { /* a stream with no getTracks is still a granted permission */ }
      return { captured: true, issue: null, detail: '' };
    } catch (err) {
      return {
        captured: false,
        issue: classifyMicError(err),
        detail: errorName(err) || 'getUserMedia',
      };
    } finally {
      lease.release();
    }
  })();
}

/* ------------------------------------------------------------------ *
 * Rung runners
 * ------------------------------------------------------------------ */

function mimeFor(strategy: MicStrategy, cap: AudioCapability): string {
  if (strategy.mime === 'preferred') return cap.recorderMime ?? '';
  return '';
}

/** A fresh task: the previous client has released and the browser has settled. */
function nextTask(): Promise<void> {
  return new Promise<void>((resolve) => { setTimeout(resolve, 0); });
}

export interface MicProbeOptions {
  lang: string;
  /** Defaults to the live capability's family. */
  family?: MicFamily;
  capability?: AudioCapability;
  /** How long one recorder rung records. Defaults to the speech-probe budget. */
  maxMs?: number;
  signal?: AbortSignal;
  transcribe?: (blob: Blob, lang: string) => Promise<SttResult>;
  storage?: MicStorage | null;
  onAttempt?: (attempt: MicAttempt) => void;
}

/**
 * Run one recorder rung: open, record a short clip, transcribe, release.
 *
 * `{ audio: true }` with no options cannot over-constrain, so an
 * `OverconstrainedError` here is the honoured exception, not the rule.
 */
function runRecorderProbe(
  strategy: MicStrategy,
  cap: AudioCapability,
  opts: MicProbeOptions,
): Promise<MicAttempt> {
  const maxMs = opts.maxMs ?? MIC_PROBE_MS;
  return new Promise<MicAttempt>((resolve) => {
    if (opts.signal?.aborted) {
      resolve({ strategy: strategy.id, captured: false, ok: false, text: '', error: 'error', detail: 'aborted' });
      return;
    }
    let settled = false;
    let handle: RecordingHandle | null = null;
    let captured = false;
    const done = (attempt: MicAttempt) => {
      if (settled) return;
      settled = true;
      try { opts.signal?.removeEventListener('abort', onAbort); } catch { /* ignore */ }
      resolve(attempt);
    };
    const onAbort = () => {
      try { handle?.cancel(); } catch { /* ignore */ }
      done({ strategy: strategy.id, captured, ok: false, text: '', error: 'error', detail: 'aborted' });
    };

    const onResult = (result: RecordingResult) => {
      if (settled) return;
      if (result.text) {
        done({ strategy: strategy.id, captured: true, ok: true, text: result.text, error: null, detail: '' });
        return;
      }
      if (result.error === 'empty') {
        // The relay answered and heard silence. Device, permission and relay
        // all worked — the room was quiet. That is a PASS for a probe.
        done({ strategy: strategy.id, captured: true, ok: true, text: '', error: null, detail: '' });
        return;
      }
      const issue = micIssueFromRecorderReason(result.error ?? 'error');
      done({
        strategy: strategy.id,
        captured,
        ok: false,
        text: '',
        error: issue,
        detail: rawDetail(result.detail, issue),
      });
    };

    try {
      handle = startRecording({
        lang: opts.lang,
        mime: mimeFor(strategy, cap),
        constraints: strategy.constraints,
        // A rung here IS a probe: the gate is asking "can this device produce
        // any audio at all?". 1.5 s is the whole point, so it is passed
        // explicitly with `intent: 'probe'` — never inherited by a turn.
        maxMs,
        intent: 'probe',
        transcribe: opts.transcribe,
        // `captured` means "audio truly exists", so it is set by the recorder
        // once it has PROVEN it is recording — never by the phase string.
        onCaptured: () => { captured = true; },
        onResult,
      });
    } catch (thrown) {
      // The single-capture guard fired (dev/test) or the browser refused the
      // call outright. Report it; never open a second stream to "find out".
      done({
        strategy: strategy.id,
        captured: false,
        ok: false,
        text: '',
        error: 'busy',
        detail: errorName(thrown) || 'CaptureConflict',
      });
      return;
    }
    if (!handle) {
      done({
        strategy: strategy.id,
        captured: false,
        ok: false,
        text: '',
        error: 'no-recorder',
        detail: 'MediaRecorder',
      });
      return;
    }
    try { opts.signal?.addEventListener('abort', onAbort); } catch { /* ignore */ }
    // NO WATCHDOG HERE ANY MORE (`.391` rewrite). The recorder runtime owns
    // every deadline, so it always settles and always names the reason. The old
    // belt-and-braces timer called `done(...)` immediately after `stop()`,
    // which made the anonymous `watchdog:<state>` beat the recorder's own,
    // better settle — the exact defect the owner kept reading.
  });
}

async function runRecorderLadder(
  ladder: MicStrategy[],
  cap: AudioCapability,
  opts: MicProbeOptions,
): Promise<MicOutcome> {
  const storage = opts.storage === undefined ? micStorage() : opts.storage;
  const attempts: MicAttempt[] = [];
  for (let i = 0; i < ladder.length; i += 1) {
    const strategy = ladder[i]!;
    if (opts.signal?.aborted) break;
    // rung one starts in the caller's task (the gesture); later rungs start in
    // a fresh task after the previous capture has been fully released.
    const attempt = await runRecorderProbe(strategy, cap, opts);
    attempts.push(attempt);
    opts.onAttempt?.(attempt);
    if (attempt.ok) {
      rememberStrategy(strategy.id, storage);
      return {
        ok: true,
        captured: true,
        strategy: strategy.id,
        text: attempt.text,
        error: null,
        detail: '',
        attempts,
      };
    }
    if (attempt.captured) {
      // Audio existed; the failure was the relay or the words. Another
      // recorder shape cannot fix that, and re-recording is not a retry.
      return {
        ok: false,
        captured: true,
        strategy: strategy.id,
        text: '',
        error: attempt.error,
        detail: formatMicDetail(strategy.id, attempt.detail),
        attempts,
      };
    }
    if (i + 1 < ladder.length) await nextTask();
  }
  const last = attempts[attempts.length - 1];
  return {
    ok: false,
    captured: attempts.some((a) => a.captured),
    strategy: last?.strategy ?? null,
    text: '',
    error: last?.error ?? 'error',
    detail: last ? formatMicDetail(last.strategy, last.detail) : formatMicDetail(null, 'no-strategy'),
    attempts,
  };
}

function recognizerIssue(state: string, code?: string): MicIssue {
  if (state === 'unsupported') return 'no-speech-api';
  if (state === 'blocked') return code === 'service-not-allowed' ? 'service-blocked' : 'denied';
  if (state === 'busy') return 'busy';
  if (state === 'unreachable') return 'service-unreachable';
  return 'error';
}

/**
 * The recognizer family: one permission probe, then the recognizer rungs.
 *
 * Chrome is the baseline — rung one is exactly the `probeSpeechInputDetail`
 * the gate already shipped, so its behaviour (and every test that encodes it)
 * is unchanged. Rung two re-runs the same probe with a 1.5 s attach watchdog,
 * because "started but never attached" must end, not hang.
 */
async function runRecognizerLadder(
  ladder: MicStrategy[],
  opts: MicProbeOptions,
): Promise<MicOutcome> {
  const storage = opts.storage === undefined ? micStorage() : opts.storage;
  const attempts: MicAttempt[] = [];
  const permission = await probeMicPermission();
  if (!permission.captured) {
    return {
      ok: false,
      captured: false,
      strategy: null,
      text: '',
      error: permission.issue,
      detail: formatMicDetail('permission-probe', permission.detail),
      attempts,
    };
  }
  for (let i = 0; i < ladder.length; i += 1) {
    const strategy = ladder[i]!;
    if (opts.signal?.aborted) break;
    const probe = await probeSpeechInputDetail(opts.lang, strategy.watchdog);
    const issue = probe.state === 'ok' ? null : recognizerIssue(probe.state, probe.code);
    const attempt: MicAttempt = {
      strategy: strategy.id,
      captured: true,
      ok: probe.state === 'ok',
      text: '',
      error: issue,
      detail: probe.code || probe.state,
    };
    attempts.push(attempt);
    opts.onAttempt?.(attempt);
    if (probe.state === 'ok') {
      rememberStrategy(strategy.id, storage);
      return { ok: true, captured: true, strategy: strategy.id, text: '', error: null, detail: '', attempts };
    }
    // A blocked permission or a busy/SERVICE failure will not improve by
    // asking a second time with a shorter watchdog; only 'error' (never
    // attached) is worth the guarded rung.
    if (probe.state !== 'error') {
      return {
        ok: false,
        captured: true,
        strategy: strategy.id,
        text: '',
        error: issue,
        detail: formatMicDetail(strategy.id, attempt.detail),
        attempts,
      };
    }
    if (i + 1 < ladder.length) await nextTask();
  }
  const last = attempts[attempts.length - 1];
  return {
    ok: false,
    captured: true,
    strategy: last?.strategy ?? null,
    text: '',
    error: last?.error ?? 'error',
    detail: last ? formatMicDetail(last.strategy, last.detail) : formatMicDetail(null, 'no-strategy'),
    attempts,
  };
}

/**
 * Run the ladder for this device and report the first rung that works.
 *
 * The FIRST rung opens the microphone in the caller's task, so this must be
 * called from a real gesture (no `await` in front of it). Later rungs start in
 * a fresh task, after the previous capture is gone.
 */
export function probeMicInput(opts: MicProbeOptions): Promise<MicOutcome> {
  const cap = opts.capability ?? detectAudioCapability();
  const family = opts.family ?? micFamilyFor(cap);
  if (!family) {
    const noCapture = cap.captureBlocked === 'no-capture';
    const error: MicIssue = noCapture ? 'no-media-devices' : 'no-speech-api';
    return Promise.resolve({
      ok: false,
      captured: false,
      strategy: null,
      text: '',
      error,
      detail: formatMicDetail('capability', rawDetail('', error)),
      attempts: [],
    });
  }
  const ladder = micLadderFor(family, readRememberedStrategy(
    opts.storage === undefined ? micStorage() : opts.storage,
  ));
  if (!ladder.length) {
    return Promise.resolve({
      ok: false,
      captured: false,
      strategy: null,
      text: '',
      error: 'no-recorder',
      detail: formatMicDetail('capability', 'MediaRecorder'),
      attempts: [],
    });
  }
  return family === 'recognizer'
    ? runRecognizerLadder(ladder, opts)
    : runRecorderLadder(ladder, cap, opts);
}

/* ------------------------------------------------------------------ *
 * The chat turn: one utterance, ladder-aware
 * ------------------------------------------------------------------ */

export interface MicTurnResult {
  text?: string;
  error?: MicIssue;
  /** `recorder-plain · NotReadableError` — absent on success. */
  detail?: string;
  /** The input route the turn really captured from, when the browser says. */
  route?: string;
  /** Why the recording stopped: `tap`, `silence`, `ceiling`, `recorder-ended`. */
  cause?: 'tap' | 'silence' | 'ceiling' | 'recorder-ended';
  strategy?: MicStrategyId;
}

export interface MicTurnOptions {
  lang: string;
  capability?: AudioCapability;
  /**
   * THE UTTERANCE'S CEILING, REQUIRED. A chat turn is a human speaking, not a
   * 1.5 s device self-test: this must be `MIC_TURN_MS` (25 s). It is required
   * so a caller that forgets it is a compile error, which is the exact bug the
   * owner's 2026-12-09 report located (「I have a very short period of time to
   * speak on mic」).
   */
  maxMs: number;
  silenceMs?: number;
  transcribe?: (blob: Blob, lang: string) => Promise<SttResult>;
  storage?: MicStorage | null;
  onState?: (phase: RecorderPhase) => void;
  onAttempt?: (attempt: MicAttempt) => void;
  onResult: (result: MicTurnResult) => void;
}

export interface MicTurnHandle {
  stop(): void;
  cancel(): void;
}

const NOOP_TURN: MicTurnHandle = { stop: () => undefined, cancel: () => undefined };

/**
 * One recording turn on a recorder-family device.
 *
 * The first rung starts synchronously, so `getUserMedia` belongs to the tap's
 * own task. A rung that fails BEFORE audio was captured descends to the next
 * one in a fresh task; a rung that fails after audio existed ends the turn —
 * never record the same utterance twice.
 */
export function startRecorderTurn(opts: MicTurnOptions): MicTurnHandle {
  const cap = opts.capability ?? detectAudioCapability();
  const storage = opts.storage === undefined ? micStorage() : opts.storage;
  const ladder = micLadderFor('recorder', readRememberedStrategy(storage));
  if (!ladder.length) {
    queueMicrotask(() => {
      try {
        opts.onResult({ error: 'no-recorder', detail: formatMicDetail('capability', 'MediaRecorder') });
      } catch { /* the UI must not break the engine */ }
    });
    return NOOP_TURN;
  }

  let index = 0;
  let current: RecordingHandle | null = null;
  let finished = false;
  let lastFailure: MicTurnResult = { error: 'error', detail: formatMicDetail(null, 'no-strategy') };

  const finish = (result: MicTurnResult) => {
    if (finished) return;
    finished = true;
    try { opts.onResult(result); } catch { /* the UI must not break the engine */ }
  };

  const attempt = () => {
    if (finished) return;
    const strategy = ladder[index];
    index += 1;
    if (!strategy) { finish(lastFailure); return; }
    let captured = false;
    let handle: RecordingHandle | null = null;

    const onResult = (result: RecordingResult) => {
      current = null;
      if (finished) return;
      if (result.text) {
        rememberStrategy(strategy.id, storage);
        finish({
          text: result.text,
          strategy: strategy.id,
          ...(result.route ? { route: result.route } : {}),
          ...(result.cause ? { cause: result.cause } : {}),
        });
        return;
      }
      const issue = micIssueFromRecorderReason(result.error ?? 'error');
      lastFailure = {
        error: issue,
        detail: formatMicDetail(strategy.id, rawDetail(result.detail, issue)),
        strategy: strategy.id,
        ...(result.route ? { route: result.route } : {}),
        ...(result.cause ? { cause: result.cause } : {}),
      };
      opts.onAttempt?.({
        strategy: strategy.id,
        captured,
        ok: false,
        text: '',
        error: issue,
        detail: rawDetail(result.detail, issue),
      });
      // Only a failure that never heard anything may descend; a silent
      // recording (heard-nothing) or a relay failure is the honest end.
      const mayDescend = !captured && index < ladder.length
        && result.error !== 'empty'
        && result.error !== 'service'
        && result.error !== 'network';
      if (mayDescend) { setTimeout(attempt, 0); return; }
      finish(lastFailure);
    };

    try {
      handle = startRecording({
        lang: opts.lang,
        mime: mimeFor(strategy, cap),
        constraints: strategy.constraints,
        // A TURN, not a probe: the ceiling is the caller's required `maxMs`
        // (`MIC_TURN_MS`, 25 s), and `micCeilingFor('turn', …)` refuses anything
        // short enough to cut a sentence off. The endpointer ends the turn in
        // practice; this ceiling only guarantees it cannot run forever.
        maxMs: opts.maxMs,
        intent: 'turn',
        silenceMs: opts.silenceMs,
        transcribe: opts.transcribe,
        // A rung that never PROVED it is recording has not captured anything,
        // so it may descend instead of ending the turn as `captured`.
        onCaptured: () => { captured = true; },
        onState: (state) => { opts.onState?.(state.phase); },
        onResult,
      });
    } catch (thrown) {
      // The single-capture guard fired, or the browser refused the call. A
      // live foreign capture will not free itself, so this ends the turn.
      finish({
        error: 'busy',
        detail: formatMicDetail(strategy.id, errorName(thrown) || 'CaptureConflict'),
        strategy: strategy.id,
      });
      return;
    }
    if (!handle) {
      lastFailure = {
        error: 'no-recorder',
        detail: formatMicDetail(strategy.id, 'MediaRecorder'),
        strategy: strategy.id,
      };
      if (index < ladder.length) { setTimeout(attempt, 0); return; }
      finish(lastFailure);
      return;
    }
    current = handle;
  };

  // rung one, in the tap's own task.
  attempt();

  return {
    stop: () => { current?.stop(); },
    cancel: () => {
      finished = true;
      current?.cancel();
      current = null;
    },
  };
}

/* ------------------------------------------------------------------ *
 * The chat session: the recognizer path, unchanged in behaviour
 * ------------------------------------------------------------------ */

export interface MicSessionOptions extends ContinuousListenOptions {
  /**
   * The raw recognizer end reason, formatted as `recognizer-direct · <code>`.
   * Called only when a session ends for a REAL reason (never on a clean stop).
   */
  onDetail?: (detail: string) => void;
}

/**
 * The recognizer session (PC Chrome's baseline). A thin, named wrapper so the
 * engine is the single place the app decides how it captures: `listen.ts`
 * still owns the recognizer behaviour byte for byte.
 */
export function startMicSession(lang: string, opts: MicSessionOptions): ContinuousListenHandle {
  return listenContinuous(lang, {
    ...opts,
    onEnd: (reason) => {
      if (reason) {
        try { opts.onDetail?.(formatMicDetail('recognizer-direct', reason)); } catch { /* ignore */ }
      }
      opts.onEnd?.(reason);
    },
  });
}

/**
 * True when the engine holds the device right now. Diagnostics only — the
 * lease itself is owned by `lib/voice-session.ts`.
 */
export function engineCaptureLive(): boolean {
  return captureSnapshot() !== null;
}
