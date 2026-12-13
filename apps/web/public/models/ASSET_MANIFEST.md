# Amoji Asset Manifest

Every binary in this directory (top level or under `cast/`) must have an entry. CI fails on unmanifested files.

Live companion cast (**93 characters**) streams from GitHub Releases; binaries are **not** committed to git (`models/want/` stays `.gitkeep`). Pages downloads each relative roster `modelUrl` at build time; absolute CDN URLs stream at runtime.

- **`free-library-want-2026-10-12`** ??the want-list release ([release](https://github.com/MonMonMars/amoji-app/releases/tag/free-library-want-2026-10-12)). It carries 46 assets; the app ships 43. `a04-avatarsample-a` and `a05-avatarsample-c` left the roster on 2026-11-08 (licensing); `a94-rita` left on 2026-11-25 (no expressions/visemes). See "Removed from the roster" below.

## Shipped binaries (in-repo)

| File | License | Source | Notes |
|---|---|---|---|
| seed-san.vrm | VRM Public License 1.0 (https://vrm.dev/en/licenses/1.0/index) ??"Seed-san" model by VirtualCast, Inc.; credit notation required | Official VRM 1.0 conformance sample: https://github.com/vrm-c/vrm-specification/tree/master/samples/Seed-san | Licensed fallback avatar for open-source and GitHub Pages builds. Also the universal fallback whenever a cast file is missing or fails to load. Credit: Seed-san model by VirtualCast, Inc. |

## Live cast — free-library WANT list (93 characters)

Source of truth: `apps/web/lib/want-roster.json` ??generated `apps/web/lib/characters-want.ts` (`node scripts/generate-want-cast.mjs`).

| Character id | Gender | Remote VRM |
|---|---|---|
| a01-shino | female | `??a01-shino.vrm` |
| a02-shibu | female | `??a02-shibu.vrm` |
| a03-fumiriya | female | `??a03-fumiriya.vrm` |
| a10-agahomei-normal | female | `??a10-agahomei-normal.vrm` |
| a14-vivi | female | `??a14-vivi.vrm` |
| a16-vita | female | `??a16-vita.vrm` |
| a17-victoria-rubin | female | `??a17-victoria-rubin.vrm` |
| a23-hairsample-female | female | `??a23-hairsample-female.vrm` |
| a24-hairsample-male | male | `??a24-hairsample-male.vrm` |
| a61-saori-kamiya-llunne | female | `??a61-saori-kamiya-llunne.vrm` |
| a63-hinoame-satuki-mei-sirayuki | female | `??a63-hinoame-satuki-mei-sirayuki.vrm` |
| a64-lily-lily-animeit | female | `??a64-lily-lily-animeit.vrm` |
| a70-vtuber-aihina-sample | female | `??a70-vtuber-aihina-sample.vrm` |
| a71-mary-sweety | female | `??a71-mary-sweety.vrm` |
| a74-mizuka | female | `??a74-mizuka.vrm` |
| a75-sorano | female | `??a75-sorano.vrm` |
| a77-sasha | female | `??a77-sasha.vrm` |
| a79-amami-karasu | female | `??a79-amami-karasu.vrm` |
| a81-cinna | female | `??a81-cinna.vrm` |
| a82-renel-bonnie | female | `??a82-renel-bonnie.vrm` |
| a83-ao-witch | female | `??a83-ao-witch.vrm` |
| a85-kara | female | `??a85-kara.vrm` |
| a89-rurina | female | `??a89-rurina.vrm` |
| a93-edokko | male | `??a93-edokko.vrm` |
| a95-mizu | female | `??a95-mizu.vrm` |
| a96-pee-aruako | female | `??a96-pee-aruako.vrm` |
| a97-pee-saaya | female | `??a97-pee-saaya.vrm` |
| a99-miyora | female | `??a99-miyora.vrm` |
| a103-rockredgradientjk | female | `??a103-rockredgradientjk.vrm` |
| a104-simplebrownsailorjk | female | `??a104-simplebrownsailorjk.vrm` |
| a105-serizawa-aoi | female | `??a105-serizawa-aoi.vrm` |
| a106-auroragradhairjk | female | `??a106-auroragradhairjk.vrm` |
| a109-riona | female | `??a109-riona.vrm` |
| a112-mahochan-jk | female | `??a112-mahochan-jk.vrm` |
| a114-sailor-cardigan-girl | female | `??a114-sailor-cardigan-girl.vrm` |
| a116-haru-uniform | female | `??a116-haru-uniform.vrm` |
| a117-erigawa-risa | female | `??a117-erigawa-risa.vrm` |
| a119-kanami-uniform | female | `??a119-kanami-uniform.vrm` |
| a120-morikawa-yuki-summer-uniform | female | `??a120-morikawa-yuki-summer-uniform.vrm` |
| a121-nagano-mami-uniform | female | `??a121-nagano-mami-uniform.vrm` |
| a122-shiratori-hikari-shifuku | female | `??a122-shiratori-hikari-shifuku.vrm` |

| a158-schooluniformgirl-summer-a | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a158-schooluniformgirl-summer-a.vrm` |
| a156-tsumi-summeruniform | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a156-tsumi-summeruniform.vrm` |
| a154-mayu | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a154-mayu.vrm` |
| a152-cozygirly | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a152-cozygirly.vrm` |
| a148-iinchou-jk | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a148-iinchou-jk.vrm` |
| a135-mamika | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a135-mamika.vrm` |
| a124-himekawa-mayu-shifuku | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a124-himekawa-mayu-shifuku.vrm` |
| a282-fashionswimsuit2 | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a282-fashionswimsuit2.vrm` |
| a266-towadapamelonswimsuit | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a266-towadapamelonswimsuit.vrm` |
| a262-sendagayashibu-daywear | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a262-sendagayashibu-daywear.vrm` |
| a260-towadapacuteswimsuit | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a260-towadapacuteswimsuit.vrm` |
| a249-pink-swimsuit | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a249-pink-swimsuit.vrm` |
| a244-aoi-blackbikini | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a244-aoi-blackbikini.vrm` |
| a243-aoi-competitiveswimsuit | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a243-aoi-competitiveswimsuit.vrm` |
| a239-towadapa-simpleswimsuit | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a239-towadapa-simpleswimsuit.vrm` |
| a238-mire-swimsuit | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a238-mire-swimsuit.vrm` |
| a220-halterneck-bikini | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a220-halterneck-bikini.vrm` |
| a215-riana | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a215-riana.vrm` |
| a212-anna-bean | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a212-anna-bean.vrm` |
| a206-genericgirla | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a206-genericgirla.vrm` |
| a202-cutegirl-st4rzy | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a202-cutegirl-st4rzy.vrm` |
| a198-miho-shirtjeans | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a198-miho-shirtjeans.vrm` |
| a191-kanon-blazer | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a191-kanon-blazer.vrm` |
| a190-basicblackhoodie | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a190-basicblackhoodie.vrm` |
| a166-shiranui-hakuchou | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a166-shiranui-hakuchou.vrm` |
| a443-masugakiseifuku | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a443-masugakiseifuku.vrm` |
| a421-kimurasakura | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a421-kimurasakura.vrm` |
| a374-seisoonepiece | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a374-seisoonepiece.vrm` |
| a372-nankikyoka | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a372-nankikyoka.vrm` |
| a362-kurobikini | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a362-kurobikini.vrm` |
| a352-cocktailberry | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a352-cocktailberry.vrm` |
| a343-msmiami | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a343-msmiami.vrm` |
| a335-kira | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a335-kira.vrm` |
| a325-lillithswimsuit | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a325-lillithswimsuit.vrm` |
| a317-swimwear3 | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a317-swimwear3.vrm` |
| a306-sidetailswim | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a306-sidetailswim.vrm` |
| a299-blackbikini | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a299-blackbikini.vrm` |
| a294-leopardswimsuit | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a294-leopardswimsuit.vrm` |
| a292-poolsidewear | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a292-poolsidewear.vrm` |
| a291-whiteswimsuit | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a291-whiteswimsuit.vrm` |
| a284-largecompetitiveswimsuit | female | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a284-largecompetitiveswimsuit.vrm` |
| a439-amanoeririn | male | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a439-amanoeririn.vrm` | <!-- badge 88 -->
| a438-shinojisan | male | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a438-shinojisan.vrm` | <!-- badge 89 -->
| a433-sokkurisan | male | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a433-sokkurisan.vrm` | <!-- badge 90 -->
| a432-chilldark | male | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a432-chilldark.vrm` | <!-- badge 91 -->
| a419-manv2 | male | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a419-manv2.vrm` | <!-- badge 92 -->
| a417-iliya | male | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a417-iliya.vrm` | <!-- badge 93 -->
| a413-basicboy | male | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a413-basicboy.vrm` | <!-- badge 94 -->
| a412-ftest2 | male | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a412-ftest2.vrm` | <!-- badge 95 -->
| a407-salzyouth | male | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a407-salzyouth.vrm` | <!-- badge 96 -->
| a401-rkunshirt | male | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a401-rkunshirt.vrm` | <!-- badge 97 -->
| a396-swagrazor | male | `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a396-swagrazor.vrm` | <!-- badge 98 -->

### CDN-hosted cast (added 2026-12-05)

The 41 owner-selected female characters above — plus the 11 male characters the
owner added on 2026-12-13 (badges 88–98) — stream from
`https://amoji-cast-cdn.monmonmars.workers.dev` (Cloudflare Workers static
assets) instead of this release. That worker sends `Access-Control-Allow-Origin: *`,
which GitHub release downloads do not — three.js GLTFLoader needs it for a
cross-origin fetch. Only the relative `want/<id>.vrm` rows are downloaded into
Pages; `scripts/fetch-want-vrms.mjs` skips every absolute `modelUrl`.
Portraits are the same `<id>.png` under `/img/`.

Base URL for every row (release-hosted): `https://github.com/MonMonMars/amoji-app/releases/download/free-library-want-2026-10-12/` (matching PNG portraits at the same path with `.png`).

New CDN rows use `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/<id>.vrm` and `/img/<id>.png`.

### FROZEN — do not re-export (a14, a16, a17)

`a14-vivi`, `a16-vita` and `a17-victoria-rubin` are **CC0 only because they are
β-era VRoid Studio exports**. VRoid Studio v0.14.0 (2021-06-29) renamed these
samples to AvatarSample_E/F/G **and disabled CC0 export for them**:

> "- Copyright Waiver (CC0) when exporting VRM files for the new sample models has been disabled"

Their CC0 status therefore lives entirely in the bytes already on disk
(`licenseName=CC0` in each file). Opening any of the three in VRoid Studio
≥ v0.14.0 and re-saving **permanently loses the CC0 declaration** — the file
comes back with `licenseName=Other` and no licence URL, i.e. an unlicensed model,
and no document can restore it. Never re-export, re-bake or "repair" these three.
If one is ever damaged, the only safe move is to drop it from the roster.

### Removed from the roster 2026-11-08

| Character id | Embedded licence | Why removed |
|---|---|---|
| a04-avatarsample-a | `licenseName=Other`, `otherPermissionUrl` empty, title `AvatarSample_A` | VRoidPreset_A original. Terms prohibit "redistributing the .vroid or VRM file of the sample model ... in exchange for a fee". |
| a05-avatarsample-c | `licenseName=Other`, `otherPermissionUrl` empty, title `AvatarSample_C` | VRoidPreset_C original, same clause. |

Both still exist in the release and in local `want/` trees; they are simply no
longer roster entries, so nothing loads them. `apps/web/lib/castNo.ts` keeps their
badge numbers (4 and 5) reserved so the rest of the fan is not renumbered.

### Removed from the roster 2026-12-13 (J-106, owner's decision)

| Character id | Badge | Why removed |
|---|---|---|
| a98-ethan | 31 | The owner deleted character 31 from the select roster on 2026-12-13. |
| a107-dm-office-casual | 37 | The owner deleted character 37 from the select roster on 2026-12-13. |

Neither is renumbered and neither file was deleted: `apps/web/lib/castNo.ts` keeps
badges **31** and **37** retired forever (the next character may not take them),
the two `.vrm` files stay in `server/amoji-cast-cdn/vrm-manifest.json` and on the
CDN, and both 382×512 bighead cards stay on disk. They remain in `REQUIRED_CREDITS`
because their licences require attribution for as long as the files are served, and
their `want-roster.json` rows stay as catalog entries flagged `retired: true`.
A saved pick of either migrates to a still-shipping male (`retiredReplacement`).

### Removed from the roster 2026-11-25

| Character id | Why removed |
|---|---|
| a94-rita | `blendShapeGroups: []` — zero expressions and zero visemes. The rig is mute and expressionless, so no emotion or lip-sync could ever render on it. |

`a94-rita` is **retired in `want-roster.json`** (`"retired": true`) rather than
deleted: the `.vrm` and `.png` remain in the release and in local `want/` trees so
the asset record stays in sync, but the generator emits no `CHARACTERS` entry and
the picker never offers it. `apps/web/lib/castNo.ts` keeps badge **27** reserved;
a saved pick migrates to `a93-edokko` (the nearest still-shipping male).

**License / credits**: every model that requires attribution is credited on the `/credits` page (`apps/web/lib/credits.ts`), with the strings read from the VRM's own embedded metadata. Roster `creditNotes` summarise the rest.

- VRoid Sendagaya Shino/Shibu and Sakurada Fumiriya: **CC0**
- **Removed 2026-11-08:** AvatarSample_A/C — VRoidPreset originals. The pixiv terms forbid redistributing the sample VRM file in exchange for a fee, which is what bundling it in a paid product is. Not merely unattributed: affirmatively restricted.
- Other Hub/BOOTH free commercial entries: follow each folder README.txt
- Removed from public picker: kitagawa, kizuna, and other unverified agent3 cast slots

## Retired local cast (`cast/*.vrm`) — CC0 only

The former in-repo `cast/` binaries are **retired** from the active picker (face-lab / local demos only). Every file that remains is **CC0**, verified by reading the embedded VRM licence metadata (`extensions.VRM.meta.licenseName`) out of each file — not from a folder README.

`.gitignore` blocks `apps/web/public/models/cast/*.vrm`, so a new binary here cannot be committed without deliberately editing that rule. Each file on disk must still stay listed below for CI (`apps/web/tests/assets.test.ts`).

| Cast file | License | Source | Notes |
|---|---|---|---|
| cast/cyrus.vrm | CC0 | Polygonal Mind (100Avatars, "Udom") | local demo |
| cast/fumiriya.vrm | CC0 | VRoid official sample (Sakurada Fumiriya) | same model as `a03-fumiriya` |
| cast/hina.vrm | CC0 | Polygonal Mind ("Lydia") | local demo |
| cast/juno.vrm | CC0 | Polygonal Mind | local demo; never a public roster id |
| cast/kael.vrm | CC0 | Polygonal Mind ("Rose") | local demo |
| cast/luna.vrm | CC0 | CC0 (VIPEDeployer, "Cyberpal") | local demo |
| cast/lydia.vrm | CC0 | Polygonal Mind ("Lydia") | local demo |
| cast/mikel.vrm | CC0 | Polygonal Mind ("Mikel") | local demo |
| cast/mimi.vrm | CC0 | Polygonal Mind ("Rabbit") | local demo |
| cast/mio.vrm | CC0 | Polygonal Mind ("Kate") | local demo |
| cast/olivia.vrm | CC0 | Polygonal Mind ("Olivia") | local demo |
| cast/rin.vrm | CC0 | Polygonal Mind ("Chill") | local demo |
| cast/sumire.vrm | CC0 | Polygonal Mind ("Jennifer") | local demo |
| cast/yuki.vrm | CC0 | Polygonal Mind ("Olivia") | local demo |

### Purged 2026-11-08 (licensing)

16 binaries were removed from git and from the tree. Re-adding any of them needs a fresh licence review; most are not merely unattributed but affirmatively restricted.

| Cast file | Embedded licence | Why removed |
|---|---|---|
| cast/kitagawa.vrm | `Other` + Hub params `corporate_commercial_use=disallow`, `redistribution=disallow`, `personal_commercial_use=nonprofit` | Copyrighted anime character (喜多川海夢), title in the file |
| cast/kizuna.vrm | VRM 1.0 `commercialUsage=personalNonProfit`, `allowRedistribution=false` | Kizuna AI official model |
| cast/hana.vrm | `Redistribution_Prohibited` | licence string is the prohibition |
| cast/nana.vrm | `Redistribution_Prohibited` | same model as hana |
| cast/alicia.vrm | `Other`, `https://3d.nicovideo.jp/alicia/rule.html` | Dwango "Alicia Solid", separate terms |
| cast/atlas.vrm | `Other`, no URL, author "jin", title "masc vroid" | provenance unprovable |
| cast/vroid-male.vrm | `Other`, no URL, author "jin", title "masc vroid" | provenance unprovable |
| cast/zane.vrm | `Other`, no URL, author "jin", title "masc vroid" | provenance unprovable |
| cast/mei.vrm | `Other`, no URL, title "AvatarSample_B" | VRoidPreset original |
| cast/elio.vrm | `Other`, no URL, title "AvatarSample_C" | VRoidPreset original |
| cast/avatarsample-a.vrm | `Other`, no URL, title "AvatarSample_A" | VRoidPreset original |
| cast/ember.vrm | CC_BY (VTubeMe, "MetaPerson Avatar") | attribution required; retired demo meshes carry no credit surface |
| cast/kai.vrm | CC_BY (VTubeMe) | same |
| cast/nova.vrm | CC_BY (VTubeMe) | same |
| cast/rex.vrm | CC_BY (VTubeMe) | same |
| cast/sky.vrm | CC_BY (VTubeMe) | same |


## Motion library ??`anims/`

Real VRMA animation clips (VRMC_vrm_animation), force-committed for GitHub Pages. Body-only at playback ??facial expressions stay on the emotion engine.

| File | Used for |
|---|---|
| anims/IdleBreathCalm.vrma | idle rotation only (b01 primary default) |
| anims/StandardIdle.vrma | idle rotation only (b02 local neutral stand) |
| anims/LookAround.vrma | optional side-rail pick (b03; not default rotation) |
| anims/Relax.vrma | optional side-rail pick (b04; not default rotation) |
| (remote) weightShift.vrma | optional idle if fetch succeeds |
| anims/IdleNeutral.vrma | on disk, out of the default rotation (neck pitched down) |
| anims/Thinking.vrma | on disk, out of the default rotation (head pitched down) |
| anims/Impatient.vrma | on disk, out of the default rotation |
| anims/IdleChinHand.vrma | on disk, out of the default rotation (arms into torso) |
| anims/IdleSassy.vrma | on disk, out of the default rotation (arms into torso) |
| anims/IdleHug.vrma | on disk, out of the default rotation (arms into torso) |
| anims/Sleepy.vrma | on disk, out of the default rotation |
| anims/Jump.vrma | performance clip (move trigger) |
| anims/Angry.vrma | performance clip (mood: anger) |
| anims/Sad.vrma | performance clip (mood: sad) |
| anims/Surprised.vrma | performance clip (reaction) |
| anims/Blush.vrma | performance clip |
| anims/Clapping.vrma | performance clip |
| anims/Goodbye.vrma | performance clip |
| anims/Cheer.vrma | performance clip |
| anims/Idea.vrma | performance clip |
| anims/lib_C112.vrma | dance GentleSway (Rokoko->VRMA local) |
| anims/lib_C113.vrma | dance DancingMedium (Rokoko->VRMA local) |
| anims/lib_C114.vrma | dance DancingParty (Rokoko->VRMA local) |
| anims/lib_C111.vrma | dance DoTheRobot (Rokoko->VRMA local) |
| anims/lib_C118.vrma | dance ClubDancer01 (Rokoko->VRMA local; re-converted 2026-12-05 with the measured Sam map; feet free) |
| anims/lib_C119.vrma | dance ClubDancer02 (Rokoko->VRMA local; re-converted 2026-12-05 with the measured Sam map; feet free) |
| anims/lib_C124.vrma | dance ClubDancer05 (Rokoko->VRMA local) |
| anims/lib_C116.vrma | perform HypeMan (Rokoko->VRMA local) |
| anims/lib_C117.vrma | perform DJ (Rokoko->VRMA local) |
| anims/lib_C128.vrma | perform DJ02 (Rokoko->VRMA local) |
| anims/lib_C115.vrma | dance DancingWithDrink (Rokoko->VRMA local; mixamorig rig; picker-only #175) |
| anims/lib_C129.vrma | dance Bouncer02 (Rokoko->VRMA local; Sam rig mapped; picker-only #176) |
| anims/lib_C144.vrma | dance ClubDancer03Sitting (Rokoko->VRMA local; SEATED, authored hip Y kept; picker-only #177) |
| anims/lib_C145.vrma | dance DrinkLeftHand (Rokoko->VRMA local; Sam rig mapped; picker-only #178) |
| anims/lib_C197.vrma | dance ClubDancer04Back (Rokoko->VRMA local; Sam rig mapped; gallery C125, app ships C197; feet free; picker-only #179) |
| anims/lib_C198.vrma | dance UAL1 Dance_Loop (Quaternius UAL1 DEF->VRMA local; gallery C03, app ships C198; feet free; picker-only #180) |
| anims/lib_C60.vrma | dance JazzDancing (Mixamo->VRMA local) |
| anims/lib_C09.vrma | dance KayKitDance (KayKit retarget->Mixamo->VRMA local) |
| anims/lib_C04.vrma | idle KayKitIdle (KayKit retarget->Mixamo->VRMA local) |
| anims/lib_C25.vrma | idle Bored (Mixamo->VRMA local) |
| anims/lib_C36.vrma | idle RokokoArguing (Rokoko Mixamo FBX->VRMA local; hips bone injected) |
| anims/lib_C37.vrma | idle RokokoChatting (Rokoko Mixamo FBX->VRMA local) |
| anims/lib_C38.vrma | idle RokokoChatting02 (Rokoko Mixamo FBX->VRMA local) |
| anims/lib_C39.vrma | idle RokokoConversation (Rokoko Mixamo FBX->VRMA local) |
| anims/lib_C41.vrma | idle RokokoListeningToMusic (Rokoko Mixamo FBX->VRMA local) |
| anims/lib_C42.vrma | idle RokokoLookingAround02 (Rokoko Mixamo FBX->VRMA local; unique #13) |
| anims/lib_C44.vrma | idle RokokoWatchingSomething (Rokoko Mixamo FBX->VRMA local) |
| anims/lib_C57.vrma | idle NervouslyLookAround (Mixamo->VRMA local) |
| anims/lib_C64.vrma | idle DefeatIdle (Mixamo->VRMA local) |
| anims/lib_C02.vrma | idle Idle_Loop (Quaternius UAL Unity FBX→VRMA; #4) |
| anims/lib_C11.vrma | idle FoldArms (Quaternius UAL2 FBX→VRMA; #6) |
| anims/lib_C65.vrma | idle Idle_Talking_Loop (Quaternius UAL; #24) |
| anims/lib_C75.vrma | idle NinjaJump_Idle_Loop (Quaternius UAL2; #25) |
| anims/IdleKenneyStand.vrma | idle Kenney Survivors (CC0; #26) |
| anims/IdleKaykitB.vrma | idle KayKit Rig_Medium Idle_B retarget→Mixamo (#37) |
| anims/IdleKaykitA.vrma | idle KayKit Rig_Medium Idle_A retarget→Mixamo (#38) |
| anims/IdleQuaterniusHuman.vrma | idle Quaternius AnimatedHuman Idle (#39) |
| anims/IdleMixamoBreathing.vrma | idle Mixamo BreathingIdle (#40, C16, planted r280, curated rail #3 — rail toggle authoritative) |
| anims/IdleMixamoHappy.vrma | idle Mixamo HappyIdle (#41, C18, planted r280, curated rails #22/#23 — rail toggle authoritative) |
| anims/IdleMixamoStanding.vrma | idle Mixamo StandingIdle (#50, C15, planted r280, owner 採用 off-rail toggle) |
| anims/IdleMixamoIdle.vrma | idle Mixamo Idle (#126, C14, planted r280, owner 採用 off-rail toggle) |
| anims/lib_C156.vrma | dance Shapeweld Samba (#127, C156, r282 picker-only — NOT on curated rail) |
| anims/lib_C157.vrma | dance Shapeweld WaveDance (#128, C157, r282 picker-only — NOT on curated rail) |
| anims/lib_C158.vrma | dance Shapeweld Uprock (#129, C158, r282 picker-only — NOT on curated rail) |
| anims/lib_C159.vrma | dance Shapeweld Breakdance (#130, C159, r282 picker-only — NOT on curated rail) |
| anims/lib_C160.vrma | idle Shapeweld Bashful (#131, C160, r282 picker-only — NOT on curated rail) |
| anims/lib_C164.vrma | idle Shapeweld Idle (#132, C164, feet-planted alternative to floating Mixamo C16/C18; picker-only — NOT on curated rail) |
| anims/lib_C165.vrma | idle Shapeweld HappyIdle (#133, C165, feet-planted alternative to floating Mixamo C16/C18; picker-only — NOT on curated rail) |
| anims/lib_C196.vrma | idle Shapeweld CatwalkIdle (#134, C196, in-place catwalk *walk* loop — feet free via `clipFreesFeet`; picker-only — NOT on curated rail) |
| anims/lib_C170.vrma | idle Rocketbox Breathe F01 (#151, C170, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C171.vrma | idle Rocketbox Breathe M01 (#152, C171, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C172.vrma | idle Rocketbox Neutral F01 (#153, C172, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C173.vrma | idle Rocketbox Neutral M01 (#154, C173, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C174.vrma | idle Rocketbox Breathe F02 (#155, C174, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C175.vrma | idle Rocketbox Breathe M02 (#156, C175, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C176.vrma | idle Rocketbox Breathe F03 (#157, C176, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C177.vrma | idle Rocketbox Breathe M03 (#158, C177, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C178.vrma | idle Rocketbox Neutral F02 (#159, C178, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C179.vrma | idle Rocketbox Neutral M02 (#160, C179, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C180.vrma | idle Rocketbox Neutral F03 (#161, C180, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C181.vrma | idle Rocketbox Neutral M03 (#162, C181, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C182.vrma | idle Rocketbox Neutral F04 (#163, C182, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C183.vrma | idle Rocketbox Neutral M04 (#164, C183, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C184.vrma | idle Rocketbox Neutral F05 (#165, C184, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C185.vrma | idle Rocketbox Neutral M05 (#166, C185, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C186.vrma | idle Rocketbox Neutral F06 (#167, C186, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C187.vrma | idle Rocketbox Neutral M06 (#168, C187, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C188.vrma | idle Rocketbox Neutral F07 (#169, C188, Microsoft Rocketbox MIT © 2020 Microsoft, feet-free — real step, allowlisted in `clipFreesFeet`) |
| anims/lib_C189.vrma | idle Rocketbox Neutral M07 (#170, C189, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C190.vrma | idle Rocketbox Neutral F08 (#171, C190, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C191.vrma | idle Rocketbox Neutral M08 (#172, C191, Microsoft Rocketbox MIT © 2020 Microsoft, feet-free — real step, allowlisted in `clipFreesFeet`) |
| anims/lib_C192.vrma | idle Rocketbox Neutral F09 (#173, C192, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |
| anims/lib_C193.vrma | idle Rocketbox Neutral M09 (#174, C193, Microsoft Rocketbox MIT © 2020 Microsoft, planted) |

**Shapeweld licence (verbatim, 2026-11-20):** "Shapeweld official page (2026-11-20): free to use on any avatar in any project, commercial or not. Credit is welcome, not required. Not a named CC license." Sidecars copied verbatim beside the clips: `anims/LICENSE-SOURCE-Shapeweld-dance.txt`, `anims/LICENSE-SOURCE-Shapeweld-idle.txt`. The idle sidecar also records `C161_Shapeweld_CatwalkIdle.vrma`, shipped 2026-12-02 as `lib_C196.vrma` (#134, C196 — both the gallery and the repo already assign C161/C166–C169/C194/C195 to other clips).

**Microsoft Rocketbox licence (verbatim, MIT):** Microsoft Rocketbox, Copyright (c) 2020 Microsoft. MIT License — commercial use, modification and redistribution allowed with the copyright + permission notice. Official repository: <https://github.com/microsoft/Microsoft-Rocketbox> (`Assets/Animations/all_animations_max_motextr_static`). Full text beside the clips: `anims/LICENSE-SOURCE-Microsoft-Rocketbox.txt`. **Not CC0** — do not relabel.

Additional dormant clips ship on disk for future triggers (see repo `anims/` directory).

## Retired / banned assets

| File | Why |
|---|---|
| marin.vrm | Copyright-flagged; must never be committed under any path. |
| cast/kitagawa.vrm, cast/kizuna.vrm, cast/hana.vrm, cast/nana.vrm, cast/alicia.vrm | Deleted 2026-11-08 — the embedded licence on each forbids redistribution; see "Purged 2026-11-08" above. |
| juno.vrm (Kizuna AI "Kamatte") | Never committed; public builds use seed-san.vrm. |

## Modular head / body GLBs ??drop-in, not committed here

Female demo wardrobe (head = identity, body = outfit). The viewer loads these when the files exist and otherwise keeps the single-VRM path. **Do not re-split. Do not rescale the head.** Copy instructions: `modular/README.md`. Source folder on Mon's PC: `D:\Blender\projects\mon-character\free-library\modular\`.

| Path | Role |
|---|---|
| modular/A02/A02_head.glb | Shibu head (identity) |
| modular/A02/A02_body.glb | Shibu outfit |
| modular/A10/A10_head.glb | AgahoMei Normal head (identity) |
| modular/A10/A10_body.glb | AgahoMei outfit |
| modular/A119/A119_head.glb | Kanami Uniform head (identity) |
| modular/A119/A119_body.glb | Kanami outfit |
| modular/A120/A120_head.glb | present in the library; not a demo identity |
| modular/A120/A120_body.glb | Morikawa Yuki Summer Uniform outfit |
| modular/A106/A106_head.glb | present in the library; not a demo identity |
| modular/A106/A106_body.glb | AuroraGradHairJK outfit |

## Companion art ??outside this directory

Portraits for the want-list cast are the release PNGs (https URLs in `prefs.ts`). Legacy `/portraits/*` art remains for retired characters / face-lab only.

