'use client';
/**
 * J-194 — pre-decoded WebAudio poke SFX for iPhone.
 *
 * The HTML `<audio>` overlay path has two delays on iOS Safari:
 *   1. a cold MP3 load/decode at tap time, and
 *   2. the media element's play() wakeup/authorisation handshake.
 * J-191 proved the pooled element is gesture-authorised, but a pooled element
 * still swaps `src`, starts a media pipeline and decodes at the tap. On iPhone
 * we already own the unlocked shared AudioContext, so:
 *
 *   mount / character change → fetch + `decodeAudioData` once into memory
 *   tap                      → `createBufferSource().start(0)` (same turn)
 *
 * Desktop is explicitly `null` / no-op: PC keeps the warmed HTML overlay path
 * byte-identical. If decode failed / context suspended / not preloaded yet, the
 * caller falls back to the pooled HTML element so sound is never lost.
 */
import { assetUrl } from './asset';
import { isAppleTouchDevice } from './apple-touch';
import { createDefaultAudioContext } from './audio-output';
import { getPlaybackVolume } from './playback-volume';

export interface PokeBufferOptions {
  /** Synchronous with `start(0)` — audio is already scheduled. */
  onStart?: () => void;
  /** Natural end of the buffer (never fired after `stop()`). */
  onEnded?: () => void;
  /** Called only when the caller invokes `stop()` (replacement / cut). */
  onStop?: () => void;
}

export interface PokeBufferHandle {
  durationMs: number;
  stop(): void;
}

const decoded = new Map<string, AudioBuffer>();
const pending = new Set<string>();
/** Keep the decode context we preloaded with; avoids setSinkId work at tap time. */
let preloadCtx: AudioContext | null = null;
let preloadChain: Promise<void> = Promise.resolve();

function decodeWith(ctx: AudioContext, data: ArrayBuffer): Promise<AudioBuffer | null> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (buf: AudioBuffer | null) => {
      if (settled) return;
      settled = true;
      resolve(buf);
    };
    try {
      const p = ctx.decodeAudioData(data, (buf) => done(buf), () => done(null));
      if (p && typeof p.then === 'function') {
        p.then((buf) => done(buf)).catch(() => done(null));
      }
    } catch {
      done(null);
    }
  });
}

function preloadedContext(): AudioContext | null {
  if (preloadCtx && preloadCtx.state !== 'closed') return preloadCtx;
  preloadCtx = createDefaultAudioContext();
  return preloadCtx;
}

/**
 * Fetch + decode one clip into memory. Safe to call repeatedly; decodes are
 * chained so a rail preload does not decode ten MP3s in one main-thread turn.
 * No-op on desktop or when the browser has no usable AudioContext/fetch.
 */
export function preloadPokeAudio(file: string): void {
  if (!file || !isAppleTouchDevice()) return;
  const url = assetUrl(file);
  if (!url || decoded.has(url) || pending.has(url)) return;
  if (typeof fetch !== 'function') return;
  const ctx = preloadedContext();
  if (!ctx) return;
  pending.add(url);
  preloadChain = preloadChain
    .then(async () => {
      try {
        const res = await fetch(url, { credentials: 'same-origin', cache: 'force-cache' });
        if (!res.ok) return;
        const bytes = await res.arrayBuffer();
        const buf = await decodeWith(ctx, bytes);
        if (buf) decoded.set(url, buf);
      } catch {
        /* fall back to the pooled HTML element at tap time */
      } finally {
        pending.delete(url);
      }
    })
    .catch(() => {
      pending.delete(url);
    });
}

/** True once `file` has a decoded buffer ready for zero-decode playback. */
export function isPokeAudioPreloaded(file: string): boolean {
  if (!isAppleTouchDevice()) return false;
  return decoded.has(assetUrl(file));
}

/**
 * Start a pre-decoded poke clip synchronously. Returns `null` on desktop, when
 * the clip is not decoded yet, or when the shared context is not running — the
 * caller then uses its normal element path.
 */
export function startPreloadedPokeAudio(
  file: string,
  opts?: PokeBufferOptions,
): PokeBufferHandle | null {
  if (!file || !isAppleTouchDevice()) return null;
  const url = assetUrl(file);
  const buf = decoded.get(url);
  if (!buf) return null;
  const ctx = preloadedContext();
  // iOS keeps the shared context running once the entry/chat gesture unlocked
  // it. If it is suspended, the pooled media element is the safer fallback.
  if (!ctx || ctx.state !== 'running') return null;
  let source: AudioBufferSourceNode;
  let gain: GainNode;
  try {
    source = ctx.createBufferSource();
    source.buffer = buf;
    gain = ctx.createGain();
    gain.gain.value = getPlaybackVolume();
    source.connect(gain);
    gain.connect(ctx.destination);
  } catch {
    return null;
  }
  let stopped = false;
  let ended = false;
  const handle: PokeBufferHandle = {
    durationMs: Math.max(0, buf.duration * 1000),
    stop() {
      if (stopped || ended) return;
      stopped = true;
      source.onended = null;
      try { source.stop(); } catch { /* already ended */ }
      try { source.disconnect(); } catch { /* ignore */ }
      try { gain.disconnect(); } catch { /* ignore */ }
      try { opts?.onStop?.(); } catch { /* ignore */ }
    },
  };
  source.onended = () => {
    if (stopped || ended) return;
    ended = true;
    try { source.disconnect(); } catch { /* ignore */ }
    try { gain.disconnect(); } catch { /* ignore */ }
    try { opts?.onEnded?.(); } catch { /* ignore */ }
  };
  try {
    source.start(0);
  } catch {
    return null;
  }
  try { opts?.onStart?.(); } catch { /* ignore */ }
  return handle;
}

/** Test helper — clear decoded state between vitest cases. */
export function resetPokeAudioBufferForTests(): void {
  decoded.clear();
  pending.clear();
  preloadCtx = null;
  preloadChain = Promise.resolve();
}
