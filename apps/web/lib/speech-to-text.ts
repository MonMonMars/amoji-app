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
 */

import { DEFAULT_TTS_PROXY, getTtsProxy } from './edge-tts';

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

function languageHint(lang: string | undefined): string {
  switch (lang) {
    case 'yue':
      return 'yue';
    case 'zh':
      return 'zh';
    case 'ja':
      return 'ja';
    case 'en':
      return 'en';
    default:
      return 'auto';
  }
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

  const doFetch = opts.fetchImpl ?? (typeof fetch === 'function' ? fetch : null);
  if (!doFetch) return { ok: false, error: 'network', ...levelsOf(peak, rms) };

  const base = opts.endpoint ?? sttEndpoint();
  const url = `${base}${base.includes('?') ? '&' : '?'}lang=${encodeURIComponent(languageHint(opts.lang))}`;
  const timeoutMs = opts.timeoutMs ?? 20_000;

  let controller: AbortController | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    controller = typeof AbortController === 'function' ? new AbortController() : null;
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
      // The recorded mime is the true one (audio/mp4 on Safari, webm on
      // Chrome); a hard-coded type makes the worker's Whisper decoder fail.
      'Content-Type': blob.type || 'audio/mp4',
      Accept: 'application/json',
    };
    if (peak !== null) headers['X-Amoji-Audio-Peak'] = String(peak);
    if (rms !== null) headers['X-Amoji-Audio-Rms'] = String(rms);

    const res = await doFetch(url, {
      method: 'POST',
      headers,
      body: blob,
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
    return { ok: true, text, ...levelsOf(peak, rms) };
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
