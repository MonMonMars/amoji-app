/**
 * J-175 barge-in acknowledgment — stop her voice, offer to continue later.
 *
 * ChatGPT / Grok (docs/MIC_BEST_PRACTICE_RESEARCH.md §3): on user speech while
 * the assistant talks they **cancel** playback and truncate the unplayed
 * remainder — they do not duck volume under the user. OpenAI then answers the
 * new turn; Grok exposes `response.cancel` / truncate with the same idea.
 *
 * Owner Pixel (2026-12-19): 「when the user talk during the Character talk…
 * I prefer the talking will stop. And ask for continue the conversation later.」
 *
 * So after a hard stop we speak ONE short deferral (selected language). The
 * cut reply stays in `interrupted-turn` for 「繼續」 (J-147 / J-152) — we do
 * not auto-resume the abandoned line.
 */

import type { Lang } from './prefs';

const LINES: Record<Lang, string> = {
  en: 'We can continue later.',
  yue: '之後再繼續。',
  zh: '之后再继续。',
  ja: 'またあとで続けよう。',
};

/** One short spoken + caption line after cutting her mid-reply. */
export function continueLaterLine(lang: Lang | string | undefined): string {
  if (lang === 'yue' || lang === 'zh' || lang === 'ja' || lang === 'en') {
    return LINES[lang];
  }
  return LINES.en;
}
