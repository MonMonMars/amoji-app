'use client';
/**
 * J-159 / J-160 — ONE explicit PCM capture model for STT (Bible rule 16).
 * Owner scope: mobile **Safari and Chrome** (shared gained-PCM→WAV; not a
 * WebKit-only patch). PC Web Speech stays on its own path.
 *
 * History on this seam (do not re-ship):
 *   .467 peakNormalize after AAC blob (iOS decode fail-open)
 *   .470 GainNode → MediaStreamDestination → MediaRecorder (fake peak×gain)
 *   .473 ScriptProcessor → WAV, mute.gain=0 into destination
 *   .475 keep-alive GainNode + await running — STILL peak:0.012 on iPhone
 *   .476 AudioWorklet-first + ScriptProcessor writes outputBuffer
 *
 * Why .475 still fails (file:line on c7a5e9f1):
 *   `mic-capture-gain.ts` `onaudioprocess` only READs `inputBuffer` and never
 *   writes `outputBuffer`. ScriptProcessor output is therefore always zeros.
 *   `MIC_PCM_KEEPALIVE_GAIN` multiplies those zeros into `destination` — the
 *   graph is still fully silent. WebKit can skip silent ScriptProcessor
 *   callbacks → `takeWav()` empty → quiet MediaRecorder AAC (`peak:0.012`).
 *   Keep-alive gain on a mute path is not a keep-alive. Chromium keeps the
 *   same silent-graph risk if outputBuffer is never written.
 *
 * Why .476 still needs a follow-up (J-160) before phone proof:
 *   AudioWorklet `addModule` / `AudioWorkletNode` can SUCCEED while the
 *   processor never delivers PCM (Safari transferable postMessage quirks,
 *   empty inputs, graph not pulling). Callers then keep a dead worklet and
 *   never reach ScriptProcessor → empty `takeWav()` → quiet AAC again.
 *   Fix: prove frames arrive before returning a tap; on fail disconnect and
 *   fall back. Do not transfer PCM ArrayBuffers across the worklet port.
 *
 * Rewrite (this file): one model owns the STT bytes on WebKit and Chromium.
 *   - Backend preference: AudioWorklet → ScriptProcessor fallback
 *   - Liveness proof before arming either backend for STT
 *   - Graph sink: MediaStreamDestination (pulls quanta WITHOUT speakers /
 *     AEC loop). Never hand that stream to MediaRecorder (the .470 failure).
 *   - ScriptProcessor MUST write `outputBuffer` (zeros into the silent sink)
 *     so the process callback is scheduled.
 *   - Peak is measured from the same PCM that becomes the WAV.
 *   - MediaRecorder (mp4 Safari / webm Chrome) is proof/fallback only.
 *   - States: off | live | dead (unrepresentable as “armed but empty”).
 *
 * Does NOT raise `MIC_SILENCE_RMS` (M-1). Does NOT claim the mic is fixed.
 */

import { createDefaultAudioContext } from './audio-output';
import { downsamplePcmForWhisper, encodeMonoPcm16Wav, sttPeakGainFactor } from './speech-to-text';

/**
 * Hard cap on live capture gain. Owner quiet peak 0.012 × 48 ≈ 0.576 (−4.8 dBFS)
 * — enough for Whisper without slamming a slightly-louder onset into full scale.
 */
export const MIC_CAPTURE_GAIN_MAX = 48;

/**
 * Legacy name kept for tests/callers. No longer used as a GainNode into
 * `destination` — the keep-alive is “write outputBuffer + silent MSD sink”.
 */
export const MIC_PCM_KEEPALIVE_GAIN = 1e-4;

/** Tries / delay for awaiting a gesture-unlocked shared context. */
export const MIC_PCM_RESUME_TRIES = 6;
export const MIC_PCM_RESUME_MS = 50;

/**
 * How long a freshly-armed tap may sit without delivering any PCM frames
 * before we treat it as dead and fall back (worklet → script → null).
 * ScriptProcessor block is 4096 @ 48 kHz ≈ 85 ms — window must clear one block.
 */
