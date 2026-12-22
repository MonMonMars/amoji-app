/**
 * Adult character look facts (J-189).
 *
 * Eye colour and similar card facts from the model/setting.
 * No sexual body-part sizes. 岡本 麻由 (`a274-maidswimsuitcosplay`) eyes are blue.
 */

import { displayNameFor } from './cast-japanese-names';
import { CHARACTERS_WANT } from './characters-want';
import { ROBOT_FACE_CHARACTER } from './robot-character';
import { SOFT_FACE_CHARACTER } from './soft-character';
import { profileRefusalLine } from './profile-refusal';

type Lang = 'en' | 'yue' | 'zh' | 'ja';

export type CharacterLook = {
  id: string;
  name: string;
  eyes?: Record<Lang, string>;
  favorite: Record<Lang, string>;
};

export const MAYU_ID = 'a274-maidswimsuitcosplay';

const EYE_BLUE: Record<Lang, string> = {
  yue: '藍色',
  zh: '藍色',
  ja: '青',
  en: 'blue',
};

/** Known look facts. Do not invent a colour the card does not set. */
const LOOK_EYES: Readonly<Record<string, Record<Lang, string>>> = {
  [MAYU_ID]: EYE_BLUE,
};

const FAVORITE_LIBRARY: Record<Lang, string> = {
  yue: '我鍾意聽我哋資料庫入面可以播嘅原創歌。',
  zh: '我喜歡聽資料庫裡可以播的原創歌。',
  ja: 'このアプリで流せるオリジナル曲がいちばん好き。',
  en: 'I like the original songs already in this app.',
};

function asLang(lang?: string): Lang {
  return lang === 'zh' || lang === 'ja' || lang === 'en' ? lang : 'yue';
}

function nameOf(id: string): string {
  const found = [...CHARACTERS_WANT, ROBOT_FACE_CHARACTER, SOFT_FACE_CHARACTER].find((c) => c.id === id);
  if (!found) return id;
  return displayNameFor(found) || found.name;
}

export function characterLookFor(id: string | null | undefined): CharacterLook | null {
  if (!id) return null;
  return {
    id,
    name: nameOf(id),
    eyes: LOOK_EYES[id],
    favorite: FAVORITE_LIBRARY,
  };
}

export function characterLookPrompt(id: string | null | undefined, lang?: string): string {
  const look = characterLookFor(id);
  if (!look?.eyes) return '';
  const L = asLang(lang);
  return `Look card: ${look.name} has ${look.eyes.en} eyes. If asked her eye colour, answer ${look.eyes[L]} simply. Never say she has no eyes, never claim she is a software companion, and never twist the question. If declining, say only: ${profileRefusalLine(lang)}`;
}
