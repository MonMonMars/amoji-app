'use client';
/**
 * The voice session — ONE owner of microphone capture.
 *
 * WHY THIS EXISTS
 * ---------------
 * The owner, 2026-12-08: "380 still mic not working". Before that, and more
 * than once: "Mic still not working on iPhone, only work on PC", "actually
 * iphone safari works normally before, I don't know why now cannot". Those are
 * not one bug, they are one *shape*: several modules each opened their own
 * capture client, so the phone only worked while the order happened to be
 * lucky.
 *
 * Verified against `origin/main` @ e86296a5 (r2026-12-07.380):
 *
 *   1. `PreChatAudioGate`'s "turn on microphone" button asked for the mic
 *      (`getUserMedia` + immediate `track.stop()`) and, in the SAME tap,
 *      constructed `webkitSpeechRecognition` and called `start()`.
 *   2. The chat room started `listenContinuous()` (the recognizer) and then
 *      `startVad()` — a second `getUserMedia` through Silero — at once.
 *   3. The "play sample" tap called `preOpenExtras()` → `allowMic()`, so
 *      merely listening to the sample grabbed the microphone.
 *
 * iOS Safari shares ONE `AVAudioSession` per page. Releasing a capture track
 * and starting the recognizer in the same tick yields `not-allowed` /
 * `audio-capture`, and leaves the session latched in `playAndRecord` — which
 * also mutes `<audio>` and routes TTS to the earpiece. That is the owner's
 * "voice AND mic both dead on iPhone, both fine on PC Chrome". Chrome
 * multiplexes capture clients, so it never reproduced there.
 *
 * THE INVARIANT
 * -------------
 * At any instant this module holds AT MOST ONE capture lease. Every
 * `getUserMedia` call and every `SpeechRecognition` construction in the app
 * goes through a lease obtained here:
 *
 *   - `beginCapture(kind, owner)` is the only way to open a capture. A second
 *     attempt while one is live THROWS in dev/test and is REFUSED (returns
 *     null) in production, with a loud console.error. Callers must treat null
 *     as `busy` and say so — never as "no microphone".
 *   - `requestCaptureStream(lease)` is the only call site of
 *     `mediaDevices.getUserMedia` in the app.
 *   - `constructRecognizer(lease)` is the only place a `SpeechRecognition` is
 *     constructed, and it refuses when the live lease is not a recognition
 *     lease — i.e. it is structurally impossible to start the recognizer while
 *     a mic stream (probe / recorder) is live.
 *
 * This is the Bible rule 16 rewrite: `mic-machine.ts` already owns the *state*
 * (off → requesting → armed → listening | failed); this module owns the
 * *hardware*. Neither can express "two capture clients at once" any more.
 *
 * NOT a state machine by accident: the lease is deliberately tiny and
 * synchronous. It carries no retry policy — the callers keep the behaviour
 * that already works on PC Chrome.
 */

import {
  capabilityFromEnv,
  detectAudioCapability,
  readAudioEnv,
  type AudioCapability,
} from './audio-capability';
import {
  holdCaptureAudioSession,
  releaseCaptureAudioSession,
  type AudioSessionHold,
} from './audio-session';

export type CaptureKind =
  /** a short permission / device probe: open, look, stop */
  | 'probe'
  /** the browser's SpeechRecognition owns the capture */
  | 'recognition'
  /** MediaRecorder owns the capture (the Apple path) */
  | 'recorder'
  /** Silero VAD owns the capture */
  | 'vad';

export interface CaptureSnapshot {
  kind: CaptureKind;
  /** Who opened it — so a refusal names both sides in the log. */
  owner: string;
  /** Monotonic id; a stale lease can never release a newer capture. */
  id: number;
}

export interface CaptureLease {
  readonly id: number;
  readonly kind: CaptureKind;
  readonly owner: string;
  released: boolean;
  /** Give the device back. Idempotent; a late call is a no-op. */
  release(): void;
}

/** The guard's error prefix — tests and logs grep for this exact string. */
export const CAPTURE_CONFLICT = 'voice-session: capture already live';

let activeCapture: { id: number; kind: CaptureKind; owner: string } | null = null;
let captureSeq = 0;

/**
 * The audio session hold taken for each capture lease (iOS only; a null entry
 * on a platform without the Audio Session API). Keyed by lease id so a stale
 * lease can never release a newer capture's hold.
 */
const sessionHolds = new Map<number, AudioSessionHold | null>();

function holdSessionForLease(lease: CaptureLease): void {
  if (sessionHolds.has(lease.id)) return;
  sessionHolds.set(lease.id, holdCaptureAudioSession(`voice-session:${lease.kind}`));
}

function releaseSessionForLease(id: number): void {
  if (!sessionHolds.has(id)) return;
  const hold = sessionHolds.get(id) ?? null;
  sessionHolds.delete(id);
  releaseCaptureAudioSession(hold);
}

