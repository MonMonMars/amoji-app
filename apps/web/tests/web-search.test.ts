import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  WEB_SEARCH_DEADLINE_MS,
  resetWebSearchRuntimeForTests,
  searchWeb,
  webLookup,
  webSearchMissLine,
} from '../lib/web-search';

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const BING_LEDE =
  'Bitcoin fell below sixty thousand dollars on Friday as technology shares weakened.';

function bingBridge(): Response {
  return jsonRes({
    status: 'ok',
    items: [
      {
        title: 'Bitcoin slips below $60,000 as tech shares weaken',
        description: BING_LEDE,
        link: 'https://www.bing.com/news/apiclick.aspx?url=example',
        pubDate: '2026-11-28 10:00:00',
      },
      {
        title: 'Read more about crypto',
        description: '<a href="#">Read more</a>',
        link: '',
        pubDate: '',
      },
    ],
  });
}

function googleBridge(): Response {
  return jsonRes({
    status: 'ok',
    items: [
      {
        title: 'Bitcoin steadies after a sharp weekly fall - Example News',
        description: '<a href="#">Bitcoin steadies after a sharp weekly fall</a> Example News',
        link: 'https://news.google.com/rss/articles/abc',
        pubDate: '2026-11-28 12:00:00',
      },
    ],
  });
}

const WIKI = { query: { pages: { '1': { index: 1, title: 'Bitcoin', extract: 'Bitcoin is a decentralised digital currency.' } } } };
const DDG = { Heading: 'Bitcoin', AbstractText: 'Bitcoin is a cryptocurrency.', RelatedTopics: [] };

interface Router {
  (url: string, init?: RequestInit): Response | Promise<Response>;
}

function routedFetch(calls: string[]): typeof fetch {
  const router: Router = (url) => {
    calls.push(url);
    if (url.includes('api.search.brave.com')) {
      return jsonRes({ web: { results: [{ title: 'Brave result', description: 'A brave snippet about bitcoin.', url: 'https://brave.example/a' }] } });
    }
    if (url.includes('api.rss2json.com')) {
      if (url.includes('bing.com%2Fnews') || url.includes('bing.com/news')) return bingBridge();
      if (url.includes('news.google.com')) return googleBridge();
      return jsonRes({ status: 'error' }, 500);
    }
    if (url.includes('wikipedia.org')) return jsonRes(WIKI);
    if (url.includes('api.duckduckgo.com')) return jsonRes(DDG);
    return new Response('', { status: 404 });
  };
  return (async (input: RequestInfo | URL, init?: RequestInit) => router(String(input), init)) as typeof fetch;
}

function failingFetch(calls: string[]): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    calls.push(String(input));
    return new Response('', { status: 404 });
  }) as typeof fetch;
}

