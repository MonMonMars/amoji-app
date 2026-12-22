/**
 * J-189 / J-191 / J-198 — Whisper `yue` translates the owner's spoken
 * Cantonese into Mandarin / Simplified written Chinese.
 *
 * Live evidence (Workers AI whisper-large-v3-turbo, `?lang=yue`):
 *   spoken 「你隻眼係咩顏色？」 → 「你的眼睛是什么颜色?」
 *   spoken 「你有冇喜歡邊個明星或者歌手呀？」 → 「你喜欢哪个明星或者歌手?」
 *   spoken 「今日係咩天氣？」 → 「今天是什么天气?」   (owner 2026-12-21)
 *   spoken 「可唔可以解釋一下？」 → 「可不可以解释一下?」
 *
 * Bible rules 39/40: the caption is the owner's raw words, not a Mandarin
 * translation. When 廣東話 is selected this seam restores the heard caption:
 *   1. the owner-report full-sentence regressions (eye colour, favourite
 *      star, weather) return their exact spoken Cantonese;
 *   2. any other Mandarin/Simplified transcript gets the shared Cantonese
 *      word-form restoration (Traditional script + spoken-Cantonese lexicon)
 *      instead of a Mandarin rewrite.
 * Typed lines are never rewritten (commitHeardCaption does not call this),
 * and non-yue selections are untouched.
 */

import { toTraditional } from './cjk-script';
import { toSpokenYue } from './spoken-lang';

const END = '[\\s，,。.!！?？~～]*$';

const EYE_RESTORE = new RegExp(
  '^(?:你|妳)的?眼(?:睛|珠)?(?:是|係)?(?:什麼|什么|甚麼|甚麽|咩|乜)(?:顏|颜)?色'
  + '(?:的|嘅)?(?:呀|啊|呢|嗎|吗)?' + END,
);

const FAVORITE_RESTORE = new RegExp(
  '^(?:你|妳)(?:有冇|有沒有|有没有|有無|有无|有)?(?:喜歡|喜欢|鍾意|中意)'
  + '(?:哪個|哪个|邊個|边个)?(?:明星|歌手|藝人|艺人|偶像)'
  + '(?:(?:或者|或|同|和)(?:明星|歌手|藝人|艺人|偶像))?'
  + '(?:呀|啊|呢|嗎|吗)?' + END,
);

// 「今日係咩天氣？」 / 「今天是什么天气?」 — capturing the day prefix so
// 「而家」 stays 而家 while 今天/今日 both land on 今日.
const WEATHER_WHAT = new RegExp(
  '^(今天|今日|现在|現在|而家)?(?:的|嘅)?(?:天氣|天气)(?:是|係)?(?:什麼|什么|甚麼|甚麽|咩|乜)(?:的|嘅)?'
  + '(?:呀|啊|呢|嗎|吗)?' + END
  + '|^(今天|今日|现在|現在|而家)(?:是|係)?(?:什麼|什么|甚麼|甚麽|咩|乜)(?:的|嘅)?(?:天氣|天气)'
  + '(?:呀|啊|呢|嗎|吗)?' + END,
);

const WEATHER_HOW = new RegExp(
  '^(今天|今日|现在|現在|而家)?(?:的|嘅)?(?:天氣|天气)(?:是|係)?'
  + '(?:怎麼樣|怎么样|怎樣|怎样|如何|點樣|点样|咋樣|咋样)'
  + '(?:呀|啊|呢|嗎|吗)?' + END,
);

const WEATHER_GOOD = new RegExp(
  '^(今天|今日|现在|現在|而家)?(?:的|嘅)?(?:天氣|天气)(?:好唔好|好不好|好嗎|好吗|靚唔靚|靓不靓)'
  + '(?:呀|啊|呢)?' + END,
);

function weatherDay(prefix: string | undefined): string {
  return prefix === '现在' || prefix === '現在' || prefix === '而家' ? '而家' : '今日';
}

const PHRASES: ReadonlyArray<readonly [RegExp, string]> = [
  [EYE_RESTORE, '你隻眼係咩顏色？'],
  [FAVORITE_RESTORE, '你有冇喜歡邊個明星或者歌手？'],
];

// Fixed written-Chinese words containing 不 stay put when we turn the rest of
// the Mandarin transcript into spoken Cantonese (e.g. 不過, 不如, 不但).
const BU_KEEP = [
  '不過', '不如', '不妨', '不但', '不單', '不只', '不僅', '不管', '不論', '不少',
  '不久', '不幸', '不料', '不得不', '不停', '不斷', '不住', '不時', '不絕', '不計其數',
  '了不起', '受不了', '免不了', '少不了', '大不了', '忘不了', '來不了', '去不了', '吃不了',
];

