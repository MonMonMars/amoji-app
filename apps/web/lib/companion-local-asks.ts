/**
 * Local companion answers that must not stall on the LLM or the web (J-189).
 *
 * Eye colour, a simple favourite, and a named commercial song request are
 * answered from the look card / library policy in the selected language.
 */

import { characterLookFor } from './character-look';
import {
  commercialSongRefusalLine,
  isCommercialSongAsk as isCommercialSongAskPolicy,
} from './music-copyright';
import { answerTimeAsk } from './world-clock';

type Lang = 'en' | 'yue' | 'zh' | 'ja';

export type CompanionLocalTurn = {
  line: string;
  hints: Record<string, number>;
  kind: 'eyes' | 'favorite' | 'commercial-song' | 'time';
};

const EYE_ASK =
  /eye\s*colou?r|what colou?r (?:are|is) your eyes|(?:你|妳)?(?:的|嘅|既|ge)?(?:隻眼|對眼|隻眼珠|双眼|雙眼|眼睛|眼珠|眼)(?:係|是|有)?(?:咩|什麼|什么|甚麼|甚麽|乜)(?:顏色|颜色|色)|瞳の色|目の色|何色.*目|目.*何色/i;

const FAVORITE_ASK =
  /favou?rite (?:star|singer|artist|celebrity|idol)|which (?:star|singer|artist)|who(?:'s| is) your favou?rite (?:star|singer|artist)|(?:你|妳)(?:有冇|有沒有|有没有|有無|有无)?(?:喜歡|喜欢|鍾意|中意)(?:哪個|哪个|邊個|边个)?(?:明星|歌手|藝人|艺人|偶像)|(?:喜歡|喜欢|鍾意|中意)(?:哪個|哪个|邊個|边个)(?:明星|歌手)|好きな(?:芸能人|歌手|スター)|どの(?:芸能人|歌手)/i;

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
  // J-198: one copyright policy owner in lib/music-copyright.ts (artists, song
  // titles, play/sing/offer shapes). J-191's dropped-verb case still holds:
  // a named commercial artist's song with no play verb is refused locally;
  // an ordinary non-music mention of that artist still goes to the model.
  return isCommercialSongAskPolicy(text);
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
  return commercialSongRefusalLine(characterId, lang);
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
  // J-207: local / named-city time is deterministic (Intl only) — no web
  // fetch, no LLM, and never the web-summary failure line.
  const timeLine = answerTimeAsk(text, lang);
  if (timeLine) {
    return { line: timeLine, hints: { contentment: 0.4 }, kind: 'time' };
  }
  return null;
}
