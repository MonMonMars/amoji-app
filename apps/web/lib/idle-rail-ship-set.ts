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
