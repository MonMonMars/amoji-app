// Real web search for a static (GitHub Pages) companion.
//
// Why this module exists
// ----------------------
// Before this, the "search" lane was DuckDuckGo *instant answers* plus
// Wikipedia (`api.duckduckgo.com` returns only abstracts/disambiguation, not
// web results). Arbitrary live questions — "who won last night", "what is the
// price of X" — therefore came back empty. The prompt already promised live
// lookup; the capability behind it was too thin.
//
// Execution path (the important constraint)
// -----------------------------------------
// The published site is a Next static export on GitHub Pages: there is no Node
// server, so `app/api/*` route handlers cannot run there. The search therefore
// runs in the BROWSER, through providers that are CORS-open and keyless:
//   · Bing News RSS search via rss2json.com  (real ledes, CORS-aware)
//   · Google News RSS search via rss2json.com (headline coverage)
//   · Wikipedia search API                    (`origin=*`)
//   · DuckDuckGo Instant Answer API           (`Access-Control-Allow-Origin: *`)
// All are free. When `NEXT_PUBLIC_SEARCH_PROXY` points at the optional
// Cloudflare Worker in server/amoji-search-proxy, the Worker runs the search
// (and article extraction) server-side and can use a Brave key that never
// ships in the bundle. A Brave key passed by the Node caller is also honoured.
// There is no `NEXT_PUBLIC_*` secret anywhere in this file.
//
// CORS risk: Bing/Google News are fetched through rss2json because their own
// RSS endpoints do not allow browser CORS. If rss2json is unavailable, the
// chain degrades to Wikipedia + DuckDuckGo and then to the honest miss line —
// it never dead-ends and never invents a fact.

import { cleanSnippet, extractArticle } from './web-extract';
import { webSearchMissLine } from './web-summary';

export { webSearchMissLine };

export type SearchLang = 'yue' | 'zh' | 'ja' | 'en';

export type SearchSource =
  | 'proxy'
  | 'brave'
  | 'bing-news'
  | 'google-news'
  | 'wikipedia'
  | 'duckduckgo';

export interface WebSearchHit {
  title: string;
  url?: string;
  /** Clean, chrome-free text safe to put in the prompt. */
  snippet: string;
  /** Optional longer extracted body (proxy / Wikipedia). */
  body?: string;
  source: SearchSource;
  publishedAt?: number;
}

export interface WebSearchResult {
  query: string;
  hits: WebSearchHit[];
  /** 1–2 formatted lines for the `Web:` fact block. */
  snippets: string[];
  /** Providers that actually contributed a hit, for logs/diagnostics. */
  provider: string;
  found: boolean;
}

export interface WebSearchOptions {
  lang?: string;
  /** Injected in tests; defaults to globalThis.fetch. */
  fetch?: typeof fetch;
  /** Reuse the live-tools HTTP cache (`Map<url, {at, body}>`). */
  cache?: Map<string, { at: number; body: string }>;
  /** Server-only Brave key. Never pass a `NEXT_PUBLIC_*` value here. */
  braveKey?: string;
  rssKey?: string;
  /** Optional Worker origin (defaults to NEXT_PUBLIC_SEARCH_PROXY). */
  proxyUrl?: string;
  now?: number;
  maxHits?: number;
  /** Default: on in the browser, off in Node (the API has its own limits). */
  rateLimit?: boolean;
}

/** One query cycle is cached so a repeat inside the window costs nothing. */
export const WEB_SEARCH_CACHE_TTL_MS = 6 * 60 * 1000;
/** Burst cap per browser tab — protects free providers from a tap storm. */
export const WEB_SEARCH_RATE_WINDOW_MS = 60 * 1000;
export const WEB_SEARCH_RATE_MAX = 20;
/**
 * Hard ceiling for one lookup cycle. The per-request abort is 5 s, but a
 * provider (or an edge Worker) can ignore the abort, or the proxy can time out
 * and then the keyless lane runs. Without this bound `gatherLiveContext` would
 * await a promise that may never settle and the chat reply would never start —
 * the thinking placeholder would sit there forever. Expiring is silent: the
 * caller gets no snippets and answers normally.
 */
export const WEB_SEARCH_DEADLINE_MS = 9_000;

export const WEB_SEARCH_RULE =
  'Web facts rule: tell the user in your OWN words in 2–5 finished spoken sentences. ' +
  'Do not recite or lightly reword the snippets sentence by sentence, and never read bullets, headings, ' +
  'navigation, cookie text, URLs, site names or publisher names aloud. Use only names, numbers and dates ' +
  'that appear in the facts above. If the facts do not answer the question, say plainly that you could not ' +
  'find it — never say you cannot search.';

