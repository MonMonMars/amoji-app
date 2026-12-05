import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  gatherLiveContext,
  preferLiveReply,
  sayRecent,
  type Headline,
} from '../lib/live-tools';
import {
  guardSpokenSummary,
  newsSourceFromWorld,
  recapFailedLine,
  searchSourceFromWorld,
} from '../lib/web-summary';

// ─────────────────────────────────────────────────────────────────────────────
// Widened Rule 2 (owner 2026-12-05, verbatim):
//
//   "Every thing you found in internet. Please analyze and summarize the
//    content. Never direct read the news or story or info on internet. Read
//    your summary instead of direct read."
//
// This is a data-flow rule, not a presentation rule: internet text may reach
// the screen / speech / chat bubble only after a summariser pass. On failure
// the app says it could not summarise — it never falls back to the raw text.
//
// These tests pin the property, not just a string:
//   1. the search read-aloud fallback returns the honest notice, never the
//      fetched snippet (even when the snippet is one clean sentence);
//   2. the news read-aloud entry point is wired to `newsSpokenBodyBeats` +
//      `guardNewsTell`, not to `lead.summary` directly;
//   3. an LLM reply that copies the source is replaced by the notice;
//   4. a news `world` block without a deterministic `worldSpoken` line is
//      still guarded at the two server/route boundaries.
// ─────────────────────────────────────────────────────────────────────────────

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), 'utf8');

function between(source: string, start: string, end: string): string {
  const a = source.indexOf(start);
  expect(a, `missing start marker: ${start}`).toBeGreaterThanOrEqual(0);
  const b = source.indexOf(end, a);
  expect(b, `missing end marker: ${end}`).toBeGreaterThan(a);
  return source.slice(a, b);
}

const jsonRes = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const NOW = Date.parse('2026-12-05T04:00:00Z'); // Sat 5 Dec 2026, 12:00 Hong Kong

/** One clean sentence — the shortest thing a naive fallback would read aloud. */
const CLEAN_ARTICLE =
  'Marie Curie was a physicist and chemist who conducted pioneering research on radioactivity.';

const page = (extract: string) =>
  ({ query: { pages: { '1': { index: 1, title: 'Marie Curie', extract } } } });

const searchFetch = (extract: string): typeof fetch => async (input) => {
  const url = String(input);
  if (url.includes('wikipedia.org')) return jsonRes(page(extract));
  if (url.includes('duckduckgo.com')) return jsonRes({ AbstractText: '', RelatedTopics: [] });
  return jsonRes({}, 404);
};

describe('Rule 2 — search never reads the fetched snippet', () => {
  it('returns the honest notice for a clean English snippet, not the sentence', async () => {
    const live = await gatherLiveContext('who is Marie Curie?', {
      lang: 'en',
      fetch: searchFetch(CLEAN_ARTICLE),
      cache: new Map(),
    });
    // The sentence still reaches the model as source material …
    expect(live.prompt).toContain('physicist');
    // … but the deterministic fallback has no summariser, so it says so.
    expect(live.spoken).toBe(recapFailedLine('en'));
    expect(live.spoken).not.toContain('Marie Curie');
    expect(live.spoken).not.toContain('physicist');
  });

  it('returns the honest notice for a clean CJK snippet too', async () => {
    const extract = '香港故宮文化博物館今日宣布，下月起延長週末開放時間。';
    const live = await gatherLiveContext('who is Marie Curie?', {
      lang: 'yue',
      fetch: searchFetch(extract),
      cache: new Map(),
    });
    expect(live.spoken).toBe(recapFailedLine('yue'));
    expect(live.spoken).not.toContain('故宮');
    expect(live.spoken).not.toContain('開放時間');
  });

  it('saySearch is structurally wired to recapFailedLine, not to the probe', () => {
    const src = read('../lib/live-tools.ts');
    const fn = between(src, 'function saySearch(', '/** t777: no GPS');
    expect(fn).toContain('recapFailedLine(lang)');
    // The snippet-safety probe may exist, but its output must not be spoken.
    const code = fn.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(code).not.toContain('searchTellFromSnippet');
    expect(code).not.toMatch(/I looked that up|我查了一下|調べてみたよ|我查過喇/);
  });
});

