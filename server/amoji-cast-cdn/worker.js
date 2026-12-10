/**
 * amoji-cast-cdn — static VRM/PNG CDN with real HTTP Range support.
 *
 * The Worker owns an `ASSETS` binding to the `public/` directory
 * (`/vrm/<slug>.vrm`, `/img/<slug>.png`). Cloudflare's static-asset layer
 * ignores `Range` and omits `Content-Length`/`Accept-Ranges`, so a phone had
 * to download a whole 14–20 MB VRM before GLTFLoader could parse it. This
 * handler adds:
 *
 *   - `Accept-Ranges: bytes` + a real `Content-Length` on 200 and HEAD
 *   - `206 Partial Content` + `Content-Range` for `bytes=a-b`, `bytes=a-`,
 *     `bytes=-n`; multi-range falls back to a full 200 (allowed by RFC 9110)
 *   - `416 Range Not Satisfiable` + `Content-Range: bytes *\/total`
 *   - `If-Range` (strong ETag compare) so a stale range does not serve bytes
 *     from a redeployed object
 *   - `OPTIONS` preflight and an explicit `Access-Control-Expose-Headers`
 *     list so a browser can read `Content-Range` / `Accept-Ranges`
 *
 * The asset layer gives us no size header. The first request for a path in a
 * new isolate buffers that object once to learn its size; the size + ETag are
 * then cached in module scope, and later requests (full or ranged) stream
 * straight from `env.ASSETS.fetch` and are cut client-side without buffering.
 * A workerd `FixedLengthStream` makes those streamed bodies emit an exact
 * `Content-Length` instead of chunked transfer encoding.
 */

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, HEAD, OPTIONS',
  'access-control-allow-headers': 'Range, If-Range',
  'access-control-expose-headers':
    'Content-Range, Accept-Ranges, Content-Length, ETag, Cache-Control',
  'access-control-max-age': '86400',
  'cross-origin-resource-policy': 'cross-origin',
};

const CACHE_CONTROL = 'public, max-age=31536000, immutable';

/** pathname -> { size, etag, contentType } learned from `public/`. */
const SIZE_CACHE = new Map();

function assetHeaders({ size, etag, contentType } = {}) {
  const headers = new Headers(CORS);
  headers.set('cache-control', CACHE_CONTROL);
  headers.set('accept-ranges', 'bytes');
  if (etag) headers.set('etag', etag);
  if (contentType) headers.set('content-type', contentType);
  if (typeof size === 'number' && Number.isFinite(size)) {
    headers.set('content-length', String(size));
  }
  return headers;
}

function inferredContentType(pathname) {
  if (pathname.endsWith('.vrm') || pathname.endsWith('.glb')) {
    return 'model/gltf-binary';
  }
  return null;
}

/**
 * Parse one RFC 9110 byte range.
 * @returns {{start:number,end:number}|null|'unsatisfiable'}
 *   null  -> ignore the header and serve the full 200
 *   'unsatisfiable' -> 416
 */
export function parseRange(header, size) {
  if (typeof header !== 'string') return null;
  const match = /^\s*bytes\s*=\s*(.+)$/i.exec(header);
  if (!match) return null; // unknown unit / malformed -> full response
  const spec = match[1].trim();
  if (spec.includes(',')) return null; // multi-range: allowed to answer 200

  const part = /^(\d*)\s*-\s*(\d*)$/.exec(spec);
  if (!part) return null;
  const [, rawStart, rawEnd] = part;
  if (rawStart === '' && rawEnd === '') return null;

  if (rawStart === '') {
    // suffix range: last N bytes
    const suffix = Number(rawEnd);
    if (!Number.isInteger(suffix) || suffix <= 0) return 'unsatisfiable';
    return { start: Math.max(0, size - suffix), end: size - 1 };
  }

  const start = Number(rawStart);
  if (!Number.isInteger(start) || start < 0) return null;
  if (start >= size) return 'unsatisfiable';

  if (rawEnd === '') return { start, end: size - 1 };

  const end = Number(rawEnd);
  if (!Number.isInteger(end) || end < start) return null;
  return { start, end: Math.min(end, size - 1) };
}

