// Owner 2026-12-05 (J-031) + 2026-12-06 (J-039) — the chat room's LEFT idle
// rail is 27 chips, in this exact order. This is the committed owner pick, not
// a table that can be re-ordered by a later edit or silently topped up.
//
// Owner, verbatim (J-031, 2026-12-05):
//   "In the chat room. Only keep 8 and 9 the idle pose on the left side. And
//    delete and replace 1 to 7 to another poses."
//   "Keep the existing 8 and 9 as it is. The new added number will add on from
//    9. Please add another 15 new number and new poses. Which is from 10 to 25.
//    At the chat room left."
//
// Owner, verbatim (J-039, 2026-12-06):
//   "As I said before. I keep idle model button 9 and 10 on the left previously.
//    But you have deleted and replaced by new button now. Please give me back
//    the previous 9 and 10"
//   Offered two readings, he chose: "Relaxed standing + Settled — the old
//   rail's 9 and 10, add them back into the rail".
//
// Numbering is the only arrangement that satisfies BOTH approvals without
// deleting or renumbering anything he approved:
//   • 8 `lib_C158` Street and 9 `lib_C159` ShowOff stay exactly where he told
//     us to keep them ("Keep the existing 8 and 9 as it is").
//   • The two old poses return at 10 `IdleRpmFStanding001` (Relaxed standing)
//     and 11 `IdleInnersceneSam` (Settled). They are NOT at 9/10 because 9 is
//     ShowOff, which he approved keeping; putting them at exactly 9/10 would
//     mean moving ShowOff, a separate owner decision.
//   • The J-031 chips that were at 10–25 shift to 12–27 untouched, so no chip
//     he approved in J-031 is lost.
//
// Before J-031, the rail was assembled from the 採用 list plus curated rail
// toggles and topped up from the situation table until it reached 9 chips — so
// deleting rows re-topped-up with the same table order and undid the change.
// `resolveIdleRail()` now emits THIS list verbatim when no test input is
// injected, which is what makes the owner's order stable.
//
// Every id must be a playable library row with a VRMA and a table row in
// `lib/idle-rail-poses.ts`; `tests/idle-rail-27.test.ts` and
// `tests/chat-rails.test.tsx` assert both, plus the 8/9 pins, the restored
// 10/11 rows, and one unique name/purpose per chip.
export const IDLE_RAIL_SHIP_VERSION = 'idle-rail-ship-v2' as const;

export const OWNER_IDLE_RAIL_CLIP_IDS: readonly string[] = [
  // 1–7 — replacements for the seven calm/neutral poses he asked to delete.
  'lib_C113', // 1  RokokoDancingMedium — hip-hop
  'lib_C114', // 2  RokokoDancingParty — dance party
  'lib_C111', // 3  RokokoDoTheRobot — robot dance
  'ThumbsUp', // 4  StandingThumbsUp
  'Cheer', // 5  VictoryIdle
  'YesCheer', // 6  YesCheer
  'TaDa', // 7  TaDa
  // 8–9 — the two he kept, pinned to exactly these clips. DO NOT MOVE.
  'lib_C158', // 8  ShapeweldUprock — Street step   (KEEP)
  'lib_C159', // 9  ShapeweldBreakdance — Show-off  (KEEP)
  // 10–11 — the owner's OLD rail 9 and 10, restored 2026-12-06 (J-039).
  'IdleRpmFStanding001', // 10 Relaxed standing (was old rail 9)
  'IdleInnersceneSam', // 11 Settled          (was old rail 10)
  // 12–27 — the J-031 chips that were 10–25, shifted up by two, none dropped.
  'lib_C120', // 12 RokokoMartialArtsKata
  'lib_C121', // 13 RokokoThaiChiTake
  'lib_C122', // 14 RokokoSamuraiDrawSword
  'lib_C123', // 15 RokokoBattleTauntsSword
  'lib_C146', // 16 UALPunchJab
  'StompAngry', // 17 StompAngry
  'PlayPunch', // 18 PlayPunch
  'Bow', // 19 Bow
  'lib_C112', // 20 RokokoGentleSway
  'lib_C25', // 21 Bored
  'Thinking', // 22 Thinking
  'lib_C42', // 23 RokokoLookingAround02
  'Relax', // 24 Relax
  'IdleMixamoArmStretch', // 25 MixamoArmStretch
  'IdleQuaterniusHuman', // 26 Quaternius idle
  'lib_C04', // 27 KayKitIdle
] as const;

