// Clean readable text from a web page, with no DOM dependency.
//
// Runs in the browser (the published GitHub Pages bundle), in Node (the
// optional API), and in the Cloudflare search Worker. Keeping it regex-based
// means the same extraction is tested once and shipped everywhere.
//
// Owner request (2026-11-29): she may read the news and search the web, but she
// must speak a summary in her own words — never read nav, cookie banners,
// "Read more", share prompts or raw page text aloud. This module is the
// "clean text" half; lib/web-summary.ts is the anti-recitation half.

export interface ExtractedArticle {
  title: string;
  text: string;
  site: string;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  middot: '·',
  bull: '•',
  copy: '©',
  reg: '®',
  trade: '™',
  deg: '°',
  euro: '€',
  pound: '£',
  yen: '¥',
  laquo: '«',
  raquo: '»',
  times: '×',
  divide: '÷',
  eacute: 'é',
  egrave: 'è',
  agrave: 'à',
  ccedil: 'ç',
  uuml: 'ü',
  ouml: 'ö',
  auml: 'ä',
  szlig: 'ß',
  ocirc: 'ô',
  icirc: 'î',
  ecirc: 'ê',
};

/** Decode the entities RSS/HTML feeds actually emit, including numeric ones. */
export function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/&#(x?)([0-9a-f]+);/gi, (match, hex: string, code: string) => {
      const n = Number.parseInt(code, hex ? 16 : 10);
      if (!Number.isFinite(n) || n <= 0 || n > 0x10ffff) return match;
      try {
        return String.fromCodePoint(n);
      } catch {
        return match;
      }
    })
    .replace(/&([a-zA-Z][a-zA-Z0-9]+);/g, (match, name: string) =>
      NAMED_ENTITIES[name.toLowerCase()] ?? match,
    );
}

/**
 * Drop page chrome, scripts, and markup. Block tags become newlines so
 * paragraph-ish structure survives; everything else becomes a space.
 */
