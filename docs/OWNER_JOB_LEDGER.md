# Owner job ledger (append-only)

**Purpose:** This is the task record kept for history check. The rules every agent must obey live in
[`USER_PRODUCT_BIBLE.md`](./USER_PRODUCT_BIBLE.md); this file records what the owner asked, what
actually changed, what is proven, and what is still open.

**Last entry:** 2026-12-05 (Asia/Hong_Kong)  
**Live at last check:** `r2026-12-05.365` — fetched from `https://monmonmars.github.io/amoji-app/revision.txt` on 2026-12-05.  
**Repo state at last check:** `main` tip `515da6e3`; the working tree also carries uncommitted work by
parallel agents. Those edits are recorded below as `in progress`, **not** as shipped.

---

## How agents use this file

1. **Before starting work, read the index of open rows below.** Find the owner's exact words for
   the thing you were asked to do. Do not reinterpret, translate, or tidy the quote.
2. **When you finish, append a dated entry and change that row's status.** Never delete a row,
   never rewrite its history, never renumber an ID. A row is closed by its status, not removed.
3. **"Shipped to `main`" is not done.** Per the standing owner rule, done = a `ROW: … DEVICE: …`
   report in [`PHONE_SMOKE.md`](./PHONE_SMOKE.md) on a real phone.
4. **If the owner asked for something that is not here, add a new open row before starting.** If the
   request is too ambiguous to record without guessing, say so in your reply; do not invent a row.
5. **Quote the owner verbatim, Cantonese included.** Keep their spelling and punctuation. If the
   quote came from a task brief rather than the captured chat log, say so in `Source`.

---

## Status key

| Status | Meaning |
|--------|---------|
| `open` | Asked, not started. |
| `in progress` | Code or docs exist in the working tree, not yet on `main`; no phone proof. |
| `shipped, awaiting phone` | On `main` (or live), but no owner `ROW: … DEVICE: …` yet. **Not done.** |
| `done` | Accepted. Product rows need a phone row; docs-only rows need their files and guard tests. |
| `blocked` | Cannot proceed without an external input (artwork, owner decision, device). |
| `parked` | Deliberately not planned (added 2026-12-05). The owner accepted the current state; nothing is broken and no work is queued. Distinct from `abandoned` (dropped) and `blocked` (waiting on an input). |
| `abandoned` | The owner explicitly dropped it. Kept for history. |
| `superseded by J-xxx` | A later row replaced it. Kept for history; the replacement row holds the live status. |

---

## Open at a glance

This table is a regenerated index, not the record. The numbered rows below are permanent.

| ID | Title | Status |
|----|-------|--------|
| `J-001` | 89-character cast list on `/cast` — **playable** per owner | shipped, awaiting phone |
| `J-002` | Restore the 12 illustrated cards | shipped, awaiting phone |
| `J-003` | Cards 30–42 use the bighead renders — **owner was right** | open |
| `J-004` | Nine owner-chosen poses/dances | shipped, awaiting phone |
| `J-005` | Duplicate voice buttons — owner chose **delete** | shipped, awaiting phone |
| `J-006` | Playable 3D cast via CDN | shipped, awaiting phone |
| `J-007` | One-finger orbit / two-finger pan | shipped, awaiting phone |
| `J-008` | Mic stuck off — **treated as our code regression** | open |
| `J-009` | News: summarise first, never dump — length 3→4-5 | in progress |
| `J-010` | Revision bump `.364`+ and deploy | done |
| `J-011` | Create this ledger and amend the bible | done |
| `J-012` | Demo link for an iPhone | done |
| `J-013` | Idle left rail + poke voice right rail | shipped, awaiting phone |
| `J-014` | Poke side/lean + poke speech | shipped, awaiting phone |
| `J-015` | Star screen + closer startup framing | shipped, awaiting phone |
| `J-016` | BGM too loud / female voices flat | open |
| `J-017` | Handoff pack | done |
| `J-018` | r282 full-screen idle picker | superseded by J-013 |
| `J-019` | Idle planted vs floating (R11) | shipped, awaiting phone |
| `J-020` | Unify cast lighting (R12) | shipped, awaiting phone |
| `J-021` | Owner's chosen songs disappeared | shipped, awaiting phone |
| `J-022` | Stream music instead of pre-downloading | blocked |
| `J-023` | Chat history words stick to background | shipped, awaiting phone |
| `J-024` | Poke voice button + TTS audit — **no 2nd JA female voice exists** | in progress, hidden |
| `J-025` | Pose button in the chat room for previewing | open |
| `J-026` | BGM much quieter | open |
| `J-027` | Protect `main` from direct pushes | done |
| `J-028` | Pre-chat pop-up turning on voice + mic | in progress |
| `J-029` | Hide poke voice until the mic is confirmed | open |
| `J-030` | Chat opens silent — audio gate skipped | in progress |
| `J-031` | Idle rail: keep 8–9 (Street/ShowOff), replace 1–7 | shipped, awaiting phone |
| `J-032` | Frozen revision marker — stale service-worker bundles | done |
| `J-036` | Mic input truth: name the real failure (speech service / unsupported) | shipped, awaiting phone |

---

## The record

### J-001 — Put the owner's 89-character cast list on `/cast`

- **Opened:** 2026-12-02
- **Status:** shipped, awaiting phone
- **2026-12-05 update:** all 89 cards verified present in `/cast`, including the late `A148`
  (`iinchou-jk`). `apps/web/tests/cast-library.test.ts` 16/16 green. No missing cards.
- **Owner:** the owner supplied 89 paths and asked for them as cards, beginning
  `D:\Blender\projects\mon-character\free-library\characters\anime\AmamiV05\companion-amamiv05.png`
  and ending
  `D:\Blender\projects\mon-character\free-library\characters\anime\Iinchou_JK\companion-iinchou_jk.png`.
  The list arrived as raw paths across three messages, not prose.
- **Source:** transcript `96d845d8…jsonl`, owner messages of 2026-12-02 23:34–00:04 HKT (the
  extracted query list labels them Q448, Q449, Q455).
- **Changed:** `apps/web/data/cast-library.json` now has **89** cards (88 at `HEAD`), including
  `A148` / `iinchou-jk.png`; `apps/web/lib/castNo.ts` gained the 41 later numbers (47–87);
  `apps/web/public/cast-library/MANIFEST.md` and `apps/web/tests/cast-library.test.ts` updated.
  The gallery still declares itself artwork-only (`CAST_LIBRARY_PLAYABLE = false`).
- **Evidence:** `npx vitest run tests/cast-library.test.ts` = **16/16 pass** on 2026-12-05 14:23 HKT.
  Working-tree diff is uncommitted: `data/cast-library.json`, `lib/castNo.ts`, `MANIFEST.md`, the
  test, and `public/cast-library/iinchou-jk.png` (untracked).
- **Remains:** commit; a phone row for the `/cast` gallery; confirm the owner expected a gallery
  only, since the same list is also being wired as playable characters in `J-006`.

### J-002 — Restore the 12 illustrated cards that `.362` re-packed

- **Opened:** 2026-12-01 (the illustrated-card list was supplied then)
- **Status:** shipped, awaiting phone
- **Owner:** "This must be the old version. 30 to 42 characters card should has new rendered images."
- **Source:** owner report quoted in the 2026-12-05 handoff brief; the original message is not in
  the 2026-11-22 → 2026-12-05 transcript. The shipped fix is `d7bb3116`.
- **Changed:** restored the 12 illustrated PNGs at
  `apps/web/public/thumbs/bighead/{a74,a75,a89,a93,a112,a114,a116,a117,a119,a120,a121,a122}_bighead.png`
  — cast **17, 18, 25, 26, 39–46** — replacing the smaller screen captures written by the
  `.362` "re-pack" (`6349d6c8`). Bumped `APP_REVISION`, `public/revision.txt` and `public/sw.js`
  `CACHE` together to `r2026-12-02.363`.
- **Evidence:** commit `d7bb3116` (15 files, 6 insertions, 3 deletions); 12/12 card bytes match the
  source pack under `D:\GrokBot_Files\amoji-cards-sunny-bg-2026-12-01\bigheads_illustrated\`;
  `npm run verify:live` = `OK r2026-12-02.363` on 2026-12-05.
- **Remains:** no `ROW:` in `PHONE_SMOKE.md`; owner phone check. Cards **30–38** were not part of
  this fix — they never had illustrated renders made, which is `J-003`.

### J-003 — Illustrated renders for cards 30–42

- **Opened:** 2026-12-02
- **Status:** open
- **2026-12-05 CORRECTION — the owner was right and the earlier "parked" conclusion was wrong.**
  Asked which link he meant, the owner supplied nine exact URLs under
  `https://monmonmars.github.io/amoji-app/thumbs/bighead/`, and **all nine files exist on disk**:

  | Card | Character | File | Bytes |
  |---|---|---|---|
  | 30 | Pee Saaya | `a97-pee-saaya_bighead.png` | 348,812 |
  | 31 | ETHAN | `a98-ethan_bighead.png` | 306,450 |
  | 32 | MIYORA | `a99-miyora_bighead.png` | 344,274 |
  | 33 | RockRedGradientJK | `a103-rockredgradientjk_bighead.png` | 324,809 |
  | 34 | SimpleBrownSailorJK | `a104-simplebrownsailorjk_bighead.png` | 329,674 |
  | 35 | Serizawa Aoi | `a105-serizawa-aoi_bighead.png` | 333,270 |
  | 36 | AuroraGradHairJK | `a106-auroragradhairjk_bighead.png` | 363,686 |
  | 37 | DM Office Casual | `a107-dm-office-casual_bighead.png` | 320,314 |
  | 38 | Riona | `a109-riona_bighead.png` | 369,242 |

  So **"30 to 42" was literal and correct**: 30–38 use these nine bighead renders, and 39–42 were
  already covered by the sunny-bg pack. Nothing needed generating.
