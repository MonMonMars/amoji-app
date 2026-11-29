import { beforeEach, describe, expect, it } from 'vitest';
import {
  NEWS_MAX_AGE_DAYS,
  NEWS_TODAY_MAX_AGE_DAYS,
  clearNewsTold,
  gatherLiveContext,
  guardNewsTell,
  isCorporateAnnouncementNews,
  isCorporateNewsFeedUrl,
  isJunkNewsHeadline,
  isNewsFragmentSentence,
  isNewsStale,
  newsBodySentences,
  newsStaleReason,
  newsTitlesAreSameStory,
  newsTopicIntent,
  newsTopicMatches,
  newsTopicQuery,
  parseRssItems,
  selectNewsLead,
  tidyNewsSpacing,
  type Headline,
  type Place,
} from '../lib/live-tools';
import { splitClauses } from '../lib/gtts';

// Owner 2026-11-29 (round 3): asked for today's news, heard a 247-day-old
// corporate wire item, twice, with clause pauses in the wrong places, read out
// verbatim. Every test below pins one of those defects.
const NOW = Date.parse('2026-11-29T04:00:00Z'); // Sun 29 Nov 2026, 12:00 Hong Kong
const HK: Place = {
  latitude: 22.32, longitude: 114.17, city: 'Hong Kong', region: '', country: 'Hong Kong', source: 'browser',
};

const memKv = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
  };
};

const rss = (...items: string[]) => `<rss><channel>${items.join('')}</channel></rss>`;
const item = (title: string, description = '', publishedAt?: number, source = 'RTHK') => {
  const date = publishedAt == null ? '' : `<pubDate>${new Date(publishedAt).toUTCString()}</pubDate>`;
  const src = `<source>${source}</source>`;
  return `<item><title>${title} - ${source}</title><description>${description}</description>${src}${date}</item>`;
};
const feeds = (xml: string): typeof fetch => async (input) => {
  const url = String(input);
  if (url.includes('news.google.com') || url.includes('bing.com/news') || url.includes('rss')) {
    return new Response(xml, { status: 200, headers: { 'Content-Type': 'application/rss+xml' } });
  }
  return new Response('', { status: 404 });
};
const gather = (text: string, fetchImpl: typeof fetch, storage = memKv(), now = NOW) => gatherLiveContext(text, {
  lang: 'yue', fetch: fetchImpl, cache: new Map(), storage, locate: async () => HK, now,
});

/** The owner's verbatim 2026-11-29 output — a corporate wire item, twice. */
const CARTAMUNDI_BLOCK = [
  '比利時撲克牌製造集團Cartamundi',
  '於2026年3月27日',
  '在 澳門國際環保合作發展論壇及展覽 MIECF 簽署戰略合作協議',
  '在香港上市的澳門企業亞洲先鋒娛樂 08400',
  'HK 與比利時撲克牌製造集團Cartamundi',
  '於2026年3月27日',
  '在 澳門國際環保合作發展論壇及展覽 MIECF 簽署戰略合作協議',
].join('\n');

const FRESH_STORY = {
  title: '海濱長廊延伸段周六開放 市民帶小朋友散步',
  summary: '康文署表示，新路段星期六正式開放，全長兩公里，沿途設有座椅及飲水機，市民可以帶小朋友散步。',
};

// The told ring is process-local as well as storage-backed (one story is never
// spoken twice in a session), so isolate every test from the previous one.
beforeEach(() => clearNewsTold());

