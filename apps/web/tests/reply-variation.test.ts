// J-136 — a character must not give the same answer twice, and an "another"
// ask must add something unseen. These pin the shared helper that decides it.
//
// Owner 2026-12-13, verbatim:
//   「Better not repeat same answer, even I have same question, or will be very boring.」
//   「同我講個小秘密」 → the rain secret; 「講多個小秘密畀我聽」 → the same
//   rain secret again with 「另外」 and a sunset tail.
import { describe, expect, it } from 'vitest';
import {
  MIN_REPEAT_CHARS,
  asksForAnother,
  asksSameQuestionAgain,
  isAdditiveRepeat,
  isRepeatReply,
  normalizeReply,
  pickFreshReply,
  priorAssistantReplies,
  repeatRefusalLine,
  replySimilarity,
  stripRepeatedFromReply,
  variationSystemBlock,
} from '../lib/reply-variation';

const RAIN = '我有個小秘密：我鍾意聽雨聲，覺得好舒服。';
const SUNSET = '我仲鍾意看日落，覺得好美麗。';
const PLANT = '我偷偷話你知，我成日同盆栽講早晨。';

describe('normalise + similarity', () => {
  it('ignores spacing, punctuation, case and the emotion tag', () => {
    expect(normalizeReply(' 我 有個小秘密！ ')).toBe('我有個小秘密');
    expect(normalizeReply('Hello, World!')).toBe('helloworld');
    expect(normalizeReply('好呀。[emotion:{"joy":0.8}]')).toBe('好呀');
  });

  it('scores an exact line 1 and a genuinely different line low', () => {
    expect(replySimilarity(RAIN, RAIN)).toBe(1);
    expect(replySimilarity(RAIN, PLANT)).toBeLessThan(0.4);
  });
});

describe('isRepeatReply — the same answer twice is refused', () => {
  it('catches the identical line, with punctuation drift', () => {
    const first = '我有個小秘密：我鍾意聽雨聲，覺得好舒服。';
    const again = '我有個小秘密 我鍾意聽雨聲 覺得好舒服';
    expect(isRepeatReply(PLANT, [first])).toBe(false);
    expect(isRepeatReply(again, [first])).toBe(true);
  });

  it('catches a near-verbatim re-say (one added particle)', () => {
    expect(isRepeatReply('我有個小秘密：我鍾意聽雨聲，覺得好舒服呀。', [RAIN])).toBe(true);
  });

  it('leaves short confirmations alone — greetings stay stable', () => {
    expect(isRepeatReply('好呀。', ['好呀。'])).toBe(false);
    expect(isRepeatReply('嗯。', ['嗯。'])).toBe(false);
    expect(normalizeReply('好呀。').length).toBeLessThan(MIN_REPEAT_CHARS);
  });

  it('does not treat a different topic as a repeat', () => {
    expect(isRepeatReply(PLANT, [RAIN])).toBe(false);
    expect(isRepeatReply('今日天氣幾好，想唔想出街行下？', [RAIN])).toBe(false);
  });
});

describe('isAdditiveRepeat — the 「另外」 + re-tell shape', () => {
  it('flags previous answer + 另外 + new tail', () => {
    expect(isAdditiveRepeat(`${RAIN}另外，${SUNSET}`, [RAIN])).toBe(true);
  });

  it('flags the owner’s line-broken paste', () => {
    const paste = '我有個小秘密\n我鍾意聽雨聲\n覺得好舒服\n另外\n我仲鍾意看日落\n覺得好美麗';
    expect(isAdditiveRepeat(paste, [RAIN])).toBe(true);
  });

  it('does not flag a reply that only shares one noun', () => {
    expect(isAdditiveRepeat('我鍾意聽雨聲，但今日想聽你講嘢。', [RAIN])).toBe(false);
  });
});

