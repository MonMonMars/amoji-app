'use client';
/**
 * The page's audio session — ONE owner of `navigator.audioSession.type`.
 *
 * THE BUG THIS EXISTS FOR (owner, 2026-12-08, live `r2026-12-08.383`)
 * ------------------------------------------------------------------
 * The pre-chat gate printed, verbatim:
 *
 *     recorder-basic-mime · InvalidStateError
 *
 * The ladder had descended through all three recorder rungs, so every rung had
 * failed at the SAME point, and `micUiFromOutcome` showed
 * 「個咪開唔到。再撳一次就得——可以再試。」 (the catch-all `error`), NOT
 * `unsupported` (which is what a `MediaRecorder` refusal maps to). Read with
 * `lib/mic-recorder.ts`, that fixes the layer: `captured` can only stay false
 * until `recorder.start()` returns, so the failure was `getUserMedia` itself —
 * rejected with a name `classifyMicError` does not know, i.e. `InvalidStateError`.
 *
 * WHY `getUserMedia` REFUSES: on iOS the page can declare the audio session's
 * category through `navigator.audioSession.type`. This app declares
 * `'playback'` in several places (it was added to stop TTS routing to the
 * earpiece under `playAndRecord`). WebKit then refuses to capture — the W3C
 * `audio-session` work item records the exact behaviour:
 *
 *   "descript sets its AudioSession type to `playback`, and as a result WebKit
 *    throws an `InvalidStateError` exception with message 'AudioSession
 *    category is not compatible with audio capture' when descript calls
 *    `getUserMedia`."
 *   — w3c/audio-session#46 (aestes, WebKit)
 *
 * and the spec pairs it with: "If audioSession.[[type]] is not play-and-record
 * or auto, end [the microphone] track."
 *
 * So no recorder shape can rescue that phone: `recorder-plain` with
 * `{ audio: true }` is already the most permissive request there is, and it was
 * refused before a `MediaRecorder` existed. The ladder was honest; the session
 * was wrong. That is why this module is the ONE place the type is written.
 *
 * THE MODEL
 * ---------
 *   - `holdCaptureAudioSession(owner)` declares `play-and-record` for as long as
 *     anything is capturing, and remembers exactly what it replaced.
 *   - `releaseCaptureAudioSession(hold)` puts that exact value back. A hold is
 *     ref-counted, so overlapping holders (a probe, the VAD, a recorder turn)
 *     cannot restore the session out from under one another.
 *   - `requestPlaybackAudioSession()` / `requestPlayAndRecordAudioSession()` are
 *     the ONLY writers besides a hold. A playback request that arrives DURING a
 *     capture (a reply TTS starting, the chat room mounting) is remembered and
 *     applied when the last hold is released — it may never break the recording
 *     the owner is making.
 *
 * NOT a WebAudio suspend. Suspending the shared `AudioContext` here would
 * silence the analyser that `mic-recorder.ts` uses as the silence endpointer
 * (a suspended graph returns zeros), which would leave every turn running to
 * the 20 s cap. WebKit's gate is the *session type*, not the context state, so
 * the type is what this module hands over.
 */

/** Every value the Audio Session API accepts. `auto` is the document default. */
export const AUDIO_SESSION_TYPES = [
  'auto',
  'playback',
  'transient',
  'transient-solo',
  'ambient',
  'play-and-record',
] as const;

export type AudioSessionType = (typeof AUDIO_SESSION_TYPES)[number];

/** What the browser reports. `unsupported` = no Audio Session API (PC Chrome). */
export type AudioSessionReading = AudioSessionType | 'unknown' | 'unsupported';

interface AudioSessionNav {
  audioSession?: { type?: string };
}

/** A released-safe handle. `null` means the platform has no session API. */
export interface AudioSessionHold {
  readonly id: number;
  readonly owner: string;
  readonly type: string;
  released: boolean;
}

let holdSeq = 0;
/** The live holds, by id. A stale hold cannot restore a newer capture. */
const activeHolds = new Set<number>();
/** The exact string found before the first hold, restored at the last release. */
let restoreType: string | null = null;
/** A playback request that arrived mid-capture; applied on release. */
let pendingPlayback = false;

