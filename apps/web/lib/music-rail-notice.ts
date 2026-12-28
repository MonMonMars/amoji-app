// J-227 — one explicit lifetime model for the music rail notice.
//
// Owner 2026-12-27, verbatim:
//   "Mixkit 封鎖咗原本嗰段 preview（403），改播內置嘅「Jay」。
//    This pop up won't disappear and continue Blocking the chat box and
//    cannot see the words."
//
// The notice is informational (dance-only, a failed bed, or a 403 fallback).
// It must never be a permanent overlay: it lives for a few seconds, can be
// dismissed by tap, and is cleared when a bed starts/stops. Keeping the
// lifetime in one pure reducer means ChatPanel and the tests agree on when
// the notice is gone.

/** How long a rail notice stays on screen before it auto-dismisses. */
export const MUSIC_RAIL_NOTICE_MS = 4_000;

/**
 * How long a reported fallback may wait for its stand-in bed to emit
 * `playing` before the pending note is considered stale and dropped.
 */
export const MUSIC_RAIL_FALLBACK_PENDING_MS = 10_000;

export interface MusicRailNoticeState {
  text: string;
  /** Monotonic key: re-showing the same text restarts the auto-dismiss timer. */
  seq: number;
  /** Epoch ms when this notice was shown. */
  shownAt: number;
}

export type MusicRailNoticeAction =
  | { type: 'show'; text: string; now: number }
  | { type: 'dismiss' }
  | { type: 'clear' }
  | { type: 'expire'; now: number };

/**
 * Pure notice reducer. `expire` is a no-op before the deadline so a timer
 * that fires early (or a late React batch) can never cut the notice short.
 */
export function reduceMusicRailNotice(
  state: MusicRailNoticeState | null,
  action: MusicRailNoticeAction,
): MusicRailNoticeState | null {
  switch (action.type) {
    case 'show': {
      const text = action.text.trim();
      if (!text) return null;
      return {
        text,
        seq: (state?.seq ?? 0) + 1,
        shownAt: action.now,
      };
    }
    case 'dismiss':
    case 'clear':
      return null;
    case 'expire':
      if (!state) return null;
      return action.now - state.shownAt >= MUSIC_RAIL_NOTICE_MS ? null : state;
    default:
      return state;
  }
}

/** Ms left before the current notice expires; 0 when nothing is showing. */
export function railNoticeRemainingMs(
  notice: { shownAt: number } | null,
  now: number,
  lifetimeMs = MUSIC_RAIL_NOTICE_MS,
): number {
  if (!notice) return 0;
  return Math.max(0, lifetimeMs - Math.max(0, now - notice.shownAt));
}

/** True when a pending fallback report is recent enough to describe a play. */
export function railFallbackStillPending(
  at: number | null | undefined,
  now: number,
  windowMs = MUSIC_RAIL_FALLBACK_PENDING_MS,
): boolean {
  if (typeof at !== 'number' || !Number.isFinite(at)) return false;
  const age = now - at;
  return age >= 0 && age <= windowMs;
}
