// Pin Web Audio and media elements to the system default output.
// On Windows, Chrome can latch an AudioContext or <audio> element onto a
// secondary device (communications / headset / monitor) instead of the
// default speakers. Empty sink id is the user-agent default; 'default' is
// the enumerateDevices id for that same output. Never pass a specific device.
//
// speechSynthesis has no setSinkId — when navigator.audioSession.type is
// 'play-and-record' (chat mic ducking), Windows often routes synth TTS to
// the communications endpoint while a pinned <audio> (gTTS) stays on default.
// Call primeDefaultSpeakerBeforeSynth() before synth tiers and route companion
// playback through companionPlaybackSession() in voice-chat-focus.
//
// Also call ensureCompanionPlaybackRoute() before every HTMLAudio TTS start so
// non-Yue / male pins do not stay on the mic communications sink after gate.

import { isAppleTouchDevice } from './apple-touch';
import { requestPlaybackAudioSession } from './audio-session';

type SinkTarget = { setSinkId?: (sinkId: string) => Promise<void>; sinkId?: string };

/** Hard cap so resume/unlock never stacks above a comfortable level. */
export const MASTER_OUTPUT_CAP = 0.85;

/** Last sink id that successfully pinned ( '' | 'default' ). Undefined = not tried yet. */
let cachedDefaultSink: string | undefined;

/** Set while chat mic holds play-and-record — gesture TTS must pin-before-play too. */
let micCommsRoutingLatch = false;

let sharedCtx: AudioContext | null = null;
let sharedMasterGain: GainNode | null = null;

export function resetSharedAudioContextForTests(): void {
  sharedCtx = null;
  sharedMasterGain = null;
}

/** Vitest only — module-level sink cache is global across cases in one file. */
export function resetDefaultSinkCacheForTests(): void {
  cachedDefaultSink = undefined;
  micCommsRoutingLatch = false;
}

/** Mic opened play-and-record — HTMLAudio must pin default sink before play(). */
export function markMicCommsRoutingLatch(on: boolean): void {
  micCommsRoutingLatch = on;
}

export function micCommsRoutingLatchActive(): boolean {
  return micCommsRoutingLatch;
}

/**
 * Resolves gesture-safe vs pin-before-play for HTMLAudio TTS.
 * Chat beginTts sets pinSinkBeforePlay; card greet/preview omit it (gesture-safe).
 * Also pin-before-play when mic comms latch is active — unless `gestureTap` forces
 * play-first on a select-board user tap (await pin before play loses the gesture).
 *
 * J-157 (owner iPhone): chat replies used to force play-first on Apple even
 * with `pinSinkBeforePlay`. That started the pooled `<audio>` before WebKit
 * had buffered samples; under sakura/VRM main-thread jam the first words of
 * almost every sentence were cropped or silent. Card taps stay play-first
 * (`gestureTap`); queued chat TTS may await resume + buffer-ready.
 */
export function htmlAudioStartMode(
  explicitPin?: boolean,
  gestureTap?: boolean,
): 'gesture-safe' | 'pin-before-play' {
  // Real taps must play in the same turn as the gesture (iOS window).
  if (gestureTap) return 'gesture-safe';
  if (isAppleTouchDevice()) {
    // setSinkId is a no-op/earpiece non-issue on iOS; the await buys buffer
    // readiness + AudioContext resume so the head of the sentence is heard.
    if (explicitPin || micCommsRoutingLatch) return 'pin-before-play';
    return 'gesture-safe';
  }
  if (explicitPin || micCommsRoutingLatch) return 'pin-before-play';
  return 'gesture-safe';
}

/** Max wait for the first decodable samples before chat TTS play (ms). */
export const HTML_AUDIO_READY_MS = 450;

/**
 * Follow-up gTTS/Edge clauses inside the same line already have a warm
 * AudioContext + pooled element. A full 450 ms canplay wait on every clause
 * stacks into the owner's "always delay" / mid-reply gap (J-161).
 */
export const HTML_AUDIO_READY_FOLLOWUP_MS = 120;

/**
 * Wait until the element has current data, or the budget runs out.
 * Used on the chat (pin-before-play) path so iOS does not start mid-underrun.
 */