export const MIC_PCM_PROOF_MS = 220;
export const MIC_PCM_PROOF_POLL_MS = 25;

/** Worklet processor name — must match the blob source below. */
export const MIC_PCM_WORKLET_NAME = 'amoji-mic-pcm-capture';

/** Linear gain for a measured (analyser) peak, or 1 when no boost is needed. */
export function captureGainForPeak(peak: number): number {
  const factor = sttPeakGainFactor(peak);
  if (factor === null) return 1;
  if (!Number.isFinite(factor) || factor <= 1) return 1;
  return Math.min(MIC_CAPTURE_GAIN_MAX, factor);
}

/**
 * Keep this much PCM before VAD speech-start (J-182).
 * VAD needs `VAD_START_FRAMES` (~300 ms) before a segment opens; wiping the
 * buffer at that moment dropped the first syllable (「你的身高」→「的身高」).
 */
export const MIC_PCM_PREROLL_MS = 500;

/** Loudest absolute sample in a chunk list (already gained). */
export function pcmChunksPeak(chunks: readonly Float32Array[]): number {
  let peak = 0;
  for (const c of chunks) {
    for (let i = 0; i < c.length; i += 1) {
      const abs = Math.abs(c[i]!);
      if (abs > peak) peak = abs;
    }
  }
  return peak;
}

/** Drop samples from the front until at most `ms` remain. Mutates `chunks`. */
export function trimPcmChunksToMs(
  chunks: Float32Array[],
  sampleRate: number,
  ms: number,
): void {
  const keep = Math.max(0, Math.round((sampleRate || 48_000) * Math.max(0, ms) / 1000));
  let total = 0;
  for (const c of chunks) total += c.length;
  if (total <= keep) return;
  let drop = total - keep;
  while (drop > 0 && chunks.length) {
    const first = chunks[0]!;
    if (first.length <= drop) {
      drop -= first.length;
      chunks.shift();
    } else {
      chunks[0] = first.subarray(drop);
      drop = 0;
    }
  }
}

function clampPcmChunk(samples: Float32Array): Float32Array {
  let over = false;
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i]!;
    if (v > 1 || v < -1) {
      over = true;
      break;
    }
  }
  if (!over) return samples;
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i]!;
    out[i] = v > 1 ? 1 : v < -1 ? -1 : v;
  }
  return out;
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

export type PcmCaptureBackend = 'worklet' | 'script';

export type PcmCapturePhase = 'off' | 'live' | 'dead';

export interface GainedRecordTap {
  /**
   * Stream for MediaRecorder **proof / fallback only** — the RAW mic.
   * Never a MediaStreamDestination. STT must prefer `takeWav()` / `peekWav()`.
   */
  stream: MediaStream;
  /** Which capture backend armed. */
  backend(): PcmCaptureBackend;
  /** Explicit lifecycle — `live` only while callbacks can fill PCM. */
  phase(): PcmCapturePhase;
  /** Current linear gain (≥ 1). */
  gain(): number;
  /** Recompute gain from a measured PCM peak (speech-start / first voiced). */
  setGainFromPeak(peak: number): number;
  /** Drop buffered PCM (proof / new turn). */
  clearPcm(): void;
  /**
   * Open a speech segment without wiping the preroll that already holds the
   * first syllable. Idle capture keeps a rolling `MIC_PCM_PREROLL_MS` window.
   */
  startSegment?(): void;
  /** Raw (pre-gain) peak of the buffered PCM, 0 when empty. */
  bufferedPeak?(): number;
  /** Frames currently buffered (gained). */
  pcmFrames(): number;
  /** Encode current buffer as WAV without clearing (partials). */
  peekWav(): PcmWavTake | null;
  /** Encode the segment, then return to the idle preroll window. */
  takeWav(): PcmWavTake | null;
  /** Disconnect only our branch of the shared graph. Idempotent. */
  disconnect(): void;
}

type ScriptProcessorLike = AudioNode & {
  onaudioprocess: ((ev: {
    inputBuffer: {
      getChannelData: (ch: number) => Float32Array;
      length: number;
    };
    outputBuffer: {
      getChannelData: (ch: number) => Float32Array;
      length: number;
      numberOfChannels: number;
    };
  }) => void) | null;
};

