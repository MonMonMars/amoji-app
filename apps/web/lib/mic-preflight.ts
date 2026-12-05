'use client';
import { listenSupported } from './listen';
import type { MicOutcome } from './entry-gate';
import { waitForVadRelease } from './vad';
import { classifyMicError, micEnvIssue, type MicIssue } from './mic-recovery';

/** A probe result that keeps the failure reason instead of throwing it away. */
export interface MicProbe {
  outcome: MicOutcome;
  /** null when the mic opened; otherwise why it did not */
  issue: MicIssue | null;
  /** DOMException name from getUserMedia, for logs/tests */
  errorName: string;
}

/**
 * Lightweight getUserMedia probe — stop tracks immediately. Call only from a
 * user gesture. Never throws and never caches: a failure is classified so the
 * UI can explain it and re-probe on the next tap.
 */
export async function probeMic(): Promise<MicProbe> {
  // Re-checked on EVERY call (not once on mount): a page that started in a
  // non-secure context, or a permission changed in Settings, recovers here.
  const env = micEnvIssue();
  if (env) return { outcome: 'unsupported', issue: env, errorName: '' };
  if (!listenSupported()) return { outcome: 'unsupported', issue: 'no-speech-api', errorName: '' };
  const md = navigator.mediaDevices;
  try {
    const stream = await md.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    stream.getTracks().forEach((track) => {
      try { track.stop(); } catch { /* ignore */ }
    });
    return { outcome: 'granted', issue: null, errorName: '' };
  } catch (err) {
    return {
      outcome: 'denied',
      issue: classifyMicError(err),
      errorName: (err as { name?: string } | null)?.name ?? '',
    };
  }
}

/** Back-compat: the gate / Settings only need the outcome. */
export async function requestMic(): Promise<MicOutcome> {
  return (await probeMic()).outcome;
}

/**
 * Re-acquire + release the mic inside a click so chat voice mode can start
 * again after the user turned it off (stale tracks / play-and-record latch).
 * Returns the classified probe so the caller can explain a failure and stay
 * retryable — never a bare "denied" that looks like a dead button.
 */
export async function reacquireMicForVoiceMode(): Promise<MicProbe> {
  // Start getUserMedia in this turn so iPhone keeps the tap gesture.
  // Awaiting VAD destroy first (~80ms) dropped Safari's activation and
  // the button returned denied with no prompt.
  const probe = probeMic();
  await waitForVadRelease();
  return probe;
}
