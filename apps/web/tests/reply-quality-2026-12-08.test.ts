import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  NEWS_SUMMARY_RETRY_MIN_MS,
  TURN_BUDGET_MS,
  clientChat,
  isLostNewsSummary,
  localFallbackReply,
  resetRacerCooldowns,
  retryLostNewsSummary,
  type ClientChatResult,
} from '../lib/client-chat';
import {
  brainFailureLine,
  brainFailureNote,
  classifyBrainFailure,
} from '../lib/reply-failure';
import { replyTimeoutLine } from '../lib/reply-timeout';
import {
  gatherLiveContext,
  hasNewsPromoBadge,
  isLiveFactsOnlyTurn,
  planTools,
  preferLiveReply,
  scrubNewsTitleForSpeech,
  type Place,
} from '../lib/live-tools';
import { guardSpokenSummary, newsSourceFromWorld, newsSummaryFailedLine } from '../lib/web-summary';

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), 'utf8');

// ─────────────────────────────────────────────────────────────────────────────
// Owner 2026-12-08, verbatim: "Seems the LLM super dumb and super slow too"
//
// Two defects, one shared cause — the app answered with text that was never an
// answer to the question:
//
//   Bug 1  a dead / timed-out model was replaced by a canned comfort bank
//          (「我喺度㗎」「慢慢嚟」「唔使急」) spoken as *her opinion*, after a
//          chain of full timeouts that made the turn feel slow.
//   Bug 2  a news turn was spoken from the fetched feed directly, page
//          furniture included (「附優惠詳情」). Rule 2 (owner 2026-12-05):
//          "Never direct read the news … Read your summary instead."
//
// These tests pin the property, not a string: no path may present a connection
// failure or a scraped feed as her answer.
// ─────────────────────────────────────────────────────────────────────────────

const COMFORT_LINES = ['我喺度㗎', '慢慢嚟', '唔使急', '我陪住你', '有的是時間'];

const HK: Place = {
  latitude: 22.32, longitude: 114.17, city: 'Hong Kong', region: '', country: 'Hong Kong', source: 'browser',
};
const NOW = Date.parse('2026-12-08T04:00:00Z');

const memKv = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
  };
};

