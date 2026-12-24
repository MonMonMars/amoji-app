// LLM-requested web search for real data (J-217).
//
// Owner request (verbatim): `Allow LLM web search for data`.
//
// Why this module exists
// ----------------------
// The base app only searched the web when a phrase matched a small lookup
// regex (who is / what is / search for / price of ...). Data questions like
// 「比特幣幾錢」, "what's the exchange rate USD to HKD", "latest version of iOS"
// or "who leads the Premier League" often slipped through: the model answered
// without live facts, or the deterministic fallback spoke the web-summary
// failure disclaimer (「我搵到啲資料，但係都係零碎嘅網頁文字，我唔照讀喇」).
//
// The design here has two explicit, cooperating parts:
//   1. `dataSearchQuery()` gates data/factual/current-info asks into the
//      existing `webLookup` path (so the first LLM call already gets facts).
//   2. `WEB_SEARCH_TOOL_PROMPT` + `runModelWithWebSearch()` let the model ask
//      for one search itself with a single machine tag `[[SEARCH: query]]`.
//      That runs the same browser-safe `webLookup` chain, injects the facts,
//      and re-prompts inside the same turn budget.
//
// Safety / determinism:
//   · No keys and no server are required: `webLookup` is the keyless CORS
//     chain from `lib/web-search.ts`.
//   · Every search is bounded by `WEB_SEARCH_DEADLINE_MS` inside `searchWeb`;
//     a failure or timeout becomes `Web: nothing useful came back.` and the
//     model is told to answer naturally from general knowledge without
//     inventing live numbers or exposing internal errors.
//   · At most `WEB_SEARCH_MAX_PER_TURN` model-requested searches per turn.
//   · Existing anti-recitation guard (`WEB_SEARCH_RULE` + `guardSpokenSummary`)
//     still applies: facts are source material, never read out raw.

import { WEB_SEARCH_RULE, webLookup, type WebSearchOptions } from './web-search';
import {
  SEARCH_SUMMARIZE_POLICY,
  summarizeSearchResults,
  type SearchSummarizerPort,
  type SearchSummaryOutcome,
} from './search-summarize';

/** Maximum model-requested searches in one user turn. */
export const WEB_SEARCH_MAX_PER_TURN = 1;

/** The single machine instruction the model may use to request live data. */
export const WEB_SEARCH_TOOL_PROMPT =
  '\nLIVE DATA SEARCH: prices/rates/scores/stats/dates/news? [[SEARCH: query]], never guess.';

/** Added after one search was already attempted and produced no usable facts. */
export const WEB_SEARCH_UNAVAILABLE_RULE =
  'Live web results are unavailable right now. Answer naturally in your own warm words from what you already know. ' +
  'Do not invent exact live figures, prices, scores, dates, or other facts you are not sure of. ' +
  'Never mention searching, tools, APIs, snippets, the internet being down, or any internal error.';

/** Used for the one corrective retry if the model still refuses after facts arrived. */
export const WEB_SEARCH_STRICT_APPENDIX =
  '\nThe live web facts are already in the prompt above. Answer the question now in your own words using only ' +
  'names, numbers, and dates from those facts. Never say you cannot search, cannot access the internet, or lack live data.';

