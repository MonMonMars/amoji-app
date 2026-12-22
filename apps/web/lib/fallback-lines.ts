// Honest lines for a concrete ask the instant lane cannot satisfy locally.
//
// Owner 2026-12-07: a joke ask was answered with 「聽到喇，我陪住你。」 — a
// presence line that claims she listened while ignoring what was asked. The
// instant lane may not fake presence for content. When there is no local bank
// to serve (live weather/news without facts, a direct question), it says
// plainly what it is doing or that the live data is not reachable, in her
// language. Never a bare "I'm here" / "take your time".

import type { ConcreteInformation } from './fallback-intent';
import { fitUiScript } from './cjk-script';

export type WaitKind = Extract<ConcreteInformation, 'weather' | 'news' | 'question'>;

export function concreteWaitLine(kind: WaitKind, lang?: string): string {
  const L = lang === 'zh' || lang === 'ja' || lang === 'en' ? lang : 'yue';
  if (L === 'zh') {
    if (kind === 'weather') return fitUiScript('好，我帮你看天气——不过现在拿不到即时数据，你过一会儿再问我一次呀。', 'zh');
    if (kind === 'news') return fitUiScript('好，我帮你看新闻——不过现在拿不到即时内容，你过一会儿再问我一次呀。', 'zh');
    return fitUiScript('好问题——让我想清楚再回答你，你等我一下呀。', 'zh');
  }
  if (L === 'ja') {
    if (kind === 'weather') return 'うん、天気を見るね——でもいまはすぐに取れないみたい。もう一度聞いてくれたらすぐ調べるね。';
    if (kind === 'news') return 'うん、ニュースを見るね——でもいまはすぐに取れないみたい。もう一度聞いてくれたらすぐ調べるね。';
    return 'いい質問だね——ちゃんと考えてから答えるね。ちょっと待ってて。';
  }
  if (L === 'en') {
    if (kind === 'weather') {
      return "Okay — I'm checking the weather, but I can't pull the live data right now. Ask me again in a moment and I'll look straight away.";
    }
    if (kind === 'news') {
      return "Okay — I'm checking the news, but I can't pull it right now. Ask me again in a moment and I'll look straight away.";
    }
    return 'Good question — let me think it through before I answer. Give me a moment.';
  }
  if (kind === 'weather') return '好，我幫你睇緊天氣——不過而家攞唔到即時數據，你轉頭再問我一次呀。';
  if (kind === 'news') return '好，我幫你睇緊新聞——不過而家攞唔到即時內容，你轉頭再問我一次呀。';
  return '好問題——等我諗清楚先答你，你等多我一陣呀。';
}
