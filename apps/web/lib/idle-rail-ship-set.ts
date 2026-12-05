// Owner 2026-12-05 (J-031) — the chat room's LEFT idle rail is 25 chips, in this
// exact order. This is the committed owner pick, not a table that can be
// re-ordered by a later edit or silently topped up.
//
// Owner, verbatim:
//   "In the chat room. Only keep 8 and 9 the idle pose on the left side. And
//    delete and replace 1 to 7 to another poses."
//   "Keep the existing 8 and 9 as it is. The new added number will add on from
//    9. Please add another 15 new number and new poses. Which is from 10 to 25.
//    At the chat room left."
//
// Numbering: 1–7 are seven NEW poses, 8–9 are pinned to exactly what he kept
// (`lib_C158` Street / `lib_C159` ShowOff), 10–25 are sixteen further new poses.
// He said "15 new" for "10 to 25", which is sixteen numbers; the numeric range
// is the concrete signal, so the rail carries 25 chips.
//
// Before this list, the rail was assembled from the 採用 list plus curated rail
// toggles and topped up from the situation table until it reached 9 chips — so
// deleting rows re-topped-up with the same table order and undid the change.
// `resolveIdleRail()` now emits THIS list verbatim when no test input is
// injected, which is what makes the owner's order stable.
//
// Every id must be a playable library row with a VRMA and a table row in
// `lib/idle-rail-poses.ts`; `tests/chat-rails.test.tsx` asserts both, plus the
// 8/9 pins and one unique name/purpose per chip.
export const IDLE_RAIL_SHIP_VERSION = 'idle-rail-ship-v1' as const;

export const OWNER_IDLE_RAIL_CLIP_IDS: readonly string[] = [
  // 1–7 — replacements for the seven calm/neutral poses he asked to delete.
  'lib_C113', // 1  RokokoDancingMedium — hip-hop
  'lib_C114', // 2  RokokoDancingParty — dance party
  'lib_C111', // 3  RokokoDoTheRobot — robot dance
  'ThumbsUp', // 4  StandingThumbsUp
  'Cheer', // 5  VictoryIdle
  'YesCheer', // 6  YesCheer
  'TaDa', // 7  TaDa
  // 8–9 — the two he kept, pinned to exactly these clips.
  'lib_C158', // 8  ShapeweldUprock — Street step   (KEEP)
  'lib_C159', // 9  ShapeweldBreakdance — Show-off  (KEEP)
  // 10–25 — sixteen further distinct poses.
  'lib_C120', // 10 RokokoMartialArtsKata
  'lib_C121', // 11 RokokoThaiChiTake
  'lib_C122', // 12 RokokoSamuraiDrawSword
  'lib_C123', // 13 RokokoBattleTauntsSword
  'lib_C146', // 14 UALPunchJab
  'StompAngry', // 15 StompAngry
  'PlayPunch', // 16 PlayPunch
  'Bow', // 17 Bow
  'lib_C112', // 18 RokokoGentleSway
  'lib_C25', // 19 Bored
  'Thinking', // 20 Thinking
  'lib_C42', // 21 RokokoLookingAround02
  'Relax', // 22 Relax
  'IdleMixamoArmStretch', // 23 MixamoArmStretch
  'IdleQuaterniusHuman', // 24 Quaternius idle
  'lib_C04', // 25 KayKitIdle
] as const;
