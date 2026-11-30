// The optional Cloudflare search Worker (server/amoji-search-proxy) is the
// only server-side lane the static build can call. It has no build step, so a
// ReferenceError there turns every proxied search into a 500 that the client
// silently has to fall back from. Exercise the real handler with a mocked
// upstream fetch so that class of bug fails here instead of in production.
import { afterEach, describe, expect, it, vi } from 'vitest';

// Plain ESM worker with no type declarations by design.
import worker from '../../../server/amoji-search-proxy/worker.js';

const BING_RSS = `<?xml version="1.0"?><rss><channel><item>
  <title>Bitcoin slips below $60,000 as tech shares weaken</title>
  <description>Bitcoin fell below sixty thousand dollars on Friday as technology shares weakened.</description>
  <link>https://news.example/bitcoin</link>
  <pubDate>Sat, 28 Nov 2026 10:00:00 GMT</pubDate>
</item></channel></rss>`;

function responseFor(url: string): Response {
  if (url.includes('bing.com/news')) {
    return new Response(BING_RSS, { headers: { 'content-type': 'application/rss+xml' } });
  }
  if (url.includes('wikipedia.org')) {
    return new Response(
      JSON.stringify({ query: { pages: { 1: { index: 1, title: 'Bitcoin', extract: 'Bitcoin is a digital currency.' } } } }),
      { headers: { 'content-type': 'application/json' } },
    );
  }
  if (url.includes('duckduckgo.com')) {
    return new Response(JSON.stringify({ Heading: 'Bitcoin', AbstractText: 'Bitcoin is a cryptocurrency.' }), {
      headers: { 'content-type': 'application/json' },
    });
  }
  // Article pages are unreachable: enrich() must keep the feed snippet.
  return new Response('', { status: 502 });
}

const env = { AMOJI_CORS_ORIGIN: 'https://monmonmars.github.io' };

describe('search Worker', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('answers GET /search with results and CORS for the Pages origin', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => responseFor(String(input))));
    const req = new Request('https://search.example/search?q=bitcoin&lang=en', {
      headers: { origin: 'https://monmonmars.github.io' },
    });
    const res = await worker.fetch(req, env);
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe('https://monmonmars.github.io');
    const body = (await res.json()) as { results?: Array<{ title?: string; snippet?: string }> };
    expect(Array.isArray(body.results)).toBe(true);
    expect(body.results!.length).toBeGreaterThan(0);
    expect(body.results![0]!.title).toContain('Bitcoin');
    expect(body.results![0]!.snippet).not.toMatch(/<[a-z]/i);
  });

  it('rejects a missing query and still keeps the CORS header', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => responseFor(String(input))));
    const res = await worker.fetch(new Request('https://search.example/search', { headers: { origin: 'https://monmonmars.github.io' } }), env);
    expect(res.status).toBe(400);
    expect(res.headers.get('access-control-allow-origin')).toBe('https://monmonmars.github.io');
  });

  it('answers the health probe and unknown paths without throwing', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => responseFor(String(input))));
    expect((await worker.fetch(new Request('https://search.example/health'), env)).status).toBe(200);
    expect((await worker.fetch(new Request('https://search.example/nope'), env)).status).toBe(404);
  });
});