const jsonRes = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('Bug 1 — a failed model is reported, never answered with a comfort line', () => {
  afterEach(() => { vi.unstubAllGlobals(); resetRacerCooldowns(); });

  it('classifies a silent timeout as a timeout, not a placeholder', () => {
    // launchRacer/launchSpecRacer report exactly this message when the budget
    // fires; nothing else about the reply changes.
    expect(classifyBrainFailure(new Error('Qwen2.5-VL-72B-Instruct too slow'))).toBe('timeout');
    expect(classifyBrainFailure(new Error('The user aborted a request.'))).toBe('timeout');
    expect(classifyBrainFailure(new Error('pollinations empty'))).toBe('empty');
    expect(classifyBrainFailure(new Error('offline'))).toBe('unreachable');
  });

  it('a timed-out turn says it is not working, asks to retry, and flags the failure', () => {
    const r = localFallbackReply('講你叫咩名呀', 'yue', 'timeout');
    expect(r.failed).toBe('timeout');
    // J-222: the timeout line asks him to ask again or ask a new question.
    expect(r.reply).toBe(replyTimeoutLine('yue'));
    expect(r.reply).toMatch(/用唔到/);
    expect(r.reply).toMatch(/再問一次/);
    expect(r.reply).toMatch(/新問題/);
    for (const comfort of COMFORT_LINES) expect(r.reply).not.toContain(comfort);
  });

  it('the visible note names the failure instead of impersonating her', () => {
    const yue = brainFailureNote('yue');
    expect(yue).toMatch(/唔係我嘅答案/);
    for (const comfort of COMFORT_LINES) expect(yue).not.toContain(comfort);
    expect(brainFailureNote('en')).toMatch(/connection error, not her answer/i);
  });

  it('a dead free lane surfaces `failed` from clientChat (wiring, not copy)', async () => {
    // Every racer is unreachable; the reply must be the failure apology with
    // the failure flagged, never a comfort bank line.
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    const r = await clientChat([{ role: 'user', content: '你把聲又好似轉咗喎' }], { language: 'yue' });
    expect(r.failed).toBeDefined();
    expect(['timeout', 'unreachable', 'empty', 'nonsense']).toContain(r.failed);
    expect(r.reply).toBe(brainFailureLine('yue'));
    for (const comfort of COMFORT_LINES) expect(r.reply).not.toContain(comfort);
  });

  it('one turn cannot stack several full timeouts (the "super slow" cause)', () => {
    // The old chain was 20s keyed + 14s free race + a second 14s spare.
    expect(TURN_BUDGET_MS).toBeLessThanOrEqual(20_000);
    expect(TURN_BUDGET_MS).toBeGreaterThan(8_000);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Bug 2 — the owner's exact fixture: a promo badge in the headline plus a
// coupon blurb in the body. None of it may reach her spoken summary.
// ─────────────────────────────────────────────────────────────────────────────

const OWNER_TITLE = '【附優惠詳情】奇趣天地分店 執笠 結業 搬遷清貨 再有熟悉店舖準備告別';
const OWNER_BODY = [
  '開業8年的連鎖玩具文具店奇趣天地 Wonderland Superstore 分店於9月13日宣布即將結業。',
  '附優惠詳情，全場清貨一應俱全，出發前記得先細閱！',
  '店方表示最後營業日為10月中，之後會另覓新址。',
].join('\n');

const FURNITURE = ['附優惠詳情', '優惠詳情', '一應俱全', '記得先細閱', '【', '】'];

const rss = (title: string, description: string, publishedAt: number) => '<rss><channel><item>'
  + `<title>${title}</title>`
  + `<description>${description}</description>`
  + `<source>香港01</source>`
  + `<pubDate>${new Date(publishedAt).toUTCString()}</pubDate>`
  + '</item></channel></rss>';

const rssEscape = (html: string) => html
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const newsFetch = (xml: string): typeof fetch => async (input) => {
  const url = String(input);
  if (url.includes('news.google.com')) return new Response(xml, { status: 200 });
  if (url.includes('wikipedia.org')) return jsonRes({ news: [] });
  return new Response('', { status: 404 });
};

describe('Bug 2 — news is her summary, never the scraped page', () => {
  // The told-story ring is module state, so one gather serves every assertion
  // below (a second gather would correctly answer "no news today").
  let liveOnce: Promise<Awaited<ReturnType<typeof gatherLiveContext>>> | null = null;
  const liveFixture = () => {
    liveOnce ??= gatherLiveContext('今日有咩新聞？', {
      lang: 'yue',
      fetch: newsFetch(rss(rssEscape(OWNER_TITLE), rssEscape(OWNER_BODY), NOW - 2 * 60 * 60 * 1000)),
      cache: new Map(),
      storage: memKv(),
      locate: async () => HK,
      now: NOW,
    });
    return liveOnce;
  };

  it('strips the promo badge out of the headline itself', () => {
    const cleaned = scrubNewsTitleForSpeech(OWNER_TITLE, '香港01');
    expect(hasNewsPromoBadge(cleaned)).toBe(false);
    expect(cleaned).not.toContain('附優惠詳情');
    expect(cleaned).toContain('奇趣天地');
  });

  it('never speaks page furniture from the feed (end-to-end fixture)', async () => {
    const live = await liveFixture();
    expect(live.spoken.length).toBeGreaterThan(0);
    for (const junk of FURNITURE) expect(live.spoken).not.toContain(junk);
    // The model's prompt is source material too — a free model echoes it.
    for (const junk of FURNITURE) expect(live.prompt).not.toContain(junk);
    expect(live.prompt).toContain('奇趣天地');
    expect(live.newsKey).toBeTruthy();
  });

  it('a news turn takes the model path instead of speaking the feed', () => {
    // Old behaviour: `isLiveFactsOnlyTurn` returned true for news, so
    // ChatPanel spoke `worldSpoken` verbatim and the model was never asked.
    expect(isLiveFactsOnlyTurn(planTools('咁你讀個新聞嚟聽下啦'), '有條新聞：奇趣天地分店結業。')).toBe(false);
  });

  it('a model reply that copies the feed becomes the honest line, not the feed', async () => {
    const live = await liveFixture();
    const source = newsSourceFromWorld(live.prompt);
    expect(source).toContain('奇趣天地');
    const copied = `${OWNER_TITLE}。${OWNER_BODY.replace(/\n/g, ' ')}`;
    const guarded = guardSpokenSummary(copied, source, 'yue', newsSummaryFailedLine('yue'));
    expect(guarded.rejected).toBe(true);
    expect(guarded.reply).toBe(newsSummaryFailedLine('yue'));
    expect(guarded.reply).not.toContain('奇趣天地');
    for (const junk of FURNITURE) expect(guarded.reply).not.toContain(junk);
  });

  it('her own words win, and a miss is admitted — the feed is never substituted', async () => {
    const live = await liveFixture();
    const own = '開咗八年嘅玩具文具店奇趣天地有分店話喺九月宣布結業，十月中就最後一日。';
    // A genuine summary is spoken verbatim.
    expect(preferLiveReply(own, live.prompt, live.spoken, 'yue')).toBe(own);
    // …and it survives the recitation guard (a real summary is not a recital).
    const source = newsSourceFromWorld(live.prompt);
    expect(guardSpokenSummary(own, source, 'yue', newsSummaryFailedLine('yue')).rejected).toBe(false);
    // A reply about something else is an honest miss, never the feed line.
    const miss = preferLiveReply('我唔係好清楚呀。', live.prompt, live.spoken, 'yue');
    expect(miss).toBe(newsSummaryFailedLine('yue'));
    expect(miss).not.toBe(live.spoken);
    // The summary is not the raw headline string either.
    expect(miss).not.toContain('【');
    expect(live.spoken).not.toBe(OWNER_TITLE);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Owner 2026-12-09, verbatim: asked 「今日有咩新聞呀」, she answered
// 「我搵到今日嘅新聞 / 但係而家整理唔到摘要 / 我唔照讀喇」.
//
// The story was already fetched; only the model's summary was missing (an
// empty 200 / a 429 on the free lane is enough). One lost model reply must not
// throw away today's story: a news turn gets ONE more attempt, bounded, and
// only while the turn's time budget can still afford it.
// ─────────────────────────────────────────────────────────────────────────────
describe('news — one upstream hiccup does not swallow today’s story', () => {
  const failedLine = newsSummaryFailedLine('yue');
  const summary = '美國太空總署公布新一代太空望遠鏡拍攝嘅首批太空影像，睇到好遠嘅星系。';
  const result = (reply: string): ClientChatResult => ({ reply, emotionHints: {} });

  it('re-asks once, and the second answer is spoken', async () => {
    let calls = 0;
    const out = await retryLostNewsSummary(result(failedLine), async () => {
      calls += 1;
      return result(summary);
    }, 'yue');
    expect(calls).toBe(1);
    expect(out.reply).toBe(summary);
  });

  it('stops after that one retry — a second failure keeps the honest line', async () => {
    let calls = 0;
    const out = await retryLostNewsSummary(result(failedLine), async () => {
      calls += 1;
      return result(failedLine);
    }, 'yue');
    expect(calls).toBe(1);
    expect(out.reply).toBe(failedLine);
    expect(isLostNewsSummary(out.reply, 'yue')).toBe(true);
  });

  it('keeps the honest line when the retry throws, and never re-asks a real summary', async () => {
    const thrown = await retryLostNewsSummary(result(failedLine), async () => { throw new Error('429'); }, 'yue');
    expect(thrown.reply).toBe(failedLine);
    let calls = 0;
    const good = await retryLostNewsSummary(result(summary), async () => {
      calls += 1;
      return result(summary);
    }, 'yue');
    expect(calls).toBe(0);
    expect(good.reply).toBe(summary);
  });

  it('the retry is wired into the live turn, and is budget-guarded', () => {
    const src = read('../lib/client-chat.ts');
    // J-136 wrapped the finished turn in `ensureFreshReply(out)`; the retry is
    // still awaited on the live turn and still uses the budget guard below.
    expect(src).toMatch(/await retryLostNewsSummary\(await attemptTurn\(\)/);
    expect(src).toContain('NEWS_SUMMARY_RETRY_MIN_MS');
    // A retry may never stretch the one-turn ceiling the owner was promised.
    expect(NEWS_SUMMARY_RETRY_MIN_MS).toBeGreaterThan(0);
    expect(NEWS_SUMMARY_RETRY_MIN_MS).toBeLessThan(TURN_BUDGET_MS);
  });
});
