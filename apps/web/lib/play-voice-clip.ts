'use client';
// Play one premade greeting or emotion clip to the end. stopVoiceClip()
// rejects the in-flight promise so the speech queue can move on only when
// the user interrupts.

import { assetUrl } from './asset';
import { startHtmlAudioOnDefaultSpeakers } from './audio-output';
import { isAppleTouchDevice } from './apple-touch';
import { acquireTtsAudioElement, releaseTtsAudioElement } from './audio-unlock';
import { applyPlaybackVolume } from './playback-volume';
import { followAudioElement, finishLipSync, noteSpeechStarted } from './speech';
import { startPreloadedPokeAudio, type PokeBufferHandle } from './poke-audio-buffer';
import {
  dropWarm, holdWarm, rebuildWarmLater, releaseWarm, resetWarmPoolForTests, takeWarm, warmFile,
} from './voice-clip-warm';

let current: HTMLAudioElement | null = null;
let rejectCurrent: ((err: Error) => void) | null = null;
/** J-191: which URL / warm element / iPhone pooled element the active clip uses. */
let currentUrl: string | null = null;
let currentFromWarm = false;
let currentPooled = false;

export function stopVoiceClip(): void {
  stopVoiceClipOverlay();
  const reject = rejectCurrent;
  rejectCurrent = null;
  const audio = current;
  const url = currentUrl;
  const fromWarm = currentFromWarm;
  const pooled = currentPooled;
  current = null;
  currentUrl = null;
  currentFromWarm = false;
  currentPooled = false;
  if (audio) {
    audio.onended = null;
    audio.onerror = null;
    audio.onplay = null;
    try { audio.pause(); } catch { /* ignore */ }
    if (pooled) releaseTtsAudioElement(audio);
    try { audio.src = ''; } catch { /* ignore */ }
    if (fromWarm) {
      dropWarm(url);
      rebuildWarmLater(url);
    }
  }
  if (reject) reject(new Error('canceled'));
}

/** True while a gesture/insurance clip is the active element. */
export function isVoiceClipPlaying(): boolean {
  const audio = current;
  if (!audio) return false;
  return !audio.paused && !audio.ended && audio.currentTime > 0;
}

/**
 * Same-origin clip started INSIDE a user gesture.
 * Must call `audio.play()` in the same turn as the tap — awaiting
 * `setSinkId` / `pinDefaultOutputAsync` first drops activation on Chrome and
 * Do NOT call `pinDefaultOutput` before the first play or inside onplay:
 * setSinkId races gesture play and interrupts live HTMLAudio (non-Yue mute).
 * Pin only before a reject retry.
 *
 * DO NOT reintroduce audible insurance — owner regression many times.
 * Card greets / voice previews must NOT call this (robot+neural double-voice).
 * Prefer silence until real gTTS/Edge. Kept for non-greet gesture clips only.
 */
export function playGestureClipSync(file: string, caption: string, onPlay?: () => void): void {
  stopVoiceClip();
  if (typeof Audio === 'undefined') return;
  const audio = new Audio(assetUrl(file));
  current = audio;
  applyPlaybackVolume(audio);
  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    if (current === audio) current = null;
    rejectCurrent = null;
  };
  rejectCurrent = () => finish();
  audio.onended = () => finish();
  audio.onerror = () => finish();
  audio.onplay = () => {
    try { noteSpeechStarted(caption || file); } catch { /* ignore */ }
    try { followAudioElement(audio, true); } catch { /* ignore */ }
    try { onPlay?.(); } catch { /* ignore */ }
  };
  void startHtmlAudioOnDefaultSpeakers(audio, 'gesture-safe').catch(() => finish());
}