type Cache = Map<string, { at: number; body: string }>;

interface Ctx {
  fetchImpl: typeof fetch;
  cache?: Cache;
  now: number;
  timeoutMs: number;
}

const BING_LOCALE: Record<SearchLang, { setlang: string; cc: string }> = {
  yue: { setlang: 'zh-hk', cc: 'hk' },
  zh: { setlang: 'zh-cn', cc: 'cn' },
  ja: { setlang: 'ja-jp', cc: 'jp' },
  en: { setlang: 'en-us', cc: 'us' },
};

const GOOGLE_LOCALE: Record<SearchLang, { hl: string; gl: string; ceid: string }> = {
  en: { hl: 'en-US', gl: 'US', ceid: 'US:en' },
  zh: { hl: 'zh-CN', gl: 'CN', ceid: 'CN:zh-Hans' },
  yue: { hl: 'zh-HK', gl: 'HK', ceid: 'HK:zh-Hant' },
  ja: { hl: 'ja', gl: 'JP', ceid: 'JP:ja' },
};

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'who', 'what', 'when', 'where', 'why', 'how', 'which', 'that', 'this',
  'of', 'in', 'on', 'at', 'to', 'for', 'and', 'or', 'with', 'about', 'from',
  'tell', 'me', 'please', 'latest', 'recent', 'today', 'tonight', 'yesterday',
  'news', 'search', 'look', 'up', 'find', 'out', 'check', 'online', 'internet',
  'current', 'currently', 'price', 'new', 'now', 'does', 'do', 'did', 'can',
  'could', 'you', 'your', 'i', 'my', 'we', 'our', 'it', 'its', 'as', 'by',
]);

let rateStamps: number[] = [];
const resultCache = new Map<string, { at: number; result: WebSearchResult }>();

/** Tests only: clear the TTL cache and the burst window. */
export function resetWebSearchRuntimeForTests(): void {
  rateStamps = [];
  resultCache.clear();
}

function asLang(lang?: string): SearchLang {
  if (lang === 'en' || lang === 'zh' || lang === 'ja' || lang === 'yue') return lang;
  return 'yue';
}

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function latinWords(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function cjkChars(text: string): string {
  return (text.match(/[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]/gu) ?? []).join('');
}

function queryTokens(query: string): string[] {
  return [...new Set(latinWords(query).filter((w) => w.length >= 3 && !STOP_WORDS.has(w)))];
}

function cjkBigrams(query: string): string[] {
  const c = cjkChars(query);
  const out: string[] = [];
  for (let i = 0; i + 2 <= c.length; i += 1) out.push(c.slice(i, i + 2));
  return out;
}

/** Cheap relevance gate so a disambiguation abstract cannot hijack a query. */
function relevant(text: string, query: string): boolean {
  const hay = text.toLowerCase();
  const bigrams = cjkBigrams(query);
  if (bigrams.length) return bigrams.some((b) => hay.includes(b));
  const tokens = queryTokens(query);
  if (!tokens.length) return true;
  return tokens.some((t) => hay.includes(t));
}

function rateLimited(now: number, on: boolean): boolean {
  if (!on) return false;
  rateStamps = rateStamps.filter((at) => now - at < WEB_SEARCH_RATE_WINDOW_MS);
  if (rateStamps.length >= WEB_SEARCH_RATE_MAX) return true;
  rateStamps.push(now);
  return false;
}

/**
 * Resolve with `fallback` after `ms`, no matter what the wrapped promise does.
 * A provider that ignores AbortSignal (or a mocked fetch in an older WebView)
 * must not be able to hold the chat reply hostage.
 */
function withDeadline<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(fallback);
    }, ms);
    // Node keeps the process alive for a pending timer; don't leak a 9 s one.
    const handle = timer as unknown as { unref?: () => void };
    if (typeof handle.unref === 'function') handle.unref();
    const settle = (value: T) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    promise.then(settle, () => settle(fallback));
  });
}

function signalAfter(ms: number): AbortSignal | undefined {
  try {
    if (typeof AbortSignal !== 'undefined' && typeof (AbortSignal as { timeout?: unknown }).timeout === 'function') {
      return AbortSignal.timeout(ms);
    }
  } catch {
    /* older WebKit */
  }
  try {
    const controller = new AbortController();
    setTimeout(() => controller.abort(), ms);
    return controller.signal;
  } catch {
    return undefined;
  }
}

