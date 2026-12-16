'use client';
/**
 * J-154 / J-155 / J-156 — LINEAR GAIN INTO THE BYTES WHISPER RECEIVES.
 *
 * J-154 put a GainNode → MediaStreamDestination in front of MediaRecorder.
 * That failed on the owner's iPhone Safari after `.470` went live:
 *
 *   1. `mic-always-on` / partials reported `analyserPeak × theoreticalGain` as
 *      `peak:` (~0.012 × 48 ≈ 0.576). That inflated hint made
 *      `peakNormalizeBlob` skip (`sttPeakGainFactor` returns null above −12 dBFS),
 *      so J-151 could not rescue quiet AAC when the destination path was wrong.
 *   2. MediaRecorder on a MediaStreamDestination is not a reliable STT path on
 *      iOS Safari (AAC still opaque; destination may be silent while the
 *      analyser on the raw mic still moves). Theory gain ≠ encoded bytes.
 *
 * J-155: STT owner is PCM via ScriptProcessor → WAV with a measured peak.
 * MediaRecorder watches the RAW mic for proof only.
 *
 * J-156 (this file, after `.473` still unproven on phone): two remaining holes
 * that both collapse to the quiet AAC fallback (`peak:0.012`):
 *
 *   1. `mute.gain = 0` → WebKit can skip a fully-silent ScriptProcessor graph,
 *      so `onaudioprocess` never fires → `takeWav()` empty → AAC.
 *   2. `void ctx.resume()` then immediate `state !== 'running'` refuse — resume
 *      is async on iOS; tap path (`mic-session`) never waited, so the tap was
 *      often null outside the always-on's analyser wait.
 *
 * Fix: keep-alive gain (not zero), multiply gain in JS when buffering, and
 * `createGainedRecordTapWhenReady` awaits resume + short poll before building.
 *
 * Does NOT raise `MIC_SILENCE_RMS` (M-1). Does NOT claim the mic is fixed.
 */

import { createDefaultAudioContext } from './audio-output';
import { encodeMonoPcm16Wav, sttPeakGainFactor } from './speech-to-text';

/**
 * Hard cap on live capture gain. Owner quiet peak 0.012 × 48 ≈ 0.576 (−4.8 dBFS)
 * — enough for Whisper without slamming a slightly-louder onset into full scale.
 */
export const MIC_CAPTURE_GAIN_MAX = 48;

/**
 * Non-zero keep-alive into `AudioContext.destination` so WebKit still schedules
 * ScriptProcessor callbacks. Near silence to the speakers; not a volume control.
 */
export const MIC_PCM_KEEPALIVE_GAIN = 1e-4;

/** Tries / delay for awaiting a gesture-unlocked shared context. */
export const MIC_PCM_RESUME_TRIES = 6;
export const MIC_PCM_RESUME_MS = 50;

/** Linear gain for a measured (analyser) peak, or 1 when no boost is needed. */
export function captureGainForPeak(peak: number): number {
  const factor = sttPeakGainFactor(peak);
  if (factor === null) return 1;
  if (!Number.isFinite(factor) || factor <= 1) return 1;
  return Math.min(MIC_CAPTURE_GAIN_MAX, factor);
}

export type PcmWavTake = {
  blob: Blob;
  /** True peak of the gained PCM that went into the WAV (0…1). */
  peak: number;
  rms: number;
  frames: number;
  sampleRate: number;
  gain: number;
};

export interface GainedRecordTap {
  /**
   * Stream for MediaRecorder **proof / fallback only** — the RAW mic.
   * Never a MediaStreamDestination. STT must prefer `takeWav()` / `peekWav()`.
   */
  stream: MediaStream;
  /** Current linear gain (≥ 1). */
  gain(): number;
  /** Recompute gain from a fresh analyser peak (speech-start / first voiced). */
  setGainFromPeak(peak: number): number;
  /** Drop buffered PCM (new segment / new turn). */
  clearPcm(): void;
  /** Frames currently buffered (gained). */
  pcmFrames(): number;
  /** Encode current buffer as WAV without clearing (partials). */
  peekWav(): PcmWavTake | null;
  /** Encode + clear. Prefer this blob for Whisper. */
  takeWav(): PcmWavTake | null;
  /** Disconnect only our branch of the shared graph. Idempotent. */
  disconnect(): void;
}

type ScriptProcessorLike = AudioNode & {
  onaudioprocess: ((ev: {
    inputBuffer: { getChannelData: (ch: number) => Float32Array; length: number };
  }) => void) | null;
};

