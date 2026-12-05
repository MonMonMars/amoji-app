/**
 * Rule 14 guard — "Read your summary instead of direct read."
 *
 * Owner, 2026-12-05: "Every thing you found in internet. Please analyze and
 * summarize the content.  Never direct read the news or story or info on
 * internet.  Read your summary instead of direct read."
 *
 * These tests pin the paths that used to hand fetched text to the speaker:
 * the search fallback (`saySearch` via `gatherLiveContext`) and the news
 * tell's extractive budget. A summariser failure must say an honest line,
 * never the source body.
 */
import { describe, expect, it } from 'vitest';
import {
  gatherLiveContext,
  newsSpokenBodyBeats,
  type Headline,
} from '../lib/live-tools';
import { guardSpokenSummary, recapFailedLine } from '../lib/web-summary';

const jsonRes = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  }) as unknown as Response;

const WIKI_EXTRACT =
  'Marie Curie was a physicist and chemist who conducted pioneering research on radioactivity.';

function wikiFetch(extract: string): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('wikipedia.org')) {
      return jsonRes({ query: { pages: { '1': { index: 1, title: 'Marie Curie', extract } } } });
    }
    // Every other provider returns nothing, so only the fetched extract exists.
    return jsonRes({ AbstractText: '', RelatedTopics: [] });
  }) as typeof fetch;
}

describe('Rule 14: fetched search text is summarised, never read aloud', () => {
  it('does not speak a clean Wikipedia extract when no summary was produced', async () => {
    const live = await gatherLiveContext('who is Marie Curie?', {
      lang: 'en',
      fetch: wikiFetch(WIKI_EXTRACT),
      cache: new Map(),
    });
    // The extract still reaches the model prompt…
    expect(live.prompt).toContain('physicist');
    // …but the deterministic spoken lane refuses to read it.
    expect(live.spoken).toBe(recapFailedLine('en'));
    expect(live.spoken).not.toContain('physicist');
    expect(live.spoken).not.toContain('radioactivity');
  });

  it('says the honest line in Cantonese too, not the snippet', async () => {
    const live = await gatherLiveContext('who is Marie Curie?', {
      lang: 'yue',
      fetch: wikiFetch(WIKI_EXTRACT),
      cache: new Map(),
    });
    expect(live.prompt).toContain('physicist');
    expect(live.spoken).toBe(recapFailedLine('yue'));
    expect(live.spoken).not.toContain('physicist');
    expect(live.spoken).not.toContain('radioactivity');
  });

  it('has an honest line for all four voices, and none asks for a retry', () => {
    for (const lang of ['en', 'yue', 'zh', 'ja']) {
      const line = recapFailedLine(lang);
      expect(line.length).toBeGreaterThan(10);
      expect(line).not.toMatch(/[?？]/);
    }
  });
});

describe('Rule 14: a summariser failure never leaks the source body', () => {
  const source =
    'Bitcoin fell below sixty thousand dollars on Friday as technology shares weakened. ' +
    'Analysts said the move was a normal pullback after a strong month.';

  it('replaces a recited reply with the honest line in every language', () => {
    for (const lang of ['en', 'yue', 'zh', 'ja']) {
      const guarded = guardSpokenSummary(source, source, lang);
      expect(guarded.rejected, lang).toBe(true);
      expect(guarded.reply, lang).toBe(recapFailedLine(lang));
      expect(guarded.reply, lang).not.toContain('technology shares');
    }
  });
});

describe('Rule 14: the news tell is a 4–5 sentence summary, not the feed', () => {
  const story: Headline = {
    title: '長篇報道測試',
    source: 'RTHK',
    summary: Array.from(
      { length: 12 },
      (_, i) => `第${i + 1}句講述事件嘅最新發展，詳情持續更新。`,
    ).join(''),
  };

  it('never carries more than five story sentences', () => {
    const beats = newsSpokenBodyBeats(story, 'yue');
    expect(beats.length).toBeLessThanOrEqual(5);
    expect(beats.join('')).not.toContain('第12句');
  });

  it('keeps a marketing tail out of the summary', () => {
    const withPromo: Headline = {
      title: '週末花市開鑼',
      source: 'HK01',
      summary:
        '主辦方表示今個周末會有超過八十個攤位，售賣本地鮮花同手作。'
        + '第一日會安排爵士樂隊表演，亦會有免費插花工作坊俾市民參加。'
        + '場地每日朝十晚八開放，入口設於維園正門。'
        + '更多詳情一應俱全，出發前記得先細閱！',
    };
    const beats = newsSpokenBodyBeats(withPromo, 'yue');
    expect(beats.length).toBeGreaterThanOrEqual(3);
    expect(beats.join('')).not.toContain('出發前記得先細閱');
    expect(beats.join('')).not.toContain('一應俱全');
  });
});