export async function awaitHtmlAudioReady(
  audio: HTMLAudioElement,
  budgetMs: number = HTML_AUDIO_READY_MS,
): Promise<'ready' | 'timeout' | 'already'> {
  const HAVE_CURRENT_DATA = 2;
  try {
    if ((audio.readyState ?? 0) >= HAVE_CURRENT_DATA) return 'already';
  } catch {
    /* stubs */
  }
  if (!(budgetMs > 0)) return 'timeout';
  return await new Promise<'ready' | 'timeout'>((resolve) => {
    let settled = false;
    const finish = (why: 'ready' | 'timeout') => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { audio.removeEventListener('canplay', onReady); } catch { /* ignore */ }
      try { audio.removeEventListener('loadeddata', onReady); } catch { /* ignore */ }
      resolve(why);
    };
    const onReady = () => finish('ready');
    const timer = setTimeout(() => finish('timeout'), budgetMs);
    try {
      audio.addEventListener('canplay', onReady, { once: true });
      audio.addEventListener('loadeddata', onReady, { once: true });
    } catch {
      finish('timeout');
    }
  });
}

/** Resolved default sink for tests and diagnostics. */
export function getDefaultSinkId(): string {
  return cachedDefaultSink ?? '';
}

/**
 * Force the OS audio session back to speakers before TTS.
 * Chat mic opens `play-and-record`, which on Windows routes unmarked media
 * (and synth) to the communications device — the "voice on other speakers"
 * report for non-Yue / male buttons after a Yue-female gate sample worked.
 *
 * The type write goes through `lib/audio-session.ts`, the ONE owner: a playback
 * request that arrives while the owner is recording must not move the session
 * out of `play-and-record` (that is how the iPhone mic broke — see that file).
 */
export function ensureCompanionPlaybackRoute(): void {
  if (typeof navigator === 'undefined') return;
  requestPlaybackAudioSession();
  // A tab hide (or an Android audio-focus loss) suspends the shared context and
  // nothing used to take it out again before the next TTS line. Resuming here
  // is cheap, idempotent and runs on every companion playback start.
  resumeSharedAudioOutput();
}

/**
 * Only '' or 'default' are the user-agent default speakers.
 * Never copy AudioContext.sinkId — after mic play-and-record that id can be a
 * communications / headset endpoint. Caching it (#406 preferredSinkId) routed
 * every later HTMLAudio greet onto a silent/wrong device (owner: Yue female
 * audible on default speakers; male / en / zh / ja mute on the other device).
 */
export function isDefaultSinkId(id: string): boolean {
  return id === '' || id === 'default';
}

/** Drop any non-default cache entry — only '' / 'default' may stick. */
function scrubNonDefaultSinkCache(): void {
  if (cachedDefaultSink !== undefined && !isDefaultSinkId(cachedDefaultSink)) {
    cachedDefaultSink = undefined;
  }
}

/** Cached default sink only — never a hardware device id. */
function preferredSinkId(): string {
  scrubNonDefaultSinkCache();
  if (cachedDefaultSink !== undefined && isDefaultSinkId(cachedDefaultSink)) {
    return cachedDefaultSink;
  }
  return '';
}

async function resolveDefaultSinkId(setSink: (id: string) => Promise<void>): Promise<string> {
  scrubNonDefaultSinkCache();
  if (cachedDefaultSink !== undefined && isDefaultSinkId(cachedDefaultSink)) {
    return cachedDefaultSink;
  }
  try {
    await setSink('');
    cachedDefaultSink = '';
    return '';
  } catch {
    try {
      await setSink('default');
      cachedDefaultSink = 'default';
      return 'default';
    } catch {
      cachedDefaultSink = '';
      return '';
    }
  }
}

/**
 * Await sink pin. Callers of gesture-bound HTMLAudio MUST still play() first —
 * only use this on play() reject-retry (or on non-playing helpers like synth
 * prime). Never call setSinkId from an onplay handler: Chrome interrupts live
 * TTS mid-stream (owner mute of every lang/gender except Yue female).
 */
export async function pinDefaultOutputAsync(
  node: SinkTarget | null | undefined,
): Promise<void> {
  ensureCompanionPlaybackRoute();
  scrubNonDefaultSinkCache();
  const setSink = node?.setSinkId;
  if (typeof setSink !== 'function') return;
  const bound = setSink.bind(node);
  // Element already on a communications / headset id → force default; never
  // reuse that UUID as preferredSinkId.
  const currentId = node?.sinkId;
  const current = typeof currentId === 'string' ? currentId : '';
  if (current && !isDefaultSinkId(current)) {
    cachedDefaultSink = undefined;
  }
  const preferred = preferredSinkId();
  if (cachedDefaultSink !== undefined && isDefaultSinkId(preferred)) {
    try {
      await bound(preferred);
      return;
    } catch {
      /* fall through to resolve */
      cachedDefaultSink = undefined;
    }
  }
  await resolveDefaultSinkId(bound);
}

