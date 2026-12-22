'use client';
/**
 * Recorded audio → words, through our own Cloudflare Worker.
 *
 * WHY THIS EXISTS
 * ---------------
 * iPhone Safari cannot use the browser's speech recogniser for a continuous
 * chat session (see lib/audio-capability.ts), so the mic there records with
 * `MediaRecorder` and this module turns that recording into the user's line.
 *
 * The endpoint is the SAME free `amoji-voice` worker that already relays the
 * neural voice (`server/amoji-proxy`), on `/stt`. It answers with
 * `{ "text": "…" }` from Workers AI Whisper. Everything about the failure is
 * named: a worker that has not been deployed with the speech route (404/501)
 * is `no-service`, an unreachable network is `network`, a silent recording is
 * `empty`. The chat room renders the difference instead of dropping the turn.
 *
 * Nothing here invents a transcript. If the service does not answer, the user
 * is told, and typing stays available.
 *
 * J-145 — SILENCE BEFORE WHISPER
 * ------------------------------
 * Whisper invents YouTube subtitle credits on silence (「字幕志愿者 杨茜茜」
 * 「感谢观看」「有說話嗎?」). The Worker refuses those, but the cheapest
 * refusal is not asking at all: the app measures the segment's peak/RMS
 * (from the live analyser, or by decoding the blob) and sends
 * `X-Amoji-Audio-Peak` / `X-Amoji-Audio-Rms`. Below the Worker's floor the
 * answer is `no-speech` with no model call. Those numbers also land in the
 * mic trace so the next phone check answers "was there audio?" without him
 * guessing.
 *
 * J-151 — PEAK-NORMALISE QUIET CAPTURE BEFORE UPLOAD
 * -------------------------------------------------
 * Owner trace on live `.464`/`.465`: `peak:0.012` (~−38 dBFS) with
 * `voiced:6/13` → Whisper hears near-silence → `lalala` → reject. Research
 * (`docs/MIC_BEST_PRACTICE_RESEARCH.md` Rank 5 / §6.3): linear peak gain only
 * when the true peak is above the silence floor but quieter than −12 dBFS,
 * landing at −3 dBFS. Does **not** raise `MIC_SILENCE_RMS`. Does **not** claim
 * the mic is fixed — capture may still be quiet on the analyser; this only
 * restores a usable level on the bytes Whisper receives.
 *
 * J-155 — Gained PCM → WAV (`lib/mic-capture-gain.ts` takeWav) is the
 * primary iPhone STT path after J-154's MediaStreamDestination→MediaRecorder
 * failed on device. Keep this post-hoc path as the desktop / decode-ok belt:
 * Safari often cannot `decodeAudioData` MediaRecorder AAC and fail-opens.
 */

import { DEFAULT_TTS_PROXY, getTtsProxy } from './edge-tts';
import { sttRequestLang } from './stt-language';
import { restoreYueHeardCaption } from './yue-heard-caption';
import { preferSelectedScript } from './cjk-script';
import { recoverHeardTranscript } from './stt-heard-recovery';

/** Path on the worker. Kept in one place; the worker source asserts the same. */
export const STT_PATH = '/stt';

/** Hard cap on the upload. A 20 s mono mp4 is ~200 KB; 4 MB is generous. */
export const STT_MAX_BYTES = 4 * 1024 * 1024;

/**
 * Same floor the Worker uses (`STT_SILENCE_PEAK` in `server/amoji-proxy/worker.js`).
 * Kept here so a silent clip can short-circuit before the network hop when the
 * app already measured the peak.
 */
export const STT_SILENCE_PEAK = 0.006;

/**
 * Apply linear peak gain only when quieter than −12 dBFS (≈0.251).
 * Louder clips are left alone — they already clear the silence floor cleanly.
 */
export const STT_GAIN_APPLY_BELOW = 10 ** (-12 / 20);

/** Target true peak after gain: −3 dBFS (≈0.708). SoX practice is −1; −3 leaves AAC headroom. */
export const STT_GAIN_TARGET_PEAK = 10 ** (-3 / 20);

/**
 * Pure gain decision for tests and callers. Returns the linear multiplier, or
 * `null` when no gain should run (true silence, already loud enough, or bad peak).
 */