export function htmlToPlainText(html: string): string {
  if (!html) return '';
  let s = String(html);
  s = s.replace(/<!--[\s\S]*?-->/g, ' ');
  s = s.replace(
    /<(script|style|noscript|template|svg|math|iframe|object|embed|canvas|form|nav|footer|header|aside|button|select|input|textarea)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
    ' ',
  );
  s = s.replace(/<(input|br|hr|img|source|track|wbr|meta|link)\b[^>]*>/gi, (_m, tag: string) =>
    /^(?:br|hr)$/i.test(tag) ? '\n' : ' ',
  );
  s = s.replace(
    /<\/?(?:article|section|div|p|li|ul|ol|h[1-6]|blockquote|pre|tr|td|th|table|thead|tbody|tfoot|main|figure|figcaption|fieldset|legend|dd|dt|dl)\b[^>]*>/gi,
    '\n',
  );
  s = s.replace(/<[^>]+>/g, ' ');
  s = decodeHtmlEntities(s);
  s = s.replace(/\u00a0/g, ' ');
  s = s
    .split('\n')
    .map((line) => line.replace(/[ \t\f\v]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
  return s.replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Lines that are site chrome, not story body. Kept deliberately narrow: a
 * short factual line ("Bitcoin falls 2%") must survive, so only known nav /
 * boilerplate phrases and metadata labels are dropped.
 */
const NAV_LINE_RE =
  /^(?:home|homepage|menu|search|sign in|sign up|log in|login|subscribe|newsletter|share|advertisement|advertising|sponsored|related(?: articles| stories| coverage)?|recommended|more from\b|read more|continue reading|skip to (?:content|navigation|main content)|follow us|contact(?: us)?|about(?: us)?|privacy(?: policy)?|terms(?: of (?:use|service))?|cookies?(?: policy| settings| notice)?|we use cookies|this (?:site|website) uses cookies|accept (?:all )?cookies|all rights reserved|back to top|download (?:the )?app|get the app|open in app|watch now|listen now|live updates?|latest news|breaking news|top stories|sign up for|already a subscriber|unlock (?:this|the) article)\b/i;

const METADATA_LINE_RE =
  /^(?:by|written by|updated|published|photo|image|credit|reporting by|editing by|source|via)\s+/i;

const READ_TIME_RE = /^\d+\s*(?:min|minute)s?\s+read$/i;

const DOMAIN_ONLY_RE = /^(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+\/?$/i;

/** True when a line is page chrome rather than readable article body. */
export function isArticleBoilerplate(line: string): boolean {
  const t = line.replace(/\s+/g, ' ').trim();
  if (!t) return true;
  if (NAV_LINE_RE.test(t)) return true;
  if (READ_TIME_RE.test(t)) return true;
  if (DOMAIN_ONLY_RE.test(t)) return true;
  if (METADATA_LINE_RE.test(t) && t.length < 90) return true;
  // Copyright / cookie notices can appear mid-line ("© 2026 Example. All rights reserved.").
  if (t.length < 140 && /(?:all rights reserved|©|copyright\b|we use cookies|accept (?:all )?cookies)/i.test(t)) {
    return true;
  }
  // A navigation strip ("Home | News | Sport | Weather") — several short
  // labels joined by pipes is chrome. A normal sentence with one pipe is not.
  if ((t.match(/\|/g) ?? []).length >= 2 && t.length < 80) return true;
  return false;
}

/** Drop chrome lines and de-duplicate repeated text (mobile + desktop copies). */
export function stripBoilerplateLines(text: string): string {
  if (!text) return '';
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of text.split(/\n+/)) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (!line || isArticleBoilerplate(line)) continue;
    const key = line.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(line);
  }
  return out.join('\n');
}

function clipAtSentence(text: string, max: number): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const head = t.slice(0, Math.max(1, max));
  // Prefer a finished sentence/clause near the end of the budget. Never cut
  // through a surrogate pair.
  for (let i = head.length - 1; i >= Math.floor(head.length * 0.55); i -= 1) {
    if (/[.!?。！？；;]/u.test(head[i]!)) return head.slice(0, i + 1).trim();
  }
  let cut = head;
  const last = cut.charCodeAt(cut.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) cut = cut.slice(0, -1);
  const space = cut.lastIndexOf(' ');
  if (space > cut.length * 0.6) cut = cut.slice(0, space);
  return `${cut.trim().replace(/[,，、;；:：]$/u, '')}…`;
}

function hostOf(url: string | undefined): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

function textLength(html: string): number {
  return htmlToPlainText(html).length;
}

function pickLongest(blocks: string[]): string | undefined {
  let best: string | undefined;
  let bestLen = 0;
  for (const block of blocks) {
    const len = textLength(block);
    if (len > bestLen) {
      best = block;
      bestLen = len;
    }
  }
  return best;
}

function firstMatch(html: string, re: RegExp): string {
  const m = re.exec(html);
  if (!m?.[1]) return '';
  return decodeHtmlEntities(m[1]).replace(/\s+/g, ' ').trim();
}

function pageTitle(html: string): string {
  return (
    firstMatch(html, /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
    firstMatch(html, /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i) ||
    firstMatch(html, /<title[^>]*>([\s\S]*?)<\/title>/i) ||
    firstMatch(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i)
  ).replace(/\s*[-–—|]\s*[^-–—|]{2,40}$/u, '');
}

/**
 * Extract the article body: `<article>`, then `<main>`, then `<body>`.
 * Falls back to the whole document when the page has no semantic container.
 */
export function extractArticle(
  html: string,
  opts: { url?: string; maxChars?: number } = {},
): ExtractedArticle {
  const maxChars = opts.maxChars ?? 1200;
  const source = String(html ?? '');
  const title = pageTitle(source);
  const articles = [...source.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi)].map(
    (m) => m[1] ?? '',
  );
  const mains = [...source.matchAll(/<main\b[^>]*>([\s\S]*?)<\/main>/gi)].map(
    (m) => m[1] ?? '',
  );
  const body = source.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? source;
  const container = pickLongest(articles) ?? pickLongest(mains) ?? body;
  let text = stripBoilerplateLines(htmlToPlainText(container));
  // A semantic container can be a teaser card; if it is tiny, use the body.
  if (text.length < 160) text = stripBoilerplateLines(htmlToPlainText(body));
  return {
    title: title || '',
    text: clipAtSentence(text, maxChars),
    site: hostOf(opts.url),
  };
}

/**
 * One clean snippet for the prompt. Strips markup, URLs, chrome and caps the
 * length so a feed description cannot blow the context or the TTS budget.
 */
export function cleanSnippet(raw: string, max = 280): string {
  if (!raw) return '';
  const plain = htmlToPlainText(raw)
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\bwww\.[a-z0-9.-]+/gi, ' ');
  const lines = stripBoilerplateLines(plain).replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!lines) return '';
  return clipAtSentence(lines, Math.max(40, max));
}
