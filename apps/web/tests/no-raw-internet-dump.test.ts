import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearNewsTold,
  gatherLiveContext,
  hasNewsPromoBadge,
  isLiveFactsOnlyTurn,
  newsReplyNamesStory,
  planTools,
  preferLiveReply,
  sayRecent,
  scrubNewsTitleForSpeech,
  selectNewsLead,
  type Headline,
} from '../lib/live-tools';
import {
  guardSpokenSummary,
  newsSourceFromWorld,
  newsSummaryFailedLine,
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

  it('never substitutes the feed line for her answer, and rejects a copied feed', () => {
    const world = `Live facts fetched just now.\nLight news (HK): “${lead.title}” — Summary: ${lead.summary}.`;
    const source = newsSourceFromWorld(world);
    const summary = sayRecent('yue', lead, NOW);
    const rawModelReply =
      'Stray Kids 12月5日啟德演唱會懶人包｜VIP入場時間、安檢、交通攻略。'
      + '韓國人氣男團Stray Kids世界巡迴演唱會 RUN IT HONG KONG 將於2026年12月5日下午5時正'
      + '在啟德主場館 Kai Tak Stadium 開唱！出發前記得先細閱！';
    // Stage 1: the model's own words are preferred over the feed line.
    const own = 'Stray Kids 12月5日會喺啟德主場館開演唱會，入場安檢同交通都要提早安排。';
    expect(preferLiveReply(own, world, summary, 'yue')).toBe(own);
    // A reply that names the story is not silently replaced by the feed line.
    expect(preferLiveReply(rawModelReply, world, summary, 'yue')).toBe(rawModelReply);
    // Stage 2: the recitation guard turns a copied feed into the honest line.
    const guarded = guardSpokenSummary(rawModelReply, source, 'yue', newsSummaryFailedLine('yue'));
    expect(guarded.rejected).toBe(true);
    expect(guarded.reply).toBe(newsSummaryFailedLine('yue'));
    expect(guarded.reply).not.toContain('出發前記得先細閱');
    // A model answer that ignores the fetched story is an honest miss — never
    // the deterministic feed line (old behaviour spoke it verbatim).
    expect(preferLiveReply('我唔清楚呀。', world, summary, 'yue')).toBe(newsSummaryFailedLine('yue'));
    expect(preferLiveReply('', world, summary, 'yue')).toBe(newsSummaryFailedLine('yue'));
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

  it('both reply boundaries wire the news source on every news turn', () => {
    const client = read('../lib/client-chat.ts');
    expect(client).toContain('newsSourceFromWorld(ctx.world)');
    // The new contract: the guard runs even when a deterministic line exists,
    // because that line is feed text, not her summary.
    expect(client).not.toContain('!webSource && !ctx.worldSpoken?.trim()');
    expect(client).toContain('newsSummaryFailedLine');

    const route = read('../app/api/chat/route.ts');
    // Server lane: same guard, always (no longer gated on a missing `spoken`).
    expect(route).toContain('const newsSource = newsSourceFromWorld(worldPrompt)');
    expect(route).not.toContain('!spoken ? newsSourceFromWorld(worldPrompt)');
    expect(route).toContain('newsSummaryFailedLine(opts.language)');
  });

  it('a news turn can no longer bypass the model', () => {
    const plan = planTools('有咩新聞', undefined);
    expect(plan.news).toBe(true);
    // Old behaviour: `isLiveFactsOnlyTurn` returned true for news, so the
    // fetched feed line was spoken and the model was never asked.
    expect(isLiveFactsOnlyTurn(plan, '奇趣天地分店結業。')).toBe(false);
  });

  it('strips promo badges and blurb furniture before a news line is built', () => {
    const story: Headline = {
      title: '【附優惠詳情】奇趣天地分店 執笠 結業 搬遷清貨 再有熟悉店舖準備告別',
      source: '香港01',
      summary: [
        '開業8年的連鎖玩具文具店奇趣天地 Wonderland Superstore 分店於9月13日宣布即將結業。',
        '附優惠詳情，一應俱全，出發前記得先細閱！',
      ].join('\n'),
      publishedAt: NOW - 2 * 60 * 60 * 1000,
    };
    const cleaned = scrubNewsTitleForSpeech(story.title, story.source);
    expect(hasNewsPromoBadge(cleaned)).toBe(false);
    expect(cleaned).not.toContain('附優惠詳情');
    expect(cleaned).toContain('奇趣天地');
    const line = sayRecent('yue', story, NOW);
    for (const furniture of ['附優惠詳情', '優惠詳情', '一應俱全', '記得先細閱']) {
      expect(line).not.toContain(furniture);
    }
    expect(line).toContain('奇趣天地');
    // A summary speaks the story, not the raw headline string.
    expect(line).not.toBe(story.title);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Owner 2026-12-09, verbatim:
//
//   He asked:  「今日有咩新聞呀」
//   She said:  「我搵到今日嘅新聞 / 但係而家整理唔到摘要 / 我唔照讀喇」
//
// That line (`newsSummaryFailedLine`) is printed when the fetch SUCCEEDED and
// the model's summary was missing or rejected. One of the rejections was this
// gate: a reply had to repeat the headline's distinctive word or its first four
// CJK characters, so a correct Cantonese summary was discarded for its wording.
// The two examples below are real Hong Kong headlines; both were rejected
// before this change and are spoken now.
// ─────────────────────────────────────────────────────────────────────────────
describe('news gate — a correct summary is not thrown away for its wording', () => {
  const failed = newsSummaryFailedLine('yue');
  const nasaSpoken = '今日12月9號有條新聞：美國 NASA 南希·格雷斯·羅曼太空望遠鏡首批圖像曝光。呢單新聞由BBC報道。';
  const nasaWorld = 'Light news (HK): “美國 NASA 南希·格雷斯·羅曼太空望遠鏡首批圖像曝光” (BBC) '
    + 'Summary: 美國太空總署公布新一代南希格雷斯羅曼太空望遠鏡拍攝的首批太空影像，讓人們得以一窺遙遠星系的嶄新面貌。 '
    + 'Key details: (1) 美國太空總署公布首批太空影像。';

  it('accepts the Chinese name of a Latin-acronym subject (NASA → 美國太空總署)', () => {
    const own = '美國太空總署公布新一代南希格雷斯羅曼太空望遠鏡拍攝嘅首批太空影像，睇到好遠嘅星系。';
    expect(preferLiveReply(own, nasaWorld, nasaSpoken, 'yue')).toBe(own);
  });

  it('accepts a headline whose first four characters no sentence repeats (宏福苑大火 → 宏福苑)', () => {
    const world = 'Light news (HK): “宏福苑大火｜居民質疑消防設備失靈” (香港01) '
      + 'Summary: 大埔宏福苑昨晚發生大火，消防到場灌救，多名居民疏散。';
    const line = '今日12月9號有條新聞：宏福苑大火。呢單新聞由香港01報道。';
    const own = '大埔宏福苑昨晚發生大火，消防員到場灌救，居民要疏散。';
    expect(preferLiveReply(own, world, line, 'yue')).toBe(own);
  });

  it('still rejects a shrug, an empty reply, and a reply about another story', () => {
    expect(preferLiveReply('我唔清楚呀。', nasaWorld, nasaSpoken, 'yue')).toBe(failed);
    expect(preferLiveReply('', nasaWorld, nasaSpoken, 'yue')).toBe(failed);
    expect(preferLiveReply('鍾鎮濤榮升中山明星業主，娛樂圈掀起中山置業潮。', nasaWorld, nasaSpoken, 'yue')).toBe(failed);
  });

  it('names the story on a shared run, never on headline furniture alone', () => {
    const title = '宏福苑大火｜居民質疑消防設備失靈';
    expect(newsReplyNamesStory(title, '宏福苑昨晚火警，居民要疏散。')).toBe(true);
    // 「今日」「新聞」 alone are not the story — every headline shares them.
    expect(newsReplyNamesStory(title, '今日新聞講咗一聲。')).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// A story with no usable body must not block the next one, and the walk must
// end. The pick already prefers a story with a body; the ring makes each
// candidate attempted at most once, so a pool of pageless rows terminates.
// ─────────────────────────────────────────────────────────────────────────────
describe('news selection — a pageless story falls through, and the walk stops', () => {
  const now = Date.parse('2026-12-05T04:00:00Z'); // Sat 5 Dec 2026, 12:00 Hong Kong
  const kv = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => { m.set(k, v); },
      removeItem: (k: string) => { m.delete(k); },
    };
  };
  beforeEach(() => clearNewsTold());

  it('prefers the next story when the first candidate has no body', () => {
    const storage = kv();
    const picked = selectNewsLead([
      { title: '海濱長廊延伸段今日開放', source: 'RTHK', publishedAt: now - 3_600_000 },
      {
        title: '大埔單車徑新路段今日啟用',
        source: 'RTHK',
        publishedAt: now - 3_600_000,
        summary: '康文署表示，新路段今日正式開放，全長兩公里，沿途設有座椅及飲水機，方便市民使用。',
      },
    ], storage, now);
    expect(picked?.title).toBe('大埔單車徑新路段今日啟用');
  });

  it('walks each pageless candidate once, then gives up instead of looping', () => {
    const storage = kv();
    const pageless = [
      { title: '海濱長廊延伸段今日開放', source: 'RTHK', publishedAt: now - 3_600_000 },
      { title: '大埔單車徑新路段今日啟用', source: 'RTHK', publishedAt: now - 3_600_000 },
      { title: '圖書館延長周末開放時間', source: 'RTHK', publishedAt: now - 3_600_000 },
    ];
    const seen = [
      selectNewsLead(pageless, storage, now)?.title,
      selectNewsLead(pageless, storage, now)?.title,
      selectNewsLead(pageless, storage, now)?.title,
    ];
    expect(new Set(seen).size).toBe(3);
    expect(selectNewsLead(pageless, storage, now)).toBeUndefined();
  });
});

function leadTitle(): string {
  return 'Stray Kids 12月5日啟德演唱會懶人包｜VIP入場時間、安檢、交通攻略';
}
