# Pixel handoff — 2026-12-02

> **FROZEN SNAPSHOT — historical, not current state.** This folder is a handoff pack captured on
> **2026-12-02** (HKT), from `origin/main` at **`r2026-12-01.352`**, with live Pages also
> reading **`r2026-12-01.352`**. Every serial below is dated history — do not update it, and do not
> read it as today's queue. The tip SHA is deliberately **not** pinned: docs-only merges move it
> without moving the serial, so derive it with `git rev-parse origin/main`.
>
> **This pack is docs-only.** It ships **no** revision bump: `apps/web/lib/revision.ts`
> (`APP_REVISION`), `apps/web/public/sw.js` (`CACHE`) and `apps/web/public/revision.txt` are
> byte-identical to `origin/main` when this pack was captured.

Copy this entire folder to **`D:\Download\HANDOFF_2026-12-02`** on the owner PC.

## Revision truth at capture

| Stamp | Value |
| --- | --- |
| `apps/web/public/revision.txt` | `r2026-12-01.352` |
| `apps/web/lib/revision.ts` `APP_REVISION` | `r2026-12-01.352` |
| `apps/web/public/sw.js` `CACHE` | `amoji-r2026-12-01.352` |
| Live `revision.txt` (fetched) | `r2026-12-01.352` |
| Live `sw.js` `CACHE` (fetched) | `amoji-r2026-12-01.352` |
| `main` tip | not pinned — docs merges move it without moving the serial; read `git rev-parse origin/main` (capture serial: `r2026-12-01.352`) |

**All three stamps agree, and live matches main.** There is no stale-bundle gap at handoff time.

## Live URLs

| What | URL |
| --- | --- |
| **Demo chat** | https://monmonmars.github.io/amoji-app/chat |
| **Owner resources** | https://monmonmars.github.io/amoji-app/owner-resources.html |
| **Revision** | https://monmonmars.github.io/amoji-app/revision.txt |
| **Status board** | https://monmonmars.github.io/amoji-app/project-status.html |

**Expected revision after Pages deploy (post-merge):** unchanged — `r2026-12-01.352`.
This handoff is a docs-only pack and does not bump the serial.  
**Live revision at handoff poll:** see `LIVE_REVISION.txt` (agent-fetched).

## Merged this session (squash → `main`)

Serial = the value in `apps/web/public/revision.txt` **at that merge commit**
(`git show <sha>:apps/web/public/revision.txt`). `docs`-only PRs carry the serial that was
already on `main`.