describe('freshness: an old story is rejected, never re-dated', () => {
  it('drops the 27 Mar 2026 wire item on a 29 Nov 2026 ask (247 days)', () => {
    const stale: Headline = {
      title: '亞洲先鋒娛樂與Cartamundi簽署戰略合作協議',
      source: 'RTHK',
      summary: '澳門企業亞洲先鋒娛樂與比利時撲克牌製造集團於2026年3月27日在澳門簽署戰略合作協議。',
      publishedAt: Date.parse('2026-03-27T06:00:00Z'),
    };
    expect(newsStaleReason(stale, NOW)).toBe('stale-published-at');
    expect(isNewsStale(stale, NOW)).toBe(true);
    // Exact age from the story's own date field, in HK calendar days.
    expect(Math.round((Date.UTC(2026, 10, 29) - Date.UTC(2026, 2, 27)) / 86_400_000)).toBe(247);
    expect(NEWS_MAX_AGE_DAYS).toBe(14);
    expect(NEWS_TODAY_MAX_AGE_DAYS).toBe(3);
  });

  it('rejects it for both a 今日 ask and a general ask', async () => {
    const xml = rss(item(
      '亞洲先鋒娛樂與Cartamundi簽署戰略合作協議',
      '澳門企業亞洲先鋒娛樂與比利時撲克牌製造集團於2026年3月27日在澳門簽署戰略合作協議，雙方將合作開發生產線。',
      Date.parse('2026-03-27T06:00:00Z'),
    ));
    for (const ask of ['今日有咩新聞？', '有咩新聞？']) {
      const live = await gather(ask, feeds(xml));
      expect(live.spoken).not.toContain('Cartamundi');
      expect(live.spoken).not.toContain('亞洲先鋒娛樂');
      expect(live.spoken).toMatch(/搵唔到|暫時未有/);
    }
  });

  it('rejects an undated row whose body carries an old explicit date', () => {
    // No pubDate at all — the feed claims nothing, the body says 27 March 2026.
    const undated: Headline = {
      title: '撲克牌集團與澳門企業簽署合作協議',
      source: 'RTHK',
      summary: '雙方於2026年3月27日在澳門國際環保合作發展論壇及展覽簽署戰略合作協議，合作發展綠色生產線。',
    };
    expect(newsStaleReason(undated, NOW)).toBe('stale-body-date');
    expect(isNewsStale(undated, NOW, { todayAsked: true })).toBe(true);
  });

  it('keeps a genuinely fresh story', async () => {
    const xml = rss(item(FRESH_STORY.title, FRESH_STORY.summary, NOW - 3_600_000));
    const live = await gather('今日有咩新聞？', feeds(xml));
    expect(live.spoken).toContain('海濱長廊延伸段');
    expect(live.spoken).not.toMatch(/搵唔到|暫時未有/);
  });
});

describe('today ask: the date is spoken', () => {
  it('names today and the real day when nothing is dated today', async () => {
    const xml = rss(item(FRESH_STORY.title, FRESH_STORY.summary, NOW - 3 * 86_400_000));
    const live = await gather('今日有咩新聞？', feeds(xml));
    expect(live.spoken).toMatch(/^今日暫時未有新嘅新聞/);
    expect(live.spoken).toContain('11月29號');
    expect(live.spoken).toContain('禮拜四');
  });

  it('names today even when the whole pool is stale or chrome', async () => {
    const xml = rss(
      item('亞洲先鋒娛樂 08400.HK 與Cartamundi簽署戰略合作協議',
        '於2026年3月27日在澳門簽署戰略合作協議。',
        Date.parse('2026-03-27T06:00:00Z')),
    );
    const live = await gather('今日有咩新聞？', feeds(xml));
    // C1: the question was "today" — the answer must say today's date and admit
    // there is nothing from today, never a generic "can't find news".
    expect(live.spoken).toContain('11月29號');
    expect(live.spoken).toMatch(/今日/);
    expect(live.spoken).not.toContain('Cartamundi');
  });

  it('names today when the story is from today', async () => {
    const xml = rss(item(FRESH_STORY.title, FRESH_STORY.summary, NOW - 3_600_000));
    const live = await gather('今日有咩新聞？', feeds(xml));
    expect(live.spoken).toContain('11月29號');
    expect(live.spoken).toContain('海濱長廊延伸段');
  });
});

describe('duplicates: one story, one utterance', () => {
  const a = '康文署宣布海濱長廊延伸段周六正式開放';
  const b = '香港康文署宣布海濱長廊延伸段周六正式開放 市民期待';
  const body = '新路段全長兩公里，沿途設有座椅及飲水機，市民可以帶小朋友散步。';

  it('recognises two wire copies of the same story', () => {
    expect(newsTitlesAreSameStory(a, b)).toBe(true);
    expect(newsTitlesAreSameStory(a, '天文台預告下周氣溫回落')).toBe(false);
  });

  it('speaks it once even when both copies are in the feed', async () => {
    const xml = rss(
      item(a, body, NOW - 3_600_000),
      item(b, body, NOW - 3_600_000),
    );
    const live = await gather('今日有咩新聞？', feeds(xml));
    // The title (the story) is spoken exactly once, never as a second block.
    expect((live.spoken.match(/海濱長廊延伸段/g) ?? []).length).toBe(1);
    expect(live.newsKey).toBeTruthy();
  });
});

describe('clause pause: never split a predicate, a number, or a ticker', () => {
  it('joins 在澳門…簽署 into one sentence and repairs 08400.HK', () => {
    const raw = '於2026年3月27日\n在 澳門國際環保合作發展論壇及展覽 MIECF 簽署戰略合作協議。\n亞洲先鋒娛樂 08400\nHK 收市報一元。';
    const sents = newsBodySentences(raw);
    expect(sents).toHaveLength(2);
    expect(sents[0]).toContain('在澳門國際環保合作發展論壇及展覽');
    expect(sents[0]).toMatch(/MIECF\s*簽署戰略合作協議/);
    expect(sents[1]).toContain('08400.HK');
    expect(tidyNewsSpacing(raw)).not.toContain('在 澳門');
  });

  it('never gives the splitter a lone HK or a bare date clause', () => {
    const line = '股份代號08400.HK，在澳門國際環保合作發展論壇及展覽MIECF簽署戰略合作協議。';
    const clauses = splitClauses(line).map((c) => c.replace(/\s+/g, '').trim()).filter(Boolean);
    expect(clauses).not.toContain('HK');
    expect(clauses).not.toContain('08400');
    expect(clauses.join('')).toContain('08400.HK');
    expect(isNewsFragmentSentence('於2026年3月27日')).toBe(true);
    expect(isNewsFragmentSentence('08400 HK')).toBe(true);
    expect(isNewsFragmentSentence('08400.HK')).toBe(true);
  });
});

