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
 */

import { DEFAULT_TTS_PROXY, getTtsProxy } from './edge-tts';

/** Path on the worker. Kept in one place; the worker source asserts the same. */
export const STT_PATH = '/stt';

/** Hard cap on the upload. A 20 s mono mp4 is ~200 KB; 4 MB is generous. */
export const STT_MAX_BYTES = 4 * 1024 * 1024;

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

export type SttResult = { ok: true; text: string } | { ok: false; error: SttError };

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
    text?: unknown;
    transcript?: unknown;
    result?: { text?: unknown };
    data?: { text?: unknown };
  };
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
}

/**
 * Send one recording and return its transcript. Never throws: every failure is
 * a typed `error` so the caller can say something true.
 */
export async function transcribeAudio(
  blob: Blob,
  opts: TranscribeOptions = {},
): Promise<SttResult> {
  if (!blob || blob.size === 0) return { ok: false, error: 'empty' };
  if (blob.size > STT_MAX_BYTES) return { ok: false, error: 'too-long' };

  const doFetch = opts.fetchImpl ?? (typeof fetch === 'function' ? fetch : null);
  if (!doFetch) return { ok: false, error: 'network' };

  const base = opts.endpoint ?? sttEndpoint();
  const url = `${base}${base.includes('?') ? '&' : '?'}lang=${encodeURIComponent(languageHint(opts.lang))}`;
  const timeoutMs = opts.timeoutMs ?? 20_000;

  let controller: AbortController | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    controller = typeof AbortController === 'function' ? new AbortController() : null;
    if (controller) {
      timer = setTimeout(() => {
        try { controller?.abort(); } catch { /* ignore */ }
      }, timeoutMs);
    }
    const res = await doFetch(url, {
      method: 'POST',
      // The recorded mime is the true one (audio/mp4 on Safari, webm on
      // Chrome); a hard-coded type makes the worker's Whisper decoder fail.
      headers: { 'Content-Type': blob.type || 'audio/mp4', Accept: 'application/json' },
      body: blob,
      signal: controller?.signal,
    });
    if (!res.ok) {
      // A worker without the speech route answers 404/405/501; Cloudflare's
      // "no worker" answer is 530. Those are configuration, not a bad line.
      if (res.status === 404 || res.status === 405 || res.status === 501 || res.status === 530) {
        return { ok: false, error: 'no-service' };
      }
      return { ok: false, error: 'rejected' };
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
    if (!text) return { ok: false, error: 'empty' };
    return { ok: true, text };
  } catch (err) {
    const name = (err as { name?: string } | null | undefined)?.name ?? '';
    if (name === 'AbortError') return { ok: false, error: 'network' };
    return { ok: false, error: 'network' };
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
