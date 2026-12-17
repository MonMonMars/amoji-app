import { beforeEach, describe, expect, it } from 'vitest';
import {
  NEWS_SUMMARY_MAX_CJK_CHARS,
  clearNewsTold,
  gatherLiveContext,
  guardNewsTell,
  isNewsPromoLine,
  newsBodySentences,
  newsSpokenBodyBeats,
  parseRssItems,
  sayRecent,
  scrubNewsTitleForSpeech,
  breakLongNewsSpeechRuns,
  tidyNewsSpacing,
  type Headline,
  type Place,
} from '../lib/live-tools';
import { splitChunks } from '../lib/gtts';
import { cleanForSpeech } from '../lib/speak-text';

// ─────────────────────────────────────────────────────────────────────────────
// Owner 2026-12-05: "The news phase button still non sense. You should
// summarize first and read." The evidence is the exchange below — asked
// 「今日有咩新聞？」 and heard the article body read back verbatim, with the
// marketing tail 「出發前記得先細閱！」 included, split into caption fragments.
// ─────────────────────────────────────────────────────────────────────────────

const OWNER_TITLE = 'Stray Kids 12月5日啟德演唱會懶人包｜VIP入場時間、安檢、交通攻略';

/**
 * The feed body exactly as the owner received it: the outlet hard-wraps inside
 * the date ("12" / "月5日"), re-emits the title as a keyword list, then the
 * marketing lede and its closing CTA.
 */
const OWNER_BODY = [
  'Stray Kids 12',
  '月5日啟德演唱會懶人包',
  'VIP入場時間、安檢、交通攻略 -',
  '韓國人氣男團Stray Kids世界巡迴演唱會 RUN IT HONG KONG 將於2026年12月5日下午5時正',
  '在啟德主場館 Kai Tak Stadium 開唱！',
  '為了讓大家當天可以輕鬆順利入場並安全回家',
  '這次為大家整理了當日入場及離場懶人包',
  '由當日入場',
  '安檢限制到周邊商品及交通安排一應俱全',
  '出發前記得先細閱！',
].join('\n');

const OWNER_LEAD: Headline = {
  title: OWNER_TITLE,
  source: '香港01',
  summary: OWNER_BODY,
};

const HK: Place = {
  latitude: 22.32, longitude: 114.17, city: 'Hong Kong', region: '', country: 'Hong Kong', source: 'browser',
};
const NOW = Date.parse('2026-12-05T04:00:00Z'); // Sat 5 Dec 2026, 12:00 Hong Kong

const memKv = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
  };
};

const rss = (title: string, description: string, publishedAt?: number) => `<rss><channel><item>`
  + `<title>${title} - 香港01</title>`
  + `<description>${description}</description>`
  + `<source>香港01</source>`
  + (publishedAt == null ? '' : `<pubDate>${new Date(publishedAt).toUTCString()}</pubDate>`)
  + '</item></channel></rss>';

const rssEscape = (html: string) => html
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

beforeEach(() => clearNewsTold(memKv()));

/** Every clause line the caption ladder can show, as caption history does. */
function captionLines(line: string): string[] {
  return splitChunks(cleanForSpeech(line)).map((c) => c.trim()).filter(Boolean);
}

