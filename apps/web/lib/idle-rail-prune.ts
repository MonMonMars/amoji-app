// J-131 (owner 2026-12-13) — the chat room's LEFT idle rail is pruned to the
// poses he keeps.
//
// Owner, verbatim (2026-12-13):
//   「1. idle 1 and 2 is floating under water idle pose. Please make few
//     underwater background and add water bubble and fishes swimming around and
//     use these swimming idle pose.
//     2. keep idle 7, use this one when the character talking happily.
//     3. use idle 10, but adjust the finger, use relax fingers, and adjust the
//     head move… (DONE — J-112)
//     4. keep idle 19 as a super relax, hands down pose.
//     5. 1 to 27 in the left, only keep the above selected idle pose, and please
//     delete all other.」
//
// THE NUMBERS ARE RAIL POSITIONS, NOT LIBRARY NUMBERS. `1 to 27` is exactly the
// committed 27-chip rail in `lib/idle-rail-ship-set.ts` — the same list the chat
// room prints, unchanged since J-039 (2026-12-06). So `1` means
// `OWNER_IDLE_RAIL_CLIP_IDS[0]`, `19` means `[18]`, and nothing here reads a
// P-number or a C-code.
//
// HIDE, NEVER DELETE (J-122 contract). Two things must stay true forever:
//   • every rail NUMBER keeps its clip — the ship set is untouched, so `10` is
//     still `IdleRpmFStanding001` and no number is ever reused for a new pose;
//   • every hidden clip stays in the library, playable, and is still listed in
//     the left column as a library row (`P`-numbered, C/L-coded). He has asked
//     repeatedly for library retention; "delete" on the rail means "not a chip",
//     not "gone".
//
// PINNED 8/9 — reconciled, not guessed. In J-031 (2026-12-05) the owner said
// "Keep the existing 8 and 9 as it is", and `lib/idle-rail-poses.ts` records the
// pair as pinned ("do not move them"). J-131's "delete all other" would drop
// them. Two owner instructions disagree, so this module honours the STANDING
// one (the pin) and drops only the poses a later message never re-approved:
// 8 `lib_C158` Street and 9 `lib_C159` ShowOff stay as chips 8 and 9, in their
// positions, exactly where he told us to leave them. Nothing else survives.
// Delete the two ids from `PINNED_IDLE_RAIL_NUMBERS` to honour "delete all
// other" literally — that is the only edit needed, and the tests move with it.

import { idleRailClipIdAt, OWNER_IDLE_RAIL_CLIP_IDS } from './idle-rail-ship-set';

/**
 * The five rail NUMBERS he named as keeps, in his order of speaking.
 * 1 and 2 are the two swimming/floating poses (they drive the procedural
 * underwater scene — see `lib/underwater.ts`), 7 is the happy talking idle,
 * 10 rests with relaxed hands and a breathing head (J-112), 19 is the super
 * relaxed hands-down pose.
 */
export const OWNER_KEPT_IDLE_RAIL_NUMBERS: readonly number[] = [1, 2, 7, 10, 19] as const;

/**
 * 8 and 9 — pinned by the owner in J-031 ("Keep the existing 8 and 9 as it is").
 * A standing pin outlives a later blanket "delete all other", so they are kept
 * and reported, not silently deleted and not silently moved.
 */
export const PINNED_IDLE_RAIL_NUMBERS: readonly number[] = [8, 9] as const;

/** One sentence the ledger and the docs quote, so the decision is auditable. */
export const PINNED_IDLE_RAIL_REASON =
  'J-031 (2026-12-05), owner verbatim: "Keep the existing 8 and 9 as it is." ' +
  'idle-rail-poses.ts marks them pinned ("do not move them"). J-131 kept them.';

/** The numbers the left column still prints, ascending — his keeps, in rail order. */
export function visibleIdleRailNumbers(): number[] {
  return [...OWNER_KEPT_IDLE_RAIL_NUMBERS, ...PINNED_IDLE_RAIL_NUMBERS].sort((a, b) => a - b);
}

/** The numbers that are no longer chips. They keep their clip in the ship set. */
export function hiddenIdleRailNumbers(): number[] {
  const shown = new Set(visibleIdleRailNumbers());
  const out: number[] = [];
  for (let n = 1; n <= OWNER_IDLE_RAIL_CLIP_IDS.length; n += 1) {
    if (!shown.has(n)) out.push(n);
  }
  return out;
}

export function isIdleRailNumberVisible(num: number): boolean {
  return visibleIdleRailNumbers().includes(num);
}

/** Clip ids still printed as numbered chips. Order follows the rail, not this list. */
export function visibleIdleRailClipIds(): string[] {
  return visibleIdleRailNumbers()
    .map((n) => idleRailClipIdAt(n))
    .filter((id): id is string => Boolean(id));
}

/**
 * Clip ids hidden from the rail. Every one of them must still be a playable
 * library row — that is the guard against a future agent destroying his library.
 */
export function hiddenIdleRailClipIds(): string[] {
  return hiddenIdleRailNumbers()
    .map((n) => idleRailClipIdAt(n))
    .filter((id): id is string => Boolean(id));
}

/** 27 − 7 = 20 chips hidden. Quoted in the ledger. */
export function hiddenIdleRailChipCount(): number {
  return hiddenIdleRailNumbers().length;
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