/** Exported for tests: raw PCM chunks → one gained WAV take (no live clip). */
export function encodePcmWavTake(
  chunks: Float32Array[],
  sampleRate: number,
): PcmWavTake | null {
  return encodeFromChunks(chunks, sampleRate);
}

function encodeFromChunks(
  chunks: Float32Array[],
  sampleRate: number,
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
  // J-197: the buffer holds RAW mic PCM. Gain is decided ONCE from the real
  // peak of the whole segment, at encode time — never live from a quiet
  // preroll window (that multiplied speech by up to 48× and hard-clipped it to
  // peak:1.000, which Whisper decoded as a repeated loop). Because the factor
  // comes from this segment's own peak, `peak × gain` lands at the −3 dBFS
  // target and can never exceed full scale; loud speech (≥ −12 dBFS) gets 1×.
  let rawPeak = 0;
  for (let i = 0; i < frames; i += 1) {
    const abs = Math.abs(mono[i]!);
    if (abs > rawPeak) rawPeak = abs;
  }
  const g = captureGainForPeak(rawPeak);
  if (g !== 1) {
    const input = mono;
    for (let i = 0; i < frames; i += 1) {
      const v = input[i]! * g;
      mono[i] = v > 1 ? 1 : v < -1 ? -1 : v;
    }
  }
  let peak = 0;
  let sumSq = 0;
  for (let i = 0; i < frames; i += 1) {
    // Clamp only here, after all gain limiting has settled (J-197).
    let v = mono[i]!;
    if (v > 1) v = 1;
    else if (v < -1) v = -1;
    mono[i] = v;
    const abs = Math.abs(v);
    if (abs > peak) peak = abs;
    sumSq += abs * abs;
  }
  const rms = Math.sqrt(sumSq / frames);
  // J-199: upload 16 kHz mono (Whisper's own rate) — 48 kHz → 16 kHz cuts the
  // POST body and Worker decode ~3× on iPhone without losing speech detail.
  const uploadPcm = downsamplePcmForWhisper(mono, sampleRate);
  return {
    blob: encodeMonoPcm16Wav(uploadPcm.samples, uploadPcm.sampleRate),
    peak: Math.min(1, peak),
    rms: Math.min(1, rms),
    frames,
    sampleRate: uploadPcm.sampleRate,
    gain: g,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Test-only override for `createGainedRecordTapWhenReady`. Phone-shaped
 * harnesses stub `AudioContext` / omit ScriptProcessor, so the real path
 * cannot prove PCM — without this inject every turn fails `pcm-dead` in CI
 * while the production Safari/Chrome path is unchanged.
 */
type CreateGainedRecordTapFactory = (
  raw: MediaStream,
) => Promise<GainedRecordTap | null> | GainedRecordTap | null;

let createGainedRecordTapForTests: CreateGainedRecordTapFactory | null = null;

/** Vitest only — production never calls this. */
export function __setCreateGainedRecordTapForTests(
  factory: CreateGainedRecordTapFactory | null,
): void {
  createGainedRecordTapForTests = factory;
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

/** Inline worklet — blob URL avoids GH Pages base-path module fetch issues. */
const MIC_PCM_WORKLET_SOURCE = `
class AmojiMicPcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._gain = 1;
    this._capturing = false;
    this._dead = false;
    this.port.onmessage = (ev) => {
      const msg = ev.data || {};
      if (msg.type === 'gain') this._gain = +msg.value || 1;
      else if (msg.type === 'clear') this._capturing = true;
      else if (msg.type === 'pause') this._capturing = false;
      else if (msg.type === 'die') this._dead = true;
    };
  }
  process(inputs, outputs) {
    const output = outputs[0];
    if (output) {
      for (let c = 0; c < output.length; c++) {
        const ch = output[c];
        if (ch) ch.fill(0);
      }
    }
    if (this._dead || !this._capturing) return true;
    const input = inputs[0] && inputs[0][0];
    if (!input || input.length === 0) return true;
    // J-197: send RAW PCM. Gain is decided once at WAV encode from the real
    // segment peak — live gain here hard-clipped speech to peak:1.000.
    const copy = new Float32Array(input.length);
    copy.set(input);
    // Do NOT transfer the buffer — Safari has historically delivered empty /
    // detached samples when the worklet port uses transferables. Structured
    // clone keeps a usable Float32Array on the main thread (Chrome + Safari).
    this.port.postMessage({ type: 'pcm', samples: copy });
    return true;
  }
}
registerProcessor('${MIC_PCM_WORKLET_NAME}', AmojiMicPcmCaptureProcessor);
`;

/** addModule is per-AudioContext — remember which ones already loaded. */
const workletReadyCtx = new WeakSet<AudioContext>();
const workletPending = new WeakMap<AudioContext, Promise<boolean>>();

async function ensureMicPcmWorklet(ctx: AudioContext): Promise<boolean> {
  const aw = ctx.audioWorklet;
  if (!aw || typeof aw.addModule !== 'function') return false;
  if (workletReadyCtx.has(ctx)) return true;
  const pending = workletPending.get(ctx);
  if (pending) return pending;
  const job = (async () => {
    const blob = new Blob([MIC_PCM_WORKLET_SOURCE], {
      type: 'application/javascript',
    });
    const url = URL.createObjectURL(blob);
    try {
      await aw.addModule(url);
      workletReadyCtx.add(ctx);
      return true;
    } catch {
      return false;
    } finally {
      workletPending.delete(ctx);
      try {
        URL.revokeObjectURL(url);
      } catch {
        /* ignore */
      }
    }
  })();
  workletPending.set(ctx, job);
  return job;
}

type TapHooks = {
  current: number;
  dead: boolean;
  capturing: boolean;
  /** True while a speech segment is accumulating the full utterance. */
  inSegment: boolean;
  phase: PcmCapturePhase;
  chunks: Float32Array[];
  sampleRate: number;
  backend: PcmCaptureBackend;
  onGain?: (g: number) => void;
  onClear?: () => void;
  onPause?: () => void;
  onDie?: () => void;
  disconnectGraph: () => void;
};

function buildTapApi(raw: MediaStream, h: TapHooks): GainedRecordTap {
  return {
    stream: raw,
    backend: () => h.backend,
    phase: () => h.phase,
    gain: () => h.current,
    setGainFromPeak(peak: number) {
      if (h.dead) return h.current;
      // J-197: remember the requested hint only; NEVER rescale already-buffered
      // PCM live. Buffered samples stay raw and one segment-peak gain is applied
      // in encodeFromChunks (no clipping to peak:1.000).
      h.current = captureGainForPeak(peak);
      try {
        h.onGain?.(h.current);
      } catch {
        /* ignore */
      }
      return h.current;
    },
    clearPcm() {
      h.chunks.length = 0;
      h.capturing = true;
      h.inSegment = false;
      if (!h.dead) h.phase = 'live';
      try {
        h.onClear?.();
      } catch {
        /* ignore */
      }
    },
    startSegment() {
      if (h.dead) return;
      h.capturing = true;
      h.inSegment = true;
      h.phase = 'live';
      try {
        h.onClear?.();
      } catch {
        /* ignore */
      }
    },
    bufferedPeak() {
      // Raw (pre-gain) peak: chunks are never pre-multiplied any more.
      return Math.min(1, pcmChunksPeak(h.chunks));
    },
    pcmFrames() {
      let n = 0;
      for (const c of h.chunks) n += c.length;
      return n;
    },
    peekWav() {
      if (h.dead) return null;
      return encodeFromChunks(h.chunks, h.sampleRate);
    },
    takeWav() {
      if (h.dead) return null;
      const out = encodeFromChunks(h.chunks, h.sampleRate);
      h.chunks.length = 0;
      h.inSegment = false;
      // Stay live: the next VAD start window (~300 ms) must already be in the
      // preroll. Pausing here dropped 「你」 on the following utterance too.
      h.capturing = true;
      h.current = 1;
      try {
        h.onGain?.(1);
      } catch {
        /* ignore */
      }
      return out;
    },
    disconnect() {
      if (h.dead) return;
      h.dead = true;
      h.capturing = false;
      h.phase = 'dead';
      h.chunks.length = 0;
      try {
        h.onDie?.();
      } catch {
        /* ignore */
      }
      try {
        h.disconnectGraph();
      } catch {
        /* ignore */
      }
    },
  };
}

/**
 * ScriptProcessor path: silent MediaStreamDestination sink + MUST write
 * outputBuffer (zeros). Never connect mic PCM to AudioContext.destination
 * (AEC / speaker bleed). Never MediaRecorder on the destination stream.
 */
function createScriptPcmTap(
  ctx: AudioContext,
  raw: MediaStream,
): GainedRecordTap | null {
  const createProc = (
    ctx as AudioContext & {
      createScriptProcessor?: (
        bs: number,
        i: number,
        o: number,
      ) => ScriptProcessorLike;
    }
  ).createScriptProcessor;
  if (typeof createProc !== 'function') return null;
  if (typeof ctx.createMediaStreamDestination !== 'function') return null;

  const source = ctx.createMediaStreamSource(raw);
  const processor = createProc.call(ctx, 4096, 1, 1);
  // Silent sink: keeps the graph rendering without speakers / AEC loop.
  // .470 used this stream for MediaRecorder — we never expose it.
  const sink = ctx.createMediaStreamDestination();

  source.connect(processor);
  processor.connect(sink);

    const hooks: TapHooks = {
    current: 1,
    dead: false,
    capturing: false,
    inSegment: false,
    phase: 'off',
    chunks: [],
    sampleRate: ctx.sampleRate || 48_000,
    backend: 'script',
    disconnectGraph() {
      try {
        processor.onaudioprocess = null;
      } catch {
        /* ignore */
      }
      try {
        source.disconnect();
      } catch {
        /* ignore */
      }
      try {
        processor.disconnect();
      } catch {
        /* ignore */
      }
      try {
        sink.disconnect();
      } catch {
        /* ignore */
      }
    },
  };

  processor.onaudioprocess = (ev) => {
    // Keep-alive that actually works: write outputBuffer so WebKit schedules
    // the next quantum. Zeros into MSD — no speaker path.
    try {
      const outChans = ev.outputBuffer.numberOfChannels;
      for (let c = 0; c < outChans; c += 1) {
        ev.outputBuffer.getChannelData(c).fill(0);
      }
    } catch {
      /* ignore */
    }
    if (hooks.dead || !hooks.capturing) return;
    try {
      const input = ev.inputBuffer.getChannelData(0);
      // J-197: ScriptProcessor also buffers RAW PCM; gain is applied once at
      // encode from the whole segment peak, so no live over-amplification.
      hooks.chunks.push(clampPcmChunk(new Float32Array(input)));
      if (!hooks.inSegment) {
        trimPcmChunksToMs(hooks.chunks, hooks.sampleRate, MIC_PCM_PREROLL_MS);
      }
    } catch {
      /* ignore one bad block */
    }
  };

  return buildTapApi(raw, hooks);
}

async function createWorkletPcmTap(
  ctx: AudioContext,
  raw: MediaStream,
): Promise<GainedRecordTap | null> {
  const ok = await ensureMicPcmWorklet(ctx);
  if (!ok) return null;
  if (typeof ctx.createMediaStreamDestination !== 'function') return null;

  let node: AudioWorkletNode;
  try {
    node = new AudioWorkletNode(ctx, MIC_PCM_WORKLET_NAME, {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [1],
      channelCount: 1,
    });
  } catch {
    return null;
  }

  const source = ctx.createMediaStreamSource(raw);
  const sink = ctx.createMediaStreamDestination();
  source.connect(node);
  node.connect(sink);

  const hooks: TapHooks = {
    current: 1,
    dead: false,
    capturing: false,
    inSegment: false,
    phase: 'off',
    chunks: [],
    sampleRate: ctx.sampleRate || 48_000,
    backend: 'worklet',
    onGain(g) {
      try {
        node.port.postMessage({ type: 'gain', value: g });
      } catch {
        /* ignore */
      }
    },
    onClear() {
      try {
        node.port.postMessage({ type: 'clear' });
      } catch {
        /* ignore */
      }
    },
    onPause() {
      try {
        node.port.postMessage({ type: 'pause' });
      } catch {
        /* ignore */
      }
    },
    onDie() {
      try {
        node.port.postMessage({ type: 'die' });
      } catch {
        /* ignore */
      }
    },
    disconnectGraph() {
      try {
        node.port.onmessage = null;
      } catch {
        /* ignore */
      }
      try {
        source.disconnect();
      } catch {
        /* ignore */
      }
      try {
        node.disconnect();
      } catch {
        /* ignore */
      }
      try {
        sink.disconnect();
      } catch {
        /* ignore */
      }
    },
  };

  node.port.onmessage = (ev) => {
    if (hooks.dead || !hooks.capturing) return;
    const msg = ev.data;
    if (!msg || msg.type !== 'pcm' || !(msg.samples instanceof Float32Array)) {
      return;
    }
    hooks.chunks.push(clampPcmChunk(msg.samples));
    if (!hooks.inSegment) {
      trimPcmChunksToMs(hooks.chunks, hooks.sampleRate, MIC_PCM_PREROLL_MS);
    }
  };

  return buildTapApi(raw, hooks);
}

/**
 * Sync ScriptProcessor tap. Prefer `createGainedRecordTapWhenReady` — that
 * path tries AudioWorklet first and awaits a running context.
 */
export function createGainedRecordTap(raw: MediaStream): GainedRecordTap | null {
  if (!raw) return null;
  try {
    const ctx = createDefaultAudioContext();
    if (!ctx) return null;
    if (ctx.state !== 'running') return null;
    return createScriptPcmTap(ctx, raw);
  } catch {
    return null;
  }
}

/**
 * Arm capturing briefly and require at least one PCM callback.
 * Zero-valued samples still count — we only prove the graph is pulling.
 */
export async function provePcmTapLive(
  tap: GainedRecordTap,
  proofMs: number = MIC_PCM_PROOF_MS,
  pollMs: number = MIC_PCM_PROOF_POLL_MS,
): Promise<boolean> {
  if (!tap || tap.phase() === 'dead') return false;
  try {
    tap.clearPcm();
  } catch {
    return false;
  }
  const deadline = Date.now() + Math.max(0, proofMs);
  while (Date.now() < deadline) {
    if (tap.pcmFrames() > 0) {
      try {
        tap.clearPcm();
      } catch {
        /* keep the proven tap */
      }
      return true;
    }
    await sleep(Math.max(1, pollMs));
  }
  if (tap.pcmFrames() > 0) {
    try {
      tap.clearPcm();
    } catch {
      /* keep the proven tap */
    }
    return true;
  }
  return false;
}

/**
 * Await a running shared AudioContext, prefer AudioWorklet PCM, else ScriptProcessor.
 * Each backend must prove PCM frames before it is returned — a node that
 * constructed but never callbacks is treated as dead (J-160).
 * Use from always-on `start` and mic-session `onStream` (post-getUserMedia).
 */
export async function createGainedRecordTapWhenReady(
  raw: MediaStream,
): Promise<GainedRecordTap | null> {
  if (!raw) return null;
  if (createGainedRecordTapForTests) {
    try {
      return await createGainedRecordTapForTests(raw);
    } catch {
      return null;
    }
  }
  const ctx = await awaitSharedAudioRunning();
  if (!ctx) return null;

  const tryBackend = async (
    make: () => GainedRecordTap | null | Promise<GainedRecordTap | null>,
  ): Promise<GainedRecordTap | null> => {
    let tap: GainedRecordTap | null = null;
    try {
      tap = await make();
    } catch {
      return null;
    }
    if (!tap) return null;
    const live = await provePcmTapLive(tap);
    if (live) return tap;
    try {
      tap.disconnect();
    } catch {
      /* ignore */
    }
    return null;
  };

  const worklet = await tryBackend(() => createWorkletPcmTap(ctx, raw));
  if (worklet) return worklet;
  return tryBackend(() => createScriptPcmTap(ctx, raw));
}
