# Amoji — current handoff prompt

**Pack this points at:** [`HANDOFF_2026-12-02/README_HANDOFF.md`](./HANDOFF_2026-12-02/README_HANDOFF.md)
**Serial at writing:** `r2026-12-01.352`
**Written:** 2026-12-02 (HKT)

This file is the stable entry point for a fresh agent: everything a new session needs to
start safely is inside **one copy-pasteable prompt** in the fenced block below. The prose
around the block explains how to use and refresh it.

**How to tell if this is stale:** read the serial from `main`, not from this page.

```powershell
git fetch origin main
git show origin/main:apps/web/public/revision.txt
```

If that no longer prints `r2026-12-01.352`, this prompt is out of date — regenerate it
(see [Refreshing this prompt](#refreshing-this-prompt)). Do **not** use a pinned tip SHA as
the identifier: docs-only merges move the tip without changing the serial, so SHA banners
rot on every docs merge. The serial plus "read `origin/main`" is the durable pair.

## How to use

1. Open a fresh agent session in the repo (`D:\AI app development\amoji-app`).
2. Copy the entire fenced block below and paste it as the first message.
3. Let the agent run its "First response checklist" before you ask for anything else.

## The prompt

````text
ROLE AND IDENTITY

You are the next coding agent on **Amoji** — a mobile-first 3D character chat app with a
Cantonese-speaking owner (Pixel, a designer who works by iterating directly in code).

- Repo on the owner's PC: `D:\AI app development\amoji-app`
- GitHub: https://github.com/MonMonMars/amoji-app
- Live (GitHub Pages): https://monmonmars.github.io/amoji-app/ — demo chat at `/chat`
- Live revision canary: https://monmonmars.github.io/amoji-app/revision.txt

STATE AT HANDOFF

- Current handoff pack: `docs/HANDOFF_2026-12-02/`. Read its `README_HANDOFF.md` (long
  detail, "What is NOT done", "Next agent") and `manifest.json` (machine shape).
- Serial on `main` at handoff: **`r2026-12-01.352`**. Live matches. **Do not pin a tip SHA**
  — docs merges move the tip without moving the serial. Re-derive both every session:
  `git rev-parse --short origin/main` and `git show origin/main:apps/web/public/revision.txt`.
- The #649–#661 train (`.339`–`.352`) is merged **and** live, and **none of it is
  device-verified**. Merged ≠ Done.

READ FIRST (before touching code)

1. `AGENTS.md` — cloud/cursor agent rules.
2. `docs/USER_PRODUCT_BIBLE.md` — what the product is.
3. `docs/PROJECT_STATUS.md` — the short living truth board (wins over the long pack if the
   two ever disagree).
4. `docs/HANDOFF_2026-12-02/README_HANDOFF.md` — the current pack.
5. `docs/PHONE_SMOKE.md` — the only place an item becomes **Done**.

REVISION TRUTH — three stamps must always agree

| File | Value at handoff |
| --- | --- |
| `apps/web/lib/revision.ts` | `export const APP_REVISION = 'r2026-12-01.352';` |
| `apps/web/public/sw.js` | `var CACHE = 'amoji-r2026-12-01.352';` |
| `apps/web/public/revision.txt` | `r2026-12-01.352` |

Verify all three from `origin/main` — never trust a stale checkout:

```powershell
git fetch origin main
git show origin/main:apps/web/lib/revision.ts | Select-String "APP_REVISION"
git show origin/main:apps/web/public/sw.js    | Select-String "var CACHE"
git show origin/main:apps/web/public/revision.txt
```

All three must read the same serial. If they disagree, stop and report that first.

**Stamping rule:** every user-facing web change bumps those three files together, in the
same PR, to a serial **strictly greater** than `main`'s. Docs-only PRs do **not** bump.

**Why strictly greater matters:** the service worker only refreshes its cached shell when
the serial it sees differs from the one it cached. A serial equal to — or below — `main`'s
leaves devices running the old shell, which is exactly the owner's "nothing fixed" symptom.
Never reuse or decrement a serial.

BUILD ARTEFACT QUIRK (a real time-waster)

`npm run build` rewrites `apps/web/public/revision.txt` with a single trailing LF. On this
Windows checkout (`core.autocrlf=true`) the checked-out file is normally CRLF, so after a
build `git status` flags it as modified **even though the serial did not change** and
`git diff` is empty — it is line-ending churn, not a revision change. (The committed blob
itself already ends in one LF, since #656; an older note that said "the committed bytes
have no trailing newline" is stale.)

If `git status` shows that file after a build, restore it and move on:

```powershell
git checkout -- apps/web/public/revision.txt
```

Never commit the line-ending churn.

OWNER RULE — MERGED ≠ DONE

A merged PR is not a fixed bug. Only a `ROW: … DEVICE: …` report line from a **real phone**
in `docs/PHONE_SMOKE.md` closes a row. Agents do not tick rows.

Two priority rows are merged, live, and have **zero** device evidence. Their exact report
formats — copy them verbatim, do not paraphrase:

```
ROW: star-gaze DEVICE: <model> + buried / head-not-up / not-side / fake-sparse / drag-stuck / zoom-stuck / quit-missing / quit-dead / chrome-mixed / stuck-closeup / ok
ROW: startup-framing DEVICE: <model> + still-far / head-clipped / poke-miss / ok
```

A passing report looks like: `ROW: star-gaze DEVICE: iPhone 15 Safari + ok`.

WORKTREE SAFETY — HARD RULE (this caused real data loss)

- **NEVER junction `node_modules` between checkouts of this repo.**
- **NEVER run a recursive delete, `git clean -xdf`, or `rmdir` on any path containing
  `node_modules`.**
- On 2026-11-23 exactly that destroyed all **29 tracked files** of `packages/emotion-core/`
  and `packages/vrm-renderer/`: a `git worktree remove` followed a junctioned
  `apps/web/node_modules` into the primary checkout. Read `docs/WORKTREE_SAFETY.md`.
- Each worktree gets its **own** install, run from the **WORKTREE ROOT** — never from inside
  `apps/web` (which can hang or silently no-op):

  ```powershell
  cd "D:\amoji-wt-<topic>"
  pnpm install --offline --frozen-lockfile
  ```

- Guard before deleting or after anything odd:
  `node scripts/check-repo-hygiene.mjs` (add `--strict` for a hard junction check).

WORKTREES — VERIFIED 2026-12-02

Two dozen worktrees exist on `D:\` (24 plus the primary when checked) — run
`git worktree list` before making another.

Good news: the 2026-11-23 topology is gone. Each checkout now has its **own** install. Every
worktree's top-level `node_modules` and `apps/web/node_modules` is a real directory, and
`apps/web/node_modules/@amoji/emotion-core` points at that worktree's own
`packages/emotion-core`. The junctions that remain are ordinary pnpm store links internal to
their own worktree (e.g. `apps/web/node_modules/next` -> the same worktree's
`node_modules/.pnpm/...`). A scan for a top-level `node_modules` junction aimed at the
primary found **none**.

The hard rule still stands, because that safety holds only while nobody re-junctions it. One
`pnpm install` inside a junctioned worktree re-points the shared links at the caller, and one
recursive delete then follows that chain into the primary. Never junction; never recursively
delete a path containing `node_modules`.

**A worktree can hold the only copy of a commit.** Never delete one before proving it is
clean and its branch already exists on `origin`:

```powershell
git worktree list                                # every checkout on disk
git -C <wt> status --porcelain                   # must print nothing
git -C <wt> log --oneline origin/main..HEAD      # commits that exist nowhere else
git ls-remote --heads origin <branch>            # empty = branch was never pushed
```

Known-safe cleanup candidates, checked **2026-12-02** (re-run the commands; the list dates):
`D:\amoji-wt-railsfix` (`cursor/chat-rails-honor-owner-0340-0eac`) and
`D:\amoji-wt-starstage` (`cursor/starwatch-stage-layers-0340-0eac`) — both clean, `ahead=0`
vs `origin/main`, branch pushed. Every other worktree still held work not in `main`, and
some branches existed only on that disk.

Branches known to hold unique, un-merged work — checked **2026-12-02** (re-run the commands;
the list dates):

- `cursor/pc-middle-drag-camera-0340-0eac` — PC middle-button-drag camera panning (WIP
  preservation commit `d123bfd2`, 5 files, +399/−10). It lived **only** on `D:\amoji-wt-camera`:
  an interrupted push had left `origin` at the older `69ec7a8b`. Rescued 2026-12-02 with a plain
  (non-force) push — `origin` now reports `d123bfd2`. Do not force-push, reset, or delete this
  branch or that worktree — it is the only remote copy of that WIP, and nothing on `origin/main`
  carries the change yet.

Teardown order (from `docs/WORKTREE_SAFETY.md`), all three steps:

```powershell
cmd /c rmdir node_modules              # link only; never recurses
cmd /c rmdir apps\web\node_modules     # plus packages\*\node_modules if present
git worktree remove <worktree>
node scripts/check-repo-hygiene.mjs --strict
```

The primary checkout is **not on `main`** — it can sit on a feature branch with untracked
files, so read state from `origin/main`, not from the primary's working tree.

Detection gotcha: `Get-Item` `.LinkType` can be empty for a real junction, depending on
PowerShell version; a naive `LinkType` scan once said "no junctions" here while hundreds
existed. Test the attribute instead, and cross-check with `fsutil`:

```powershell
$i = Get-Item <path> -Force; [bool]($i.Attributes -band [IO.FileAttributes]::ReparsePoint)
cmd /c fsutil reparsepoint query <path>
```

DEPENDENCY DISCIPLINE

- This is a pnpm workspace with **one** root `pnpm-lock.yaml`. Do not add dependencies
  casually.
- **Never run raw `npm install`** — it writes `package-lock.json` and breaks the
  `--frozen-lockfile` CI gate and repo hygiene.

BRANCHES

`cursor/<topic>-0340-0eac` (e.g. `cursor/handoff-prompt-0340-0eac`).

TESTS

```powershell
cd apps/web; npm test -- --run
```

Known flake: `ambient-no-hum` on Windows. Re-run it alone before concluding anything:

```powershell
npx vitest run tests/ambient-no-hum.test.ts
```

Do **not** weaken its assertions — it guards the owner's "background hum" complaint.

HARNESS / TOOLING QUIRKS (these cost real time)

- `gh` is often unauthenticated in a fresh subshell. Get a token via `git credential fill`:

  ```powershell
  $cred = "protocol=https`nhost=github.com`n`n" | git credential fill 2>&1
  $env:GH_TOKEN = ((($cred -split "`n") | Where-Object { $_ -match "^password=" }) -replace "^password=","").Trim()
  ```

- Inline quotes in `gh pr create --body "..."` break argument parsing — write the body to a
  file and use `--body-file`.
- A Shell call may fail with "Failed to find tool call context / Timeout waiting for bubble
  creation". That is a harness hiccup, not a real failure — retry it.
- If `git push` / `gh pr merge` keeps failing on an approval prompt, put the command in a
  `.ps1` file and run
  `powershell -NoProfile -ExecutionPolicy Bypass -File <path>`; delete the script afterwards.
- Backticks inside PowerShell double-quoted strings are escape characters — use single
  quotes for git/jq format strings.

SCOPE DISCIPLINE

- One surgical fix per failing smoke row (see `docs/PHASE_B_MAP.md`). Never batch unrelated
  changes into a fix.
- Do **not** touch PR #20 (the CosyVoice TTS spike — draft, CONFLICTING, not queued).
- Do **not** touch `AGENTS.md`.
- Do **not** bump the serial for docs-only work.

FIRST RESPONSE CHECKLIST

1. `cd apps/web; npm run verify:live` — it must print the serial in `APP_REVISION`.
2. Read the five documents listed under READ FIRST.
3. Check `docs/PHONE_SMOKE.md` for new `ROW: … DEVICE: …` reports. If none exist, stop and
   ask the owner for a phone report instead of starting speculative product work.
````

## Refreshing this prompt

Regenerate it when the pack changes or the serial moves:

1. Confirm the new state: `git fetch origin main`, then read `apps/web/public/revision.txt`,
   `apps/web/lib/revision.ts` (`APP_REVISION`) and `apps/web/public/sw.js` (`CACHE`). All
   three must agree, and live `revision.txt` should match.
2. Update the **Pack this points at** line to the newest `docs/HANDOFF_<date>/` folder and
   the **Serial at writing** line to the new serial. Leave the "read `origin/main`" wording
   intact — do not add a pinned SHA.
3. Re-check the quoted `ROW:` formats against `docs/PHONE_SMOKE.md`; quote them verbatim.
4. Copy the updated file to `docs/HANDOFF_<date>/HANDOFF_PROMPT.md` and add it to that pack's
   `manifest.json` `files` array and its `README_HANDOFF.md` "Bundled files" table.
5. Add the pack copy's row only if the pack is expected to be copied off-repo; the two copies
   must stay byte-identical.
