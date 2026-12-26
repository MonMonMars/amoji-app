// J-222 — reply wait ceiling and loading-phase window.
//
// Owner request (Pixel, 2026-12-26):
//   "Sometimes it load the response forever. Please make everything load faster.
//    If the replay load too long. First five to ten second can play the default
//    loading phase. Play the Pre recorded loading phase. Second. More than
//    twelve second. It should stop the loading and just say not working.
//    Please ask again the question or another new question"
//
// The pre-recorded loading phase (J-189 / J-211) already plays baked waiting
// MP3s from 2 s onward and keeps rotating short/medium/long clips through the
// 5-10 s window. What was missing was a hard ceiling: lane budgets + retries
// could stack past 12 s and leave the loading bar up indefinitely.
//
// This module owns the pure deadline and the honest timeout line, in the same
// language she speaks, so ChatPanel can stop loading and say it at 12 s.

import { fitUiScript } from './cjk-script';

/** Hard reply-wait ceiling (ms). Past this, loading stops and she says it failed. */
export const REPLY_TIMEOUT_MS = 12_000;

/**
 * The 5-10 s loading-phase window is covered by the pre-recorded waiting
 * MP3s, which begin at WAITING_FIRST_LINE_MS (2 s) and repeat until the
 * answer or REPLY_TIMEOUT_MS. Kept exported so tests can pin the contract.
 */
export const REPLY_LOADING_PHASE_START_MS = 2_000;
export const REPLY_LOADING_PHASE_END_MS = 10_000;

export type ReplyTimeoutLang = 'yue' | 'zh' | 'ja' | 'en';

const TIMEOUT_LINES: Record<ReplyTimeoutLang, string> = {
  // Owner wording: "just say not working. Please ask again the question or
  // another new question". Spoken, short, and always asks for a retry.
  yue: '唔好意思，等咗太耐都未有回應，好似用唔到。請你再問一次，或者問個新問題呀。',
  zh: '不好意思，等了太久还是没有回应，好像用不了。请再问一次，或者问个新问题试试呀。',
  ja: 'ごめんね、待っても返事が来なかった。動いてないみたい。もう一度聞くか、別の新しい質問をしてみてね。',
  en: "Sorry — it's not working right now. Please ask again, or try a new question.",
};

function timeoutLang(lang?: string): ReplyTimeoutLang {
  return lang === 'zh' || lang === 'ja' || lang === 'en' ? lang : 'yue';
}

/** The spoken + shown line when the 12 s reply ceiling is hit. */
export function replyTimeoutLine(lang?: string): string {
  return fitUiScript(TIMEOUT_LINES[timeoutLang(lang)], lang);
}

/** True once a reply wait has crossed the 12 s ceiling. Pure. */
export function replyTimedOut(elapsedMs: number): boolean {
  return Number.isFinite(elapsedMs) && elapsedMs >= REPLY_TIMEOUT_MS;
}