export function sttPeakGainFactor(peak: number): number | null {
  if (!Number.isFinite(peak) || peak <= 0) return null;
  // Never amplify a clip the silence gate already treats as empty.
  if (peak < STT_SILENCE_PEAK) return null;
  if (peak >= STT_GAIN_APPLY_BELOW) return null;
  const factor = STT_GAIN_TARGET_PEAK / peak;
  if (!Number.isFinite(factor) || factor <= 1) return null;
  return factor;
}

export type SttError =
  /** the worker has no `/stt` route (not deployed with speech) — actionable */
  | 'no-service'
  /** request never reached the service (offline, DNS, CORS) */
  | 'network'
  /** the service heard nothing it could transcribe */
  | 'empty'
  /** the recording was too large to send */
  | 'too-long'
  /** the service answered with a refusal (auth/quota/format) */
  | 'rejected';

export type SttLevels = {
  /** Peak sample / analyser frame in 0…1. */
  peak: number | null;
  /** RMS of the decoded buffer in 0…1, when measurable. */
  rms: number | null;
};

export type SttResult =
  | ({ ok: true; text: string } & Partial<SttLevels>)
  | ({ ok: false; error: SttError } & Partial<SttLevels>);

/**
 * Where transcriptions go.
 *
 * Precedence: an explicit `NEXT_PUBLIC_AMOJI_STT` (full URL) > the same relay
 * the voice tier already uses (a personal worker keeps both halves together)
 * > the bundled default worker. Never an empty string: a missing endpoint must
 * be reported by the request, not by a silent no-op.
 */
export function sttEndpoint(): string {
  const env = typeof process !== 'undefined' ? process.env?.NEXT_PUBLIC_AMOJI_STT : undefined;
  if (env && env.trim()) return env.trim();
  const proxy = getTtsProxy() ?? DEFAULT_TTS_PROXY;
  return `${proxy.replace(/\/+$/, '')}${STT_PATH}`;
}

/**
 * Pass the owner's selected UI language to `/stt`.
 *
 * J-180: this is a thin alias of `sttRequestLang` — one selected language,
 * one request token. Cantonese (`yue`) is sent as `yue`. The client paints
 * the returned transcript unchanged — no Mandarin rewrite, no S2T.
 */
export function languageHint(lang: string | undefined): string {
  return sttRequestLang(lang);
}

/** Pull `text` out of the shapes a relay may answer with. */
export function transcriptFromJson(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  const v = value as {
    error?: unknown;
    text?: unknown;
    transcript?: unknown;
    result?: { text?: unknown };
    data?: { text?: unknown };
  };
  // Worker's honest silence answer: `{ error: 'no-speech', text: '' }`.
  if (typeof v.error === 'string' && v.error && v.error !== 'ok') return '';
  const candidates = [v.text, v.transcript, v.result?.text, v.data?.text];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) return c.trim();
  }
  return '';
}

export interface TranscribeOptions {
  lang?: string;
  /** Override the endpoint (tests / a self-hosted relay). */
  endpoint?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  /**
   * Peak already measured from the live analyser (0…1). Preferred over a
   * decode of the blob — AAC/Opus decode is slow and sometimes unavailable.
   */
  peak?: number | null;
  /** Optional RMS companion to `peak`. */
  rms?: number | null;
  /**
   * Skip the decode/gain hop. iPhone Safari jams if MediaRecorder AAC is
   * decoded before every `/stt` upload; ChatGPT/Grok send the captured clip
   * and paint the returned transcript. Non-Apple recorder finals may still
   * peak-normalise quiet-but-real audio (J-151).
   */
  skipNormalize?: boolean;
  /** Abort an in-flight partial when the segment closes or a newer partial starts. */
  signal?: AbortSignal;
}

function unitOrNull(value: number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.min(1, value);
}

/**
 * Decode a recorded blob and return peak + RMS. Best-effort: a browser that
 * cannot decode the mime (or a suspended AudioContext) returns nulls, and the
 * Worker falls back to its own WAV peak / text audit.
 */