describe('news summary: the owner’s Stray Kids exchange cannot be read out again', () => {
  it('summarises instead of copying the article body', () => {
    const line = sayRecent('yue', OWNER_LEAD, NOW);
    const sourceChars = Array.from(`${OWNER_TITLE}${OWNER_BODY}`).length;
    // A summary: clearly shorter than the source it was extracted from. The
    // spoken body budget is NEWS_SUMMARY_MAX_CJK_CHARS (360) code points; the
    // title, one-clause intro and attribution sit outside that body budget.
    expect(Array.from(line).length).toBeLessThan(Math.round(sourceChars * 0.6));
    expect(Array.from(line).length).toBeLessThanOrEqual(NEWS_SUMMARY_MAX_CJK_CHARS + 80);
    expect(line.length).toBeGreaterThan(40);
  });

  it('drops the marketing tail and the keyword-list title', () => {
    const line = sayRecent('yue', OWNER_LEAD, NOW);
    expect(line).not.toContain('出發前記得先細閱');
    expect(line).not.toContain('一應俱全');
    expect(line).not.toContain('VIP入場時間');
    expect(line).not.toContain('安檢限制到');
    // The condensed headline names the concert, not the four bullet labels.
    expect(line).toContain('Stray Kids 12月5日啟德演唱會懶人包');
  });

  it('keeps proper nouns and the date intact — never split on a digit', () => {
    const line = sayRecent('yue', OWNER_LEAD, NOW);
    expect(line).toContain('12月5日');
    expect(line).toContain('2026年12月5日下午5時');
    expect(line).toContain('啟德主場館');
    expect(line).toContain('Stray Kids世界巡迴演唱會');
    // The exact mangled fragments from the owner's report.
    expect(line).not.toMatch(/Stray Kids 12\s*\n?\s*5啟德/);
    expect(line).not.toMatch(/Stray Kids 12[^月]/);
    expect(line).not.toContain('月 5');
  });

  it('no caption line ever ends after a digit that is split from CJK', () => {
    const line = sayRecent('yue', OWNER_LEAD, NOW);
    const parts = captionLines(line);
    expect(parts.join('')).toContain('12月5日');
    for (let i = 0; i < parts.length; i += 1) {
      const here = parts[i]!;
      const next = parts[i + 1] ?? '';
      if (!/[\d０-９]$/u.test(here)) continue;
      // A line ending on a digit may only be followed by a number, never by a
      // CJK glyph that belonged to the same token ("12" | "5日").
      expect(next).not.toMatch(/^[\u3400-\u9fff\u3040-\u30ff]/u);
    }
    expect(parts.every((p) => !/\n/.test(p))).toBe(true);
  });

  it('speaks a handful of finished sentences, with no meta stack', () => {
    const line = sayRecent('yue', OWNER_LEAD, NOW);
    // J-162: intentional `\n\n` pause markers between gist and body — not a meta stack.
    expect(line).not.toMatch(/[^\n]\n[^\n]/);
    const sentences = line.split(/[。！？]/u).filter((s) => s.trim());
    expect(sentences.length).toBeLessThanOrEqual(5);
    // The old output led with a separate date/metadata clause. The intro is at
    // most one natural clause now, never two stacked meta sentences.
    expect(line).not.toMatch(/^今日暫時未有新嘅新聞。今日係/u);
  });
});

describe('news summary: end-to-end 今日有咩新聞？', () => {
  it('gathers the owner’s story and speaks a summary, not the body', async () => {
    const xml = rss(OWNER_TITLE, rssEscape(OWNER_BODY), NOW - 3_600_000);
    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('news.google.com')) return new Response(xml, { status: 200 });
      return new Response('', { status: 404 });
    };
    const live = await gatherLiveContext('今日有咩新聞？', {
      lang: 'yue',
      fetch: fetchImpl,
      cache: new Map(),
      storage: memKv(),
      locate: async () => HK,
      now: NOW,
    });
    expect(live.spoken).toContain('12月5日');
    expect(live.spoken).toContain('啟德主場館');
    expect(live.spoken).not.toContain('出發前記得先細閱');
    expect(live.spoken).not.toContain('一應俱全');
    // J-162: `\n\n` pause markers are intentional; forbid lone mid-sentence newlines.
    expect(live.spoken).not.toMatch(/[^\n]\n[^\n]/);
    expect(live.newsKey).toBeTruthy();
    // Today-only ask: the story is dated today, so the date is spoken first.
    expect(live.spoken).toMatch(/^今日12月5號有條新聞：/u);
    for (const clause of captionLines(live.spoken)) {
      if (/[\d０-９]$/u.test(clause)) {
        expect(clause).not.toMatch(/12$/u);
      }
    }
  });
});

describe('news summary: deterministic extractive budgets', () => {
  const story: Headline = {
    title: '天文台：周末有驟雨 下周初氣溫回落',
    source: 'RTHK',
    summary: [
      '天文台表示，一道廣闊低壓槽會在本週末影響廣東沿岸。',
      '本港周末有驟雨及狂風雷暴，市民外出記得帶傘。',
      '下周初東北季候風抵達，氣溫會回落至二十度左右。',
      '更多天氣詳情，請留意天文台最新預報，出發前記得先細閱！',
    ].join(''),
  };

  it('keeps real reporting sentences and drops only the CTA tail', () => {
    const beats = newsSpokenBodyBeats(story, 'yue');
    expect(beats.join('')).toContain('廣闊低壓槽');
    expect(beats.join('')).toContain('狂風雷暴');
    expect(beats.join('')).toContain('東北季候風');
    expect(beats.join('')).not.toContain('出發前記得先細閱');
    expect(beats.length).toBe(3);
  });

  it('never exceeds the spoken summary budget', () => {
    const long: Headline = {
      title: '長篇報道測試',
      source: 'RTHK',
      summary: Array.from({ length: 12 }, (_, i) => `第${i + 1}段講述事件嘅最新發展，詳情持續更新。`).join(''),
    };
    const beats = newsSpokenBodyBeats(long, 'yue');
    const chars = Array.from(beats.join('')).length;
    expect(chars).toBeLessThanOrEqual(NEWS_SUMMARY_MAX_CJK_CHARS + 60);
    expect(beats.length).toBeLessThanOrEqual(8);
  });

  it('marks a CTA sentence as promo, not a fact', () => {
    expect(isNewsPromoLine('出發前記得先細閱！')).toBe(true);
    expect(isNewsPromoLine('由當日入場、安檢限制到交通安排一應俱全。')).toBe(true);
    expect(isNewsPromoLine('市民外出記得帶傘。')).toBe(false);
    expect(isNewsPromoLine('主辦方表示門票星期五公開發售。')).toBe(false);
    const guard = guardNewsTell('yue', '有條新聞：演唱會加場。出發前記得先細閱！');
    expect(guard.ok).toBe(false);
    expect(guard.flaws).toContain('promo-copy');
  });
});

