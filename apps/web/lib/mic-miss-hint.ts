/**
 * ESCALATING MIC MISS COPY — Google conversation-design pattern for No Match /
 * No Input (see docs/MIC_BEST_PRACTICE_RESEARCH.md Rank 7).
 *
 * Attempt 1: short apology + ask again (never dwell).
 * Attempt 2: add a cause-specific tip (closer to the phone / hold to speak).
 * Attempt 3: offer push-to-talk / typing as the explicit escape hatch.
 *
 * Success MUST reset the counter (Dialogflow rule: reset fallback count on any
 * non-fallback intent). Never repeat the same string verbatim across levels.
 */

import type { Lang } from './prefs';

export const MIC_MISS_MAX_ATTEMPT = 3;

export type MicMissAttempt = 1 | 2 | 3;

/** Clamp a raw counter into the 1…3 escalation window. */
export function micMissAttemptOf(count: number): MicMissAttempt {
  if (!Number.isFinite(count) || count <= 1) return 1;
  if (count === 2) return 2;
  return 3;
}

/**
 * Next attempt number after a miss. Caps at 3 so the third line sticks until a
 * success resets the counter.
 */
export function nextMicMissAttempt(prev: number): MicMissAttempt {
  return micMissAttemptOf((Number.isFinite(prev) ? prev : 0) + 1);
}

/** Calm, escalating miss line for the inline hint under the mic. */
export function micMissHint(lang: Lang, attempt: number = 1): string {
  const level = micMissAttemptOf(attempt);
  if (lang === 'yue') {
    if (level === 1) return '聽唔到你講咩 — 再講一次？';
    if (level === 2) return '聽唔到 — 近啲個咪再講一次？';
    return '仲係聽唔到 — 撳住咪講，或者打字。';
  }
  if (lang === 'zh') {
    if (level === 1) return '没听清 — 再说一次？';
    if (level === 2) return '没听清 — 靠近麦克风再说一次？';
    return '还是听不清 — 按住麦克风说，或者打字。';
  }
  if (lang === 'ja') {
    if (level === 1) return '聞き取れませんでした — もう一度？';
    if (level === 2) return '聞き取れません — マイクに近づいてもう一度？';
    return 'まだ聞き取れません — 押しながら話すか、入力してください。';
  }
  if (level === 1) return "I didn't catch that — say it again?";
  if (level === 2) return "Still didn't catch it — try closer to the mic?";
  return "Still nothing — hold the mic while you speak, or type.";
}