| PR | Title | Serial |
| ---: | --- | --- |
| [#649](https://github.com/MonMonMars/amoji-app/pull/649) | fix(motion): stop the music/song ghost wrist spin and body shake | `r2026-12-01.339` |
| [#650](https://github.com/MonMonMars/amoji-app/pull/650) | fix(music): the owner's committed song + listen selection is authoritative | `r2026-12-01.340` |
| [#651](https://github.com/MonMonMars/amoji-app/pull/651) | fix(audio): silence every output when leaving chat or opening Settings | `r2026-12-01.346` |
| [#652](https://github.com/MonMonMars/amoji-app/pull/652) | fix(select): a mouse wheel notch now moves the cards on PC | `r2026-12-01.343` |
| [#653](https://github.com/MonMonMars/amoji-app/pull/653) | feat(chat): closer startup framing + stargazing close-up | `r2026-12-01.345` |
| [#654](https://github.com/MonMonMars/amoji-app/pull/654) | feat(starwatch): stargazing is a game screen with a quit that really quits | `r2026-12-01.347` |
| [#655](https://github.com/MonMonMars/amoji-app/pull/655) | fix(voice): Mandarin female voices are two real speakers, not one duplicated | `r2026-12-01.348` |
| [#656](https://github.com/MonMonMars/amoji-app/pull/656) | feat(starwatch): the real Hipparcos sky, draggable — no placeholder dots | `r2026-12-01.350` |
| [#657](https://github.com/MonMonMars/amoji-app/pull/657) | fix(chat): owner's idle pick drives the left rail, 7 distinct one-shot poke sounds on the right | `r2026-12-01.351` |
| [#658](https://github.com/MonMonMars/amoji-app/pull/658) | chore(revision): ship the Mandarin voice fix at reserved serial `.349` | `r2026-12-01.349` |
| [#659](https://github.com/MonMonMars/amoji-app/pull/659) | fix(starwatch): stop the star screen burying her close-up (z-layer split) | `r2026-12-01.352` |
| [#660](https://github.com/MonMonMars/amoji-app/pull/660) | docs(sky): the d3-celestial licence is verified BSD-3-Clause | `r2026-12-01.352` (docs) |
| [#661](https://github.com/MonMonMars/amoji-app/pull/661) | docs(smoke): rows for the star screen and the resting distance | `r2026-12-01.352` (docs) |
| [#662](https://github.com/MonMonMars/amoji-app/pull/662) | docs(handoff): refresh every stale status/handoff doc to r2026-12-01.352 | `r2026-12-01.352` (docs) |
| [#663](https://github.com/MonMonMars/amoji-app/pull/663) | docs(handoff): 2026-12-02 Pixel handoff pack (r2026-12-01.352) | `r2026-12-01.352` (docs) |
| [#664](https://github.com/MonMonMars/amoji-app/pull/664) | docs(handoff): make status banners serial-stable, drop the pinned tip SHA | `r2026-12-01.352` (docs) |
| [#665](https://github.com/MonMonMars/amoji-app/pull/665) | docs(handoff): add the copy-pasteable handoff prompt | `r2026-12-01.352` (docs) |
| [#667](https://github.com/MonMonMars/amoji-app/pull/667) | docs(handoff): record verified worktree topology and safe-delete checks | `r2026-12-01.352` (docs) |

**#666 was closed unmerged** — it has no commit on `main` and is deliberately absent from this
table and from `manifest.json` `mergedPrs`.

### Serial order along `main` (read this before reserving `.353`)

Merges landed in this order, and the serial **never goes backwards** along `main`:

```
#649 .339 → #650 .340 → #652 .343 → #653 .345 → #651 .346 → #654 .347
→ #655 .348 → #658 .349 → #656 .350 → #657 .351 → #659 .352 → #660 .352 → #661 .352
→ #662–#665 .352 → #667 .352   (the docs-only tail refreshed this pack)
```

Gaps, stated honestly:

- **`.341` and `.342` are unused.** No branch or commit anywhere in the repo ever carried them.
- **`.344` exists only inside the #651 branch history** (`0e882091`); the squash landed as `.346`,
  so nothing on `main` carries `.344`.
- **`.352` appears three times** (#659 bumped it, #660 and #661 are docs-only).

**Next free serial: `r2026-12-01.353`.** Anything that ships user-facing web changes must bump
`APP_REVISION` + `public/sw.js` `CACHE` + `public/revision.txt` together.

## What is NOT done (read this first, next agent)

### The owner rule

> **Merged ≠ Done.** A merged PR is not a fixed bug until `docs/PHONE_SMOKE.md` rows come back
> from a **real phone** with `ROW: … DEVICE: …`. Agents do not tick rows and do not mark
> R10–R13 Done. The owner is the only person who can say "fixed".

### Unverified on device (merged, live, **zero** phone rows)

| What | Serial / PR | Still unproven on a phone |
| --- | --- | --- |
| Closer startup / resting framing | `.345` #653 | Is she visibly closer at chat entry, with **no head clipped** in portrait? Do body poke hit zones still land where the finger goes after the camera moved in? |
| Star-gaze screen | `.347` #654 · `.350` #656 · `.352` #659 | Does she read as **big head, side profile, looking up** — or is she buried behind stars again? Drag / pinch-zoom feel, quit returns to normal chat, Escape exits, chat rails hidden while the sky is open. |
| 7 distinct poke sounds (right rail) | `.351` #657 | Are chips 1–7 **seven different recorded reactions** (ouch / oh / what / yelp / arrr / huh / gasp), or still one voice reading seven lines? Rapid taps must replace, not stack. |
| Mandarin two-speaker split | `.348` → `.349` #655 + #658 | Do the two Mandarin female buttons sound like **two different people**, with no silence and no repeat? |
| Song / music motion | `.339` #649 · `.340` #650 | While a song plays: **no ghost wrist spin, no body shake**; and the owner's committed song + listen pick is what actually plays. |
| Silence on leaving chat / Settings | `.346` #651 | Every output (voice, bed, music) goes silent on leaving chat or opening Settings; music bed restores when you come back. |
| PC mouse wheel on cards | `.343` #652 | One wheel notch = one card / background / voice step, no double-jump, no page scroll theft. |

### The two smoke rows added by #661 — copy-paste these

`docs/PHONE_SMOKE.md` now has rows for both 2026-12-01 complaints. The **exact** expected report
lines are:

```
ROW: star-gaze DEVICE: <model> + buried / head-not-up / not-side / fake-sparse / drag-stuck / zoom-stuck / quit-missing / quit-dead / chrome-mixed / stuck-closeup / ok
```

```
ROW: startup-framing DEVICE: <model> + still-far / head-clipped / poke-miss / ok
```

Example of a passing report:
`ROW: star-gaze DEVICE: iPhone 15 Safari + ok` and
`ROW: startup-framing DEVICE: iPhone 15 Safari + ok`.

### Known flaky test — do not chase it

`apps/web/tests/ambient-no-hum.test.ts` **flakes on this Windows box** (subagents hit it during
this session). It is inherited from **#651** (`fix(audio): silence every output …`) and it is a
**harness/timing flake, not a product bug**. It shows up under full-suite load in the cases that
mix `vi.useFakeTimers()` with the 1 s ambient crossfade (e.g.
`an unmuted scene change still fades, then releases the same sources`).

If it fails: re-run the single file. It passes in isolation. **Do not** "fix" it by loosening the
assertions without an owner-visible audio defect — the test is the guard for the owner's
"background hummmmmmmm" complaint.

### Also still open, unrelated to this session

- The pack's `PROJECT_STATUS.md` and `AGENT_SMOKE.md` were refreshed to `.352` by #662/#663, so
  their headers are current for this capture. `PHONE_SMOKE.md` is different: its **header** is
  current, but its `## Priority now — …` sections are dated backlog blocks (2026-11-24 →
  2026-12-01) whose serials record the stamp each change landed at, not today's stamp. The live
  serial in this file's banner is the authoritative number.
- Older smoke rows (R10–R13, Mira face, poke front/back, idle planted-vs-floating, news/search,
  C14/C15/C16/C18 feet) are still unanswered. See `PHONE_SMOKE.md`.

## Open / blocked

| PR | State | mergeable | Notes |
| ---: | --- | --- | --- |
| [#20](https://github.com/MonMonMars/amoji-app/pull/20) | OPEN · draft | `CONFLICTING` | **Spike only — do not merge.** "Spike: optional CosyVoice TTS beside Edge (default unchanged)", opened 2026-10-17 and untouched since. A feasibility probe for a second TTS engine, not a product change; CONFLICTING for weeks and carries no revision bump. Treat it as parked research. |

No other open PRs at handoff time. Nothing is queued behind this pack.

## PR numbered list (session)

1. https://github.com/MonMonMars/amoji-app/pull/649
2. https://github.com/MonMonMars/amoji-app/pull/650
3. https://github.com/MonMonMars/amoji-app/pull/651
4. https://github.com/MonMonMars/amoji-app/pull/652
5. https://github.com/MonMonMars/amoji-app/pull/653
6. https://github.com/MonMonMars/amoji-app/pull/654
7. https://github.com/MonMonMars/amoji-app/pull/655
8. https://github.com/MonMonMars/amoji-app/pull/656
9. https://github.com/MonMonMars/amoji-app/pull/657
10. https://github.com/MonMonMars/amoji-app/pull/658
11. https://github.com/MonMonMars/amoji-app/pull/659
12. https://github.com/MonMonMars/amoji-app/pull/660
13. https://github.com/MonMonMars/amoji-app/pull/661
14. https://github.com/MonMonMars/amoji-app/pull/662
15. https://github.com/MonMonMars/amoji-app/pull/663
16. https://github.com/MonMonMars/amoji-app/pull/664
17. https://github.com/MonMonMars/amoji-app/pull/665
18. https://github.com/MonMonMars/amoji-app/pull/667
19. https://github.com/MonMonMars/amoji-app/pull/20 (spike — **do not merge**)

(#666 is absent: closed unmerged, no commit on `main`.)

## Bundled files

| File | Source |
| --- | --- |
| `README_HANDOFF.md` | this handoff |
| `HANDOFF_PROMPT.md` | copy-pasteable handoff prompt; canonical copy at `docs/HANDOFF_PROMPT.md` |
| `AGENT_FINISH_PIXEL_HANDOFF.md` | `docs/AGENT_FINISH_PIXEL_HANDOFF_2026-11-18.md` (main; historical — the 2026-11-18/19 ladder, already landed) |
| `PROJECT_STATUS.md` | `docs/PROJECT_STATUS.md` (main; refreshed to `.352` by #662 — current for this capture) |
| `PHONE_SMOKE.md` | `docs/PHONE_SMOKE.md` (main; includes the #661 star-gaze + startup-framing rows) |
| `AGENT_SMOKE.md` | `docs/AGENT_SMOKE.md` (main; header reads `.352` as of #662 — delivery layer #458–#462 unchanged) |
| `VOICE_SOUND_INVENTORY.md` | `docs/VOICE_SOUND_INVENTORY.md` (main) |
| `RESOURCE_LIBRARY_INDEX.md` | `docs/RESOURCE_LIBRARY_INDEX.md` (main) |
| `SKY_CATALOGUE.md` | `docs/SKY_CATALOGUE.md` (main — provenance + the BSD-3-Clause licence proof from #660) |
| `GROK_HANDOFF_CARDS_SUNNY_BG.md` | **untracked owner doc** from the working tree (`docs/GROK_HANDOFF_CARDS_SUNNY_BG.md`, never committed until this pack) |
| `LIVE_REVISION.txt` | this handoff (agent-fetched live serial) |
| `manifest.json` | this handoff (machine-readable) |
| `samples/owner-picker-notes-export-sample.json` | `docs/samples/owner-picker-notes-export-sample.json` (main) |

**Not re-bundled, on purpose:** `OWNER_PICKER_IMPORT.md` from the 2026-11-19 pack — it has no
source outside that frozen folder and describes a workflow specific to that session. Nothing on
`main` supersedes it.

**Intentionally skipped:** `apps/web/tests/__audit-voices.temp.test.ts` — a scratch audit file in
the owner's working tree, not part of the product. Left untouched: not copied, not committed,
not deleted.

## Next agent

1. **Do not bump the serial for docs.** This pack is `r2026-12-01.352`; a docs follow-up stays on
   `.352`. Note: `npm run build` **rewrites `apps/web/public/revision.txt` with a trailing
   newline**. The committed blob already ends in that one LF (since #656), so on this Windows
   checkout (`core.autocrlf=true`) the build turns the file's CRLF into LF and `git status`
   flags it with an empty `git diff`. If `git status` shows it after a build, `git checkout --
   apps/web/public/revision.txt` — it is line-ending churn, not a revision change.
2. Poll for owner phone rows before any new product work. The two rows that matter most are
   `ROW: star-gaze` and `ROW: startup-framing` — both merged with **zero** device evidence.
3. If `star-gaze` comes back `buried` / `stuck-closeup`, the stage is `WatchingStarsBackdrop` plus
   the z-layer split from #659, guarded by `tests/starwatch-stage.test.tsx`. If it comes back
   `head-not-up` / `not-side`, that is the **pose/camera** (`.345` #653), not the sky.
4. If `startup-framing` comes back `head-clipped` or `poke-miss`, the fix is the resting camera
   distance + poke hit zones, not the sky.
5. `ambient-no-hum.test.ts` flaking: re-run it alone. Do not weaken it.
6. Only after a real phone row comes back failing: one surgical fix per row, branch
   `cursor/<topic>-0340-0eac`, then bump all three stamps together.
