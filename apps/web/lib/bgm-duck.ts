'use client';
// Speech-driven BGM duck (r2026-11-29.314).
//
// The signal is `isSpeaking()` from lib/speech.ts — the same clock the mouth
// uses. It is NOT a brittle timer around a guess:
//   • lib/speech.ts:193 `notifySpeaking(text)` sets `speakingUntil` from the
//     full text length before a line is spoken (ChatPanel / Settings preview);
//   • lib/speech.ts:232 `syncLipToAudio()` re-arms `speakingUntil` from the
//     REAL audio element's duration − currentTime for every timeupdate;
//   • lib/speech.ts:280 `finishLipSync()` closes it when the audio ends.
// `isSpeaking()` therefore covers the whole utterance INCLUDING clause gaps,
// which is exactly what stops the bed pumping back up between clauses, and it
// is derived from playback, not from a fixed "duck for 4 s" timeout.
//
// Every guard is eager on attack and smooth on release:
//   idle → speaking : jump to BGM_DUCK_FACTOR on the next poll (≤100 ms), and
//                     `duckLibraryBed()` at the speech-start call site makes
//                     the first line instant.
//   speaking → idle : close 40% of the remaining gap per poll (≈1 s), so the
//                     music swells back rather than clicking.
//
// The module is deliberately tiny: subscribers are the mixing engines
// (lib/music.ts for band/piano/beds, lib/sfx.ts for the ambient scene). The
// poll interval only exists while at least one engine is subscribed, so an app
// with no background sound does no work at all.

import { isSpeaking } from './speech';
import {
  BGM_DUCK_FACTOR,
  BGM_DUCK_POLL_MS,
  BGM_DUCK_RELEASE_RATE,
} from './bgm-mix';

type DuckListener = (factor: number) => void;

const listeners = new Set<DuckListener>();
let factor = 1;
let timer: ReturnType<typeof setInterval> | null = null;

/** Current shared duck factor: 1 idle, {@link BGM_DUCK_FACTOR} while speaking. */
export function currentBgmDuckFactor(): number {
  return factor;
}

function notify(): void {
  for (const cb of [...listeners]) {
    try { cb(factor); } catch { /* one sink must not break the others */ }
  }
}

function setFactor(next: number): void {
  if (Math.abs(next - factor) < 1e-4) return;
  factor = next;
  notify();
}

function tick(): void {
  const want = isSpeaking() ? BGM_DUCK_FACTOR : 1;
  if (want < factor) {
    // Attack — the voice is starting; get out of its way in this poll.
    setFactor(want);
    return;
  }
  if (factor >= 1) return;
  const next = factor + (1 - factor) * BGM_DUCK_RELEASE_RATE;
  setFactor(next > 0.995 ? 1 : next);
}

/** Evaluate the signal now and return the factor (used when a sink starts). */
export function syncBgmDuck(): number {
  setFactor(isSpeaking() ? BGM_DUCK_FACTOR : 1);
  return factor;
}

function ensureTimer(): void {
  if (timer !== null || typeof setInterval !== 'function') return;
  timer = setInterval(tick, BGM_DUCK_POLL_MS);
}

function stopTimerIfIdle(): void {
  if (listeners.size > 0 || timer === null) return;
  clearInterval(timer);
  timer = null;
}

/**
 * Register a sink. The caller should read {@link currentBgmDuckFactor} right
 * after (or call {@link syncBgmDuck} before its first gain write) so a bed that
 * starts mid-sentence opens already ducked.
 */
export function subscribeBgmDuck(cb: DuckListener): () => void {
  listeners.add(cb);
  ensureTimer();
  return () => {
    listeners.delete(cb);
    stopTimerIfIdle();
  };
}

/** Immediate duck — used by the speech-start call site for zero-latency attack. */
export function requestBgmDuck(): void {
  setFactor(BGM_DUCK_FACTOR);
}

/** Immediate release — speech was cut (interrupt / stop) rather than ended. */
export function releaseBgmDuck(): void {
  setFactor(1);
}

/** Vitest: drop every subscription and the poll loop between cases. */
export function resetBgmDuckForTests(): void {
  listeners.clear();
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
  factor = 1;
}