- **Why the earlier search missed them:** it looked for the source art in
  `D:\GrokBot_Files\amoji-cards-sunny-bg-2026-12-01\` and did not look in the app's own
  `apps/web/public/thumbs/bighead/`. The renders were shipping in the repo the whole time. Recorded
  so no future agent repeats a "full-disk search" that omits `apps/web/public/`.
- **Still to do:** the cards for 30–38 must actually **use** these renders instead of the 3D screen
  capture, and 39–42 must be verified on the illustrated pack. The files existing is not the card
  being fixed.
- **Owner:** "This must be the old version. 30 to 42 characters card should has new rendered images."
  → clarified 2026-12-05: *"Here are the full links, ready to copy"*.
- **Source:** same report as `J-002`; the owner expected 30–42, but the supplied art pack covered
  only 17, 18, 25, 26 and 39–46.
- **Changed:** none. Cast **30–38** (`a97-pee-saaya`, `a98-ethan`, `a99-miyora`,
  `a103-rockredgradientjk`, `a104-simplebrownsailorjk`, `a105-serizawa-aoi`,
  `a106-auroragradhairjk`, `a107-dm-office-casual`, `a109-riona`) still carry their
  **2026-10-30** stills in `apps/web/public/thumbs/bighead/`.
- **Evidence:** `D:\GrokBot_Files\amoji-cards-sunny-bg-2026-12-01\bigheads\` contains exactly 12
  rendered ids (the ones in `J-002`); `AMOJI_CARDS_AND_BACKGROUNDS_PROMPTS.md` lists only
  17/18/25/26/39–46. There are **no prompts for 30–38** in that file, so the prompt path named in
  the request does not by itself unblock this row.
- **Remains:** artwork. Someone must write prompts for casts 30–38, bake them from the local VRMs
  in the same style, then ship them and add a phone row. **Blocked on artwork, not code.**

### J-004 — Ship the nine owner-chosen poses/dance motions

- **Opened:** 2026-12-02
- **Status:** shipped, awaiting phone
- **2026-12-05 owner clarification (asked because agents had been guessing):**
  - *"The 89 characters … should they be playable 3D companions, or gallery cards?"* → **playable**.
  - *"The nine poses/motions — do all nine need to be on the curated rail?"* → **"Put pose button at the
    chat room and let me see how the work in my model first."** So the deliverable is a **pose button in
    the chat room** that applies a pose to the character the owner is currently looking at, so they can
    preview it on their own model before it is committed to a rail. This supersedes "does it belong on
    the curated rail" — that decision is deferred until the owner has previewed.
- **2026-12-05 update:** all nine resolved. Five were already live (`C112` #102, `C113` #103,
  `C114` #104, `C121` #114, `Shapeweld_HappyIdle` #133). `C118`/`C119` were retired on a broken
  16-node rig map and are re-converted with the 23-node Sam map and un-retired. `C125`
  ClubDancer04Back shipped as `lib_C197` (#179) and UAL1 `Dance_Loop` as `lib_C198` (#180),
  both added to `DANCE_LEG_CLIP_IDS`. 99 core animation tests and 260 idle/dance tests green.
  **Note:** `*.vrma` is gitignored, so `git add -f` is required or the binaries silently vanish
  from the commit — done for `lib_C197`/`lib_C198`.
- **Owner:** the owner pasted nine paths, one per message:
  `D:\Blender\projects\mon-character\free-library\animations\dance\rokoko\C112_Rokoko_GentleSway.gif`,
  then `C113_Rokoko_DancingMedium.gif`, `C114_Rokoko_DancingParty.gif`,
  `C118_Rokoko_ClubDancer01.gif`, `C119_Rokoko_ClubDancer02.gif`,
  `C121_Rokoko_ThaiChiTake.gif`, `C125_Rokoko_ClubDancer04Back.gif`,
  `D:\Blender\projects\mon-character\free-library\animations\dance\quaternius_ual1\Dance_Loop.gif`,
  and `D:\Blender\projects\mon-character\free-library\animations\idle\shapeweld\Shapeweld_HappyIdle.vrma`.
- **Source:** transcript `96d845d8…jsonl`, owner messages of 2026-12-02 23:09–23:18 HKT
  (extracted query list Q434–Q443).
- **Changed:** `apps/web/lib/idle-library.ts` now carries C112/C113/C114/C118/C119/C121/C125 and
  C165 `ShapeweldHappyIdle`; C125 (gallery label `ClubDancer04Back`) and C03 (`Dance_Loop`) were
  added on 2026-12-05 as **C197** / **C198** because their old C-codes were already the app's
  vendored 3dchat clips. C118/C119 were re-converted and changed from `retired` to playable.
  `apps/web/lib/vrm/plant-feet.ts` and `apps/web/lib/dance-clip-sources.ts` include C197/C198.
- **Evidence:** `npx vitest run tests/idle-picker-c-numbers.test.ts tests/vrma-rest-hips-scale.test.ts`
  = **21/21 + 11/11 pass** on 2026-12-05 14:23 HKT; `lib_C197.vrma` (702,580 B) and
  `lib_C198.vrma` (31,100 B) exist; `lib_C118.vrma` / `lib_C119.vrma` are modified in the tree.
  Changes are uncommitted (C197/C198 VRMAs are staged with `git add`, not committed).
- **Remains:** commit; verify all nine are reachable in the owner-visible picker (C121 is the
  tai-chi motion route, C165 is a picker-only idle); add a phone row and get the owner's look.

### J-005 — No two voice buttons may play the same speaker

- **Opened:** 2026-11-29
- **Status:** in progress
- **Why not `shipped, awaiting phone`:** the build that shipped `.364` **kept** the duplicate buttons and
  labelled them `≈ same system voice`, and the owner subsequently **rejected** that approach in favour
  of deleting them. So the shipped behaviour is the one he asked us to undo; calling this "shipped"
  would tell a reader the row is waiting on his phone when in fact the code needs reversing.
- **2026-12-05 owner clarification — direction changed to DELETE:** asked *"do you want the
  duplicates removed, or kept but made to sound different?"* the owner chose
  **"Delete the duplicate buttons."** The shipped work instead **kept** overflow buttons and
  labelled them `≈ same system voice`. That is now the wrong behaviour and needs reversing: where
  two buttons resolve to the same speaker and cannot be differentiated, the extra button is
  **removed**, not annotated. The honest-label work stays useful only for the transient case where a
  device reports fewer voices than the row was built for.
- **2026-12-05 update — two distinct causes found and fixed:**
  1. The device `speechSynthesis` fallback discarded the button identity and took the first voice
     matching the gender, so every female button in a language resolved to one speaker
     (Zira / Tracy / Huihui). Button id is now threaded through to the device voice choice; where
     the device genuinely has fewer voices than buttons, the button is marked
     `≈ same system voice` instead of silently duplicating.
  2. Cantonese Edge had been narrowed to a single female neural (`HiuMaan`), so 36 characters
     shared 50 pitch/pace treatments of one timbre. `HiuGaai` was restored after re-verifying it
     is present on the live consumer voice list (2026-12-05, HTTP 200, 315 voices), giving
     2 × 10 × 5 = **100 slots for 77 female characters** — all unique.
- **Known ceiling, owner-accepted:** Japanese has only one reachable female neural (`Nanami`),
  giving 50 slots for 77 characters, so 27 Japanese female characters necessarily reuse a
  combination. The cast builder warns instead of throwing. The owner accepted this on 2026-12-05
  rather than have pitch-shifted fakes.
- **Tests:** `voice-device-fallback-plan.test.ts` 13 tests; voice/TTS suite 553 tests green.
- **Also fixed as a blocker:** `edge-cast.ts` threw at module load once the roster passed 50
  females, making the whole app unbootable. It now degrades with a warning.
- **Owner:** "there are many voice button in each language, but they all sound like the same voice.
  Please make sure one voice has one button, each language at least has one male and one fmale
  voice. Can give me more voice if available"
- **Source:** transcript `96d845d8…jsonl`, owner message of 2026-11-29 18:30 HKT. Repeated on
  2026-11-30: "I found out many different voice buttons, but they are the same voice. if they are
  they same, please delete the duplicated voices."
- **Changed:** new `apps/web/lib/voice-synth-plan.ts` assigns each button a distinct device voice or
  marks the shared one; `VoicePicker.tsx` and `TtsVoiceRow.tsx` render the shared-voice note;
  `tts-button-registry.ts` gained `distinctHostedButtons()` / `gttsSpeakerKey()` so `yue` and
  `yue-HK` are not counted as two speakers when the relay is down; `voice.ts` and
  `voice-catalog.ts` updated. Guards added: `voice-no-duplicate-buttons.test.ts`,
  `voice-one-button-one-voice.test.ts`, `voice-distinct-females-per-locale.test.ts`,
  `voice-device-fallback-plan.test.ts`.
- **Evidence:** **red at the time of writing.** `npx vitest run
  tests/voice-no-duplicate-buttons.test.ts tests/voice-one-button-one-voice.test.ts` → both suites
  fail at import with `Error: edge cast: 77 characters and only 1 voices`
  (`apps/web/lib/edge-cast.ts:145`). The cause is the parallel playable-cast work in `J-006`: it
  grew `CHARACTERS` from 43 (36 female) at `HEAD` to 84 (77 female), while the Cantonese/Japanese
  female Edge pool still has one voice × 10 pitch × 5 rate = 50 slots. The same batch's other two
  suites passed 32/32.
- **Remains:** **do not ship this as fixed.** Either widen `edge-cast` capacity (more pitch/rate
  slots or a per-locale id list) or stop putting the new gallery-only cast into `CHARACTERS`; then
  rerun both suites and get a phone row. The 2026-12-01 decision to drop the second Cantonese
  female and the 2026-11-22 decision to keep three Edge voices also need one current answer.

### J-006 — Make the selected 3D models visible as characters

- **Opened:** 2026-12-02
- **Status:** shipped, awaiting phone
- **2026-12-05 update:** `apps/web/public/` was already ~1,057 MB against the GitHub Pages 1 GB
  ceiling, so the VRMs could not be hosted in-repo. 41 characters now load from a Cloudflare
  Worker CDN (`amoji-cast-cdn.monmonmars.workers.dev`), 44 remain local files. Independently
  verified: all 41 URLs return `200` with `access-control-allow-origin: *` and valid `glTF`
  payloads of 14–17 MB; all 44 local model paths exist. Roster is now 85 characters
  (was 43). Owner decision was CDN, female characters first.
- **Known limitation — RESOLVED 2026-12-05.** The Worker did not support HTTP `Range`, so a model was
  one blocking 14–17 MB download. It now does, verified live by the parent with `curl` against
  `.../vrm/a148-iinchou-jk.vrm`: `HEAD` → `200` with `Content-Length: 15243800` and
  `Accept-Ranges: bytes`; `Range: bytes=0-15` → **`206`** with `Content-Range: bytes 0-15/15243800`,
  `Content-Length: 16`; suffix `bytes=-16` → `206 bytes 15243784-15243799/15243800`; unsatisfiable
  `bytes=999999999-` → `416` with `Content-Range: bytes */15243800`; `Access-Control-Allow-Origin: *`
  present on the `206`. 15/15 offline tests pass (`node --test server/amoji-cast-cdn/worker.test.mjs`).
  Also fixed in the same change: `HEAD` had **no** `Content-Length` at all, `OPTIONS` returned `405`
  (now `204`), and `.vrm` had **no** `Content-Type` (now `model/gltf-binary`).
- **Why the source was lost — do not repeat:** the live Worker source was **never in this repo**. It
  lived only in `D:\AI app development\amoji-cast-cdn\` as pure Workers Static Assets, which is
  exactly why `Range` was ignored and why nobody could see the Worker. The source is now committed at
  `server/amoji-cast-cdn/` (4 files, 522 lines, no binaries) with tests and a README. **The deploy
  directory and the repo copy must be kept in sync** — today they are byte-identical (SHA-256 on
  `worker.js` and `wrangler.jsonc`), but they are two copies and will silently diverge if someone
  deploys without copying. Deploy with `cd "D:\AI app development\amoji-cast-cdn"; npx wrangler deploy`;
  rollback config is `wrangler.assets-only.bak.jsonc`.
- **Remaining inherent limit:** the backing store is Workers Static Assets, not R2, so the Worker still
  pulls the whole object server-side on the first request per isolate. The client now streams a `206`
  immediately, but true server-side partial reads would require migrating the models to R2. That is a
  real architectural change, not a bug, and it is **not** in progress.
  **2026-12-05 owner decision — deferred.** Asked whether to leave it, plan an R2 move, or measure real
  phone load times first, the owner chose **"Leave it — streaming already works."** Do not schedule the
  R2 migration and do not describe it as pending work. If a future phone smoke shows a model load that
  is genuinely slow, measure it before proposing storage changes — the client-side streaming fix may
  already have removed the reason for the migration.
- **2026-12-05 parity audit — the roster/cast count gap is NOT a bug, and the "85 vs 84" question is
  closed.** `want-roster.json` holds 85 rows including one deliberately retired row, `a94-rita`
  (`retired: true`, `blendShapeGroups: []` — mute, no expressions). `characters-want.ts` is *generated*
  by `scripts/generate-want-cast.mjs`, which skips retired rows, so 84 is the correct live count.
  Forcing parity would re-ship a mute character and break `cast-tests`' explicit assertion. **Do not
  "fix" the off-by-one.**
  - Also verified: all 41 CDN `modelUrl`s have a basename matching their `modelFile`, all 44 local
    `public/models/want/*.vrm` exist and are >1 KB, every row has a valid gender, and the live split is
    **77 female + 7 male**, within the 100-slot voice ceiling.
  - New guard: `apps/web/tests/want-roster-parity.test.ts` (6 assertions) pins the real contract —
    live ids set-equal cast ids, retired ids stay out **and** stay in `RETIRED_CAST_IDS`, roster `count`
    equals the live count, every cast id is inside `ALL_CHARACTERS`, and female cast ≤ 100.
- **2026-12-05 finding — three live characters are deliberately hidden and this is the only genuine
  "in the list but no card" path:** `HIDDEN_CAST_IDS` in `apps/web/lib/cast-adjust.ts` removes
  `a64-lily-lily-animeit` (badge 14, "damaged"), `a82-renel-bonnie` (22) and `a95-mizu` (28) from the
  picker and story rolls. Their badge numbers stay reserved. **This is separate from the owner's
  newest complaint** — the characters he just added are `a97`–`a99`/`a103`–`a107`/`a109`, none of
  which are hidden, so his "I cannot see them" report was about the **card art** (`J-003`), not about
  hidden cast. Recorded so the two are not conflated. Whether the hide reasons still apply is an open
  question — one is labelled "damaged" and may have been fixed since, but un-hiding a broken model
  would be worse than hiding it, so this needs the owner's call, not an agent's guess.
- **Owner:** "I have selected and added many new 3D models characters, but I cannot see them in the
  character card."
- **Source:** owner report quoted in the 2026-12-05 handoff brief. The same 89 paths arrived in
  `J-001`; this row is the playable/3D half of that request.
- **Changed:** a parallel agent added 41 characters to `apps/web/lib/characters-want.ts` with
  absolute URLs such as
  `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a148-iinchou-jk.vrm` and the matching
  `/img/...png`; `want-roster.json` grew by ~1,100 lines; `castNo.ts`, `cast-library.json` and
  script plumbing changed. The `/cast` gallery itself still says `CAST_LIBRARY_PLAYABLE = false`.
- **Evidence:** `CHARACTERS` is **84** (77 female / 7 male) in the working tree versus **43**
  (36 female) at `HEAD`; `apps/web/public/` is **1,058 MB**, already over the GitHub Pages 1 GB
  ceiling, which is why the models point at the external CDN. No CDN configuration, deployment
  script or CORS proof exists in this repo; the worker host is external to the checkout.
- **Remains:** prove the CDN serves the VRMs with CORS and the right bytes; decide whether these
  characters appear on `/cast`, the selection screen, or both (the gallery is still explicit that
  it is not playable); fix the `edge-cast` capacity break recorded in `J-005`; commit and get a
  phone row. This row is the reason `J-005`'s guards are currently red.

### J-007 — Camera: one finger rotates, two fingers pan

- **Opened:** 2026-12-05
- **Status:** shipped, awaiting phone
- **Owner:** "The previous cameras control by using one finger rotate and two finger to drag is
  fine. How come you have changed right now. I didn't ask you to change."
- **Source:** owner report of 2026-12-05, routed to the camera-gesture task brief. The regression
  was traced to `efd37744` (2026-10-17), which let a PC-only hold-to-pan arm run on touch.
- **Changed:** new `apps/web/lib/camera-gesture.ts` (`resolveCameraGesture`,
  `pointerMayArmPcPan`); `apps/web/components/CompanionCanvas.tsx` now imports it, gates the PC
  pan on `pointerType === 'mouse' && button === 0`, and routes pointer moves through the single
  mapping. Guard: `apps/web/tests/camera-gesture.test.ts`.
- **Evidence:** `npx vitest run tests/camera-gesture.test.ts` = **10/10 pass** on 2026-12-05
  14:23 HKT. `rg` confirms the import at `CompanionCanvas.tsx:128` and the gate at line 1864.
  **Uncommitted**, and there is no `ROW: camera-gesture` in `PHONE_SMOKE.md` yet.
- **Remains:** add the phone row (`ROW: camera-gesture`), commit, and have the owner orbit with one
  finger / pan with two on a real phone. Do not add a second single-pointer camera move.

### J-008 — Mic turns off and cannot be turned back on

- **Opened:** 2026-12-05
- **Status:** open
- **Direction (2026-12-05):** the owner rejects the permission hypothesis; treat this as our regression.
- **2026-12-05 STATE CHECK (verified, corrects two conflicting agent reports):** live is
  **`r2026-12-02.364`** (`786f2d62`), **not** `.363`. That build **does** already contain the mic
  diagnostic card (`micIssue`), the recognizer-failure escalation (`MAX_ATTACH_FAILURES`) and the
  iOS `visibilitychange` session reset. So the owner has been testing a build **with** those fixes —
  and the mic still fails. An agent report claiming "the mic fix was never on the live site, Pixel
  tested `.363`" was **wrong**; do not repeat that summary. The real position is harder: **the
  first-generation fixes are live and did not solve it.**
- **Silent dead-ends that were live in `.364` and are now fixed in the working tree (uncommitted):**
  1. `lib/listen.ts` escalated **`network`** errors the same as a capture failure. `network` is the
     recognizer *service* being unreachable, not this device failing to open the mic, so a few network
     blips killed a healthy session and the mic "turned itself off". Now `network` restarts and only a
     real capture failure escalates.
  2. `service-not-allowed` was rendered as *"browser remembered Don't allow"*, which points at
     Safari › Microphone. On iPhone the actual cause is usually **Dictation switched off**, so the
     owner was sent to a toggle that was already on. Now a distinct `service-blocked` state that names
     `Settings › General › Keyboard › Enable Dictation`.
- **Uncommitted mic work at this moment:** `PreChatAudioGate.tsx` (being rebuilt for `J-028`),
  `listen.ts`, `mic-preflight.ts`, `mic-recovery.ts`, `vad.ts` (+34), `mic-recovery.test.ts`.
  **None of it is on live yet** — that is the current gap between "fixed in the tree" and "the owner
  can feel it".
- **2026-12-05 owner pushback (verbatim):** *"The point is I am using the same setting. It works
  before but not working now. It must be your programming problem"* — and separately
  *"Mic still not working."*
  **The previous entry on this row was wrong to conclude a browser site-permission denial.** The owner
  did not change a setting; the same configuration worked earlier. A permission that was granted does
  not un-grant itself, so "it worked before" is evidence *against* the permission story and *for* a
  regression in our own code. The ledger records this retraction rather than quietly deleting it,
  because an agent that follows this row must not repeat the mistake of sending the owner to
  `chrome://settings`.
  The "blocked / crossed-out mic in the address bar" symptom the owner reported is **consistent with a
  code regression too**: Chrome and WebKit reject `getUserMedia` with `NotAllowedError` when it is
  called **outside a user gesture** (e.g. after an `await`), and Safari shows the mic as crossed out in
  that state. It also rejects instantly when a stored `deviceId: { exact: … }` no longer matches, and
  when a previous `MediaStream` track was left open (`DeviceInUse`). The live code has explicit
  machinery for exactly these cases — `lib/vad.ts` serialises destroy→`getUserMedia` "so off→on does
  not hit DeviceInUse", and several files carry comments about keeping the call inside the tap. A
  refactor that broke that ordering would reproduce every symptom the owner describes.
  **Therefore: treat this as a bug in our code until proven otherwise.** Do not close this row on the
  strength of a correct error message; close it only when the owner's mic opens on his own devices with
  the settings he already had.
- **2026-12-05 16:35 — CAUSE IDENTIFIED (owner-confirmed symptom):** asked what happens when
  tapping the mic on PC Chrome, the owner answered **"the address bar shows the mic is blocked"**.
  That is a **browser-level site-permission denial**, not a code fault: after a denial Chrome (and
  WebKit) reject `getUserMedia` with `NotAllowedError` instantly and silently, forever, with no
  prompt. It explains everything at once — "worked before, stopped recently" (a prompt was denied
  at some point), and failing on **both** PC Chrome and iPhone Safari (each denied independently).
  No application change can override it; the owner must re-allow the microphone per site.
  **User-side fix given:** Chrome — click the microphone icon in the address bar → Always allow, or
  remove `https://monmonmars.github.io` from `chrome://settings/content/microphone`; iPhone —
  Settings → Privacy & Security → Microphone → Safari ON, then the `aA` → Website Settings →
  Microphone → Allow.
  **Code-side obligation (shipped in `.364`):** `classifyMicError` maps `NotAllowedError` →
  `denied` and `micIssueCopy` produces the correct Settings path per device, including the distinct
  dictation-service case. The ledger stays `open` until the owner confirms the mic works, because
  the message being correct is not the same as the mic working.
- **2026-12-05 owner follow-up:** "The mic button and mic still does not work". Questioned: the
  mic **worked before and stopped recently**; devices are **PC Chrome and iPhone Safari** (Safari
  both before and after, so *not* a browser switch); it is broken on **both** platforms.
  Two consequences:
  1. This is a **regression**, not a permissions/iOS quirk. A gesture-timing bug would leave
     desktop working, so that hypothesis is falsified.
  2. The owner's test ran the **live `.363`** build, which did *not* contain the pending
     `mic-recovery` change. That change is now live in `.364` but remains **unproven on device**.
     It must not be recorded as a fix until a phone row proves it.
- **Pending:** `apps/web/lib/mic-recovery.ts` (see below) plus a read-only history bisect to find
  the commit that broke it. `ROW: mic-recovery` still outstanding from the owner.
- **2026-12-05 update:** new `apps/web/lib/mic-recovery.ts` classifies the failure and produces
  actionable copy; `ChatPanel.tsx` now holds the failure reason as state and **clears it on every
  tap**, so a denial or transient error can no longer latch the hero mic off with no explanation.
  Both `try/catch` gaps (the permission probe and `beginVoiceMode()`) are closed.
  `mic-recovery.test.ts` 13 + `mic-auto-on-enter.test.ts` 5 = 18/18 green.
- **Owner:** "The mic turned off. Cannot turn on the mic button. The mic function not working."
- **Source:** owner report of 2026-12-05, routed to the mic task brief.
- **Changed:** new `apps/web/lib/mic-recovery.ts` (classifies `NotAllowedError`, insecure context,
  busy device, missing device, no Speech API; re-probes on every interaction and never memoises a
  failure); `apps/web/lib/mic-preflight.ts` uses it; `apps/web/components/ChatPanel.tsx` imports
  `micIssueCopy` / `micEnvIssue` / `micIssueFromRecognitionError` and re-checks instead of
  latching `micDismissed`. Guard: `apps/web/tests/mic-recovery.test.ts`.
- **Evidence:** `npx vitest run tests/mic-recovery.test.ts` = **13/13 pass** on 2026-12-05
  14:23 HKT. Uncommitted; no mic row in `PHONE_SMOKE.md`.
- **Remains:** iPhone-level proof, especially the sticky WebKit "Don't allow" state; add a phone
  row, then commit.
- **2026-12-05 22:20 — THE "NO VOICE AND NO SOUND AT ALL" HOLE (uncommitted, not live):** the owner
  reported *"Mic button still not working. Now have no voice and no sound at all. Getting worse."*
  Live is still `r2026-12-02.364`, so this is a pre-existing hole, not a new build. Cause:
  `components/RequireChatAudio.tsx` was a pass-through — on mount it called `markChatAudioReady()`
  with **no user gesture** and never rendered the audio gate. Consequences: (1) the room mounted
  before any tap, and every browser refuses audio on a document with no gesture, so her voice,
  music and one-shots were silently dropped — the "no sound at all" symptom; (2) the gate is the
  only place that runs `primeAudioForChatEnter()` / `setVoiceEnabled(true)` /
  `setMasterMuted(false)`, so a persisted mute survived — "no voice"; (3) the gate is the only
  place that calls `requestMic()`, so the in-room mic had nothing — "mic dead". A second defect:
  `hasChatAudioReady()` read `sessionStorage`, which **survives a reload while the audio unlock does
  not**. Fix: readiness is now module-scoped per document (plus a `pagehide` reset); `RequireChatAudio`
  renders `PreChatAudioGate` in place behind an opaque first-paint blocker (same shape as
  `RequireEntryGate`), and a failed gate falls through to the room with a `chat-sound-off` notice
  whose tap primes audio in the gesture. `pre-chat-audio-gate.test.ts` no longer asserts
  `RequireChatAudio` contains `markChatAudioReady` (that assertion *was* the bug); it now pins the
  render-swap, no-mark-on-mount, per-load readiness, reload re-arm and honest fallback.
  `npx vitest run` 480 files / 3776 pass, `npx tsc --noEmit` clean. **Not committed, not on live,
  no phone row** — do not tell the owner it is fixed until a build is deployed and he hears her.

### J-009 — News: summarise first, never dump the article

- **Opened:** 2026-11-29 (first report), re-opened 2026-12-05
- **Status:** in progress
- **Scope note:** the summarise-first half is done and verified; the **length** half is not.
- **2026-12-05 owner clarification — longer:** asked whether the length was right, the owner chose
  **longer, 4–5 sentences with more detail**. The shipped budget is 200 CJK chars / 3 beats, which
  produces the approved 126-character example. It must be widened to roughly 4–5 sentences while
  still dropping promo tails, keeping `12月5日`/`啟德主場館` intact and never splitting a digit from CJK.
  A follow-up agent is raising the budget behind an explicit `NEWS_SUMMARY_MAX_SENTENCES` cap; the row
  stays **in progress** until the longer read-out is heard on a phone. Unit tests passing is not the
  owner hearing it.
- **Owner approved the read-out style on 2026-12-05** ("That reads naturally — ship it").
- **2026-12-05 update:** fixed, verified end-to-end by the parent against the owner's exact pasted
  article. Spoken output is now 126 characters instead of the article body:
  `有條新聞：Stray Kids 12月5日啟德演唱會懶人包。韓國人氣男團Stray Kids世界巡迴演唱會 RUN IT HONG KONG 將於2026年12月5日下午5時正在啟德主場館 Kai Tak Stadium 開唱！呢單新聞由香港01報道。`
  `12月5日`, `2026年12月5日下午5時` and `啟德主場館` are intact; `出發前記得先細閱` and the
  keyword-list labels are gone.
- **Root cause (three attempts missed it):** the outlet hard-wraps *inside* the date (`12` / newline /
  `月5日`) and the feed decoder flattens those newlines to **spaces**, so the body arrived as
  `12 月5日`. That broke title de-duplication and silently emptied the body, which is why the app
  fell back to reading the article aloud. The bug was in whitespace handling upstream of the summary.
- **Honest limit:** this is a deterministic **extractive** summary (real source sentences, promo
  dropped, length capped), not an LLM. The static GitHub Pages build has no model at this step.
- **Tests:** `news-summary.test.ts` 15 + `news-chrome-series.test.ts` 13 = 28 green; `live-tools.test.ts` 111 green.
- **2026-12-05 owner clarification — longer:** asked whether the length was right, the owner chose
  **longer, 4–5 sentences with more detail**. The shipped budget is 200 CJK chars / 3 beats, which
  produces the approved 126-character example. It must be widened to roughly 4–5 sentences while
  still dropping promo tails, keeping `12月5日`/`啟德主場館` intact and never splitting a digit from CJK.
- **Owner:** "The news phase button still non sense. You should summarize first and read."
- **Source:** owner report of 2026-12-05, routed to the news task brief. Earlier verbatim reports:
  "and not directlly read the news online, better make a summary from it." (2026-11-29 18:35) and
  "the news should be a summary , no directlly read" (2026-11-29 19:17).
- **Changed:** `apps/web/lib/live-tools.ts` now has a spoken-summary budget, strips page chrome and
  marketing tails, and joins CJK without inserting spaces; `news-summary.test.ts` covers the
  `12月5日` / `12 5` split and the `出發前記得先細閱！` tail. Parallel agents left
  `tests/__tmp-news-*.test.ts` debug files in the tree — those are not part of this fix.
- **Evidence:** `npx vitest run tests/news-summary.test.ts` = **15/15 pass** on 2026-12-05
  14:23 HKT; `live-tools.ts` is modified (+191 lines) but uncommitted; no `ROW: news-summary`
  in `PHONE_SMOKE.md`.
- **Remains:** commit, add the phone row, and check on the owner's feed that she says a short
  summary, never reads the body, and never splits `12月5日`.

### J-010 — Bump the revision to `.364`+ and deploy once the fixes land

- **Opened:** 2026-12-05
- **Status:** done
- **2026-12-05 update — shipped and verified live:**
  - commit `786f2d62` — "feat(release): ship voice capacity, gestures, mic, cdn cast, news
    (r2026-12-02.364)", 75 files.
  - Live `revision.txt` and `sw.js` `CACHE` both read `r2026-12-02.364` (fetched from
    https://monmonmars.github.io/amoji-app/ after the Pages workflow completed).
  - Pages workflow run `47498624805`: success.
  - **CI run `47498624774` went red on one test** — `camera-gesture.test.ts` asserted the old
    gesture shape was absent from the *whole* of `CompanionCanvas.tsx`, but the same line is
    legitimate in `onPointerDown` (a second finger arms the pinch and clears `panArm`). The
    product was correct; the guard was over-broad. Fixed in `d3026a85` by scoping the negative
    assertion to the move handler and positively asserting the pinch setup remains. 10/10 green.
  - Full suite at release: **3669 passed, 1 failed, 16 skipped** — the single failure was that guard.
- **Owner:** "actually I have opened the github link, and the version is very updated, did you
  uploaded our latest version app on the git hub or we have newer version in PC? please give me
  the latest version link"
- **Source:** transcript `96d845d8…jsonl`, owner message of 2026-11-29 18:22 HKT (Q242).
- **Changed:** nothing yet. All three stamps still read `r2026-12-02.363`:
  `apps/web/lib/revision.ts` `APP_REVISION`, `apps/web/public/revision.txt`,
  `apps/web/public/sw.js` `CACHE` (`amoji-r2026-12-02.363`). `npm run verify:live` = OK.
- **Evidence:** live `revision.txt` = `r2026-12-02.363` on 2026-12-05; `git log -1` = `d7bb3116`.
- **Remains:** do this only after `J-003`–`J-009` have landed and their tests are green. Bump all
  three stamps together, deploy, run `verify:live`, and record the new serial here.

### J-011 — Create this ledger and amend the bible

- **Opened:** 2026-12-05
- **Status:** done
- **Owner:** "seems you always forgot what I just said, and do something totally off, please make a
  record of my request, and write down which one is done and which one is outstanding, and keep
  updating the job list continuously, and make a bible to keep record of important reminder and
  setting and rules and let the follow up agents follow this bible to work. the job list is task
  record to keep track of the work done or outstanding, the bible record the rules that everyone
  should follow, and the rules could be change, the task record always here for history check.
  Please go ahead and make the bible and the task record."
- **Source:** current owner message, 2026-12-05.
- **Changed:** added this file; added `## Owner operating rules (added 2026-12-05)` to
  `docs/USER_PRODUCT_BIBLE.md`; added the ledger to the first `Before coding` step and a
  `When you finish` section in `AGENTS.md`; added `apps/web/tests/owner-job-ledger.test.ts`.
  No application source touched.
- **Evidence:** `npx vitest run tests/owner-job-ledger.test.ts` green (shape, not completion).
  Files are uncommitted by instruction.
- **Remains:** none for the artefact itself. Future agents must append their own rows; history
  rows stay.

### J-012 — Give the owner a demo link for an iPhone

- **Opened:** 2026-12-05
- **Status:** done
- **Owner:** "Can I have a demo link for me to try at my iPhone"
- **Source:** transcript `96d845d8…jsonl`, owner message of 2026-12-05 13:15 HKT (Q493).
- **Changed:** no code. The demo is the live Pages build; the agent was checking `/`, `/chat`,
  `/select`, `/cast`, `/credits` and `revision.txt` when the captured transcript ends.
- **Evidence:** `https://monmonmars.github.io/amoji-app/chat` is live at
  `r2026-12-02.363` (`npm run verify:live`, 2026-12-05).
- **Remains:** the owner has not reported back from the iPhone yet. That result belongs to the
  product rows above, not to this link request.

### J-013 — Idle numbers on the left, poke voices on the right, never covering her

- **Opened:** 2026-11-30
- **Status:** shipped, awaiting phone
- **Owner:** "I can see you added the idle buttons at the chat room, but while I select the button,
  you have blocked the view of the character, can you please make the button one by one showing at
  the chart room, using very small number buttons, at the chat room left side or right side empty
  space, so I can see the character immediately while I selected the button. and beside the idle
  button, please add the POKE voice buttons on the chat room empty spce. left side idle buttons,
  right side poke voice button."
- **Source:** both `OWNER_REQUEST_LOG.md` and transcript, 2026-11-30 (Q?).
- **Changed:** the full-screen idle sheet was deleted, not restyled. `ChatIdlePokeRails.tsx` mounts
  two narrow columns; left = one numbered idle chip per row, right = every shipped poke line;
  geometry is asserted in `lib/chat-rails-geometry.ts`. Shipped via #639/#657.
- **Evidence:** `PHONE_SMOKE.md` line 91 carries `ROW: chat-rails DEVICE: <model>`; live r352
  carried the rails. The id-picker sheet from r282 is recorded as superseded in `J-018`.
- **Remains:** owner phone row. **Not done.**

### J-014 — Poke direction and poke speech were wrong

- **Opened:** 2026-11-29
- **Status:** shipped, awaiting phone
- **Owner:** "the poke move still the wrong side, totally reversed on front and back" and "the side
  45 degree poke move is good, but the front and back poke is reversed, and the side poke become
  blended to front or back, side poke should blend to the other side"
- **Source:** transcript `96d845d8…jsonl`, owner messages of 2026-11-29 18:23–18:25 HKT
  (Q243, Q244). Also "the poke talk is very weird, not make sense" (Q245).
- **Changed:** r286 restored same-side lateral lean; r291/#562 anchored the lateral component to
  the finger's screen side and widened the side band; the r290 axial front/back fix is preserved.
  Guards: `poke-side-lean.test.ts`, `poke-lean-direction.test.ts`.
- **Evidence:** `OWNER_REQUEST_LOG.md` 2026-11-24 entry and `PHONE_SMOKE.md` line 453
  (`ROW: poke-side`). The r291 tests are on `main`.
- **Remains:** owner phone row. **Not done.**

### J-015 — Star screen close-up and a closer startup

- **Opened:** 2026-12-01
- **Status:** shipped, awaiting phone
- **Owner:** "the watch star screen, better have a close up of the character , big head side view
  watching upward to the sky, and right next to you, on your side. and allow drag and scroll the
  sky, lets see if we can use real sky stars map" / "please add a quit button for the watch star
  screen, or it will not jump back to normal chat room. and please hide other functions buttons or
  willl have mixed. make it like a game screen , like the other game, use a unique UI" / "please
  make the start up chat room character closer. now too far."
- **Source:** transcript `96d845d8…jsonl`, owner messages of 2026-12-01 20:59–21:04 HKT
  (Q375–Q377).
- **Changed:** #653 closer startup framing (1.518 m); #654 a star screen with a real quit; #656 the
  real Hipparcos sky, draggable; #659 z-layer fix so the close-up is not buried.
- **Evidence:** `PHONE_SMOKE.md` lines 124 and 131 carry `ROW: star-gaze` and
  `ROW: startup-framing`; live r352 carried the train.
- **Remains:** owner phone rows. **Not done.**

### J-016 — BGM too loud; female voices too flat/robotic

- **Opened:** 2026-11-29
- **Status:** open
- **Split note (2026-12-05):** this row covers **two** complaints. The **BGM half** is now tracked
  separately by **`J-026`**, where the owner gave a real target ("much quieter — barely audible under
  her voice"); do that work there and do not fix BGM twice. What remains uniquely here is the
  **flat/robotic female voice** half, which is still unaddressed.
- **Owner:** "1. girls voices too flat. 2. BGM too loud, make it less loud." and "the voice now
  sound like robot, any method to make it more emotion"
- **Source:** transcript `96d845d8…jsonl`, owner messages of 2026-11-29 18:29 and 18:45 HKT
  (Q247, Q251).
- **Changed:** the ambient hum/dings were replaced with broadband beds and an opt-in button tick
  (`PHONE_SMOKE.md` § audio-silent). `voice-emotion-contour.test.ts` exists. No measured change to
  the **music bed loudness** or to the **flat female delivery** is recorded as a closure.
- **Evidence:** `PHONE_SMOKE.md` has `ROW: audio-silent` for hum/dings, not for BGM loudness or
  voice flatness.
- **Remains:** either measure and fix the music bed level and the female emotion contour, or get an
  owner statement that the current build is acceptable. Do not mark this done from the hum fix
  alone.

### J-017 — Package the handoff folder and keep the pack current

- **Opened:** 2026-12-01 (repeated 2026-12-02)
- **Status:** done
- **Owner:** "please packup everything to the handoff folder." / "update all the handoff files"
- **Source:** transcript `96d845d8…jsonl`, owner messages of 2026-12-02 09:19–11:18 HKT
  (Q401, Q402, Q408, Q409, Q414, Q418).
- **Changed:** `docs/HANDOFF_2026-12-02/` was packed and its copy of `HANDOFF_PROMPT.md` re-synced;
  the pack records `r2026-12-01.352` as its frozen snapshot and pins no tip SHA.
- **Evidence:** commits `d60e85c8`, `3584553f`, `0e5a1084`, `39fb5e62`, `879986e6`, `6985a908`;
  docs-only, so no phone row applies. The pack is historical and is not updated after capture.
- **Remains:** none. New handoff requests need a new row.

### J-018 — The r282 full-screen idle picker (superseded)

- **Opened:** 2026-11-22
- **Status:** superseded by J-013
- **Owner:** "how about add small button beside the character in the chat room, and let me press and
  select one by one, give each of them a number C18, C16. etc."
- **Source:** `OWNER_REQUEST_LOG.md` 2026-11-22 entry; merged as r282 / #560.
- **Changed:** a small idle button opened a bottom sheet with one row per idle, C-coded, tap = pin.
  The sheet was a `fixed inset-0` panel with a scrim, so it covered the character — the exact
  complaint that produced `J-013`. #639 deleted it; the rails replaced it.
- **Evidence:** `docs/PROJECT_STATUS.md` § "r282 idle picker (merged — superseded, kept as
  history)"; `PHONE_SMOKE.md` says the old sheet's phone rows are obsolete.
- **Remains:** none. Kept because history is never deleted; read `J-013` for the live state.

### J-019 — Idle clips: planted feet or floating?

- **Opened:** 2026-11-15 (first recorded under R11; still open)
- **Status:** shipped, awaiting phone
- **Owner:** the owner reported that the idle pose was still bad. The original words are not in the
  captured transcript; `USER_PRODUCT_BIBLE.md` § Outstanding records it as **R11**, and
  `PHONE_SMOKE.md` reduces it to the blocking question **“planted or floating?”**
- **Source:** `USER_PRODUCT_BIBLE.md` § Outstanding (R11) and `PHONE_SMOKE.md` § “Idle planted vs
  floating (r280 — blocking question)”; the owner message predates 2026-11-22.
- **Changed:** idle stands were rebuilt through #392, #407 v3, #415 v4, #430 v6 (Quaternius) and
  #432 (honour owner pins); r280 / #556 shipped planted Mixamo **C14 / C15 / C16 / C18** VRMAs.
- **Evidence:** the code is on `main` and live; `PHONE_SMOKE.md` still carries the unanswered
  `ROW: idle-r280 DEVICE: <model>` request, and no reply appears in the tree.
- **Remains:** the owner must look at **C14 / C15 / C16 / C18** on a phone and report planted or
  floating. If floating, switch to the Rocketbox fallback. **Not done.**

### J-020 — Unify cast lighting (R12)

- **Opened:** 2026-11-16
- **Status:** shipped, awaiting phone
- **Owner:** recorded as **R12, “unify cast lighting”**. The original message is not in the
  captured transcript; treat the bible's wording as the record, not as a verbatim quote.
- **Source:** `USER_PRODUCT_BIBLE.md` § Outstanding (R12); `PROJECT_STATUS.md` § Outstanding.
- **Changed:** #408 unified the cast lighting / MToon path on `main`.
- **Evidence:** `USER_PRODUCT_BIBLE.md` marks it “#408 on `main` — phone smoke. **Not Done.**”; there
  is no lighting row in `PHONE_SMOKE.md` and no owner OK.
- **Remains:** a side-by-side phone check that characters no longer change brightness/shadows
  between the stage and the gallery. **Not done.**

### J-021 — The owner's chosen songs disappeared

- **Opened:** 2026-11-23
- **Status:** shipped, awaiting phone
- **Owner:** "oh, for the singing song, I remember I have selected songs for the previous agents
  from the previous agent library, seems you have lost it"
- **Source:** transcript `96d845d8…jsonl`, owner message of 2026-11-23 23:02 HKT.
- **Changed:** the owner's **2026-11-18 picker export** (77/77 rows reviewed, 13 採用 / 64 刪除) was
  restored: sung picks are `sing-m-happy-birthday`, `sing-m-shenandoah`, `sing-f-soave-long`; the
  four default songs the app had been shipping (twinkle, silent-night, joy, bed-lullaby) were all
  刪除 in that export. Picks now live in `owner-perf-selection.json`,
  `owner-music-allowlist.json` (`deletedClipIds`) and `owner-picker-selection.json`.
- **Evidence:** `docs/OWNER_RESOURCE_LIBRARY.md` § “Restored 2026-11-23”; guard
  `apps/web/tests/owner-song-picks.test.ts`. No `ROW:` in `PHONE_SMOKE.md`.
- **Remains:** owner phone check that a sing chip plays a song she actually kept. **Not done.**

### J-022 — Search and play music from YouTube/streaming instead of pre-downloading

- **Opened:** 2026-11-23
- **Status:** blocked
- **Owner:** "Do you think you can make the character search and play music from YouTube or other
  streaming platforms. So we don't need to pre download any music or song"
- **Source:** transcript `96d845d8…jsonl`, owner message of 2026-11-23 23:56 HKT.
- **Changed:** nothing shipped. The feasibility answer is recorded: dance/lip-sync needs
  `createMediaElementSource` → `AnalyserNode`, which cannot read audio from a cross-origin YouTube
  iframe; the app would get "song plays, character does not move" — the exact complaint that
  produced the current music work. Spotify/Apple Music are the same. A CORS-open royalty-free
  source is the only route that keeps motion.
- **Evidence:** no code, no test, no commit. The analysis is in the 2026-11-23 reply, not in the tree.
- **Remains:** an owner decision — accept a silent character (no dance/lip-sync) for streaming
  search, or stay with CORS-clear files. **Do not implement either without that answer.**

### J-023 — Chat history words stick to the background

- **Opened:** 2026-11-24
- **Status:** shipped, awaiting phone
- **Owner:** "the chat history , the words seems stick to the background ,please add 10 to 25
  percent grey background for the chat history, in gradient from bottom to top . and keep the
  words in light color."
- **Source:** transcript `96d845d8…jsonl`, owner message of 2026-11-24 00:36 HKT.
- **Changed:** a bottom-strong translucent scrim behind the chat history: `a9e5ffe1` (PR #579) added
  it, `61440649` darkened the clear-grey version and dropped the backdrop blur. The rule and the
  owner quote are recorded at `apps/web/app/globals.css:420` (`chat-history-scrim`).
- **Evidence:** commits `6972c4ef` / `61440649`; `.chat-history-scrim` exists in `globals.css`. No
  `ROW:` in `PHONE_SMOKE.md`.
- **Remains:** owner phone check that light text now separates from the background at 10–25% grey.
  **Not done.**

### J-024 — Poke voice button in the chat room, and use any newly available TTS

- **Opened:** 2026-12-05
- **Status:** in progress
- **Owner:** "The poke-voice gallery is at `D:\GrokBot_Files\amoji-reaction-sfx-library\gallery.html`.
  The newest clips are on the “New poke (2026-12-02)” and “New poke (2026-12-02 pm)” tabs (through
  CMA00652). The TTS catalog is at `D:\GrokBot_Files\libraries\tts-voices\tts-voices-catalog.html`.
  Both are linked from the main library index: `D:\GrokBot_Files\libraries\index.html` (last updated
  14:29 HKT on 2 Dec, Asia/Hong Kong). Please check it any new TTS that we can use. and add the poke
  voice button to the chat room."
- **Two parts:** (a) audit the new poke clips up to `CMA00652` and any usable new TTS voice;
  (b) add a poke-voice picker to the chat room, reusing the existing poke path rather than building
  a second one.
- **Changed:** the picker is built and tested — new `lib/poke-voice-picker.ts`,
  `components/PokeVoicePicker.tsx`, `tests/poke-voice-picker.test.tsx`; modified `app/chat/page.tsx`
  (+13), `lib/prefs.ts`, `lib/voice-clips.ts` (+8), `lib/early-audio-preload.ts` (+5); 10 MP3s in
  `public/voice-clips/cma-reaction/`. **66/66 green** across picker, rails and clips; `tsc` clean.
  **But it is hidden**: `POKE_VOICE_IN_CHAT_ENABLED = false` in `lib/poke-voice-picker.ts` per the
  owner's `J-029` quarantine decision. Uncommitted, not live, not visible.
- **2026-12-05 audit result — the TTS question has a definitive answer: there is NO usable second
  Japanese female neural voice.** The owner asked us to check whether the catalog offers one. It does
  not.
  - Edge `ja-JP` exposes exactly two voices, `NanamiNeural` (F) and `KeitaNeural` (M). `AoiNeural` and
    `MayuNeural` appear in catalogs but return **1007 Unsupported Voice** from the free read-aloud
    endpoint — they are not servable.
  - Every other Japanese female option needs local weights this repo does not have (Kokoro
    `jf_alpha`, Piper `ja_JP-natsuya`, MeloTTS, VOICEVOX, Style-Bert-VITS2, Bark) or carries a licence
    our policy rejects (XTTS-v2 non-commercial/CPML, Llasa-1B CC-BY-NC, JyutVoice research-only). The
    newer catalog rows (tiny-voca-chinese, Vachik, VelvetVoice, Chotu, cyclone-mini, Mithi Mini,
    Sophon-Realtime, Haru-4B, Flock Speech) are **link-only with no weights**.
  - **The accepted gap is therefore exhausted, not merely postponed:** 77 Japanese female characters
    share `NanamiNeural` across 50 voice/pitch/pace slots, wrapping combinations. Do not re-open this
    as "find another JA female voice". The only real remedies are a paid multi-speaker engine or
    recruiting more JA female voices — owner decisions, not engineering tasks.
  - **2026-12-05 OWNER DECISION — accepted.** Asked whether to accept the gap or pursue a paid
    multi-speaker engine, the owner chose **"Accept it — 50 variations is enough for Japanese."**
    This is **closed**. Do not add a row for it, do not re-audit the TTS catalog for a second JA
    female voice, and do not describe the wrap as a bug. One `console.warn` at module load is the
    intended behaviour and must not become a crash.
- **2026-12-05 poke clip audit:** the two new tabs hold **97 clips** (`CMA00556`–`CMA00652`), all on
  disk, 0.92 MB, 10 female / 87 male, licences 68 CC0 + 14 CC-BY-3.0 + 11 CC-BY-4.0 + 4 CC-BY-SA-4.0,
  no NSFW flags, **zero byte-identical duplicates** of anything shipped. **4 unusable** for exceeding
  the 1.2 s reaction window (`CMA00556` 1.384 s, `CMA00559` 1.985 s, `CMA00622`/`CMA00625` 1.202 s).
  The **4 CC-BY-SA 4.0** takes are deliberately unwired — share-alike would propagate to the bundle;
  owner decision if ever wanted. **10 wired** (all CC0, 0.44–1.07 s, +0.108 MB): `CMA00557`,
  `CMA00560`, `CMA00561`, `CMA00565`, `CMA00566`, `CMA00621`, `CMA00623`, `CMA00624`, `CMA00642`,
  `CMA00645`.
- **WARNING for whoever re-enables the poke voice:** `POKE_REACTION_SFX` labels **all seven rail clips
  as female**, so a male character's picker offers only male takes while his room's rail previews
  female yelps. **Pre-existing**, lives in `ChatIdlePokeRails` / `CompanionCanvas`, which this work was
  not allowed to touch. Fix before re-enabling or the male cast has a mismatched voice in his room.
- **2026-12-05 gender fix — the rail is now gender-aware (uncommitted, not live).** Added
  `POKE_REACTION_MALE_SFX` + `pokeReactionSfx(family, gender)` in `lib/cma-reaction-gallery.ts`
  (`POKE_REACTION_SFX` stays the female/legacy default, seven families and order unchanged);
  `playPokeRailSfx(variant, gender)` in `lib/poke-rail-sfx.ts`; the chat room passes
  `rosterGender(character.id)` from `lib/cast-adjust.ts` at `app/chat/page.tsx` — no second gender
  table, and neither `CompanionCanvas.tsx` nor `camera-gesture.ts` was touched. Male takes:
  ouch `CMA00566` 0.705 s · oh `CMA00560` 0.967 s · what `CMA00549` 0.679 s · yelp `CMA00565`
  0.758 s · arrr `CMA00642` 0.575 s · huh `CMA00498` 0.444 s. **There is no male `gasp`** on disk;
  the gasp chip uses the male cartoon-surprised `CMA00487` (0.470 s) as an explicit proxy, not the
  female clip. Rejected over 1.2 s: `CMA00552` 1.384 s, `CMA00553` 1.228 s, `CMA00554` 2.429 s,
  `CMA00555` 2.011 s. 88/88 tests incl. `camera-gesture.test.ts`, `tsc` clean. `POKE_VOICE_IN_CHAT_ENABLED`
  remains `false`.
- **Evidence:** the two gallery files exist on disk as stated by the owner; the existing poke path
  is `apps/web/lib/voice-clips.ts` (`recordedPokeClip`, `clipFile`, `clipLibraryFile`) plus
  `tests/poke-speech-idle-gate.test.ts`. No owner `ROW:` yet.
- **2026-12-05 OWNER DECISION — no female fallback for male characters.** Asked what should happen
  when a family has **no male recording**, the owner chose **"Skip that sound for male characters
  entirely."** So if `what`/`huh`/`gasp` (or any family) has no male take, a male character simply
  plays **nothing** for that poke rather than borrowing the female clip. Rationale: a male character
  making a female noise is a worse outcome than a missing one-shot, and it is the kind of mismatch the
  owner notices instantly. Do not add a silent fallback later "to avoid a hole" — the hole is the
  accepted behaviour.
- **Remains:** male takes selected per family, gender threaded from `rosterGender`, then the release.
  The picker stays behind `POKE_VOICE_IN_CHAT_ENABLED = false` until the mic is confirmed.
  **Not done.**
- **When done:** append the new clips wired, the TTS verdict table, and the MB added to
  `apps/web/public/`.

### J-025 — Pose button in the chat room, so the owner can preview a pose on their model

- **Opened:** 2026-12-05
- **Status:** open
- **Owner:** "Put pose button at the chat room and let me see how the work in my model first"
- **Why:** the nine poses from `J-004` are wired into the idle/dance library, but the owner cannot
  judge them on their own character before they are committed to a curated rail. This row is the
  preview surface: a button in the chat room that applies a chosen pose to the character on stage so
  he can look at it on the model he actually uses.
- **Changed:** nothing yet.
- **Evidence:** the pose clips exist and are playable (`idle-library.ts`, `lib_C197`/`lib_C198`,
  `dance-clip-sources.ts`); the app already applies poses to the live VRM through
  `apps/web/lib/vrm/plant-feet.ts` and the idle picker. Reuse that path rather than a second one.
- **Remains:** add the chat-room control, wire it to the existing pose application path, and let the
  owner preview. Whether any pose graduates to a curated rail is the owner's call **after**
  previewing. **Not done.**

### J-026 — BGM is too loud; make it much quieter

- **Opened:** 2026-12-05
- **Status:** open
- **Owner:** "BGM too loud" (see `J-016`), clarified 2026-12-05 as **"much quieter — barely audible
  under her voice"**.
- **Why it could not close before:** "too loud" had no target, so any change would have been a guess.
  The target is now explicit: the music bed must sit well below her speaking voice.
- **Comply:** lower the chat music bed substantially rather than by a token amount, and keep it
  resolvable — the owner wants to hear her, not silence the music entirely.
- **Changed:** nothing yet.
- **Evidence:** no phone row; `J-016` records the original report and remains open alongside this
  row. The music bed lives in the chat audio path, not in `public/`.
- **Remains:** measure the current level against her TTS output, lower the bed, and verify on a phone
  that speech is clearly dominant. **Not done.**

### J-027 — Protect `main` from direct pushes

- **Opened:** 2026-12-05
- **Status:** done
- **Owner:** asked *"Do you want me to lock `main` so nothing can be pushed to it directly?"* → **"protect"**.
- **Why:** a commit authored by `privacy-audit@users.noreply.github.com`, titled
  *"ci: temporary annotation probe (not for main)"* (`f1232d67`), landed directly on `main`. It added
  `.github/workflows/ci-debug.yml` and **deleted 226 lines of this ledger and 19 of the bible**,
  including the `J-008` mic retraction. The content was restored in `ceedd4ea` and the probe removed,
  but a later agent reading the file in between would have inherited the wrong record — the exact
  failure this file exists to prevent.
- **Changed:** GitHub branch protection on `main` — pull request required (0 required approvals, so an
  author may self-merge and the flow is not blocked), `enforce_admins` on, force-push off, deletion
  off. Verified by reading the setting back after applying it. `AGENTS.md` now documents the branch →
  PR → merge flow and two hard rules that would have prevented the collateral: **stage explicit
  paths, never `git add -A`** in a shared tree, and **never `git reset` the shared branch** to tidy up.
- **Evidence:** `enforce_admins: true`, `pr_required: true`, `force_push: false`, `deletions: false`.
  Only three workflows remain tracked: `ci.yml`, `pages.yml`, `publish.yml`.
- **Remains:** none. If a genuine emergency hotfix is needed, protection must be lifted deliberately
  and re-applied — the escape hatch exists, but it is not silent.

### J-028 — A pop-up before the chat room that turns on voice and the mic

- **Opened:** 2026-12-05
- **Status:** in progress
- **Owner:** "The mic still not working. Please show a pop up of mic on to turn on all voice and mic
  before enter the chat room"
- **Why this is a separate row from `J-008`:** `J-008` is the question "why is the mic dead". This row
  is the owner's chosen **shape of the fix** — do not let a code fix in `J-008` be recorded as closing
  this one. Both must be true: the mic works, **and** the owner is asked to switch on voice + mic at
  the door rather than discovering a dead button inside the room.
- **Why a gate also helps technically:** Chrome and Safari grant `getUserMedia` only inside a live
  user-gesture task. Acquiring the permission once at the door, on a real tap, is both the UX the owner
  asked for and the most probable cure for a mic that was being requested after an `await`.
- **Shape required:** three clearly labelled items — **voice/sound on**, **microphone on**, **location**
  — each individually actionable with honest live state (not asked / asking / on / blocked / no
  device / busy). **Busy must not be reported as blocked**, and a retry must genuinely re-prompt.
  The owner reads Chinese, so the new copy must be native in `en`, `yue`, `zh`, `ja`.
- **Do not hard-block entry on a denied mic.** The mic is optional for typing; trapping the owner out
  of his own app would be worse than a clear warning. This is an agent decision, stated here so it can
  be overruled.
- **Existing surface:** `apps/web/components/PreChatAudioGate.tsx` at `/gate/audio` already has an
  `allowMic()` and a mic re-probe on entry, so this is a rebuild of the existing gate, not a new screen.
  Do not add a second gate.
- **Changed:** nothing yet — the gate rebuild is in flight.
- **Evidence:** the gate mounts at `app/gate/audio/page.tsx` and already imports `requestMic`,
  `passEntryGate` and `setMicPreflightSession`, which is why this is a rebuild rather than a new build.
- **2026-12-05 22:20 — the pop-up now actually appears at the door (uncommitted, not live):**
  `RequireChatAudio` renders `PreChatAudioGate` **in place** on `/chat` whenever this document load
  has not answered it, instead of marking audio ready and letting the room mount. First `/chat` load,
  reload and PWA relaunch all show the voice + microphone + location door; answering it (Enter is
  always enabled) mounts the room in place with no redirect. Coming through `/gate/audio` in the same
  document does not double-ask. A gate that fails to render falls through to the room with a
  `chat-sound-off` notice rather than trapping the owner. The gate passes its honest `audioHeard`
  answer to the guard, so "no sound" is shown in the room instead of being silent. Tests:
  `pre-chat-audio-gate.test.ts` 20/20 (incl. new per-load readiness + reload re-arm), full suite
  3776 pass. **Not live; the owner has not seen this pop-up yet.**
- **Remains:** the gate rebuild, then the owner entering the chat room and confirming the pop-up
  appears and the mic is live. **Not done.**

### J-029 — Hide the poke voice in chat until the mic is confirmed working

- **Opened:** 2026-12-05
- **Status:** open
- **Owner:** asked whether to keep the other in-flight changes out of the release while the mic is the
  open wound, the owner chose **"Auto-hide the poke voice in chat until the mic is confirmed working"**.
- **Why:** the poke voice picker (`J-024`) was added to the chat room the same day the mic broke. Two
  new audio surfaces in one room makes the owner's own mic test ambiguous — a silent poke clip could be
  mistaken for a dead microphone. Removing it from the room removes that confusion.
- **Comply:** hide it with a **single reversible flag** (not by deleting the picker or its audio). It
  must be trivially re-enabled when the owner confirms the mic, and the poke clips should stay on disk
  so nothing has to be re-imported. Do not delete the component, the clips, or the tests.
- **Important:** this is **temporary quarantine, not rejection**. `J-024` is not cancelled — the poke
  voice returns when the mic is confirmed. Do not record `J-024` as abandoned or superseded.
- **Remains:** the flag, then the release, then the owner confirming the mic. **Not done.**
- **Changed:** nothing yet.
- **Evidence:** the poke voice picker is uncommitted working-tree work; the mic suites
  (`mic-recovery`, `mic-auto-on-enter`, `entry-gate`, `early-audio-unlock`, `pre-chat-audio-gate-stop`)
  are 63/63 green, so the mic layer is ready to release independently of the poke surface.

### J-030 — The chat room opens with no sound because the audio gate is skipped

- **Opened:** 2026-12-05 (owner report 22:18 HKT)
- **Status:** in progress
- **Owner:** "Mic button still not working. Now have no voice and no sound at all. Getting worse."
- **Live at the time of the report:** `r2026-12-02.364` — **verified, unchanged.** This is therefore **not**
  a new deployment regression. It is a pre-existing hole in `.364` that the owner has now reached from a
  new direction, which is why it looks like it got worse.
- **ROOT CAUSE (found by the parent, not guessed):** `apps/web/components/RequireChatAudio.tsx` is a
  pass-through that declares success instead of checking it:
  ```tsx
  useEffect(() => {
    if (!hasChatAudioReady()) markChatAudioReady();   // marks READY immediately, never asks
  }, []);
  return <>{children}</>;
  ```
  It never renders `PreChatAudioGate`, so the room mounts **without any user gesture**. That single
  hole produces all three of the owner's symptoms at once:
  1. **No sound at all** — Chrome and iOS Safari refuse all audio on a document until a real gesture
     unlocks it. Nothing is unlocked, so her voice, the music and every one-shot are silently refused.
  2. **No voice** — the gate is the only caller of `primeAudioForChatEnter()`, `setVoiceEnabled(true)`
     and `setMasterMuted(false)`.
  3. **Mic dead** — `requestMic()` lives only in the gate, so the microphone is never requested and the
     in-room button has nothing to work with.
- **Second defect in the same area:** `hasChatAudioReady()` stores its flag in `sessionStorage`, but the
  browser's audio unlock is **per document**. A reload keeps the flag while losing the unlock, so even a
  successful earlier gate leaves the next load silent.
- **Why it "worked before and stopped":** passing the entry gate, then reloading `/chat`, reopening the
  PWA or restoring the tab now lands directly in the silent room. The owner was right that his settings
  never changed; the earlier permission-denial theory recorded in this row was **wrong** and is retracted.
- **The bug was written down as a test.** `apps/web/tests/pre-chat-audio-gate.test.ts` asserts
  `RequireChatAudio.tsx` contains `markChatAudioReady` — a regression test that enforces the defect.
  It must be replaced, not satisfied.
- **Changed:** in progress. The fix makes `RequireChatAudio` render the gate in place (the same
  render-swap shape as `RequireEntryGate`), scopes readiness to the document load, never hard-blocks the
  room, and keeps typing usable without sound.
- **Evidence:** `RequireChatAudio.tsx` read in full tonight — it imports only `hasChatAudioReady` and
  `markChatAudioReady` and returns `<>{children}</>`; it has no reference to `PreChatAudioGate`,
  `primeAudioForChatEnter`, `setVoiceEnabled` or `requestMic`. `app/chat/page.tsx:56-58` wraps
  `ChatRoom` in it. `RequireEntryGate.tsx:48` shows the correct render-swap pattern to copy. Live
  `revision.txt` fetched at 22:18 HKT and matched `.364`, proving no new deploy caused this.
- **This row also delivers `J-028`.** The owner's requested pop-up and the fix for the silence are the
  same change. Do not close `J-028` separately on the strength of a passing test; close both only when
  the owner confirms sound and mic on his phone.
- **Remains:** the fix, then a release, then **live verification by fetching `revision.txt` before the
  owner is asked to test** (bible rule 12). **Not done.**
- **2026-12-05 owner decision — ship this alone.** Asked whether to release the fix on its own or hold it
  to bundle the other pending work, the owner chose **"Ship this fix on its own as soon as it's ready."**
  So the release for this row contains **only** the audio-gate fix. Do **not** fold in the poke voice
  (`J-024`/`J-029`), the pose button (`J-025`), the BGM change (`J-026`), the card art (`J-003`) or the
  male poke voices. One change, so a failed phone test can only mean one thing.

### J-031 — Left idle rail: keep only chips 8 and 9, replace 1–7 with other poses

- **Opened:** 2026-12-05 (22:21 HKT)
- **Status:** shipped, awaiting phone
- **2026-12-05 23:20 — owner clarified, and the 25-chip rail is committed.** Asked what "another
  poses" meant, the owner answered verbatim: *"Keep the existing 8 and 9 as it is. The new added
  number will add on from 9. Please add another 15 new number and new poses. Which is from 10 to 25.
  At the chat room left."* So chips **8/9 stay exactly as they are** (`lib_C158` Street /
  `lib_C159` ShowOff), **1–7 are seven new poses**, and **10–25 are sixteen more**.
- **15 vs 16 — recorded because the arithmetic is ambiguous:** he said "15 new" but named the range
  "10 to 25", which is **sixteen** numbers. The explicit range was treated as the concrete signal,
  so the rail carries **25 chips**. If he meant fifteen, the free trim is chip 25 (`lib_C04`).
- **Committed order 1–25** (emitted verbatim from `lib/idle-rail-ship-set.ts`):
  1 `lib_C113` Hip-hop · 2 `lib_C114` Dance party · 3 `lib_C111` Robot dance · 4 `ThumbsUp`
  Thumbs up · 5 `Cheer` Big cheer · 6 `YesCheer` Hurray · 7 `TaDa` Ta-da! ·
  **8 `lib_C158` Street (KEEP)** · **9 `lib_C159` ShowOff (KEEP)** · 10 `lib_C120` Kata ·
  11 `lib_C121` Tai chi · 12 `lib_C122` Draw sword · 13 `lib_C123` Sword taunt ·
  14 `lib_C146` Punch jab · 15 `StompAngry` Angry stomp · 16 `PlayPunch` Playful punch ·
  17 `Bow` Bow · 18 `lib_C112` Gentle sway · 19 `lib_C25` Bored · 20 `Thinking` Thinking ·
  21 `lib_C42` Glance around · 22 `Relax` Stretch out · 23 `IdleMixamoArmStretch` Arm stretch ·
  24 `IdleQuaterniusHuman` Easy stand · 25 `lib_C04` Simple stand.
  Every chip is a distinct situation (`purposeKey`), playable, with its VRMA present; no
  `ARMS_INTO_TORSO_CLIP_IDS` row is on the rail.
- **Owner:** "In the chat room. Only keep 8 and 9 the idle pose on the left side. And delete and
  replace 1 to 7 to another poses."
- **What was on the rail before this change** (dumped from `resolveIdleRail()`, not assumed):

  | # | clipId | situation |
  |---|---|---|
  | 1 | `IdleInnersceneSam` | Settled |
  | 2 | `IdleRpmFStanding001` | Relaxed |
  | 3 | `IdleMixamoIdle` | Attentive |
  | 4 | `IdleMixamoBreathing` | Breathe |
  | 5 | `IdleMixamoHappy` | Cheerful |
  | 6 | `lib_C156` | Celebrate |
  | 7 | `lib_C157` | Wave |
  | **8** | **`lib_C158`** | **Street — KEEP** |
  | **9** | **`lib_C159`** | **ShowOff — KEEP** |

  So "keep 8 and 9" means keeping **Street** and **ShowOff**, and removing the seven calm/neutral
  poses that preceded them. The two he kept are the most expressive rows, so the seven replacements
  were chosen as expressive poses, not more calm standing idles.
- **Constraint that made this non-trivial:** `resolveIdleRail()` in `lib/idle-rail-poses.ts` used to
  build the rail from the owner 採用 list plus enabled rail toggles, then **top up from the table to
  reach the 9-chip minimum**. Slots 6–9 were that top-up, not owner picks, so deleting rows re-topped
  up with the same table order and silently undid the change. The fix is an explicit committed order
  (`lib/idle-rail-ship-set.ts`) that the resolver emits verbatim; **`IDLE_RAIL_MIN` is now 25** and
  `IDLE_RAIL_MAX` is 25. Top-up survives only as a fallback and cannot re-order the committed list.
- **Ambiguity — resolved by asking, not guessing:** "replace 1 to 7 to another poses" did not name the
  seven. Which seven they are is the owner's aesthetic call; the answer above now governs.
- **Height (25 chips in one column):** 25 × 44 px does not fit the phone band, so the left column
  scrolls vertically at the unchanged 44 px tap target and carries a 10 px bottom fade as the "more
  below" cue. The right poke rail stays non-scrolling. No chip is silently dropped, and the column
  still stops above the mic orb / input row.
- **Remains:** the owner's look at the 25-chip rail on a real phone. **Not done** — merged is not done.
- **Changed:** new `apps/web/lib/idle-rail-ship-set.ts` (committed 25-id order);
  `apps/web/lib/idle-rail-poses.ts` re-ordered to the 25 shipped rows plus the off-rail catalogue and
  `IDLE_RAIL_MIN` raised 9 → 25; `apps/web/lib/idle-chat-picker.ts` no longer re-sorts by C-code, so
  the number the owner taps is the ship-set number; `apps/web/components/ChatIdlePokeRails.tsx` left
  column scrolls with a bottom fade; `apps/web/lib/prefs.ts` gained 23 name/purpose pairs in
  en/yue/zh/ja (chips 8 and 9 keep their existing copy); `apps/web/tests/chat-rails.test.tsx` and
  `apps/web/tests/idle-picker-c-numbers.test.ts` updated; new guard
  `apps/web/tests/idle-rail-25.test.ts`.
- **Evidence:** `npx vitest run tests/idle-rail-25.test.ts tests/chat-rails.test.tsx
  tests/idle-picker-c-numbers.test.ts` = **70/70 pass**; full `npm test -- --run` in the shared tree =
  **482 files passed, 3788 passed, 3 skipped**; `node scripts/check-repo-hygiene.mjs` = ok;
  `npx tsc --noEmit` = clean. `resolveIdleRail()` returns exactly 25 entries, `poses[7] = lib_C158`,
  `poses[8] = lib_C159`, `toppedUp`/`dropped`/`missingClipIds` all empty.

### J-032 — Frozen revision marker left returning clients on stale service-worker bundles

- **Opened:** 2026-12-05
- **Status:** done
- **Owner:** reported that the live site still showed the old character card art for cards 30–42 and
  asked whether GitHub Pages deployment was delayed. (These are the words recorded in the task brief;
  the captured owner message is not in this file's transcripts.)
- **Diagnosis:** GitHub Pages was **not** delayed — run `47530774136` for `3b31b8bc` concluded
  success. `lib/bighead.ts` already maps all nine J-003 ids (`a97`–`a109`) and `SelectionBoard` passes
  `bigheadPath(c.id)` to `ModelThumb`, which prefers it over the release still; all nine
  `public/thumbs/bighead/<id>_bighead.png` files are tracked and return HTTP 200. The real defect was
  the app version marker: `APP_REVISION`, `public/revision.txt` and the `sw.js` `CACHE` name had been
  frozen at `r2026-12-02.364` since 2026-12-02 while user-facing commits kept merging, so a returning
  device kept the old service-worker cache forever. Fresh visitors saw the new cards; the owner's
  phone did not.
- **Changed:** bumped all three stamps together from `r2026-12-02.364` to **`r2026-12-05.365`** —
  `apps/web/lib/revision.ts` (`APP_REVISION`), `apps/web/public/revision.txt` (bare value, trailing
  LF) and `apps/web/public/sw.js` (`var CACHE`). No product behaviour change; shipped in PR #697,
  merged as `515da6e3`.
- **Evidence:** full suite `npm test -- --run` = **480 files passed, 3776 tests passed, 3 skipped**;
  `node scripts/check-repo-hygiene.mjs` = ok. Pages run `47531864065` for `515da6e3` concluded
  **success**, and the live site then served `revision.txt` = **`r2026-12-05.365`** and `sw.js` =
  **`var CACHE = 'amoji-r2026-12-05.365';`** (both fetched 2026-12-05 ~22:52 HKT). The only remaining
  `2026-12-02.364` strings are historical ledger/comment text, not live stamp assignments.
- **Remains:** nothing for the marker itself; the owner still needs one normal load for the old
  service worker to adopt the new cache, then can confirm cards 30–42 on his phone. That phone proof
  belongs to `J-003` and is **not** claimed here.

### J-033 — Internet text must be summarised before it reaches speech or screen (widened Rule 2)

- **Opened:** 2026-12-05 (23:28 HKT)
- **Status:** shipped, awaiting phone
- **Owner:** *"Every thing you found in internet. Please analyze and summarize the content. Never
  direct read the news or story or info on internet. Read your summary instead of direct read."*
  (verbatim, 2026-12-05). Written into `docs/USER_PRODUCT_BIBLE.md` Rule 2 as a **data-flow** rule: no fetched
  text may reach speech, the chat bubble or the screen without a summariser pass; on failure say so,
  never dump the original.
- **Ingress → sink audit (all paths traced, not assumed):**

  | Ingress | Route to the user | Verdict |
  |---|---|---|
  | Google News / Bing News / 16 publisher RSS feeds (`fetchNews`, `parseRssItems`, `parseBingNews`) | `newsSpokenBodyBeats` → `condenseNewsSummarySentence` → `guardNewsTell` → `worldSpoken` → TTS + chat | **safe**, extractive summary with promo/chrome/CTA filter; read-aloud entry point consumes the summary, never `lead.summary` |
  | Web lookup (`webLookup`: Wikipedia, DuckDuckGo, Brave, search proxy) | `Web:` / `Learn:` line → `WEB_SEARCH_RULE` model summary → `guardSpokenSummary` → TTS + chat | **safe on the model path**; the deterministic fallback was the leak (below) |
  | `/api/chat` direct caller (`serverLiveContext`) | same `preferLiveReply` + guard → JSON reply → chat/TTS | **safe**, but a caller-supplied news `world` without `worldSpoken` was unguarded (below) |
  | `extractArticle` (`lib/web-extract.ts`) | re-exported by `web-search.ts`; no production caller | **not wired to a sink**; tests only |
  | Recipe (`fetchMeal`, `fetchWikiRecipe` in `live-lifestyle.ts`) | bounded 4-step cook-along from `strInstructions` | **safe for the cook-along by design**: a selected subset of the structured instructions (4 of ≤6 steps, clipped), not an article body or feed dump. If the owner extends Rule 2 to recipes as prose, that is a separate product decision |
  | Optional Node API (`server/backend/src/live.ts`) | one Google News headline spoken when the model is unavailable | **published Pages app does not call it** (browser sends its own `world`/`worldSpoken`); residual for any direct self-hosted API caller |
  | `server/amoji-search-proxy` | returns raw upstream `body` **and** a `prompt` field; the browser uses `prompt` only | **safe as used**, but the raw field exists for other callers |

- **Leaks closed:**
  1. `apps/web/lib/live-tools.ts` `saySearch` returned `I looked that up — ${bit}` where `bit` was an
     unsummarised slice of the fetched snippet (even a clean one-sentence Wikipedia extract). It now
     returns `recapFailedLine(lang)` in all four voices. `searchTellFromSnippet` remains only as a
     snippet-safety probe for tests; its output is never spoken.
  2. `apps/web/lib/client-chat.ts` `packageReply` only guarded `Web:`/`Learn:` worlds. A news `world`
     block arriving without `worldSpoken` (older caller / hand-built retry) could let a reciting model
     reply through. It now guards `newsSourceFromWorld(ctx.world)` in that case; normal news turns
     keep the shipped deterministic summary.
  3. `apps/web/app/api/chat/route.ts` `liveReply` had the same gap for direct API callers; it now uses
     the news fact line as the guard source when no `worldSpoken` was supplied.
  4. New `newsSourceFromWorld` in `apps/web/lib/web-summary.ts` (kept separate from
     `searchSourceFromWorld`, whose web-only contract is unchanged and tested).
- **Changed:** `apps/web/lib/live-tools.ts`, `apps/web/lib/web-summary.ts`, `apps/web/lib/client-chat.ts`,
  `apps/web/app/api/chat/route.ts`; new `apps/web/tests/no-raw-internet-dump.test.ts` (8 tests);
  two `apps/web/tests/live-tools.test.ts` expectations updated from "spoke the snippet" to
  "spoke the notice". The news length target is unchanged; `POKE_VOICE_IN_CHAT_ENABLED` stays
  `false`; idle rail, mic, audio gate and `ChatPanel.tsx` untouched.
- **Evidence:** full `npm test -- --run` in the worktree = **475 files passed, 3692 passed, 8 skipped**;
  `npx tsc --noEmit` = clean; `node scripts/check-repo-hygiene.mjs` = ok (45 tracked package paths,
  no risky junctions). `tests/no-raw-internet-dump.test.ts` proves a clean English and CJK snippet both
  yield the notice (not the sentence), `saySearch` contains `recapFailedLine` and not the probe,
  `buildNewsSpokenLine` consumes `newsSpokenBodyBeats` + `guardNewsTell`, and both reply boundaries
  wire the news source. **Shipped:** PR #702 merged as `60e0fd85`; the live `sw.js` was still
  `.366` from PR #700 (predates that merge), so follow-up PR #703 bumped all three stamps to
  `.367` and merged as `a5ac0db9`. Pages run `47538940202` for `6927238a` concluded **success**;
  live `https://monmonmars.github.io/amoji-app/revision.txt` = **`r2026-12-05.367`** and live
  `sw.js` = **`var CACHE = 'amoji-r2026-12-05.367';`** (both fetched 2026-12-05 ~23:56 HKT).
- **Revision:** `origin/main` had already advanced to `r2026-12-05.366` (PR #700) before this branch
  merged, so PR #702 deliberately did **not** invent `.367` in the same change. PR #703 shipped the
  coordinated `.367` bump after confirming the live cache name predated the merge. All three literals
  agree.
- **Remains:** the owner's phone check of one news tap and one web lookup, with sound on. **Not done** —
  merged is not done.
### J-034 — News summaries must be substantial (4–5 sentences), not a one-line tell

- **Opened:** 2026-12-05
- **Status:** shipped, awaiting phone
- **Owner:** "The news phase button still non sense.  You should summarize first and read. 今日有咩新聞？" — the length half of that ask: the summary must be a real retelling, roughly 4–5 sentences, not a headline plus one line. J-033 carries the verbatim "never direct read" quote and closed the raw-snippet leak; this row records the budget that was still too loose.
- **Audit:** `apps/web/lib/live-tools.ts` · `newsSpokenBodyBeats` · was: capped at `NEWS_SPOKEN_MAX_BEATS = 8` beats with a 200 CJK / 420 Latin char budget — a rich feed could be read as a long body, and a thin one could stay a one-line tell; now: explicit `NEWS_SUMMARY_MAX_SENTENCES = 5` plus 360 CJK / 800 Latin chars, so the tell is 4–5 finished sentences with the CTA / promo tail still stripped → **budget was too loose, fixed**.
- **Changed:** added `NEWS_SUMMARY_MAX_SENTENCES` and raised the spoken news budget; `apps/web/tests/summarize-before-speak.test.ts` proves a 12-sentence feed yields at most five spoken beats and the marketing tail is still dropped. Rule 14 was added to `docs/USER_PRODUCT_BIBLE.md` as the explicit internet → speech rule; J-033's widened Rule 2 remains the general data-flow principle. No new speech path was added.
- **Evidence:** full `npm test -- --run` = **476 test files passed, 3698 tests passed, 8 skipped**; `node scripts/check-repo-hygiene.mjs` = `ok: 45 tracked package paths present, no risky node_modules junctions`; focused `tests/summarize-before-speak.test.ts` proves a 12-sentence feed yields at most five spoken beats and the marketing tail is still dropped, and `tests/news-summary.test.ts` keeps the CJK date/token guards green. Shipped in PR #701 (`cursor/summarize-before-speak-0340-0eac`).
- **Remains:** owner phone check of 「今日有咩新聞？」 with sound on; no device proof is claimed here.

### J-035 — Right poke rail: keep chips 2 / 6 / 7, replace the rest, body poke uses chip 2

- **Opened:** 2026-12-05
- **Status:** shipped, awaiting phone
- **Owner:** "the poke sound on the right, keep 2 , 6, 7, and use either 2 or 7 for the poke
  voice. and delete others, and move in new poke voice for me to select."
- **What the rail held before this row:** seven families in chip order — 1 `ouch`
  (CMA00449) · 2 `oh` (CMA00480) · 3 `what` (CMA00489) · 4 `yelp` (CMA00541) · 5 `arrr`
  (CMA00536) · 6 `huh` (CMA00496) · 7 `gasp` (CMA00483). All seven were female takes.
- **Kept exactly, by number:** chip **2** `oh` **CMA00480** · chip **6** `huh` **CMA00496** ·
  chip **7** `gasp` **CMA00483**. Same family, same code, same file. The chip number is
  positional (`n = variant + 1` in `lib/poke-speech.ts`), so the order was not touched.
- **Deleted from the rail:** `what`, `yelp`, `arrr`, and the old `ouch` take (CMA00449). Those
  four families' old clips stay in the /sfx-gallery catalogue but are no longer rail chips.
- **New voices moved in (four freed slots, four distinct NEW families):**
  | chip | family | female take | male take |
  |---|---|---|---|
  | 1 | `ouch` (new take) | CMA00623 `Aie` | CMA00566 `Funny hurt` |
  | 3 | `ah` | CMA00621 `Ah-HA` | — none, male chip stays silent |
  | 4 | `grunt` | CMA00624 `Expiration hit` | — none, male chip stays silent |
  | 5 | `argh` | — none, female chip stays silent | CMA00645 `Arrggh` |
- **Body poke:** owner said "use either 2 or 7". **Chip 2 (`oh`) was chosen** and applied:
  `POKE_BODY_POKE_VOICE_FAMILY = 'oh'` in `lib/cma-reaction-gallery.ts`, resolved in
  `recordedPokeClip()` before the old per-zone table. Both genders have an `oh` take
  (CMA00480 female / CMA00560 male), so no character is left without a body-poke voice. The
  per-zone map remains only as the fallback when that take is Skipped/deleted in the gallery.
- **Gender rule preserved (J-024):** a family with no take for the character's gender returns
  `null` from `pokeReactionSfx()` and the chip is **silent** — never the other gender's recording.
  `pokeReactionSfx` no longer falls back to the female table, so the earlier abort-on-missing-
  male-take decision is intact.
- **J-029 supersession (the old row is not rewritten):** `POKE_VOICE_IN_CHAT_ENABLED` was flipped
  from `false` to `true`. The quarantine assumed the mic would be confirmed first; the owner has now
  asked to *select* a new poke voice in the room, which a hidden picker cannot do. The flag and the
  constant are kept — it is still a one-line reversal. J-029's mic concern is accepted as a risk, not
  deleted.
- **Changed:** `lib/cma-reaction-gallery.ts` (family type, `POKE_RAIL_FAMILIES`, both gender tables,
  `POKE_BODY_POKE_VOICE_FAMILY`, gender-honest resolver) · `lib/poke-speech.ts` (chips built from the
  family list, nullable default code/file) · `lib/poke-rail-sfx.ts` (null = silent chip) ·
  `lib/voice-clips.ts` (body poke → chip 2) · `lib/early-audio-preload.ts` (warm the body take) ·
  `lib/poke-voice-picker.ts` (flag enabled, picker list = both gender rail tables + the batch extras,
  no duplicate rows) · `app/chat/page.tsx` (already threads `rosterGender(character.id)` into the rail
  and mounts the picker; unchanged by this row) · ten 2026-12-02 MP3s now tracked under
  `public/voice-clips/cma-reaction/` · new `tests/poke-rail-j035.test.ts` · expectations updated in
  `tests/chat-rails.test.tsx`, `tests/cma-reaction-gallery.test.ts`, `tests/poke-voice-picker.test.tsx`,
  `tests/voice-clips.test.ts`, `tests/poke-reaction-sound.test.ts`,
  `tests/poke-voice-motion-sync.test.ts`, `tests/talk-history.test.ts`. Revision stamps bumped to
  **`r2026-12-05.368`** in `lib/revision.ts`, `public/revision.txt`, `public/sw.js`.
- **Evidence:** full `npm test -- --run` = **485 test files passed, 3807 tests passed, 3 skipped**;
  `npx tsc --noEmit` clean; `node scripts/check-repo-hygiene.mjs` = ok. `tests/poke-rail-j035.test.ts`
  pins the contract: 7 chips, chip 2 = `oh` CMA00480, chip 6 = `huh` CMA00496, chip 7 = `gasp`
  CMA00483, four new slots with four distinct families and real MP3s, body family `oh`, and the two
  honest male-silent holes (`ah`, `grunt`). Live revision proof is appended below after deploy.
- **Remains:** owner phone check — tap chips 1–7 on a female character (6 and 5 are deliberately
  silent on the male cast), poke the body and confirm it answers with chip 2, then open the 声 chip and
  select a new voice. **Not done** until that phone row exists.

### J-036 — Mic input truth: name the real failure instead of a glowing dead orb

- **Opened:** 2026-12-06
- **Status:** shipped, awaiting phone
- **Owner:** "mic still not working, but the talking voice is working, just user cannot speak, the character can speak."
- **What this row fixes:** output is confirmed working; the remaining fault is INPUT. The old
  `listenContinuous` path treated a `network` recognizer error as a restful blip: it restarted
  forever, so on a network that blocks Chrome's online speech service the orb stayed latched
  "listening" and no transcript ever appeared. That is the owner's "user cannot speak". A granted
  `getUserMedia` was also treated as proof that speech worked, which it is not.
- **Classified causes now surfaced in the room (all four languages):**
  - `service-unreachable` — NEW: recognizer `network`, i.e. the speech service did not answer while
    the microphone is fine. Copy says so plainly, and Retry is a real re-probe.
  - `no-speech-api` — iPhone Chrome is WKWebView with no `SpeechRecognition`. The notice appears on
    arrival (not only after a doomed tap), names Safari, and no longer uses a modal `window.alert`.
  - `denied` / `service-blocked` — sticky site denial vs Dictation/permission-service off; each
    keeps its own Settings path.
  - `busy` / `no-device` / `constraint` / `error` — still separate; a busy device is never rendered
    as a permission block.
- **Gate self-test:** the pre-chat mic button now also starts `probeSpeechInput()` from the tap and
  shows one plain sentence — microphone works / blocked / busy / no device / this browser cannot do
  speech input (use Safari) / speech service unreachable / temporary failure. It is a check, not a
  gate: the Enter button and typing remain always available. The sound-test tap only requests the
  mic, so the recognizer never starts over her own voice.
- **Changed:** `lib/mic-recovery.ts` (new `service-unreachable` classification + copy in en/yue/zh/ja;
  `network` mapping) · `lib/listen.ts` (`MAX_NETWORK_FAILURES=3` with a word-reset so one blip still
  recovers; `probeSpeechInput()` with an attach/settle/timeout contract) · `components/ChatPanel.tsx`
  (unsupported notice on mount, no alert, Safari-specific aria label, failed attach always clears
  `listening`) · `components/PreChatAudioGate.tsx` (visible `pre-chat-speech-result` self-test wired
  to the mic tap) · `lib/prefs.ts` (`micVoiceUnavailable` + nine `gateSpeech*` keys, all four
  languages; removed the now-unreferenced `micUnsupported` key) · tests `mic-recovery.test.ts`,
  `mic-unsupported-i18n.test.ts`, `pre-chat-mic-gate.test.ts`, `chat-composer-aria-label.test.ts`,
  new `mic-truth.test.ts` · revision stamps `r2026-12-05.369` in `lib/revision.ts`,
  `public/revision.txt`, `public/sw.js`.
- **Evidence:** full `npm test -- --run` = **486 test files passed, 3820 tests passed, 3 skipped**;
  `npm run typecheck` clean; `node scripts/check-repo-hygiene.mjs` = `ok: 45 tracked package paths
  present, no risky node_modules junctions`. New guards: repeated `network` errors end with the real
  reason and stop restarting; a word resets the streak; `probeSpeechInput` reports
  ok/unsupported/blocked/busy/unreachable/error/timeout honestly; the unsupported browser shows the
  notice and Safari guidance instead of a dead glowing mic; a failed attach clears `listening`.
  Shipped in PR #707 (`cursor/mic-truth-0340-0eac`); live revision proof is appended after deploy.
- **Remains:** owner phone check. On **PC Chrome** the most likely remaining cause is the online
  speech service being unreachable from his network (the app now says "The speech service could not
  be reached" and offers Retry); try Retry, another network/mobile hotspot, or a VPN off/on, and
  compare with Safari on the iPhone. On **iPhone Chrome** voice input can never work — Safari can;
  the room now says this. Do not mark `J-008` done: no owner `ROW: … DEVICE: …` exists yet.

---

## Change log (this file)

| Date (HKT) | Change |
|------------|--------|
| 2026-12-06 | Appended `J-036` (mic input truth): output is working, input is the remaining fault; the recognizer's `network` failure is surfaced as "speech service unreachable", iPhone Chrome is told plainly that Safari can do voice, and the pre-chat gate runs a visible speech-input self-test. `J-008` is not rewritten; it stays `open` until an owner phone row proves the mic. |
| 2026-12-05 | Ledger created with 18 seed rows and the status key, from the owner transcript, `PROJECT_STATUS.md`, `PHONE_SMOKE.md`, `AGENTS.md`, and the working tree. |
| 2026-12-05 | Appended `J-019` (R11 idle planted/floating) and `J-020` (R12 lighting) after sweeping `PROJECT_STATUS.md` § Outstanding for owner asks that were still “Not Done”. No existing row was edited or renumbered. |
| 2026-12-05 | Swept the extracted owner-message file and appended `J-021` (song picks lost), `J-022` (streaming music), `J-023` (chat-history scrim) — three owner asks that had no row. `J-022` is blocked on an owner decision, not on code. |
| 2026-12-05 | **Status corrections after verification, not on a report.** Set `J-001`, `J-004`, `J-005`, `J-006` to `shipped, awaiting phone`; `J-009` to `shipped, awaiting phone` after the parent reproduced the summary end-to-end; `J-010` to `done` after fetching `.364` from the live site. Reverted `J-008` (mic) from `shipped, awaiting phone` **back to `open`**: the owner reports it still fails, it worked before, and it fails on PC Chrome *and* iPhone Safari — a regression, and the pending change was not in the build they tested. Added the `parked` status for `J-003` (owner decision: no source art, not planned). Added `J-024`. |
| 2026-12-05 | Added the `parked` status to `tests/owner-job-ledger.test.ts` — the guard correctly rejected the invented word, which is the behaviour we want. |
| 2026-12-05 | Appended `J-034` (news summary budget 4–5 sentences + Rule 14) after J-033 closed the raw-snippet leak; no existing row was edited or renumbered. |
| 2026-12-05 | Appended `J-035` (right poke rail: keep chips 2/6/7, four new voices, body poke = chip 2, J-029 quarantine superseded). `J-029` and `J-024` are left as written; the supersession is recorded inside J-035. |