describe('Rule 2 — news read-aloud consumes the summary', () => {
  const lead: Headline = {
    title: 'Stray Kids 12月5日啟德演唱會懶人包｜VIP入場時間、安檢、交通攻略',
    source: '香港01',
    summary: [
      'Stray Kids 12月5日啟德演唱會懶人包',
      'VIP入場時間、安檢、交通攻略 -',
      '韓國人氣男團Stray Kids世界巡迴演唱會 RUN IT HONG KONG 將於2026年12月5日下午5時正',
      '在啟德主場館 Kai Tak Stadium 開唱！',
      '出發前記得先細閱！',
    ].join('\n'),
  };

  it('buildNewsSpokenLine is wired to newsSpokenBodyBeats + guardNewsTell', () => {
    const src = read('../lib/live-tools.ts');
    const fn = between(src, 'function buildNewsSpokenLine(', 'export function sayNews(');
    expect(fn).toContain('newsSpokenBodyBeats(lead, lang)');
    expect(fn).toContain('guardNewsTell(lang');
    // The raw article body is never read directly by the entry point.
    expect(fn).not.toContain('lead.summary');
  });

  it('prefers the deterministic summary over a model reply that copies the article', () => {
    const world = `Live facts fetched just now.\nLight news (HK): “${lead.title}” — Summary: ${lead.summary}.`;
    const rawModelReply =
      'Stray Kids 12月5日啟德演唱會懶人包｜VIP入場時間、安檢、交通攻略。'
      + '韓國人氣男團Stray Kids世界巡迴演唱會 RUN IT HONG KONG 將於2026年12月5日下午5時正'
      + '在啟德主場館 Kai Tak Stadium 開唱！出發前記得先細閱！';
    const summary = sayRecent('yue', lead, NOW);
    const spoken = preferLiveReply(rawModelReply, world, summary, 'yue');
    expect(spoken).toBe(summary);
    expect(spoken).toContain('12月5日');
    expect(spoken).not.toContain('出發前記得先細閱');
  });
});

describe('Rule 2 — summariser failure produces a notice, not source text', () => {
  const rawArticle = [
    'Stray Kids 12月5日啟德演唱會懶人包',
    'VIP入場時間、安檢、交通攻略',
    '韓國人氣男團Stray Kids世界巡迴演唱會 RUN IT HONG KONG 將於2026年12月5日下午5時正',
    '在啟德主場館 Kai Tak Stadium 開唱！',
    '為了讓大家當天可以輕鬆順利入場並安全回家',
    '這次為大家整理了當日入場及離場懶人包',
    '由當日入場、安檢限制到周邊商品及交通安排一應俱全',
    '出發前記得先細閱！',
  ].join('\n');

  it('guardSpokenSummary replaces a verbatim copy with recapFailedLine', () => {
    const guarded = guardSpokenSummary(rawArticle, rawArticle, 'yue');
    expect(guarded.rejected).toBe(true);
    expect(guarded.reply).toBe(recapFailedLine('yue'));
    expect(guarded.reply).not.toContain('Stray Kids');
    expect(guarded.reply).not.toContain('出發前記得先細閱');
  });

  it('a news world block with no spoken summary is still a guarded source', () => {
    const fact = `“${leadTitle()}” — Summary: ${rawArticle.replace(/\n/g, ' ')}.`;
    const world = `Live facts fetched just now.\nLight news (HK): ${fact}`;
    // Search extraction deliberately stays web-only (existing contract).
    expect(searchSourceFromWorld(world)).toBe('');
    const source = newsSourceFromWorld(world);
    expect(source).toContain('Stray Kids');
    const guarded = guardSpokenSummary(fact, source, 'yue');
    expect(guarded.rejected).toBe(true);
    expect(guarded.reply).toBe(recapFailedLine('yue'));
  });

  it('both reply boundaries wire the news source when worldSpoken is empty', () => {
    const client = read('../lib/client-chat.ts');
    expect(client).toContain('newsSourceFromWorld');
    expect(client).toContain('!webSource && !ctx.worldSpoken?.trim()');

    const route = read('../app/api/chat/route.ts');
    expect(route).toContain('newsSourceFromWorld(worldPrompt)');
    expect(route).toContain('!spoken');
  });
});

function leadTitle(): string {
  return 'Stray Kids 12月5日啟德演唱會懶人包｜VIP入場時間、安檢、交通攻略';
}
