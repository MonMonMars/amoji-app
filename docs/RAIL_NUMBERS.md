<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Source of truth: apps/web/lib/rail-numbering.ts (numbers) +
     apps/web/lib/pose-picker.ts + apps/web/lib/poke-voice-picker.ts (rows).
     Regenerate:  node scripts/gen-rail-numbers.mjs
     Guard:       apps/web/tests/rail-numbers-doc.test.ts (regenerate-and-compare) -->

# Rail numbers — printable inventory

Owner, 2026-12-08 03:10: "Keep them but show all the buttons outside on the
chat room. And show them with number. So I can select which one to stay."

## Which numbering is which

| On screen | Means | Shipped by |
|---|---|---|
| bare `1, 2, 7, 10, 19` (left) | the five kept poses | `ChatIdlePokeRails` (J-131) |
| bare `1…27` (old, no longer drawn) | the pre-J-131 idle rail; 22 numbers deleted, only 1, 2, 7, 10, 19 kept | — (J-131 pruned it) |
| bare `2, 4, 5, 7, 9, 11, 12` then `13…16` (right) | the poke rail: the seven kept numbers, then the appended library voices; 1/3/6/8/10 stay retired | `ChatIdlePokeRails` (J-046, pruned J-135, numbers restored J-137) |
| `P1…P146` (inboard left) | the pose library (the `姿` panel) | `ChatRailDenseColumns` (J-052) |
| `V1…V14` (RETIRED 2026-12-13) | the old inboard voice strip — no longer painted | — (J-135) |

Say the prefix when pruning a library row ("delete P14"). A bare number
always means the rail chip, never a library row.

Owner 2026-12-13 (J-135, numbers re-confirmed for J-137): 「all the VXX are
the same voices, please delete all VXX」. The `V…` strip is gone from the
stage; this table is the retired numbering, kept so an older note still
resolves. The surviving rails keep the numbers the owner spoke, and the
library voices were appended after the biggest kept number.

## Pose library — 146 rows

