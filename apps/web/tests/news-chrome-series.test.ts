import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  asksForTodayNews,
  gatherLiveContext,
  isJunkNewsHeadline,
  isNewsSeriesChrome,
  newsBodyIsSeriesStandfirst,
  newsSpokenBodyBeats,
  newsTodayGapIntro,
  parseRssItems,
  sayNews,
  sayRecent,
  type Headline,
  type Place,
} from '../lib/live-tools';

// Owner 2026-11-29, verbatim — what she actually heard after tapping the News chip
// (今日有咩新聞？). Every line is a clause of HK01's series promo, not the story.
const OWNER_TRANSCRIPT = [
  '香港01 AI搶飯碗 系列',
  '近觀IT與廣告兩大受衝擊行業',
  '看企業為何寧請資深員工搭配AI',
  '客戶怎樣 做多啲',
  '俾少啲',
  '系列1',
  '先由IT行業說起',
];

const BING_HK01 = readFileSync(join(__dirname, 'fixtures/hk01-ai-series-bing.xml'), 'utf8');
const HK01_SITE_FEED = readFileSync(join(__dirname, 'fixtures/hk01-site-feed-chrome.xml'), 'utf8');

const HK: Place = {
  latitude: 22.32, longitude: 114.17, city: 'Hong Kong', region: '', country: 'Hong Kong', source: 'browser',
};
// Fri 27 Nov 2026, 18:00 Hong Kong — the fixture story's HK calendar day.
const NOW = Date.parse('2026-11-27T10:00:00Z');
const memKv = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
  };
};

const REAL_STORY: Headline = {
  title: '香港天文台：周末有驟雨 下周初氣溫回落',
  source: 'RTHK',
  summary: '天文台表示，一道廣闊低壓槽會在本週末影響廣東沿岸，本港周末有驟雨及狂風雷暴，市民外出記得帶傘。',
  details: [
    '天文台表示，一道廣闊低壓槽會在本週末影響廣東沿岸。',
    '本港周末有驟雨及狂風雷暴，市民外出記得帶傘。',
    '下周初東北季候風抵達，氣溫會回落至二十度左右。',
  ],
};

describe('news chrome: the HK01 series standfirst can never be spoken again', () => {
  it('rejects the Bing series blurb as a whole-body standfirst', () => {
    const [row] = parseRssItems(BING_HK01);
    expect(row?.title).toContain('AI搶飯碗');
    // The body is the outlet's collection promo → no summary, no details at all.
    expect(row?.summary ?? '').toBe('');
    expect(row?.details ?? []).toEqual([]);
    expect(newsSpokenBodyBeats(row!, 'yue')).toEqual([]);
  });

  it('still speaks the real headline (title + attribution), never the promo clauses', () => {
    const [row] = parseRssItems(BING_HK01);
    const line = sayRecent('yue', row!, NOW);
    for (const clause of OWNER_TRANSCRIPT) expect(line).not.toContain(clause);
    expect(line).not.toContain('系列');
    expect(line).not.toContain('近觀IT');
    expect(line).not.toContain('做多啲');
    // A real title is still told, dated, and attributed.
    expect(line).toMatch(/^今日有條新聞：AI搶飯碗1/);
    expect(line).toContain('呢單新聞由香港01報道');
  });

  it('detects series/collection chrome on its own', () => {
    expect(newsBodyIsSeriesStandfirst('《香港01》「AI搶飯碗」系列，近觀IT與廣告兩大受衝擊行業。')).toBe(true);
    expect(isNewsSeriesChrome('系列1，先由IT行業說起')).toBe(true);
    expect(isNewsSeriesChrome('「AI搶飯碗」系列')).toBe(true);
    // Real prose about a film franchise is not a collection label.
    expect(isNewsSeriesChrome('呢個電影系列拍到第三集，觀眾仍然好捧場。')).toBe(false);
  });
});

describe('news chrome: site-feed nav is rejected per source', () => {
  it('drops HK01 homepage/vertical landing rows', () => {
    const rows = parseRssItems(HK01_SITE_FEED);
    expect(rows.map((r) => r.title)).toEqual(['AI搶飯碗1 三料碩士IT女寄500份CV得個桔！ AI扼殺行業黃金時代']);
  });

  it('rejects outlet-as-content and series labels as headlines', () => {
    expect(isJunkNewsHeadline('最新即時新聞 | 即時要聞港聞及社會議題')).toBe(true);
    expect(isJunkNewsHeadline('香港01｜hk01.com 倡議型媒體')).toBe(true);
    expect(isJunkNewsHeadline('香港01')).toBe(true);
    expect(isJunkNewsHeadline('系列1')).toBe(true);
    expect(isJunkNewsHeadline('專題')).toBe(true);
    // A normal story is untouched.
    expect(isJunkNewsHeadline('天文台：周末有驟雨 市民記得帶傘')).toBe(false);
  });
});