/** Resolves when the file finishes. Rejects on failure or stopVoiceClip(). */
export function playVoiceClip(file: string, caption: string, onPlay?: () => void): Promise<void> {
  stopVoiceClip();
  return new Promise((resolve, reject) => {
    if (typeof Audio === 'undefined') {
      reject(new Error('no audio'));
      return;
    }
    const url = assetUrl(file);
    // J-191 — a timer-triggered clip (the baked waiting-phase MP3) fires two
    // seconds after he stops talking, with NO tap in that task. On iPhone a
    // cold `new Audio` there can be refused or start late; the pooled element
    // primed by his earlier gesture is the one WebKit keeps authorised. On
    // desktop the clip reuses the warmed element (preloaded bytes, no fetch
    // or decode wait), falling back to a fresh Audio when it was not warmed.
    const pooled = isAppleTouchDevice();
    const warmed = pooled ? null : takeWarm(url);
    const audio = pooled ? acquireTtsAudioElement(url) : (warmed ?? new Audio(url));
    current = audio;
    currentUrl = url;
    currentFromWarm = !pooled && Boolean(warmed);
    currentPooled = pooled;
    applyPlaybackVolume(audio);
    let settled = false;
    const finish = (err?: Error) => {
      if (stall) clearTimeout(stall);
      if (settled) return;
      settled = true;
      if (current === audio) {
        current = null;
        currentUrl = null;
        currentFromWarm = false;
        currentPooled = false;
      }
      rejectCurrent = null;
      audio.onended = null;
      audio.onerror = null;
      audio.onplay = null;
      if (pooled) releaseTtsAudioElement(audio);
      else if (!err && warmed) releaseWarm(url, audio);
      else if (warmed) dropWarm(url);
      if (err) reject(err);
      else resolve();
    };
    rejectCurrent = (err) => finish(err);
    // A 404 that never fires error/ended used to sit on the speech queue and
    // block Edge. If playback has not started, give up and let TTS talk.
    const stall = setTimeout(() => finish(new Error('clip failed')), 6_000);
    audio.onended = () => finish();
    audio.onerror = () => finish(new Error('clip failed'));
    audio.onplay = () => {
      clearTimeout(stall);
      try { noteSpeechStarted(caption || file); } catch { /* ignore */ }
      try { followAudioElement(audio, true); } catch { /* ignore */ }
      try { onPlay?.(); } catch { /* ignore */ }
    };
    void startHtmlAudioOnDefaultSpeakers(audio, 'gesture-safe').catch((err: unknown) => {
      finish(err instanceof Error ? err : new Error(String(err)));
    });
  });
}

/**
 * The one overlay clip. A second overlay replaces the first so rapid pokes
 * cannot stack two impacts; it is deliberately separate from `current`, which
 * belongs to the serial speech queue.
 *
 * Kept AFTER `playVoiceClip` on purpose: source-scanning tests slice the file
 * from `playGestureClipSync` to `playVoiceClip`, so the overlay must not sit
 * between them (nor be the first match for `playVoiceClip`).
 */
let overlay: HTMLAudioElement | null = null;
/** Resolved url of the element holding the overlay slot (for re-warming). */
let overlayUrl: string | null = null;
let overlayTimer: ReturnType<typeof setTimeout> | null = null;
/** J-194: on iPhone the overlay is a pre-decoded WebAudio buffer when ready. */
let overlayBuffer: PokeBufferHandle | null = null;
let overlayBufferTimer: ReturnType<typeof setTimeout> | null = null;
let overlayPooled = false;

/**
 * How long the overlay may own the speaker before it is cut and reported done.
 * Poke clips finish inside POKE_REACTION_MS (1.2s); this only exists so a clip
 * whose load never fires `error` or `ended` cannot deadlock the resumed speech.
 */
export const OVERLAY_CLIP_FALLBACK_MS = 8_000;

export interface OverlayClipOptions {
  /**
   * The clip is over and the speaker is free: fired on `ended`, on `error`, or
   * by the load-failure fallback. NOT fired when a newer overlay replaces it or
   * `stopVoiceClipOverlay()` drops it — that clip never owned the speaker.
   */
  onEnded?: () => void;
  /** Override for tests; defaults to {@link OVERLAY_CLIP_FALLBACK_MS}. */
  endFallbackMs?: number;
}

/**
 * Preloaded elements for overlay clips, keyed by resolved url.
 *
 * Owner 2026-12-06: "The poke voice 2. Now is a bit delayed according to the
 * poke move." The recording was not the cause — chip 2 female answers 10 ms
 * after its first byte (`docs/OWNER_JOB_LEDGER.md`, J-037). The delay was this
 * path building a brand-new `Audio` at tap time: the phone then had to fetch
 * the MP3 over the network and decode it before the first sample could sound,
 * which is the 100–400 ms the owner hears as "late against the move". The rail
 * warms one element per clip ahead of the tap (`warmVoiceClipOverlay`), so the
 * tap consumes already-fetched bytes and `play()` starts immediately.
 *
 * Warming is SILENT by contract: it sets `preload` and calls `load()`, never
 * `play()`. It therefore needs no user gesture and cannot breach autoplay.
 */
