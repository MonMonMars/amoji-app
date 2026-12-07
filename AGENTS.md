# Cloud / Cursor agents (amoji-app)

**Live:** https://monmonmars.github.io/amoji-app/  
**Owner rule:** **Merged ≠ Done** until `docs/PHONE_SMOKE.md` on a real phone.

## Before coding

1. Read `docs/OWNER_JOB_LEDGER.md` — find your row and quote the owner verbatim — then `docs/USER_PRODUCT_BIBLE.md` (rules) and `docs/OWNER_RESOURCE_LIBRARY.md`.
2. Run `cd apps/web && npm run verify:live` — must match `APP_REVISION`.
3. Read `docs/AGENT_SMOKE.md` — delivery layer **#458–#462** is complete; **do not** re-ship SW/voice churn without owner failure rows. Before claiming a Pixel repeat is fixed, run the **Pixel no-repeat checklist** in `docs/AGENT_SMOKE.md` (`pixel-no-repeat.test.ts`).

## When owner says “nothing fixed” / “continue”

1. Confirm live revision (`verify:live`) and ask if they see amber **Refresh** (stale bundle).
2. **Freeze** broad product changes until they report `ROW: … DEVICE: …` from `PHONE_SMOKE.md`.
3. One surgical fix per reported row — see `docs/PHASE_B_MAP.md`.
4. If that row has already returned “still not working” **twice** after fixes, stop patching: rewrite
   the seam that owns the truth as one explicit model (Bible rule 16, the mic / `lib/mic-machine.ts`
   precedent). Own branch, own PR, own ledger row — never folded into a fix.

## Tests

```bash
cd apps/web && npm test -- --run
```

## When you finish

1. Append a dated entry to `docs/OWNER_JOB_LEDGER.md` and set the row's status honestly. `shipped, awaiting phone` is not `done`; never delete or rewrite an old row.

## Branches

Use `cursor/<topic>-0340-0eac`. Bump `APP_REVISION` + `public/sw.js` `CACHE` + `public/revision.txt` when shipping user-facing web fixes.

**`main` is protected: push a branch and open a pull request.** Direct pushes to `main` are
rejected. This was enabled on 2026-12-05 after a commit authored by `privacy-audit@users.noreply.github.com`,
titled *"ci: temporary annotation probe (not for main)"*, landed straight on `main` and deleted 226
lines of `docs/OWNER_JOB_LEDGER.md` plus 19 of `docs/USER_PRODUCT_BIBLE.md`. The content was
restored, but a later agent would have inherited the wrong record.

```bash
git switch -c cursor/<topic>-0340-0eac
git add <explicit paths>      # never `git add -A` in a shared tree
git commit -m "..."
git push -u origin HEAD
gh pr create --fill           # then merge when CI is green
```

- **Stage explicit paths, never `git add -A`/`-u`.** Several agents share one working tree; a broad
  `git add` has already swept unrelated in-flight edits into someone else's commit.
- Do not `git reset` the shared branch to "tidy up" — it rewinds other agents' pushed work.

## Worktrees (read before creating, using, or deleting one)

- **Never junction `node_modules` between checkouts of this repo.** On 2026-11-23 a `git worktree remove` followed a junctioned `apps/web/node_modules` into the primary and deleted all 29 tracked files of `packages/emotion-core` + `packages/vrm-renderer`. Mechanism and evidence: [`docs/WORKTREE_SAFETY.md`](docs/WORKTREE_SAFETY.md).
- Each worktree gets its own install, run from the **worktree root** — not `apps/web`: `pnpm install --offline --frozen-lockfile`. This is a pnpm workspace with a single lockfile at the workspace root (`pnpm-lock.yaml`; there is no `apps/web/pnpm-lock.yaml`), so an install started inside `apps/web` can hang or silently no-op for several minutes. The shared store keeps a root install cheap (nearly every package `reused`, `downloaded 0`). If a worktree already has a junction, `cmd /c rmdir` every junction **before** `git worktree remove`, `git clean`, or any recursive delete.
- Guard: `node scripts/check-repo-hygiene.mjs` fails when tracked `packages/` files are missing and warns about junctioned `node_modules`. It also runs in `apps/web` `predev`/`pretest` and in CI. Use `--strict` for a hard junction check.