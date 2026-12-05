# Deferred dance / perform VRMA (FBX to VRMA)

Path B follow-up after #50/#51. Preferred clip ids are lib_C### under
`apps/web/public/models/anims/`. Plant-feet runtime already pins hips/feet
for every loaded clip that does not free feet. Local models/anims/lib_C*.vrma
always wins over interim remotes (dancePerfClipSources).

## Shipped (local FBX->VRMA on DESKTOP)

### #51 ??direct Mixamo/Rokoko humanoid convert

Converted with Blender 5.2 + VRM Addon `bl_ext.user_default.vrm` 4.10.2
(`D:\Blender\projects\mon-character\free-library\fbx_to_vrma.py`):

| Id | Name | File | Source FBX |
|---|---|---|---|
| C112 | GentleSway | anims/lib_C112.vrma | dance/rokoko/C112_Rokoko_GentleSway.fbx |
| C113 | DancingMedium | anims/lib_C113.vrma | dance/rokoko/C113_Rokoko_DancingMedium.fbx |
| C114 | DancingParty | anims/lib_C114.vrma | dance/rokoko/C114_Rokoko_DancingParty.fbx |
| C111 | DoTheRobot | anims/lib_C111.vrma | dance/rokoko/C111_Rokoko_DoTheRobot.fbx |
| C118 | ClubDancer01 | anims/lib_C118.vrma | dance/rokoko/C118_Rokoko_ClubDancer01.fbx |
| C119 | ClubDancer02 | anims/lib_C119.vrma | dance/rokoko/C119_Rokoko_ClubDancer02.fbx |
| C124 | ClubDancer05 | anims/lib_C124.vrma | dance/rokoko/C124_Rokoko_ClubDancer05.fbx |
| C116 | HypeMan | anims/lib_C116.vrma | idle/rokoko_perform/C116_Rokoko_HypeMan.fbx |
| C117 | DJ | anims/lib_C117.vrma | idle/rokoko_perform/C117_Rokoko_DJ.fbx |
| C128 | DJ02 | anims/lib_C128.vrma | idle/rokoko_perform/C128_Rokoko_DJ02.fbx |
| C60 | JazzDancing | anims/lib_C60.vrma | dance/mixamo/JazzDancing.fbx |

### r2026-12-02.361 ??Rokoko dance B-sides (C115/C129/C144/C145)

Same Blender 5.2 + VRM Addon route. Wrapper
`D:\Blender\projects\mon-character\free-library\fbx_to_vrma_dance_r360.py`
loads `fbx_to_vrma.py` unmodified and overrides only its clip table, so the
import -> VRM1 humanoid assign -> `export_scene.vrma` path is the #51 path.

| Id | Name | File | Source FBX | Rig |
|---|---|---|---|---|
| C115 | DancingWithDrink | anims/lib_C115.vrma | dance/rokoko/C115_Rokoko_DancingwithDrink.fbx | mixamorig (52) |
| C129 | Bouncer02 | anims/lib_C129.vrma | dance/rokoko/C129_Rokoko_Bouncer02.fbx | Sam (62) |
| C144 | ClubDancer03Sitting | anims/lib_C144.vrma | dance/rokoko/C144_Rokoko_ClubDancer03Sitting.fbx | Sam (62) |
| C145 | DrinkLeftHand | anims/lib_C145.vrma | dance/rokoko/C145_Rokoko_DrinkLeftHand.fbx | Sam (62) |

Licence (`animations/dance/rokoko/LICENSE.txt`): Rokoko free mocap, dance pack
+ club venue pack. **Commercial OK** (passion project to commercial),
**attribution not required**. Same terms for all four clips; no per-clip
LICENSE-CC0.txt exists in this folder.

**Sam-rig humanoid map.** The addon's auto-assign is off by one level on the
62-bone Sam skeleton: `head<-Neck`, `upperArm<-Shoulder`,
`lowerArm<-Arm`, `hand<-ForeArm`, `spine<-Spine4`, with
neck/chest/upperChest/shoulders/toes unassigned. That is the map the already
shipped C118/C119/C124 files carry (16 nodes). The wrapper applies the
measured chain instead (23 nodes):
`Hips -> Spine1 -> Spine2 -> Spine3 -> Neck -> Head`,
`Spine4 -> Shoulder -> Arm -> ForeArm -> Hand`,
`Hips -> Thigh -> Shin -> Foot -> Toe`. Spine1..Spine3 are keyed; Spine4 is
0.00 deg on all three Sam clips, so collapsing 4 spine bones onto VRM's
spine/chest/upperChest is lossless. Fingers stay unassigned (app relaxed-hand
fallback owns the hands), matching the manual Mixamo fallback.