describe('stripRepeatedFromReply — keep only the new content', () => {
  it('drops the re-told secret and the 另外 glue', () => {
    const out = stripRepeatedFromReply(`${RAIN}另外，${SUNSET}`, [RAIN]);
    expect(out).not.toBeNull();
    expect(out!).toContain('日落');
    expect(out!).not.toContain('雨聲');
    expect(out!.startsWith('另外')).toBe(false);
  });

  it('handles the owner’s line-broken paste', () => {
    const paste = '我有個小秘密\n我鍾意聽雨聲\n覺得好舒服\n另外\n我仲鍾意看日落\n覺得好美麗';
    const out = stripRepeatedFromReply(paste, [RAIN]);
    expect(out).not.toBeNull();
    expect(out!).toContain('日落');
    expect(out!).not.toContain('雨聲');
    expect(out!).not.toContain('另外');
  });

  it('returns null when nothing but the old answer is left', () => {
    expect(stripRepeatedFromReply(RAIN, [RAIN])).toBeNull();
    expect(stripRepeatedFromReply('另外，我有個小秘密：我鍾意聽雨聲，覺得好舒服。', [RAIN])).toBeNull();
  });

  it('never returns a blank string and survives odd input', () => {
    expect(stripRepeatedFromReply('', [RAIN])).toBeNull();
    expect(stripRepeatedFromReply('   ', [RAIN])).toBeNull();
    expect(stripRepeatedFromReply(RAIN, [])).toBe(RAIN);
    expect(() => stripRepeatedFromReply('x'.repeat(50_000), [RAIN])).not.toThrow();
  });
});

describe('ask detection', () => {
  it('recognises "another" in the owner’s languages and English', () => {
    for (const ask of [
      '講多個小秘密畀我聽',
      '再講一個',
      '另一個秘密',
      '仲有冇呀',
      'tell me another one',
      'one more secret',
      'something else?',
    ]) {
      expect(asksForAnother(ask), ask).toBe(true);
    }
  });

  it('does not fire on an ordinary sentence', () => {
    for (const ask of ['同我講個小秘密', '你好嗎', '我今日好攰', 'good morning']) {
      expect(asksForAnother(ask), ask).toBe(false);
    }
  });

  it('detects the same question asked again, with the answer between', () => {
    const messages = [
      { role: 'user', content: '同我講個小秘密' },
      { role: 'assistant', content: RAIN },
      { role: 'user', content: '同我講個小秘密' },
    ];
    expect(asksSameQuestionAgain(messages, '同我講個小秘密')).toBe(true);
    expect(asksSameQuestionAgain(messages, '講多個小秘密畀我聽')).toBe(false);
  });
});

describe('priorAssistantReplies — the conversation is the memory', () => {
  it('reads recent replies newest-last and skips the wait placeholder', () => {
    const messages = [
      { role: 'user', content: 'a' },
      { role: 'assistant', content: RAIN },
      { role: 'user', content: 'b' },
      { role: 'assistant', content: '…' },
      { role: 'user', content: 'c' },
      { role: 'assistant', content: PLANT },
    ];
    expect(priorAssistantReplies(messages)).toEqual([RAIN, PLANT]);
  });

  it('survives malformed rows instead of throwing', () => {
    const bad = [
      null,
      { role: 'assistant', content: 42 },
      { role: 'assistant', content: '' },
      { role: 'user', content: 'x' },
      { role: 'assistant', content: RAIN },
    ] as unknown as Array<{ role?: string; content?: unknown }>;
    expect(priorAssistantReplies(bad)).toEqual([RAIN]);
    expect(priorAssistantReplies([])).toEqual([]);
  });
});

describe('prompt addendum and the last-resort line', () => {
  it('quotes what she already said and names the "another" contract', () => {
    const block = variationSystemBlock('yue', [RAIN], { another: true, repeatedAsk: true });
    expect(block).toContain(RAIN);
    expect(block).toContain('ANOTHER');
    expect(block).toContain('另外');
    expect(block).toContain('do not repeat yourself');
  });

  it('marks a corrective retry and stays short', () => {
    const block = variationSystemBlock('yue', [RAIN, SUNSET], { force: true });
    expect(block).toContain('RETRY');
    expect(block.length).toBeLessThan(1_200);
  });

  it('has a non-empty honest line in every language, not a comfort line', () => {
    for (const lang of ['yue', 'zh', 'ja', 'en'] as const) {
      const line = repeatRefusalLine(lang);
      expect(line.trim().length).toBeGreaterThan(4);
      expect(line).not.toMatch(/我喺度㗎|慢慢嚟|唔使急/);
    }
  });
});

describe('pickFreshReply — a deck-style alternative', () => {
  it('skips the identical and the additive candidate', () => {
    expect(pickFreshReply([RAIN, `${RAIN}另外，${SUNSET}`, PLANT], [RAIN])).toBe(PLANT);
  });

  it('returns null (never an empty string) when every candidate repeats', () => {
    expect(pickFreshReply([RAIN, RAIN], [RAIN])).toBeNull();
    expect(pickFreshReply([], [RAIN])).toBeNull();
  });
});