export async function measureBlobLevels(blob: Blob): Promise<SttLevels> {
  if (!blob || blob.size === 0) return { peak: 0, rms: 0 };
  const g = globalThis as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const AC = typeof AudioContext !== 'undefined' ? AudioContext : g.webkitAudioContext ?? null;
  if (!AC) return { peak: null, rms: null };
  let ctx: AudioContext | null = null;
  try {
    ctx = new AC();
    const buffer = await blob.arrayBuffer();
    const audio = await new Promise<AudioBuffer>((resolve, reject) => {
      // Safari still prefers the callback form for some mime types.
      const ok = (decoded: AudioBuffer) => resolve(decoded);
      const fail = (err: unknown) => reject(err);
      try {
        const p = ctx!.decodeAudioData(buffer.slice(0), ok, fail) as Promise<AudioBuffer> | void;
        if (p && typeof (p as Promise<AudioBuffer>).then === 'function') {
          (p as Promise<AudioBuffer>).then(resolve, reject);
        }
      } catch (err) {
        reject(err);
      }
    });
    let peak = 0;
    let sumSq = 0;
    let n = 0;
    for (let c = 0; c < audio.numberOfChannels; c += 1) {
      const data = audio.getChannelData(c);
      for (let i = 0; i < data.length; i += 1) {
        const abs = Math.abs(data[i]!);
        if (abs > peak) peak = abs;
        sumSq += abs * abs;
        n += 1;
      }
    }
    const rms = n ? Math.sqrt(sumSq / n) : 0;
    return { peak, rms };
  } catch {
    return { peak: null, rms: null };
  } finally {
    try {
      await ctx?.close();
    } catch {
      /* ignore */
    }
  }
}

function levelsOf(peak: number | null, rms: number | null): SttLevels {
  return { peak, rms };
}

/**
 * Whisper's feature front-end runs at 16 kHz. Sending the raw 48 kHz capture
 * WAV made the iPhone upload 3× larger than the model needs (and left the
 * resample to the Worker). Downsample with a box average (anti-aliasing,
 * O(n), no Web Audio JIT) before encoding — same speech, one third the bytes.
 */
export const STT_UPLOAD_SAMPLE_RATE = 16_000;

export function downsamplePcmForWhisper(
  samples: Float32Array,
  sampleRate: number,
): { samples: Float32Array; sampleRate: number } {
  const from = Math.max(1, Math.floor(sampleRate) || STT_UPLOAD_SAMPLE_RATE);
  if (from <= STT_UPLOAD_SAMPLE_RATE) {
    return { samples, sampleRate: from };
  }
  if (samples.length === 0) {
    return { samples, sampleRate: STT_UPLOAD_SAMPLE_RATE };
  }
  const step = from / STT_UPLOAD_SAMPLE_RATE;
  const outLen = Math.max(1, Math.floor(samples.length / step));
  const out = new Float32Array(outLen);
  for (let j = 0; j < outLen; j += 1) {
    const start = j * step;
    const end = start + step;
    let sum = 0;
    let weight = 0;
    const first = Math.floor(start);
    const last = Math.min(samples.length - 1, Math.ceil(end) - 1);
    for (let k = first; k <= last; k += 1) {
      const w = Math.min(end, k + 1) - Math.max(start, k);
      if (w > 0) {
        sum += samples[k]! * w;
        weight += w;
      }
    }
    out[j] = weight > 0 ? sum / weight : 0;
  }
  return { samples: out, sampleRate: STT_UPLOAD_SAMPLE_RATE };
}

/** Encode mono float samples as 16-bit PCM WAV. Worker accepts `audio/wav`. */
export function encodeMonoPcm16Wav(samples: Float32Array, sampleRate: number): Blob {
  const sr = Math.max(1, Math.floor(sampleRate) || 16_000);
  const frames = samples.length;
  const dataBytes = frames * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const v = new DataView(buf);
  const wstr = (o: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) v.setUint8(o + i, s.charCodeAt(i));
  };
  wstr(0, 'RIFF');
  v.setUint32(4, 36 + dataBytes, true);
  wstr(8, 'WAVE');
  wstr(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  wstr(36, 'data');
  v.setUint32(40, dataBytes, true);
  let o = 44;
  for (let i = 0; i < frames; i += 1) {
    const x = Math.max(-1, Math.min(1, samples[i]!));
    v.setInt16(o, x < 0 ? Math.round(x * 0x8000) : Math.round(x * 0x7fff), true);
    o += 2;
  }
  return new Blob([buf], { type: 'audio/wav' });
}

export type PeakNormalizeResult = {
  blob: Blob;
  peak: number;
  rms: number;
  /** Linear gain applied (≥ 1). */
  gain: number;
  /** Peak before gain (what the analyser / raw decode saw). */
  rawPeak: number;
};

