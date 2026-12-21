'use client';
/**
 * The speaker's unlock state — ONE explicit machine, one warm element.
 *
 * WHY THIS EXISTS
 * ---------------
 * iOS Safari refuses programmatic audio for a document that has not yet played
 * a media element inside a real user gesture. The old implementation proved
 * that once, with a throwaway silent `<audio>` (`playSilentUnblock()` in
 * lib/voice.ts), and then threw the element away. That is enough for the next
 * line on a desktop and NOT enough on a phone after the tab has been
 * backgrounded, after a call, or after the OS reclaimed the audio session. The
 * owner's 2026-12-07 report is exactly that: "both voice and mic not working
 * in my iphone safari, but both working in my PC chrome". Nothing rendered a
 * state either — her line simply did not sound and the app looked alive.
 *
 * So this module owns:
 *
 *   1. the unlock STATE (`idle → priming → unlocked | blocked`), with the
 *      reason it is blocked, rendered by the chat room instead of hidden;
 *   2. a REUSABLE, pre-warmed `HTMLAudioElement` (`playsinline`, muted silent
 *      prime) that later lines can claim — a warm element is the only thing
 *      iOS keeps authorising without a new gesture;
 *   3. re-arming on `visibilitychange` / `pageshow`, because the tab coming
 *      back is not a gesture;
 *   4. a TRUTHFUL report when a real `play()` is refused, so the UI can offer
 *      one tap instead of pretending the voice worked;
 *   5. the reverse: a real spoken line that DID start retires that refusal
 *      (`noteAudioPlayed`, J-093), so a "tap needed" notice can never outlive
 *      the evidence that her voice is working.
 *
 * The prime itself is synchronous on purpose. It must run inside the tap's own
 * task: an `await` before `play()` hands control back to the event loop and
 * WebKit no longer counts the call as gesture-initiated.
 *
 * Chrome behaviour is deliberately untouched: `acquireTtsAudioElement()`
 * returns a brand-new `new Audio(src)` everywhere except Apple touch devices,
 * and the unlock state is only consulted for display.
 */

import { createDefaultAudioContext } from './audio-output';
import { isAppleTouchDevice } from './apple-touch';

export type UnlockPhase =
  /** no gesture has primed audio yet on this document */
  | 'idle'
  /** a gesture is priming right now */
  | 'priming'
  /** a media element played inside a gesture — speech is allowed */
  | 'unlocked'
  /** audio was refused or the session was lost; one tap re-arms */
  | 'blocked';

export type UnlockReason =
  /** `play()` rejected with NotAllowedError — the browser wants a gesture */
  | 'media-rejected'
  /** the AudioContext reported `suspended` after the resume attempt */
  | 'context-suspended'
  /** this browser has no AudioContext and no working media element */
  | 'unsupported';

export interface UnlockState {
  phase: UnlockPhase;
  /** why the last attempt did not open the speaker, or null */
  reason: UnlockReason | null;
  /**
   * True when a NEW gesture is required before the next line can sound (the
   * tab was hidden, the page was restored from bfcache, or `play()` was
   * refused). A caller must never treat `unlocked` alone as proof of sound.
   */
  needsGesture: boolean;
  /** Monotonic count of successful primes — handy for diagnostics/tests. */
  primes: number;
}

export type UnlockEvent =
  /** a real user gesture is about to attempt the unlock */
  | { type: 'prime' }
  /** a media element really started inside that gesture */
  | { type: 'primed' }
  /** a REAL spoken line started playing: the speaker is provably working */
  | { type: 'played' }
  /** the attempt failed; `reason` is the honest cause */
  | { type: 'blocked'; reason: UnlockReason }
  /** the document was hidden / bfcache-frozen: a new gesture will be needed */
  | { type: 'suspend' }
  /** forget everything (tests, or a deliberate reset) */
  | { type: 'reset' };

export const UNLOCK_IDLE: UnlockState = {
  phase: 'idle',
  reason: null,
  needsGesture: true,
  primes: 0,
};