| # | clip id | display name | type |
|---|---|---|---|
| P1 | `lib_C112` | RokokoGentleSway | owner |
| P2 | `lib_C113` | RokokoDancingMedium | owner |
| P3 | `lib_C114` | RokokoDancingParty | owner |
| P4 | `lib_C118` | RokokoClubDancer01 | owner |
| P5 | `lib_C119` | RokokoClubDancer02 | owner |
| P6 | `lib_C121` | RokokoThaiChiTake | owner |
| P7 | `lib_C197` | RokokoClubDancer04Back | owner |
| P8 | `lib_C198` | UAL1DanceLoop | owner |
| P9 | `lib_C165` | ShapeweldHappyIdle | owner |
| P10 | `lib_C03` | DanceLoopHipHop | dance |
| P11 | `lib_C61` | HipHopDancing | dance |
| P12 | `lib_C62` | SalsaDancing | dance |
| P13 | `lib_C110` | DoTheTwist | dance |
| P14 | `lib_C111` | RokokoDoTheRobot | dance |
| P15 | `lib_C115` | RokokoDancingWithDrink | dance |
| P16 | `lib_C116` | RokokoHypeMan | dance |
| P17 | `lib_C117` | RokokoDJ | dance |
| P18 | `lib_C125` | BreakdanceFootwork1 | dance |
| P19 | `lib_C126` | BreakdanceFootwork2 | dance |
| P20 | `lib_C127` | RumbaDancing | dance |
| P21 | `lib_C128` | RokokoDJ02 | dance |
| P22 | `lib_C129` | RokokoBouncer02 | dance |
| P23 | `lib_C144` | RokokoClubDancer03Sitting | dance |
| P24 | `lib_C145` | RokokoDrinkLeftHand | dance |
| P25 | `lib_C156` | ShapeweldSamba | dance |
| P26 | `lib_C157` | ShapeweldWaveDance | dance |
| P27 | `lib_C158` | ShapeweldUprock | dance |
| P28 | `lib_C159` | ShapeweldBreakdance | dance |
| P29 | `lib_C120` | RokokoMartialArtsKata | martial |
| P30 | `lib_C04` | KayKitIdle | pose |
| P31 | `lib_C07` | KayKitLayingDownIdle | pose |
| P32 | `lib_C08` | KayKitInteract | pose |
| P33 | `lib_C11` | UAL2FoldArms | pose |
| P34 | `lib_C13` | UAL2Consume | pose |
| P35 | `IdleMixamoIdle` | IdleMixamoIdle | pose |
| P36 | `IdleMixamoStanding` | IdleMixamoStanding | pose |
| P37 | `IdleMixamoBreathing` | IdleMixamoBreathing | pose |
| P38 | `IdleMixamoHappy` | IdleMixamoHappy | pose |
| P39 | `lib_C25` | Bored | pose |
| P40 | `lib_C36` | RokokoArguing | pose |
| P41 | `lib_C37` | RokokoChatting | pose |
| P42 | `lib_C38` | RokokoChatting02 | pose |
| P43 | `lib_C39` | RokokoConversation | pose |
| P44 | `lib_C41` | RokokoListeningToMusic | pose |
| P45 | `lib_C42` | RokokoLookingAround02 | pose |
| P46 | `lib_C46` | UAL2Lantern (Flash IdleUAL2Lantern) | pose |
| P47 | `lib_C47` | UAL2RailLoop | pose |
| P48 | `lib_C48` | UAL2RailCall | pose |
| P49 | `lib_C49` | UAL2ChestOpen | pose |
| P50 | `lib_C50` | UAL2ZombieIdle | pose |
| P51 | `lib_C51` | UAL2ZombieScratch | pose |
| P52 | `lib_C52` | UAL2FarmHarvest | pose |
| P53 | `Shrug` | Shrugging | pose |
| P54 | `Sleepy` | Yawn | pose |
| P55 | `Thinking` | Thinking | pose |
| P56 | `lib_C57` | NervouslyLookAround | pose |
| P57 | `ThumbsUp` | StandingThumbsUp | pose |
| P58 | `Clapping` | StandingClap | pose |
| P59 | `Cheer` | VictoryIdle | pose |
| P60 | `lib_C64` | DefeatIdle | pose |
| P61 | `lib_C66` | UAL1Torch | pose |
| P62 | `lib_C67` | UAL1PistolIdle | pose |
| P63 | `lib_C68` | UAL1SwordIdle | pose |
| P64 | `lib_C69` | UAL1SpellIdle | pose |
| P65 | `lib_C70` | UAL1Interact | pose |
| P66 | `lib_C71` | UAL2ShieldIdle | pose |
| P67 | `lib_C72` | UAL2FarmPlantSeed | pose |
| P68 | `lib_C73` | UAL2FarmWatering | pose |
| P69 | `lib_C74` | UAL2TreeChopping | pose |
| P70 | `lib_C76` | UAL1CrouchIdle | pose |
| P71 | `lib_C77` | UAL1SittingIdle | pose |
| P72 | `lib_C78` | UAL1SittingTalking | pose |
| P73 | `lib_C79` | UAL1SwimIdle | pose |
| P74 | `lib_C80` | UAL1Driving | pose |
| P75 | `lib_C81` | UAL1FixingKneeling | pose |
| P76 | `lib_C82` | UAL1Push | pose |
| P77 | `lib_C83` | UAL1PickUpTable | pose |
| P78 | `IdleKenneyStand` | KenneySurvivorsIdle | pose |
| P79 | `lib_C122` | RokokoSamuraiDrawSword | pose |
| P80 | `lib_C123` | RokokoBattleTauntsSword | pose |
| P81 | `lib_C130` | KayKitJump | pose |
| P82 | `lib_C131` | KayKitHop | pose |
| P83 | `lib_C132` | KayKitRun | pose |
| P84 | `lib_C133` | KayKitDashFront | pose |
| P85 | `lib_C134` | KayKitAttack1h | pose |
| P86 | `lib_C135` | KayKitAttackCombo | pose |
| P87 | `lib_C136` | KayKitHeavyAttack | pose |
| P88 | `lib_C137` | KayKitBlock | pose |
| P89 | `lib_C138` | KayKitAttackSpinning | pose |
| P90 | `lib_C139` | KayKitWalk | pose |
| P91 | `lib_C140` | KayKitRoll | pose |
| P92 | `lib_C141` | KayKitPickUp | pose |
| P93 | `lib_C142` | KayKitClimbing | pose |
| P94 | `lib_C143` | KayKitThrow | pose |
| P95 | `lib_C146` | UALPunchJab | pose |
| P96 | `lib_C147` | UALPunchCross | pose |
| P97 | `lib_C160` | ShapeweldBashful | pose |
| P98 | `lib_C162` | UALHitChest | pose |
| P99 | `lib_C163` | UALHitHead | pose |
| P100 | `lib_C164` | ShapeweldIdle | pose |
| P101 | `lib_C170` | RocketboxBreatheF01 | pose |
| P102 | `lib_C171` | RocketboxBreatheM01 | pose |
| P103 | `lib_C172` | RocketboxNeutralF01 | pose |
| P104 | `lib_C173` | RocketboxNeutralM01 | pose |
| P105 | `lib_C174` | RocketboxBreatheF02 | pose |
| P106 | `lib_C175` | RocketboxBreatheM02 | pose |
| P107 | `lib_C176` | RocketboxBreatheF03 | pose |
| P108 | `lib_C177` | RocketboxBreatheM03 | pose |
| P109 | `lib_C178` | RocketboxNeutralF02 | pose |
| P110 | `lib_C179` | RocketboxNeutralM02 | pose |
| P111 | `lib_C180` | RocketboxNeutralF03 | pose |
| P112 | `lib_C181` | RocketboxNeutralM03 | pose |
| P113 | `lib_C182` | RocketboxNeutralF04 | pose |
| P114 | `lib_C183` | RocketboxNeutralM04 | pose |
| P115 | `lib_C184` | RocketboxNeutralF05 | pose |
| P116 | `lib_C185` | RocketboxNeutralM05 | pose |
| P117 | `lib_C186` | RocketboxNeutralF06 | pose |
| P118 | `lib_C187` | RocketboxNeutralM06 | pose |
| P119 | `lib_C188` | RocketboxNeutralF07 | pose |
| P120 | `lib_C189` | RocketboxNeutralM07 | pose |
| P121 | `lib_C190` | RocketboxNeutralF08 | pose |
| P122 | `lib_C191` | RocketboxNeutralM08 | pose |
| P123 | `lib_C192` | RocketboxNeutralF09 | pose |
| P124 | `lib_C193` | RocketboxNeutralM09 | pose |
| P125 | `lib_C196` | ShapeweldCatwalkIdle | pose |
| P126 | `Relax` | Relax | pose |
| P127 | `IdleQuaterniusHuman` | IdleQuaterniusHuman | pose |
| P128 | `IdleRpmFStanding001` | IdleRpmFStanding001 | pose |
| P129 | `IdleRpmFVar001` | IdleRpmFVar001 | pose |
| P130 | `IdleRpmFVar002` | IdleRpmFVar002 | pose |
| P131 | `IdleRpmFVar003` | IdleRpmFVar003 | pose |
| P132 | `IdleRpmFVar004` | IdleRpmFVar004 | pose |
| P133 | `IdleMixamoSad` | IdleMixamoSad | pose |
| P134 | `IdleMixamoAgreeing` | MixamoAgreeing (FLOAT) | pose |
| P135 | `IdleMixamoExcited` | MixamoExcited (FLOAT) | pose |
| P136 | `IdleMixamoArmStretch` | MixamoArmStretch (FLOAT) | pose |
| P137 | `IdleInnersceneSam` | IdleInnersceneSam | pose |
| P138 | `IdleInnersceneHarper` | IdleInnersceneHarper | pose |
| P139 | `IdleInnersceneMaya` | IdleInnersceneMaya | pose |
| P140 | `IdleRpmMStanding001` | IdleRpmMStanding001 | pose |
| P141 | `IdleRpmMVar002` | IdleRpmMVar002 | pose |
| P142 | `PlayPunch` | PlayPunch | pose |
| P143 | `YesCheer` | YesCheer | pose |
| P144 | `TaDa` | TaDa | pose |
| P145 | `Bow` | Bow | pose |
| P146 | `StompAngry` | StompAngry | pose |

