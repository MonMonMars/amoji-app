# Idle library watch — available but not shipping

**Status:** record only. Nothing here is wired into the app, and nothing here should be removed from the app.

## Purpose

This file records idle clips that **exist in the external free library as gallery cards but are not wired into the app**, plus the candidates that were checked and rejected. It exists so the two states stay distinguishable: `apps/web/docs/idle-library-numbers.md` remains the single source of truth for what is actually wired (C-number → rail), while a card in the free-library gallery only means the clip is *available*. No agent or owner should assume a gallery card is live, and no one should re-hunt a rejected source without new evidence.

## Where things live

- External library root: `D:\Blender\projects\mon-character\free-library\` (out of repo, read-only from the app's point of view).
- Gallery: `D:\Blender\projects\mon-character\free-library\gallery.html` (464,383 bytes, mtime 2026-12-02 15:09 HKT), with the sibling `index.html` kept in sync.
- ID counter: `D:\Blender\projects\mon-character\free-library\notes\ANIMATION-IDS.json` — currently **count: 156**, **next: 196**. **C196 is now claimed** (2026-12-02) by the Shapeweld Catwalk import (`lib_C196`, #134 in `apps/web/docs/idle-library-numbers.md`), so the next free C-number is **C197**; **C197/C198 are still free**.
- **Already-assigned codes to never reuse** (gallery `data-anim-id`): C166 `IdleUmplixDummy`, C167 `IdleVuenaHero`, C168 `IdleXcvgStanding`, C169 `IdleXcvgCrouchIdle`, C194 `IdleUmplixCrossArms`, C195 `IdleCDmirMonk`.
- Shipped SoT: `apps/web/docs/idle-library-numbers.md` is the authoritative C-number → rail map for clips that are wired. If a C-number is not there, it is not shipping.

## The hard gate

A clip can only ship as a **VRMA** file under `apps/web/public/models/anims/` — 153 `.vrma` files currently ship from that folder. A Blender `.blend`, FBX, GLB or GIF is **not shippable on its own**; it needs a convert step first, and the result has to load as a humanoid clip.

All idle loads additionally run through `rebaseClipHips` + `pinPlantedClipTracks`. So a clip that looks planted in a GIF still has to survive the app's own planting pass — a gallery-level PASS is a filter, not an acceptance test.

## Ready but unwired

### C195 — `IdleCDmirMonk` (quiet robed stand, arms at sides)

- **Licence:** CC0 1.0 (public domain; credit not required). No licence blocker, unlike the GPL entries in the TTS engine watch file.
- **Author:** CDmir. **Source:** `https://opengameart.org/content/monk`. **Asset:** `MONK_1.blend` (5,642,310 bytes).
- **Action:** `Idle.000`, frames 0–200 @ 24 fps. GIF preview `IdleCDmirMonk.gif` (66,222 bytes, 25 frames) sits next to the `.blend`.
- **Plant check: PASS** — foot horizontal travel `0.00313` against a `< 0.05` threshold; same floor, no float.
- **Mesh:** embedded (Body/Hair/Head, 2,090 verts, 63-bone armature) — a real mesh, not a mesh-less clip.
- **BLOCKER: VRMA convert pending.** The official source is a Blender 2.x `.blend`, so this cannot be wired until someone converts it and verifies the planting plus a humanoid retarget by eye.
- **Role it would fill:** quiet personality stand.
- **Not in the repo:** neither C194 nor C195 appears anywhere under `apps/web/**`.

## Rejected this pass (do not re-hunt without new evidence)

| Candidate | Licence / source | Why rejected |
|---|---|---|
| Robin Lamb low-poly hero | CC0, `hero_1.zip` | Has an `idle` action, but plant **FAIL 0.09348**. |
| Quaternius Ultimate Modular Women `Casual.glb` | CC0 mirror | 12,954 verts, **0 actions** — a static mesh, not an idle. |
| C156–C160 (Samba / WaveDance / Uprock / Breakdance / Bashful) | already in library | Assembler still **FAIL** (0.80827, 0.67891, 1.38171, 1.81043, 0.05053). |
| C170–C193 Microsoft Rocketbox | reserved IDs | Animation-only, 0 mesh verts, no GIF. Resume numbers, never reused. |
| C100–C109 | reserved IDs | Intentionally unused; do not reuse. |

**On C156–C160:** those five *are* wired in the app (`lib_C156`–`lib_C160`, Shapeweld r282, picker-only, NOT on the curated rail). That is not a contradiction with the FAIL numbers above: the library's assembler measures raw plant on the source clip, while the app re-plants at runtime via `rebaseClipHips` / `pinPlantedClipTracks`. **Do not propose removing them** — the two numbers measure different things.

## Footer

Verified 2026-12-02 (HKT) from the free-library gallery, ANIMATION-IDS.json and the C195 report at D:\GrokBot_Files\amoji-idle-c195-report-2026-12-02.md.