/**
 * Preload one overlay clip so a later tap can start it without a fetch/decode
 * wait. Idempotent per path. Safe on chat mount and on character/gender change.
 */
export function warmVoiceClipOverlay(file: string): void {
  if (typeof Audio === 'undefined') return;
  // J-194: iPhone rides the pooled element / pre-decoded WebAudio buffer; ten
  // warm HTMLAudioElements are memory + decode work the phone does not need.
  if (isAppleTouchDevice()) return;
  warmFile(file);
}

/** Warm a whole rail at once (see `warmPokeRailSfx`). */
export function warmVoiceClipOverlays(files: readonly string[]): void {
  for (const file of files) warmVoiceClipOverlay(file);
}

/**
 * J-191 — warm a timer-played clip (the baked waiting-phase MP3s) so it starts
 * from preloaded bytes instead of a cold fetch/decode. On iPhone this is a
 * no-op: `playVoiceClip` rides the gesture-primed pooled element there.
 */
export function warmVoiceClip(file: string): void {
  if (isAppleTouchDevice()) return;
  warmVoiceClipOverlay(file);
}

/** Warm a whole waiting-phase bank at once. */
export function warmVoiceClips(files: readonly string[]): void {
  for (const file of files) warmVoiceClip(file);
}

/**
 * Play one clip over the speaker (the poke SFX).
 *
 * The speech queue is NOT cut here — the caller that needs priority cuts it
 * first (`pauseSpeechForOverlay` in voice.ts), starts this, and resumes the
 * queue from `onEnded`. That ordering is the contract: the utterance is already
 * stopped before this starts, so the two can never be audible together. This
 * path never touches the `current` gesture clip.
 *
 * J-126 (owner: "can mouth open for poke voice"): a poke clip IS audio, so it
 * opens the mouth from its own `play` and closes it on `ended`/`pause`/error.
 * It goes through `noteSpeechStarted` + `followAudioElement` — the same gate as
 * a spoken line — so a clip that never plays (muted, 404, blocked autoplay)
 * leaves the mouth shut, and the jaw cannot park open after it.
 *
 * Reuses the warmed element for a known path (`currentTime` reset to 0), so a
 * tap after warm-up starts from memory. The single-slot rule is unchanged: the
 * previous overlay is stopped before the new one starts, so rapid taps replace
 * rather than stack, and only the LAST clip reports `onEnded`.
 */
