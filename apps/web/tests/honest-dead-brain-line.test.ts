// J-089 (2026-12-10) — the dead-lane line must be honest.
//
// Owner's standing complaint: when every model lane died, the instant local
// lane still spoke a canned comfort line — 「我喺度㗎，慢慢嚟——唔使急。」 — as
// if it were her opinion. He called that exact line out. This test pins that
// the old deflection is unreachable, and that the replacements are short,
// spoken, distinct, blame-free, and still carry the `failed` metadata the
// news path and the UI read.
import { describe, expect, it } from 'vitest';
import { FALLBACK_BANKS, localFallbackReply } from '../lib/client-chat';
import { brainFailureLine } from '../lib/reply-failure';

const LANGS = ['yue', 'zh', 'ja', 'en'] as const;

/** Every line the old comfort bank could speak, verbatim. */
const OLD_DEFLECTIONS = [
  '我喺度㗎，慢慢嚟——唔使急。',
  '聽到喇，我陪住你。',
  '唔使急，我有的是時間陪你。',
  '我在呀，慢慢来——不着急。',
  '听到了，我陪着你。',
  '不着急，我有的是时间陪你。',
  'ここにいるよ、ゆっくりでいい。',
  '聞こえてる、付き合うよ。',
  '急がなくていいから、そばにいるね。',
  "I'm right here — take your time.",
  "I hear you, and I'm with you.",
  "No rush at all; I'm staying with you.",
];

/** Source fragments of the old bank — none may survive in any locale. */
const OLD_FRAGMENTS = [
  '我喺度㗎', '慢慢嚟', '唔使急', '我陪住你', '有的是時間',
  '我在呀', '不着急', '我陪着你', '听到了',
  'ここにいる', 'ゆっくりでいい', '聞こえてる', '付き合う', 'そばにいる',
  'right here', 'take your time', 'I hear you', "I'm with you",
  'No rush', 'staying with you',
];

/** A line may not pretend she is merely being patient or waiting. */
const PATIENCE_CLAIM = /慢慢|唔使急|不着急|別急|别急|ゆっくり|急がな|patient|take your time|no rush|waiting for you|等緊你|等住你/i;

/** Repeated apology is what the owner called canned; zero is allowed. */
const APOLOGY = /對唔住|唔好意思|对不起|對不起|不好意思|ごめん|すみません|sorry|apolog/i;

describe('J-089 — the dead-brain bank is honest', () => {
  it('no locale contains the old deflection strings or fragments', () => {
    for (const lang of LANGS) {
      const bank = FALLBACK_BANKS[lang];
      expect(bank.length, lang).toBeGreaterThan(0);
      for (const line of bank) {
        for (const old of OLD_DEFLECTIONS) {
          expect(line, `${lang} still contains an old deflection`).not.toContain(old);
        }
        for (const fragment of OLD_FRAGMENTS) {
          expect(line.toLowerCase(), `${lang} still contains "${fragment}"`).not.toContain(fragment.toLowerCase());
        }
      }
    }
  });

  it('every locale has a short spoken line that names the failure, not patience', () => {
    for (const lang of LANGS) {
      for (const line of FALLBACK_BANKS[lang]) {
        expect(line.trim().length, lang).toBeGreaterThan(6);
        expect(line.length, `${lang} line is not short: ${line}`).toBeLessThanOrEqual(48);
        expect(line, `${lang} claims patience/waiting`).not.toMatch(PATIENCE_CLAIM);
        expect(line, `${lang} apologises`).not.toMatch(APOLOGY);
        // statement, not an interview; and no markdown/ASCII chrome
        expect(line.trim().endsWith('？') || line.trim().endsWith('?'), lang).toBe(false);
        expect(line, lang).not.toMatch(/[*_`#>\[\]{}]/);
        if (lang === 'yue' || lang === 'zh' || lang === 'ja') {
          expect(line, `${lang} must be written in its own language`).toMatch(/[\u3040-\u30ff\u3400-\u9fff]/);
        } else {
          expect(line, 'en must not smuggle in CJK').not.toMatch(/[\u3040-\u30ff\u3400-\u9fff]/);
        }
      }
    }
  });

  it('the four locales are distinct from each other and from the model-failure line', () => {
    const all = LANGS.flatMap((lang) => FALLBACK_BANKS[lang]);
    expect(new Set(all).size, 'duplicate lines across locales').toBe(all.length);
    for (const lang of LANGS) {
      for (const line of FALLBACK_BANKS[lang]) {
        expect(line, `${lang} reuses the generic failure line`).not.toBe(brainFailureLine(lang));
      }
    }
  });

  it('a dead-lane greeting or feeling speaks the honest bank line with failed metadata', () => {
    for (const lang of LANGS) {
      for (const text of ['hello', '我好唔開心', '今日好開心呀', '']) {
        const r = localFallbackReply(text, lang, 'timeout');
        expect(FALLBACK_BANKS[lang], `${lang} / "${text}"`).toContain(r.reply);
        expect(r.failed, `${lang} / "${text}"`).toBe('timeout');
        for (const old of OLD_DEFLECTIONS) expect(r.reply).not.toBe(old);
      }
    }
  });

  it('the old deflection is unreachable for every locale and every intent', () => {
    const asks = ['hello', '我好唔開心', '講個笑話嚟聽下', '而家幾點？', '講你叫咩名呀'];
    for (const lang of LANGS) {
      for (const ask of asks) {
        const r = localFallbackReply(ask, lang, 'unreachable');
        expect(OLD_DEFLECTIONS, `${lang} / "${ask}" -> ${r.reply}`).not.toContain(r.reply);
        expect(OLD_FRAGMENTS.some((f) => r.reply.toLowerCase().includes(f.toLowerCase())), `${lang} / "${ask}"`).toBe(false);
      }
    }
  });

  it('the question path still uses the generic honest failure line, unchanged', () => {
    for (const lang of LANGS) {
      const r = localFallbackReply('講你叫咩名呀', lang, 'unreachable');
      expect(r.reply).toBe(brainFailureLine(lang));
      expect(r.failed).toBe('unreachable');
    }
  });
});