/** The only way the unlock state changes. Unknown events are no-ops. */
export function transitionUnlock(state: UnlockState, event: UnlockEvent): UnlockState {
  switch (event.type) {
    case 'prime':
      // A second gesture while a prime is in flight must not fork the attempt.
      if (state.phase === 'priming') return state;
      return { ...state, phase: 'priming', reason: null };
    case 'primed':
      // Only the in-flight attempt can succeed; a late promise from a gesture
      // that has already been superseded must not claim the speaker.
      if (state.phase !== 'priming') return state;
      return { phase: 'unlocked', reason: null, needsGesture: false, primes: state.primes + 1 };
    case 'played':
      // J-093: a REAL line started sounding. That is direct proof the speaker
      // works, so it retires an earlier refusal even when no new gesture was
      // needed to play it (speechSynthesis, a warm element that survived, a
      // fresh element WebKit allowed anyway). Never increments `primes`: the
      // counter records silent primes, this records audible evidence.
      if (state.phase === 'unlocked' && !state.needsGesture) return state;
      return { ...state, phase: 'unlocked', reason: null, needsGesture: false };
    case 'blocked':
      return { ...state, phase: 'blocked', reason: event.reason, needsGesture: true };
    case 'suspend':
      // Keep the phase: the document may still be authorised, but the next
      // line must not assume it. `needsGesture` is the honest part.
      return { ...state, needsGesture: true };
    case 'reset':
      return UNLOCK_IDLE;
    default:
      return state;
  }
}

// ---- live singleton ---------------------------------------------------------

let state: UnlockState = UNLOCK_IDLE;
let primedElement: HTMLAudioElement | null = null;
let primedUrl: string | null = null;
let listenersInstalled = false;
/** TTS elements handed out on Apple touch — reset between lines, never reused
 *  concurrently (the serial speaker guarantees one line at a time). */
let pooledElement: HTMLAudioElement | null = null;
/** True while a real TTS line is playing on the pooled element. */
let pooledInUse = false;
const subscribers = new Set<(s: UnlockState) => void>();

function emit(): void {
  for (const cb of [...subscribers]) {
    try {
      cb(state);
    } catch {
      /* one bad subscriber must not stop the rest */
    }
  }
}

function setState(next: UnlockState): UnlockState {
  if (next !== state) state = next;
  emit();
  return state;
}

export function audioUnlockState(): UnlockState {
  return state;
}

export function subscribeAudioUnlock(cb: (s: UnlockState) => void): () => void {
  subscribers.add(cb);
  return () => {
    subscribers.delete(cb);
  };
}

/** Diagnostics: the context state the last prime actually observed. */
export function audioContextState(): AudioContextState | 'unsupported' | 'unknown' {
  try {
    const ctx = createDefaultAudioContext();
    return ctx ? ctx.state : 'unsupported';
  } catch {
    return 'unknown';
  }
}

/** A silent 0.12 s WAV — enough for iOS to count a real media playback. */
function silentWavUrl(): string {
  const sr = 22050;
  const frames = Math.floor(sr * 0.12);
  const buf = new ArrayBuffer(44 + frames * 2);
  const v = new DataView(buf);
  const wstr = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
  };
  wstr(0, 'RIFF');
  v.setUint32(4, 36 + frames * 2, true);
  wstr(8, 'WAVE');
  wstr(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true); // 16-bit
  wstr(36, 'data');
  v.setUint32(40, frames * 2, true);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

/** The element later lines reuse on Apple touch. Created once, lazily. */
function ensurePooledElement(): HTMLAudioElement | null {
  if (pooledElement) return pooledElement;
  if (typeof Audio === 'undefined') return null;
  try {
    pooledElement = new Audio();
    // iOS keeps a media element inside the page's audio session only if it is
    // an inline, preloaded element; `playsinline` is harmless on audio and is
    // what WebKit checks for silent-switch / PiP oddities.
    pooledElement.setAttribute('playsinline', '');
    pooledElement.setAttribute('webkit-playsinline', '');
    pooledElement.preload = 'auto';
    try {
      pooledElement.dataset.amojiAudio = '1';
    } catch {
      /* non-DOM Audio stubs */
    }
  } catch {
    pooledElement = null;
  }
  return pooledElement;
}

