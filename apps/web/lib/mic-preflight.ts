'use client';
import { listenSupported } from './listen';
import type { MicOutcome } from './entry-gate';
import { releaseMicCaptureNow, waitForVadRelease } from './vad';
import { classifyMicError, micEnvIssue, type MicIssue } from './mic-recovery';
import { beginCapture, requestCaptureStream } from './voice-session';

/** A probe result that keeps the failure reason instead of throwing it away. */
export interface MicProbe {
  outcome: MicOutcome;
  /** null when the mic opened; otherwise why it did not */
  issue: MicIssue | null;
  /** DOMException name from getUserMedia, for logs/tests */
  errorName: string;
}

/**
 * One capture request at a time. The gate asks on the sound test AND again on
 * Enter; two overlapping getUserMedia calls on a phone are a `NotReadableError`
 * on the second one, which used to clear the session grant and leave chat with
 * no mic to auto-open. Sharing the in-flight probe is the honest merge.
 */
let inFlightProbe: Promise<MicProbe> | null = null;

/**
 * Lightweight getUserMedia probe — stop tracks immediately. Call only from a
 * user gesture. Never throws and never caches: a failure is classified so the
 * UI can explain it and re-probe on the next tap.
 */
export function probeMic(): Promise<MicProbe> {
  if (inFlightProbe) return inFlightProbe;
  let run: Promise<MicProbe>;
  run = runProbe().finally(() => {
    if (inFlightProbe === run) inFlightProbe = null;
  });
  inFlightProbe = run;
  return run;
}

async function runProbe(): Promise<MicProbe> {
  // Re-checked on EVERY call (not once on mount): a page that started in a
  // non-secure context, or a permission changed in Settings, recovers here.
  const env = micEnvIssue();
  if (env) return { outcome: 'unsupported', issue: env, errorName: '' };
  if (!listenSupported()) return { outcome: 'unsupported', issue: 'no-speech-api', errorName: '' };
  // The ONE capture slot (lib/voice-session.ts). A recognizer session, a
  // recorder turn or a VAD already holding the device means this probe must
  // not open a second stream — report `busy` and stay tappable.
  const lease = beginCapture('probe', 'mic-preflight');
  if (!lease) return { outcome: 'denied', issue: 'busy', errorName: 'CaptureConflict' };
  try {
    const stream = await requestCaptureStream(lease);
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
  } finally {
    // Release before the caller starts anything else (the speech self-test,
    // the chat recognizer, the recorder). A lease held across that hand-off is
    // what made the second capture fail on the phone.
    lease.release();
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
  // Stop the previous Silero stream IN THIS TASK, then start getUserMedia in
  // the same task. The call still belongs to the click (an await first dropped
  // Safari's activation), but no second capture client is left open on a
  // device that only allows one — which surfaced as DeviceInUse / the
  // recognizer's `audio-capture`, i.e. "the mic turned off and will not
  // come back".
  const released = releaseMicCaptureNow();
  const first = probeMic();
  await released;
  const result = await first;
  if (result.issue !== 'busy') return result;
  // NotReadableError: the old track was still closing. One teardown + retry —
  // never show a leaked stream as a permission denial or a dead button.
  releaseMicCaptureNow();
  await waitForVadRelease();
  const retry = await probeMic();
  // If the retry itself was refused for lacking activation (Safari), keep the
  // honest "busy" reason instead of blaming the site permission.
  if (retry.issue === 'denied') return result;
  return retry;
}