/**
 * Dev / test: a second capture must fail the build or the test, not be
 * swallowed. Production: never break a live session the owner is using — log
 * loudly and refuse the newcomer, which degrades to an honest "busy".
 */
function strictCaptureGuard(): boolean {
  try {
    return !(typeof process !== 'undefined' && process.env?.NODE_ENV === 'production');
  } catch {
    return true;
  }
}

/** The live capture, or null. Presentation/diagnostics only. */
export function captureSnapshot(): CaptureSnapshot | null {
  return activeCapture ? { ...activeCapture } : null;
}

export function isCaptureLive(kind?: CaptureKind): boolean {
  if (!activeCapture) return false;
  return kind ? activeCapture.kind === kind : true;
}

/**
 * Take the one capture slot. Returns null (production) when another capture is
 * live; throws in dev/test so the regression cannot ship.
 */
export function beginCapture(kind: CaptureKind, owner: string): CaptureLease | null {
  const live = activeCapture;
  if (live) {
    const detail = `${kind}(${owner}) requested while ${live.kind}(${live.owner}) is live`;
    if (strictCaptureGuard()) {
      throw new Error(`${CAPTURE_CONFLICT} — ${detail}`);
    }
    try { console.error(`[voice-session] refused ${detail}`); } catch { /* no console */ }
    return null;
  }
  const id = ++captureSeq;
  activeCapture = { id, kind, owner };
  const lease: CaptureLease = {
    id,
    kind,
    owner,
    released: false,
    release() {
      if (lease.released) return;
      lease.released = true;
      if (activeCapture?.id === id) activeCapture = null;
      // Give the AUDIO SESSION back last, exactly like the device itself: the
      // callers stop their tracks before releasing, so the type can only be
      // restored once nothing is capturing any more.
      releaseSessionForLease(id);
    },
  };
  return lease;
}

/**
 * Non-throwing variant for a long-lived runtime session that must degrade
 * honestly instead of tearing the UI down. The refusal is still logged
 * loudly; use `beginCapture` everywhere else so a structural mistake fails
 * the test suite.
 */
export function tryBeginCapture(kind: CaptureKind, owner: string): CaptureLease | null {
  try {
    return beginCapture(kind, owner);
  } catch (err) {
    try { console.error((err as Error)?.message ?? String(err)); } catch { /* no console */ }
    return null;
  }
}

/** Throws when a lease is not the live one, or belongs to another kind. */function assertLiveLease(lease: CaptureLease | null, kind: CaptureKind): CaptureLease {
  if (!lease) throw new Error(`${CAPTURE_CONFLICT} — no lease was granted`);
  if (lease.released || activeCapture?.id !== lease.id) {
    throw new Error(`${CAPTURE_CONFLICT} — lease ${lease.id} is no longer live`);
  }
  if (lease.kind !== kind) {
    throw new Error(
      `${CAPTURE_CONFLICT} — ${kind} requires a ${kind} lease, got ${lease.kind}(${lease.owner})`,
    );
  }
  return lease;
}

/**
 * The plainest possible audio request: the device default, nothing tuned.
 *
 * WHY THIS IS THE DEFAULT (owner 2026-12-08, `.382` shipped and the phone still
 * said "that was a temporary failure, not a block"):
 *
 * `echoCancellation` / `noiseSuppression` / `autoGainControl` are exactly the
 * three toggles that throw `OverconstrainedError` on some iOS configurations —
 * especially when the page's `AVAudioSession` is already in `playAndRecord`, or
 * on a Bluetooth route. The old default asked for all three on every capture,
 * so a rejected *constraint* was reported as the gate's catch-all `error` and
 * the raw `DOMException.name` was thrown away. Asking for nothing is the only
 * request a browser cannot over-constrain.
 */
export const MIC_PLAIN_CONSTRAINTS: MediaStreamConstraints = { audio: true };

/**
 * The tuned options. NEVER the first thing asked for: only the engine's
 * `recorder-tuned` rung uses them, after a plain attempt has failed.
 */
export const MIC_AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

/**
 * THE only `getUserMedia` call in the app.
 *
 * Returns synchronously-started work: `md.getUserMedia()` is invoked in this
 * task, never after an `await`, because WebKit ties the permission prompt and
 * the session activation to the user gesture. Callers must not `await`
 * anything before calling this.
 *
 * The default is the PLAIN request (`{ audio: true }`). A caller that wants
 * the tuned toggles must name them and must be prepared for
 * `OverconstrainedError` — see `MIC_PLAIN_CONSTRAINTS`.
 */