/**
 * Prime the speaker inside a real gesture. Synchronous by contract: create and
 * resume the context, then `play()` a silent element in THIS task. Never call
 * it after an `await` — that is the whole iOS rule.
 */
export function primeAudioUnlockInGesture(): UnlockState {
  setState(transitionUnlock(state, { type: 'prime' }));

  // 1. WebAudio: resume + a zero-length buffer. Cheap and idempotent.
  let ctxState: AudioContextState | 'unsupported' = 'unsupported';
  try {
    const ctx = createDefaultAudioContext();
    if (ctx) {
      ctxState = ctx.state;
      if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
      void ctx.resume?.().catch?.(() => undefined);
    }
  } catch {
    /* the media element below is the part iOS actually gates speech on */
  }

  // 2. Media element: this is what un-gates <audio> playback on iOS.
  //    A line is sounding right now on the pooled element — that line IS the
  //    proof of authorisation, and swapping its src would cut her mid-word.
  if (pooledInUse) {
    setState(transitionUnlock(state, { type: 'primed' }));
    return state;
  }
  const el = primedElement ?? ensurePooledElement();
  if (!el) {
    setState(transitionUnlock(state, { type: 'blocked', reason: 'unsupported' }));
    return state;
  }
  primedElement = el;
  try {
    if (primedUrl) URL.revokeObjectURL(primedUrl);
    primedUrl = silentWavUrl();
    el.pause?.();
    el.onended = null;
    el.onerror = null;
    el.onplay = null;
    // Muted-on-the-wire: the prime must be SILENT. volume 0 is safe here
    // because real lines set their own volume before playing.
    el.volume = 0;
    el.src = primedUrl;
    try { el.load?.(); } catch { /* not required for play() */ }
    const p = el.play?.();
    if (p && typeof p.then === 'function') {
      p.then(
        () => {
          // The element is now warm; leave its src as the silent blob so a
          // later claim can swap it without losing authorisation.
          setState(transitionUnlock(state, { type: 'primed' }));
        },
        () => {
          setState(transitionUnlock(state, {
            type: 'blocked',
            reason: ctxState === 'suspended' ? 'context-suspended' : 'media-rejected',
          }));
        },
      );
    } else {
      // An Audio stub with no promise (unit tests) still counts as primed.
      setState(transitionUnlock(state, { type: 'primed' }));
    }
  } catch {
    setState(transitionUnlock(state, { type: 'blocked', reason: 'media-rejected' }));
  }
  return state;
}

/**
 * A `play()` on a real TTS element was refused. Record it so the room can say
 * so and offer one gesture, instead of leaving a silent line that looks fine.
 * Only a permission-style refusal counts — a network/format error is a
 * different problem and must not be reported as "blocked".
 */
export function notePlayRejected(err: unknown): void {
  const name = (err as { name?: string } | null | undefined)?.name ?? '';
  if (name !== 'NotAllowedError' && name !== 'SecurityError') return;
  setState(transitionUnlock(state, { type: 'blocked', reason: 'media-rejected' }));
}

/**
 * Observed success (J-093): a real spoken line started playing, so the speaker
 * is working and any earlier "one tap needed" refusal is disproven.
 *
 * Called from the ONE audio-start choke point, `lib/voice.ts`
 * `markVoiceStarted()` — every tier's real `onPlaying` / `onstart` lands there.
 * Never on mount, never from a resolved promise.
 */
export function noteAudioPlayed(): void {
  setState(transitionUnlock(state, { type: 'played' }));
}

/** The tab went away: the next line needs a fresh gesture. */
export function noteAudioSuspended(): void {
  setState(transitionUnlock(state, { type: 'suspend' }));
}

