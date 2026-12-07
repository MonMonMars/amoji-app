import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearNewsTold,
  gatherLiveContext,
  isNewsPublishedToday,
  isNewsStale,
  newsDateLabel,
  newsStaleReason,
  sayNews,
  sayNoTodayNews,
  sayRecent,
  sayTopicalNews,
  type Headline,
  type Place,
} from '../lib/live-tools';
import { hkCalendarDay, hkTodayNews } from '../lib/news-freshness';

/**
 * Owner 2026-12-07, verbatim: "The news button response very weird, I prefer
 * today news only.  no old news."
 *
 * The exchange he saw was three speech fragments:
 *   今日暫時未有新嘅新聞 / 今日12月6號 / 最新一單係禮拜四嘅
 * which is a no-news denial immediately followed by an old story. These tests
 * pin today-only in Asia/Hong_Kong for BOTH the spoken date and the window.
 */

const HK: Place = {
  latitude: 22.32,
  longitude: 114.17,
  city: 'Hong Kong',
  region: '',
  country: 'Hong Kong',
  source: 'browser',
};

// Monday 7 Dec 2026, 00:30 Hong Kong (= Sunday 6 Dec 16:30 UTC).
const MONDAY_0030_HKT = Date.parse('2026-12-07T00:30:00+08:00');
// Thursday 3 Dec 2026, 12:00 Hong Kong — the stale weekday item he heard.
const THURSDAY_NOON_HKT = Date.parse('2026-12-03T12:00:00+08:00');

const memKv = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
  };
};

const rss = (title: string, description: string, publishedAt?: number) => `<rss><channel><item>`
  + `<title>${title} - RTHK</title>`
  + `<description>${description.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</description>`
  + (publishedAt == null ? '' : `<pubDate>${new Date(publishedAt).toUTCString()}</pubDate>`)
  + '</item></channel></rss>';

const feeds = (xml: string): typeof fetch => async (input) => {
  const url = String(input);
  if (url.includes('news.google.com') || url.includes('bing.com/news') || url.includes('rss')) {
    return new Response(xml, { status: 200, headers: { 'Content-Type': 'application/rss+xml' } });
  }
  return new Response('', { status: 404 });
};

const gather = (text: string, fetchImpl: typeof fetch, now = MONDAY_0030_HKT) => gatherLiveContext(text, {
  lang: 'yue',
  fetch: fetchImpl,
  cache: new Map(),
  storage: memKv(),
  locate: async () => HK,
  now,
});

beforeEach(() => clearNewsTold());

describe('today-only: a previous-day item is never spoken', () => {
  const oldTitle = '禮拜四嘅舊聞：海濱長廊延伸段開放';
  const oldBody = '康文署表示，新路段上星期四正式開放，全長兩公里，沿途設有座椅及飲水機。';

  it('answers with one clean no-news line and stops', async () => {
    const live = await gather('今日有咩新聞？', feeds(rss(oldTitle, oldBody, THURSDAY_NOON_HKT)));
    expect(live.spoken).toBe('今日暫時未有新聞。');
    expect(live.spoken).not.toContain(oldTitle);
    expect(live.spoken).not.toContain('禮拜');
    expect(live.spoken).not.toContain('最新一單');
    expect(live.spoken).not.toContain('12月');
    expect(live.newsKey).toBeUndefined();
  });

  it('marks the old row stale for a 今日 ask and never re-dates it', () => {
    const old: Headline = {
      title: oldTitle,
      source: 'RTHK',
      summary: oldBody,
      publishedAt: THURSDAY_NOON_HKT,
    };
    expect(newsStaleReason(old, MONDAY_0030_HKT, { todayAsked: true })).toBe('stale-published-at');
    expect(isNewsStale(old, MONDAY_0030_HKT, { todayAsked: true })).toBe(true);
    expect(hkTodayNews([old], MONDAY_0030_HKT)).toEqual([]);
  });

  it('makes "no news" + an old story impossible in every speaker', () => {
    const old: Headline = {
      title: oldTitle,
      source: 'RTHK',
      summary: oldBody,
      publishedAt: THURSDAY_NOON_HKT,
    };
    for (const lang of ['yue', 'zh', 'ja', 'en'] as const) {
      const clean = sayNoTodayNews(lang);
      expect(sayRecent(lang, old, MONDAY_0030_HKT, { todayAsked: true })).toBe(clean);
      expect(sayNews(lang, 'Hong Kong', old, MONDAY_0030_HKT, { todayAsked: true })).toBe(clean);
      expect(sayTopicalNews(lang, 'AI', old, MONDAY_0030_HKT, { todayAsked: true })).toBe(clean);
      expect(clean).not.toContain(oldTitle);
      expect(clean.split('。').filter(Boolean).length).toBeLessThanOrEqual(1);
    }
  });
});