// Fixed words containing 了 stay put (了解, 了結…), while spoken 了 → 咗 / 喇.
const LE_KEEP = ['了解', '了結', '了事', '了不起', '受不了', '免不了', '少不了', '大不了', '忘不了', '來不了', '去不了', '吃不了'];

function withHeld<T>(text: string, words: readonly string[], fn: (text: string) => string): string {
  const held: string[] = [];
  let out = text;
  for (const word of words) {
    if (!out.includes(word)) continue;
    const token = `\u0000${held.length}\u0000`;
    held.push(word);
    out = out.split(word).join(token);
  }
  out = fn(out);
  held.forEach((word, i) => {
    out = out.split(`\u0000${i}\u0000`).join(word);
  });
  return out;
}

/** Mandarin written form → spoken Cantonese word forms for a heard caption. */
function restoreCantoneseForms(raw: string): string {
  let out = toTraditional(raw);
  out = out
    // V-not-V questions arrive written in Mandarin.
    .replace(/可不可以/g, '可唔可以')
    .replace(/可以不可以/g, '得唔得')
    .replace(/能不能/g, '可唔可以')
    .replace(/行不行/g, '得唔得')
    .replace(/對不對/g, '啱唔啱')
    .replace(/([\u4e00-\u9fff])不\1/g, '$1唔$1')
    .replace(/為什麼/g, '點解')
    .replace(/可是/g, '但係')
    .replace(/什麼時候|甚麼時候|甚麽時候/g, '幾時')
    .replace(/這是/g, '呢個係')
    .replace(/那是/g, '嗰個係')
    .replace(/這個/g, '呢個')
    .replace(/那個/g, '嗰個')
    .replace(/哪裡/g, '邊度')
    .replace(/哪個/g, '邊個')
    .replace(/誰/g, '邊個')
    .replace(/怎麼辦/g, '點算')
    .replace(/甚麼|甚麽/g, '什麼')
    .replace(/喜歡/g, '鍾意')
    .replace(/看見/g, '睇到')
    .replace(/看/g, '睇')
    .replace(/(我|你|佢|他|她|它)地/g, '$1哋');

  out = toSpokenYue(out);

  // Remaining 不 (不可以 / 不知道 / 不記得…) → 唔, keeping fixed written words.
  out = withHeld(out, BU_KEEP, (s) => s.replace(/不/g, '唔'));

  // 了 → 咗 mid-sentence, 喇 at a clause/sentence end.
  out = withHeld(out, LE_KEEP, (s) =>
    s.replace(/了(?=[，。！？、,.!?\s]|$)/g, '喇').replace(/了/g, '咗'),
  );
  return out;
}

// Only a transcript carrying Mandarin/Simplified markers is restored; an
// already-Cantonese caption (「你好嗎？」/「我係小明。」) stays exactly as heard.
const MANDARIN_MARKER =
  /可不可以|能不能|為什麼|什麼|甚麼|怎麼|哪裡|哪個|這個|那個|這裡|那裡|我們|你們|他們|她們|它們|沒有|喜歡|覺得|時候|現在|今天|明天|昨天|天氣|誰|解釋|就是|但是|可是|總是|只是|還是|或者|如果|因為|所以|已經|正在|應該|是|的|不|說|給|讓|還|很|與/;

function hasMandarinMarker(raw: string): boolean {
  if (toTraditional(raw) !== raw) return true;
  return MANDARIN_MARKER.test(raw);
}

/** Restore a yue heard caption when Whisper returned a Mandarin twist. */
export function restoreYueHeardCaption(text: string, lang: string | undefined): string {
  const raw = (text ?? '').trim();
  if (!raw || lang !== 'yue') return raw;
  for (const [re, to] of PHRASES) {
    if (re.test(raw)) return to;
  }

  const weatherWhat = WEATHER_WHAT.exec(raw);
  if (weatherWhat) {
    return `${weatherDay(weatherWhat[1] ?? weatherWhat[2])}係咩天氣？`;
  }
  const weatherHow = WEATHER_HOW.exec(raw);
  if (weatherHow) {
    return `${weatherDay(weatherHow[1])}天氣點樣？`;
  }
  const weatherGood = WEATHER_GOOD.exec(raw);
  if (weatherGood) {
    return `${weatherDay(weatherGood[1])}天氣好唔好？`;
  }

  // J-198: general Mandarin/Simplified transcript restoration. Latin-only
  // transcripts (names, English) and already-Cantonese captions are left
  // exactly as heard.
  if (!/[\u3400-\u9fff]/.test(raw)) return raw;
  if (!hasMandarinMarker(raw)) return raw;
  const converted = restoreCantoneseForms(raw);
  if (converted === raw) return raw;
  return converted.replace(/\?/g, '？').replace(/!/g, '！');
}