describe('CJK normalisation: a hard wrap never splits a date or a number', () => {
  it('proves the raw feed hard wrap — not the summary — split 12 / 月5日', () => {
    // Root cause: splitChunks() flushes on a newline, and this feed hard-wraps
    // inside the date. Handed the raw body, the caption ladder really does emit
    // "Stray Kids 12" and then "月5日…" as two separate captions.
    const raw = splitChunks(OWNER_BODY).map((c) => c.trim());
    const at = raw.findIndex((c) => c === 'Stray Kids 12');
    expect(at).toBeGreaterThanOrEqual(0);
    expect(raw[at + 1]).toMatch(/^月5日/u);

    // After the fix the same text reaches the ladder as a summary whose date is
    // one token — no caption starts on the half-token that followed the wrap.
    const chunks = captionLines(sayRecent('yue', OWNER_LEAD, NOW));
    expect(chunks.join('')).toContain('12月5日');
    expect(chunks.some((c) => /^Stray Kids 12$/u.test(c))).toBe(false);
  });

  it('joins 12 / 月5日 and 12月 / 5日 into 12月5日', () => {
    expect(tidyNewsSpacing('Stray Kids 12\n月5日啟德演唱會')).toBe('Stray Kids 12月5日啟德演唱會');
    expect(tidyNewsSpacing('Stray Kids 12月\n5日啟德演唱會')).toBe('Stray Kids 12月5日啟德演唱會');
    expect(tidyNewsSpacing('將於下午5時\n在啟德開唱')).toBe('將於下午5時在啟德開唱');
    // A genuine paragraph break after a terminator still becomes a space.
    expect(tidyNewsSpacing('第一句。\n第二句。')).toBe('第一句。 第二句。');
  });

  it('breakLongNewsSpeechRuns never cuts inside 2026年12月5日下午5時正', () => {
    const prefix = '佢話呢個演唱會嘅安排係'.repeat(10); // pushes the date past 110
    const text = `${prefix}2026年12月5日下午5時正喺啟德主場館開唱`;
    const out = breakLongNewsSpeechRuns(text);
    const pieces = out.split('。');
    const holder = pieces.filter((p) => p.includes('2026年12月5日下午5時正'));
    expect(holder.length).toBe(1);
    for (let i = 0; i < pieces.length; i += 1) {
      const here = pieces[i]!;
      const next = pieces[i + 1] ?? '';
      if (!/[\d０-９]$/u.test(here)) continue;
      expect(next).not.toMatch(/^[\u3400-\u9fff\u3040-\u30ff]/u);
    }
  });

  it('keeps a title pipe cut to real keyword lists only', () => {
    expect(scrubNewsTitleForSpeech(OWNER_TITLE)).toBe('Stray Kids 12月5日啟德演唱會懶人包');
    // A pipe before prose is not a list — keep the whole story name.
    expect(scrubNewsTitleForSpeech('AI搶飯碗1｜三料碩士IT女寄500份CV得個桔'))
      .toContain('三料碩士IT女');
  });
});

describe('news body sentences still split on finished punctuation, not digits', () => {
  it('keeps 12月5日 inside one sentence', () => {
    const sents = newsBodySentences('演唱會將於12月5日舉行。門票星期五開售。');
    expect(sents).toHaveLength(2);
    expect(sents[0]).toContain('12月5日');
  });
});

describe('RSS end-to-end: parse keeps the date whole', () => {
  it('parses the owner feed into a headline + summary with 月/日 intact', () => {
    const [row] = parseRssItems(rss(OWNER_TITLE, rssEscape(OWNER_BODY), NOW - 2 * 86_400_000));
    expect(row?.title).toContain('12月5日');
    expect(row?.summary ?? '').toContain('12月5日');
    expect(row?.summary ?? '').not.toMatch(/12\s+5/);
  });
});