/**
 * Decode → linear peak gain → re-encode as WAV when the clip is quiet-but-real.
 * Fail-open: any decode/encode miss returns `null` and the caller uploads the
 * original blob unchanged. Never compresses or denoises.
 */
export async function peakNormalizeBlob(
  blob: Blob,
  declaredPeak?: number | null,
): Promise<PeakNormalizeResult | null> {
  if (!blob || blob.size === 0) return null;
  const hint = unitOrNull(declaredPeak);
  // Skip the decode when the declared peak already says "loud enough" or
  // "true silence" — both are common and the decode is the expensive bit.
  if (hint !== null) {
    const factorHint = sttPeakGainFactor(hint);
    if (factorHint === null) return null;
  }

  const g = globalThis as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  // Prefer the shared, gesture-unlocked context (J-154). A fresh `new
  // AudioContext()` on iOS is often born suspended and pairs poorly with
  // MediaRecorder AAC decode — which is exactly when this helper used to
  // fail-open and leave Whisper on peak≈0.012.
  let ctx: AudioContext | null = null;
  let owned = false;
  try {
    try {
      const { createDefaultAudioContext } = await import('./audio-output');
      ctx = createDefaultAudioContext();
      if (ctx?.state === 'suspended') {
        try { await ctx.resume(); } catch { /* continue; decode may still work */ }
      }
    } catch {
      ctx = null;
    }
    if (!ctx) {
      const AC = typeof AudioContext !== 'undefined' ? AudioContext : g.webkitAudioContext ?? null;
      if (!AC) return null;
      ctx = new AC();
      owned = true;
    }
    const buffer = await blob.arrayBuffer();
    const audio = await new Promise<AudioBuffer>((resolve, reject) => {
      const ok = (decoded: AudioBuffer) => resolve(decoded);
      const fail = (err: unknown) => reject(err);
      try {
        const p = ctx!.decodeAudioData(buffer.slice(0), ok, fail) as Promise<AudioBuffer> | void;
        if (p && typeof (p as Promise<AudioBuffer>).then === 'function') {
          (p as Promise<AudioBuffer>).then(resolve, reject);
        }
      } catch (err) {
        reject(err);
      }
    });

    // Downmix to mono by averaging channels (Safari mp4 is usually mono already).
    const frames = audio.length;
    const channels = Math.max(1, audio.numberOfChannels);
    const mono = new Float32Array(frames);
    for (let c = 0; c < channels; c += 1) {
      const data = audio.getChannelData(c);
      for (let i = 0; i < frames; i += 1) mono[i]! += data[i]! / channels;
    }

    let rawPeak = 0;
    let sumSq = 0;
    for (let i = 0; i < frames; i += 1) {
      const abs = Math.abs(mono[i]!);
      if (abs > rawPeak) rawPeak = abs;
      sumSq += abs * abs;
    }
    const rawRms = frames ? Math.sqrt(sumSq / frames) : 0;
    const factor = sttPeakGainFactor(rawPeak);
    if (factor === null) return null;

    for (let i = 0; i < frames; i += 1) {
      mono[i] = Math.max(-1, Math.min(1, mono[i]! * factor));
    }
    const peak = Math.min(1, rawPeak * factor);
    const rms = Math.min(1, rawRms * factor);
    const uploadPcm = downsamplePcmForWhisper(mono, audio.sampleRate);
    const out = encodeMonoPcm16Wav(uploadPcm.samples, uploadPcm.sampleRate);
    return { blob: out, peak, rms, gain: factor, rawPeak };
  } catch {
    return null;
  } finally {
    if (owned && ctx) {
      try {
        await ctx.close();
      } catch {
        /* ignore */
      }
    }
  }
}

/**
 * Send one recording and return its transcript. Never throws: every failure is
 * a typed `error` so the caller can say something true.
 */
