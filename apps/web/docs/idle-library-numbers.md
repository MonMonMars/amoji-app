# Idle library # map (chat SoT)

Source: `apps/web/lib/idle-library.ts`
Also: `apps/web/public/models/anims/IDLE_NUMBERED_MAP.md`
Free-library: `D:\Blender\projects\mon-character\free-library\`

| # | clipId | Cxx | playable | defaultEnabled (legacy) |
|---|--------|-----|----------|---------|
| 1 | IdleBreathCalm | — | yes | ON (legacy) |
| 2 | StandardIdle | — | yes | ON (legacy) |
| 3 | LookAround | C01 | yes | off |
| 13 | lib_C42 | C42 | yes | off (unique LookingAround02; not #3) |
| 4 | lib_C02 | C02 | yes | off |
| 5 | lib_C04 | C04 | yes | off |
| 6 | lib_C11 | C11 | yes | off |
| 7 | lib_C25 | C25 | yes | off |
| 8–14 | Rokoko / Watching | C36–C44 | yes | off |
| 15–23 | Mixamo gestures + Defeat | C53–C64 | yes | off |
| 24 | lib_C65 | C65 | yes | off |
| 25 | lib_C75 | C75 | yes | off |
| 26 | IdleKenneyStand | C84 | yes | off |
| 27–31 | PSX / Squad | C85–C95 | no (gif) | |
| 32 | Relax | — | yes | off |
| 33–36 | IdleNeutral/Sassy/ChinHand/Hug | — | yes | off (never defaults) |
| 37 | IdleKaykitB | — | yes | off |
| 38 | IdleKaykitA | — | yes | off |
| 39 | IdleQuaterniusHuman | — | yes | off |
| 40 | IdleMixamoBreathing | C16 | yes | off (planted r280) |
| 41 | IdleMixamoHappy | C18 | yes | off (planted r280) |
| 50 | IdleMixamoStanding | C15 | yes | off (planted r280) |
| 126 | IdleMixamoIdle | C14 | yes | off (planted r280) |
| 127 | lib_C156 | C156 | yes | off (Shapeweld r282 · picker-only, NOT on curated rail) |
| 128 | lib_C157 | C157 | yes | off (Shapeweld r282 · picker-only, NOT on curated rail) |
| 129 | lib_C158 | C158 | yes | off (Shapeweld r282 · picker-only, NOT on curated rail) |
| 130 | lib_C159 | C159 | yes | off (Shapeweld r282 · picker-only, NOT on curated rail) |
| 131 | lib_C160 | C160 | yes | off (Shapeweld r282 · picker-only, NOT on curated rail) |
| 132 | lib_C164 | C164 | yes | off (Shapeweld r282 · picker-only, NOT on curated rail; feet-planted C16/C18 alternative) |
| 133 | lib_C165 | C165 | yes | off (Shapeweld r282 · picker-only, NOT on curated rail; feet-planted C16/C18 alternative) |
| 134 | lib_C196 | C196 | yes | off (Shapeweld 2026-12-02 · CatwalkIdle, in-place **walk loop, feet free** · picker-only, NOT on curated rail) |

Chat: `IdlePickRails` — curated rail **#1..39** (not full library #) plus **owner 採用 off-rail rows** C14/C15 (dashed buttons under the grid, never renumbered onto the rail). Tap a rail `#` / owner `C##` to pin; right-click/long-press toggles ON/OFF (`amoji.idleEnabled.v6`, migrates legacy library #). Off-rail owner toggles persist in `amoji.idleOwnerOff.v1` (empty/absent = ON).
**Rail state is authoritative (r281):** rail 3 OFF ⇒ C16 `IdleMixamoBreathing` is not re-added from the owner 採用 list; rails 22+23 OFF ⇒ C18 `IdleMixamoHappy` is not re-added. C14 (#126) and C15 (#50) stay enabled by default because they have no curated rail row.
**In-chat rails (r2026-11-30):** `components/ChatIdlePokeRails.tsx` lists every owner 採用 clip by C-code plus the seven Shapeweld rows C156–C160/C164/C165 as small numbered chips down the **left** edge of `/chat` (one per row), with `↺` at the top to clear the pin. The old r282 bottom sheet is deleted — it covered the character. Tap = pin (live swap, persists in `amoji.idlePick.v6`), **Auto rotation** = clear pin. The **right** rail is poke voice (numbers 1–9 = head/side/front × three lines). Shapeweld rows are rail-only — `CHAT_IDLE_CURATED` stays 39 rows.
Feet: all idle loads use `rebaseClipHips` + `pinPlantedClipTracks`.

| 55–56 | lib_C05/C06 | C05–C06 KayKit Wave/Cheer | yes | off |
| 57 | lib_C12 | C12 UAL2Yes | yes | off |
| 58 | lib_C45 | C45 UAL2No (Flash IdleUAL2No alias) | yes | off |
| 59 | IdleUAL2Phone | C161 | yes | off |
| 60 | lib_C46 | C46 Lantern | yes | off |

| 61 | lib_C07 | C07 | yes | off |
| 62 | lib_C08 | C08 | yes | off |
| 63 | lib_C13 | C13 | yes | off |
| 64–86 | UAL2/UAL1 leftovers | C47–C83 | yes | off |
| 87–89 | Rokoko Hype/DJ/DJ02 | C116–C128 | yes | off |
| 90 | IdleInnersceneSam | — | yes | off |
| 91 | IdleInnersceneHarper | — | yes | off |
| 92 | IdleInnersceneMaya | — | yes | off |
| 93 | IdleRpmMStanding001 | — | yes | off |
| 94 | IdleRpmMVar001 | — | yes | off |
| 95 | IdleRpmMVar002 | — | yes | off |
| 96 | IdleRpmMArmStanding001 | — | no | off (anim-only GLB) |
| 97 | IdleGodotTPSPlayer | — | yes | off |
| 98 | IdleRpmMStanding002 | — | yes | off |

Batch4 remap: research #61–80 → picker #90+ after PR#64 rails #61–89. VERIFY #99–103 unwired.
| 99 | lib_C09 | C09 KayKitDance | yes | off |
| 100 | lib_C60 | C60 JazzDancing | yes | off |
| 101 | lib_C111 | C111 DoTheRobot | yes | off |
| 102 | lib_C112 | C112 GentleSway | yes | off |
| 103 | lib_C113 | C113 DancingMedium | yes | off |
| 104 | lib_C114 | C114 DancingParty | yes | off |
| 105 | lib_C118 | C118 ClubDancer01 | yes | off (dance; re-converted 2026-12-05, feet FREE) |
| 106 | lib_C119 | C119 ClubDancer02 | yes | off (dance; re-converted 2026-12-05, feet FREE) |
| 107 | lib_C124 | C124 ClubDancer05 | yes | off |
| 108 | PlayPunch | -- | yes | off |
| 109 | YesCheer | -- | yes | off |
| 110 | TaDa | -- | yes | off |
| 111 | Bow | -- | yes | off |
| 112 | StompAngry | -- | yes | off |

PR4 action/dance: unused local VRMAs onto rails #99+ (after Batch4 #90-98). No convert. Kungfu C120+ FBX-only deferred. Jump/Spin/Bounce skipped (float/locomotion). Interim-remote C03/C61/C62/C110 (no local VRMA) deferred. Float-feet / gif-only / already-wired Cxx skipped.

| 113 | lib_C120 | C120 | yes | off |
| 114 | lib_C121 | C121 | yes | off |
| 115 | lib_C122 | C122 | yes | off |
| 116 | lib_C123 | C123 | yes | off |
| 117 | lib_C146 | C146 | yes | off |
| 118 | lib_C147 | C147 | yes | off |

PR5 kungfu: FBX→VRMA convert for planted martial clips onto rails **#113-118** (after PR4 #99-112 @ 2aa3e3b). Defaults stay **#1+#2**. No voice/LLM/stories.
**Skipped:** KayKit C134–C138 (6-bone Body/Head/arm* puppet — not VRM humanoid after inspect+retry); jump/locomotion/pose C130–C133/C139–C143; non-kungfu dance leftovers C125–C129/C144–C145.

KayKit gap + UAL1 poke reactions (2026-12-02): the 16 clips PR5 skipped, converted
in one batch onto **#135–150** (after the Shapeweld block at #133; nothing renumbered).
Routes: 14 KayKit 6-bone puppet clips -> Mixamo-humanoid retarget (same as #99 C09 / #5 C04);
C162/C163 Quaternius UAL1 DEF rig -> direct export (same as C146/C147). Both packs CC0.
Feet freed for run/walk/dash/jump/hop (`FREE_STEP_CLIP_IDS` in `lib/vrm/plant-feet.ts`);
kungfu, pose and poke-touch clips stay planted. Library-only — not on the curated rail.

| 135 | lib_C134 | C134 Attack1h | yes | off |
| 136 | lib_C135 | C135 AttackCombo | yes | off |
| 137 | lib_C136 | C136 HeavyAttack | yes | off |
| 138 | lib_C137 | C137 Block | yes | off |
| 139 | lib_C138 | C138 AttackSpinning | yes | off |
| 140 | lib_C140 | C140 Roll | yes | off |
| 141 | lib_C141 | C141 PickUp | yes | off |
| 142 | lib_C142 | C142 Climbing | yes | off |
| 143 | lib_C143 | C143 Throw | yes | off |
| 144 | lib_C132 | C132 Run | yes | off (feet freed) |
| 145 | lib_C133 | C133 DashFront | yes | off (feet freed) |
| 146 | lib_C139 | C139 Walk | yes | off (feet freed) |
| 147 | lib_C130 | C130 Jump | yes | off (feet freed) |
| 148 | lib_C131 | C131 Hop | yes | off (feet freed) |
| 149 | lib_C162 | C162 UALHitChest | yes | off |
| 150 | lib_C163 | C163 UALHitHead | yes | off |

## Microsoft Rocketbox standing idles — #151–174 (2026-12-02)

MIT © 2020 Microsoft (not CC0). Sidecar `anims/LICENSE-SOURCE-Microsoft-Rocketbox.txt`.
Breathe clips opt out of `idle-amplitude.ts` dampening (`IDLE_UNDAMPED_CLIP_IDS`) because
their authored motion is 0.2-1.0 deg and the 0.38 body scale flattened it.

| # | clipId | Cxx | playable | notes |
|---|--------|-----|----------|-------|
| 151 | lib_C170 | C170 RocketboxBreatheF01 | yes | off (breathe; dampening bypassed) |
| 152 | lib_C171 | C171 RocketboxBreatheM01 | yes | off (breathe; dampening bypassed) |
| 153 | lib_C172 | C172 RocketboxNeutralF01 | yes | off (planted) |
| 154 | lib_C173 | C173 RocketboxNeutralM01 | yes | off (planted) |
| 155 | lib_C174 | C174 RocketboxBreatheF02 | yes | off (breathe; dampening bypassed) |
| 156 | lib_C175 | C175 RocketboxBreatheM02 | yes | off (breathe; dampening bypassed) |
| 157 | lib_C176 | C176 RocketboxBreatheF03 | yes | off (breathe; dampening bypassed) |
| 158 | lib_C177 | C177 RocketboxBreatheM03 | yes | off (breathe; dampening bypassed) |
| 159 | lib_C178 | C178 RocketboxNeutralF02 | yes | off (planted) |
| 160 | lib_C179 | C179 RocketboxNeutralM02 | yes | off (planted) |
| 161 | lib_C180 | C180 RocketboxNeutralF03 | yes | off (planted) |
| 162 | lib_C181 | C181 RocketboxNeutralM03 | yes | off (planted) |
| 163 | lib_C182 | C182 RocketboxNeutralF04 | yes | off (planted) |
| 164 | lib_C183 | C183 RocketboxNeutralM04 | yes | off (planted) |
| 165 | lib_C184 | C184 RocketboxNeutralF05 | yes | off (planted) |
| 166 | lib_C185 | C185 RocketboxNeutralM05 | yes | off (planted) |
| 167 | lib_C186 | C186 RocketboxNeutralF06 | yes | off (planted (0.4 cm ankle lift)) |
| 168 | lib_C187 | C187 RocketboxNeutralM06 | yes | off (planted (4.9 cm lift, slide pinned)) |
| 169 | lib_C188 | C188 RocketboxNeutralF07 | yes | off (**feet freed** (25.4 cm step)) |
| 170 | lib_C189 | C189 RocketboxNeutralM07 | yes | off (planted) |
| 171 | lib_C190 | C190 RocketboxNeutralF08 | yes | off (planted) |
| 172 | lib_C191 | C191 RocketboxNeutralM08 | yes | off (**feet freed** (15.3 cm step)) |
| 173 | lib_C192 | C192 RocketboxNeutralF09 | yes | off (planted) |
| 174 | lib_C193 | C193 RocketboxNeutralM09 | yes | off (planted) |

## Rokoko dance B-sides — #175–178 (r2026-12-02.361)

`DANCE_CLIP_SOURCES` status `local`; not mapped in `performance-motion.ts` and no
curated-rail row (a drink-in-hand or sitting pose is look-specific, so it must not
hijack soft-ballad/party). All four free hips/legs in `lib/vrm/plant-feet.ts`.

| # | clipId | Cxx | playable | notes |
|---|--------|-----|----------|-------|
| 175 | lib_C115 | C115 RokokoDancingWithDrink | yes | off (picker-only, NOT auto-selected) |
| 176 | lib_C129 | C129 RokokoBouncer02 | yes | off (picker-only, NOT auto-selected) |
| 177 | lib_C144 | C144 RokokoClubDancer03Sitting | yes | off (**sitting** club dance, feet FREE not planted) |
| 178 | lib_C145 | C145 RokokoDrinkLeftHand | yes | off (picker-only, NOT auto-selected) |

## Owner picks 2026-12-05 — #179–180

`DANCE_CLIP_SOURCES` status `local`; no `performance-motion.ts` mapping and no
curated-rail row. Both are standing dances and free hips/legs in
`lib/vrm/plant-feet.ts`.

| # | clipId | Cxx | playable | notes |
|---|--------|-----|----------|-------|
| 179 | lib_C197 | C197 RokokoClubDancer04Back | yes | off (gallery C125; app C125 is 3dchat BreakdanceFootwork1); feet FREE |
| 180 | lib_C198 | C198 UAL1DanceLoop | yes | off (gallery C03; app C03 is hipHopDance); feet FREE |