async function getText(url: string, ctx: Ctx, headers?: Record<string, string>): Promise<string | null> {
  const hit = ctx.cache?.get(url);
  if (hit && ctx.now - hit.at < WEB_SEARCH_CACHE_TTL_MS) return hit.body;
  try {
    const res = await ctx.fetchImpl(url, {
      headers: {
        Accept: 'application/json, application/rss+xml, application/xml, text/xml, text/html, */*',
        ...headers,
      },
      signal: signalAfter(ctx.timeoutMs),
    });
    if (!res.ok) return null;
    const body = (await res.text()).trim();
    if (!body) return null;
    try {
      ctx.cache?.set(url, { at: ctx.now, body });
    } catch {
      /* cache is best-effort */
    }
    return body;
  } catch {
    return null;
  }
}

async function getJson(url: string, ctx: Ctx, headers?: Record<string, string>): Promise<unknown> {
  const body = await getText(url, ctx, headers);
  if (!body) return null;
  try {
    return JSON.parse(body) as unknown;
  } catch {
    return null;
  }
}

function configuredProxyUrl(explicit?: string): string {
  const direct = (explicit ?? '').trim();
  if (direct) return direct.replace(/\/+$/, '');
  try {
    if (typeof process !== 'undefined') {
      const value = (process.env.NEXT_PUBLIC_SEARCH_PROXY ?? '').trim();
      if (value) return value.replace(/\/+$/, '');
    }
  } catch {
    /* no process in some workers */
  }
  return '';
}

function rss2jsonBridge(rssUrl: string, apiKey?: string): string {
  const url = new URL('https://api.rss2json.com/v1/api.json');
  url.searchParams.set('rss_url', rssUrl);
  if (apiKey) url.searchParams.set('api_key', apiKey);
  return url.toString();
}

interface RssItem {
  title: string;
  description: string;
  content: string;
  link: string;
  pubDate: string;
}

function readRssItems(data: unknown): RssItem[] {
  const items = (data as { items?: unknown } | null)?.items;
  if (!Array.isArray(items)) return [];
  return items.map((raw) => {
    const item = (raw ?? {}) as Record<string, unknown>;
    return {
      title: str(item.title),
      description: str(item.description),
      content: str(item.content),
      link: str(item.link),
      pubDate: str(item.pubDate),
    };
  });
}

function titleOf(item: RssItem, stripPublisher: boolean): string {
  let title = cleanSnippet(item.title, 180);
  if (stripPublisher) title = title.replace(/\s+[-–—|]\s+[^-–—|]{2,40}$/u, '').trim();
  return title;
}

function snippetOf(item: RssItem, title: string): string {
  const raw = item.description || item.content;
  const snippet = cleanSnippet(raw, 320);
  if (!snippet) return '';
  const a = snippet.toLowerCase();
  const b = title.toLowerCase();
  // Google News describes an item with the headline again (plus publisher).
  if (b && (a === b || a.startsWith(b))) return '';
  return snippet;
}

function itemDate(item: RssItem): number | undefined {
  const ms = Date.parse(item.pubDate);
  return Number.isFinite(ms) ? ms : undefined;
}

async function bingNews(query: string, lang: SearchLang, ctx: Ctx, rssKey?: string): Promise<WebSearchHit[]> {
  const { setlang, cc } = BING_LOCALE[lang];
  const rss = new URL('https://www.bing.com/news/search');
  rss.searchParams.set('q', query);
  rss.searchParams.set('format', 'RSS');
  rss.searchParams.set('setlang', setlang);
  rss.searchParams.set('cc', cc);
  const data = await getJson(rss2jsonBridge(rss.toString(), rssKey), ctx);
  const hits: WebSearchHit[] = [];
  for (const item of readRssItems(data)) {
    const title = titleOf(item, false);
    if (!title) continue;
    const snippet = snippetOf(item, title) || title;
    if (!relevant(`${title} ${snippet}`, query)) continue;
    hits.push({
      title,
      ...(item.link ? { url: item.link } : {}),
      snippet,
      source: 'bing-news',
      ...(itemDate(item) ? { publishedAt: itemDate(item) } : {}),
    });
    if (hits.length >= 3) break;
  }
  return hits;
}

