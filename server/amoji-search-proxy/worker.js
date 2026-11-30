// Amoji search Worker — the optional server-side lane for the static site.
//
// GitHub Pages cannot run a Node API, so the published bundle calls this
// Worker only when NEXT_PUBLIC_SEARCH_PROXY is set. The Worker:
//   · runs real web/news search (Brave if a key is configured, else keyless
//     Bing News RSS + Google News RSS + Wikipedia + DuckDuckGo);
//   · fetches the top articles and extracts clean readable text;
//   · keeps every key server-side;
//   · rate-limits per IP and caches query results at the edge.
//
// Cost: Cloudflare Workers free plan (100k requests/day). Brave's free plan is
// optional (2k queries/month). The keyless chain needs no key at all.
//
// Deploy (one time, free):
//   cd server/amoji-search-proxy && npx wrangler deploy
//   # optional: npx wrangler secret put BRAVE_SEARCH_API_KEY
// Then set NEXT_PUBLIC_SEARCH_PROXY=https://amoji-search.<you>.workers.dev
//
// The canonical, unit-tested extractor is apps/web/lib/web-extract.ts. This
// Worker needs a dependency-free copy because it is bundled on its own.

const CACHE_TTL_SECONDS = 300;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 20;
const FETCH_TIMEOUT_MS = 7_000;
const BODY_MAX_CHARS = 1100;

const rateBuckets = new Map();

function cors(origin, env) {
  const allowed = (env.AMOJI_CORS_ORIGIN || 'https://monmonmars.github.io')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allow = allowed.includes(origin) ? origin : allowed[0] || '*';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

function signalAfter(ms) {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

async function fetchText(url, options) {
  try {
    const res = await fetch(url, { ...options, signal: signalAfter(FETCH_TIMEOUT_MS) });
    if (!res.ok) return null;
    const body = (await res.text()).trim();
    return body || null;
  } catch {
    return null;
  }
}

async function fetchJson(url, options) {
  const body = await fetchText(url, { headers: { accept: 'application/json', ...(options && options.headers) } });
  if (!body) return null;
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

function clip(text, max) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : `${t.slice(0, Math.max(1, max - 1)).trim()}…`;
}

function decodeEntities(input) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”' };
  return String(input || '')
    .replace(/&#(x?)([0-9a-f]+);/gi, (m, hex, code) => {
      const n = parseInt(code, hex ? 16 : 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
    })
    .replace(/&([a-z][a-z0-9]+);/gi, (m, name) => named[name.toLowerCase()] ?? m);
}

function htmlToText(html) {
  let s = String(html || '');
  s = s.replace(/<!--[\s\S]*?-->/g, ' ');
  s = s.replace(/<(script|style|noscript|template|svg|iframe|object|embed|canvas|form|nav|footer|header|aside|button|select|input|textarea)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ');
  s = s.replace(/<(input|br|hr|img|source|track|wbr|meta|link)\b[^>]*>/gi, (_m, tag) => (/^(br|hr)$/i.test(tag) ? '\n' : ' '));
  s = s.replace(/<\/?(?:article|section|div|p|li|ul|ol|h[1-6]|blockquote|pre|tr|td|th|table|main|figure|figcaption)\b[^>]*>/gi, '\n');
  s = s.replace(/<[^>]+>/g, ' ');
  s = decodeEntities(s).replace(/\u00a0/g, ' ');
  return s
    .split('\n')
    .map((line) => line.replace(/[ \t\f\v]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const NAV_LINE = /^(?:home|homepage|menu|search|sign in|sign up|log in|login|subscribe|newsletter|share|advertisement|sponsored|related(?: articles)?|recommended|read more|continue reading|skip to (?:content|navigation)|follow us|contact|about|privacy(?: policy)?|terms|cookies?(?: policy| settings)?|we use cookies|accept (?:all )?cookies|all rights reserved|back to top|download (?:the )?app|open in app|watch now|listen now|live updates?)\b/i;

function stripChrome(text) {
  const out = [];
  const seen = new Set();
  for (const raw of String(text || '').split(/\n+/)) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (!line || NAV_LINE.test(line)) continue;
    if (line.length < 140 && /(?:all rights reserved|©|copyright\b|we use cookies)/i.test(line)) continue;
    if ((line.match(/\|/g) || []).length >= 2 && line.length < 80) continue;
    const key = line.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(line);
  }
  return out.join('\n');
}

function clipAtSentence(text, max) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const head = t.slice(0, max);
  for (let i = head.length - 1; i >= Math.floor(head.length * 0.55); i -= 1) {
    if (/[.!?。！？；;]/u.test(head[i])) return head.slice(0, i + 1).trim();
  }
  return `${head.trim()}…`;
}

function extractArticle(html, url) {
  const source = String(html || '');
  const title =
    (source.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) || [])[1] ||
    (source.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] ||
    (source.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] ||
    '';
  const articles = [...source.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi)].map((m) => m[1] || '');
  const mains = [...source.matchAll(/<main\b[^>]*>([\s\S]*?)<\/main>/gi)].map((m) => m[1] || '');
  const body = (source.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i) || [])[1] || source;
  const pick = (blocks) => blocks.sort((a, b) => htmlToText(b).length - htmlToText(a).length)[0];
  const container = pick(articles) || pick(mains) || body;
  let text = stripChrome(htmlToText(container));
  if (text.length < 160) text = stripChrome(htmlToText(body));
  let site = '';
  try { site = new URL(url).hostname.replace(/^www\./i, ''); } catch { /* ignore */ }
  return { title: clip(decodeEntities(title).replace(/\s*[-–—|]\s*[^-–—|]{2,40}$/u, ''), 180), text: clipAtSentence(text, BODY_MAX_CHARS), site };
}

