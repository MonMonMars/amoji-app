# amoji-cast-cdn

The Cloudflare Worker that serves the large VRM cast models and their PNG
portraits outside GitHub Pages (the site is over the 1 GB Pages ceiling):

```
https://amoji-cast-cdn.monmonmars.workers.dev/vrm/<slug>.vrm
https://amoji-cast-cdn.monmonmars.workers.dev/img/<slug>.png
```

This worker **is** what is deployed today (verified live 2026-12-05). The
live worker was originally deployed from `D:\AI app development\amoji-cast-cdn`
(outside this checkout) as plain Workers Static Assets: `wrangler.jsonc` with
no `main`, only `assets.directory = "./public"`. Cloudflare's static-asset layer
ignores `Range`, strips `Content-Length` on `HEAD`, and omits `Accept-Ranges`,
so a phone had to pull a whole 14–20 MB VRM before `GLTFLoader` could parse it.

`worker.js` here is the Range-capable replacement (deployed 2026-12-05,
version `5bfdba26-5327-4607-a6d1-1a988885eba7`). It keeps the same public
paths and the same `public/` assets; it adds a Worker in front of them.

## What it adds

| Request | Before | After |
|---|---|---|
| `HEAD /vrm/x.vrm` | `200`, no `Content-Length` | `200`, real `Content-Length`, `Accept-Ranges: bytes` |
| `GET` with `Range: bytes=0-15` | `200`, whole 15 MB | `206`, 16 bytes, `Content-Range: bytes 0-15/15243800` |
| `GET` with `Range: bytes=-16` (suffix) | `200`, whole file | `206`, last 16 bytes |
| `GET` with `Range: bytes=N-` (open-ended) | `200`, whole file | `206`, N → end |
| `GET` with an unsatisfiable range | `200`, whole file | `416`, `Content-Range: bytes */<size>` |
| `OPTIONS` preflight | `405` | `204` with CORS |
| `Access-Control-Expose-Headers` | `*` | explicit `Content-Range, Accept-Ranges, Content-Length, ETag, Cache-Control` |

`If-Range` is honoured against the asset ETag, and multi-range requests fall
back to a full `200` (RFC 9110 allows this).

The asset layer does not return a size, so the first request for a path in a
fresh isolate buffers that object once to learn `size`; the size is cached in
module scope and later range requests stream and slice without buffering.

## LLM proxy (`/llm/*`)

The same Worker is also the browser-direct LLM lane's fallback proxy. GitHub
Pages is static, so the app races keyless providers straight from the phone;
the Worker adds one more lane that retries/rotates upstreams server-side, so a
single 429 costs a retry instead of the user's turn.

```
POST https://amoji-cast-cdn.monmonmars.workers.dev/llm/chat/completions
GET  https://amoji-cast-cdn.monmonmars.workers.dev/llm/health
```

- **No secret is involved.** Every upstream is keyless, plus Cloudflare
  Workers AI through this Worker's own `AI` binding (the free daily Neuron
  allocation). Nothing is a funded key, and no key appears in the repo or the
  static bundle. If a keyed upstream is ever added, it goes in a Worker secret
  (`wrangler secret put …`) and is read from `env`, never committed.
- The request body is OpenAI chat-completions shape. Unknown fields are passed
  through; responses are SSE (`text/event-stream`) streamed chunk-by-chunk with
  no buffering, so the client still speaks the first closed sentence.
- CORS: `Access-Control-Allow-Origin: *`, `POST, GET, OPTIONS`,
  `content-type, x-amoji-probe-fail-first`; `OPTIONS` answers `204`.
- Upstreams are tried in order with bounded time: 6 s to first byte per
  upstream (`UPSTREAM_FIRST_BYTE_MS`) and a 15 s total turn budget
  (`PROXY_TOTAL_MS`). A 429/402/5xx/timeout/network error rotates to the next
  upstream. Request bodies are capped at 64 KiB and 24 messages. If every
  upstream fails, the Worker returns a clear non-2xx (`502` with a JSON
  `{ error, attempts, upstream }` body) so the client's own failure path stays
  truthful. `/llm/health` lists the upstreams and any cooling ones.
- Workers AI models run inside Cloudflare's network, so the Worker's shared
  egress IP hitting an external host's free queue does not starve this lane.
  `x-amoji-probe-fail-first: 429` is a test-only header that forces the first
  upstream to fail, which is how rotation is proven in the probe.

## Files

- `worker.js` — the handler (single file, no build step).
- `wrangler.jsonc` — the deploy config that must sit next to `public/`.
- `worker.test.mjs` — 25 offline tests: `node --test server/amoji-cast-cdn/worker.test.mjs`.
- `vrm-manifest.json` — the offline record of every VRM object on the CDN, with
  its verified byte size. `apps/web/tests/cdn-roster-inventory.test.ts` pins the
  roster to it, so a `modelUrl` cannot point at a file that was never uploaded.

## Deploy

The ~1.3 GB of models live in `D:\AI app development\amoji-cast-cdn\public`
and are intentionally not in this repo. `worker.js` and `wrangler.jsonc` are
kept in sync in both places (this directory is the reviewed copy).

**Per-file ceiling:** Workers static assets are capped at **25 MiB** per file on
the free plan. `a64-lily-lily-animeit.vrm` is 42.3 MiB, so `wrangler deploy`
rejects it (`Asset too large`); it stays same-origin in
`apps/web/public/models/want/` and is not on the CDN. Every other roster model
is under the cap and is deployed.
```powershell
cd "D:\AI app development\amoji-cast-cdn"
npx wrangler deploy
```

That directory's `wrangler.jsonc` is already the range-capable one:

```jsonc
{
  "name": "amoji-cast-cdn",
  "compatibility_date": "2026-12-01",
  "main": "worker.js",
  "assets": {
    "directory": "./public",
    "binding": "ASSETS",
    "run_worker_first": true
  },
  "ai": {
    "binding": "AI"
  }
}
```

`run_worker_first` is required: without it Cloudflare serves the asset before
the Worker and the range handler never runs.

### Verify live (after deploy)

```powershell
curl.exe -sS -I "https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a148-iinchou-jk.vrm"
# expect: 200, Content-Length: 15243800, Accept-Ranges: bytes

curl.exe -sS -D - -o NUL -H "Range: bytes=0-15" "https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a148-iinchou-jk.vrm"
# expect: 206, Content-Range: bytes 0-15/15243800, Content-Length: 16
```

## Note on `_headers`

`public/_headers` still carries the CORS / immutable cache headers for the
static assets. The Worker sets the same headers explicitly, so the file is
harmless and remains a fallback if the Worker is ever removed.
