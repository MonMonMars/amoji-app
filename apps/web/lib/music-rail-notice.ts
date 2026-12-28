/**
 * Explicit lifetime model for the numbered music rail's notice (J-227).
 *
 * Owner report 2026-12-27:
 *   "Mixkit 封鎖咗原本嗰段 preview（403），改播內置嘅「Jay」。
 *    This pop up won’t disappear and continue Blocking the chat box and
 *    cannot see the words."
 *
 * The rail must still be able to say WHY a tap was silent or substituted
 * (owner 2026-12-08: "Never ship a button that makes no sound and no
 * explanation"), but a notice is a transient status line:
 *   · every notice has one explicit clock (`shownAt`) and expires after
 *     MUSIC_RAIL_NOTICE_MS;
 *   · a newer notice replaces the old one and restarts the clock (`seq`);
 *   · the chat panel renders it in flow (never as a floating overlay) and
 *     offers an explicit dismiss action.
 *
 * Pure and DOM-free so the lifetime is testable without timers or React.
 */

/** How long one rail notice may stay on screen before it dismisses itself. */
export const MUSIC_RAIL_NOTICE_MS = 4_000;

export interface MusicRailNoticeState {
  /** Visible text (already localized). */
  text: string;
  /** Monotonic id per shown notice; a new object also re-arms the UI timer. */
  seq: number;
  /** Epoch ms when this notice was shown. */
  shownAt: number;
}

/** Show `text`, replacing any previous notice and resetting its clock. */
export function showMusicRailNotice(
  previous: MusicRailNoticeState | null,
  text: string,
  now: number = Date.now(),
): MusicRailNoticeState {
  return {
    text,
    seq: (previous?.seq ?? 0) + 1,
    shownAt: now,
  };
}

/** Milliseconds left before auto-dismiss (0 once expired or when null). */
export function musicRailNoticeRemainingMs(
  state: MusicRailNoticeState | null,
  now: number = Date.now(),
  ttlMs: number = MUSIC_RAIL_NOTICE_MS,
): number {
  if (!state) return 0;
  return Math.max(0, state.shownAt + ttlMs - now);
}

/** True when the notice should already have dismissed itself. */
export function musicRailNoticeExpired(
  state: MusicRailNoticeState | null,
  now: number = Date.now(),
  ttlMs: number = MUSIC_RAIL_NOTICE_MS,
): boolean {
  if (!state) return true;
  return now - state.shownAt >= ttlMs;
}

/**
 * Should an incoming `amoji:library-clip` event clear the visible notice?
 *
 * A requested bed that actually starts playing resolves the notice at once.
 * A fallback bed (a different clip id) keeps the explanation visible until
 * the short auto-dismiss clock runs out, so the owner can still read that the
 * original track failed — it merely must not linger or block the chat.
 */
export function noticeClearsOnClipPlaying(
  notice: MusicRailNoticeState | null,
  requestedClipId: string | null,
  playingClipId: string | null | undefined,
): boolean {
  if (!notice || !playingClipId) return false;
  if (!requestedClipId) return false;
  return playingClipId === requestedClipId;
}
