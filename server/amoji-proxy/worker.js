// Amoji proxy — ONE free Cloudflare Worker for every voice bridge.
//
// Route A — neural voice (edge-tts):  POST <any path> with an SSML body
//   → relays it through the Microsoft readaloud endpoint → audio/mpeg.
//   For phone networks that block the readaloud WebSocket (the original
//   "she's silent on my iPhone network" failure, r89): carriers see one
//   ordinary HTTPS POST, same as any API call. The app uses this route
//   automatically when a proxy URL is set (Settings → Voice → neural voice
//   proxy, localStorage 'amoji.ttsproxy.v1').
//
// Route B — ChatGPT voice (OpenAI):   POST /v1/audio/speech
//   → relays to api.openai.com, which refuses browser calls outright (CORS,
//   verified live 10/5). The app sends its usual
//   Authorization: Bearer <key> header and this worker forwards it VERBATIM
//   — the key never lives here, it stays in localStorage on your device.
//   Anyone who finds the worker URL can only relay requests carrying THEIR
//   OWN key at THEIR OWN cost. Only /v1/audio/speech is relayed, so the
//   worker cannot be repurposed as a general OpenAI relay.
//
// Route C — speech to text:          POST /stt   (raw audio body)
//   → the reason the iPhone can talk at all (2026-12-07 owner report:
//   "both voice and mic not working in my iphone safari, but both working in
//   my PC chrome"). Safari has no working Web Speech recogniser, so the app
//   records with MediaRecorder and posts the file here. With the `[ai]`
//   binding in wrangler.toml this is Workers AI Whisper — free tier, no key,
//   and the SAME worker URL the voice tier already uses. Without the binding
//   it relays to OpenAI /v1/audio/transcriptions using the caller's own
//   Authorization header (Route B's privacy model). Answers `{ "text": "…" }`
//   and 501 when neither is configured, which the app shows honestly.
//
// DEPLOY (free tier, no card, ~5 minutes — this is the ONLY worker you need):
//   1. Create a free Cloudflare account at https://dash.cloudflare.com
//   2. npm i -g wrangler && wrangler login
//   3. cd server/amoji-proxy && wrangler deploy
//   4. Copy the printed URL, then in the app:
//      - Settings → Voice → "Neural voice proxy": paste the URL as-is
//        (e.g. https://amoji.<you>.workers.dev/), Save, ▶ Test.
//        The SAME URL is used for /stt, so the phone mic needs no extra setup.
//      - Settings → Voice → "ChatGPT voice (OpenAI)" → proxy field: paste
//        https://amoji.<you>.workers.dev/v1/audio/speech, add your sk- key,
//        Save, ▶ Test.
//
// DIAGNOSE (no code change): POST with `?debug=1` (or set the Worker var
//   DEBUG=1 and run `wrangler tail`) to log the upstream handshake status,
//   every frame the readaloud socket delivers, and where `Path:turn.end`
//   lands. Silent on a normal request.
//
// COST: Cloudflare free tier is 100k requests/day — far beyond personal use.
// Route A's upstream (Microsoft readaloud) is the same free, keyless consumer
// endpoint the in-browser socket uses. Route B bills to YOUR OpenAI key as
// usual (gpt-4o-mini-tts ≈ US$0.015/min — a month of daily chats ≈ US$1).

import { EDGE_WS_HEADERS, edgeAudioPayload, edgeReadAloudUrl } from './edge-gec.js';
import { describeUpstreamFailure, repairVolume, sanitizeSsml, stripLeadingJunk } from './edge-ssml.js';

const OPENAI_SPEECH = '/v1/audio/speech';
const OPENAI_UPSTREAM = 'https://api.openai.com';
const STT_PATH = '/stt';
const OPENAI_TRANSCRIPTIONS = `${OPENAI_UPSTREAM}/v1/audio/transcriptions`;
/** Whisper models on Workers AI, best first. Both accept mp4/webm/wav bytes. */
const STT_MODELS = ['@cf/openai/whisper-large-v3-turbo', '@cf/openai/whisper'];
/** Matches STT_MAX_BYTES in apps/web/lib/speech-to-text.ts. */
const STT_MAX_BYTES = 4 * 1024 * 1024;
/**
 * NO TRANSCRIBER PROMPT — on purpose (owner report, 2026-12-13).
 *
 * 「Actually it is Llm illusion : 有說話嗎? 字幕志愿者 杨茜茜 感谢观看」
 *
 * An earlier revision biased Whisper with a Cantonese prompt. A prompt is a
 * strong output bias: handed a clip with no speech in it, the model will fill
 * the shape of the prompt rather than answer "nothing". Whisper is asked one
 * neutral question here (`language` only) and its answer is then audited by
 * `cleanTranscript`. Do not add `initial_prompt` / `prompt` back.
 */