export function playVoiceClipOverlay(file: string, opts?: OverlayClipOptions): void {
  if (typeof Audio === 'undefined') {
    // No element to wait for — report done at once so a queue never stalls.
    opts?.onEnded?.();
    return;
  }
  stopVoiceClipOverlay();
  const url = assetUrl(file);
  // J-194: the iPhone fast path. A pre-decoded buffer starts with zero fetch,
  // zero decode and zero media-element wakeup inside the pointer task. If it
  // is not ready yet, fall through to the gesture-primed pooled element.
  if (isAppleTouchDevice()) {
    let lipSession = 0;
    let done = false;
    let handle: PokeBufferHandle | null = null;
    const finishBuffer = (cut: boolean) => {
      if (done) return;
      done = true;
      if (overlayBuffer !== handle) return;
      if (overlayBufferTimer) { clearTimeout(overlayBufferTimer); overlayBufferTimer = null; }
      overlayBuffer = null;
      if (cut) {
        try { handle?.stop(); } catch { /* already stopped */ }
      } else {
        try { if (lipSession) finishLipSync(lipSession); } catch { /* ignore */ }
      }
      opts?.onEnded?.();
    };
    handle = startPreloadedPokeAudio(url, {
      onStart: () => {
        try { lipSession = noteSpeechStarted('poke voice'); } catch { /* ignore */ }
      },
      onEnded: () => finishBuffer(false),
      onStop: () => {
        try { if (lipSession) finishLipSync(lipSession); } catch { /* ignore */ }
      },
    });
    if (handle) {
      overlayBuffer = handle;
      overlayBufferTimer = setTimeout(
        () => finishBuffer(true),
        opts?.endFallbackMs ?? OVERLAY_CLIP_FALLBACK_MS,
      );
      return;
    }
  }
  const pooled = isAppleTouchDevice();
  const warmed = pooled ? null : takeWarm(url);
  const audio = pooled ? acquireTtsAudioElement(url) : (warmed ?? new Audio(url));
  overlay = audio;
  overlayUrl = url;
  overlayPooled = pooled;
  if (!pooled) holdWarm(url);
  applyPlaybackVolume(audio);
  // A recycled element sits at its end; every overlay clip starts at t=0.
  try { audio.currentTime = 0; } catch { /* not seekable yet (stub) */ }
  let done = false;
  const finish = (cut: boolean) => {
    // Overlay owns the speaker until finish; the warm url stays held while it plays.
    if (done) return;
    done = true;
    // Replaced/stopped under us: this element no longer owns the speaker, and
    // `overlayTimer` now belongs to the newer clip.
    if (overlay !== audio) return;
    if (overlayTimer) { clearTimeout(overlayTimer); overlayTimer = null; }
    const wasPooled = overlayPooled;
    overlay = null;
    overlayUrl = null;
    overlayPooled = false;
    if (!wasPooled) dropWarm(url);
    audio.onended = null;
    audio.onerror = null;
    audio.onplay = null;
    if (wasPooled) {
      if (cut) { try { audio.pause(); } catch { /* ignore */ } }
      releaseTtsAudioElement(audio);
    } else if (cut) {
      // A timed-out / failed clip must not keep sounding under resumed speech.
      try { audio.pause(); } catch { /* ignore */ }
      // Do NOT re-warm here: a 404 would rebuild the same failing element forever.
      try { audio.src = ''; } catch { /* ignore */ }
    } else {
      releaseWarm(url, audio);
    }
    opts?.onEnded?.();
  };
  audio.onended = () => finish(false);
  audio.onerror = () => finish(true);
  // J-126: the mouth opens on the clip's OWN playback start — a clip that never
  // sounds cannot move her jaw — and the element's `ended`/`pause` shuts it.
  audio.onplay = () => {
    if (overlay !== audio) return;
    try { noteSpeechStarted('poke voice'); } catch { /* ignore */ }
    try { followAudioElement(audio, true); } catch { /* ignore */ }
  };
  // A dead load that never fires `ended` still resumes the talk.
  overlayTimer = setTimeout(() => finish(true), opts?.endFallbackMs ?? OVERLAY_CLIP_FALLBACK_MS);
  void startHtmlAudioOnDefaultSpeakers(audio, 'gesture-safe').catch(() => finish(true));
}

/** Drop the overlay clip without reporting it ended (it was replaced). */
export function stopVoiceClipOverlay(): void {
  if (overlayTimer) { clearTimeout(overlayTimer); overlayTimer = null; }
  if (overlayBufferTimer) { clearTimeout(overlayBufferTimer); overlayBufferTimer = null; }
  if (overlayBuffer) {
    const handle = overlayBuffer;
    overlayBuffer = null;
    try { handle.stop(); } catch { /* ignore */ }
  }
  const audio = overlay;
  const url = overlayUrl;
  const wasPooled = overlayPooled;
  overlay = null;
  overlayUrl = null;
  overlayPooled = false;
  if (!audio) return;
  audio.onended = null;
  audio.onerror = null;
  audio.onplay = null;
  try { audio.pause(); } catch { /* ignore */ }
  if (wasPooled) {
    // J-194: the pooled iPhone element is reused, so keep its src until the
    // next acquire swaps it — clearing src would churn the authorised element.
    releaseTtsAudioElement(audio);
    return;
  }
  try { audio.src = ''; } catch { /* ignore */ }
  dropWarm(url);
  rebuildWarmLater(url);
}

/** Test helper — drop the warm pool between vitest cases. */
export function resetVoiceClipWarmForTests(): void {
  if (overlayTimer) { clearTimeout(overlayTimer); overlayTimer = null; }
  if (overlayBufferTimer) { clearTimeout(overlayBufferTimer); overlayBufferTimer = null; }
  overlayBuffer = null;
  resetWarmPoolForTests();
  overlay = null;
  overlayUrl = null;
  overlayPooled = false;
  current = null;
  currentUrl = null;
  currentFromWarm = false;
  currentPooled = false;
}