async function googleNews(query: string, lang: SearchLang, ctx: Ctx, rssKey?: string): Promise<WebSearchHit[]> {
  const { hl, gl, ceid } = GOOGLE_LOCALE[lang];
  const rss = new URL('https://news.google.com/rss/search');
  rss.searchParams.set('q', query);
  rss.searchParams.set('hl', hl);
  rss.searchParams.set('gl', gl);
  rss.searchParams.set('ceid', ceid);
  const data = await getJson(rss2jsonBridge(rss.toString(), rssKey), ctx);
  const hits: WebSearchHit[] = [];
  for (const item of readRssItems(data)) {
    const title = titleOf(item, true);
    if (!title) continue;
    const snippet = snippetOf(item, title) || title;
    if (!relevant(`${title} ${snippet}`, query)) continue;
    hits.push({
      title,
      ...(item.link ? { url: item.link } : {}),
      snippet,
      source: 'google-news',
      ...(itemDate(item) ? { publishedAt: itemDate(item) } : {}),
    });
    if (hits.length >= 3) break;
  }
  return hits;
}

function wikiHost(lang: SearchLang): string {
  if (lang === 'zh') return 'zh.wikipedia.org';
  if (lang === 'yue') return 'zh-yue.wikipedia.org';
  if (lang === 'ja') return 'ja.wikipedia.org';
  return 'en.wikipedia.org';
}

function wikiTitleMatches(query: string, title: string): boolean {
  const q = query.toLowerCase().normalize('NFKC');
  const t = title.toLowerCase().normalize('NFKC');
  if (!q || !t) return false;
  if (t === q || t.includes(q) || q.includes(t)) return true;
  const qt = queryTokens(query);
  const tt = new Set(latinWords(title));
  if (qt.some((token) => tt.has(token))) return true;
  const qc = cjkChars(query);
  const tc = cjkChars(title);
  for (const bigram of cjkBigrams(query)) if (tc.includes(bigram)) return true;
  if (qc.length >= 2 && tc.length >= 2) {
    for (let i = 0; i + 2 <= qc.length; i += 1) if (tc.includes(qc.slice(i, i + 2))) return true;
  }
  return false;
}

interface WikiPage {
  index?: number;
  title?: string;
  extract?: string;
}

async function wikipedia(query: string, lang: SearchLang, ctx: Ctx): Promise<WebSearchHit[]> {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: query,
    gsrlimit: '3',
    prop: 'extracts',
    exintro: '1',
    explaintext: '1',
    exchars: '1200',
    format: 'json',
    origin: '*',
  });
  const data = await getJson(`https://${wikiHost(lang)}/w/api.php?${params.toString()}`, ctx);
  const pages = (data as { query?: { pages?: Record<string, WikiPage> } } | null)?.query?.pages;
  if (!pages) return [];
  const ranked = Object.values(pages)
    .filter((page): page is WikiPage => Boolean(page?.extract && page.title))
    .sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
  const hits: WebSearchHit[] = [];
  for (const page of ranked) {
    const title = page.title!;
    if (!wikiTitleMatches(query, title)) continue;
    const body = cleanSnippet(page.extract!, 1000);
    if (body.length < 40) continue;
    hits.push({ title, snippet: cleanSnippet(body, 360), body, source: 'wikipedia' });
    if (hits.length >= 1) break;
  }
  return hits;
}

async function duckDuckGo(query: string, ctx: Ctx): Promise<WebSearchHit[]> {
  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
  const data = await getJson(url, ctx);
  if (!data || typeof data !== 'object') return [];
  const d = data as {
    Heading?: string;
    AbstractText?: string;
    RelatedTopics?: Array<{ Text?: string; Topics?: Array<{ Text?: string }> }>;
  };
  const hits: WebSearchHit[] = [];
  const heading = str(d.Heading);
  const abstract = cleanSnippet(str(d.AbstractText), 360);
  if (abstract && relevant(`${heading} ${abstract}`, query)) {
    hits.push({
      title: heading || cleanSnippet(abstract, 80),
      snippet: abstract,
      body: cleanSnippet(str(d.AbstractText), 900),
      source: 'duckduckgo',
    });
  }
  for (const item of d.RelatedTopics ?? []) {
    const text = cleanSnippet(str(item.Text), 280);
    if (text && relevant(text, query)) {
      hits.push({
        title: cleanSnippet(text, 80),
        snippet: text,
        source: 'duckduckgo',
      });
      if (hits.length >= 2) break;
    }
  }
  return hits;
}