/** Cut `source` to [start, end] without buffering, cancelling upstream early. */
export function sliceStream(source, start, end) {  const reader = source.getReader();
  const limit = end + 1;
  let seen = 0;
  let finished = false;

  return new ReadableStream({
    async pull(controller) {
      while (!finished) {
        const { value, done } = await reader.read();
        if (done) {
          finished = true;
          controller.close();
          return;
        }
        const chunkStart = seen;
        seen += value.byteLength;
        if (seen <= start) continue; // entirely before the slice
        if (chunkStart >= limit) {
          finished = true;
          await reader.cancel().catch(() => {});
          controller.close();
          return;
        }
        const from = Math.max(0, start - chunkStart);
        const to = Math.min(value.byteLength, limit - chunkStart);
        controller.enqueue(value.slice(from, to));
        if (seen >= limit) {
          finished = true;
          await reader.cancel().catch(() => {});
          controller.close();
          return;
        }
        return;
      }
      controller.close();
    },
    cancel() {
      finished = true;
      return reader.cancel().catch(() => {});
    },
  });
}

/**
 * Wrap a stream so the runtime knows its exact length. The workerd
 * `FixedLengthStream` global makes the edge emit `Content-Length` instead of
 * `Transfer-Encoding: chunked` for a sliced body. Falls back to the raw stream
 * outside workerd (e.g. the Node unit tests).
 */
function fixedLength(source, length) {
  if (typeof FixedLengthStream !== 'function') return source;
  const { readable, writable } = new FixedLengthStream(length);
  source.pipeTo(writable).catch(() => {});
  return readable;
}

async function fetchAsset(env, url) {
  // Ask for the raw object; the asset layer ignores Range anyway.
  return env.ASSETS.fetch(new Request(url.toString(), { method: 'GET' }));
}

async function resolveSize(env, url) {
  const upstream = await fetchAsset(env, url);
  if (upstream.status !== 200) return { upstream };
  const etag = upstream.headers.get('etag') || '';
  const declared = upstream.headers.get('content-length');
  const contentType =
    upstream.headers.get('content-type') || inferredContentType(url.pathname);

  if (declared != null && Number.isFinite(Number(declared))) {
    const size = Number(declared);
    SIZE_CACHE.set(url.pathname, { size, etag, contentType });
    return { upstream, size, etag, contentType };
  }

  const cached = SIZE_CACHE.get(url.pathname);
  if (cached && cached.etag === etag && etag !== '') {
    return { upstream, ...cached };
  }

  // No Content-Length from the asset layer: read once, learn the size.
  const buffer = await upstream.arrayBuffer();
  const learned = { size: buffer.byteLength, etag, contentType };
  SIZE_CACHE.set(url.pathname, learned);
  return { buffer, ...learned };
}

// ---------------------------------------------------------------------------
// /llm/chat/completions — keyless free-LLM proxy
// ---------------------------------------------------------------------------
//
// The static Pages build talks to free OpenAI-compatible providers straight
// from the browser. Those providers meter quota per IP (Pollinations ~1 req /
// 30–45 s, OVH ~2 req / 25 s per model, llm7 a short token allowance), so one
// exhausted IP is a dead chat turn even though another egress IP would have
// answered immediately. This proxy runs on the owner's own Worker: upstreams
// see Cloudflare's egress IP, not the phone's, and a 429/402/5xx rotates to
// the next upstream inside one client request.
//
// No secret is involved: every upstream below is keyless or account-bound.
// Workers AI is reached through the `AI` binding on this Worker's own account
// (the free daily Neuron allocation), so it is not a funded-key path either.
// If a real key is ever added, it belongs in a Worker secret
// (`wrangler secret put`), never in this file, the repo, or the static bundle.
//
// Streaming is passed through byte-for-byte: the first upstream chunk is read
// under a short bounded timeout (so a stalled upstream can be abandoned before
// the client commits), then the raw ReadableStream is handed to the client.
// Nothing is buffered for a successful SSE reply.
//
// `x-amoji-probe-fail-first: 429|402|500` is a public diagnostic: it records
// the first upstream as if it had returned that status and proves the
// rotation from a real request. It carries no data and changes no routing
// beyond skipping that one upstream.

