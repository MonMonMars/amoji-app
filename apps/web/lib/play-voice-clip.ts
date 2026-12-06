'use client';
// Play one premade greeting or emotion clip to the end. stopVoiceClip()
// rejects the in-flight promise so the speech queue can move on only when
// the user interrupts.

import { assetUrl } from './asset';
import { startHtmlAudioOnDefaultSpeakers } from './audio-output';
import { applyPlaybackVolume } from './playback-volume';
import { followAudioElement, noteSpeechStarted } from './speech';

let current: HTMLAudioElement | null = null;
let rejectCurrent: ((err: Error) => void) | null = null;

export function stopVoiceClip(): void {
  stopVoiceClipOverlay();
  const reject = rejectCurrent;
  rejectCurrent = null;
  const audio = current;
  current = null;
  if (audio) {
    audio.onended = null;
    audio.onerror = null;
    try { audio.pause(); } catch { /* ignore */ }
    try { audio.src = ''; } catch { /* ignore */ }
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
    const audio = new Audio(assetUrl(file));
    current = audio;
    applyPlaybackVolume(audio);
    let settled = false;
    const finish = (err?: Error) => {
      if (stall) clearTimeout(stall);
      if (settled) return;
      settled = true;
      if (current === audio) current = null;
      rejectCurrent = null;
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
const warmById = new Map<string, HTMLAudioElement>();
/** Urls the app asked to keep warm — only these are rebuilt after a stop. */
const warmWanted = new Set<string>();

function buildWarmElement(url: string): HTMLAudioElement {
  const audio = new Audio();
  audio.preload = 'auto';
  audio.src = url;
  applyPlaybackVolume(audio);
  try { audio.load(); } catch { /* stub element without load() */ }
  return audio;
}

/**
 * Preload one overlay clip so a later tap can start it without a fetch/decode
 * wait. Idempotent per path. Safe on chat mount and on character/gender change.
 */
export function warmVoiceClipOverlay(file: string): void {
  if (typeof Audio === 'undefined') return;
  const url = assetUrl(file);
  warmWanted.add(url);
  if (warmById.has(url) || overlayUrl === url) return;
  warmById.set(url, buildWarmElement(url));
}

/** Warm a whole rail at once (see `warmPokeRailSfx`). */
export function warmVoiceClipOverlays(files: readonly string[]): void {
  for (const file of files) warmVoiceClipOverlay(file);
}

/** Take the warmed element for `url` out of the pool, or `null` if unwarmed. */
function takeWarm(url: string): HTMLAudioElement | null {
  const audio = warmById.get(url) ?? null;
  if (audio) warmById.delete(url);
  return audio;
}

/**
 * Put a finished element back in the pool. Its `src` and decoded buffer are
 * still valid, so it is the cheapest possible warm element for the next tap.
 */
function releaseWarm(url: string, audio: HTMLAudioElement): void {
  if (!warmWanted.has(url) || warmById.has(url)) return;
  try { audio.currentTime = 0; } catch { /* not seekable (stub) */ }
  warmById.set(url, audio);
}

/**
 * Rebuild a warm spare after the stop path cleared its `src`.
 *
 * Clearing `src` throws the decoded buffer away, so the stopped element cannot
 * be the warmed one the next tap reuses. The rebuild is deferred one task so it
 * cannot race a tap that is replacing this clip right now: that tap would
 * otherwise be handed an element created microseconds earlier, which is no
 * better than no preload at all.
 */
function rebuildWarmLater(url: string | null): void {
  if (!url || !warmWanted.has(url)) return;
  const rebuild = () => {
    if (warmById.has(url) || overlayUrl === url) return;
    warmById.set(url, buildWarmElement(url));
  };
  if (typeof setTimeout === 'function') setTimeout(rebuild, 0);
  else rebuild();
}

/**
 * Play one clip OVER whatever is already sounding.
 *
 * Used by the poke SFX when she is mid-line or mid-performance: the poke must
 * be heard at t=0, but it must not cut, delay or reorder her speech. So this
 * path never touches the serial speech queue, the `current` gesture clip, or
 * lip sync (a non-speech impact must not drive her mouth).
 *
 * Reuses the warmed element for a known path (`currentTime` reset to 0), so a
 * tap after warm-up starts from memory. The single-slot rule is unchanged: the
 * previous overlay is stopped before the new one starts, so rapid taps replace
 * rather than stack.
 */
export function playVoiceClipOverlay(file: string): void {
  if (typeof Audio === 'undefined') return;
  stopVoiceClipOverlay();
  const url = assetUrl(file);
  const audio = takeWarm(url) ?? new Audio(url);
  overlay = audio;
  overlayUrl = url;
  applyPlaybackVolume(audio);
  // A recycled element sits at its end; every overlay clip starts at t=0.
  try { audio.currentTime = 0; } catch { /* not seekable yet (stub) */ }
  audio.onended = () => {
    if (overlay !== audio) return;
    overlay = null;
    overlayUrl = null;
    releaseWarm(url, audio);
  };
  audio.onerror = () => {
    if (overlay !== audio) return;
    overlay = null;
    overlayUrl = null;
    // Do NOT re-warm here: a 404 would rebuild the same failing element forever.
    try { audio.src = ''; } catch { /* ignore */ }
  };
  void startHtmlAudioOnDefaultSpeakers(audio, 'gesture-safe').catch(() => {
    if (overlay !== audio) return;
    overlay = null;
    overlayUrl = null;
    releaseWarm(url, audio);
  });
}

/** Drop the overlay impact (never called by stopSpeaking — it is not speech). */
export function stopVoiceClipOverlay(): void {
  const audio = overlay;
  const url = overlayUrl;
  overlay = null;
  overlayUrl = null;
  if (!audio) return;
  audio.onended = null;
  audio.onerror = null;
  try { audio.pause(); } catch { /* ignore */ }
  try { audio.src = ''; } catch { /* ignore */ }
  rebuildWarmLater(url);
}

/** Test helper — drop the warm pool between vitest cases. */
export function resetVoiceClipWarmForTests(): void {
  warmById.clear();
  warmWanted.clear();
  overlay = null;
  overlayUrl = null;
}