/**
 * A clip quieter than this is silence, whatever the recogniser claims. The
 * app decodes the recorded blob and sends its peak in `X-Amoji-Audio-Peak`
 * (a Worker cannot decode AAC/Opus). For `audio/wav` the peak is measured from
 * the PCM here instead. Worst case (no header, compressed audio) Whisper is
 * still asked, and the text audit in `cleanTranscript` is the backstop.
 */
const STT_SILENCE_PEAK = 0.006;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, Authorization, X-Amoji-Audio-Peak, X-Amoji-Audio-Rms',
  // Lets the app (and curl) see whether the relay had to repair the body.
  'Access-Control-Expose-Headers':
    'X-Amoji-Ssml-Repaired, X-Amoji-Attempts, X-Amoji-Stt-Model, X-Amoji-Stt-Language, X-Amoji-Stt-Silent, X-Amoji-Stt-Filtered',
};

export default {
  /**
   * @param {Request} request
   * @param {{ EDGE_TTS_TOKEN?: string, DEBUG?: string }} [env]
   */
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'POST') {
      return new Response(
        'Amoji proxy — POST an SSML document for neural TTS, POST /v1/audio/speech with your own Authorization header for the ChatGPT voice, or POST recorded audio to /stt for a transcript.',
        { status: 405, headers: CORS },
      );
    }
    const url = new URL(request.url);
    if (url.pathname === OPENAI_SPEECH) return relayOpenAiSpeech(request);
    if (url.pathname === STT_PATH || url.pathname === `${STT_PATH}/`) return transcribe(request, env);
    const debug = env?.DEBUG === '1' || url.searchParams.get('debug') === '1';
    return relayNeuralTts(request, env, debug);
  },
};