## Poke-voice library — 14 rows (RETIRED from the stage, J-135; numbers re-confirmed J-137)

| # | clip id | label | gender | rail # |
|---|---|---|---|---|
| V1 | `CMA00480` | Oh | female | 2 |
| V2 | `CMA00560` | Oh | male | 2 |
| V3 | `CMA00483` | Gasp | female | 4 |
| V4 | `CMA00557` | Ah | female | 5 |
| V5 | `CMA00500` | Ow | female | 7 |
| V6 | `CMA00561` | Ow | male | 7 |
| V7 | `CMA00364` | Giggle | female | 9 |
| V8 | `CMA00363` | Um | female | 11 |
| V9 | `CMA00366` | Wow | female | 12 |
| V10 | `CMA00360` | Gasp · Woven | female | 13 |
| V11 | `CMA00353` | Giggle · Light | female | 14 |
| V12 | `CMA00490` | What | female | 15 |
| V13 | `CMA00550` | What | male | 15 |
| V14 | `CMA00495` | Hey | male | 16 |

## How this file is regenerated

```bash
node scripts/gen-rail-numbers.mjs
```

The script runs `apps/web/tests/rail-numbers-doc.test.ts` with
`RAIL_NUMBERS_WRITE=1`, which writes this file from
`renderRailNumbersDoc()`. Without that variable the same test compares the
file byte-for-byte against the code, so a stale table fails CI instead of
lying to the owner.

## Numbering rules

- Positional over the picker’s own canonical order — never over play state,
  the current character or storage. A tap and a reload cannot renumber.
- Pose order: the owner’s nine first, in his order, then dance / martial /
  pose in the picker’s order.
- Voice order: rail takes in rail order, then the 2026-12-02 extras. The
  numbering is gender-independent; the on-screen column hides the rows the
  stage character cannot play.
- Removal rule: **gaps, never renumber.** A deleted row’s number is added to
  `POSE_LIBRARY_RETIRED_NUMBERS` / `VOICE_LIBRARY_RETIRED_NUMBERS` and its
  slot stays empty, so `P40` still means the same clip after `P12` is gone.
