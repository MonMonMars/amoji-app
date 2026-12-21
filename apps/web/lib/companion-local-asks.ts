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
  /eye\s*colou?r|what colou?r (?:are|is) your eyes|(?:你|妳)?(?:的|嘅|既|ge)?(?:隻眼|對眼|隻眼珠|双眼|雙眼|眼睛|眼珠|眼)(?:係|是|有)?(?:咩|什麼|什么|甚麼|甚麽|乜)(?:顏色|颜色|色)|瞳の色|目の色|何色.*目|目.*何色/i;

const FAVORITE_ASK =
  /favou?rite (?:star|singer|artist|celebrity|idol)|which (?:star|singer|artist)|who(?:'s| is) your favou?rite (?:star|singer|artist)|(?:你|妳)(?:有冇|有沒有|有没有|有無|有无)?(?:喜歡|喜欢|鍾意|中意)(?:哪個|哪个|邊個|边个)?(?:明星|歌手|藝人|艺人|偶像)|(?:喜歡|喜欢|鍾意|中意)(?:哪個|哪个|邊個|边个)(?:明星|歌手)|好きな(?:芸能人|歌手|スター)|どの(?:芸能人|歌手)/i;

const COMMERCIAL_ARTIST =
  /michael\s*jackson|mj\b|taylor\s*swift|beatles|adele|beyonc[eé]|rihanna|lady\s*gaga|ed\s*sheeran|bruno\s*mars|justin\s*bieber|ariana\s*grande|billie\s*eilish|coldplay|mariah\s*carey|whitney\s*houston|celine\s*dion|blackpink|bts\b|jay\s*chou|eason\s*chan|jacky\s*cheung|teresa\s*teng|jolin\s*tsai|jj\s*lin|hikaru\s*utada|kenshi\s*yonezu|yoasobi|ado\b|米高積遜|米高积逊|米高積臣|米高积臣|迈克尔杰克逊|迈克尔·杰克逊|邁克爾傑克遜|麥可傑克森|麦可杰克森|傑克森|杰克森|杰克逊|傑克遜|積遜|积逊|泰勒絲|泰勒丝|碧昂絲|碧昂丝|蕾哈娜|愛黛兒|爱黛儿|魔力紅|魔力红|防彈少年團|防弹少年团|周杰倫|周杰伦|周董|陳奕迅|陈奕迅|Eason|張學友|张学友|鄧麗君|邓丽君|王菲|劉德華|刘德华|林俊傑|林俊杰|蔡依林|宇多田|米津玄師|米津玄师/i;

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
  // J-191: a named commercial artist is answered locally as soon as the ask
  // is about a song / playing one, even when the spoken play verb was dropped
  // by the transcript ("Michael Jackson 的歌"). "Do you like Michael Jackson?"
  // has neither a play request nor a song noun and still goes to the model.
  const namedArtist = COMMERCIAL_ARTIST.test(t);
  const asksSong = PLAY_SONG.test(t) || SONG_NOUN.test(t);
  if (namedArtist && asksSong) return true;
  if (!PLAY_SONG.test(t)) return false;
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
