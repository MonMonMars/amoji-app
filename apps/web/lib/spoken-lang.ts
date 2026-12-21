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
  [/以及/g, '同埋'],
  [/并且/g, '同埋'],
  [/並且/g, '同埋'],
  [/但是/g, '但係'],
  [/为了/g, '為咗'],
  [/為了/g, '為咗'],
  [/已經/g, '已經'],
  [/已经/g, '已經'],
  [/他们/g, '佢哋'],
  [/她们/g, '佢哋'],
  [/她們/g, '佢哋'],
  [/的/g, '嘅'],
  [/在/g, '喺'],
  [/是/g, '係'],
  [/他/g, '佢'],
  [/她/g, '佢'],
  [/說/g, '講'],
  [/说/g, '講'],
  [/這/g, '呢'],
  [/这/g, '呢'],
  [/那/g, '嗰'],
  [/們/g, '哋'],
  [/们/g, '哋'],
  [/給/g, '俾'],
  [/给/g, '俾'],
  [/讓/g, '俾'],
  [/让/g, '俾'],
  [/還/g, '仲'],
  [/还/g, '仲'],
  [/嗎/g, '咩'],
  [/吗/g, '咩'],
  [/很/g, '好'],
  [/沒/g, '冇'],
  [/没/g, '冇'],
  [/與/g, '同'],
  [/与/g, '同'],
];

/** News bodies arrive in written Chinese. Keep the facts, speak them in Cantonese. */
export function toSpokenYueNews(text: string): string {
  return toSpokenYue(text).replace(/了(?=[。！？，、,.!?\s]|$)/g, '咗');
}

/** Words whose 的/他/在/與 must stay put when news is spoken in Cantonese. */
const YUE_KEEP = ['目的', '的確', '的确', '的士', '有的', '似的', '標的', '标的', '其他', '吉他', '正在', '存在', '參與', '参与'];

/** Light written-Chinese → spoken Cantonese for HER news/weather replies. */
export function toSpokenYue(text: string): string {
  let out = text;
  const held: string[] = [];
  for (const word of YUE_KEEP) {
    if (!out.includes(word)) continue;
    const token = `\u0000${held.length}\u0000`;
    held.push(word);
    // Keep 「有的」 as "some" (有的是時間), but a possessive like
    // 「原有的 / 所有的 / 擁有的」 must become 嘅, not hide behind the keep word.
    if (word === '有的') {
      out = out.replace(/(?<![原所擁拥現现既没沒應应该該真稀罕特獨独另固])有的/g, token);
    } else {
      out = out.split(word).join(token);
    }
  }
  for (const [re, repl] of YUE_PHRASES) out = out.replace(re, repl);
  held.forEach((word, i) => {
    out = out.split(`\u0000${i}\u0000`).join(word);
  });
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
  [/放松/g, '放鬆'],
  [/跟着/g, '跟著'],
  [/有条新闻/g, '有條新聞'],
  [/裏/g, '裡'],
  // Measure-word 只 (a duck / an animal) is 隻 in Traditional; 只有/只是 stay.
  [/([有這那每哪兩一二三四五六七八九十幾])只/g, '$1隻'],
];

export function restoreHkUsage(text: string): string {
  let out = text;
  for (const [re, repl] of HK_USAGE) out = out.replace(re, repl);
  return out;
}

const GREETING_ASK =
  /^(?:你好|妳好|哈囉|哈啰|早晨|嗨|hello|hi|hey|こんにちは|こんばんは|おはよう)[\s!?.，,～~]*$/i;

/** Typed hello must name the selected character, never a leftover default name. */
export function isTypedGreeting(text: string): boolean {
  return GREETING_ASK.test(String(text || '').trim());
}

export function typedGreetingReply(lang: string | undefined, characterName: string): string {
  const name = String(characterName || '').trim() || 'Amoji';
  if (lang === 'en') return `Hello. I'm ${name}. What would you like to talk about?`;
  if (lang === 'ja') return `こんにちは。${name}です。何を話そうか？`;
  if (lang === 'zh') return `你好。我是${name}。你想聊些什麼？`;
  return `你好。我係${name}。你想傾吓咩？`;
}

/** If she introduces herself with a leftover default name, put the selected name back. */
export function keepSelectedCharacterName(text: string, characterName: string): string {
  const name = String(characterName || '').trim();
  const raw = String(text ?? '');
  if (!raw || !name) return raw;
  const leftovers = ['Mochi', 'Jun', 'Amoji', 'Akira', 'Mayu'].filter((n) => n.toLowerCase() !== name.toLowerCase());
  let out = raw;
  for (const leftover of leftovers) {
    const escaped = leftover.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`(我係|我是|I'm|I am|です)\\s*${escaped}`, 'gi'), (m, lead) => {
      if (lead === 'です') return `${name}です`;
      if (/^I/i.test(lead)) return `${lead} ${name}`;
      return `${lead}${name}`;
    });
    out = out.replace(new RegExp(`${escaped}です`, 'g'), `${name}です`);
  }
  return out;
}

/** Fit an assistant reply to the selected language. Never used on his captions. */
export function fitAssistantReply(text: string, lang?: string): string {
  const raw = String(text ?? '');
  if (!raw) return raw;
  if (lang === 'zh') return restoreHkUsage(toTraditional(raw));
  if (lang === 'yue') return restoreHkUsage(toSpokenYueNews(toTraditional(raw)));
  if (wantsTraditionalScript(lang)) return restoreHkUsage(toTraditional(raw));
  return raw;
}