describe('corporate announcements are not news', () => {
  it('rejects the IR shape at headline and body level', () => {
    expect(isCorporateAnnouncementNews('亞洲先鋒娛樂(08400.HK)簽署諒解備忘錄', '')).toBe(true);
    expect(isCorporateAnnouncementNews('公司宣布配售新股', '股份代號：08400')).toBe(true);
    expect(isCorporateAnnouncementNews('海濱長廊延伸段周六開放', '康文署表示市民可以帶小朋友散步。')).toBe(false);
    expect(isJunkNewsHeadline('亞洲先鋒娛樂與Cartamundi簽署戰略合作協議')).toBe(true);
  });

  it('never fetches an IR / listing wire', () => {
    expect(isCorporateNewsFeedUrl('https://www.hkexnews.hk/rss/listedco.xml')).toBe(true);
    expect(isCorporateNewsFeedUrl('https://example.com/investor-relations/feed')).toBe(true);
    expect(isCorporateNewsFeedUrl('https://rthk.hk/rthk/news/rss/local_news.xml')).toBe(false);
  });

  it('does not speak a corporate wire entry as the day\'s story', async () => {
    const xml = rss(item(
      '亞洲先鋒娛樂與Cartamundi簽署戰略合作協議',
      '雙方於2026年3月27日在澳門簽署戰略合作協議，股份代號08400.HK。',
      NOW - 3_600_000,
    ));
    const live = await gather('今日有咩新聞？', feeds(xml));
    expect(live.spoken).not.toContain('Cartamundi');
    expect(live.spoken).not.toContain('08400');
    expect(live.spoken).toMatch(/搵唔到|暫時未有/);
  });
});

describe('variety: five taps, five stories, then honest exhaustion', () => {
  const stories = [
    '海濱長廊延伸段周六開放 市民帶小朋友散步',
    '社區烘焙班教長者做肉桂卷 參加者笑聲不斷',
    '小狗連續三年搭巴士去公園 街坊稱牠是常客',
    '博物館周末辦夜間導賞 展出本地手藝',
    '天文台預告下周氣溫回落 市民記得添衣',
  ];

  it('rotates the anti-repeat ring on the choose path', () => {
    const kv = memKv();
    const rows = stories.map((title) => ({ title, source: 'RTHK', summary: FRESH_STORY.summary }));
    const seen: string[] = [];
    for (let i = 0; i < stories.length; i++) {
      const pick = selectNewsLead(rows, kv, NOW);
      expect(pick).toBeDefined();
      seen.push(pick!.title);
    }
    expect(new Set(seen).size).toBe(stories.length);
    // Exhausted: the ring now holds every story.
    expect(selectNewsLead(rows, kv, NOW)).toBeUndefined();
  });

  it('speaks five distinct stories then an honest miss', async () => {
    const xml = rss(...stories.map((title) => item(title, FRESH_STORY.summary, NOW - 3_600_000)));
    const kv = memKv();
    const keys = new Set<string>();
    for (let i = 0; i < stories.length; i++) {
      const live = await gather('今日有咩新聞？', feeds(xml), kv);
      expect(live.spoken).not.toMatch(/搵唔到新聞/);
      expect(live.newsKey).toBeTruthy();
      keys.add(live.newsKey!);
    }
    expect(keys.size).toBe(stories.length);
    const last = await gather('今日有咩新聞？', feeds(xml), kv);
    expect(last.spoken).toMatch(/搵唔到新聞|暫時未有/);
  });
});

