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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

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
