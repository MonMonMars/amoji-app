'use client';
import { beginCapture, requestCaptureStream, type CaptureLease } from './voice-session';
// r2026-10-04.87 — Silero VAD alongside the Web Speech mic.
//
// Research summary (why this design): the SOTA browser voice-activity
// detector used by the open-source ChatGPT voice clones is Silero VAD via
// @ricky0123/vad-web — a ~2MB ONNX model running client-side in ONNX
// Runtime Web, free, no API key. The Web Speech API alone is accurate but
// slow to react: it cannot say "a human just started talking" until the
// first recognized word lands, and its end-of-speech timing is a black box.
// The VAD watches raw audio frames, so it gives us two things the recognizer
// can't:
//   1. onSpeechStart the INSTANT real speech begins — noise, music and TV
//      never cross the threshold, so mic-level barge-in is trustworthy;
//   2. onSpeechEnd with a short hangover — a true "you stopped talking"
//      signal instead of a blind silence timer.
//
// Loaded from CDN at runtime ON PURPOSE: package.json (and the CI lockfile)
// stays untouched, and any failure — offline, CDN blocked, old browser,
// mic denied — resolves null, so the caller falls back to the previous
// behaviour instead of breaking voice mode.
//
// Tuning note (verified against the shipped bundle): this library derives
// its frame counts from the *Ms options (redemptionFrames = redemptionMs /
// ~96ms per frame), so the millisecond options below are the real knobs —
// redemptionMs≈300 gives the ~300ms end-of-speech hangover the integration
// guides recommend, and minSpeechMs≈250 ignores blips shorter than a
// quarter-second. The *Frames options would be silently recomputed and
// ignored.

export interface VadHooks {
  /** real human speech detected — barge-in, wake the UI */
  onSpeechStart(): void;
  /** speech ended (short hangover applied) — safe to flush the utterance */
  onSpeechEnd(): void;
}

export interface VadHandle {
  stop(): void;
}

const ORT_URL = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/ort.js';
const BUNDLE_URL = 'https://cdn.jsdelivr.net/npm/@ricky0123/vad-web@0.0.29/dist/bundle.min.js';
const ASSET_BASE = 'https://cdn.jsdelivr.net/npm/@ricky0123/vad-web@0.0.29/dist/';
const WASM_BASE = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';

let loadPromise: Promise<boolean> | null = null;
/** Serialize destroy → getUserMedia so off→on does not hit DeviceInUse. */
let vadLifecycle: Promise<void> = Promise.resolve();
let activeMicVad: { destroy(): void } | null = null;
/** The capture lease the live VAD holds, so releasing the device is one call. */
let activeVadLease: CaptureLease | null = null;
/** Bumped by every release; an in-flight MicVAD load from an older epoch is discarded. */
let vadEpoch = 0;

function injectScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`script failed: ${src}`));
    document.head.appendChild(s);
  });
}

/** inject the ONNX runtime + the VAD bundle exactly once; never throws */
function loadRuntime(): Promise<boolean> {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    try {
      if (typeof window === 'undefined' || typeof document === 'undefined') return false;
      const w = window as unknown as { vad?: unknown };
      if (!w.vad) {
        await injectScript(ORT_URL);
        await injectScript(BUNDLE_URL);
      }
      return !!w.vad;
    } catch {
      return false;
    }
  })();
  return loadPromise;
}

/** Prefetch Silero/ORT CDN scripts without getUserMedia (early warm). */
export function preloadVadRuntime(): Promise<boolean> {
  return loadRuntime();
}

/** Await before getUserMedia / a new listen session — avoids DeviceInUse after off→on. */
export function waitForVadRelease(): Promise<void> {
  return vadLifecycle;
}

/**
 * Stop the live Silero capture in THIS task, then wait for the browser to let
 * the device go. `destroyActiveVad()` defers `destroy()` into a microtask on a
 * chained promise, so a mic tap that probes straight afterwards can still race
 * the open track and get NotReadableError / DeviceInUse — the "mic turns off
 * and will not come back" shape. Callers that are about to call getUserMedia
 * from a click use this instead.
 */
