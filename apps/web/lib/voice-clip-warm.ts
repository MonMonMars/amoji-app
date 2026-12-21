'use client';
// J-191 — one shared warm pool for short MP3 clips (poke overlays and the
// baked waiting-phase MP3s). Kept separate from lib/play-voice-clip so modules
// that only preload clips do not import the player (and test mocks of the
// player do not need to mirror preload exports).

import { assetUrl } from './asset';
import { applyPlaybackVolume } from './playback-volume';

const warmById = new Map<string, HTMLAudioElement>();
/** Urls the app asked to keep warm — only these are rebuilt after a stop. */
const warmWanted = new Set<string>();
/** Urls currently owned by a player (overlay or gesture clip); do not duplicate. */
const held = new Set<string>();

function buildWarmElement(url: string): HTMLAudioElement {
  const audio = new Audio();
  audio.preload = 'auto';
  audio.src = url;
  applyPlaybackVolume(audio);
  try { audio.load(); } catch { /* stub element without load() */ }
  return audio;
}

/** Preload one clip by resolved or app-relative url. Idempotent. */
export function warmUrl(url: string): void {
  if (typeof Audio === 'undefined') return;
  warmWanted.add(url);
  if (warmById.has(url) || held.has(url)) return;
  warmById.set(url, buildWarmElement(url));
}

/** Preload one clip by its app-relative file path. */
export function warmFile(file: string): void {
  warmUrl(assetUrl(file));
}

/** Preload many clips at once. */
export function warmFiles(files: readonly string[]): void {
  for (const file of files) warmFile(file);
}

/** Take the warmed element for `url` out of the pool, or `null` if unwarmed. */
export function takeWarm(url: string): HTMLAudioElement | null {
  const audio = warmById.get(url) ?? null;
  if (audio) {
    warmById.delete(url);
    held.add(url);
  }
  return audio;
}

/** Put a finished element back in the pool (decoded bytes still valid). */
export function releaseWarm(url: string, audio: HTMLAudioElement): void {
  held.delete(url);
  if (!warmWanted.has(url) || warmById.has(url)) return;
  try { audio.currentTime = 0; } catch { /* not seekable (stub) */ }
  warmById.set(url, audio);
}

/** The element for this url was discarded (cut); the url no longer held. */
export function dropWarm(url: string | null): void {
  if (url) held.delete(url);
}

/** Mark a player-owned url so the warmer does not build a duplicate. */
export function holdWarm(url: string | null): void {
  if (url) held.add(url);
}

/** Rebuild a warm spare after the stop path cleared its `src`. */
export function rebuildWarmLater(url: string | null): void {
  if (!url || !warmWanted.has(url)) return;
  const rebuild = () => {
    if (warmById.has(url) || held.has(url)) return;
    warmById.set(url, buildWarmElement(url));
  };
  if (typeof setTimeout === 'function') setTimeout(rebuild, 0);
  else rebuild();
}

/** Test helper — drop the warm pool between vitest cases. */
export function resetWarmPoolForTests(): void {
  warmById.clear();
  warmWanted.clear();
  held.clear();
}