function encodeFromChunks(
  chunks: Float32Array[],
  sampleRate: number,
  gain: number,
): PcmWavTake | null {
  let frames = 0;
  for (const c of chunks) frames += c.length;
  if (frames <= 0) return null;
  const mono = new Float32Array(frames);
  let o = 0;
  for (const c of chunks) {
    mono.set(c, o);
    o += c.length;
  }
  let peak = 0;
  let sumSq = 0;
  for (let i = 0; i < frames; i += 1) {
    const abs = Math.abs(mono[i]!);
    if (abs > peak) peak = abs;
    sumSq += abs * abs;
  }
  const rms = Math.sqrt(sumSq / frames);
  return {
    blob: encodeMonoPcm16Wav(mono, sampleRate),
    peak: Math.min(1, peak),
    rms: Math.min(1, rms),
    frames,
    sampleRate,
    gain,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Resume the shared default context and wait a short beat for `running`.
 * Mirrors the always-on analyser wait (J-138): iOS flips state a tick after
 * `resume()` resolves.
 */
export async function awaitSharedAudioRunning(
  tries: number = MIC_PCM_RESUME_TRIES,
  ms: number = MIC_PCM_RESUME_MS,
): Promise<AudioContext | null> {
  const ctx = createDefaultAudioContext();
  if (!ctx) return null;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      /* decided by state poll */
    }
  }
  for (let i = 0; i < tries; i += 1) {
    if (ctx.state === 'running') return ctx;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        /* keep polling */
      }
    }
    await sleep(ms);
  }
  return ctx.state === 'running' ? ctx : null;
}

/**
 * Tap a raw getUserMedia stream into a gained PCM buffer for STT.
 * Returns null when Web Audio / ScriptProcessor is unavailable — callers keep
 * MediaRecorder on the raw stream and rely on J-151 post-hoc normalise
 * (desktop decode-ok).
 *
 * Prefer `createGainedRecordTapWhenReady` from async call sites: this sync
 * form still refuses a non-running context (no fake tap).
 */
export function createGainedRecordTap(raw: MediaStream): GainedRecordTap | null {
  if (!raw) return null;
  try {
    const ctx = createDefaultAudioContext();
    if (!ctx) return null;
    // Do NOT void-resume-and-hope: callers that need resume must use
    // `createGainedRecordTapWhenReady`. A suspended graph yields a ScriptProcessor
    // that never fires — refuse rather than ship quiet AAC under a null WAV.
    if (ctx.state !== 'running') return null;

    const createProc = (
      ctx as AudioContext & {
        createScriptProcessor?: (bs: number, i: number, o: number) => ScriptProcessorLike;
      }
    ).createScriptProcessor;
    if (typeof createProc !== 'function') return null;

    const source = ctx.createMediaStreamSource(raw);
    // Gain is applied in JS when buffering (honest measured peak). The Web
    // Audio GainNode only keeps the graph schedulable into destination.
    const processor = createProc.call(ctx, 4096, 1, 1);
    const keepAlive = ctx.createGain();
    keepAlive.gain.value = MIC_PCM_KEEPALIVE_GAIN;

    source.connect(processor);
    processor.connect(keepAlive);
    keepAlive.connect(ctx.destination);

    let current = 1;
    let dead = false;
    let capturing = false;
    const chunks: Float32Array[] = [];

    processor.onaudioprocess = (ev) => {
      if (dead || !capturing) return;
      try {
        const input = ev.inputBuffer.getChannelData(0);
        const g = current;
        if (g === 1) {
          chunks.push(new Float32Array(input));
          return;
        }
        const out = new Float32Array(input.length);
        for (let i = 0; i < input.length; i += 1) {
          out[i] = input[i]! * g;
        }
        chunks.push(out);
      } catch { /* ignore one bad block */ }
    };

    return {
      stream: raw,
      gain: () => current,
      setGainFromPeak(peak: number) {
        if (dead) return current;
        current = captureGainForPeak(peak);
        return current;
      },
      clearPcm() {
        chunks.length = 0;
        capturing = true;
      },
      pcmFrames() {
        let n = 0;
        for (const c of chunks) n += c.length;
        return n;
      },
      peekWav() {
        if (dead) return null;
        return encodeFromChunks(chunks, ctx.sampleRate || 48_000, current);
      },
      takeWav() {
        if (dead) return null;
        const out = encodeFromChunks(chunks, ctx.sampleRate || 48_000, current);
        chunks.length = 0;
        capturing = false;
        return out;
      },
      disconnect() {
        if (dead) return;
        dead = true;
        capturing = false;
        chunks.length = 0;
        try { processor.onaudioprocess = null; } catch { /* ignore */ }
        try { source.disconnect(); } catch { /* ignore */ }
        try { processor.disconnect(); } catch { /* ignore */ }
        try { keepAlive.disconnect(); } catch { /* ignore */ }
      },
    };
  } catch {
    return null;
  }
}

/**
 * Await a running shared AudioContext, then build the PCM tap.
 * Use from always-on `start` and mic-session `onStream` (post-getUserMedia).
 */
export async function createGainedRecordTapWhenReady(
  raw: MediaStream,
): Promise<GainedRecordTap | null> {
  if (!raw) return null;
  const ctx = await awaitSharedAudioRunning();
  if (!ctx) return null;
  return createGainedRecordTap(raw);
}