export const LLM_PATH = '/llm/chat/completions';
export const LLM_HEALTH_PATH = '/llm/health';

const LLM_CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'Content-Type, X-Amoji-Probe-Fail-First',
  'access-control-expose-headers': 'X-Amoji-Upstream, X-Amoji-Attempts',
  'access-control-max-age': '86400',
};

/** Keyless upstreams, fastest-first. The Worker overrides `model` per entry;
 *  the client's `model` field is ignored. No Authorization header is sent. */
export const LLM_UPSTREAMS = [
  // Cloudflare Workers AI — our own account, no external egress and no secret.
  // The free allocation is what makes it a free lane; see the README. It is
  // first because the external keyless hosts rate-limit Cloudflare's shared
  // egress IP aggressively, and this one does not depend on that IP at all.
  {
    id: 'workers-ai-llama',
    kind: 'ai',
    url: 'workers-ai',
    model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  },
  {
    id: 'workers-ai-mistral',
    kind: 'ai',
    url: 'workers-ai',
    model: '@cf/mistralai/mistral-small-3.1-24b-instruct',
  },
  {
    id: 'workers-ai-qwen',
    kind: 'ai',
    url: 'workers-ai',
    model: '@cf/qwen/qwen3.8-27b',
  },
  {
    id: 'llm7-gemma',
    url: 'https://api.llm7.io/v1/chat/completions',
    model: 'gemma4:31b',
  },
  {
    id: 'pollinations',
    url: 'https://text.pollinations.ai/openai',
    model: 'openai-fast',
    reasoningEffort: 'low',
  },
  {
    id: 'ovh-qwen',
    url: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions',
    model: 'Qwen2.5-VL-72B-Instruct',
  },
  {
    id: 'ovh-mistral',
    url: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions',
    model: 'Mistral-Small-3.2-24B-Instruct-2506',
  },
  {
    id: 'ovh-llama',
    url: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions',
    model: 'Meta-Llama-3_3-70B-Instruct',
  },
  {
    id: 'llm7-gptoss',
    url: 'https://api.llm7.io/v1/chat/completions',
    model: 'gpt-oss:20b',
  },
];

/** A stalled upstream must not hold the client hostage. */
export const UPSTREAM_FIRST_BYTE_MS = 6_000;
/** Whole proxy attempt ceiling, however many upstreams it rotates through. */
export const PROXY_TOTAL_MS = 15_000;
const MAX_BODY_BYTES = 64 * 1024;
const MAX_MESSAGES = 24;

/** upstream id -> epoch ms before which it is skipped (its 429 window). */
const upstreamCooldown = new Map();

function upstreamCooling(id, now = Date.now()) {
  const until = upstreamCooldown.get(id);
  return typeof until === 'number' && until > now;
}

function coolUpstream(upstream, status, retryAfter) {
  // 429/402 are quota windows; 5xx is a broken upstream worth resting too.
  if (!(status === 402 || status === 429 || status === 0 || status >= 500)) return;
  let waitMs = status >= 500 ? 15_000 : 30_000;
  const retry = Number(retryAfter);
  if (Number.isFinite(retry) && retry > 0) {
    // Clamp: a provider may answer `retry-after: 88921` for a day-long block;
    // resting that long would throw away a recovered upstream, and resting
    // seconds would walk straight back into the same refusal.
    waitMs = Math.min(Math.max(retry, 5), 120) * 1_000;
  }
  upstreamCooldown.set(upstream.id, Date.now() + waitMs);
}

function llmJson(status, payload) {
  const headers = new Headers(LLM_CORS);
  headers.set('content-type', 'application/json; charset=utf-8');
  headers.set('cache-control', 'no-store');
  return new Response(JSON.stringify(payload), { status, headers });
}

