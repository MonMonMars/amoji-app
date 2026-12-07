/**
 * One clock for "today" in the news pipeline (owner 2026-12-07:
 * "I prefer today news only. no old news").
 *
 * The spoken date and the freshness window MUST come from this module and
 * nowhere else. Both are derived at request time from the same
 * `Asia/Hong_Kong` calendar day, so a stale feed row can never be called
 * "today" while the spoken date says yesterday, and a UTC instant that is
 * still the previous UTC day but already the next HK day counts as today.
 *
 * Pure: no network, no storage, no module-level `Date.now()` capture.
 */

export const NEWS_TIMEZONE = 'Asia/Hong_Kong';

export type NewsLang = 'en' | 'yue' | 'zh' | 'ja';

export interface HkCalendarDay {
  /** UTC midnight of the HK calendar date — whole-day arithmetic anchor. */
  stamp: number;
  year: number;
  month: number;
  day: number;
  /** 0 = Sunday … 6 = Saturday (for weekday wording such as 禮拜四). */
  weekday: number;
}

const EN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** The Hong Kong calendar day that contains `ms` (default: this instant). */
export function hkCalendarDay(ms: number = Date.now(), timeZone: string = NEWS_TIMEZONE): HkCalendarDay {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(ms));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const year = get('year');
  const month = get('month');
  const day = get('day');
  const stamp = Date.UTC(year, month - 1, day);
  return { stamp, year, month, day, weekday: new Date(stamp).getUTCDay() };
}

/**
 * Whole HK calendar days between a story and "now" (0 = today, 1 = yesterday).
 * `null` when the feed gave no usable date — never guess.
 */
export function hkCalendarDayOffset(
  publishedAt: number | undefined,
  nowMs: number = Date.now(),
  timeZone: string = NEWS_TIMEZONE,
): number | null {
  if (publishedAt == null || !Number.isFinite(publishedAt)) return null;
  const pub = hkCalendarDay(publishedAt, timeZone);
  const now = hkCalendarDay(nowMs, timeZone);
  return Math.round((now.stamp - pub.stamp) / 86_400_000);
}

/** True only when the story's own date is the current HK calendar day. */
export function isHkNewsToday(
  publishedAt: number | undefined,
  nowMs: number = Date.now(),
  timeZone: string = NEWS_TIMEZONE,
): boolean {
  return hkCalendarDayOffset(publishedAt, nowMs, timeZone) === 0;
}

/**
 * Keep only rows dated today in HK. Undated rows are dropped too: for an
 * explicit "today" ask, "unknown" must not be promoted to "today".
 */
export function hkTodayNews<T extends { publishedAt?: number }>(
  items: readonly T[],
  nowMs: number = Date.now(),
  timeZone: string = NEWS_TIMEZONE,
): T[] {
  return items.filter((h) => isHkNewsToday(h.publishedAt, nowMs, timeZone));
}

/** Today's calendar date as it should be spoken ("12月7號" / "7 December"). */
export function hkNewsDateLabel(
  lang: NewsLang,
  nowMs: number = Date.now(),
  timeZone: string = NEWS_TIMEZONE,
): string {
  const p = hkCalendarDay(nowMs, timeZone);
  if (lang === 'en') return `${p.day} ${EN_MONTHS[p.month - 1] ?? ''}`.trim();
  if (lang === 'zh' || lang === 'ja') return `${p.month}月${p.day}日`;
  return `${p.month}月${p.day}號`;
}
