// Anti-recitation guard for live web facts.
//
// The owner's rule (2026-11-29): "not reading the words directly, read the
// words based on the summarized from website". A web lookup puts clean source
// text in the system prompt; the model is asked for 2–5 finished sentences in
// her own words. Even with a good prompt, free models sometimes copy the
// snippet or paste a bullet list — this module catches that before TTS.
//
// The guard is intentionally conservative about ACCEPTING a reply: a natural
// summary shares names and numbers with the source but not long verbatim runs.

import { fitUiScript } from './cjk-script';

export type SearchLang = 'yue' | 'zh' | 'ja' | 'en';

function asLang(lang?: string): SearchLang {
  if (lang === 'en' || lang === 'zh' || lang === 'ja' || lang === 'yue') return lang;
  return 'yue';
}

/**
 * The `Web:` / `Learn:` fact line from a live-facts prompt. Empty when the
 * world block carries no web lookup (so the guard never touches weather/news).
 */
export function searchSourceFromWorld(world?: string): string {
  if (!world) return '';
  const lines: string[] = [];
  for (const raw of world.split(/\n+/)) {
    const m = /^\s*(?:Web|Learn)\s*:\s*(.+)$/i.exec(raw);
    if (!m?.[1]) continue;
    const fact = m[1].trim();
    // An honest "nothing came back" line is not a source to summarise.
    if (!fact || /^nothing useful came back/i.test(fact)) continue;
    lines.push(fact);
  }
  return lines.join('\n');
}

/**
 * The `Light news` / `Recent news` fact line from a live-facts prompt.
 *
 * This is internet-fetched story text (headline + Summary + Key details), so a
 * model reply that recites it must be rejected when the deterministic
 * `worldSpoken` summary is missing — e.g. an older caller that sends `world`
 * without `worldSpoken`, or a streaming retry that builds its world by hand.
 * With a normal news turn `packageReply` uses `worldSpoken` instead, so this
 * guard never argues with the shipped news summary behaviour. Empty when the
 * world block carries no story.
 */
export function newsSourceFromWorld(world?: string): string {
  if (!world) return '';
  const lines: string[] = [];
  for (const raw of world.split(/\n+/)) {
    const m = /^\s*(?:Light|Recent)\s+news\b[^:]*:\s*(.+)$/i.exec(raw);
    if (!m?.[1]) continue;
    const fact = m[1].trim();
    // An honest "no news came back" line is not a source to summarise.
    if (!fact || /^unavailable/i.test(fact)) continue;
    lines.push(fact);
  }
  return lines.join('\n');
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

/** Longest verbatim Latin word run shared by reply and source. */
export function longestVerbatimWordRun(reply: string, source: string): number {
  const rw = latinWords(reply);
  const sw = latinWords(source);
  if (!rw.length || !sw.length) return 0;
  const src = ` ${sw.join(' ')} `;
  let best = 0;
  for (let size = Math.min(12, rw.length); size >= 3; size -= 1) {
    for (let i = 0; i + size <= rw.length; i += 1) {
      const window = rw.slice(i, i + size).join(' ');
      if (window.length >= size * 3 && src.includes(` ${window} `)) {
        if (size > best) best = size;
        break;
      }
    }
    if (best) break;
  }
  return best;
}

/** Longest verbatim CJK character run shared by reply and source. */
export function longestVerbatimCjkRun(reply: string, source: string): number {
  const r = cjkChars(reply);
  const s = cjkChars(source);
  if (r.length < 4 || s.length < 4) return 0;
  let best = 0;
  for (let i = 0; i + 4 <= r.length; i += 1) {
    for (let size = Math.min(24, r.length - i); size >= 4; size -= 1) {
      if (size <= best) break;
      if (s.includes(r.slice(i, i + size))) {
        best = size;
        break;
      }
    }
    if (best >= 12) break;
  }
  return best;
}

/** Share of the reply's four-word shingles that also occur in the source. */
export function copiedShingleRatio(reply: string, source: string): number {
  const rw = latinWords(reply);
  const sw = latinWords(source);
  if (rw.length < 12 || sw.length < 4) return 0;
  const sourceShingles = new Set<string>();
  for (let i = 0; i + 4 <= sw.length; i += 1) sourceShingles.add(sw.slice(i, i + 4).join(' '));
  let hits = 0;
  let total = 0;
  for (let i = 0; i + 4 <= rw.length; i += 1) {
    total += 1;
    if (sourceShingles.has(rw.slice(i, i + 4).join(' '))) hits += 1;
  }
  return total ? hits / total : 0;
}

const RECITAL_TOKEN_RE =
  /\b(?:read more|continue reading|click here|sign in|sign up|log in|subscribe|newsletter|cookie(?:s)?|privacy policy|terms of (?:use|service)|advertisement|sponsored|share (?:this|on)|all rights reserved|related articles|recommended(?: for you)?|skip to content|download the app|open in app|watch now|listen now)\b|(?:閱讀全文|继续阅读|繼續閱讀|点击这里|點擊這裡|登入|登录|註冊|注册|訂閱|订阅|Cookie|私隱政策|隐私政策|廣告|广告|分享|相關文章|相关文章|推薦文章|推荐文章|下載.*?app|关注我们|關注我們)/i;

const DOMAIN_RE =
  /\b(?:https?:\/\/|www\.)[^\s]+|\b(?:[a-z0-9-]+\.)+(?:com|hk|net|org|co\.uk|jp|tw|cn|io|news|cc|gov|edu)(?:\.[a-z]{2})?\b/i;

const MARKUP_RE = /<\/?[a-z][^>]*>|(?:^|\n)\s*#{1,6}\s|\*\*[^*]+\*\*/i;

const BULLET_LINE_RE =
  /^\s*(?:[-*•·▪◦]|\d{1,2}[.)、]|[（(]?\d{1,2}[）)]|[①-⑳])\s+\S/;