function sseResponse(content, upstreamId, attempts) {
  const chunk = JSON.stringify({
    id: `amoji-proxy-${Date.now()}`,
    object: 'chat.completion.chunk',
    choices: [{ index: 0, delta: { content }, finish_reason: null }],
  });
  const headers = new Headers(LLM_CORS);
  headers.set('content-type', 'text/event-stream; charset=utf-8');
  headers.set('cache-control', 'no-cache, no-transform');
  headers.set('x-accel-buffering', 'no');
  headers.set('x-amoji-upstream', upstreamId);
  headers.set('x-amoji-attempts', String(attempts));
  return new Response(`data: ${chunk}\n\ndata: [DONE]\n\n`, { status: 200, headers });
}

function extractContent(raw) {
  try {
    const j = JSON.parse(raw);
    return j?.choices?.[0]?.message?.content ?? j?.choices?.[0]?.delta?.content ?? '';
  } catch {
    return '';
  }
}

/** Clamp the request to something a free tier can serve and a public proxy
 *  should accept. The app's own budgets (≤1536 tokens, ≤8 turns) pass as-is. */
function normalizePayload(payload) {
  const messages = Array.isArray(payload?.messages)
    ? payload.messages
      .filter((m) => m && typeof m.content === 'string' && typeof m.role === 'string')
      .slice(-MAX_MESSAGES)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 8_000) }))
    : [];
  const rawMax = Number(payload?.max_tokens);
  const maxTokens = Number.isFinite(rawMax) ? Math.min(Math.max(Math.trunc(rawMax), 16), 1_600) : 280;
  const temperature = Number(payload?.temperature);
  return {
    messages,
    max_tokens: maxTokens,
    temperature: Number.isFinite(temperature) ? Math.min(Math.max(temperature, 0), 1.5) : 0.7,
  };
}

/** Translate Workers AI's `data: {"response":"…"}` stream into the OpenAI
 *  chat-chunk shape the client already parses. Streaming is preserved chunk
 *  for chunk; nothing is buffered into a whole reply. */
function aiToOpenAi(source) {
  const reader = source.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = '';
  return new ReadableStream({
    async pull(controller) {
      for (;;) {
        const nl = buffer.indexOf('\n');
        if (nl < 0) {
          const { value, done } = await reader.read();
          if (done) {
            controller.close();
            return;
          }
          buffer += decoder.decode(value, { stream: true });
          continue;
        }
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') {
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
          return;
        }
        let text = '';
        try {
          const j = JSON.parse(payload);
          text = j?.response ?? j?.choices?.[0]?.delta?.content ?? '';
        } catch {
          continue;
        }
        if (!text) continue;
        const chunk = JSON.stringify({
          choices: [{ index: 0, delta: { content: text }, finish_reason: null }],
        });
        controller.enqueue(encoder.encode(`data: ${chunk}\n\n`));
        return;
      }
    },
    cancel() {
      return reader.cancel().catch(() => {});
    },
  });
}

/** Workers AI via the `AI` binding — no secret, no external egress. */
async function openAiUpstream(upstream, payload, timeoutMs, env) {
  if (!env?.AI || typeof env.AI.run !== 'function') {
    return { res: null, error: new Error('no AI binding') };
  }
  const ctl = new AbortController();
  let timeoutId;
  const timedOut = new Promise((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error('ai timeout')), timeoutMs);
  });
  try {
    const result = await Promise.race([
      env.AI.run(upstream.model, {
        messages: payload.messages,
        temperature: payload.temperature,
        max_tokens: payload.max_tokens,
        stream: true,
      }),
      timedOut,
    ]);
    const okRes = {
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'text/event-stream; charset=utf-8' }),
    };
    if (typeof result?.getReader !== 'function') {
      const text = typeof result?.response === 'string' ? result.response : '';
      return { res: okRes, synthetic: text, ctl };
    }
    const reader = aiToOpenAi(result).getReader();
    const first = await Promise.race([reader.read(), timedOut]);
    return { res: okRes, reader, first, ctl };
  } catch (error) {
    return { res: null, error };
  } finally {
    clearTimeout(timeoutId);
  }
}