export function requestCaptureStream(
  lease: CaptureLease,
  constraints: MediaStreamConstraints = MIC_PLAIN_CONSTRAINTS,
): Promise<MediaStream> {
  assertLiveLease(lease, lease.kind);
  // THE iOS audio-session handover, in the gesture task, before `getUserMedia`:
  // a page that has declared `playback` gets `InvalidStateError` from
  // `getUserMedia` itself (w3c/audio-session#46), and no recorder shape can
  // recover from that. See `lib/audio-session.ts`.
  holdSessionForLease(lease);
  const md = (typeof navigator !== 'undefined' ? navigator : null) as
    | { mediaDevices?: { getUserMedia?: (c?: MediaStreamConstraints) => Promise<MediaStream> } }
    | null;
  const devices = md?.mediaDevices;
  const gum = devices?.getUserMedia;
  if (typeof gum !== 'function' || !devices) {
    const err = new Error('mediaDevices.getUserMedia is unavailable');
    err.name = 'NotSupportedError';
    return Promise.reject(err);
  }
  return gum.call(devices, constraints);
}

/**
 * A capture for the ALWAYS-ON room (owner, 2026-12-09).
 *
 * This is the one place the tuned constraints are asked for FIRST, because a
 * held microphone without echo cancellation hears her own playback and the
 * room transcribes itself. It is still guarded: a device that rejects the
 * toggles (`OverconstrainedError`, the `.382` failure) is retried once with the
 * plain request, so a tuned refusal can never be a dead microphone.
 *
 * It takes the capture LEASE rather than opening beside the one-capture
 * invariant: a held stream lives for the whole room, and `beginCapture` is the
 * only way the app may own the device. The lease is released by the room when
 * it turns always-on off.
 */
export function requestAlwaysOnStream(lease: CaptureLease): Promise<MediaStream> {
  const tuned = { audio: MIC_AUDIO_CONSTRAINTS } satisfies MediaStreamConstraints;
  try {
    return requestCaptureStream(lease, tuned).catch((err: { name?: string }) => {
      if (err?.name === 'OverconstrainedError') return requestCaptureStream(lease, MIC_PLAIN_CONSTRAINTS);
      throw err;
    });
  } catch (err) {
    return Promise.reject(err);
  }
}

/* ------------------------------------------------------------------ *
 * SpeechRecognition — constructed here and nowhere else
 * ------------------------------------------------------------------ */

interface SpeechAlternative { transcript: string }
export interface SpeechResult extends ArrayLike<SpeechAlternative> { isFinal?: boolean }

/** Just enough of the Web Speech recognizer for this app. */
export interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<SpeechResult>; resultIndex?: number }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  onstart?: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export type RecognitionCtor = new () => RecognitionLike;

/** The browser's recognizer constructor, when it has one. */
export function speechRecognitionCtor(): RecognitionCtor | undefined {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export function speechRecognitionAvailable(): boolean {
  return speechRecognitionCtor() !== undefined;
}

/**
 * THE only place a recognizer is constructed. Refuses unless the live lease is
 * a `recognition` lease, so "recognizer started while a mic stream is live"
 * (the chat-room double capture) cannot be written by accident.
 */
export function constructRecognizer(lease: CaptureLease): RecognitionLike | null {
  assertLiveLease(lease, 'recognition');
  const C = speechRecognitionCtor();
  if (!C) return null;
  return new C();
}

/* ------------------------------------------------------------------ *
 * Platform policy — which capture path this device may use
 * ------------------------------------------------------------------ */

export type SpeechProbeRoute = 'recorder' | 'recognition' | 'none';

/**
 * How a speech self-test should prove itself on this device.
 *
 * Apple: MediaRecorder → `/stt`. Apple's recognizer needs the system Dictation
 * service and silently ends after one utterance, and starting it right after a
 * released capture track is the exact `not-allowed` interleaving that killed
 * the owner's mic. Recorder → `/stt` opens ONE client and posts it.
 *
 * PC Chrome: SpeechRecognition, byte-for-byte the path that already works.
 */
export function speechProbeRoute(cap: AudioCapability = detectAudioCapability()): SpeechProbeRoute {
  if (cap.capture === 'recorder') return 'recorder';
  if (cap.capture === 'speech-recognition') return 'recognition';
  return 'none';
}

/**
 * True when the device keeps ONE audio session for the whole page (iOS). On
 * such a device nothing may hold a capture while the recognizer starts.
 */
export function usesExclusiveAudioSession(cap?: AudioCapability): boolean {
  return (cap ?? detectAudioCapability()).platform === 'ios';
}

/**
 * The live platform, for callers that already have an `AudioEnv` (tests).
 * Kept here so "which platform am I on?" has one answer.
 */
export function platformOf(userAgent: string, maxTouchPoints = 0): AudioCapability {
  return capabilityFromEnv({ ...readAudioEnv(), userAgent, maxTouchPoints });
}

/**
 * Escape hatch for tests: a lease left behind by an aborted test must not
 * poison the next one. Never called from app code.
 */
export function __resetVoiceSessionForTests(): void {
  activeCapture = null;
}