const LOCALE = {
  yue: { bing: ['zh-hk', 'hk'], google: ['zh-HK', 'HK', 'HK:zh-Hant'] },
  zh: { bing: ['zh-cn', 'cn'], google: ['zh-CN', 'CN', 'CN:zh-Hans'] },
  ja: { bing: ['ja-jp', 'jp'], google: ['ja', 'JP', 'JP:ja'] },
  en: { bing: ['en-us', 'us'], google: ['en-US', 'US', 'US:en'] },
};

function langOf(value) {
  return value === 'en' || value === 'zh' || value === 'ja' || value === 'yue' ? value : 'yue';
}

function parseItems(xml) {
  const items = String(xml || '').match(/<item\b[\s\S]*?<\/item>/gi) || [];
  return items.map((item) => {
    const pick = (tag) => {
      const m = item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return m ? decodeEntities(m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')) : '';
    };
    return { title: pick('title'), description: pick('description'), content: pick('content:encoded') || pick('content'), link: pick('link'), pubDate: pick('pubDate') };
  });
}

function cleanText(raw, max) {
  return clipAtSentence(stripChrome(htmlToText(raw).replace(/https?:\/\/\S+/gi, ' ')), max);
}

async function braveSearch(query, key) {
  const data = await fetchJson(
    `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=5`,
    { headers: { 'X-Subscription-Token': key } },
  );
  const rows = data && data.web && Array.isArray(data.web.results) ? data.web.results : [];
  return rows.map((row) => ({
    title: cleanText(row.title, 180),
    url: row.url || '',
    snippet: cleanText(row.description, 320),
  }));
}

async function rssNews(query, lang) {
  const locales = LOCALE[lang];
  const bing = new URL('https://www.bing.com/news/search');
  bing.searchParams.set('q', query);
  bing.searchParams.set('format', 'RSS');
  bing.searchParams.set('setlang', locales.bing[0]);
  bing.searchParams.set('cc', locales.bing[1]);

  const google = new URL('https://news.google.com/rss/search');
  google.searchParams.set('q', query);
  google.searchParams.set('hl', locales.google[0]);
  google.searchParams.set('gl', locales.google[1]);
  google.searchParams.set('ceid', locales.google[2]);

  const [bingXml, googleXml] = await Promise.all([
    fetchText(bing.toString(), { headers: { accept: 'application/rss+xml, application/xml, text/xml' } }),
    fetchText(google.toString(), { headers: { accept: 'application/rss+xml, application/xml, text/xml' } }),
  ]);
  const out = [];
  for (const item of parseItems(bingXml)) {
    const title = cleanText(item.title, 180);
    if (!title) continue;
    const snippet = cleanText(item.description, 320) || title;
    out.push({ title, url: item.link || '', snippet });
    if (out.length >= 3) break;
  }
  if (!out.length) {
    for (const item of parseItems(googleXml)) {
      const title = cleanText(item.title, 180).replace(/\s+[-–—|]\s+[^-–—|]{2,40}$/u, '');
      if (!title) continue;
      out.push({ title, url: item.link || '', snippet: title });
      if (out.length >= 3) break;
    }
  }
  return out;
}

async function wikipediaSearch(query, lang) {
  const host = lang === 'zh' ? 'zh.wikipedia.org' : lang === 'yue' ? 'zh-yue.wikipedia.org' : lang === 'ja' ? 'ja.wikipedia.org' : 'en.wikipedia.org';
  const params = new URLSearchParams({
    action: 'query', generator: 'search', gsrsearch: query, gsrlimit: '2',
    prop: 'extracts', exintro: '1', explaintext: '1', exchars: '1200', format: 'json', origin: '*',
  });
  const data = await fetchJson(`https://${host}/w/api.php?${params.toString()}`);
  const pages = data && data.query && data.query.pages ? data.query.pages : null;
  if (!pages) return [];
  return Object.values(pages)
    .sort((a, b) => (a.index || 99) - (b.index || 99))
    .slice(0, 1)
    .map((page) => ({
      title: clip(page.title, 180),
      url: `https://${host}/wiki/${encodeURIComponent(String(page.title || '').replace(/ /g, '_'))}`,
      snippet: cleanText(page.extract, 360),
      body: cleanText(page.extract, BODY_MAX_CHARS),
    }));
}

async function duckSearch(query) {
  const data = await fetchJson(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`);
  if (!data) return [];
  const text = cleanText(data.AbstractText, 360);
  if (!text) return [];
  return [{ title: clip(data.Heading || text, 180), url: '', snippet: text }];
}

async function search(query, lang, env) {
  if (env.BRAVE_SEARCH_API_KEY) {
    const brave = await braveSearch(query, env.BRAVE_SEARCH_API_KEY);
    if (brave.length) return { provider: 'brave', results: brave };
  }
  const [news, wiki, ddg] = await Promise.all([rssNews(query, lang), wikipediaSearch(query, lang), duckSearch(query)]);
  const rows = [...news, ...wiki, ...ddg];
  const seen = new Set();
  const results = [];
  for (const row of rows) {
    const key = (row.title || row.snippet || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().slice(0, 56);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    results.push(row);
    if (results.length >= 4) break;
  }
  return { provider: env.BRAVE_SEARCH_API_KEY ? 'brave+keyless' : 'keyless', results };
}

async function enrich(results) {
  // Fetch the top two article pages and replace their snippet with extracted
  // body text. A dead/blocked page keeps the feed snippet; never throws.
  const targets = results.filter((row) => row.url && /^https?:/i.test(row.url)).slice(0, 2);
  await Promise.all(
    targets.map(async (row) => {
      const html = await fetchText(row.url, { headers: { accept: 'text/html' } });
      if (!html) return;
      const article = extractArticle(html, row.url);
      if (article.text && article.text.length >= 120) {
        row.body = article.text;
        if (article.title) row.title = article.title;
        if (!row.snippet || row.snippet.length < 60) row.snippet = clip(article.text, 360);
      }
    }),
  );
  return results;
}

function rateLimited(ip) {
  const now = Date.now();
  const bucket = (rateBuckets.get(ip) || []).filter((at) => now - at < RATE_WINDOW_MS);
  if (bucket.length >= RATE_MAX) {
    rateBuckets.set(ip, bucket);
    return true;
  }
  bucket.push(now);
  rateBuckets.set(ip, bucket);
  return false;
}

async function handleSearch(url, env, request) {
  // `origin` is also part of the edge cache key: the Worker allow-lists two
  // origins (Pages + localhost), and a cached response carries the CORS header
  // of the origin that created it. (Before this fix the GET lane threw a
  // ReferenceError here on every request — every proxied search was a 500.)
  const origin = request.headers.get('origin') || '';
  const query = clip(url.searchParams.get('q') || '', 180);
  if (!query) return json({ error: 'q required' }, 400, cors(request.headers.get('origin') || '', env));
  const lang = langOf(url.searchParams.get('lang'));

  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const cacheKey = new Request(
    `https://amoji-search.internal/v1/${lang}/${encodeURIComponent(query)}?origin=${encodeURIComponent(origin)}`,
  );
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  }

  const found = await search(query, lang, env);
  const results = await enrich(found.results);
  const body = JSON.stringify({ query, lang, provider: found.provider, results });
  const headers = { ...cors(request.headers.get('origin') || '', env), 'content-type': 'application/json; charset=utf-8' };
  const response = new Response(body, { headers });
  if (cache && results.length) {
    const copy = new Response(body, { headers: { ...headers, 'cache-control': `public, max-age=${CACHE_TTL_SECONDS}` } });
    await cache.put(cacheKey, copy);
  }
  return response;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('origin') || '';
    const headers = cors(origin, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (url.pathname === '/health') return json({ ok: true }, 200, headers);
    if (url.pathname !== '/search') return json({ error: 'not found' }, 404, headers);
    if (request.method !== 'GET' && request.method !== 'POST') return json({ error: 'method not allowed' }, 405, headers);

    const ip = request.headers.get('cf-connecting-ip') || 'local';
    if (rateLimited(ip)) {
      return json({ error: 'rate limited', retryAfterMs: RATE_WINDOW_MS, provider: 'rate-limited', results: [] }, 429, headers);
    }

    if (request.method === 'GET') {
      return handleSearch(url, env, request);
    }
    let body = {};
    try { body = await request.json(); } catch { body = {}; }
    const query = clip(body && body.q ? String(body.q) : '', 180);
    if (!query) return json({ error: 'q required' }, 400, headers);
    const lang = langOf(body && body.lang ? String(body.lang) : '');
    const found = await search(query, lang, env);
    const results = await enrich(found.results);
    return json({ query, lang, provider: found.provider, results }, 200, headers);
  },
};