/** One upstream attempt. Resolves with a live reader + its first chunk, a
 *  synthesized single-chunk body (upstream ignored `stream`), or an error.
 *  The timeout covers headers AND the first byte, so rotation happens before
 *  the client has committed to this upstream. */
async function openUpstream(upstream, payload, timeoutMs) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const body = {
      model: upstream.model,
      messages: payload.messages,
      temperature: payload.temperature,
      max_tokens: payload.max_tokens,
      stream: true,
    };
    if (upstream.reasoningEffort) body.reasoning_effort = upstream.reasoningEffort;
    const res = await fetch(upstream.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
    if (!res.ok) {
      const errorBody = await res.text().catch(() => '');
      return { res, errorBody };
    }
    const type = res.headers.get('content-type') ?? '';
    if (!type.includes('text/event-stream') || !res.body) {
      const raw = await res.text().catch(() => '');
      return { res, synthetic: extractContent(raw), errorBody: raw };
    }
    const reader = res.body.getReader();
    const first = await reader.read();
    return { res, reader, first, ctl };
  } catch (error) {
    return { res: null, error };
  } finally {
    clearTimeout(timer);
  }
}

/** Hand the upstream body to the client as it arrives; the first chunk was
 *  already read by `openUpstream`. Cancelling the client aborts the upstream. */
function passthrough(reader, ctl, first) {
  let firstPending = true;
  return new ReadableStream({
    async pull(controller) {
      if (firstPending) {
        firstPending = false;
        if (first?.value?.byteLength) controller.enqueue(first.value);
        if (first?.done) {
          controller.close();
          ctl.abort();
        }
        return;
      }
      try {
        const { value, done } = await reader.read();
        if (done) {
          controller.close();
          ctl.abort();
          return;
        }
        if (value?.byteLength) controller.enqueue(value);
      } catch {
        controller.close();
      }
    },
    cancel() {
      ctl.abort();
      return reader.cancel().catch(() => {});
    },
  });
}

/**
 * Handle one proxy request. Exported so the offline tests can inject a tiny
 * upstream list and a short first-byte timeout.
 */
