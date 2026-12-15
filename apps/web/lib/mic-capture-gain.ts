'use client';
/**
 * J-154 — LINEAR GAIN INTO THE MediaRecorder INPUT.
 *
 * Owner phone trace (live `.464`, still the shape on `.469`):
 *   `peak:0.012 · voiced:6/13 · unit:lalala`
 *
 * J-151 peak-normalised AFTER encode by decoding the blob (`peakNormalizeBlob`).
 * On iOS Safari, MediaRecorder AAC/mp4 is commonly a fragmented container that
 * `decodeAudioData` rejects — the helper fail-opens and Whisper still receives
 * near-silence. Research Rank 5 + the owner brief: if client gain never reaches
 * MediaRecorder, fix THAT. This module puts a GainNode on the shared, gesture-
 * unlocked graph and hands MediaRecorder the destination stream.
 *
 * VAD / analyser MUST stay on the raw mic stream (relative floor + echo bar).
 * Only the bytes that leave the device are gained.
 *
 * Does NOT raise `MIC_SILENCE_RMS` (M-1). Does NOT claim the mic is fixed.
 */

import { createDefaultAudioContext } from './audio-output';
import { sttPeakGainFactor } from './speech-to-text';

/**
 * Hard cap on live capture gain. Owner quiet peak 0.012 × 48 ≈ 0.576 (−4.8 dBFS)
 * — enough for Whisper without slamming a slightly-louder onset into full scale.
 */
export const MIC_CAPTURE_GAIN_MAX = 48;

/** Linear gain for a measured (analyser) peak, or 1 when no boost is needed. */
export function captureGainForPeak(peak: number): number {
  const factor = sttPeakGainFactor(peak);
  if (factor === null) return 1;
  if (!Number.isFinite(factor) || factor <= 1) return 1;
  return Math.min(MIC_CAPTURE_GAIN_MAX, factor);
}

export interface GainedRecordTap {
  /** Stream MediaRecorder must record — already through the GainNode. */
  stream: MediaStream;
  /** Current linear gain (≥ 1). */
  gain(): number;
  /** Recompute gain from a fresh analyser peak (speech-start / first voiced). */
  setGainFromPeak(peak: number): number;
  /** Disconnect only our branch of the shared graph. Idempotent. */
  disconnect(): void;
}

/**
 * Tap a raw getUserMedia stream into a gained MediaStreamDestination.
 * Returns null when Web Audio is unavailable — callers keep recording the raw
 * stream and rely on J-151 post-hoc normalise (desktop).
 */
export function createGainedRecordTap(raw: MediaStream): GainedRecordTap | null {
  if (!raw) return null;
  try {
    const ctx = createDefaultAudioContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      try { void ctx.resume(); } catch { /* decided by caller */ }
    }
    const source = ctx.createMediaStreamSource(raw);
    const gainNode = ctx.createGain();
    gainNode.gain.value = 1;
    const dest = ctx.createMediaStreamDestination();
    source.connect(gainNode);
    gainNode.connect(dest);

    let current = 1;
    let dead = false;

    return {
      stream: dest.stream,
      gain: () => current,
      setGainFromPeak(peak: number) {
        if (dead) return current;
        const next = captureGainForPeak(peak);
        current = next;
        try { gainNode.gain.value = next; } catch { /* ignore */ }
        return next;
      },
      disconnect() {
        if (dead) return;
        dead = true;
        try { gainNode.gain.value = 1; } catch { /* ignore */ }
        try { source.disconnect(); } catch { /* ignore */ }
        try { gainNode.disconnect(); } catch { /* ignore */ }
        try {
          dest.stream.getTracks().forEach((t) => {
            try { t.stop(); } catch { /* ignore */ }
          });
        } catch { /* ignore */ }
      },
    };
  } catch {
    return null;
  }
}
