// Pixel ship-set defaults for listen / sing audio.
//
// Precedence (see owner-perf-picks.ts): the committed JSON below is
// authoritative. A stored blob (`amoji.ownerPerfPicks.v2`) is only trusted
// when it carries the same `stamp`; anything older is discarded, never
// merged. Every prior key (v1) is deleted on read so a stale selection from
// months ago cannot resurrect a song the owner has since 刪除.

import shipJson from '../data/owner-perf-selection.json';

/**
 * Committed-selection version. Bump `stamp` in
 * `data/owner-perf-selection.json` whenever the lists below change: a
 * runtime blob saved against an older stamp is ignored, so the committed
 * set always wins after a ship.
 */
export const OWNER_PERF_SELECTION_STAMP: string =
  typeof shipJson.stamp === 'string' && shipJson.stamp.trim()
    ? shipJson.stamp.trim()
    : '2026-11-18.1';

/** Current owner perf-picks key. v1 is migration-only (deleted on read). */
export const OWNER_PERF_PICKS_KEY = 'amoji.ownerPerfPicks.v2' as const;
export const OWNER_PERF_PICKS_LEGACY_KEYS = ['amoji.ownerPerfPicks.v1'] as const;

export interface OwnerPerfPicksBlob {
  listenMvCodes?: string[];
  songClipIds?: string[];
  /** Optional explicit sing VRMA shortlist (else idle sing rails + pin). */
  singBodyClipIds?: string[];
  /** Committed-selection stamp this blob was saved against. */
  stamp?: string;
  savedAt?: string;
}

/**
 * Fallback sung clips — the owner's three 採用 picks.
 * Deliberately NOT a demo rotation: twinkle / silent-night / joy / lullaby
 * were all marked 刪除 in the 2026-11-18 export and must never be a fallback.
 */
const SHIP_SONG_FALLBACK: readonly string[] = [
  'sing-m-happy-birthday',
  'sing-m-shenandoah',
  'sing-f-soave-long',
];

/** Fallback listen beds (JP + US vault highlights). */
export const OWNER_SHIP_LISTEN_MV_CODES: readonly string[] =
  shipJson.listenMvCodes?.length ? shipJson.listenMvCodes : ['MV069', 'MV079', 'MV084'];

/** Fallback sung CC0 clips (owner 採用 only). */
export const OWNER_SHIP_SONG_CLIP_IDS: readonly string[] =
  shipJson.songClipIds?.length ? shipJson.songClipIds : SHIP_SONG_FALLBACK;

export function committedOwnerPerfSelection(): OwnerPerfPicksBlob {
  return {
    listenMvCodes: [...OWNER_SHIP_LISTEN_MV_CODES],
    songClipIds: [...OWNER_SHIP_SONG_CLIP_IDS],
    stamp: OWNER_PERF_SELECTION_STAMP,
  };
}