export interface RecitationVerdict {
  reciting: boolean;
  reason?: 'verbatim-words' | 'verbatim-cjk' | 'mostly-copied' | 'bullets' | 'nav-tokens' | 'domain' | 'markup';
  detail?: string;
}

/**
 * Does this reply look like raw page text rather than a spoken summary?
 * Accepts anything that reads like her own sentences.
 */
export function explainPageRecitation(reply: string, source: string): RecitationVerdict {
  const r = (reply ?? '').trim();
  const s = (source ?? '').trim();
  if (!r || !s) return { reciting: false };

  if (MARKUP_RE.test(r)) return { reciting: true, reason: 'markup' };

  const bulletLines = r.split(/\n+/).filter((line) => BULLET_LINE_RE.test(line)).length;
  if (bulletLines >= 2) return { reciting: true, reason: 'bullets', detail: `${bulletLines} lines` };

  if (RECITAL_TOKEN_RE.test(r)) return { reciting: true, reason: 'nav-tokens' };

  // Speaking a domain/URL is reading the page, not telling her friend.
  if (DOMAIN_RE.test(r)) return { reciting: true, reason: 'domain' };

  const words = longestVerbatimWordRun(r, s);
  if (words >= 7) return { reciting: true, reason: 'verbatim-words', detail: `${words} words` };

  const cjk = longestVerbatimCjkRun(r, s);
  if (cjk >= 12) return { reciting: true, reason: 'verbatim-cjk', detail: `${cjk} chars` };

  const ratio = copiedShingleRatio(r, s);
  if (ratio >= 0.62) return { reciting: true, reason: 'mostly-copied', detail: ratio.toFixed(2) };

  return { reciting: false };
}

export function isPageRecitation(reply: string, source: string): boolean {
  return explainPageRecitation(reply, source).reciting;
}

