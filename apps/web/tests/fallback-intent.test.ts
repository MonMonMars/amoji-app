// Owner 2026-12-07: 講個笑話嚟聽下 → 「聽到喇，我陪住你。」
//
// Third report of the same shape (dance earlier the same day). The instant
// fallback lane held only presence lines and picked one by the LENGTH of the
// message, so every content ask — joke, dance, song, story, weather, news,
// time, a direct question — could be answered as if the user had gone quiet.
//
// These tests pin the classifier and the seam:
//   1. every content phrasing in every language classifies as concrete;
//   2. no content ask, in any reply language, returns a presence line;
//   3. a joke ask returns real joke content from the local bank;
//   4. a feeling or a greeting still gets the warm presence line.

import { describe, expect, it } from 'vitest';
import { localFallbackReply, FALLBACK_BANKS } from '../lib/client-chat';
import { isIdleWaitReply } from '../lib/dance-reply';
import { expectsConcreteAnswer } from '../lib/fallback-intent';
import { allLibraryJokes, JOKE_BANK, JOKE_COUNTS, JOKE_MEDIUM } from '../lib/joke-bank';
import { preferSelectedScript } from '../lib/cjk-script';

const LANGS = ['yue', 'zh', 'ja', 'en'] as const;
type Lang = (typeof LANGS)[number];

const CONTENT_ASKS: Record<Lang, readonly string[]> = {
  yue: [
    '講個笑話嚟聽下',
    '講個笑話',
    '笑話',
    '講個笑話俾我聽',
    '跳隻舞嚟睇下',
    '跳舞',
    '唱首歌嚟聽下',
    '唱歌',
    '講個故事嚟聽下',
    '講個故事',
    '今日天氣點呀？',
    '天氣',
    '有咩新聞？',
    '新聞',
    '而家幾點？',
    '你點解咁開心？',
  ],
  zh: [
    '讲个笑话来听下',
    '讲个笑话',
    '笑话',
    '讲个笑话给我听',
    '跳只舞来看看',
    '跳舞',
    '唱首歌来听下',
    '唱歌',
    '讲个故事来听下',
    '讲个故事',
    '今天天气怎么样？',
    '天气',
    '有什么新闻？',
    '新闻',
    '现在几点？',
    '你为什么这么开心？',
  ],
  ja: [
    'ジョークを言って',
    'ジョーク',
    '冗談を聞かせて',
    '踊って',
    '歌を歌って',
    '物語を聞かせて',
    '天気は？',
    'ニュースは？',
    '今何時？',
    'どうして空は青いの？',
  ],
  en: [
    'tell me a joke',
    'got any jokes?',
    'joke',
    'dance for me',
    'sing a song',
    'tell me a story',
    "what's the weather?",
    'any news?',
    'what time is it?',
    'why is the sky blue?',
  ],
};

const JOKE_ASKS: Record<Lang, readonly string[]> = {
  yue: ['講個笑話嚟聽下', '講個笑話', '笑話', '講個笑話俾我聽'],
  zh: ['讲个笑话来听下', '讲个笑话', '笑话'],
  ja: ['ジョークを言って', 'ジョーク', '冗談を聞かせて'],
  en: ['tell me a joke', 'got any jokes?', 'joke'],
};

