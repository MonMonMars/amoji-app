import { describe, expect, it } from 'vitest';
import {
  explainPageRecitation,
  guardSpokenSummary,
  isPageRecitation,
  recapFailedLine,
  searchSourceFromWorld,
  webSearchMissLine,
} from '../lib/web-summary';

const SOURCE =
  'Bitcoin fell below sixty thousand dollars on Friday as technology shares weakened. ' +
  'Analysts said the move was a normal pullback after a strong month.';

describe('anti-recitation guard', () => {
  it('accepts a natural spoken summary that keeps only the facts', () => {
    const reply =
      'Bitcoin took a knock this week and slipped under sixty thousand dollars, ' +
      'but the people watching it think that is just a breather after a good run.';
    expect(isPageRecitation(reply, SOURCE)).toBe(false);
  });

  it('accepts a short factual answer that reuses a name and a number', () => {
    expect(isPageRecitation('Bitcoin went under sixty thousand dollars.', SOURCE)).toBe(false);
  });

  it('rejects text copied verbatim from the source', () => {
    expect(isPageRecitation(SOURCE, SOURCE)).toBe(true);
    expect(explainPageRecitation(SOURCE, SOURCE).reason).toBe('verbatim-words');
  });

  it('rejects a long lightly-reworded copy', () => {
    const reply =
      'Bitcoin fell below sixty thousand dollars on Friday as technology shares weakened, ' +
      'and analysts said the move was a normal pullback after a strong month for the market.';
    expect(isPageRecitation(reply, SOURCE)).toBe(true);
  });

  it('rejects bullet lists and nav/cookie tokens', () => {
    expect(isPageRecitation('Bitcoin update:\n- fell below 60k\n- tech shares weak', SOURCE)).toBe(true);
    expect(isPageRecitation('Bitcoin fell. Cookie settings. Read more about it.', SOURCE)).toBe(true);
  });

  it('rejects speaking a domain or raw markup', () => {
    expect(isPageRecitation('I read it on example.com and it says Bitcoin fell.', SOURCE)).toBe(true);
    expect(isPageRecitation('<a href="#">Bitcoin fell</a>', SOURCE)).toBe(true);
  });

  it('rejects verbatim CJK page text but accepts natural Cantonese', () => {
    const source =
      '比特幣價格星期五跌穿六萬美元，跟隨科技股走弱。分析師認為這次回落屬於正常調整。';
    expect(isPageRecitation(source, source)).toBe(true);
    const natural =
      '比特幣今個星期跌穿六萬蚊美金，因為科技股整體都弱。有人覺得只係升得太急之後唞一唞，唔算咩大事。';
    expect(isPageRecitation(natural, source)).toBe(false);
  });

  it('replaces a recited reply with an honest line, never empty', () => {
    const guarded = guardSpokenSummary(SOURCE, SOURCE, 'en');
    expect(guarded.rejected).toBe(true);
    expect(guarded.reply).toBe(recapFailedLine('en'));
    expect(guarded.reply.length).toBeGreaterThan(10);
    expect(guarded.reply).not.toMatch(/cannot search/i);
  });

  it('leaves a natural reply untouched', () => {
    const reply = 'Bitcoin is having a rough week, but it sounds like a normal breather.';
    const guarded = guardSpokenSummary(reply, SOURCE, 'en');
    expect(guarded.rejected).toBe(false);
    expect(guarded.reply).toBe(reply);
  });

  it('reads only Web/Learn lines from the world block', () => {
    const world = [
      'Place: Hong Kong.',
      'Weather: 29°C, drizzling.',
      'Web: Bitcoin — Bitcoin fell below sixty thousand dollars.',
      'Learn: Guitar — The guitar is a fretted string instrument.',
    ].join('\n');
    const source = searchSourceFromWorld(world);
    expect(source).toContain('Bitcoin fell below');
    expect(source).toContain('fretted string');
    expect(source).not.toContain('29°C');
    expect(searchSourceFromWorld('News: unavailable right now.')).toBe('');
  });

  it('has honest lines in all four languages', () => {
    const recaps = ['en', 'yue', 'zh', 'ja'].map((lang) => recapFailedLine(lang));
    const misses = ['en', 'yue', 'zh', 'ja'].map((lang) => webSearchMissLine(lang));
    expect(new Set(recaps).size).toBe(4);
    expect(new Set(misses).size).toBe(4);
    expect(recaps[0]).toMatch(/found something on that/i);
    expect(misses[0]).toMatch(/couldn't find/i);
    expect(misses[1]).toMatch(/搵唔到/);
    // Owner 2026-11-30: a short statement, not a question — and no retry ask.
    for (const line of recaps) {
      expect(line).not.toMatch(/[?？]/);
      expect(line).not.toMatch(/ask me again|try again|再問我|再问我|もう一度聞いて/i);
    }
  });
});