/** A page came back (pageshow / visibility visible). Not a gesture. */
export function rearmAudioUnlock(): UnlockState {
  setState(transitionUnlock(state, { type: 'suspend' }));
  return state;
}

/**
 * Is a gesture still needed before the next line can sound?
 * True on a cold document, after a background, and after a refusal.
 */
export function audioUnlockNeedsGesture(): boolean {
  return state.needsGesture || state.phase === 'idle' || state.phase === 'blocked';
}

/**
 * The element a spoken line should play through.
 *
 * - Apple touch: the pre-warmed pooled element, so the line rides the already
 *   authorised media session instead of a cold `new Audio()`.
 * - Everywhere else: a plain `new Audio(src)` — byte-for-byte the old
 *   behaviour on PC Chrome.
 */
export function acquireTtsAudioElement(src: string): HTMLAudioElement {
  if (!isAppleTouchDevice()) return new Audio(src);
  const el = ensurePooledElement();
  if (!el) return new Audio(src);
  try {
    el.pause();
    el.onended = null;
    el.onerror = null;
    el.onplay = null;
    el.src = src;
    // Kick decode immediately so pin-before-play's canplay wait can resolve
    // instead of racing a cold play() that crops the head under main-thread jam.
    try { el.load?.(); } catch { /* optional */ }
    try { el.currentTime = 0; } catch { /* not seekable until metadata */ }
    el.playbackRate = 1;
    pooledInUse = true;
    // The caller replaces these handlers; this one only keeps the "in use"
    // flag honest if the line ends without the caller's cleanup running.
    const release = () => { pooledInUse = false; };
    el.addEventListener('ended', release, { once: true });
    el.addEventListener('error', release, { once: true });
  } catch {
    return new Audio(src);
  }
  return el;
}

/** Diagnostics/tests: is a real line on the pooled element right now? */
export function ttsElementInUse(): boolean {
  return pooledInUse;
}

/**
 * J-191: a short non-TTS clip (the baked waiting-phase MP3) also rides the
 * unlocked pooled element on iPhone. When the clip finishes or is cut, that
 * element is free again — without this, `pooledInUse` stayed true after a
 * cut and the next gesture prime skipped re-arming the speaker.
 */
export function releaseTtsAudioElement(el: HTMLAudioElement | null): void {
  if (!el || el !== pooledElement) return;
  pooledInUse = false;
}

/** Vitest only — the singleton must not leak between cases. */
export function resetAudioUnlockForTests(): void {
  state = UNLOCK_IDLE;
  primedElement = null;
  pooledElement = null;
  pooledInUse = false;
  if (primedUrl) {
    try { URL.revokeObjectURL(primedUrl); } catch { /* ignore */ }
    primedUrl = null;
  }
  subscribers.clear();
}

/**
 * Install the re-arm listeners once.
 *
 * The gesture listener is deliberately gated on `needsGesture`: it must not
 * steal activation from a card tap on a healthy document (the #519 regression
 * came from two `play()` calls racing inside one tap).
 */
function installUnlockListeners(): void {
  if (listenersInstalled) return;
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  // Apple touch only. On PC Chrome the old gesture-prime is untouched by this
  // module: no listener, no silent element, no AudioContext on page load.
  if (!isAppleTouchDevice()) return;
  listenersInstalled = true;

  const onHidden = () => {
    if (document.hidden) noteAudioSuspended();
    else rearmAudioUnlock();
  };
  document.addEventListener('visibilitychange', onHidden);
  window.addEventListener('pageshow', () => rearmAudioUnlock());
  window.addEventListener('pagehide', () => noteAudioSuspended());

  const gesture = () => {
    if (!state.needsGesture || state.phase === 'priming') return;
    primeAudioUnlockInGesture();
  };
  window.addEventListener('pointerdown', gesture, { passive: true });
  window.addEventListener('touchend', gesture, { passive: true });
  window.addEventListener('keydown', gesture, { passive: true });
}

installUnlockListeners();