describe('expectsConcreteAnswer — every content ask is concrete', () => {
  for (const askLang of LANGS) {
    for (const ask of CONTENT_ASKS[askLang]) {
      it(`classifies "${ask}" (${askLang}) as a content ask`, () => {
        expect(expectsConcreteAnswer(ask).kind, ask).not.toBe('none');
      });
    }
  }

  it('names the performance kinds instead of a generic catch-all', () => {
    expect(expectsConcreteAnswer('講個笑話嚟聽下')).toEqual({
      kind: 'performance',
      performance: 'joke',
    });
    expect(expectsConcreteAnswer('跳隻舞嚟睇下')).toEqual({
      kind: 'performance',
      performance: 'dance',
    });
    expect(expectsConcreteAnswer('唱首歌嚟聽下')).toEqual({
      kind: 'performance',
      performance: 'sing',
    });
    expect(expectsConcreteAnswer('講個故事嚟聽下')).toEqual({
      kind: 'performance',
      performance: 'story',
    });
  });

  it('separates weather / news / time from a free question', () => {
    expect(expectsConcreteAnswer('今日天氣點呀？')).toEqual({
      kind: 'information',
      information: 'weather',
    });
    expect(expectsConcreteAnswer('有咩新聞？')).toEqual({
      kind: 'information',
      information: 'news',
    });
    expect(expectsConcreteAnswer('而家幾點？')).toEqual({
      kind: 'information',
      information: 'time',
    });
    expect(expectsConcreteAnswer('你點解咁開心？')).toEqual({
      kind: 'question',
      information: 'question',
    });
  });

  it('leaves feelings and greetings alone', () => {
    for (const text of ['我好唔開心', 'hello', '今日好開心呀', '']) {
      expect(expectsConcreteAnswer(text).kind, text).toBe('none');
    }
  });
});

describe('localFallbackReply — presence is gated, never a content answer', () => {
  it('never returns a presence line for any content ask in any language', () => {
    for (const replyLang of LANGS) {
      const presence = new Set(FALLBACK_BANKS[replyLang]);
      for (const askLang of LANGS) {
        for (const ask of CONTENT_ASKS[askLang]) {
          const r = localFallbackReply(ask, replyLang);
          expect(presence.has(r.reply), `${replyLang} answered "${ask}" with presence`).toBe(false);
        }
      }
    }
  });

  it('serves real joke content for every joke ask in every language', () => {
    for (const lang of LANGS) {
      for (const ask of JOKE_ASKS[lang]) {
        const r = localFallbackReply(ask, lang);
        const expected = lang === 'zh'
          ? allLibraryJokes(lang).map((j) => preferSelectedScript(j, lang))
          : [...allLibraryJokes(lang)];
        expect(expected).toContain(r.reply);
        expect(r.reply.length, `${lang} / ${ask}`).toBeGreaterThan(4);
        expect(isIdleWaitReply(r.reply), `${lang} / ${ask}`).toBe(false);
      }
    }
  });

  it('the owner’s verbatim joke ask returns a joke, not 「我陪住你」', () => {
    const r = localFallbackReply('講個笑話嚟聽下', 'yue');
    expect(allLibraryJokes('yue')).toContain(r.reply);
    expect(r.reply).not.toContain('我陪住你');
    expect(r.emotionHints.joy).toBeGreaterThan(0.5);
  });

  it('answers a time ask locally instead of falling back to presence', () => {
    const r = localFallbackReply('而家幾點？', 'yue');
    expect(FALLBACK_BANKS.yue).not.toContain(r.reply);
    expect(r.reply.length).toBeGreaterThan(6);
  });

  it('still uses the warm presence bank for a feeling or a greeting', () => {
    for (const lang of LANGS) {
      for (const text of ['我好唔開心', 'hello']) {
        expect(FALLBACK_BANKS[lang], `${lang} / ${text}`).toContain(
          localFallbackReply(text, lang).reply,
        );
      }
    }
  });

  it('keeps the dance path exactly as the earlier fix shipped it', () => {
    const r = localFallbackReply('跳隻舞嚟睇下', 'yue');
    expect(r.reply).toBe('好，睇住——我跳俾你睇！');
  });
});

describe('joke bank shape', () => {
  it('has 50 distinct kid-safe jokes in all four languages', () => {
    for (const lang of LANGS) {
      expect(JOKE_BANK[lang].length, lang).toBe(JOKE_COUNTS[lang]);
      expect(JOKE_COUNTS[lang], lang).toBeGreaterThanOrEqual(50);
      const seen = new Set(JOKE_BANK[lang]);
      expect(seen.size, `${lang} has duplicate joke strings`).toBe(JOKE_BANK[lang].length);
      for (const joke of JOKE_BANK[lang]) {
        expect(joke.length).toBeGreaterThan(4);
        expect(joke).not.toMatch(/我喺度|慢慢嚟|聽到喇|I'm right here|take your time/i);
      }
    }
  });
});