export function pinDefaultOutput(node: SinkTarget | null | undefined): void {
  ensureCompanionPlaybackRoute();
  scrubNonDefaultSinkCache();
  const setSink = node?.setSinkId;
  if (typeof setSink !== 'function') return;
  void pinDefaultOutputAsync(node).catch(() => {
    void setSink.call(node, '').catch(() => {
      void setSink.call(node, 'default').catch(() => undefined);
    });
  });
}

/** Shared master gain (0 … MASTER_OUTPUT_CAP) — connect WebAudio sinks here when practical. */
export function getSharedMasterGain(): GainNode | null {
  createDefaultAudioContext();
  return sharedMasterGain;
}

export function suspendSharedAudioOutput(): void {
  if (!sharedCtx || sharedCtx.state === 'closed') return;
  try {
    void sharedCtx.suspend();
  } catch { /* ignore */ }
}

export function resumeSharedAudioOutput(): void {
  if (!sharedCtx || sharedCtx.state === 'closed') return;
  try {
    void sharedCtx.resume();
  } catch { /* ignore */ }
  if (sharedMasterGain) {
    try {
      sharedMasterGain.gain.value = MASTER_OUTPUT_CAP;
    } catch { /* ignore */ }
  }
}

/** Await resume so chat TTS does not start while the shared context is suspended. */
export async function resumeSharedAudioOutputAsync(): Promise<void> {
  if (!sharedCtx || sharedCtx.state === 'closed') return;
  try {
    if (sharedCtx.state === 'suspended') await sharedCtx.resume();
  } catch { /* ignore */ }
  if (sharedMasterGain) {
    try {
      sharedMasterGain.gain.value = MASTER_OUTPUT_CAP;
    } catch { /* ignore */ }
  }
}

/** True when `ac` is the process-wide default context (must never be closed by BGM). */
export function isSharedDefaultAudioContext(ac: AudioContext | null | undefined): boolean {
  return !!ac && !!sharedCtx && ac === sharedCtx && sharedCtx.state !== 'closed';
}

/**
 * Resume + silent buffer tick so sing/dance beds can start after a chat tap
 * without importing voice.ts (music already feeds voice via duckLibraryBed).
 */
export function primeSharedAudioContext(): void {
  const ctx = createDefaultAudioContext();
  if (!ctx) return;
  resumeSharedAudioOutput();
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    const buf = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
  } catch { /* ignore */ }
}

/** AudioContext bound to the default speakers. Falls back if sinkId options throw. */
export function createDefaultAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (sharedCtx && sharedCtx.state !== 'closed') {
    pinDefaultOutput(sharedCtx as unknown as SinkTarget);
    return sharedCtx;
  }
  const AC = window.AudioContext
    ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  let ctx: AudioContext;
  try {
    ctx = new AC({ sinkId: '' } as AudioContextOptions);
  } catch {
    ctx = new AC();
  }
  pinDefaultOutput(ctx as unknown as SinkTarget);
  sharedCtx = ctx;
  try {
    sharedMasterGain = ctx.createGain();
    sharedMasterGain.gain.value = MASTER_OUTPUT_CAP;
    sharedMasterGain.connect(ctx.destination);
  } catch {
    sharedMasterGain = null;
  }
  return sharedCtx;
}

let synthPrimeEl: HTMLAudioElement | null = null;

/**
 * Best-effort: resume default Web Audio and pin a media element before
 * speechSynthesis. Does not replace setSinkId on synth (impossible) but keeps
 * the OS playback path aligned when the session was play-and-record.
 */
export async function primeDefaultSpeakerBeforeSynth(): Promise<void> {
  if (typeof window === 'undefined') return;
  ensureCompanionPlaybackRoute();
  try {
    const ctx = createDefaultAudioContext();
    if (ctx?.state === 'suspended') await ctx.resume().catch(() => undefined);
    pinDefaultOutput(ctx as unknown as SinkTarget);
  } catch {
    /* ignore */
  }
  try {
    if (!synthPrimeEl) {
      synthPrimeEl = new Audio();
      synthPrimeEl.volume = 0.001;
      try { synthPrimeEl.dataset.amojiAudio = '1'; } catch { /* ignore */ }
    }
    await pinDefaultOutputAsync(synthPrimeEl);
    await synthPrimeEl.play().catch(() => undefined);
  } catch {
    /* ignore */
  }
}

