/**
 * Local companion answers that must not stall on the LLM or the web (J-189).
 *
 * Eye colour, a simple favourite, and a named commercial song request are
 * answered from the look card / library policy in the selected language.
 */

import { characterLookFor } from './character-look';
import { pickCharacterSong, type SongLang } from './songs';

type Lang = 'en' | 'yue' | 'zh' | 'ja';

export type CompanionLocalTurn = {
  line: string;
  hints: Record<string, number>;
  kind: 'eyes' | 'favorite' | 'commercial-song';
};

const EYE_ASK =
  /eye\s*colou?r|what colou?r are your eyes|你隻眼|你双眼|眼睛是什[么麼]顏色|眼睛是什[么麼]颜色|眼睛係咩色|眼睛係咩顏色|瞳の色|目の色|何色.*目|目.*何色/i;

const FAVORITE_ASK =
  /favou?rite (?:star|singer|artist|celebrity)|which (?:star|singer)|你有冇喜歡邊個明星|你有没有喜欢哪个明星|你喜欢哪个明星|你喜歡哪個明星|喜欢哪个明星或者歌手|喜歡哪個明星或者歌手|好きな(?:芸能人|歌手|スター)|どの(?:芸能人|歌手)/i;

const COMMERCIAL_ARTIST =
  /michael\s*jackson|mj\b|taylor\s*swift|beatles|米高積遜|米高积逊|迈克尔杰克逊|迈克尔·杰克逊|麥可傑克森|麦可杰克森|泰勒絲|泰勒丝|碧昂絲|碧昂丝|蕾哈娜|愛黛兒|爱黛儿|魔力紅|魔力红|防彈少年團|防弹少年团|周杰倫|周杰伦|陳奕迅|陈奕迅|張學友|张学友|鄧麗君|邓丽君|王菲|劉德華|刘德华|林俊傑|林俊杰|蔡依林|宇多田|米津玄師|米津玄师|yoasobi|ado\b/i;

const PLAY_SONG =
  /播|放|聽|听|play|put on|sing|唱|かけ|聴|流して/i;

const SONG_NOUN = /歌|song|track|曲|music|音樂|音乐/i;
const LATIN_NAME = /[A-Za-z]{2,}(?:\s+[A-Za-z]{2,})+/;
const LATIN_STOP = /\b(?:play|put|the|song|music|please|can|you|some|a|an|me|my|this|that|for)\b/gi;

function asLang(lang?: string): Lang {
  return lang === 'zh' || lang === 'ja' || lang === 'en' ? lang : 'yue';
}

export function isEyeColorAsk(text: string): boolean {
  return EYE_ASK.test(text.trim());
}

export function isFavoriteStarAsk(text: string): boolean {
  return FAVORITE_ASK.test(text.trim());
}

export function isCommercialSongAsk(text: string): boolean {
  const t = text.trim();
  if (!PLAY_SONG.test(t)) return false;
  if (COMMERCIAL_ARTIST.test(t)) return true;
  if (!SONG_NOUN.test(t)) return false;
  return Boolean(t.replace(LATIN_STOP, ' ').match(LATIN_NAME));
}

function eyeLine(color: Record<Lang, string>, lang: Lang): string {
  if (lang === 'yue') return `我對眼係${color.yue}。`;
  if (lang === 'zh') return `我的眼睛是${color.zh}。`;
  if (lang === 'ja') return `わたしの目は${color.ja}です。`;
  return `My eyes are ${color.en}.`;
}

function favoriteLine(characterId: string | null | undefined, lang: Lang): string {
  const look = characterLookFor(characterId);
  return look?.favorite[lang] ?? characterLookFor(MAYU_FALLBACK)!.favorite[lang];
}

const MAYU_FALLBACK = 'a274-maidswimsuitcosplay';

function commercialLine(characterId: string | null | undefined, lang: Lang): string {
  const ditty = pickCharacterSong(characterId ?? 'a01-shino', lang as SongLang, 0).join(' ');
  if (lang === 'yue') {
    return `嗰首商業歌我播唔到。我可以播資料庫入面嘅原創歌，例如：${ditty}`;
  }
  if (lang === 'zh') {
    return `那首商業歌曲我不能播。我可以播資料庫裡的原創歌，例如：${ditty}`;
  }
  if (lang === 'ja') {
    return `その商業曲は再生できません。アプリにあるオリジナル曲なら流せます。たとえば：${ditty}`;
  }
  return `I cannot play that commercial song. I can play an original song already in the app, for example: ${ditty}`;
}

export function serveCompanionLocalTurn(opts: {
  text: string;
  lang?: string;
  characterId?: string | null;
}): CompanionLocalTurn | null {
  const text = opts.text.trim();
  if (!text) return null;
  const lang = asLang(opts.lang);
  if (isCommercialSongAsk(text)) {
    return { line: commercialLine(opts.characterId, lang), hints: { contentment: 0.45 }, kind: 'commercial-song' };
  }
  if (isEyeColorAsk(text)) {
    const look = characterLookFor(opts.characterId);
    if (!look?.eyes) return null;
    return { line: eyeLine(look.eyes, lang), hints: { joy: 0.4 }, kind: 'eyes' };
  }
  if (isFavoriteStarAsk(text)) {
    return { line: favoriteLine(opts.characterId, lang), hints: { joy: 0.42 }, kind: 'favorite' };
  }
  return null;
}