// ---- Route B: OpenAI gpt-4o-mini-tts ---------------------------------------
async function relayOpenAiSpeech(request) {
  const auth = request.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) {
    return new Response('missing or malformed Authorization header', { status: 401, headers: CORS });
  }
  let upstream;
  try {
    upstream = await fetch(`${OPENAI_UPSTREAM}${OPENAI_SPEECH}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: auth },
      body: request.body,
    });
  } catch (err) {
    return new Response(String(err?.message ?? err), { status: 502, headers: CORS });
  }
  // Relay status + body. Error bodies pass through verbatim so the app's
  // probe can report "openai-tts-401: …" instead of a bare ✗, and a success
  // body is the audio/mpeg blob the tier feeds to <audio>.
  const contentType = upstream.headers.get('Content-Type') ?? 'application/octet-stream';
  return new Response(upstream.body, {
    status: upstream.status,
    headers: { ...CORS, 'Content-Type': contentType },
  });
}

// ---- Route C: recorded audio → text ---------------------------------------
/**
 * The phone's microphone path. The app posts the MediaRecorder file body
 * verbatim (`audio/mp4` from Safari, `audio/webm;codecs=opus` from Chrome)
 * with `?lang=en|yue|zh|ja|auto`.
 *
 * Keyless when the Worker has the `[ai]` binding (Workers AI Whisper) — the
 * deployment the owner gets for free. Without the binding the caller's own
 * OpenAI key is relayed instead, so an existing Route B setup keeps working.
 */
async function transcribe(request, env) {
  const rawLang = (new URL(request.url).searchParams.get('lang') ?? 'auto').toLowerCase();
  const lang = ['en', 'yue', 'zh', 'ja'].includes(rawLang) ? rawLang : null;
  const type = (request.headers.get('Content-Type') ?? '').split(';')[0].trim() || 'audio/mp4';

  let bytes;
  try {
    bytes = new Uint8Array(await request.arrayBuffer());
  } catch (err) {
    return json({ error: 'unreadable-body', detail: String(err?.message ?? err) }, 400);
  }
  if (!bytes.byteLength) return json({ error: 'empty-audio' }, 400);
  if (bytes.byteLength > STT_MAX_BYTES) return json({ error: 'audio-too-large' }, 413);

  // 0) NEVER ASK WHISPER ABOUT SILENCE. Whisper has no "nothing" answer: given
  //    an empty/near-empty clip it invent-boilerplate from YouTube credits.
  //    The client decodes the blob and declares its peak; a WAV can be read
  //    here. Below the floor the answer is `no-speech` WITHOUT a model call.
  const declaredPeak = headerUnit(request, 'X-Amoji-Audio-Peak');
  const measuredPeak = declaredPeak ?? pcmPeakOfWav(bytes, type);
  if (measuredPeak !== null && measuredPeak < STT_SILENCE_PEAK) {
    return json({ error: 'no-speech', text: '' }, 200, {
      'X-Amoji-Stt-Silent': '1',
      'X-Amoji-Audio-Peak': String(measuredPeak),
    });
  }

  // 1) Workers AI Whisper — keyless, free tier, the path the owner gets.
  if (env?.AI && typeof env.AI.run === 'function') {
    const audio = toBase64(bytes);
    for (const model of STT_MODELS) {
      let lastError = null;
      for (const attempt of sttAttempts(audio, lang)) {
        try {
          const out = await env.AI.run(model, attempt.input);
          const raw = rawTranscript(out);
          const text = cleanTranscript(out);
          if (text) {
            return json({ text, model }, 200, {
              'X-Amoji-Stt-Model': model,
              'X-Amoji-Stt-Language': attempt.mode,
            });
          }
          // A refusal object is not silence: try the next input shape rather
          // than telling the room it heard nothing.
          if (raw === null) {
            lastError = new Error(String(out?.error ?? 'model rejected the input'));
            console.error('stt attempt rejected', model, attempt.mode, lastError.message);
            continue;
          }
          // Heard nothing — or heard a known Whisper artifact, which is the
          // SAME fact. Do not ask a weaker model (or another input shape) the
          // same question: it will invent another credit line.
          return json({ error: 'no-speech', text: '' }, 200, {
            'X-Amoji-Stt-Model': model,
            'X-Amoji-Stt-Language': attempt.mode,
            ...(raw ? { 'X-Amoji-Stt-Filtered': '1' } : {}),
          });
        } catch (err) {
          lastError = err;
          console.error('stt attempt failed', model, attempt.mode, String(err?.message ?? err));
        }
      }
      if (model === STT_MODELS[STT_MODELS.length - 1]) {
        return json({ error: 'stt-failed', detail: String(lastError?.message ?? lastError) }, 502);
      }
    }
  }

  // 2) Relay to OpenAI with the caller's own key (never stored here).
  const auth = request.headers.get('Authorization') ?? '';
  if (auth.startsWith('Bearer ')) {
    const ext = type.includes('webm') ? 'webm' : type.includes('wav') ? 'wav' : 'mp4';
    const form = new FormData();
    form.append('file', new File([bytes], `speech.${ext}`, { type }));
    form.append('model', 'whisper-1');
    // NO `prompt` here either. whisper-1 has no Cantonese code in this relay,
    // J-154 / research: forcing Whisper `language: "yue"` collapses the
    // decoder (garbage / English / loops). Ask for `zh` on Cantonese turns —
    // never a Cantonese prompt (that made silence invent credits).
    if (lang === 'yue') form.append('language', 'zh');
    else if (lang) form.append('language', lang);
    form.append('response_format', 'json');
    try {
      const upstream = await fetch(OPENAI_TRANSCRIPTIONS, {
        method: 'POST',
        headers: { Authorization: auth },
        body: form,
      });
      const body = await upstream.text();
      if (!upstream.ok) {
        return json({ error: 'stt-upstream', status: upstream.status, detail: body.slice(0, 400) }, 502);
      }
      let raw = '';
      try {
        raw = String(JSON.parse(body)?.text ?? '').trim();
      } catch {
        raw = body.trim();
      }
      const text = cleanTranscript(raw);
      if (!text) {
        return json({ error: 'no-speech', text: '' }, 200, {
          'X-Amoji-Stt-Model': 'whisper-1',
          ...(raw ? { 'X-Amoji-Stt-Filtered': '1' } : {}),
        });
      }
      return json({ text, model: 'whisper-1' }, 200, { 'X-Amoji-Stt-Model': 'whisper-1' });
    } catch (err) {
      return json({ error: 'stt-upstream', detail: String(err?.message ?? err) }, 502);
    }
  }

  // 3) Nothing configured. 501 is what the app reads as "no service", so the
  //    room shows a truthful reason instead of a mic that pretends to listen.
  return json(
    {
      error: 'stt-unconfigured',
      hint: 'Redeploy this Worker with the [ai] binding (wrangler.toml), or send your own OpenAI key as Authorization: Bearer <key>.',
    },
    501,
  );
}

/**
 * Input shapes for one model, best first.
 *
 * Cantonese (`?lang=yue`) asks Whisper for `zh` first — forcing `yue` is a
 * documented decoder-collapse path (MIC_BEST_PRACTICE_RESEARCH.md Rank 4).
 * If that shape is rejected, the SAME model is retried on bare auto-detect.
 * NEITHER attempt carries a prompt: a prompt is a strong output bias and a
 * known hallucination trigger on silence (see the note at the top of this route).
 */
function sttAttempts(audio, lang) {
  // J-175 / MIC research Rank 4: Cantonese asks Whisper for `zh` first — forcing
  // `yue` collapses the decoder; bare auto (J-170) often locks onto Mandarin when
  // the client forgot to pass the selected locale. zh → auto fallback only.
  if (lang === 'yue') {
    return [
      { input: { audio, language: 'zh' }, mode: 'zh' },
      { input: { audio }, mode: 'auto' },
    ];
  }
  if (lang === 'zh') {
    return [
      { input: { audio, language: 'zh' }, mode: 'zh' },
      { input: { audio }, mode: 'auto' },
    ];
  }
  if (lang) return [{ input: { audio, language: lang }, mode: lang }];
  return [{ input: { audio }, mode: 'auto' }];
}

function json(body, status, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json; charset=UTF-8', ...extra },
  });
}

/* ------------------------------------------------------------------ *
 * The transcript audit — Whisper's silence artifacts are not speech
 * ------------------------------------------------------------------ */

/**
 * Boilerplate scraping from YouTube subtitles in Whisper's training data. His
 * 2026-12-13 report is the exact family:
 *
 *   有說話嗎? 字幕志愿者 杨茜茜 感谢观看
 *
 * Any of these inside one returned line is a silence artifact. Units are
 * stored in the SIMPLIFIED skeleton form; `toSimplified` maps the traditional
 * characters the owner's phone returns (感謝觀看 → 感谢观看) before matching.
 */
const STT_CREDIT_UNITS = Object.freeze([
  // Subtitle / volunteer credits.
  '中文字幕志愿者', '字幕志愿者', '中文字幕', '字幕制作', '字幕by',
  '杨茜茜', '李宗盛', '明镜与点点栏目', '点点栏目',
  // The YouTube "like / subscribe / reward" credit block.
  '请不吝点赞订阅转发打赏支持明镜与点点栏目',
  '请不吝点赞订阅转发打赏', '订阅转发打赏', '点赞订阅转发打赏', '请不吝点赞',
  // The thanks-for-watching family, both scripts.
  '感谢观看', '感谢收看', '谢谢观看', '多谢观看',
  // English / Japanese boilerplate.
  'thanksforwatchingpleasesubscribe', 'thankyouforwatching', 'thanksforwatching',
  'pleasesubscribe', 'likeandsubscribe',
  'ご視聴いただきありがとうございました', 'ご視聴ありがとうございました',
  '下集再见',
].sort((a, b) => b.length - a.length));

/**
 * Whole-line-only artifacts. These are NEVER trimmed out of a longer line: a
 * genuine 「有說話嗎？我想買奶茶」 must survive, while a line that is ONLY one
 * of these (or a mix of these + credit units) is silence.
 */
const STT_WHOLE_LINE_UNITS = Object.freeze([
  '有说话吗', '你有说话吗', 'didyousaysomething',
  'subscribe', 'pleasesubscribe', 'thanksforwatching', 'thankyouforwatching',
  'thanksforwatchingpleasesubscribe', 'likeandsubscribe',
  '字幕', '点赞', '转发', '打赏', '打赏支持', '明镜', '点点',
  'blankaudio', 'blanksaudio',
  'ご視聴いただきありがとうございました', 'ご視聴ありがとうございました',
]);
/** Whitespace, punctuation and symbols. Same shape as the app's stt-guard. */
const STT_STRIP = /[\s\u3000.,!?;:'"“”‘’`~～\-—_…·、，。！？；：（）()\[\]{}<>《》「」『』【】]/g;

/**
 * Traditional → simplified map for the CJK characters these artifacts use.
 * Intentionally omits 視: Japanese 「ご視聴…」 must keep 視, and the Chinese
 * credit units never need that rewrite (they already store 观/视 forms).
 */
const STT_TRADITIONAL = Object.freeze({
  請: '请', 贊: '赞', 讚: '赞', 訂: '订', 閱: '阅', 轉: '转', 發: '发',
  賞: '赏', 鏡: '镜', 與: '与', 點: '点', 欄: '栏', 願: '愿', 誌: '志',
  謝: '谢', 觀: '观', 頻: '频', 楊: '杨', 說: '说', 話: '话', 這: '这',
  個: '个', 製: '制', 見: '见', 嗎: '吗', 麼: '么',
});

/** Simplified, case-folded copy. Length is preserved so indices address `text`. */
function toSimplified(text) {
  return Array.from(String(text ?? ''), (ch) => STT_TRADITIONAL[ch] ?? ch).join('').toLowerCase();
}

/** The matching skeleton of one utterance (punctuation/space removed). */
function skeleton(text) {
  return toSimplified(text).replace(STT_STRIP, '');
}

/**
 * Match sets live on the SKELETON form so:
 *   - English "Thanks for watching" ≡ `thanksforwatching`
 *   - Japanese 「ご視聴…」 survives the traditional map
 *   - Traditional/Simplified Chinese collapse to one key
 */
const STT_CREDIT_SET = new Set(STT_CREDIT_UNITS.map((u) => skeleton(u)));
const STT_WHOLE_LINE_SET = new Set(STT_WHOLE_LINE_UNITS.map((u) => skeleton(u)));

/**
 * Remove every credit unit from the line — anywhere, repeatedly. This is what
 * turns `hello 字幕志愿者 杨茜茜 感谢观看` into `hello`, and what makes the
 * all-credit line empty. Matching uses the SIMPLIFIED copy; removals cut the
 * ORIGINAL by index (the map is 1:1), so genuine text keeps its script.
 *
 * Latin credits are stored spaceless (`thanksforwatching`) while Whisper
 * returns spaced English — those are caught by the skeleton equality check in
 * `cleanTranscript`, not by this index strip.
 */
function stripCreditUnits(text) {
  const simplified = toSimplified(text);
  const ranges = [];
  for (const unit of STT_CREDIT_UNITS) {
    const needle = toSimplified(unit);
    if (!needle) continue;
    let from = 0;
    for (;;) {
      const at = simplified.indexOf(needle, from);
      if (at < 0) break;
      ranges.push([at, at + needle.length]);
      from = at + needle.length;
    }
  }
  if (ranges.length === 0) return text;
  ranges.sort((a, b) => a[0] - b[0]);
  let out = '';
  let cursor = 0;
  for (const [start, end] of ranges) {
    if (end <= cursor) continue;
    if (start > cursor) out += text.slice(cursor, start);
    cursor = end;
  }
  out += text.slice(cursor);
  return out
    .replace(/\s+/g, ' ')
    .replace(/^[\s.,!?;:，。！？；：、…·\-—]+|[\s.,!?;:，。！？；：、…·\-—]+$/g, '')
    .trim();
}

/** The model's text, or `null` when the object is a refusal (not silence). */
function rawTranscript(out) {
  if (out === null || out === undefined) return '';
  if (typeof out === 'string') return out.trim();
  if (typeof out !== 'object') return String(out ?? '').trim();
  if (out.error || out.success === false) return null;
  const text = out.text ?? out.transcription ?? out.result?.text ?? '';
  return String(text ?? '').trim();
}

/** `{text}` in every shape Workers AI has answered with, audited. */
function cleanTranscript(out) {
  const raw = rawTranscript(out);
  if (!raw) return '';
  // Whole-utterance skeleton match FIRST — catches spaced English credits and
  // Japanese thank-you lines that the index strip cannot see.
  const compactRaw = skeleton(raw);
  if (!compactRaw) return '';
  if (STT_CREDIT_SET.has(compactRaw) || STT_WHOLE_LINE_SET.has(compactRaw)) return '';

  const trimmed = stripCreditUnits(raw);
  const compact = skeleton(trimmed);
  if (!compact) return '';
  if (STT_CREDIT_SET.has(compact) || STT_WHOLE_LINE_SET.has(compact)) return '';
  // A line composed ONLY of artifact fragments. The split is on the same
  // punctuation/space the skeleton drops, so `有說話嗎? 字幕志愿者 杨茜茜
  // 感谢观看` is four fragments and therefore silence; a real sentence with
  // one artifact word in it is not.
  const parts = trimmed.split(STT_STRIP).map((part) => skeleton(part)).filter(Boolean);
  if (parts.length >= 1 && parts.every((part) => STT_WHOLE_LINE_SET.has(part) || STT_CREDIT_SET.has(part))) {
    return '';
  }
  return trimmed;
}

/** A 0…1 unit value from a request header, or null when absent/unusable. */
function headerUnit(request, name) {
  const raw = request.headers.get(name);
  if (raw === null || raw === '') return null;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 && value <= 1 ? value : null;
}

/**
 * Peak sample of a 16-bit PCM WAV. Only used when the caller sent no measured
 * peak; AAC/Opus cannot be decoded here, which is why the app measures the
 * blob it just recorded and declares the result.
 */
function pcmPeakOfWav(bytes, type) {
  if (!type.includes('wav') && !type.includes('wave')) return null;
  if (bytes.length < 44) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (offset) => String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null;
  let offset = 12;
  let fmt = null;
  let data = null;
  while (offset + 8 <= bytes.length) {
    const id = tag(offset);
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;
    if (id === 'fmt ' && body + 16 <= bytes.length) {
      fmt = {
        audioFormat: view.getUint16(body, true),
        bits: view.getUint16(body + 14, true),
      };
    } else if (id === 'data') {
      data = { start: body, length: Math.min(size, bytes.length - body) };
      break;
    }
    offset = body + size + (size % 2);
  }
  if (!fmt || !data || fmt.audioFormat !== 1 || fmt.bits !== 16) return null;
  let peak = 0;
  const end = data.start + data.length - (data.length % 2);
  for (let i = data.start; i < end; i += 2) {
    const abs = Math.abs(view.getInt16(i, true) / 32768);
    if (abs > peak) peak = abs;
  }
  return peak;
}

function toBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

// ---- Route A: Microsoft readaloud SSML → mp3 -------------------------------
async function relayNeuralTts(request, env, debug = false) {
  const ssml = await request.text();
  if (!ssml.includes('<speak')) {
    return new Response('invalid ssml — POST an SSML document, or /v1/audio/speech for the ChatGPT voice', { status: 400, headers: CORS });
  }
  const log = debug ? makeLogger(ssml) : null;
  try {
    const { mp3, repaired, attempts } = await synthesizeWithRepair(ssml, env, log);
    log?.('result', `ok ${mp3.byteLength} bytes (attempts=${attempts}, repaired=${repaired})`);
    return new Response(mp3, {
      headers: {
        ...CORS,
        'Content-Type': 'audio/mpeg',
        'X-Amoji-Attempts': String(attempts),
        ...(repaired ? { 'X-Amoji-Ssml-Repaired': '1' } : {}),
      },
    });
  } catch (err) {
    log?.('result', `FAIL ${err?.message ?? err}`);
    console.error('neural tts failed', err);
    // The upstream's close reason ("Unsupported voice …", "ended the turn
    // with no audio") is the only actionable signal — pass it through.
    const detail = err?.message || err?.stack || String(err);
    // ?debug=1 returns the whole trace inline: wrangler tail is unusable here.
    const body = log ? `${detail}\n\n--- trace ---\n${log.lines.join('\n')}` : detail;
    return new Response(body || 'neural tts failed', { status: 502, headers: { ...CORS, 'Content-Type': 'text/plain; charset=UTF-8' } });
  }
}

/**
 * The readaloud endpoint answers a body it dislikes by ending the turn with
 * zero audio (or closing 1007), never with an HTTP error — so a relay gets
 * exactly one shot at the caller's SSML. Retry once: verbatim (a transient
 * empty turn is what throttling looks like), or with the known-fatal markup
 * removed (see edge-ssml.js) when the body contains any.
 */
async function synthesizeWithRepair(rawSsml, env, log) {
  // Two defects are never worth relaying verbatim, because the endpoint's
  // answer is the same opaque 1007 the caller cannot act on:
  //   • a leading BOM/whitespace, and
  //   • prosody volume in dB, which `apps/web` attaches to EVERY clause.
  // Normalizing both up front means an app-shaped body succeeds on attempt 1
  // instead of costing a rejected handshake on every single line.
  const ssml = repairVolume(stripLeadingJunk(rawSsml));
  if (ssml !== rawSsml) log?.('normalize', `repaired ${rawSsml.length - ssml.length} byte(s) before attempt 1`);
  const repaired = sanitizeSsml(ssml);
  const attempts = repaired === ssml
    ? [{ label: 'verbatim', body: ssml }, { label: 'retry', body: ssml }]
    : [{ label: 'verbatim', body: ssml }, { label: 'repaired', body: repaired }];
  let failure;
  for (const [index, attempt] of attempts.entries()) {
    log?.('attempt', `${index + 1}/${attempts.length} ${attempt.label}`);
    try {
      const mp3 = await synthesize(attempt.body, env, log);
      return { mp3, repaired: attempt.label === 'repaired', attempts: index + 1 };
    } catch (err) {
      if (err?.code !== 'no-audio') throw err; // timeouts/handshakes won't fix themselves
      failure = err;
      log?.('attempt-failed', `${attempt.label}: ${err.message}`);
    }
  }
  throw failure;
}

/** Debug sink. Silent unless ?debug=1 / DEBUG=1, so production stays quiet. */
function makeLogger(ssml) {
  const id = Math.random().toString(36).slice(2, 8);
  let seq = 0;
  const started = Date.now();
  // Accumulated copy of every line. `wrangler tail` cannot be redirected to a
  // file on Windows (it dies with no output), so the only dependable way to
  // read diagnostics is to hand them back in the HTTP response when ?debug=1.
  const lines = [`ssml ${ssml.length} chars: ${ssml.replace(/\s+/g, ' ').slice(0, 200)}`];
  const log = (step, detail) => {
    const line = `+${String(Date.now() - started).padStart(5)}ms #${seq++} ${step}: ${detail}`;
    console.log(`[${id}] ${line}`);
    lines.push(line);
  };
  log.lines = lines;
  return log;
}

const hex = (u8, n) =>
  [...u8.subarray(0, n)].map((b) => b.toString(16).padStart(2, '0')).join(' ');

const describeData = (data) => {
  if (typeof data === 'string') return `string(${data.length}) ${JSON.stringify(data.slice(0, 160))}`;
  const kind = data?.constructor?.name ?? typeof data;
  const bytes = toBytes(data);
  if (!bytes) return `${kind} (no byte view)`;
  return `${kind}(${bytes.length}) hex[0..24]=${hex(bytes, 24)}`;
};

/**
 * Upgrade to the readaloud socket through `fetch()` so we can send the
 * handshake headers. `new WebSocket(url)` cannot set headers on Workers
 * (or in Node), and Microsoft rejects a headerless upgrade with 403 — that
 * 403 is the whole "upstream socket error" this worker used to return.
 */
async function openReadAloudSocket(connectionId, log) {
  // Workerd's fetch() refuses a `wss:` URL — the upgrade form is an `https:`
  // URL plus `Upgrade: websocket`, and the response carries `.webSocket`.
  const url = edgeReadAloudUrl(connectionId).replace(/^wss:/, 'https:');
  log?.('connect', `GET ${url.replace(/Sec-MS-GEC=[^&]+/, 'Sec-MS-GEC=<redacted>')}`);
  const response = await fetch(url, {
    headers: { Upgrade: 'websocket', ...EDGE_WS_HEADERS },
  });
  log?.('handshake', `status=${response.status} webSocket=${response.webSocket ? 'yes' : 'NO'} cf-ray=${response.headers.get('cf-ray') ?? '-'}`);
  const ws = response.webSocket;
  if (!ws) {
    const body = await response.text().catch(() => '');
    log?.('handshake-body', JSON.stringify(body.slice(0, 200)));
    const err = new Error(`upstream handshake ${response.status}`);
    err.code = 'handshake';
    throw err;
  }
  return ws;
}

/** Normalize a WebSocket binary frame: workerd hands over ArrayBuffer, browsers Blob. */
function toBytes(data) {
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (data instanceof Blob) return null; // async path, see frameBytes()
  return null;
}

function frameBytes(data) {
  const sync = toBytes(data);
  if (sync) return Promise.resolve(sync);
  if (typeof data?.arrayBuffer === 'function') return data.arrayBuffer().then((buf) => new Uint8Array(buf));
  return Promise.resolve(new Uint8Array(data));
}

/** Path header of a readaloud control frame (`Path:turn.end`, `Path:audio`…). */
function framePath(text) {
  return /(?:^|\r\n)Path:([^\r\n]+)/i.exec(text)?.[1].trim() ?? null;
}

/** Open the upstream readaloud socket from the worker, relay the mp3. */
async function synthesize(ssml, env, log = null) {
  // GEC is bound to the public client token. A custom EDGE_TTS_TOKEN is not
  // hashed into that token, so the socket stays on the public client id.
  void env;
  const requestId = crypto.randomUUID().replaceAll('-', '');
  const ws = await openReadAloudSocket(crypto.randomUUID().replaceAll('-', ''), log);
  const chunks = [];
  const pending = []; // frame-decoding promises, drained before settling
  const paths = []; // control frames the upstream sent, for the failure message
  let audioFrames = 0;
  let maxFrame = 0;
  let sawTurnEnd = false;
  let closed = null;

  const blob = await new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => settle(reject, new Error('upstream timeout')), 15_000);
    function settle(fn, arg) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { ws.close(); } catch { /* already closed */ }
      fn(arg);
    }
    // Drain in-flight frame decodes first: the last binary frame races turn.end.
    function done() {
      Promise.all(pending).then(
        () => {
          log?.('done', `audioFrames=${audioFrames} chunks=${chunks.length} bytes=${chunks.reduce((n, c) => n + c.length, 0)} maxFrame=${maxFrame} closed=${closed ? `${closed.code}:${closed.reason}` : 'no'}`);
          if (chunks.length) return settle(resolve, new Blob(chunks, { type: 'audio/mpeg' }));
          const err = new Error(describeUpstreamFailure({
            closeCode: closed?.code ?? null,
            closeReason: closed?.reason ?? null,
            sawTurnEnd,
            paths,
          }));
          err.code = 'no-audio';
          settle(reject, err);
        },
        (e) => settle(reject, e instanceof Error ? e : new Error(String(e))),
      );
    }

    // Listeners must exist before accept(): workerd starts dispatching the
    // moment the socket is accepted, and frames delivered with no listener
    // are gone (this order is what `wrangler tail` confirmed delivers all 36).
    ws.addEventListener('message', (ev) => {
      if (typeof ev.data === 'string') {
        const path = framePath(ev.data);
        if (path) paths.push(path);
        log?.('text', `${path ?? '?'} ${describeData(ev.data)}`);
        // The service keeps the socket open after the turn, so `close` alone
        // never fires — resolve on the turn.end text frame like edge-tts does.
        if (path === 'turn.end') {
          sawTurnEnd = true;
          done();
        }
        return;
      }
      // binary frame: ASCII headers, terminated by \r\n\r\n, then mp3 bytes
      log?.('binary', describeData(ev.data));
      pending.push(
        frameBytes(ev.data).then((bytes) => {
          maxFrame = Math.max(maxFrame, bytes.length);
          const audio = edgeAudioPayload(bytes);
          if (audio && audio.length) {
            audioFrames += 1;
            if (audioFrames === 1) log?.('first-audio', `offset=${bytes.length - audio.length} hex=${hex(audio, 8)}`);
            chunks.push(audio);
          } else {
            log?.('binary-dropped', `no payload len=${bytes.length} hex=${hex(bytes, 12)}`);
          }
        }),
      );
    });

    ws.addEventListener('close', (ev) => {
      closed = { code: ev.code, reason: ev.reason ?? '' };
      log?.('close', `code=${closed.code} reason=${closed.reason}`);
      done();
    });
    ws.addEventListener('error', () => {
      const err = new Error('upstream socket error');
      err.code = 'socket';
      settle(reject, err);
    });

    ws.accept();
    log?.('accept', 'listeners attached, socket accepted');

    // The socket is already open (fetch upgraded it), and the `open` event has
    // therefore already fired — send immediately instead of waiting for it.
    const now = () => new Date().toISOString();
    // Frames mirror edge-tts 7.3.1 (the reference client for this endpoint):
    //   * the speech.config JSON payload is followed by CRLF,
    //   * the ssml frame has no terminator at all — not CRLF, and not the \0
    //     an earlier revision of this worker sent.
    // metadataoptions matches edge-tts for a sentence-boundary-off request:
    // wordBoundaryEnabled=false implies sentenceBoundaryEnabled=true.
    const config =
      `X-Timestamp:${now()}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n` +
      '{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"true","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}' +
      '\r\n';
    const msg =
      `X-RequestId:${requestId}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${now()}\r\nPath:ssml\r\n\r\n${ssml}`;
    ws.send(config);
    // One macrotask between the frames: workerd may coalesce two sends made in
    // the same tick into a single WebSocket message, which would put the ssml
    // header block inside the speech.config JSON body. Not observed on this
    // fleet, but the split costs 50 ms once per utterance and removes the risk.
    setTimeout(() => {
      if (settled) return;
      try {
        ws.send(msg);
        log?.('sent', `config ${config.length} chars, ssml ${msg.length} chars`);
      } catch (e) {
        log?.('sent-failed', String(e?.message ?? e));
      }
    }, 50);
  });

  return blob.arrayBuffer();
}