const SEARCH_TAG_FULL_RE = /\[\s*\[\s*SEARCH\s*:\s*([^\]\n]{2,180})\s*\]\s*\]/gi;
const SEARCH_TAG_SINGLE_RE = /\[\s*SEARCH\s*:\s*([^\]\n]{2,180})\s*\]/gi;
const SEARCH_TAG_TRAILING_RE = /(?:\[\s*\[\s*SEARCH\s*:[^\n]*|\[\s*SEARCH\s*:[^\n]*)$/i;

export interface SearchRequest {
  query: string;
}

/** Parse a complete `[[SEARCH: query]]` request from a model reply. */
export function parseSearchRequest(reply: string): SearchRequest | null {
  const text = String(reply ?? '');
  const full = /\[\s*\[\s*SEARCH\s*:\s*([^\]\n]{2,180})\s*\]\s*\]/i.exec(text);
  const single = full ? null : /\[\s*SEARCH\s*:\s*([^\]\n]{2,180})\s*\]/i.exec(text);
  const raw = (full?.[1] ?? single?.[1] ?? '').replace(/\s+/g, ' ').trim();
  const query = raw.replace(/^["'“”「」]+|["'“”「」]+$/g, '').trim().slice(0, 180);
  if (query.length < 2) return null;
  return { query };
}

/** Remove every search tag (complete or still streaming) from text. */
export function stripSearchDirectives(text: string): string {
  return String(text ?? '')
    .replace(SEARCH_TAG_FULL_RE, ' ')
    .replace(SEARCH_TAG_SINGLE_RE, ' ')
    .replace(SEARCH_TAG_TRAILING_RE, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([。！？.!?，,])/g, '$1')
    .trim();
}

/** True while a streamed partial is only the beginning of a search tag. */
export function isSearchDirectivePrefix(text: string): boolean {
  const t = String(text ?? '').trimStart();
  if (!t) return false;
  if (t.startsWith('[[') || /^\[\s*SEARCH\b/i.test(t)) return true;
  // A lone "[" can be the first chunk of "[[SEARCH: ...]]".
  return t === '[';
}

/** Partial-stream safe text: hide search tags entirely until a real answer arrives. */
export function sanitizeStreamText(text: string): string {
  const stripped = stripSearchDirectives(text);
  if (isSearchDirectivePrefix(stripped)) return '';
  return stripped;
}

/** True when the world block carries a `Web:` / `Learn:` lookup line at all. */
export function isWebSearchWorld(world?: string): boolean {
  return /^\s*(?:Web|Learn)\s*:/im.test(world ?? '');
}

const DETERMINISTIC_FACT_RE =
  /^\s*(?:Weather|Light news|Recent news|Places|Cafes|Parks|Outings|Recipe|Shopping|Dining|Events)\s*:/im;

/**
 * A web-lookup-only turn (no deterministic weather/news/recipe line alongside).
 * On these turns the old `worldSpoken` value is the web-summary failure
 * disclaimer, which must never be spoken or shown to the user; the LLM answer
 * (or its graceful degradation) owns the reply.
 */
export function isSearchOnlyWorld(world?: string): boolean {
  return isWebSearchWorld(world) && !DETERMINISTIC_FACT_RE.test(world ?? '');
}

const SEARCH_WORLD_LINE_RE = /^\s*(?:Web|Learn)\s*:/;
const SEARCH_MISS_LINE_RE = /^\s*(?:Web|Learn)\s*:\s*nothing useful came back\.?\s*$/i;

/** True when the world block has an empty lookup and no later real fact line. */
export function worldHasSearchMiss(world?: string): boolean {
  const lines = String(world ?? '').split(/\r?\n/).filter((l) => SEARCH_WORLD_LINE_RE.test(l));
  return lines.some((l) => SEARCH_MISS_LINE_RE.test(l))
    && !lines.some((l) => !SEARCH_MISS_LINE_RE.test(l));
}

/** Join non-empty prompt/world chunks with newlines. */
export function joinWorld(...parts: Array<string | undefined | null>): string {
  return parts.map((p) => String(p ?? '').trim()).filter(Boolean).join('\n');
}

/** Merge a lookup result into the turn world, replacing an older miss line. */
export function mergeSearchWorld(world: string | undefined, addition: string): string {
  const base = String(world ?? '').trim();
  const add = String(addition ?? '').trim();
  if (!add) return base;
  const addHasFact = add.split(/\r?\n/).some((l) => SEARCH_WORLD_LINE_RE.test(l) && !SEARCH_MISS_LINE_RE.test(l));
  if (!addHasFact || !base) return joinWorld(base, add);
  const kept = base.split(/\r?\n/).filter((l) => !SEARCH_MISS_LINE_RE.test(l));
  return joinWorld(kept.join('\n'), add);
}

// ── Data intent detection ───────────────────────────────────────────────────

const DATA_TIME_ONLY_RE =
  /\b(?:what(?:'s| is)?\s+(?:the\s+)?time|what\s+time|time\s+is\s+it|what\s+day|what(?:'s| is)\s+(?:the\s+)?date|today'?s\s+date)\b|而家幾點|依家幾點|现在几点|現在幾點|现在是什么时间|現在是什麼時間|幾點鐘|几点钟|今何時|何時ですか|いま何時/i;

const DATA_LATIN_RE = new RegExp(
  [
    String.raw`\bwhat(?:'s| is| are| was| were)\s+(?:the\s+)?(?:current\s+|latest\s+|live\s+|today'?s\s+|now\s+|right\s+now\s+)?(?:price|prices|cost|costs|rate|rates|exchange rate|score|scores|result|results|population|gdp|inflation|interest rate|unemployment(?: rate)?|stock price|share price|market cap|market share|valuation|revenue|sales|earnings|version|release date|ranking|rankings|standings|figures|stats|statistics|data)\b`,
    String.raw`\bwhat\s+(?:is|are|was|were)\s+the\s+(?:price|cost|population|gdp|score|result|exchange rate|interest rate|inflation|market cap|release date|version|rank|ranking|stats|statistics|data)\s+(?:of|for|in|on)\b`,
    String.raw`\b(?:price|cost|exchange rate|interest rate|inflation rate|stock price|share price|market cap|population|gdp|inflation|score|final score|result|standings|ranking|rankings|release date|latest version|current version|unemployment rate)\s+(?:of|for|in|at|on)\b`,
    String.raw`\b(?:bitcoin|btc|ethereum|eth|gold|silver|oil|crude|dollar|euro|yen|hkd|usd|gbp|jpy|cny|stock|shares?|market|index|nasdaq|dow|s&p|hang seng|hsi)\b[^.?!\n]{0,40}\b(?:price|rate|worth|value|close|closing|index|level|quote)\b`,
    String.raw`\b(?:price|rate|worth|value|close|closing)\b[^.?!\n]{0,40}\b(?:bitcoin|btc|ethereum|eth|gold|silver|oil|dollar|euro|yen|hkd|usd|gbp|jpy|cny|stock|shares?|nasdaq|dow|hang seng|hsi)\b`,
    String.raw`\bhow much (?:is|are|does|do|was|were)\s+(?!you\b|your\b|i\b|we\b|it\s+feel)\b`,
    String.raw`\bhow many (?:people|residents|users|followers|employees|units|votes|seats|goals|points|miles|kilometers|km|calories|dollars|euros|yen|hkd|usd|countries|states|cities|islands|species)\b`,
    String.raw`\b(?:latest|current|today'?s|recent)\s+(?:data|numbers?|figures?|stats|statistics|price|prices|rate|rates|score|scores|result|results|version|update|release|valuation|population)\b`,
    String.raw`\bnumber of (?:people|residents|users|cases|deaths|births|employees|students|seats|votes|goals|countries|islands|species)\b`,
    String.raw`\b(?:data|figures|stats|statistics|numbers)\s+(?:on|about|for|of)\b`,
    String.raw`\bwho (?:won|leads|is leading|is winning|scored|is top of)\b`,
    String.raw`\b(?:release date|launch date|current version|latest version)\s+(?:of|for)\b`,
  ].join('|'),
  'i',
);

const CJK_DATA_RE =
  /(?:幾錢|几钱|幾多錢|几多钱|多少錢|多少钱|價格|价格|價錢|价钱|股價|股价|匯率|汇率|比數|比数|比分|市值|指數|指数|通脹|通胀|利率|人口|統計|统计|數據|数据|排名|版本|發布日期|发布日期|推出日期|上市日期|最新(?:資料|数据|數據|價格|价格|股價|股价|匯率|汇率|比分|結果|结果|排名|版本)|幾多人口|几多人口|有幾多人|有几人|幾多人|多少人|邊個贏|边个赢|誰贏|谁赢|邊隊贏|边队赢)/;

const JA_DATA_RE =
  /(?:価格|値段|料金|株価|為替|人口|統計|データ|スコア|結果|ランキング|何円|いくら|いくつ|最新(?:データ|価格|株価|為替|スコア|結果|ランキング|バージョン))/;

const EXPLICIT_DATA_TOKEN_RE =
  /(?:price|股價|股价|匯率|汇率|比數|比数|比分|人口|gdp|data|stats|statistics|figures|數據|数据|統計|统计|価格|株価|為替)/i;

function cleanDataQuery(raw: string): string | undefined {
  let s = raw.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();
  s = s.replace(
    /^(?:(?:can|could|would|will)\s+you\s+(?:please\s+)?|please\s+|tell me\s+|give me\s+)/i,
    '',
  );
  s = s.replace(/^(?:請問|请问|幫我查下|帮我查下|幫我查|帮我查|幫我搵|帮我找|告訴我|告诉我|查下|查一查)\s*/, '');
  s = s.replace(/^[?？!！。.,，、\s]+|[?？!！。.,，、\s]+$/g, '').slice(0, 180);
  return s.length >= 2 ? s : undefined;
}

/**
 * Extract a clean search query when the utterance asks for real data, facts,
 * statistics, prices, current info, or other live lookups. Returns undefined
 * for clock-time asks, chit-chat, and non-data turns (the caller also keeps
 * its existing social/companion exclusions).
 */
export function dataSearchQuery(text: string): string | undefined {
  const raw = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!raw) return undefined;
  if (DATA_TIME_ONLY_RE.test(raw) && !EXPLICIT_DATA_TOKEN_RE.test(raw)) return undefined;
  if (!DATA_LATIN_RE.test(raw) && !CJK_DATA_RE.test(raw) && !JA_DATA_RE.test(raw)) return undefined;
  return cleanDataQuery(raw);
}

/** Boolean helper for callers/tests that only need the gate verdict. */
export function isDataQuestion(text: string): boolean {
  return Boolean(dataSearchQuery(text));
}

// ── Provider call + result injection ────────────────────────────────────────

export interface WebSearchLookupResult {
  snippets: string[];
  provider: string;
  found: boolean;
}

export type WebSearchLookupFn = (
  query: string,
  opts?: WebSearchOptions,
) => Promise<WebSearchLookupResult>;

export interface LlmWebSearchOutcome {
  query: string;
  found: boolean;
  provider: string;
  snippets: string[];
  /** `Web: ...` fact block to merge into the turn's world (for guards). */
  worldAddition: string;
  /** Prompt/world text for the model's answer pass. */
  promptAddition: string;
  /** J-218: filtered + optionally summarized before injection. */
  summarized?: boolean;
  summarySource?: SearchSummaryOutcome['source'];
  /** Number of raw snippets before filtering (diagnostics/tests). */
  rawSnippetCount?: number;
}

function noSearchOutcome(query: string, provider: string): LlmWebSearchOutcome {
  return {
    query,
    found: false,
    provider,
    snippets: [],
    worldAddition: 'Web: nothing useful came back.',
    promptAddition: `\nWeb: nothing useful came back.\n${WEB_SEARCH_UNAVAILABLE_RULE}`,
  };
}

/**
 * Run one real web lookup for a model search request (or a data turn) and
 * build both the guardable world block and the model prompt addition.
 * Never throws: a missing key, network failure, timeout, or empty result
 * degrades to the same honest "nothing useful came back" outcome.
 */
export async function resolveLlmWebSearch(
  query: string,
  opts: {
    lang?: string;
    lookup?: WebSearchLookupFn;
    fetch?: typeof fetch;
    cache?: WebSearchOptions['cache'];
    rssKey?: string;
    braveKey?: string;
    now?: number;
    /** J-218: dedicated summarizer LLM pass (separate from the answer model). */
    summarize?: SearchSummarizerPort;
    /** Original user question (better relevance context than the query tag). */
    question?: string;
    maxFacts?: number;
  } = {},
): Promise<LlmWebSearchOutcome> {
  const q = String(query ?? '').replace(/\s+/g, ' ').trim().slice(0, 180);
  if (!q) return noSearchOutcome('', 'empty');
  let result: WebSearchLookupResult | null = null;
  try {
    const lookup = opts.lookup ?? webLookup;
    result = await lookup(q, {
      lang: opts.lang,
      ...(opts.fetch ? { fetch: opts.fetch } : {}),
      ...(opts.cache ? { cache: opts.cache } : {}),
      ...(opts.rssKey ? { rssKey: opts.rssKey } : {}),
      ...(opts.braveKey ? { braveKey: opts.braveKey } : {}),
      ...(opts.now !== undefined ? { now: opts.now } : {}),
    });
  } catch {
    result = null;
  }
  // Keep a few more raw snippets for the filter, then reduce to clean facts.
  const rawSnippets = (result?.snippets ?? [])
    .map((s) => String(s ?? '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .slice(0, 4);
  if (!result?.found || !rawSnippets.length) {
    return noSearchOutcome(q, result?.provider || 'none');
  }
  const summary = await summarizeSearchResults({
    query: q,
    question: opts.question,
    language: opts.lang,
    rawSnippets,
    summarize: opts.summarize,
    maxFacts: opts.maxFacts ?? SEARCH_SUMMARIZE_POLICY.maxFacts,
  });
  const snippets = summary.facts;
  if (!snippets.length) {
    // Every raw snippet was junk/irrelevant/duplicate — honest miss.
    return {
      ...noSearchOutcome(q, result.provider || 'none'),
      rawSnippetCount: rawSnippets.length,
      summarySource: 'none',
    };
  }
  const worldAddition = `Web: ${snippets.join(' | ')}\n${WEB_SEARCH_RULE}`;
  const cleaned = summary.source === 'summarizer';
  return {
    query: q,
    found: true,
    provider: result.provider || 'web',
    snippets,
    worldAddition,
    promptAddition:
      `\n${cleaned ? 'Cleaned, summarized web facts' : 'Filtered live web facts'} prepared just now for this question. ` +
      'Answer from them in your own words; never say you cannot search.\n' +
      worldAddition,
    summarized: cleaned,
    summarySource: summary.source,
    rawSnippetCount: rawSnippets.length,
  };
}

// ── Model tool loop ─────────────────────────────────────────────────────────

export interface WebSearchLoopResult {
  /** Final model text with any search directive stripped. */
  reply: string;
  searched: boolean;
  found: boolean;
  queries: string[];
  worldAddition: string;
  modelCalls: number;
  provider: string;
}

/**
 * Run the model; if it emits `[[SEARCH: query]]`, fetch facts once, re-prompt
 * with them, and return the clean answer. Model-agnostic (the caller supplies
 * `callModel(system)`) so the server route and client lanes share one path.
 */
export async function runModelWithWebSearch(opts: {
  system: string;
  callModel: (system: string) => Promise<string>;
  language?: string;
  enabled?: boolean;
  maxSearches?: number;
  lookup?: WebSearchLookupFn;
  fetch?: typeof fetch;
  cache?: WebSearchOptions['cache'];
  rssKey?: string;
  braveKey?: string;
  now?: number;
  /** J-218: separate summarizer LLM pass for raw fetched results. */
  summarize?: SearchSummarizerPort;
  /** Original user question for relevance/summarization context. */
  question?: string;
  maxFacts?: number;
}): Promise<WebSearchLoopResult> {
  const enabled = opts.enabled !== false;
  const maxSearches = enabled ? Math.max(0, opts.maxSearches ?? WEB_SEARCH_MAX_PER_TURN) : 0;
  const queries: string[] = [];
  let worldAddition = '';
  let searched = false;
  let found = false;
  let provider = 'none';
  let modelCalls = 0;

  const ask = async (system: string): Promise<string> => {
    modelCalls += 1;
    return opts.callModel(system);
  };
  let content = await ask(opts.system);
  if (!enabled) {
    return {
      reply: stripSearchDirectives(content),
      searched: false,
      found: false,
      queries,
      worldAddition: '',
      modelCalls,
      provider,
    };
  }
  let request = parseSearchRequest(content);
  for (let i = 0; request && i < maxSearches; i += 1) {
    searched = true;
    queries.push(request.query);
    const outcome = await resolveLlmWebSearch(request.query, {
      lang: opts.language,
      lookup: opts.lookup,
      fetch: opts.fetch,
      cache: opts.cache,
      rssKey: opts.rssKey,
      braveKey: opts.braveKey,
      now: opts.now,
      summarize: opts.summarize,
      question: opts.question,
      maxFacts: opts.maxFacts,
    });
    provider = outcome.provider;
    found = found || outcome.found;
    worldAddition = joinWorld(worldAddition, outcome.worldAddition);
    content = await ask(`${opts.system}\n${outcome.promptAddition}`);
    request = parseSearchRequest(content);
  }
  return {
    reply: stripSearchDirectives(content),
    searched,
    found,
    queries,
    worldAddition,
    modelCalls,
    provider,
  };
}

/** Honest predicate for a model still claiming it cannot fetch live data after facts arrived. */
export function webSearchRefusal(reply: string): boolean {
  const t = String(reply ?? '');
  if (!t.trim()) return true;
  return /(?:can'?t|cannot|unable to|don'?t have|do not have|no access to)[^.?!\n]{0,30}\b(?:internet|web|browse|search|live|real[- ]?time|current|latest|data)\b|(?:搵唔到|查唔到|無法搜尋|无法搜索|不能搜尋|不能搜索|冇上網|沒有網絡|没有网络|無法即時|无法即时|冇即時|没有实时|沒有即時|リアルタイム|インターネット[^\n]{0,12}(?:使えない|アクセスできない)|検索[^\n]{0,12}できない)/i
    .test(t);
}
