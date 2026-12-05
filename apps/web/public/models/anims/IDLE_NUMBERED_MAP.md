# Idle numbered map (# → name → clipId → playable)

Source of truth: `apps/web/lib/idle-library.ts`. Chat says "use #N".
Runtime default: curated rail **#10 IdleInnersceneSam** (`defaultCuratedRailNums()`); owner ship-set enables rails **#4/#5/#10** and owner 採用 off-rail clips **C14 IdleMixamoIdle (#126)** + **C15 IdleMixamoStanding (#50)**. `defaultEnabled` on library rows is legacy metadata, not the live rotation.

| # | name | clipId | Cxx | playable | notes |
|---|------|--------|-----|----------|-------|
| 1 | IdleBreathCalm | IdleBreathCalm | — | yes | default ON |
| 2 | StandardIdle | StandardIdle | — | yes | default ON |
| 3 | RokokoEverydayIdles | LookAround | C01 | yes | LookingAround (unique) |
| 4 | Idle_Loop | lib_C02 | C02 | yes | Quaternius UAL Idle_Loop (#54) |
| 5 | KayKitIdle | lib_C04 | C04 | yes | KayKit retarget (#53) |
| 6 | UAL2FoldArms | lib_C11 | C11 | yes | Quaternius UAL2 FoldArms (#54) |
| 7 | Bored | lib_C25 | C25 | yes | Mixamo (#53) |
| 8 | RokokoArguing | lib_C36 | C36 | yes | Rokoko (#53) |
| 9 | RokokoChatting | lib_C37 | C37 | yes | Rokoko (#53) |
| 10 | RokokoChatting02 | lib_C38 | C38 | yes | Rokoko (#53) |
| 11 | RokokoConversation | lib_C39 | C39 | yes | Rokoko (#53) |
| 12 | RokokoListeningToMusic | lib_C41 | C41 | yes | Rokoko (#53) |
| 13 | RokokoLookingAround02 | lib_C42 | C42 | yes | unique LookingAround02 VRMA |
| 14 | RokokoWatchingSomething | lib_C44 | C44 | yes | Rokoko (#53) |
| 15 | StandingGreeting | HelloWave | C53 | yes | |
| 16 | Shrugging | Shrug | C54 | yes | |
| 17 | Yawn | Sleepy | C55 | yes | |
| 18 | Thinking | Thinking | C56 | yes | |
| 19 | NervouslyLookAround | lib_C57 | C57 | yes | Mixamo (#53) |
| 20 | StandingThumbsUp | ThumbsUp | C58 | yes | |
| 21 | StandingClap | Clapping | C59 | yes | |
| 22 | VictoryIdle | Cheer | C63 | yes | |
| 23 | DefeatIdle | lib_C64 | C64 | yes | Mixamo (#53) |
| 24 | UAL1Talking | lib_C65 | C65 | yes | Quaternius Idle_Talking_Loop (#54) |
| 25 | UAL2NinjaIdle | lib_C75 | C75 | yes | Quaternius NinjaJump_Idle (#54) |
| 26 | KenneySurvivorsIdle | IdleKenneyStand | C84 | yes | Kenney Survivors FBX (#54) |
| 27 | PSXOfficeIdle | lib_C85 | C85 | no | gif-only |
| 28 | PSXOfficeTalk | lib_C87 | C87 | no | gif-only |
| 29 | PSXSurvivorIdle | lib_C90 | C90 | no | gif-only |
| 30 | PSXSurvivorTalk | lib_C92 | C92 | no | gif-only |
| 31 | SquadIdle | lib_C95 | C95 | no | gif-only |
| 32 | Relax | Relax | — | yes | off by default |
| 33 | IdleNeutral | IdleNeutral | — | yes | off (head-down) |
| 34 | IdleSassy | IdleSassy | — | yes | off (arms-into-torso) |
| 35 | IdleChinHand | IdleChinHand | — | yes | off (arms-into-torso) |
| 36 | IdleHug | IdleHug | — | yes | off (arms-into-torso) |
| 37 | IdleKaykitB | IdleKaykitB | — | yes | KayKit Rig_Medium Idle_B retarget (#54) |
| 38 | IdleKaykitA | IdleKaykitA | — | yes | KayKit Rig_Medium Idle_A retarget (#54) |
| 39 | IdleQuaterniusHuman | IdleQuaterniusHuman | — | yes | Quaternius AnimatedHuman Idle (#54) |
| 40 | IdleMixamoBreathing | IdleMixamoBreathing | C16 | yes | Mixamo BreathingIdle, planted r280 |
| 41 | IdleMixamoHappy | IdleMixamoHappy | C18 | yes | Mixamo HappyIdle, planted r280 |
| 50 | IdleMixamoStanding | IdleMixamoStanding | C15 | yes | Mixamo StandingIdle, planted r280 · owner 採用 off-rail toggle |
| 126 | IdleMixamoIdle | IdleMixamoIdle | C14 | yes | Mixamo Idle, planted r280 · owner 採用 off-rail toggle |
| 127 | ShapeweldSamba | lib_C156 | C156 | yes | Shapeweld Samba, r282 · picker-only, NOT on curated rail |
| 128 | ShapeweldWaveDance | lib_C157 | C157 | yes | Shapeweld WaveDance, r282 · picker-only, NOT on curated rail |
| 129 | ShapeweldUprock | lib_C158 | C158 | yes | Shapeweld Uprock, r282 · picker-only, NOT on curated rail |
| 130 | ShapeweldBreakdance | lib_C159 | C159 | yes | Shapeweld Breakdance, r282 · picker-only, NOT on curated rail |
| 131 | ShapeweldBashful | lib_C160 | C160 | yes | Shapeweld Bashful, planted, r282 · picker-only |
| 132 | ShapeweldIdle | lib_C164 | C164 | yes | Shapeweld Idle, **feet planted**, r282 · C16/C18 alternative; picker-only |
| 133 | ShapeweldHappyIdle | lib_C165 | C165 | yes | Shapeweld HappyIdle, **feet planted**, r282 · C16/C18 alternative; picker-only |
| 134 | ShapeweldCatwalkIdle | lib_C196 | C196 | yes | Shapeweld CatwalkIdle, **in-place walk loop, feet free** · source file `C161_…` and gallery C161 already taken (repo: retired IdleUAL2Phone) · picker-only |

## In-chat idle picker (r282)

`components/ChatIdlePokeRails.tsx` — small numbered chips in the **left** side margin of the chat room (one per row), no sheet. Every chip pins its C-code (`C14`, `C15`, `C16`, `C18`, `C156`…) with an immediate live swap; `↺` at the top clears the pin and resumes **Auto rotation**. Pins persist per companion in `amoji.idlePick.v6`. C164/C165 are labelled as the feet-planted alternatives to floating Mixamo C16/C18. The seven Shapeweld rows are **rail-only** and never join `CHAT_IDLE_CURATED` (still 39 rows) — no promotion, so C16/C18 calm/sing authority is untouched. The **right** rail is poke voice (1–9, see `lib/poke-speech.ts`).

## Chat rail vs owner 採用 (r281)

- C16 (#40) sits on curated rail **#3**; C18 (#41) sits on **#22 and #23**. Rail OFF is authoritative — the owner 採用 `idleClipIds` list no longer re-adds them.
- C14 (#126) and C15 (#50) have **no curated rail row**; they appear as dashed owner toggle rows in `IdlePickRails` and default ON (`amoji.idleOwnerOff.v1` stores only the switched-off ids).

## Skipped / deferred

- PSX / Squad (#27–31): gif-only, no FBX→VRMA.
- Float-feet gallery rows C10, C17, C19–C24, C26–C35: not in IDLE_LIBRARY planted list.
- C14/C15/C16/C18 planted and wired r280 (Idle / StandingIdle / BreathingIdle / HappyIdle).

| 55 | lib_C05 | C05 | KayKitWave | yes | off |
| 56 | lib_C06 | C06 | KayKitCheer | yes | off |
| 57 | lib_C12 | C12 | UAL2Yes | yes | off |
| 58 | lib_C45 | C45 | UAL2No (=Flash IdleUAL2No) | yes | off |
| 59 | IdleUAL2Phone | C161 | Idle_TalkingPhone_Loop | yes | off |
| 60 | lib_C46 | C46 | UAL2Lantern (=Flash IdleUAL2Lantern) | yes | off |

| 61 | KayKitLayingDownIdle | lib_C07 | C07 | yes | PR#64 gallery leftovers |
| 62 | KayKitInteract | lib_C08 | C08 | yes | |
| 63 | UAL2Consume | lib_C13 | C13 | yes | |
| 64 | UAL2RailLoop | lib_C47 | C47 | yes | |
| 65 | UAL2RailCall | lib_C48 | C48 | yes | |
| 66 | UAL2ChestOpen | lib_C49 | C49 | yes | |
| 67 | UAL2ZombieIdle | lib_C50 | C50 | yes | |
| 68 | UAL2ZombieScratch | lib_C51 | C51 | yes | |
| 69 | UAL2FarmHarvest | lib_C52 | C52 | yes | |
| 70 | UAL2ShieldIdle | lib_C71 | C71 | yes | |
| 71 | UAL2FarmPlantSeed | lib_C72 | C72 | yes | |
| 72 | UAL2FarmWatering | lib_C73 | C73 | yes | |
| 73 | UAL2TreeChopping | lib_C74 | C74 | yes | |
| 74 | UAL1Torch | lib_C66 | C66 | yes | |
| 75 | UAL1PistolIdle | lib_C67 | C67 | yes | |
| 76 | UAL1SwordIdle | lib_C68 | C68 | yes | |
| 77 | UAL1SpellIdle | lib_C69 | C69 | yes | |
| 78 | UAL1Interact | lib_C70 | C70 | yes | |
| 79 | UAL1CrouchIdle | lib_C76 | C76 | yes | |
| 80 | UAL1SittingIdle | lib_C77 | C77 | yes | |
| 81 | UAL1SittingTalking | lib_C78 | C78 | yes | |
| 82 | UAL1SwimIdle | lib_C79 | C79 | yes | |
| 83 | UAL1Driving | lib_C80 | C80 | yes | |
| 84 | UAL1FixingKneeling | lib_C81 | C81 | yes | |
| 85 | UAL1Push | lib_C82 | C82 | yes | |
| 86 | UAL1PickUpTable | lib_C83 | C83 | yes | |
| 87 | RokokoHypeMan | lib_C116 | C116 | yes | |
| 88 | RokokoDJ | lib_C117 | C117 | yes | |
| 89 | RokokoDJ02 | lib_C128 | C128 | yes | |
| 90 | IdleInnersceneSam | IdleInnersceneSam | — | yes | Batch4 remap (research #61→90); CC0 |
| 91 | IdleInnersceneHarper | IdleInnersceneHarper | — | yes | Batch4; CC0 |
| 92 | IdleInnersceneMaya | IdleInnersceneMaya | — | yes | Batch4; CC0 |
| 93 | IdleRpmMStanding001 | IdleRpmMStanding001 | — | yes | Batch4 RPM M |
| 94 | IdleRpmMVar001 | IdleRpmMVar001 | — | yes | Batch4 RPM M |
| 95 | IdleRpmMVar002 | IdleRpmMVar002 | — | yes | Batch4 RPM M |
| 96 | IdleRpmMArmStanding001 | IdleRpmMArmStanding001 | — | no | anim-only GLB; skipped (near-dupe #93) |
| 97 | IdleGodotTPSPlayer | IdleGodotTPSPlayer | — | yes | MIT TPS Idle-cycle; ≠ #58 |
| 98 | IdleRpmMStanding002 | IdleRpmMStanding002 | — | yes | Batch4 RPM M longer |

## Batch4 remap (2026-11-01 Asia/Hong_Kong)

Research pack claimed #61–80; PR #64 already shipped rails #61–89 @ c77df56. Remapped convert to picker **#90+**. Defaults stay **#1+#2**.
**Skipped:** MixamoLookingAround (≈#3/#13), UAL2FoldArms (already #6), pointer-only QuaterniusWomen/GodotRetarget/CMU/KinemIQ.
**VERIFY/float-risk unwired:** #99–103 (NervousLook/Bored/Yawn near-dupes of #19/#7/#17; Rokoko LookingAround FLOAT-RISK).

| 99 | KayKitDance | lib_C09 | C09 | yes | PR4 action/dance unused VRMA |
| 100 | JazzDancing | lib_C60 | C60 | yes | Mixamo dance |
| 101 | RokokoDoTheRobot | lib_C111 | C111 | yes | Rokoko dance |
| 102 | RokokoGentleSway | lib_C112 | C112 | yes | |
| 103 | RokokoDancingMedium | lib_C113 | C113 | yes | |
| 104 | RokokoDancingParty | lib_C114 | C114 | yes | |
| 105 | RokokoClubDancer01 | lib_C118 | C118 | yes | dance; feet freed · re-converted 2026-12-05 with the measured Sam map |
| 106 | RokokoClubDancer02 | lib_C119 | C119 | yes | dance; feet freed · re-converted 2026-12-05 with the measured Sam map |
| 107 | RokokoClubDancer05 | lib_C124 | C124 | yes | |
| 108 | PlayPunch | PlayPunch | -- | yes | app action VRMA |
| 109 | YesCheer | YesCheer | -- | yes | |
| 110 | TaDa | TaDa | -- | yes | |
| 111 | Bow | Bow | -- | yes | |
| 112 | StompAngry | StompAngry | -- | yes | |

## PR4 action/dance (2026-11-01 Asia/Hong_Kong)

Unused playable VRMAs already under `models/anims/` wired to picker **#99-112** (Batch4 left VERIFY research #99-103 unwired; free nums start at #99 after main #98).
Defaults stay **#1+#2**. No voice/LLM/stories.
**Skipped:** float-feet C10/C17/C19-24/C26-35 (C14/C15/C16/C18 planted r280); gif-only; already-wired C116/C117/C128; #13 LookAround; BreathCalm tilt; Jump/Spin/Bounce (float/locomotion); kungfu C120-C147 FBX without VRMA (no convert this PR); interim-remote dance C03/C61/C62/C110 (no local VRMA); emotion-only named VRMAs (Angry/Cry/...).

| 113 | RokokoMartialArtsKata | lib_C120 | C120 | yes | PR5 kungfu convert (mixamo synth hips) |
| 114 | RokokoThaiChiTake | lib_C121 | C121 | yes | Rokoko hips map |
| 115 | RokokoSamuraiDrawSword | lib_C122 | C122 | yes | mixamo synth hips |
| 116 | RokokoBattleTauntsSword | lib_C123 | C123 | yes | mixamo synth hips |
| 117 | UALPunchJab | lib_C146 | C146 | yes | UAL1 DEF |
| 118 | UALPunchCross | lib_C147 | C147 | yes | UAL1 DEF |

## PR5 kungfu (2026-11-01 Asia/Hong_Kong)

Convert unused kungfu gallery FBX → VRMA; wire picker **#113-118** after PR4 #99-112 on main.
Defaults stay **#1+#2**. No voice/LLM/stories.
**Skipped:** KayKit Attack/Block C134–C138 (6-bone puppet, not humanoid); float/locomotion Jump/Hop/Run/Dash/Walk/Roll/Climb; dance C125–C129/C144–C145 (out of kungfu scope / already deferred).

## KayKit gap + UAL1 poke reactions (2026-12-02 Asia/Hong_Kong)

Converted the 16 C-coded motion clips the free library had only as GIF/FBX
previews (the rows PR5 explicitly skipped). Numbers continue after the
Shapeweld block at **#133**, so nothing is renumbered.

Two routes, both already proven in this repo — the 14 KayKit clips are the same
6-bone Body/Head/arm*/handSlot* puppet as #99 C09 / #5 C04 and go through the
Mixamo-humanoid retarget (`kaykit_retarget_to_vrma.py` route, now with the
vertical axis fixed); C162/C163 are Quaternius UAL1 DEF-rig clips exported
direct (`fbx_to_vrma_research_def` route, as C146/C147). Both packs are CC0.

| # | name | clipId | Cxx | playable | notes |
|---|------|--------|-----|----------|-------|
| 135 | KayKitAttack1h | lib_C134 | C134 | yes | kungfu; planted |
| 136 | KayKitAttackCombo | lib_C135 | C135 | yes | kungfu; planted |
| 137 | KayKitHeavyAttack | lib_C136 | C136 | yes | kungfu; planted |
| 138 | KayKitBlock | lib_C137 | C137 | yes | kungfu; planted |
| 139 | KayKitAttackSpinning | lib_C138 | C138 | yes | kungfu; planted (torso twist only) |
| 140 | KayKitRoll | lib_C140 | C140 | yes | pose; planted — weakest of the batch, eyeball it |
| 141 | KayKitPickUp | lib_C141 | C141 | yes | pose; planted |
| 142 | KayKitClimbing | lib_C142 | C142 | yes | pose; planted |
| 143 | KayKitThrow | lib_C143 | C143 | yes | pose; planted |
| 144 | KayKitRun | lib_C132 | C132 | yes | locomotion; feet freed |
| 145 | KayKitDashFront | lib_C133 | C133 | yes | locomotion; feet freed |
| 146 | KayKitWalk | lib_C139 | C139 | yes | locomotion; feet freed |
| 147 | KayKitJump | lib_C130 | C130 | yes | jump; feet freed, hips rise 42 % of hip height |
| 148 | KayKitHop | lib_C131 | C131 | yes | jump; feet freed, hips rise 30 % |
| 149 | UALHitChest | lib_C162 | C162 | yes | Quaternius UAL1 poke-touch; planted |
| 150 | UALHitHead | lib_C163 | C163 | yes | Quaternius UAL1 poke-touch; planted |

Library-only rows, like the Shapeweld block: they are NOT added to the curated
9–12 chip rail (anti-promotion rule), and nothing was added to
`performance-motion.ts` / `DANCE_CLIP_SOURCES` because none of these is a
song-dance body.

## Microsoft Rocketbox standing idles (2026-12-02 Asia/Hong_Kong)

Twenty-four standing idles from **Microsoft Rocketbox** (`Assets/Animations/
all_animations_max_motextr_static`), MIT License © 2020 Microsoft — not CC0.
Sidecar: `anims/LICENSE-SOURCE-Microsoft-Rocketbox.txt`. Converted headless in
Blender (`blender/fbx_to_vrma_idle.py`) from the 3ds Max Biped rigs
(`Bip01 *`, 121 bones); automatic humanoid guessing dropped the neck, so the
Biped bone map is explicit and `filter_by_human_bone_hierarchy` is off. All 24
ship 54 humanoid tracks and rest hips 0.895-0.919 m (positive scale vs
`seed-san.vrm`), verified before wiring.

Numbers continue after the KayKit/UAL block at **#150**, so nothing is
renumbered.

**Feet:** measured on the *shipped* VRMA through the production path (hips
rebase + clip factory, sampled every 0.1 s against `seed-san.vrm`), the ankle
stays within 0.0-7.3 cm of its rest height for 22 clips — a weight shift, so
they ship `planted: true` and one shared ground contact pins the slide instead
of freezing a step. Only two lift the sole for real and are allowlisted in
`clipFreesFeet` (`ROCKETBOX_STEP_CLIP_IDS`): C188 (25.4 cm lift, 0.95 m travel)
and C191 (15.3 cm lift, 0.72 m travel).

| # | name | clipId | Cxx | playable | notes |
|---|------|--------|-----|----------|-------|
| 151 | RocketboxBreatheF01 | lib_C170 | C170 | yes | breathe; dampening bypassed (authored 0.2-1.0 deg) |
| 152 | RocketboxBreatheM01 | lib_C171 | C171 | yes | breathe; dampening bypassed |
| 153 | RocketboxNeutralF01 | lib_C172 | C172 | yes | planted |
| 154 | RocketboxNeutralM01 | lib_C173 | C173 | yes | planted |
| 155 | RocketboxBreatheF02 | lib_C174 | C174 | yes | breathe; dampening bypassed |
| 156 | RocketboxBreatheM02 | lib_C175 | C175 | yes | breathe; dampening bypassed |
| 157 | RocketboxBreatheF03 | lib_C176 | C176 | yes | breathe; dampening bypassed |
| 158 | RocketboxBreatheM03 | lib_C177 | C177 | yes | breathe; dampening bypassed |
| 159 | RocketboxNeutralF02 | lib_C178 | C178 | yes | planted |
| 160 | RocketboxNeutralM02 | lib_C179 | C179 | yes | planted |
| 161 | RocketboxNeutralF03 | lib_C180 | C180 | yes | planted |
| 162 | RocketboxNeutralM03 | lib_C181 | C181 | yes | planted |
| 163 | RocketboxNeutralF04 | lib_C182 | C182 | yes | planted |
| 164 | RocketboxNeutralM04 | lib_C183 | C183 | yes | planted |
| 165 | RocketboxNeutralF05 | lib_C184 | C184 | yes | planted |
| 166 | RocketboxNeutralM05 | lib_C185 | C185 | yes | planted |
| 167 | RocketboxNeutralF06 | lib_C186 | C186 | yes | planted (ankle lift 0.4 cm; pins the weight shift) |
| 168 | RocketboxNeutralM06 | lib_C187 | C187 | yes | planted (ankle lift 4.9 cm, horizontal slide pinned) |
| 169 | RocketboxNeutralF07 | lib_C188 | C188 | yes | **feet freed** — ankle lift 25.4 cm, 0.95 m step |
| 170 | RocketboxNeutralM07 | lib_C189 | C189 | yes | planted |
| 171 | RocketboxNeutralF08 | lib_C190 | C190 | yes | planted |
| 172 | RocketboxNeutralM08 | lib_C191 | C191 | yes | **feet freed** — ankle lift 15.3 cm, 0.72 m step |
| 173 | RocketboxNeutralF09 | lib_C192 | C192 | yes | planted |
| 174 | RocketboxNeutralM09 | lib_C193 | C193 | yes | planted |
| 175 | RokokoDancingWithDrink | lib_C115 | C115 | yes | Rokoko dance, drink in hand, r361 · picker-only, NOT auto-selected |
| 176 | RokokoBouncer02 | lib_C129 | C129 | yes | Rokoko club bouncer 02, r361 · picker-only, NOT auto-selected |
| 177 | RokokoClubDancer03Sitting | lib_C144 | C144 | yes | Rokoko **sitting** club dance, r361 · picker-only, NOT auto-selected |
| 178 | RokokoDrinkLeftHand | lib_C145 | C145 | yes | Rokoko dance, drink in left hand, r361 · picker-only, NOT auto-selected |
| 179 | RokokoClubDancer04Back | lib_C197 | C197 | yes | Rokoko club dance (gallery C125), r2026-12-05 · picker-only, feet freed |
| 180 | UAL1DanceLoop | lib_C198 | C198 | yes | Quaternius UAL1 Dance_Loop (gallery C03), r2026-12-05 · picker-only, feet freed |

## Owner picks 2026-12-05 (C118/C119 re-convert + C197/C198)

- **C118 ClubDancer01 (#105)** and **C119 ClubDancer02 (#106)** already existed
  but were `retired: true` because the r320 auto-assign emitted the shifted
  16-node Sam map (`head<-Neck`, `upperArm<-Shoulder`, `lowerArm<-Arm`,
  `hand<-ForeArm`). Re-converted with the measured 23-node chain
  (`Hips -> Spine1..Spine3 -> Neck -> Head`, `Shoulder -> Arm -> ForeArm ->
  Hand`, `Thigh -> Shin -> Foot -> Toe`) via
  `fbx_to_vrma_owner_2026_12_05.py`, and un-retired. 21 humanoid quaternion
  tracks, rest hips Y 0.939969 (healthy positive), no scale repair.
- **C197 ClubDancer04Back** is the free-library gallery's C125; the app's
  `lib_C125` is the vendored 3dchat BreakdanceFootwork1, so it takes the next
  free catalogue id. **C198 Dance_Loop** is the gallery's C03; the app's
  `lib_C03` is hipHopDance, same collision rule.
- Both new clips are standing dances, so `planted: false` and both are in
  `DANCE_LEG_CLIP_IDS`. Measured hips on seed-san: C197 median 0.7448 (rest
  0.7956), min 0.6624, max 0.8636; C198 median 0.7711, min 0.7332,
  max 0.7907. Neither is seated, so no `SEATED_PERF_CLIP_IDS` entry.
- Library-only rows: not on the curated chip rail and not mapped in
  `performance-motion.ts`. `DANCE_CLIP_SOURCES` marks them `local` so a pin
  can load them as dance bodies.

Library-only rows, like the Shapeweld and KayKit blocks: not on the curated
chip rail, not in `performance-motion.ts` / `DANCE_CLIP_SOURCES`.
