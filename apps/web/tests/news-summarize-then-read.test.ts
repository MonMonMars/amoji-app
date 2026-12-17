/**
 * Owner 2026-12-16 (verbatim):
 *   "For the news reading. It continues to read without any pause , which is
 *    weird. And it should summarize the news before read it out. I did wrote
 *    in the bible."
 *
 * Bible rule 2:
 *   "The news phase button still non sense. You should summarize first and read."
 *
 * Pins: summary gist first, then body beats; paragraph markers between phases /
 * beats so the speech queue can insert audible silence (news-speech-pace).
 */
import { describe, expect, it } from 'vitest';
import { splitSpeechSentences } from '../lib/speech-sentences';
import {
  hasNewsSpeechPacing,
  newsInterSentencePauseMs,
  NEWS_AFTER_SUMMARY_PAUSE_MS,
  NEWS_BETWEEN_BEATS_PAUSE_MS,
} from '../lib/news-speech-pace';
import { sayRecent, type Headline } from '../lib/live-tools';
import { cleanForSpeech } from '../lib/speak-text';

const TITLE = 'Google AI 計劃有黑色星期五限時特價 月費年費各有優惠';
const SOURCE = 'unwire.hk';
const LEDE = 'Google 宣布旗下人工智能服務喺黑色星期五推出限時優惠，新用戶可以半價試用三個月。';
const DETAIL_1 = '月費計劃由原本一百二十八蚊減到六十四蚊，年費計劃就送多兩個月。';
const DETAIL_2 = '優惠期由星期五開始，一直到下個星期二深夜結束，名額有限。';

const LEAD: Headline = {
  title: TITLE,
  source: SOURCE,
  summary: `${LEDE} ${DETAIL_1} ${DETAIL_2}`,
  details: [LEDE, DETAIL_1, DETAIL_2],
};

describe('news: summarize first, then read with pauses', () => {
  it('puts the headline gist before the body beats', () => {
    const line = sayRecent('yue', LEAD);
    const titleAt = line.indexOf(TITLE);
    const ledeAt = line.indexOf(LEDE);
    expect(titleAt).toBeGreaterThanOrEqual(0);
    expect(ledeAt).toBeGreaterThan(titleAt);
    // Summary phase ends before the first body beat.
    const beforeLede = line.slice(0, ledeAt);
    expect(beforeLede).toContain(TITLE);
    expect(beforeLede).toMatch(/有條新聞：/);
  });

  it('inserts paragraph beats between summary and each body sentence', () => {
    const line = sayRecent('yue', LEAD);
    expect(hasNewsSpeechPacing(line)).toBe(true);
    // At least one blank line after the headline gist.
    expect(line.indexOf('\n\n')).toBeGreaterThan(line.indexOf(TITLE));
    // Body beats are not glued into one continuous CJK run.
    expect(line).toContain('\n\n');
    const parts = line.split(/\n\n+/).map((p) => p.trim()).filter(Boolean);
    expect(parts.length).toBeGreaterThanOrEqual(3);
    expect(parts[0]).toContain(TITLE);
    expect(parts.some((p) => p.includes(LEDE))).toBe(true);
  });

  it('keeps pacing markers through cleanForSpeech (the speak() entry)', () => {
    const line = sayRecent('yue', LEAD);
    const cleaned = cleanForSpeech(line);
    expect(hasNewsSpeechPacing(cleaned)).toBe(true);
    const sentences = splitSpeechSentences(cleaned);
    expect(sentences.length).toBeGreaterThanOrEqual(3);
    expect(sentences[0]).toContain(TITLE);
    expect(sentences[0]).not.toContain(LEDE);
  });

  it('schedules a longer pause after the summary than between body beats', () => {
    expect(newsInterSentencePauseMs(0, 4)).toBe(NEWS_AFTER_SUMMARY_PAUSE_MS);
    expect(newsInterSentencePauseMs(1, 4)).toBe(NEWS_BETWEEN_BEATS_PAUSE_MS);
    expect(newsInterSentencePauseMs(2, 4)).toBe(NEWS_BETWEEN_BEATS_PAUSE_MS);
    expect(newsInterSentencePauseMs(3, 4)).toBe(0);
    expect(newsInterSentencePauseMs(0, 1)).toBe(0);
    expect(NEWS_AFTER_SUMMARY_PAUSE_MS).toBeGreaterThan(NEWS_BETWEEN_BEATS_PAUSE_MS);
    expect(NEWS_BETWEEN_BEATS_PAUSE_MS).toBeGreaterThanOrEqual(400);
  });

  it('still summarises — never dumps a marketing tail', () => {
    const lead: Headline = {
      title: TITLE,
      source: SOURCE,
      details: [LEDE, DETAIL_1, '出發前記得先細閱！一應俱全！'],
    };
    const line = sayRecent('yue', lead);
    expect(line).not.toContain('出發前記得先細閱');
    expect(line).not.toContain('一應俱全');
    expect(line).toContain(TITLE);
  });
});