describe('news tell: summarisable story, all four languages', () => {
  it('tells a real lede as several finished sentences', () => {
    const beats = newsSpokenBodyBeats(REAL_STORY, 'yue');
    expect(beats.length).toBeGreaterThanOrEqual(2);
    const line = sayRecent('yue', REAL_STORY, NOW);
    expect(line.split('。').filter((s) => s.trim()).length).toBeGreaterThanOrEqual(3);
    expect(line).not.toContain('系列');
  });

  it('never leaves a language empty', () => {
    for (const lang of ['yue', 'zh', 'ja', 'en'] as const) {
      const line = sayRecent(lang, REAL_STORY, NOW);
      expect(line.trim().length).toBeGreaterThan(20);
      expect(newsTodayGapIntro(lang, null).trim().length).toBeGreaterThan(5);
      expect(newsTodayGapIntro(lang, null)).not.toContain('最新一單');
      const local = sayNews(lang, 'Hong Kong', REAL_STORY, NOW);
      expect(local.trim().length).toBeGreaterThan(20);
    }
  });
});

describe('news tell: today ask with no same-day story', () => {
  const older: Headline = { ...REAL_STORY, publishedAt: NOW - 2 * 86_400_000 };

  it('says one clean no-news line and never the stale story', () => {
    const line = sayRecent('yue', older, NOW, { todayAsked: true });
    // Owner 2026-12-07: today only, no old news. No date-only fragment and no
    // "前日" / weekday fallback appended after the no-news sentence.
    expect(line).toBe('今日暫時未有新聞。');
    expect(line).not.toContain('前日');
    expect(line).not.toContain('最新一單');
    expect(line).not.toMatch(/^最近有條新聞/);
    expect(line).not.toMatch(/\b近日\b|最近一條都唔知/);
  });

  it('does not add a gap line when the ask did not name today', () => {
    const line = sayRecent('yue', older, NOW);
    expect(line).toMatch(/^前日有條新聞：/);
    expect(line).not.toContain('今日暫時未有');
  });

  it('recognises a today ask in all four languages', () => {
    expect(asksForTodayNews('今日有咩新聞？')).toBe(true);
    expect(asksForTodayNews('今天有什么新闻？')).toBe(true);
    expect(asksForTodayNews('今日のニュースは？')).toBe(true);
    expect(asksForTodayNews("what's the news today?")).toBe(true);
    expect(asksForTodayNews('最近有咩新聞？')).toBe(false);
  });

  it('prefers a same-day story when the pool has one', async () => {
    const todayRow = `<rss><channel>
      <item><title>今日新故事：海濱長廊周六開放 - RTHK</title>
      <description>海濱長廊星期六開放，市民可以帶小朋友去散步，現場仲有音樂表演。</description>
      <pubDate>${new Date(NOW - 3_600_000).toUTCString()}</pubDate></item>
    </channel></rss>`;
    const oldRow = `<rss><channel>
      <item><title>舊故事：上個月嘅花展 - RTHK</title>
      <description>花展上月結束，主辦單位話入場人數破紀錄，明年會再辦。</description>
      <pubDate>${new Date(NOW - 5 * 86_400_000).toUTCString()}</pubDate></item>
    </channel></rss>`;
    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('news.google.com')) return new Response(todayRow + oldRow.replace('</channel></rss>', '</channel></rss>'), { status: 200 });
      return new Response('', { status: 404 });
    };
    const live = await gatherLiveContext('今日有咩新聞？', {
      lang: 'yue', fetch: fetchImpl, cache: new Map(), storage: memKv(),
      locate: async () => HK, now: NOW,
    });
    // The date is spoken for a today ask, so "today" is checkable.
    expect(live.spoken).toMatch(/^今日11月27號有條新聞：/);
    expect(live.spoken).not.toContain('今日暫時未有');
  });
});

describe('news tell: all sources fail → honest no-story line', () => {
  it('never speaks fragments when nothing is fetchable', async () => {
    const fetchImpl: typeof fetch = async () => new Response('', { status: 404 });
    const live = await gatherLiveContext('今日有咩新聞？', {
      lang: 'yue', fetch: fetchImpl, cache: new Map(), storage: memKv(),
      locate: async () => HK, now: NOW,
    });
    // A `今日` ask with nothing dated today is ONE clean sentence; it never
    // names the date alone and never falls back to a story or a fragment.
    expect(live.spoken).toBe('今日暫時未有新聞。');
    expect(live.spoken.length).toBeLessThan(60);
  });
});

describe('news tell: end-to-end HK01 regression', () => {
  it('a 今日有咩新聞？ tap on the HK01 feed never reads the series promo', async () => {
    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('bing.com/news')) return new Response(BING_HK01, { status: 200 });
      if (url.includes('news.google.com')) return new Response(HK01_SITE_FEED, { status: 200 });
      return new Response('', { status: 404 });
    };
    const live = await gatherLiveContext('今日有咩新聞？', {
      lang: 'yue', fetch: fetchImpl, cache: new Map(), storage: memKv(),
      locate: async () => HK, now: NOW,
    });
    for (const clause of OWNER_TRANSCRIPT) expect(live.spoken).not.toContain(clause);
    expect(live.spoken).not.toContain('系列');
    expect(live.spoken).not.toContain('近觀IT');
    expect(live.spoken).toMatch(/AI搶飯碗1/);
    expect(live.newsKey?.toLowerCase()).toContain('ai搶飯碗');
  });
});