/**
 * Page furniture that must never be spoken: nav / CTA / cookie tokens
 * ("read more", 訂閱…), URLs and bare domains, and markup or heading debris.
 *
 * This is the structural half of `explainPageRecitation`, exposed for callers
 * that hold a raw fetched snippet rather than an LLM reply. A snippet cannot
 * be compared against itself for verbatim runs, so the recitation guard above
 * is the wrong predicate for it — but the chrome rules are exactly the same
 * constants. `explainPageRecitation` keeps its own inline checks, so the
 * shipped LLM-output guard's behaviour is unchanged.
 */
export function isPageChromeText(text: string): boolean {
  const t = String(text ?? '').trim();
  if (!t) return false;
  return MARKUP_RE.test(t) || RECITAL_TOKEN_RE.test(t) || DOMAIN_RE.test(t);
}

/**
 * Honest line for "I found the facts but could not turn them into my words".
 *
 * Owner 2026-11-30: a short statement, not a question — no "ask me again", no
 * question mark. It must not sound like an error or a dead end: she did find
 * material, but it came through as fragments / page text and she will not read
 * it aloud. Both the search fallback and the LLM-output recitation guard use
 * this line because they are the same failure mode (owner agreed it applies to
 * both); `explainPageRecitation`'s rejection logic is unchanged.
 */
export function recapFailedLine(lang?: string): string {
  const l = asLang(lang);
  if (l === 'en') {
    return "I found something on that, but it came through as scraps of page text, so I won't read it out.";
  }
  if (l === 'zh') {
    return '我找到一些资料，但那都是零碎的网页文字，我就不照读了。';
  }
  if (l === 'ja') {
    return '調べたら見つかったけど、ページの切れ端みたいな文ばかりだったから、そのまま読み上げるのはやめておくね。';
  }
  return '我搵到啲資料，但係都係零碎嘅網頁文字，我唔照讀喇。';
}

/** Honest "searched but found nothing solid" line in all four voices. */
export function webSearchMissLine(lang?: string): string {
  const l = asLang(lang);
  if (l === 'en') return "I searched, but I couldn't find anything solid on that just now.";
  if (l === 'zh') return fitUiScript('我搜过了，但这会儿找不到确定的信息。', 'zh');
  if (l === 'ja') return '検索してみたけど、いま確かな情報が見つからなかった。';
  return '我搵過喇，但係而家搵唔到啲確定嘅資料。';
}

/** Honest "I found today's news but cannot summarise it" line, all four voices.
 *
 *  Owner 2026-12-05 (Rule 2) + 2026-12-08: a news item is only ever spoken as
 *  her own short summary. When the model cannot produce one, she says that
 *  briefly instead of reciting the feed. Never an error, never a question.
 */
export function newsSummaryFailedLine(lang?: string): string {
  const l = asLang(lang);
  if (l === 'en') {
    return "I found today's news, but I couldn't turn it into a summary just now, so I won't read it out.";
  }
  if (l === 'zh') {
    return fitUiScript('我找到今天的新闻，但现在整理不出摘要，我就不照读了。', 'zh');
  }
  if (l === 'ja') {
    return '今日のニュースは見つけたけど、いま要約にまとめられなかったから、そのまま読み上げるのはやめておくね。';
  }
  return '我搵到今日嘅新聞，但係而家整理唔到摘要，我唔照讀喇。';
}

export interface GuardedReply {
  reply: string;
  rejected: boolean;
  reason?: RecitationVerdict['reason'];
}

/**
 * Final gate before speak: reject raw page text and fall back to an honest
 * line. Never returns empty, and never claims she cannot search when a source
 * was found — the fallback only admits the summary failed. `fallback` lets a
 * news turn say "I couldn't summarise the news" instead of the search line.
 */
export function guardSpokenSummary(reply: string, source: string, lang?: string, fallback?: string): GuardedReply {
  if (!reply?.trim() || !source?.trim()) return { reply, rejected: false };
  const verdict = explainPageRecitation(reply, source);
  if (!verdict.reciting) return { reply, rejected: false };
  return { reply: fallback ?? recapFailedLine(lang), rejected: true, ...(verdict.reason ? { reason: verdict.reason } : {}) };
}
