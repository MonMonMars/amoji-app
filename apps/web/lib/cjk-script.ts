/**
 * J-164 — script + language fit for selected UI language.
 *
 * Whisper `language: "zh"` (and Cantonese asked as `zh`) returns Simplified
 * Mandarin by default, and short/quiet clips often hallucinate English. The
 * owner selected Traditional Chinese / 廣東話 and expects the transcript and
 * the reply to match that choice — not English, not 简体.
 */
import { hasJapaneseKana } from './reply-speech-lang';
import { S2T_CHARS } from './s2t-chars.generated';

const CJK_RE = /[\u3400-\u9fff]/;
const LATIN_RE = /[A-Za-z]/;

/** Languages whose spoken/written form for this product is Traditional. */
export function wantsTraditionalScript(lang: string | undefined): boolean {
  return lang === 'yue' || lang === 'zh';
}

/** Convert Simplified → Traditional character-by-character (OpenCC ST map). */
export function toTraditional(text: string): string {
  if (!text) return text;
  return Array.from(text, (ch) => S2T_CHARS[ch] ?? ch).join('');
}

/** OpenCC maps several HK words onto rare Traditional forms. Restore the
 *  product wording after conversion: 吃 stays 吃, 秘密 stays 秘密. */
const HK_USAGE: Array<[RegExp, string]> = [
  [/喫/g, '吃'],
  [/祕/g, '秘'],
  [/溼/g, '濕'],
  [/這裏/g, '這裡'],
  [/那裏/g, '那裡'],
  [/哪裏/g, '哪裡'],
  [/心裏/g, '心裡'],
  [/放松/g, '放鬆'],
  [/加載/g, '載入'],
  [/跟着/g, '跟著'],
  [/有条新闻/g, '有條新聞'],
  [/裏/g, '裡'],
  // Character-level OpenCC picks one reading for these; restore common phrases
  // so standard HK/Taiwan Traditional wording stays natural.
  [/幹預/g, '干預'],
  [/幹涉/g, '干涉'],
  [/幹擾/g, '干擾'],
  [/幹淨/g, '乾淨'],
  [/餅幹/g, '餅乾'],
  [/若幹/g, '若干'],
  [/幹脆/g, '乾脆'],
  [/幹燥/g, '乾燥'],
  [/葡萄幹/g, '葡萄乾'],
  [/豆腐幹/g, '豆腐乾'],
  [/公裡/g, '公里'],
  [/裡程/g, '里程'],
  [/鄰裡/g, '鄰里'],
  [/鄉裡/g, '鄉里'],
  [/故裡/g, '故里'],
  [/萬裡/g, '萬里'],
  [/千裡/g, '千里'],
  [/百裡/g, '百里'],
  [/復雜/g, '複雜'],
  [/復制/g, '複製'],
  [/復習/g, '複習'],
  [/復印/g, '複印'],
  [/重復/g, '重複'],
  [/繁復/g, '繁複'],
  [/復數/g, '複數'],
  [/復合/g, '複合'],
  [/反復/g, '反覆'],
  [/頭發/g, '頭髮'],
  [/理發/g, '理髮'],
  [/發型/g, '髮型'],
  [/發夾/g, '髮夾'],
  [/發廊/g, '髮廊'],
  [/白發/g, '白髮'],
  [/黑發/g, '黑髮'],
  [/長發/g, '長髮'],
  [/短發/g, '短髮'],
  [/金發/g, '金髮'],
  [/銀發/g, '銀髮'],
  [/秀發/g, '秀髮'],
  [/假發/g, '假髮'],
  [/脫發/g, '脫髮'],
  [/染發/g, '染髮'],
  [/燙發/g, '燙髮'],
  [/剪發/g, '剪髮'],
  [/洗發/g, '洗髮'],
  [/護發/g, '護髮'],
  [/發絲/g, '髮絲'],
  [/發際/g, '髮際'],
  [/毛發/g, '毛髮'],
  [/鐘意/g, '鍾意'],
  [/鐘情/g, '鍾情'],
  [/鐘愛/g, '鍾愛'],
  [/皇後/g, '皇后'],
  [/太後/g, '太后'],
  [/王後/g, '王后'],
  [/後妃/g, '后妃'],
  [/山穀/g, '山谷'],
  [/峽穀/g, '峽谷'],
  [/河穀/g, '河谷'],
  [/穀歌/g, '谷歌'],
  [/批準/g, '批准'],
  [/準予/g, '准予'],
  [/面條/g, '麵條'],
  [/拉面/g, '拉麵'],
  [/炒面/g, '炒麵'],
  [/泡面/g, '泡麵'],
  [/方便面/g, '方便麵'],
  [/面包/g, '麵包'],
  [/面粉/g, '麵粉'],
  [/牛肉面/g, '牛肉麵'],
  [/湯面/g, '湯麵'],
  // Measure-word 只 (a duck / an animal) is 隻 in Traditional; 只有/只是 stay.
  [/([有這那每哪兩一二三四五六七八九十幾])只/g, '$1隻'],
];

export function restoreHkUsage(text: string): string {
  let out = text;
  for (const [re, repl] of HK_USAGE) out = out.replace(re, repl);
  return out;
}

/** Traditional script with product HK usage (吃 / 秘密 / 這裡). */
export function toHant(text: string): string {
  return restoreHkUsage(toTraditional(text));
}

/** Product UI/localized copy in the selected script.
 *  `zh` (繁體中文) strings were authored in Simplified and must render in
 *  Traditional. `yue` copy is already authored in Traditional Cantonese
 *  (吓 / 小伙伴 / 咪高峰); running OpenCC over it would rewrite valid HK forms
 *  to rare variants (嚇 / 夥伴 / 咪高峯), so it is left as written. */
export function fitUiScript(text: string, lang: string | undefined): string {
  if (!text || lang !== 'zh') return text;
  return toHant(text);
}

/**
 * After Whisper: lock the transcript script to the selected language.
 * Non-CJK languages are returned unchanged.
 */
export function preferSelectedScript(text: string, lang: string | undefined): string {
  if (!wantsTraditionalScript(lang)) return text;
  // J-226: kana-bearing Japanese text keeps its own script — never pass it
  // through the Simplified→Traditional table (it rewrites Japanese kanji).
  if (hasJapaneseKana(text)) return text;
  return toHant(text);
}

/**
 * True when a yue/zh turn came back as mostly Latin letters — classic Whisper
 * short-clip English hallucination. Pure; no device.
 */
export function isWrongLanguageForSelection(
  text: string,
  lang: string | undefined,
): boolean {
  if (!wantsTraditionalScript(lang)) return false;
  const chars = Array.from((text ?? '').normalize('NFKC').replace(/\s+/g, ''));
  if (chars.length < 4) return false;
  let cjk = 0;
  let latin = 0;
  for (const ch of chars) {
    if (CJK_RE.test(ch)) cjk += 1;
    else if (LATIN_RE.test(ch)) latin += 1;
  }
  // Mostly English while Chinese was selected.
  return latin >= 4 && latin > cjk * 2;
}