describe('topics: each intent has its own query and never collapses', () => {
  it('maps each ask to its own intent', () => {
    expect(newsTopicIntent('好笑新聞')).toBe('funny');
    expect(newsTopicIntent('有咩趣聞？')).toBe('funny');
    expect(newsTopicIntent('AI 新聞')).toBe('ai');
    expect(newsTopicIntent('科學新聞')).toBe('science');
    expect(newsTopicIntent('娛樂新聞')).toBe('entertainment');
    expect(newsTopicIntent('健康新聞')).toBe('health');
    expect(newsTopicIntent('有咩新聞？')).toBeUndefined();
  });

  it('builds five distinct query strings', () => {
    const queries = (['funny', 'science', 'ai', 'entertainment', 'health'] as const).map((t) => newsTopicQuery(t, 'yue'));
    expect(new Set(queries).size).toBe(queries.length);
    for (const q of queries) expect(q.length).toBeGreaterThan(8);
  });

  it('never lets a funny ask be answered with straight science or health', () => {
    expect(newsTopicMatches('funny', 'Puppy befriends a duckling at the park')).toBe(true);
    expect(newsTopicMatches('funny', 'New study on black holes')).toBe(false);
    expect(newsTopicMatches('funny', 'Vitamin D linked to better sleep')).toBe(false);
    expect(newsTopicMatches('science', 'New study on black holes')).toBe(true);
    expect(newsTopicMatches('health', 'Nutrition study links vitamin D to better sleep')).toBe(true);
  });

  it('answers 好笑新聞 with the funny story and never a science one', async () => {
    const xml = rss(
      item('Puppy and duckling become best friends at the park', 'The pair swim together every morning and the whole neighbourhood stops to watch.', NOW - 3_600_000),
      item('New study on black holes surprises astronomers', 'Researchers say the finding changes how we model the early universe.', NOW - 3_600_000),
      item('Nutrition study links vitamin D to better sleep', 'Adults who took the supplement slept longer, the team reports.', NOW - 3_600_000),
    );
    const live = await gather('好笑新聞', feeds(xml));
    expect(live.spoken).toContain('Puppy and duckling');
    expect(live.spoken).not.toContain('black holes');
    expect(live.spoken).not.toContain('vitamin D');
    // The intro names the intent, not the raw OR query string.
    expect(live.spoken).not.toContain(' OR ');
    expect(live.spoken).toContain('好笑');
  });

  it('says honestly when nothing is funny', async () => {
    const xml = rss(item('New study on black holes surprises astronomers', 'Researchers say the finding changes how we model the early universe.', NOW - 3_600_000));
    const live = await gather('好笑新聞', feeds(xml));
    expect(live.spoken).toContain('搵唔到真係好笑');
    expect(live.spoken).not.toContain('black holes');
  });
});

describe('recitation guard: raw text is never spoken', () => {
  it('rejects the owner\'s duplicated wire block', () => {
    const guard = guardNewsTell('yue', CARTAMUNDI_BLOCK);
    expect(guard.ok).toBe(false);
    expect(guard.flaws.length).toBeGreaterThan(0);
  });

  it('accepts a short tell built from several finished sentences', () => {
    const spoken = '今日有條新聞：海濱長廊延伸段星期六開放。康文署話全長兩公里，沿途有座椅同飲水機。呢單新聞由RTHK報道。';
    expect(guardNewsTell('yue', spoken).ok).toBe(true);
  });

  it('rejects a body copied sentence-for-sentence from the source', () => {
    const source = '康文署宣布海濱長廊延伸段星期六正式開放。全長兩公里，沿途設有座椅及飲水機。市民可以帶小朋友散步。下月會加設寵物飲水機。營運時間朝八晚十。場內設有單車停泊位。夜間會開燈到十一點。寵物可以繫繩進入。';
    const recited = `今日有條新聞：${source}`;
    const guard = guardNewsTell('yue', recited, source);
    expect(guard.ok).toBe(false);
    expect(guard.flaws).toContain('verbatim-block');
  });
});

describe('regression fixtures: the 2026-11-29 output cannot be produced again', () => {
  it('a feed carrying the Cartamundi wire produces an honest line, not the block', async () => {
    const xml = rss(
      item('亞洲先鋒娛樂 08400.HK 與Cartamundi簽署戰略合作協議',
        '於2026年3月27日\n在 澳門國際環保合作發展論壇及展覽 MIECF 簽署戰略合作協議。',
        Date.parse('2026-03-27T06:00:00Z')),
      item('香港01 AI搶飯碗 系列', '《香港01》「AI搶飯碗」系列，系列1，先由IT行業說起。', NOW - 3_600_000, '香港01'),
    );
    const live = await gather('今日有咩新聞？', feeds(xml));
    for (const clause of CARTAMUNDI_BLOCK.split('\n')) expect(live.spoken).not.toContain(clause);
    expect(live.spoken).not.toContain('Cartamundi');
    expect(live.spoken).not.toContain('系列');
    expect(live.spoken).toMatch(/搵唔到|暫時未有/);
  });

  it('parses a stale row but never uses it', () => {
    const [row] = parseRssItems(rss(item('舊聞一則', '發生於2026年3月27日。', Date.parse('2026-03-27T06:00:00Z'))));
    expect(row).toBeDefined();
    expect(isNewsStale(row!, NOW)).toBe(true);
  });
});