function sessionTarget(): { type?: string } | null {
  try {
    if (typeof navigator === 'undefined') return null;
    const nav = navigator as AudioSessionNav;
    const session = nav.audioSession;
    return session && typeof session === 'object' ? session : null;
  } catch {
    return null;
  }
}

/** The live type, or `unsupported` when the API does not exist. */
export function readAudioSessionType(): AudioSessionReading {
  const target = sessionTarget();
  if (!target) return 'unsupported';
  let raw: unknown;
  try {
    raw = target.type;
  } catch {
    return 'unknown';
  }
  if (typeof raw !== 'string' || raw === '') return 'unknown';
  return (AUDIO_SESSION_TYPES as readonly string[]).includes(raw)
    ? (raw as AudioSessionType)
    : 'unknown';
}

function isKnownType(value: string | null): value is AudioSessionType {
  return typeof value === 'string' && (AUDIO_SESSION_TYPES as readonly string[]).includes(value);
}

/** Write the type. Returns false when the platform has no session API. */
function writeAudioSessionType(next: string): boolean {
  const target = sessionTarget();
  if (!target) return false;
  try {
    if (target.type === next) return true;
    target.type = next;
    return true;
  } catch {
    return false;
  }
}

/**
 * Hand the session to capture. Ref-counted and idempotent.
 *
 * Returns `null` on a platform without the Audio Session API (desktop Chrome),
 * so callers never need to branch on the platform — a null hold releases as a
 * no-op.
 */
export function holdCaptureAudioSession(owner: string): AudioSessionHold | null {
  const target = sessionTarget();
  if (!target) return null;
  const id = ++holdSeq;
  const hold: AudioSessionHold = { id, owner, type: 'play-and-record', released: false };
  if (activeHolds.size === 0) {
    restoreType = readAudioSessionType();
    pendingPlayback = false;
  }
  activeHolds.add(id);
  // The whole point: capture needs `play-and-record` or `auto`. Ask for the
  // stronger one — the owner's microphone is the thing that must work.
  writeAudioSessionType('play-and-record');
  return hold;
}

/** Give the session back — on every exit path, run exactly once per hold. */
export function releaseCaptureAudioSession(hold: AudioSessionHold | null): void {
  if (!hold || hold.released) return;
  hold.released = true;
  // A hold from an OLDER generation (a stale lease, a reset) is not part of
  // this capture: deleting it must not restore the session under someone
  // else's recording.
  if (!activeHolds.delete(hold.id)) return;
  if (activeHolds.size > 0) return;
  if (pendingPlayback) {
    pendingPlayback = false;
    restoreType = null;
    writeAudioSessionType('playback');
    return;
  }
  const previous = restoreType;
  restoreType = null;
  if (isKnownType(previous)) writeAudioSessionType(previous);
  // `unknown` / `unsupported` before the hold: leave the browser's default
  // rather than guess a value it may not accept.
}

/** True while anything (probe, VAD, recorder) is capturing. */
export function captureAudioSessionHeld(): boolean {
  return activeHolds.size > 0;
}

/** Route output to the default speaker. Deferred while a capture is live. */
export function requestPlaybackAudioSession(): void {
  if (activeHolds.size > 0) {
    pendingPlayback = true;
    return;
  }
  writeAudioSessionType('playback');
}

/** Non-Apple "voice owns the speaker" request. Never interrupts a capture. */
export function requestPlayAndRecordAudioSession(): void {
  if (activeHolds.size > 0) return;
  writeAudioSessionType('play-and-record');
}

/** `session:play-and-record` — the diagnostic segment for a failed rung. */
export function audioSessionDetail(): string {
  return `session:${readAudioSessionType()}`;
}

/** Vitest only — module-level hold state must not leak between cases. */
export function __resetAudioSessionForTests(): void {
  holdSeq = 0;
  activeHolds.clear();
  restoreType = null;
  pendingPlayback = false;
}
