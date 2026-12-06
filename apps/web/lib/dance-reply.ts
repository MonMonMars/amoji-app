// Dance recovery lines — kept in their own tiny module so the zero-latency
// fallback lane (`client-chat.ts`) can use them without importing the whole
// music catalogue.
//
// Owner 2026-12-07: 跳隻舞嚟睇下 → 我喺度㗎 / 慢慢嚟. That is an idle/wait
// answer to a dance request: it says "I'm here, take your time", i.e. it
// treats the user as silent. A dance ask must never produce that shape.

import { detectMove } from './moves';

/** The owner's verbatim bad reply and its siblings in every language. */
const IDLE_WAIT_REPLY =
  /我喺度[㗎喎呀]|我喺度|慢慢嚟|慢慢来|唔使急|不用急|\bI(?:'m| am) (?:right )?here\b|\btake your time\b/i;

export function isIdleWaitReply(text: string): boolean {
  return IDLE_WAIT_REPLY.test(text);
}

/** Spoken dance line. Contains no song title, so it can never invent one. */
export function danceIntroLine(lang: string): string {
  switch (lang) {
    case 'yue':
      return '好，我而家跳隻舞俾你睇！';
    case 'zh':
      return '好，我现在跳支舞给你看！';
    case 'ja':
      return 'うん、いま踊ってみせるね！';
    default:
      return "Alright — here's a dance for you!";
  }
}

/** Short recovery line if a reply ever falls back to the idle/wait shape. */
export function danceReplyLine(lang: string): string {
  switch (lang) {
    case 'yue':
      return '好，睇住——我跳俾你睇！';
    case 'zh':
      return '好，看好了——我跳给你看！';
    case 'ja':
      return 'うん、見てて——踊るね！';
    default:
      return 'Okay — watch me dance!';
  }
}

/**
 * Replace an idle/wait answer on a dance turn. Harmless on every other turn,
 * but the caller only reaches for it when `detectMove(userText) === 'dance'`.
 */
export function danceSafeReply(userText: string, reply: string, lang: string): string {
  if (detectMove(userText) !== 'dance') return reply;
  return isIdleWaitReply(reply) ? danceReplyLine(lang) : reply;
}