async function braveSearch(query: string, key: string, ctx: Ctx): Promise<WebSearchHit[]> {
  const url = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=5`;
  const data = await getJson(url, ctx, { 'X-Subscription-Token': key });
  const results = (data as { web?: { results?: Array<Record<string, unknown>> } } | null)?.web?.results;
  if (!Array.isArray(results)) return [];
  const hits: WebSearchHit[] = [];
  for (const row of results) {
    const title = cleanSnippet(str(row.title), 180);
    const description = cleanSnippet(str(row.description), 320);
    if (!title && !description) continue;
    hits.push({
      title: title || cleanSnippet(description, 80),
      ...(str(row.url) ? { url: str(row.url) } : {}),
      snippet: description || title,
      source: 'brave',
    });
    if (hits.length >= 4) break;
  }
  return hits;
}

interface ProxyRow {
  title?: unknown;
  url?: unknown;
  snippet?: unknown;
  body?: unknown;
  text?: unknown;
}

async function proxySearch(base: string, query: string, lang: SearchLang, ctx: Ctx): Promise<WebSearchHit[]> {
  const url = `${base}/search?q=${encodeURIComponent(query)}&lang=${lang}`;
  const data = await getJson(url, ctx);
  const rows = (data as { results?: ProxyRow[]; items?: ProxyRow[] } | null);
  const list = Array.isArray(rows?.results) ? rows.results : Array.isArray(rows?.items) ? rows.items : [];
  const hits: WebSearchHit[] = [];
  for (const row of list) {
    const title = cleanSnippet(str(row?.title), 180);
    const snippet = cleanSnippet(str(row?.snippet), 360) || cleanSnippet(str(row?.body), 360);
    const bodyRaw = str(row?.body) || str(row?.text);
    const body = bodyRaw ? cleanSnippet(bodyRaw, 1100) : undefined;
    if (!title && !snippet && !body) continue;
    const text = snippet || cleanSnippet(body ?? '', 360);
    hits.push({
      title: title || cleanSnippet(text, 80),
      ...(str(row?.url) ? { url: str(row.url) } : {}),
      snippet: text,
      ...(body ? { body } : {}),
      source: 'proxy',
    });
    if (hits.length >= 4) break;
  }
  return hits;
}

function hitScore(hit: WebSearchHit, query: string, now: number): number {
  const tokens = queryTokens(query);
  const hay = `${hit.title} ${hit.snippet}`.toLowerCase();
  let score = 0;
  for (const token of tokens) {
    if (hay.includes(token)) score += token.length >= 5 ? 2 : 1;
  }
  for (const bigram of cjkBigrams(query)) if (hay.includes(bigram)) score += 1;
  if (hit.source === 'brave' || hit.source === 'proxy' || hit.source === 'wikipedia') score += 1;
  if (hit.publishedAt && now - hit.publishedAt < 7 * 86_400_000) score += 1;
  return score;
}

function dedupeHits(hits: WebSearchHit[]): WebSearchHit[] {
  const out: WebSearchHit[] = [];
  for (const hit of hits) {
    const key = (hit.title || hit.snippet).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().slice(0, 56);
    if (!key) continue;
    if (out.some((other) => {
      const otherKey = (other.title || other.snippet).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().slice(0, 56);
      return otherKey === key || otherKey.includes(key) || key.includes(otherKey);
    })) continue;
    out.push(hit);
  }
  return out;
}

/** 1–2 clean lines for `Web: …` — the model summarises these, never speaks them raw. */
export function hitsToSnippets(hits: WebSearchHit[], max = 2): string[] {
  const out: string[] = [];
  for (const hit of hits) {
    const title = cleanSnippet(hit.title, 140);
    const text = cleanSnippet(hit.body || hit.snippet, hit.body ? 380 : 240);
    if (!text && !title) continue;
    const line = !text || text.toLowerCase() === title.toLowerCase()
      ? title
      : title && !text.toLowerCase().startsWith(title.toLowerCase())
        ? `${title} — ${text}`
        : text;
    if (line) out.push(line);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Real lookup, with no self-imposed ceiling — wrapped by `searchWeb` below so
 * every caller is bounded even when a provider never settles.
 */
async function searchWebUnbounded(query: string, opts: WebSearchOptions = {}): Promise<WebSearchResult> {
  const q = query.replace(/\s+/g, ' ').trim().slice(0, 180);
  const lang = asLang(opts.lang);
  const now = opts.now ?? Date.now();
  const fetchImpl = opts.fetch ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : undefined);
  const empty: WebSearchResult = { query: q, hits: [], snippets: [], provider: 'none', found: false };
  if (!q || !fetchImpl) return empty;

  const cacheKey = `websearch:${lang}:${q.toLowerCase()}`;
  const cached = resultCache.get(cacheKey);
  if (cached && now - cached.at < WEB_SEARCH_CACHE_TTL_MS) return cached.result;

  const limitOn = opts.rateLimit ?? (typeof window !== 'undefined');
  if (rateLimited(now, limitOn)) {
    return { ...empty, provider: 'rate-limited' };
  }

  const ctx: Ctx = { fetchImpl, cache: opts.cache, now, timeoutMs: 5_000 };
  const providerNames: string[] = [];

  const finish = (hits: WebSearchHit[], provider: string): WebSearchResult => {
    const ranked = dedupeHits(hits)
      .sort((a, b) => hitScore(b, q, now) - hitScore(a, q, now))
      .slice(0, opts.maxHits ?? 4);
    const snippets = hitsToSnippets(ranked);
    const result: WebSearchResult = {
      query: q,
      hits: ranked,
      snippets,
      provider: provider || 'none',
      found: ranked.length > 0,
    };
    if (result.found) resultCache.set(cacheKey, { at: now, result });
    return result;
  };

  // 1) Optional edge Worker: server-side keys (Brave) + article extraction.
  const proxy = configuredProxyUrl(opts.proxyUrl);
  if (proxy) {
    try {
      const rows = await proxySearch(proxy, q, lang, ctx);
      if (rows.length) return finish(rows, 'proxy');
    } catch {
      /* fall through to the keyless lane */
    }
  }

  // 2) Brave when the caller has a server-side key. Never read NEXT_PUBLIC_*.
  if (opts.braveKey) {
    try {
      const rows = await braveSearch(q, opts.braveKey, ctx);
      if (rows.length) return finish(rows, 'brave');
    } catch {
      /* a dead key must degrade to the keyless lane */
    }
    // With a key configured, the old code skipped Wikipedia; keep that shape.
    const newsOnly = await Promise.allSettled([
      bingNews(q, lang, ctx, opts.rssKey),
      googleNews(q, lang, ctx, opts.rssKey),
    ]);
    const hits = newsOnly.flatMap((row) => (row.status === 'fulfilled' ? row.value : []));
    return finish(hits, [...new Set(hits.map((h) => h.source))].join('+'));
  }

  // 3) Keyless lane — browser-safe, CORS-open, no key.
  const results = await Promise.allSettled([
    bingNews(q, lang, ctx, opts.rssKey),
    googleNews(q, lang, ctx, opts.rssKey),
    wikipedia(q, lang, ctx),
    duckDuckGo(q, ctx),
  ]);
  const hits: WebSearchHit[] = [];
  for (const result of results) {
    if (result.status !== 'fulfilled') continue;
    for (const hit of result.value) {
      hits.push(hit);
      if (!providerNames.includes(hit.source)) providerNames.push(hit.source);
    }
  }
  return finish(hits, providerNames.join('+'));
}

/**
 * Bounded public entry point. Always resolves inside `WEB_SEARCH_DEADLINE_MS`
 * with either real snippets or an honest empty result — never rejects, never
 * hangs, so a dead proxy/provider cannot stall the reply.
 */
export async function searchWeb(query: string, opts: WebSearchOptions = {}): Promise<WebSearchResult> {
  const q = query.replace(/\s+/g, ' ').trim().slice(0, 180);
  const timedOut: WebSearchResult = { query: q, hits: [], snippets: [], provider: 'timeout', found: false };
  return withDeadline(searchWebUnbounded(query, opts), WEB_SEARCH_DEADLINE_MS, timedOut);
}

/** Convenience wrapper for live-tools: the 1–2 prompt lines, or none. */
export async function webLookup(
  query: string,
  opts: WebSearchOptions = {},
): Promise<{ snippets: string[]; provider: string; found: boolean }> {
  const result = await searchWeb(query, opts);
  return { snippets: result.snippets, provider: result.provider, found: result.found };
}

/**
 * Extract an article body from HTML (used by the optional Worker and by
 * callers that already have a CORS-open/same-origin document).
 */
export function extractArticleBody(
  html: string,
  opts: { url?: string; maxChars?: number } = {},
): { title: string; text: string; site: string } {
  return extractArticle(html, opts);
}

export { extractArticle };
