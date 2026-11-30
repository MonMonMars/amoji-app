# amoji-search (optional edge search)

The published GitHub Pages build is a **static export**: there is no Node
server, so `apps/web/app/api/*` route handlers do not run in production. The
browser lane in `apps/web/lib/web-search.ts` therefore uses keyless,
CORS-open providers (Bing/Google News RSS via rss2json, Wikipedia,
DuckDuckGo). That is enough for live news and general lookups, but:

- rss2json can be rate-limited for a busy IP;
- a Brave key must never ship in the browser bundle;
- full-article extraction needs a server that can fetch arbitrary pages.

This Worker is the one-time, free upgrade that solves all three. If it is not
deployed, the app keeps working on the keyless lane — nothing breaks.

## Deploy (one time, free)

```bash
cd server/amoji-search-proxy
npx wrangler deploy
# Optional Brave free tier (2k queries/month); the key stays on the Worker:
npx wrangler secret put BRAVE_SEARCH_API_KEY
```

Then point the web build at it. Either set `NEXT_PUBLIC_SEARCH_PROXY` in
`apps/web/.env.local` for a local build, or add the repo Actions **variable**
`AMOJI_SEARCH_PROXY` (Settings → Secrets and variables → Actions → Variables)
so `.github/workflows/pages.yml` publishes it:

```text
NEXT_PUBLIC_SEARCH_PROXY=https://amoji-search.<you>.workers.dev
```

No trailing slash. No key is ever read by the browser.

## API

`GET /search?q=<query>&lang=yue|zh|ja|en`

```json
{
  "query": "bitcoin price",
  "lang": "en",
  "provider": "keyless",
  "results": [
    {
      "title": "Bitcoin slips below $60,000",
      "url": "https://…",
      "snippet": "Bitcoin fell below sixty thousand dollars…",
      "body": "Clean extracted article text, capped at 1100 characters."
    }
  ]
}
```

- `provider` is `brave` when a key is configured, otherwise `keyless`.
- `body` is present only when the article page could be fetched and extracted.
- Per-IP burst cap: 20 requests/minute. Query results are cached 5 minutes at
  the edge (Cloudflare Cache API).
- CORS is allow-listed by `AMOJI_CORS_ORIGIN` (defaults to the Pages origin).

## Limits

Cloudflare Workers free plan: 100,000 requests/day, 10 ms CPU per request.
Brave free plan (optional): 2,000 queries/month. The keyless chain needs no
key and no payment method.

## Extraction

The Worker has a dependency-free copy of the extractor. The canonical,
unit-tested version is `apps/web/lib/web-extract.ts`; if you change the
extraction rules, update both and run `apps/web` tests.