export function releaseMicCaptureNow(): Promise<void> {
  // Any MicVAD still loading must not become active after this release.
  vadEpoch += 1;
  const prev = activeMicVad;
  activeMicVad = null;
  activeVadLease?.release();
  activeVadLease = null;
  if (prev) {
    try { prev.destroy(); } catch { /* already gone */ }
  }
  if (!prev) return vadLifecycle;
  // Let the browser release the stopped track before the next capture opens.
  vadLifecycle = vadLifecycle
    .then(() => new Promise<void>((r) => setTimeout(r, 80)))
    .catch(() => undefined);
  return vadLifecycle;
}

function destroyActiveVad(): Promise<void> {
  vadLifecycle = vadLifecycle.then(async () => {
    const prev = activeMicVad;
    activeMicVad = null;
    activeVadLease?.release();
    activeVadLease = null;
    if (!prev) return;
    try { prev.destroy(); } catch { /* already gone */ }
    // Let the browser release the MediaStream track before the next getUserMedia.
    await new Promise<void>((r) => setTimeout(r, 80));
  }).catch(() => undefined);
  return vadLifecycle;
}

/**
 * Start voice-activity detection. Resolves a handle with stop(), or null
 * when the runtime could not load (offline / CDN blocked / unsupported) —
 * callers MUST treat null as "keep the previous behaviour", never an error.
 *
 * Off→on must wait for the previous MicVAD destroy: overlapping getUserMedia
 * left the chat mic stuck after the user toggled it off (owner CRITICAL).
 */
export async function startVad(hooks: VadHooks): Promise<VadHandle | null> {
  if (typeof window === 'undefined') return null;
  await destroyActiveVad();
  if (!(await loadRuntime())) return null;
  const w = window as unknown as {
    vad?: { MicVAD?: { 'new': (options: Record<string, unknown>) => Promise<unknown> } };
  };
  const micVadStatic = w.vad?.MicVAD;
  if (!micVadStatic) return null;
  // A VAD has its own getUserMedia stream. It may only exist while the app
  // holds the one capture lease — never beside the recognizer or a recorder
  // (the chat room now runs the recognizer alone; see ChatPanel).
  const lease = beginCapture('vad', 'vad:silero');
  if (!lease) return null;
  try {
    await vadLifecycle;
    const epoch = vadEpoch;
    const micVad = (await micVadStatic['new']({
      baseAssetPath: ASSET_BASE,
      onnxWASMBasePath: WASM_BASE,
      // The stream comes from the session too, so this module cannot open a
      // capture the guard does not know about.
      getStream: () => requestCaptureStream(lease),
      // per the integration guides: 0.5/0.35 balances sensitivity against
      // false triggers; minSpeechMs≈250 ignores quarter-second blips;
      // redemptionMs≈300 (~3 frames) keeps a breath mid-sentence from
      // "ending" speech while still confirming the end quickly (~0.7s total
      // with the caller's grace timer)
      positiveSpeechThreshold: 0.5,
      negativeSpeechThreshold: 0.35,
      minSpeechMs: 250,
      redemptionMs: 300,
      onSpeechStart: () => hooks.onSpeechStart(),
      onSpeechEnd: () => hooks.onSpeechEnd(),
    })) as { destroy(): void };
    if (epoch !== vadEpoch) {
      // A mic tap released the device while this VAD was still loading. Its
      // stream is stale — destroy it so it cannot compete with the capture the
      // tap just opened (the extra client is what made the recognizer fail).
      try { micVad.destroy(); } catch { /* already gone */ }
      lease.release();
      return null;
    }
    activeMicVad = micVad;
    activeVadLease = lease;
    return {
      stop: () => {
        lease.release();
        if (activeVadLease === lease) activeVadLease = null;
        void destroyActiveVad();
      },
    };
  } catch {
    lease.release();
    return null;
  }
}
