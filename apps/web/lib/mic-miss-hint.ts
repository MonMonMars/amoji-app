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

/**
 * J-197 — a miss hint belongs to ONE failed turn only. It must never sit under
 * the mic across turns: it auto-clears after this window, and explicit
 * clears happen on a successful capture/transcript/submit, a character switch,
 * history wipe, and a fresh mic tap.
 */
export const MIC_MISS_HINT_VISIBLE_MS = 6_000;

/**
 * Minimum local voiced frames before an always-on empty/reject may accuse him
 * of speaking. Ambient noise that opens a segment with `voiced:0` must stay
 * silent in the UI (owner J-161: 「I didn’t speak anything」).
 */
export const MIC_MISS_MIN_VOICED_FRAMES = 2;

export type MicMissAttempt = 1 | 2 | 3;

/** Local evidence used to decide whether a miss hint is honest. */
export interface MicMissEvidence {
  voicedFrames?: number;
  totalFrames?: number;
  /** Loudest analyser / PCM peak for the segment (0…1). */
  peak?: number;
}

/**
 * True only when local evidence says he probably tried to speak.
 * Idle ambient / echo / empty VAD opens must NOT paint "didn't hear you".
 */
export function shouldPaintMicMissHint(evidence?: MicMissEvidence | null): boolean {
  if (!evidence) return true; // tap-path / unknown: keep prior calm miss
  const voiced = evidence.voicedFrames;
  if (typeof voiced === 'number' && Number.isFinite(voiced)) {
    return voiced >= MIC_MISS_MIN_VOICED_FRAMES;
  }
  const peak = evidence.peak;
  if (typeof peak === 'number' && Number.isFinite(peak)) {
    // Absolute floor matches voice-activity VAD_FLOOR_MIN — below that is room tone.
    return peak >= 0.012;
  }
  return true;
}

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
