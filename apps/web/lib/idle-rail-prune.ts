// J-131 (owner 2026-12-13) — the chat room's LEFT idle rail offers ONLY the
// poses he keeps. Everything else is DELETED from every pose surface.
//
// THE OWNER SAID IT TWICE, AND THE SECOND ONE SUPERSEDES "HIDE".
// First message (2026-12-13), verbatim:
//   「1. idle 1 and 2 is floating under water idle pose. Please make few
//     underwater background and add water bubble and fishes swimming around and
//     use these swimming idle pose.
//     2. keep idle 7, use this one when the character talking happily.
//     3. use idle 10, but adjust the finger, use relax fingers, and adjust the
//     head move… (DONE — J-112)
//     4. keep idle 19 as a super relax, hands down pose.
//     5. 1 to 27 in the left, only keep the above selected idle pose, and please
//     delete all other.」
// After the first ship, he looked at the rail and said, verbatim:
//   「those pose I asked to delete still here, please delete the one i asked to
//    delete」
// The earlier "hide, do not destroy" plan was therefore SUPERSEDED BY THE OWNER
// on 2026-12-13. A pruned pose must not be reachable from any UI: not a chip,
// not a library row, not the `姿` panel, not the dense columns, not a stored
// selection resurrecting it. The CLIPS stay in the library as data/assets —
// nothing is destroyed, no number is reused — but no surface offers them.
//
// THE NUMBERS ARE RAIL POSITIONS, NOT LIBRARY NUMBERS. `1 to 27` is exactly the
// committed 27-chip rail in `lib/idle-rail-ship-set.ts` — the same list the chat
// room prints, unchanged since J-039 (2026-12-06). So `1` means
// `OWNER_IDLE_RAIL_CLIP_IDS[0]`, `19` means `[18]`, and nothing here reads a
// P-number or a C-code.
//
// 8 AND 9 ARE DELETED TOO. J-031 (2026-12-05) said "Keep the existing 8 and 9 as
// it is", so the first ship kept them. He has since listed the keeps as exactly
// 1, 2, 7, 10, 19 and — looking straight at chips 8 and 9 — repeated the delete.
// The later, explicit instruction wins: 8 `lib_C158` and 9 `lib_C159` are
// deleted from the rail like the rest. Their clips stay in the library data.
//
// HIDE, NEVER DESTROY still holds for the DATA (J-122 contract):
//   • every rail NUMBER keeps its clip — the ship set is untouched, so `10` is
//     still `IdleRpmFStanding001` and no number is ever reused for a new pose;
//   • every deleted clip stays a playable library asset with its VRMA on disk.

import { idleRailClipIdAt, OWNER_IDLE_RAIL_CLIP_IDS } from './idle-rail-ship-set';

/**
 * The five rail NUMBERS he named as keeps, in his order of speaking.
 * 1 and 2 are the two swimming/floating poses (they drive the procedural
 * underwater scene — see `lib/underwater.ts`), 7 is the happy talking idle,
 * 10 rests with relaxed hands and a breathing head (J-112), 19 is the super
 * relaxed hands-down pose.
 *
 * This is the ONLY list a pose surface may print as a rail chip. 8 and 9 are
 * deliberately absent — see the header.
 */
export const OWNER_KEPT_IDLE_RAIL_NUMBERS: readonly number[] = [1, 2, 7, 10, 19] as const;

/** One sentence the ledger and the docs quote, so the supersession is auditable. */
export const OWNER_PRUNE_SUPERSEDED_NOTE =
  '2026-12-13: the earlier "hide, do not destroy" instruction was superseded by ' +
  'the owner — 「those pose I asked to delete still here, please delete the one ' +
  'i asked to delete」 — so the pruned poses are gone from every pose surface, ' +
  'while their clips stay in the library as data.';

/** The numbers the left column still prints, ascending — his keeps, in rail order. */
export function visibleIdleRailNumbers(): number[] {
  return [...OWNER_KEPT_IDLE_RAIL_NUMBERS].sort((a, b) => a - b);
}

/**
 * Every rail number that is no longer offered, ascending (1…27 minus the keeps).
 * Their clips keep their numbers and stay in the library — but no surface lists
 * them. 8 and 9 are here on purpose (see the header).
 */
export function deletedIdleRailNumbers(): number[] {
  const kept = new Set(OWNER_KEPT_IDLE_RAIL_NUMBERS);
  const out: number[] = [];
  for (let n = 1; n <= OWNER_IDLE_RAIL_CLIP_IDS.length; n += 1) {
    if (!kept.has(n)) out.push(n);
  }
  return out;
}

export function isIdleRailNumberVisible(num: number): boolean {
  return OWNER_KEPT_IDLE_RAIL_NUMBERS.includes(num);
}

/** Clip ids still printed as numbered chips. Order follows the rail, not this list. */
export function visibleIdleRailClipIds(): string[] {
  return visibleIdleRailNumbers()
    .map((n) => idleRailClipIdAt(n))
    .filter((id): id is string => Boolean(id));
}

/**
 * Clip ids deleted from the rail. Every one of them must still be a playable
 * library asset with its VRMA on disk — that is the guard against a future agent
 * destroying his library while pruning the UI.
 */
export function deletedIdleRailClipIds(): string[] {
  return deletedIdleRailNumbers()
    .map((n) => idleRailClipIdAt(n))
    .filter((id): id is string => Boolean(id));
}

/** 27 − 5 = 22 clips no longer offered by any pose surface. */
export function deletedIdleRailChipCount(): number {
  return deletedIdleRailNumbers().length;
}

/** Built once; every pose surface asks this instead of rebuilding a Set. */
const DELETED_CLIP_SET: ReadonlySet<string> = new Set(deletedIdleRailClipIds());

/**
 * THE filter every pose surface consults. True → this clip must not be listed,
 * painted, selected or offered anywhere in the chat room UI.
 */
export function isDeletedIdleRailClip(clipId: string | null | undefined): boolean {
  if (!clipId) return false;
  return DELETED_CLIP_SET.has(clipId);
}

/** True only for a clip that is one of the five kept rail chips. */
export function isKeptIdleRailClip(clipId: string | null | undefined): boolean {
  const pos = idleRailPositionFor(clipId);
  return pos !== null && isIdleRailNumberVisible(pos);
}

/**
 * A guaranteed kept pose for fallback paths (a stale pin, an unknown result).
 * Never a deleted clip, so a fallback can never resurrect a pruned row.
 */
export function firstKeptIdleClipId(): string {
  return visibleIdleRailClipIds()[0] ?? 'lib_C113';
}

/**
 * Position of a clip on the shipped rail (`1…27`), or null when it is off-rail.
 * Re-exported here so a caller pruning by number never builds a second table.
 */
export function idleRailPositionFor(clipId: string | null | undefined): number | null {
  if (!clipId) return null;
  const i = OWNER_IDLE_RAIL_CLIP_IDS.indexOf(clipId);
  return i < 0 ? null : i + 1;
}
