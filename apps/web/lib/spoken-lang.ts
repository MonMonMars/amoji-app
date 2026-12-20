// Assistant replies must match the selected UI language.
// Captions of HIS words stay raw (Bible 39). This file only fits HER spoken
// and history lines: Traditional script for 繁體中文 / 廣東話, and a light
// spoken-Cantonese polish when 廣東話 is selected.

import { toTraditional, wantsTraditionalScript } from './cjk-script';

const YUE_PHRASES: Array<[RegExp, string]> = [
  [/今天/g, '今日'],
  [/现在/g, '而家'],
  [/現在/g, '而家'],
  [/没有/g, '冇'],
  [/沒有/g, '冇'],
  [/什么/g, '咩'],
  [/什麼/g, '咩'],
  [/我们/g, '我哋'],
  [/我們/g, '我哋'],
  [/他们/g, '佢哋'],
  [/他們/g, '佢哋'],
  [/这里/g, '呢度'],
  [/這裡/g, '呢度'],
  [/那里/g, '嗰度'],
  [/那裡/g, '嗰度'],
  [/这个/g, '呢個'],
  [/這個/g, '呢個'],
  [/那个/g, '嗰個'],
  [/那個/g, '嗰個'],
  [/怎么样/g, '點樣'],
  [/怎麼樣/g, '點樣'],
  [/怎么/g, '點樣'],
  [/怎麼/g, '點樣'],
  [/不是/g, '唔係'],
  [/不要/g, '唔好'],
  [/可以吗/g, '得唔得'],
  [/可以嗎/g, '得唔得'],
];

/** Light written-Chinese → spoken Cantonese for HER news/weather replies. */
export function toSpokenYue(text: string): string {
  let out = text;
  for (const [re, repl] of YUE_PHRASES) out = out.replace(re, repl);
  return out;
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
];

export function restoreHkUsage(text: string): string {
  let out = text;
  for (const [re, repl] of HK_USAGE) out = out.replace(re, repl);
  return out;
}

/** Fit an assistant reply to the selected language. Never used on his captions. */
export function fitAssistantReply(text: string, lang?: string): string {
  const raw = String(text ?? '');
  if (!raw) return raw;
  if (lang === 'zh') return restoreHkUsage(toTraditional(raw));
  if (lang === 'yue') return restoreHkUsage(toSpokenYue(toTraditional(raw)));
  if (wantsTraditionalScript(lang)) return restoreHkUsage(toTraditional(raw));
  return raw;
}