export async function handleLlm(request, opts = {}) {
  const upstreams = opts.upstreams ?? LLM_UPSTREAMS;
  const firstByteMs = opts.firstByteMs ?? UPSTREAM_FIRST_BYTE_MS;
  const totalMs = opts.totalMs ?? PROXY_TOTAL_MS;
  const env = opts.env;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: new Headers(LLM_CORS) });
  }
  if (request.method !== 'POST') {
    const headers = new Headers(LLM_CORS);
    headers.set('allow', 'POST, OPTIONS');
    headers.set('content-length', '0');
    return new Response(null, { status: 405, headers });
  }

  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    return llmJson(413, { error: 'request too large' });
  }
  let payload;
  try {
    payload = normalizePayload(await request.json());
  } catch {
    return llmJson(400, { error: 'invalid json' });
  }
  if (!payload.messages.length) {
    return llmJson(400, { error: 'messages required' });
  }

  const probe = request.headers.get('x-amoji-probe-fail-first') ?? '';
  const probeStatus = /^(?:402|429|500)$/.test(probe) ? Number(probe) : 0;
  const attempts = [];
  const skipped = new Set();
  if (probeStatus && upstreams[0]) {
    attempts.push({ id: upstreams[0].id, status: probeStatus, probe: true });
    skipped.add(upstreams[0].id);
  }

  const now = Date.now();
  const fresh = upstreams.filter((u) => !skipped.has(u.id) && !upstreamCooling(u.id, now));
  const resting = upstreams.filter((u) => !skipped.has(u.id) && upstreamCooling(u.id, now));
  // Prefer fresh upstreams; if they all fail, still try the resting ones
  // before answering 502 — "all failed" must mean they were all asked.
  const order = [...fresh, ...resting];
  const deadline = Date.now() + totalMs;

  for (const upstream of order) {
    const left = deadline - Date.now();
    if (left <= 0) {
      attempts.push({ id: upstream.id, status: 'deadline' });
      break;
    }
    const opened = upstream.kind === 'ai'
      ? await openAiUpstream(upstream, payload, Math.min(firstByteMs, left), env)
      : await openUpstream(upstream, payload, Math.min(firstByteMs, left));
    if (opened.synthetic?.trim()) {
      return sseResponse(opened.synthetic, upstream.id, attempts.length + 1);
    }
    if (opened.res && opened.res.ok && opened.reader && opened.first) {
      const headers = new Headers(LLM_CORS);
      headers.set('content-type', opened.res.headers.get('content-type') || 'text/event-stream; charset=utf-8');
      headers.set('cache-control', 'no-cache, no-transform');
      headers.set('x-accel-buffering', 'no');
      headers.set('x-amoji-upstream', upstream.id);
      headers.set('x-amoji-attempts', String(attempts.length + 1));
      return new Response(passthrough(opened.reader, opened.ctl, opened.first), {
        status: 200,
        headers,
      });
    }
    const status = opened.res ? opened.res.status : 0;
    attempts.push({ id: upstream.id, status });
    coolUpstream(upstream, status, opened.res?.headers.get('retry-after'));
  }

  return llmJson(502, {
    error: 'all free upstreams failed',
    attempts,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === LLM_PATH) {
      return handleLlm(request, { env });
    }
    if (url.pathname === LLM_HEALTH_PATH) {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: new Headers(LLM_CORS) });
      }
      const headers = new Headers(LLM_CORS);
      headers.set('content-type', 'application/json; charset=utf-8');
      headers.set('cache-control', 'no-store');
      const cooling = LLM_UPSTREAMS.filter((u) => upstreamCooling(u.id)).map((u) => u.id);
      return new Response(JSON.stringify({
        ok: true,
        upstreams: LLM_UPSTREAMS.map((u) => u.id),
        cooling,
      }), { status: 200, headers });
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: new Headers(CORS) });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      const headers = new Headers(CORS);
      headers.set('allow', 'GET, HEAD, OPTIONS');
      headers.set('content-length', '0');
      return new Response(null, { status: 405, headers });
    }

    let resolved;
    try {
      resolved = await resolveSize(env, url);
    } catch {
      return new Response('asset layer unavailable', { status: 502, headers: CORS });
    }

    const upstream = resolved.upstream;
    if (upstream && upstream.status !== 200) {
      // 404 (or any asset-layer error) passes through with CORS intact.
      const headers = new Headers(CORS);
      headers.set('content-length', '0');
      return new Response(null, { status: upstream.status, headers });
    }

    const { size, etag, contentType, buffer } = resolved;
    const headers = assetHeaders({ size, etag, contentType });

    if (request.method === 'HEAD') {
      headers.set('content-length', String(size));
      return new Response(null, { status: 200, headers });
    }

    let range = parseRange(request.headers.get('range'), size);

    // If-Range: a range only applies when the validator still matches.
    const ifRange = request.headers.get('if-range');
    if (range && ifRange) {
      const validator = ifRange.trim().replace(/^W\//, '');
      if (validator !== etag) range = null;
    }

    if (range === 'unsatisfiable') {
      const h = assetHeaders({ etag, contentType });
      h.set('content-range', `bytes */${size}`);
      h.set('content-length', '0');
      return new Response(null, { status: 416, headers: h });
    }

    if (range) {
      const { start, end } = range;
      headers.set('content-range', `bytes ${start}-${end}/${size}`);
      headers.set('content-length', String(end - start + 1));
      const body = buffer
        ? buffer.slice(start, end + 1)
        : fixedLength(sliceStream(upstream.body, start, end), end - start + 1);
      return new Response(body, { status: 206, headers });
    }

    headers.set('content-length', String(size));
    const body = buffer ? buffer : fixedLength(upstream.body, size);
    return new Response(body, { status: 200, headers });
  },
};