/** Kick default-output pin without awaiting — keeps a user gesture for play(). */
function kickDefaultOutputPinBeforeGesturePlay(audio: HTMLAudioElement): void {
  if (!micCommsRoutingLatchActive()) return;
  // play() often succeeds under play-and-record while routing to earpiece /
  // BT comms — reject-only pin never runs. Fire-and-forget pin + WebAudio
  // resume in the same turn as the tap, before the first play() attempt.
  pinDefaultOutput(audio);
  try {
    const ctx = createDefaultAudioContext();
    if (ctx?.state === 'suspended') void ctx.resume();
    pinDefaultOutput(ctx as unknown as SinkTarget);
  } catch { /* ignore */ }
}

/**
 * Start an HTMLAudioElement on the default speakers.
 *
 * - `gesture-safe` (card greet / voice preview): play() first in the same turn
 *   as the tap; pin only on reject-retry. Never setSinkId in onplay (#424).
 * - `pin-before-play` (chat reply TTS after mic opened play-and-record): await
 *   the default sink pin, then play. Under play-and-record, play() often
 *   succeeds while routing to a silent communications device — reject-only pin
 *   never runs, so non-Yue / male chat lines stay mute on the default speakers.
 */
export async function startHtmlAudioOnDefaultSpeakers(
  audio: HTMLAudioElement,
  mode: 'gesture-safe' | 'pin-before-play' = 'gesture-safe',
  /**
   * Optional liveness probe, checked before EVERY play attempt. A card greeting
   * that a newer tap has retired must never start talking later: the sink-pin
   * retry runs a task or two after the gesture, which used to let several
   * greetings begin after their cancel (owner report 2026-11-25).
   */
  stillWanted?: () => boolean,
  /**
   * Override the canplay budget on pin-before-play. Follow-up clauses pass
   * {@link HTML_AUDIO_READY_FOLLOWUP_MS}; the opening clause keeps the full
   * {@link HTML_AUDIO_READY_MS} head-crop guard (J-157 / J-161).
   */
  readyBudgetMs?: number,
): Promise<void> {
  ensureCompanionPlaybackRoute();
  const retired = (): boolean => {
    if (!stillWanted) return false;
    try { return !stillWanted(); } catch { return true; }
  };
  const playOrPinRetry = async (firstErr?: unknown): Promise<void> => {
    if (retired()) throw new Error('canceled');
    try {
      await audio.play();
    } catch (err) {
      await pinDefaultOutputAsync(audio);
      if (retired()) throw new Error('canceled');
      try {
        await audio.play();
      } catch (retryErr) {
        ensureCompanionPlaybackRoute();
        await new Promise<void>((r) => { setTimeout(r, 0); });
        if (retired()) throw new Error('canceled');
        try {
          await audio.play();
        } catch (thirdErr) {
          throw thirdErr instanceof Error
            ? thirdErr
            : retryErr instanceof Error
              ? retryErr
              : err instanceof Error
                ? err
                : firstErr instanceof Error
                  ? firstErr
                  : new Error(String(thirdErr));
        }
      }
    }
  };
  if (mode === 'pin-before-play') {
    // J-157: resume the shared context AND wait for buffered samples before
    // play. Starting while suspended / underrunning crops the first words on
    // a jammed iPhone (owner: "Almost all sentences … First few words voice
    // was cropped and no voice out").
    await resumeSharedAudioOutputAsync();
    try { audio.currentTime = 0; } catch { /* not seekable yet */ }
    await awaitHtmlAudioReady(
      audio,
      readyBudgetMs !== undefined ? readyBudgetMs : HTML_AUDIO_READY_MS,
    );
    if (retired()) throw new Error('canceled');
    try {
      await pinDefaultOutputAsync(audio);
    } catch {
      /* still attempt play */
    }
    if (retired()) throw new Error('canceled');
    await playOrPinRetry();
    return;
  }
  kickDefaultOutputPinBeforeGesturePlay(audio);
  try { audio.currentTime = 0; } catch { /* not seekable yet */ }
  await playOrPinRetry();
}