C144 is a **sitting** dance: it is listed in `DANCE_LEG_CLIP_IDS`
(`lib/vrm/plant-feet.ts`) so `pinPlantedClipTracks` does not snap her hips/legs
back onto the standing rest pose. It is also the only entry in
`SEATED_PERF_CLIP_IDS`, because `rebaseClipHips` normally re-anchors a freed
clip's MEDIAN hips Y onto our standing rest height (0.7956 on seed-san). C144
is authored sitting at 0.480 (60% of standing), so that re-anchor lifted her
+0.32 m and both soles played at ~0.38 m against a 0.076 m rest contact — an
invisible-air chair. `clipKeepsAuthoredHipsY('lib_C144')` keeps the authored
absolute hip Y (horizontal clamp + knee-deep floor guard still apply); the
standing B-sides C115/C129/C145 keep the normal re-anchor. Guarded by
`tests/vrma-rest-hips-scale.test.ts` ("keeps the sitting dance on its authored
hip height") and `tests/plant-feet.test.ts`. None of the four is mapped in
`performance-motion.ts` — look-specific, catalogue/pin only.

### #52 ??KayKit C09 retarget

KayKit `Dance.fbx` is a **6-bone non-humanoid** (Body, Head, armLeft/Right,
handSlotLeft/Right; CC0). Direct VRM1 humanoid assign fails. Retargeted onto
Mixamo JazzDancing skeleton (legs left at rest for plant-feet), then exported:

| Id | Name | File | Source FBX | Skeleton donor |
|---|---|---|---|---|
| C09 | KayKitDance | anims/lib_C09.vrma | dance/kaykit/Dance.fbx | dance/mixamo/JazzDancing.fbx |

Script: `D:\Blender\projects\mon-character\free-library\kaykit_retarget_to_vrma.py`
(map Body?ips/Spine*, Head?eck/Head, arm*?rm/ForeArm, handSlot*?and;
hip translation clamped; frames 1??1 ??1.67s). Validated: glTF + VRMC_vrm_animation,
52 humanBones, 35 channels.

DANCE_CLIP_SOURCES marks C09 status: `local`. Interim Mixamo-class remotes
for C110/C61/C62/C03 from #50 remain until local FBX for those ids lands.

## Still deferred

C115/C129/C144/C145 shipped in r2026-12-02.361 (above).

Still unconverted **id collision** — the app's `lib_C125`/`lib_C126`/`lib_C127`
are already the vendored 3dchat clips (BreakdanceFootwork1/2, RumbaDancing), so
these free-library Rokoko FBX cannot reuse those lib ids:

| Source FBX | Status |
|---|---|
| dance/rokoko/C125_Rokoko_ClubDancer04Back.fbx | **shipped 2026-12-05 as `lib_C197`** |
| dance/rokoko/C126_Rokoko_Bouncer01.fbx | still deferred (next free id) |
| dance/rokoko/C127_Rokoko_DrinkInHand.fbx | still deferred (next free id) |

C118/C119 were re-converted on 2026-12-05 with the measured 23-node Sam map
(`fbx_to_vrma_owner_2026_12_05.py`, the same chain as C129/C144/C145) and
un-retired — together with C197 they now ship 21 humanoid quaternion tracks
instead of the shifted 16-node map. C124 ClubDancer05 still carries the old
auto-assign and stays `retired: true`; re-run the same wrapper with
`C124 → lib_C124` to fix it.

## Local Mixamo-class dance legs (vendored)

Downloaded from DavinciDreams/3dchat and committed as binary GLB VRMA:

| Id | Name | File | Source |
|---|---|---|---|
| C03 | Dance_Loop | anims/lib_C03.vrma | hipHopDance.vrma |
| C61 | HipHopDancing | anims/lib_C61.vrma | hipHopDancing.vrma |
| C62 | SalsaDancing | anims/lib_C62.vrma | sambaDancing.vrma |
| C110 | DoTheTwist | anims/lib_C110.vrma | twistDance.vrma |
| C125 | BreakdanceFootwork1 | anims/lib_C125.vrma | breakdanceFootwork1.vrma |
| C126 | BreakdanceFootwork2 | anims/lib_C126.vrma | breakdanceFootwork2.vrma |
| C127 | RumbaDancing | anims/lib_C127.vrma | rumbaDancing.vrma |

Runtime: `clipFreesFeet` includes these ids so plant-feet does **not** freeze
hips/legs — legs move with the music BPM `timeScale`.

Ready idle VRMAs already in-repo: IdleBreathCalm.vrma, StandardIdle.vrma
(from `D:\GrokBot_Files\amoji-idle-library-ready\`).

## Convert recipe (DESKTOP)

1. Blender: `D:\Blender\5.2.0\blender.exe` with `BLENDER_USER_RESOURCES=D:\Blender\userdata`
2. VRM Addon enabled as `bl_ext.user_default.vrm` (extensions/user_default/vrm)
3. Humanoid FBX: `blender --background --python ...\fbx_to_vrma.py -- --only C60`
4. KayKit C09: `blender --background --python ...\kaykit_retarget_to_vrma.py`
5. Copy `vrma-out/lib_C*.vrma` -> `apps/web/public/models/anims/`
6. Manifest row + DANCE_CLIP_SOURCES status -> local

## Idle local VRMA (#53)

Planted idle FBX->VRMA on DESKTOP (same Blender 5.2 + VRM Addon pipeline).
Hips-missing Rokoko Mixamo FBX: bx_to_vrma_idle.py injects mixamorig:Hips.
KayKit Idle (6-bone): kaykit_idle_retarget_to_vrma.py onto Bored Mixamo skeleton.

Shipped: lib_C04, lib_C25, lib_C36, lib_C37, lib_C38, lib_C39, lib_C41, lib_C44, lib_C57, lib_C64.
Skipped gif-only: C02, C11, C65, C75, Kenney, PSX*, Squad.
See IDLE_NUMBERED_MAP.md for full # map. Defaults remain #1+#2 only.

## KayKit gap batch + UAL1 poke reactions (#134–#149, 2026-12-02)

The 16 clips the free library held only as `C<id>_<Name>.gif` + FBX previews were
converted in one batch (#134–#149). They are **idle-library rows, not dance
performances**, so nothing was added to `DANCE_CLIP_SOURCES` /
`performance-motion.ts`; the local status lives in `lib/idle-library.ts`.

| Group | C-ids | Source | Route |
|---|---|---|---|
| kungfu | C134 C135 C136 C137 C138 | `animations/kungfu/kaykit/*.fbx` | KayKit retarget |
| pose | C140 C141 C142 C143 | `animations/pose/kaykit/*.fbx` | KayKit retarget |
| locomotion | C132 C133 C139 | `animations/locomotion/kaykit/*.fbx` | KayKit retarget |
| jump | C130 C131 | `animations/jump/kaykit/*.fbx` | KayKit retarget |
| react | C162 C163 | `animations/idle/quaternius_ual1/AnimationLibrary_Unity_Standard.fbx` | UAL1 DEF direct |

Licences (read from each folder, not assumed): KayKit Character Animations —
CC0 (OGA), commercial OK (`kungfu|pose|locomotion|jump/kaykit/License.txt`);
Quaternius UAL1 — CC0 1.0 Universal, attribution not required
(`react/quaternius_ual1/License-CC0.txt`).

Script: `D:\Blender\projects\mon-character\free-library\kaykit_gap_to_vrma.py`
(Blender 5.2 + VRM Addon, `bpy.ops.export_scene.vrma`). It generalises the C09
retarget and **fixes its vertical axis**: these armature spaces are Y-up, so
the Body bone's Y delta is the real rise — the C09 script damped X/Y and clamped
Z, which zeroed hip travel. Vertical is now capped as a fraction of hip height
per clip (Jump 0.42, Hop 0.30, Dash 0.26, Run 0.06, Walk 0.05) and horizontal
travel is damped to ±9 % so she cannot slide off the stage. As shipped the jumps
reach 33 cm and 23 cm of hip rise; DashFront has no vertical in its source, so
it keeps only its 9 cm forward travel. The 6-bone puppet
has **no leg bones**: legs stay at the avatar's rest pose for every KayKit clip,
which is exactly what the 256px preview GIFs show. The two UAL1 clips are a
full humanoid rig and keep their authored legs.

Plant-feet: `FREE_STEP_CLIP_IDS` in `apps/web/lib/vrm/plant-feet.ts` frees
run/walk/dash/jump/hop. Jumps **must** be free or the take-off arc is pinned
away. Kungfu/pose/react stay planted (hip pivot with unwritten legs would drag
the feet through the floor). Roll (C140) is the weakest of the batch: a full
body tumble cannot be expressed on a rig whose legs are never animated.