describe('today-only: the spoken date and the window are the same HK clock', () => {
  it('speaks the HK calendar date across midnight', () => {
    expect(newsDateLabel('yue', Date.parse('2026-12-07T00:30:00+08:00'))).toBe('12月7號');
    expect(newsDateLabel('yue', Date.parse('2026-12-06T22:30:00+08:00'))).toBe('12月6號');
    expect(newsDateLabel('yue', Date.parse('2026-12-07T08:30:00+08:00'))).toBe('12月7號');
  });

  it('never derives the date from UTC', () => {
    // 20:00 UTC on 6 Dec is 04:00 HKT on 7 Dec — the UTC date is yesterday.
    const utcYesterday = Date.parse('2026-12-06T20:00:00Z');
    expect(new Date(utcYesterday).getUTCDate()).toBe(6);
    expect(newsDateLabel('yue', utcYesterday)).toBe('12月7號');
    expect(hkCalendarDay(utcYesterday)).toMatchObject({ year: 2026, month: 12, day: 7, weekday: 1 });
  });

  it('agrees on the midnight boundary for items', () => {
    const now = MONDAY_0030_HKT;
    const justAfterMidnight = Date.parse('2026-12-07T00:05:00+08:00');
    const justBeforeMidnight = Date.parse('2026-12-06T23:55:00+08:00');
    expect(isNewsPublishedToday(justAfterMidnight, now)).toBe(true);
    expect(isNewsPublishedToday(justBeforeMidnight, now)).toBe(false);
    expect(hkTodayNews([
      { title: 'after', publishedAt: justAfterMidnight },
      { title: 'before', publishedAt: justBeforeMidnight },
    ], now).map((h) => h.title)).toEqual(['after']);
  });

  it('drops an undated row on a 今日 ask — unknown is not today', () => {
    expect(newsStaleReason({ title: '無日期嘅舊聞' }, MONDAY_0030_HKT, { todayAsked: true }))
      .toBe('stale-published-at');
    expect(isNewsPublishedToday(undefined, MONDAY_0030_HKT)).toBe(false);
  });
});

describe('today-only: an item from today is kept even when its UTC date is yesterday', () => {
  it('includes 01:00 HKT Monday (17:00 UTC Sunday) in a 08:30 HKT Monday ask', async () => {
    const now = Date.parse('2026-12-07T08:30:00+08:00');
    const publishedAt = Date.parse('2026-12-06T17:00:00Z'); // 01:00 HKT Mon 7 Dec
    expect(new Date(publishedAt).getUTCDate()).toBe(6);
    expect(isNewsPublishedToday(publishedAt, now)).toBe(true);

    const title = '今日凌晨起海濱夜市加開至凌晨一時';
    const body = '主辦單位表示，今晚起海濱夜市會加開至凌晨一時，場內有本地樂隊演出及小食攤位。';
    const live = await gather('今日有咩新聞？', feeds(rss(title, body, publishedAt)), now);
    expect(live.spoken).toContain(title);
    expect(live.spoken).toMatch(/^今日12月7號有條新聞：/);
    expect(live.spoken).not.toContain('今日暫時未有');
  });
});

describe('today-only: a plain news ask (the News button shape) is today-only too', () => {
  const oldTitle = '禮拜四嘅舊聞：海濱長廊延伸段開放';
  const oldBody = '康文署表示，新路段上星期四正式開放，全長兩公里，沿途設有座椅及飲水機。';

  it('answers 有咩新聞？ with one clean no-news line, never a weekday story', async () => {
    const live = await gather('有咩新聞？', feeds(rss(oldTitle, oldBody, THURSDAY_NOON_HKT)));
    expect(live.spoken).toBe('今日暫時未有新聞。');
    expect(live.spoken).not.toContain(oldTitle);
    expect(live.spoken).not.toContain('禮拜');
    expect(live.spoken).not.toContain('最新一單');
    expect(live.spoken).not.toContain('12月');
    expect(live.newsKey).toBeUndefined();
  });

  it('still tells a story dated today in Hong Kong when the plain ask has one', async () => {
    const title = '今日凌晨起海濱夜市加開至凌晨一時';
    const body = '主辦單位表示，今晚起海濱夜市會加開至凌晨一時，場內有本地樂隊演出及小食攤位。';
    const live = await gather('有咩新聞？', feeds(rss(title, body, MONDAY_0030_HKT)));
    expect(live.spoken).toContain(title);
    expect(live.spoken).not.toContain('今日暫時未有');
    expect(live.newsKey).toBeTruthy();
  });
});

describe('today-only: Rule 2 — the spoken text is a summary, not the feed body', () => {
  it('drops HTML, the URL, and the marketing tail', async () => {
    const title = '今日起維港渡輪增設夜航';
    const rawBody = '<p>渡輪公司宣布，今晚起維港航線會增設夜航，每晚八時至十一時各有兩班。</p>'
      + '<p>新航線會途經尖沙咀、中環及灣仔，票價同日航一樣。</p>'
      + '<p>更多詳情請瀏覽 https://example.com/ferry 一應俱全，出發前記得先細閱！</p>';
    const publishedAt = MONDAY_0030_HKT;
    const live = await gather('今日有咩新聞？', feeds(rss(title, rawBody, publishedAt)));

    expect(live.spoken).toContain(title);
    expect(live.spoken).not.toContain('<p>');
    expect(live.spoken).not.toContain('https://example.com');
    expect(live.spoken).not.toContain('一應俱全');
    expect(live.spoken).not.toContain('出發前記得先細閱');
    // A summary is shorter than the raw page and keeps only finished sentences.
    expect(live.spoken.length).toBeLessThan(rawBody.length);
    expect(live.spoken).not.toContain('\n');
  });
});
