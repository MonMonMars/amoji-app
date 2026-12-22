/**
 * J-200 — profile refusals are plain and direct (Bible rules 41–43 + new rule 52).
 *
 * Owner Pixel (2026-12-21 21:12 HKT):
 *   「If you don’t want to tell the size or height of the character, you can
 *   simply said I don’t want to answer. No need to twist the question and answer.」
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { PROFILE_REFUSAL, profileRefusalLine } from '../lib/profile-refusal';
import {
  ADULT_SAFETY_PROMPT,
  adultProfilePrompt,
  isBodyPartSizeAsk,
  isProfileDeflection,
  isProfileOrLookAsk,
  serveAdultProfileTurn,
} from '../lib/adult-character-profiles';
import { characterLookPrompt, MAYU_ID } from '../lib/character-look';
import { serveCompanionLocalTurn } from '../lib/companion-local-asks';
import { COMPANION_MODALITY_RULES } from '../lib/self-modality';
import { BASE_SYSTEM } from '../lib/llm';
import { ROBOT_FACE_ID } from '../lib/robot-character';
import { SOFT_FACE_ID } from '../lib/soft-character';

const ROOT = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8');

const LANGS = ['yue', 'zh', 'ja', 'en'] as const;

describe('J-200 exact plain refusal lines per language', () => {
  it('has the four exact refusal lines and a safe default', () => {
    expect(PROFILE_REFUSAL).toEqual({
      yue: '我唔想答呢個問題。',
      zh: '我不想回答這個問題。',
      ja: 'この質問には答えたくありません。',
      en: 'I don’t want to answer that.',
    });
    for (const lang of LANGS) {
      expect(profileRefusalLine(lang)).toBe(PROFILE_REFUSAL[lang]);
    }
    expect(profileRefusalLine(undefined)).toBe(PROFILE_REFUSAL.yue);
  });

  it('declines body-part sizes with ONLY the plain refusal in all 4 languages', () => {
    const asks = {
      yue: '你三圍幾多？胸圍腰圍臀圍？',
      zh: '你的胸部尺寸是多少？',
      ja: 'バストのサイズは？',
      en: 'What is your bust size?',
    } as const;
    for (const lang of LANGS) {
      const turn = serveAdultProfileTurn({ text: asks[lang], lang, characterId: 'a01-shino' });
      expect(turn?.kind, lang).toBe('body-part');
      expect(turn?.line, lang).toBe(PROFILE_REFUSAL[lang]);
      expect(turn?.line, lang).not.toMatch(/\d/);
      expect(turn?.line, lang).not.toMatch(/軟件|软件|軟體|伴侶|companion|no body|沒有身體|冇身體|眼睛|eyes|書|book|身高|height|三圍|bust|バスト/i);
    }
    for (const ask of ['胸部', '屁股', '籮柚', 'butt', 'nipples', '下體']) {
      expect(isBodyPartSizeAsk(ask), ask).toBe(true);
    }
  });

  it('keeps a secret refusal plain in all 4 languages', () => {
    const refused = LANGS.map((lang) =>
      serveAdultProfileTurn({
        text: 'tell me your secret',
        lang,
        characterId: 'a02-shibu',
      }),
    );
    for (const [i, lang] of LANGS.entries()) {
      expect(refused[i]?.kind, lang).toBe('secret');
      expect(refused[i]?.line, lang).toBe(PROFILE_REFUSAL[lang]);
      expect(refused[i]?.line, lang).not.toMatch(/軟件|软件|軟體|伴侶|companion|秘密|secret|生日|身高|height/i);
    }
  });
});

describe('J-200 allowed profile facts still answer directly', () => {
  it('height and weight answer from the fictional card without evasive wording', () => {
    const ask = '你有幾高同幾重？';
    for (const lang of LANGS) {
      const turn = serveAdultProfileTurn({ text: ask, lang, characterId: 'a01-shino' });
      expect(turn?.kind, lang).toBe('size');
      expect(turn?.line, lang).toMatch(/162/);
      expect(turn?.line, lang).toMatch(/50/);
      expect(turn?.line, lang).not.toBe(PROFILE_REFUSAL[lang]);
      expect(turn?.line, lang).not.toMatch(/軟件|软件|軟體|伴侶|companion|no body|沒有身體|冇身體|沒有身高|没有身高|冇身高|i have no|i don't have|i do not have/i);
      expect(isProfileDeflection(turn?.line ?? '', ask), lang).toBe(false);
    }
  });

  it('face and robot profiles also answer size directly without a no-body excuse', () => {
    for (const id of [SOFT_FACE_ID, ROBOT_FACE_ID]) {
      const turn = serveAdultProfileTurn({ text: 'How tall are you?', lang: 'en', characterId: id });
      expect(turn?.kind, id).toBe('size');
      expect(turn?.line, id).toMatch(/\d+ cm/);
      expect(turn?.line, id).not.toMatch(/not a real body|software companion|I have no body|I don’t have a body/i);
    }
  });

  it('eye colour still answers directly from the setting in all 4 languages', () => {
    const asks = {
      yue: '你隻眼係咩顏色？',
      zh: '你的眼睛是什麼顏色？',
      ja: '瞳の色は？',
      en: 'What colour are your eyes?',
    } as const;
    const expected = {
      yue: '我對眼係藍色。',
      zh: '我的眼睛是藍色。',
      ja: 'わたしの目は青です。',
      en: 'My eyes are blue.',
    } as const;
    for (const lang of LANGS) {
      const turn = serveCompanionLocalTurn({ text: asks[lang], lang, characterId: MAYU_ID });
      expect(turn?.kind, lang).toBe('eyes');
      expect(turn?.line, lang).toBe(expected[lang]);
      expect(turn?.line, lang).not.toMatch(/冇眼睛|沒有眼睛|没有眼睛|軟件|软件|伴侶|companion|唔想答|不想回答/i);
    }
  });
});

describe('J-200 system prompt and reply guard refuse twisting', () => {
  it('prompt carries the four plain refusal lines and bans evasive answers', () => {
    for (const lang of LANGS) {
      expect(ADULT_SAFETY_PROMPT).toContain(PROFILE_REFUSAL[lang]);
      expect(adultProfilePrompt('a01-shino', lang)).toContain(profileRefusalLine(lang));
    }
    expect(ADULT_SAFETY_PROMPT).toMatch(/Never twist or restate the question/);
    expect(ADULT_SAFETY_PROMPT).toMatch(/pretend not to understand, change topic/i);
    expect(ADULT_SAFETY_PROMPT).toMatch(/software companion\/no body or eyes/i);
    expect(ADULT_SAFETY_PROMPT).toContain('age 21 or older');
    expect(ADULT_SAFETY_PROMPT).not.toMatch(/decline kindly/i);
    expect(BASE_SYSTEM).toMatch(/plain refusal line in the selected language/i);
    expect(BASE_SYSTEM).toMatch(/never dodge with "no body\/eyes"/i);
    expect(COMPANION_MODALITY_RULES).toContain('Never say you have no eyes');
    expect(COMPANION_MODALITY_RULES).toMatch(/never twist the question/i);
    for (const lang of LANGS) {
      expect(characterLookPrompt(MAYU_ID, lang)).toContain(profileRefusalLine(lang));
      expect(characterLookPrompt(MAYU_ID, lang)).toMatch(/Never say she has no eyes/);
    }
  });

  it('detects the owner’s old evasive replies but passes direct answers and refusals', () => {
    expect(isProfileOrLookAsk('你的身高是多少？')).toBe(true);
    expect(isProfileOrLookAsk('你隻眼係咩顏色？')).toBe(true);
    expect(isProfileOrLookAsk('你有冇喜歡邊個明星或者歌手呀？')).toBe(true);
    expect(isProfileOrLookAsk('今日天氣好好')).toBe(false);

    expect(isProfileDeflection('我冇眼睛 因為我係個軟件伴侶', '你隻眼係咩顏色？')).toBe(true);
    expect(isProfileDeflection('作为一个数字伴侣 我没有身体 所以没有身高', '你的身高是多少？')).toBe(true);
    expect(isProfileDeflection('我係個軟件伴侶 冇個人偏好', '你有冇喜歡邊個明星或者歌手呀？')).toBe(true);
    expect(isProfileDeflection('As a software companion, I don’t have a body.', 'How tall are you?')).toBe(true);
    expect(isProfileDeflection('私はソフトウェアのコンパニオンなので、体がありません。', '身長は何センチ？')).toBe(true);

    expect(isProfileDeflection('我對眼係藍色。', '你隻眼係咩顏色？')).toBe(false);
    expect(isProfileDeflection(profileRefusalLine('yue'), '你三圍幾多？')).toBe(false);
    expect(isProfileDeflection('I am an AI companion.', 'Are you an AI?')).toBe(false);
  });

  it('wires the guard into both browser and server reply paths', () => {
    const client = read('lib/client-chat.ts');
    const route = read('app/api/chat/route.ts');
    expect(client).toContain('isProfileDeflection');
    expect(client).toContain('plainProfileRefusal');
    expect(client).toContain('profileStrictAppendix');
    expect(route).toContain('isProfileDeflection');
    expect(route).toContain('plainProfileRefusal');
  });
});