// ─── Owner roles by rail NUMBER (2026-12-07) ────────────────────────────────
//
// Owner, verbatim:
//   "Keep idle pose 7, use it when she is happy.
//    Keep idle pose 10, normal idle pose. but this is the second choice since
//    the head move weird like a bird.
//    Keep idle 12, use this when flowing under the sea. Use this only at the
//    under sea background.
//    Keep 17, third choice of idle pose, same head like bird
//    Keep 19, super relax idle pose, shoulder down."
//
// He is naming numbers printed on the LEFT rail, so every constant below is a
// 1-based position in `OWNER_IDLE_RAIL_CLIP_IDS` — not a library number and not
// a C-code. Resolve through `idleRailClipIdAt()` so a future re-order moves the
// role with the number the owner actually reads, or is caught by the tests.
//
// Owner 2026-12-10 (J-095), verbatim:
//   "Please use the idle pose 10 for now. The existing idle pose move too much
//    and very annoying"
// Rail 10 (`IdleRpmFStanding001`) is now the NORMAL default, not the number-26
// Quaternius stand. The number itself is unchanged — only its rank — so the
// rest of the role table and the left rail stay exactly as he approved. The
// constant is named DEFAULT, not SECOND, because "second" would now be a lie;
// rail 26 stays ranked below it so nothing becomes unreachable.
export const OWNER_HAPPY_IDLE_RAIL_NUMBER = 7;
export const OWNER_NORMAL_IDLE_DEFAULT_RAIL_NUMBER = 10;
export const OWNER_UNDERSEA_IDLE_RAIL_NUMBER = 12;
export const OWNER_NORMAL_IDLE_THIRD_RAIL_NUMBER = 17;
export const OWNER_RELAXED_IDLE_RAIL_NUMBER = 19;

/**
 * Ranked NORMAL idle — first match that can play wins.
 *
 * First is his rail **10** (`IdleRpmFStanding001`) per 2026-12-10 (J-095):
 * it is the calm stand he asked for "for now". Second is the previous default,
 * rail **26** (`IdleQuaterniusHuman`), kept playable below it so the change is
 * reversible and nothing becomes unreachable. Third is his rail **17**. There
 * is deliberately no fourth: he named three.
 *
 * This is the ONE list to edit to change the normal idle order; the selection
 * helper takes the list as an argument, so moving a number here (or passing a
 * different list in a test) changes the result without touching anything else.
 */
export const NORMAL_IDLE_RANKED_RAIL_NUMBERS: readonly number[] = [
  10, // first  — owner rail 10, IdleRpmFStanding001 (calm default, J-095)
  26, // second — IdleQuaterniusHuman, the previous default (still reachable)
  17, // third  — owner rail 17, StompAngry
];

/**
 * Rail number → committed clip id. 1-based, in `OWNER_IDLE_RAIL_CLIP_IDS`
 * order. Returns null outside 1..27 so a caller cannot read a phantom chip.
 */
export function idleRailClipIdAt(num: number): string | null {
  if (!Number.isInteger(num) || num < 1 || num > OWNER_IDLE_RAIL_CLIP_IDS.length) return null;
  return OWNER_IDLE_RAIL_CLIP_IDS[num - 1] ?? null;
}

/** Clip id → the number the owner reads on the rail, or null when off-rail. */
export function idleRailNumberFor(clipId: string | null | undefined): number | null {
  if (!clipId) return null;
  const i = OWNER_IDLE_RAIL_CLIP_IDS.indexOf(clipId);
  return i < 0 ? null : i + 1;
}