describe('web-search provider chain', () => {
  beforeEach(() => resetWebSearchRuntimeForTests());

  it('uses the keyless Bing News lane when no key is configured', async () => {
    const calls: string[] = [];
    const result = await searchWeb('bitcoin price today', {
      lang: 'en',
      fetch: routedFetch(calls),
      cache: new Map(),
      now: 1_000_000,
    });
    expect(result.found).toBe(true);
    expect(result.snippets.join(' ')).toContain('sixty thousand dollars');
    expect(result.snippets.join(' ')).not.toContain('Read more');
    expect(calls.some((u) => u.includes('api.search.brave.com'))).toBe(false);
    expect(calls.some((u) => u.includes('api.rss2json.com'))).toBe(true);
  });

  it('prefers a server-side Brave key and never calls Wikipedia with it', async () => {
    const calls: string[] = [];
    const result = await searchWeb('bitcoin price', {
      lang: 'en',
      fetch: routedFetch(calls),
      cache: new Map(),
      braveKey: 'test-key',
      now: 1_000_000,
    });
    expect(result.provider).toBe('brave');
    expect(result.snippets.join(' ')).toContain('brave snippet');
    expect(calls.some((u) => u.includes('wikipedia.org'))).toBe(false);
  });

  it('falls through to the keyless lane when a Brave key stops working', async () => {
    const calls: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      if (url.includes('api.search.brave.com')) return new Response('', { status: 401 });
      if (url.includes('api.rss2json.com')) return bingBridge();
      if (url.includes('wikipedia.org')) return jsonRes(WIKI);
      if (url.includes('api.duckduckgo.com')) return jsonRes(DDG);
      return new Response('', { status: 404 });
    }) as typeof fetch;
    const result = await searchWeb('bitcoin price', {
      lang: 'en',
      fetch: fetchImpl,
      cache: new Map(),
      braveKey: 'expired-key',
      now: 1_000_000,
    });
    expect(result.found).toBe(true);
    expect(result.snippets.join(' ')).toContain('sixty thousand dollars');
  });

  it('uses a configured edge proxy first', async () => {
    const calls: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      if (url.startsWith('https://search.example.workers.dev/search')) {
        return jsonRes({
          results: [
            {
              title: 'Live result',
              url: 'https://news.example/a',
              snippet: 'A clean extracted sentence about the match.',
              body: 'A clean extracted sentence about the match. Another sentence with the final score.',
            },
          ],
        });
      }
      return new Response('', { status: 404 });
    }) as typeof fetch;
    const result = await searchWeb('who won the match', {
      lang: 'en',
      fetch: fetchImpl,
      cache: new Map(),
      proxyUrl: 'https://search.example.workers.dev/',
      now: 1_000_000,
    });
    expect(result.provider).toBe('proxy');
    expect(result.snippets.join(' ')).toContain('final score');
    expect(calls).toHaveLength(1);
  });

  it('serves a repeat query from the TTL cache without hitting a provider', async () => {
    const calls: string[] = [];
    const opts = { lang: 'en', fetch: routedFetch(calls), cache: new Map(), now: 2_000_000 };
    await searchWeb('bitcoin price', opts);
    const firstCount = calls.length;
    expect(firstCount).toBeGreaterThan(0);
    await searchWeb('bitcoin price', opts);
    expect(calls.length).toBe(firstCount);
  });

  it('caps a burst and refuses without touching a provider', async () => {
    const calls: string[] = [];
    const fetchImpl = routedFetch(calls);
    for (let i = 0; i < 20; i += 1) {
      await searchWeb(`query number ${i}`, { lang: 'en', fetch: fetchImpl, cache: new Map(), now: 3_000_000, rateLimit: true });
    }
    const before = calls.length;
    const refused = await searchWeb('query number 21', {
      lang: 'en',
      fetch: fetchImpl,
      cache: new Map(),
      now: 3_000_000,
      rateLimit: true,
    });
    expect(refused.provider).toBe('rate-limited');
    expect(refused.found).toBe(false);
    expect(calls.length).toBe(before);
  });

  it('falls back to the keyless lane when the Worker errors (no key, no hang)', async () => {
    const calls: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      if (url.startsWith('https://search.example.workers.dev/search')) {
        return new Response('worker exploded', { status: 500 });
      }
      if (url.includes('api.rss2json.com')) return bingBridge();
      if (url.includes('wikipedia.org')) return jsonRes(WIKI);
      if (url.includes('api.duckduckgo.com')) return jsonRes(DDG);
      return new Response('', { status: 404 });
    }) as typeof fetch;
    const result = await searchWeb('bitcoin price', {
      lang: 'en',
      fetch: fetchImpl,
      cache: new Map(),
      proxyUrl: 'https://search.example.workers.dev',
      now: 7_000_000,
    });
    expect(result.found).toBe(true);
    expect(result.provider).toContain('bing-news');
    expect(calls[0]).toContain('workers.dev');
  });

  it('never hangs when a provider ignores the abort signal (hard deadline)', async () => {
    vi.useFakeTimers();
    try {
      // A dead proxy / unresponsive host that never settles and never honours
      // AbortSignal. The reply must still be released by the deadline.
      const neverFetch = (() => new Promise<Response>(() => {})) as unknown as typeof fetch;
      const pending = webLookup('who won the match', {
        lang: 'en',
        fetch: neverFetch,
        cache: new Map(),
        now: 8_000_000,
        rateLimit: false,
      });
      await vi.advanceTimersByTimeAsync(WEB_SEARCH_DEADLINE_MS + 50);
      const result = await pending;
      expect(result.found).toBe(false);
      expect(result.snippets).toEqual([]);
      expect(result.provider).toBe('timeout');
    } finally {
      vi.useRealTimers();
    }
  });

  it('returns an honest miss (no invented facts) when every provider fails', async () => {
    const calls: string[] = [];
    const result = await webLookup('who won the match yesterday', {
      lang: 'en',
      fetch: failingFetch(calls),
      cache: new Map(),
      now: 4_000_000,
    });
    expect(result.found).toBe(false);
    expect(result.snippets).toEqual([]);
    expect(result.provider).toBe('none');
  });

  it('has an honest not-found line in all four languages', () => {
    const lines = ['en', 'zh', 'ja', 'yue'].map((lang) => webSearchMissLine(lang));
    for (const line of lines) expect(line.trim().length).toBeGreaterThan(4);
    expect(new Set(lines).size).toBe(4);
    expect(lines[0]).toMatch(/couldn't find/i);
  });

  it('keeps every provider request keyless in the client module', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const lib = path.join(process.cwd(), 'lib', 'web-search.ts');
    const source = fs.readFileSync(lib, 'utf8');
    // A keyed provider may only receive a caller-supplied key. Nothing in this
    // module may read a BRAVE/NEXT_PUBLIC secret from the environment.
    expect(source).not.toMatch(/BRAVE_SEARCH_API_KEY|NEXT_PUBLIC_BRAVE/);
    expect(source).toContain('opts.braveKey');
  });
});