export async function transcribeAudio(
  blob: Blob,
  opts: TranscribeOptions = {},
): Promise<SttResult> {
  if (!blob || blob.size === 0) return { ok: false, error: 'empty', peak: 0, rms: 0 };
  if (blob.size > STT_MAX_BYTES) return { ok: false, error: 'too-long', peak: null, rms: null };

  let peak = unitOrNull(opts.peak);
  let rms = unitOrNull(opts.rms);
  if (peak === null) {
    const measured = await measureBlobLevels(blob);
    peak = measured.peak;
    if (rms === null) rms = measured.rms;
  }

  // Local short-circuit: a measured silence never spends a Whisper call.
  if (peak !== null && peak < STT_SILENCE_PEAK) {
    return { ok: false, error: 'empty', ...levelsOf(peak, rms) };
  }

  // J-151: quiet-but-voiced capture (owner peak ≈ 0.012) → peak-normalise the
  // upload. Fail-open keeps the original mime + bytes when decode is unavailable.
  // iPhone partials skip this decode: three WAV hops per sentence jammed Safari.
  let upload = blob;
  if (!opts.skipNormalize) {
    const boosted = await peakNormalizeBlob(blob, peak);
    if (boosted) {
      upload = boosted.blob;
      peak = boosted.peak;
      rms = boosted.rms;
    }
  }

  const doFetch = opts.fetchImpl ?? (typeof fetch === 'function' ? fetch : null);
  if (!doFetch) return { ok: false, error: 'network', ...levelsOf(peak, rms) };

  const base = opts.endpoint ?? sttEndpoint();
  const url = `${base}${base.includes('?') ? '&' : '?'}lang=${encodeURIComponent(languageHint(opts.lang))}`;
  // J-199: cap the default upload wait at 12s — a hung /stt must not hold a
  // voice turn for 20s; the room surfaces a retry hint instead.
  const timeoutMs = opts.timeoutMs ?? 12_000;

  let controller: AbortController | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    controller = typeof AbortController === 'function' ? new AbortController() : null;
    if (opts.signal) {
      if (opts.signal.aborted) {
        try { controller?.abort(); } catch { /* ignore */ }
      } else {
        opts.signal.addEventListener('abort', () => {
          try { controller?.abort(); } catch { /* ignore */ }
        }, { once: true });
      }
    }
    if (controller) {
      timer = setTimeout(() => {
        try {
          controller?.abort();
        } catch {
          /* ignore */
        }
      }, timeoutMs);
    }
    const headers: Record<string, string> = {
      // Prefer the (possibly re-encoded) upload mime; fall back to the original
      // recorded type so Whisper still sees mp4/webm when gain did not run.
      'Content-Type': upload.type || blob.type || 'audio/mp4',
      Accept: 'application/json',
    };
    if (peak !== null) headers['X-Amoji-Audio-Peak'] = String(peak);
    if (rms !== null) headers['X-Amoji-Audio-Rms'] = String(rms);

    const res = await doFetch(url, {
      method: 'POST',
      headers,
      body: upload,
      signal: controller?.signal,
    });
    if (!res.ok) {
      // A worker without the speech route answers 404/405/501; Cloudflare's
      // "no worker" answer is 530. Those are configuration, not a bad line.
      if (res.status === 404 || res.status === 405 || res.status === 501 || res.status === 530) {
        return { ok: false, error: 'no-service', ...levelsOf(peak, rms) };
      }
      return { ok: false, error: 'rejected', ...levelsOf(peak, rms) };
    }
    const type = res.headers.get('content-type') ?? '';
    let text = '';
    if (type.includes('json')) {
      const body: unknown = await res.json().catch(() => null);
      text = transcriptFromJson(body);
    } else {
      const raw = await res.text().catch(() => '');
      // Accept a plain-text relay too, but strip anything that looks like an
      // error payload rather than sending it into the chat as the user.
      text = raw.trim().startsWith('{') ? transcriptFromJson(safeJson(raw)) : raw.trim();
    }
    if (!text) return { ok: false, error: 'empty', ...levelsOf(peak, rms) };
    // J-170 painted Whisper unchanged. J-189: Whisper `yue` translates
    // Cantonese into Mandarin, so restore the heard Cantonese caption.
    // J-199: repair known acoustic confusions (新歌→身高, 梁主力學→量子力學)
    // and an adjacent duplicate clause before the caption and model see it.
    const recovered = recoverHeardTranscript(restoreYueHeardCaption(text, opts.lang), opts.lang);
    // J-201: script only — when 繁體中文 / 廣東話 is selected, Whisper's
    // Simplified glyphs must display in Traditional (never translated).
    return { ok: true, text: preferSelectedScript(recovered, opts.lang), ...levelsOf(peak, rms) };
  } catch (err) {
    const name = (err as { name?: string } | null | undefined)?.name ?? '';
    if (name === 'AbortError') return { ok: false, error: 'network', ...levelsOf(peak, rms) };
    return { ok: false, error: 'network', ...levelsOf(peak, rms) };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
