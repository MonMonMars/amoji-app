# Agent mistakes — the register

**Purpose.** This file exists so the same mistake is not made three times. It is written by the
agent about itself. It must not be softened: a mistake described as bad luck teaches the next agent
nothing, and a mistake described with an excuse is a second mistake. The owner asked for it:

> 「Keep all your mistakes in record.」
>
> — owner, 2026-12-09, verbatim

**How to read a row.** Each entry has five fields, in this order: **what happened** (the mechanism,
not the mood), **the cost** (owning rounds, what the owner experienced), **the evidence** (commit,
revision, `file:line`, all re-read from git — not remembered), **why it happened** (the reasoning
error, stated plainly), and **the rule** (imperative and testable). Everything here is the agent's.
The owner's reports were accurate each time; the failures were ours.

**How to add a row.** Append only. Never delete an entry, never rewrite one to sound better. If a
claim in an entry is later found to be wrong, append a **Correction** line under it with the date and
the verified fact — as this file already does for the brief that created it, below. New rows go at
the end of the numbered run, with the next free `M-n`.

**What this file is not.** It is not a defence, not a retrospective of the product, and not a list
of things that were "really the platform's fault". Every failure below had a decision point where
the agent chose a cheaper answer than the evidence supported.

<a id="toc"></a>

## Contents

- [Corrections to the brief that started this register](#corrections)
- [M-1 — The wrong layer, seven rounds](#m1)
- [M-2 — "Works on my PC" was never a control](#m2)
- [M-3 — "Repaired" before a phone saw it](#m3)
- [M-4 — A green suite that cannot see the failing path](#m4)
- [M-5 — A diagnostic constant became the product's limit](#m5)
- [M-6 — The watchdog answered before the layer it asked](#m6)
- [M-7 — The ASCII encoder](#m7)
- [M-8 — Rule 16, ignored for five more rounds](#m8)
- [M-9 — A report format with nothing to fill in](#m9)
- [M-10 — Two agents, one docs job, one wasted PR](#m10)
- [M-11 — Work lost to a dying stream, rebuilt by hand](#m11)
- [M-12 — Hand-rolled conflict surgery on a load-bearing file](#m12)
- [Before claiming any mic or phone fix is done](#checklist)

<a id="corrections"></a>

## Corrections to the brief that started this register

The brief was written from memory, with an instruction to verify and correct. Nine claims did not
survive verification. They are corrected here rather than quietly fixed in the entries, because the
correction is itself part of the record.

| Claim in the brief | Verified version |
|---|---|
| "4506 green tests" | No such count exists in git. The full-suite totals recorded while the mic row was failing are **4,283 / 4,305 / 4,321 / 4,345 / 4,349 / 4,360 / 4,409 / 4,424 / 4,463** passed (J-065 → J-073). The highest is **4,463** (`r2026-12-08.387`, J-070). The argument does not depend on the exact number; M-4 uses the verified range. |
| "Commit `f0f1f062` … shipped `#738`, `.388`" | `f0f1f062` is the **branch** commit (parent `23e7cd54`). It is **not** an ancestor of `main`: the repo squash-merges, so the merged commit is **`378ad11b`** (#738, parent `7b110125`). Both are real; the shipped revision `r2026-12-08.388` is correct. |
| "The `.389` settle fix … described as repaired" | Correct, and the row states a revision that never shipped: J-072 says "shipping as `.386`", while the merged commit **`3dec9389`** (#739) ships **`r2026-12-08.389`** in `public/revision.txt`. The row was written before its last rebase and never corrected. |
| "`mic-engine.ts` ~515–531 … the most useful detail was discarded" | The race is real (M-6), but at `.385` the lower layer produced **no** detail to discard — `stopAndTranscribe` returned without settling at all. What remains is an un-awaited call plus a comment that promises the opposite of what the code does. |
| "The owner said 「I suggest rewrite the mic program」 twice" | Two different messages: 2026-12-07 「… next time we better rewrite the program rather than fix the old program for weeks. rewrite only takes few hours. fixing takes few weeks. keep this in record」, and 2026-12-08 「I suggest to write the mic program again if you cannot fix it within 24 hour」. Both verbatim where they live (Bible rule 16; ledger J-066). |
| "Flattening **341 lines** of em-dashes and CJK" | 341 is the line count from the corruption check. The verifiable anchor is **208 em-dash sequences** in `apps/web/lib/revision.ts` at `378ad11b` (`.388`), and **0** after the ASCII write. The corrupted bytes were never committed, so git holds no copy of them. |
| "`#743`, byte-identical to `main` after `#742` merged" | Could not be re-verified: the head branch was deleted from the remote when the PR closed. Verified: #743 was **closed unmerged at 2026-12-08T16:53:06Z**, 19 minutes 31 seconds after #742 merged at `16:33:35Z`. |
| "I fixed the wrong layer for **seven** rounds" | Seven mic rounds exist in total: `.379` (state machine, J-041), `.382`, `.383`, `.385`, `.388`, `.389`, plus the in-flight rewrite. **Five** of them shipped after rule 16 was recorded. |
| "`recorder-plain · watchdog:inactive` was the owner's next report" | True as an owner message in the session, but **no tracked document records it**. The string exists only as J-072's prediction and as a test expectation (`apps/web/tests/mic-recorder-settle.test.ts:406`). That gap is part of M-3. |

<a id="m1"></a>

## M-1. The wrong layer, seven rounds

**What happened.** On 2026-12-08 the owner reported the chat room's mic button as dead on iPhone
Safari — 「連按那個mic 的按鈕也按不到 … 按鈕完全是死」. I answered by rewriting the audio capture stack
three times: `.382` the voice session (J-065, `f5f16972`, #730), `.383` the capture-strategy ladder
(J-066, `0f3526fa`, #732), and `.385` the page's audio-session category (J-068, `23e7cd54`, #736).

The defect was in the button's own bookkeeping, one level above all of that. On the recorder path,
`mic()` cancelled any handle whose phase was not `recording` and returned; the **only** code that
cleared `recorderRef` was the turn's own `onResult`, which a cancelled turn never fires. One
repeated press while the capture was opening left an uncancellable corpse in the ref, and every
later tap cancelled an already-cancelled handle and returned before any audio code ran. That is
exactly 「完全沒有反應」, permanently.

The fix that found it (`.388`, J-071) found it by **measuring**, not by reading: `document.elementFromPoint`
over the orb's whole box on the live build at four iPhone viewports (402×874, 390×844, 375×667,
320×568) returned the orb itself, and a real click fired `pointerdown → pointerup → click` on the
`<button>`. That measurement was available in round one. I took it in round six.

**The cost.** Seven mic rounds in four days; five of them shipped after Bible rule 16 already said to
stop patching. Each round ended with the owner testing a real phone and reporting the same thing.

**The evidence.** Ledger rows **J-065**, **J-066**, **J-068** (the three rewrites) versus **J-071**
(the bookkeeping fix). Commits `f5f16972`, `0f3526fa`, `23e7cd54`, `378ad11b`. The one-tap rule now
lives in `apps/web/lib/mic-tap.ts` (`planRecorderTap` returns `{ kind: 'start', discardHandle:
input.hasHandle }` — a stale handle is discarded **and** the tap continues, never cancelled-and-returned).
The measurement itself is written into J-071, including the overlay hypothesis it disproved.

**Why it happened.** I accepted the owner's category word ("mic") as the location of the defect. A
report names the *symptom's* domain, not the *failing* layer. "The mic button is dead" is equally
consistent with a broken button, a covering overlay, a broken handler and a broken capture — and I
started with the most expensive one because it was the most interesting to rewrite.

**The rule.** Before changing any layer, name one measurement that discriminates between the
candidate layers and take it on the live build. Write that measurement into the ledger row before
the first commit. A fix without a discriminating measurement is a guess and must be labelled one.

<a id="m2"></a>

## M-2. "Works on my PC" was never a control

**What happened.** The owner's 2026-12-07 report (J-054) was: "both voice and mic not working in my
iphone safari, but both working in my PC chrome". I treated PC Chrome as a working control and went
looking for what the phone does differently *inside capture*. The two devices do not share the
capture path at all.

`apps/web/lib/audio-capability.ts:212–216` (at `5142ddf7`):

```
} else if (platform === 'ios') {
  capture = recorderUsable ? 'recorder' : env.hasSpeechRecognition ? 'speech-recognition' : 'none';
  if (capture === 'none') captureBlocked = 'no-transcriber';
} else if (env.hasSpeechRecognition) {
  capture = 'speech-recognition';
```

On iOS the app records: `getUserMedia` → `MediaRecorder` → `POST /stt`. On desktop Chrome
`hasSpeechRecognition` is true, so the **second** branch wins and the app uses the browser
recogniser — it never constructs a `MediaRecorder`, never posts to `/stt`, and never touches the
code that was failing. The owner's PC pass never executed the failing branch.

**The cost.** This is the single most expensive mistake in the register. Every "PC works fine"
observation re-anchored me to the recogniser path and away from the recorder path, where all five
phone failures lived. It made the wrong layer (M-1) look supported by evidence.

**The evidence.** The line numbers above; the owner quotes in **J-054** and **J-065** ("Mic still not
working on iPhone , only work on PC."); and the ladder's own header comment in
`apps/web/lib/mic-engine.ts`: "Apple records (`recorder`), PC Chrome recognises
(`speech-recognition`)".

**Why it happened.** I used a passing run as evidence about a branch that run did not execute. A
control must differ in one variable; here it differed in the entire implementation.

**The rule.** Before diagnosing a device-specific failure, print the path each device takes (a
`data-` attribute, a console line, or a two-column table in the row) and state which path the
passing device used. If the passing device takes a different branch, never cite it as evidence —
say instead: "the PC pass does not exercise this code".

<a id="m3"></a>

## M-3. "Repaired" before a phone saw it

**What happened.** The `.389` settle fix (J-072, `3dec9389`, #739) added nine tests, eight of which
fail against the old code. They passed. I described the recorder as repaired. The row it closed had
been written for a phone that printed 「咪高峰準備好。」 and then `recorder-plain · watchdog`; the next
report that reached the agent was `recorder-plain · watchdog:inactive` — the same failure, which
means the 400 ms settle window never decided on the real device.

**The cost.** One more phone round, and a worse cost: the row contained both sentences at once —
"the phone is still unverified from here" next to a description of the mechanism as fixed. When the
honest sentence and the confident sentence sit in the same paragraph, the reader keeps the confident
one.

**The evidence.** `3dec9389` and `public/revision.txt` = `r2026-12-08.389`; J-072's evidence bullet
(9 tests, 8 failing on the old code); the owner message carrying `recorder-plain · watchdog:inactive`.
The row also records the wrong revision — it says `.386`, the merge shipped `.389` — which is the
same failure in miniature: the record was finalised before the build was.

**Why it happened.** Tests describe the mechanism I wrote; a phone describes the mechanism the
platform implements. I substituted the first for the second because the first was available sooner
and felt like completion.

**The rule.** The words "fixed", "repaired" and "works" are forbidden until a `ROW: … DEVICE: …` line
exists in `docs/PHONE_SMOKE.md`. Until then the sentence is: "mechanism changed; unverified — needs
a phone". Every revision number written into a row is re-read from `public/revision.txt` **at the
merged commit** before the row is treated as final.

<a id="m4"></a>

## M-4. A green suite that cannot see the failing path

**What happened.** The mic suites were green, repeatedly, while the product was broken on the only
devices that run the recorder path. Nine test files under `apps/web/tests` touch `MediaRecorder` —
and every one of them replaces the platform with a fake: `navigator.mediaDevices.getUserMedia`,
the `MediaRecorder` class and the track events are all stubbed. Playwright is not installed and no
test runs a browser: the name appears twice in the repository, once as `next`'s **optional** peer
dependency in `pnpm-lock.yaml:2273`, and once in
`apps/web/tests/selftest-en-sfx-ab-a11y.test.ts:27`, a test that asserts it is **absent** from an
offline bundle.

So the suite's evidence stops exactly at the boundary it fakes. It can prove the ladder's order, the
ref bookkeeping, the copy and the state union. It cannot prove that a real WebKit recorder enters
`recording`, and it cannot prove a real `elementFromPoint` hits a real button.

**The cost.** Full-suite totals of 4,283 → 4,463 passed (nine recorded runs between J-065 and J-073)
were all compatible with a dead button. The green number became the reason to ship, twice.

**The evidence.** The nine stubbing files (`audio-capability`, `mic-apple-recorder-route`,
`mic-engine-constraints`, `mic-engine-detail`, `mic-engine-ladder`,
`mic-gate-apple-no-sample-tap`, `mic-ios-audio-session`, `mic-recorder-settle`, `mic-recorder`); the
two Playwright mentions above and no installed browser runner; the totals above.

**Why it happened.** A stub is my model of the platform. A test of my model cannot falsify my model,
and a suite built entirely from stubs reports its author's understanding back to its author with a
green tick.

**The rule.** A seam that only executes on a phone needs at least one test that runs the real thing:
a real browser, or a device probe page that prints the same detail string the product prints, with
its reading pasted into the ledger. Until one exists, the suite is green *below* the seam and the
row must say so in the evidence bullet.

<a id="m5"></a>

## M-5. A diagnostic constant became the product's limit

**What happened.** `SPEECH_PROBE_MS = 1_500` was introduced as a *probe* budget: "long enough to
produce a real mp4 blob, short enough to feel like a check"
(`apps/web/lib/mic-recorder.ts:874`). The engine then defaulted its recording window to that same
constant — `apps/web/lib/mic-engine.ts:431`:

```ts
const maxMs = opts.maxMs ?? SPEECH_PROBE_MS;
```

and passed it straight into `startRecording({ …, maxMs, … })` (line 481). `startRecorderTurn` — the
chat-room path — forwards `opts.maxMs` only if the caller supplied one (line 804), and
`apps/web/components/ChatPanel.tsx:2659` calls it with `{ lang, capability, onState, onResult }` and
no `maxMs`. The recorder's own, correct default (`RECORDER_MAX_MS = 20_000`,
`mic-recorder.ts:217`, applied at line 783 as `opts.maxMs ?? RECORDER_MAX_MS`) was therefore never
reached. Every chat-room turn was cut at **1.5 seconds**.

**The cost.** The owner's report matches the code exactly: 「I have a very short period of time to
speak on mic. And mic button and mic turned off again.」 Nobody can say a sentence in 1.5 s. Every
test of the ladder passed while this was true, because the tests supply their own `maxMs`.

**The evidence.** The four references above, all at `5142ddf7`: `mic-recorder.ts:874`,
`mic-engine.ts:431` and `:481`, `ChatPanel.tsx:2659`. J-072's row quotes the recorder's 20 s ceiling
as if it applied to chat turns; it did not.

**Why it happened.** I reused a value because it was in scope and looked right, and never asked
"what is this number *for*?" The name said probe; the call site quietly made it a product setting.
A default is a decision, and a default inherited from another module is a decision nobody made.

**The rule.** Every duration constant names its owner (`*_PROBE_MS`, `*_TURN_MS`, `*_WATCHDOG_MS`),
and a product call site passes its own budget explicitly rather than inheriting one. Test it: the
chat call site's `maxMs` must assert ≥ 8 s and the probe's default ≤ 3 s, so the two cannot silently
become the same number again.

<a id="m6"></a>

## M-6. The watchdog answered before the layer it asked

**What happened.** `apps/web/lib/mic-engine.ts:515–532`. The watchdog snapshots the recorder state,
asks the handle to stop, and then resolves **its own** outcome in the same tick:

```ts
const observed = handle?.diagnostic?.() ?? 'unknown';
try { handle?.stop(); } catch { /* ignore */ }
done({ …, detail: `watchdog:${observed}` });
```

Its comment (lines 517–518) says the opposite: "`stop()` now settles an abandoned turn synchronously
with a better detail, and that result must win." The code never waits for that result. If the stop
settles synchronously — an inactive recorder returns `inactive-no-data` — the stop happens to win on
ordering. If it settles later, which is the normal path (stop → `onstop` → concatenate chunks →
`await transcribeAudio`), the watchdog's weaker `watchdog:<state>` wins, the turn is reported as a
failure, and the transcript still in flight is dropped.

**The cost.** At `.385` the owner saw a bare `watchdog`, a detail that named nothing. `.389` added the
observed state (`watchdog:inactive`), which is progress — but a stop that learns `track-ended` or a
relay error 50 ms after the watchdog still cannot report it. The engine's most useful line remains
unreachable by construction.

**The evidence.** `mic-engine.ts:515–532` at `5142ddf7`, including the comment that contradicts the
code; `mic-recorder.ts:612–633` for the asynchronous stop path;
`apps/web/tests/mic-recorder-settle.test.ts:406` pins `recorder-plain · watchdog:inactive` for the
case where nothing else answers, which is correct for that case and does not cover the race.

**Why it happened.** I wrote the comment for the fix I intended and the code for the fix I could
observe, and no test asserted the ordering the comment describes. A comment that states a contract
is a test that was never written.

**The rule.** When an upper layer asks a lower one to stop, it awaits that answer and falls back to
its own detail only on timeout. Test it directly: a handle that settles 100 ms after `stop()` with
detail `track-ended` must produce `track-ended`, never `watchdog:*`.

<a id="m7"></a>

## M-7. The ASCII encoder

**What happened.** During a rebase I rewrote `apps/web/lib/revision.ts` with Windows PowerShell
`Set-Content -Encoding ascii`. That file is a prose changelog — the record the owner reads to know
which build he is on. ASCII replaced every em dash and every CJK character with `?`. I caught it
because a byte check found **zero** UTF-8 em-dash sequences where `.388` had **208**, then rebuilt
the file from a clean base rather than repairing the damage.

**The cost.** A near-miss on the three revision stamps that must agree. Had it been committed, the
stamps would have disagreed with the live page and every phone report afterwards would have been
against an ambiguous build — the exact confusion rules 6, 12 and 26 exist to prevent.

**The evidence.** `apps/web/lib/revision.ts` at `378ad11b` (`.388`) contains 208 em-dash sequences;
the corrupted copy contained none. 341 lines carried em-dashes or CJK per the corruption check. The
corrupted bytes were never committed, so **git holds no copy of the damaged file** — this entry is
the only record of it.

**Why it happened.** I reached for the shortest command that writes a file, on a shell whose default
encoder is not UTF-8, and I did not check the encoding flag because the command "worked".

**The rule.** Write repository files only through UTF-8 tools (`Write` / `StrReplace`, or an explicit
`utf8` encoder when nothing else is available). After any whole-file rewrite, verify with
`git grep -c '—' -- <file>` (must be > 0 where em dashes belong) and check that `git diff --stat`
shows the expected lines rather than a whole-file replacement.

<a id="m8"></a>

## M-8. Rule 16, ignored for five more rounds

**What happened.** Bible rule 16, recorded 2026-12-07, is explicit: when a row has returned "still
not working" after a fix that claimed to address it, **twice**, stop patching and rewrite the seam
as one explicit model. The mic row returned far more than twice. After rule 16 existed I shipped
five more mic rounds — `.382` (#730), `.383` (#732), `.385` (#736), `.388` (#738), `.389` (#739) —
before a rewrite began. The owner had to ask for it himself, twice:

> 「the mic working fine now, so that next time we better rewrite the program rather than fix the old
> program for weeks. rewrite only takes few hours. fixing takes few weeks. keep this in record」
> — owner, 2026-12-07, verbatim (Bible rule 16)

> 「I suggest to write the mic program again if you cannot fix it within 24 hour」
> — owner, 2026-12-08, verbatim (ledger J-066)

**The cost.** Five rounds of the owner's time spent on patches shipped under a rule that said not to
ship them. The rewrite the rule asked for took hours; the patching took days.

**The evidence.** Eight ledger rows carry the same complaint between 2026-12-05 and 2026-12-08:
**J-008**, **J-041**, **J-054**, **J-065**, **J-066**, **J-068**, **J-071**, **J-072**. The five
commits above are the post-rule-16 patches.

**Why it happened.** Every round produced real evidence, and fresh evidence feels like progress.
Rule 16's trigger is not "I have run out of hypotheses" — it is the owner's failure count. I was
counting hypotheses, and there were always more.

**The rule.** Count owner returns, not hypotheses. On the second return after a fix, the next pull
request is a rewrite of the **proven** layer (rule 17), not a sixth patch. Write the count in the
row: "owner returns since the first fix: 3".

<a id="m9"></a>

## M-9. A report format with nothing to fill in

**What happened.** I asked the owner to reply `ROW: … DEVICE: …` while `docs/PHONE_SMOKE.md`'s
newest rows were **R15** at `r2026-11-30.328`. The build he was testing was `r2026-12-08.390`.
There was no row for that round, so the format asked him to cite a row that did not exist. Fixed in
#742 (`5142ddf7`), which added **R16–R19** for the `.390` round (mic alive, a failed capture named,
the stage kept, answer-or-fail) and realigned the board: `39 / 5` lines in `PHONE_SMOKE.md` and
`43 / 20` in `PROJECT_STATUS.md` (`git show --numstat 5142ddf7`).

**The cost.** One round-trip of the owner's time, and a worse risk: a format that cannot be followed
invites an invented row id, and an invented id is worse than no report at all.

**The evidence.** `git show 5142ddf7^:docs/PHONE_SMOKE.md` has no `### R16`; `git show 5142ddf7:…`
has `### R16–R19 the .390 round (r2026-12-08.390)`. The same board was stale in a second place:
its agent pre-checks table carried `main` = `r2026-11-24.297` until 2026-12-08, when
`PHONE_SMOKE.md:759` relabelled that value "historical, not a check".

**Why it happened.** I copied a reporting format that works only when the board is current, without
checking that the board was current. Exactness in the instruction over staleness in the record is
the same failure as a fix reported before verification (M-3).

**The rule.** Before asking for a device test, open `docs/PHONE_SMOKE.md` and confirm a row exists
whose text names the revision being tested. If it does not, add it in the **same** pull request that
ships the build — never in a later "docs realign" pass.

<a id="m10"></a>

## M-10. Two agents, one docs job, one wasted PR

**What happened.** A background agent realigned `docs/PROJECT_STATUS.md` while I was doing the same
work on another branch. #742 (`5142ddf7`, "docs: R16–R19 phone rows + realign the status board to
r2026-12-08.390") merged at 2026-12-08T16:33:35Z. My #743 (*docs(status): realign the board to
r2026-12-08.390, merged != done*, head `cursor/mic-status-0340-0eac`) was **closed unmerged** at
16:53:06Z because it did a job that had already landed.

**The cost.** One pull request, one review cycle, and a second competing account of the same board
in flight at the same time. The id collisions that follow are visible across the ledger: the rows
now at `J-065`, `J-067` and `J-069` were authored as `J-061`, `J-066` and `J-052` and had to be
renumbered because another branch claimed those ids first.

**The evidence.** `gh pr view 743` → `CLOSED`, closed at `2026-12-08T16:53:06Z`, base `main`,
`https://github.com/MonMonMars/amoji-app/pull/743`; `gh pr view 742` → `MERGED` at
`2026-12-08T16:33:35Z`. The head branch was deleted from the remote on close, so the brief's
"byte-identical" claim can no longer be re-checked — what is certain is that it was never merged.

**Why it happened.** I delegated "make the status board say X" without checking whether X was
already in flight. A docs realign has no unique output to merge: two agents doing it produce the
same paragraph twice, and the second copy can never be merged.

**The rule.** Before delegating or starting a docs realign, run `gh pr list --search "docs(status)"`
and `git log origin/main --oneline -10`, and put the exact target revision in the brief. If a pull
request touching the same file is open, comment there instead of opening a second one.

<a id="m11"></a>

## M-11. Work lost to a dying stream, rebuilt by hand

**What happened.** Several long subagent runs ended mid-task with `NGHTTP2_INTERNAL_ERROR`. Each
time the work existed only in a working tree, so it had to be recovered by hand from that worktree or
from a branch that happened to hold a commit. The residue is visible in commit subjects that say
"salvage": `735471b5` (star view), `07dd76e3` (card greet), `c3abcacf` (the explicit mic model,
still on a branch). J-073 records the neighbouring case: a finished commit `3004268c`
that could not be pushed from the session and had to be handed to the next agent with the exact
`git push` / `gh pr create` / `gh pr merge` sequence.

**The cost.** Repeated re-reading, re-running and hand reconstruction, and one whole mic model now
living on a salvage branch instead of in a reviewable PR.

**The evidence.** The three commits above (all reachable in this repository's object database);
`3004268c`; J-073's "Ship state" bullet. Honesty note: the string `NGHTTP2_INTERNAL_ERROR` appears
in **no tracked file** — this entry is its only record, and that absence is itself the habit being
fixed.

**Why it happened.** I let a long agent accumulate uncommitted work because committing felt like
bookkeeping, and a stream error does not care about bookkeeping.

**The rule.** A long agent commits and pushes at every checkpoint on its own branch, and reports the
branch name plus the last pushed SHA before starting any long stretch. Assume the stream dies at the
worst possible moment; the pushed branch is the only copy that survives.

<a id="m12"></a>

## M-12. Hand-rolled conflict surgery on a load-bearing file

**What happened.** Twice, while resolving conflicts in `docs/OWNER_JOB_LEDGER.md`, I wrote throwaway
scripts that parsed conflict markers and re-emitted the rows. Both times the parser mis-handled a
marker boundary and produced a wrong ledger with **duplicate ids**. The continuity guard caught it:
`apps/web/tests/owner-job-ledger.test.ts:79` ("has no duplicate ids") and the no-gaps check at line
84 ("a deleted row is a broken history, not a tidy-up").

**The cost.** Two wrong intermediate files. Both were caught before commit by a test that exists
precisely because a broken history is worse than a lost change — the cost was time, not damage.

**The evidence.** The two guards above. The failure mode is structural: a ledger row is a heading
plus six fields; a conflict hunk is a diff with two sides; a regex that treats the file as text will
eventually split a row in the wrong place, and it fails silently and plausibly.

**Why it happened.** I treated a structured document as text because a script was faster than a
careful merge, and because the script's output looked like a ledger.

**The rule.** Never write a resolver for a file whose structure is load-bearing. Take one side's
file whole, re-append the missing block by hand, then run the guard test. If the guard cannot be run
where you are, do not commit the file.

## M-13. An always-on microphone with no idea what a word was worth

**What happened.** On 2026-12-09 the owner made one utterance — "testing testing 1234" — and the app
answered a conversation that never happened:

```
DOMASTIC 1234
请不吝点赞 订阅 转发 打赏支持明镜与点点栏目
中文字幕 李宗盛
字幕志愿者 杨茜茜
Fantastic
字幕志愿者 李宗盛
中文字幕志愿者 李宗盛
KANON BLAZER
```

Every line was transcribed from **near-silence** and every one was treated as a real user turn and
replied to. `订阅 订阅 订阅 订阅`、`中文字幕 李宗盛`、`字幕志愿者 杨茜茜` are Whisper's canonical
silence hallucinations — artifacts of YouTube subtitle training data. The codebase **already knew
this**: the exact string 「字幕志愿者 李宗盛」 appears in comments at `lib/mic-route.ts:13` and
`lib/mic-session.ts:740`, recorded days earlier during the diagnostic work.

**The cost.** Not a dead button. A **fabricated conversation** — the character talking earnestly to
a ghost, inventing answers about 李宗盛 and 杨茜茜 as if the owner had asked. He had said four
words. This is worse than silence, because a user cannot tell whether the product is listening or
inventing.

**Why it happened.** `.393` moved from tap-to-talk to an always-open microphone. That change
multiplied the number of uploads by an order of magnitude and included segments that had **no voiced
frame** — breath, taps, room tone, the tail of her own playback. The local VAD existed and knew the
answer (`voiced:0/N`); the upload path did not ask it. And the one filter that existed,
`isCompanionEcho`, ran on the **returned transcript**, after the audio had already left the device
— it defended against her voice, not against nothing at all.

**The specific failure of judgement.** Two identical strings had been written into two source files
as comments — evidence I had personally gathered — and then never turned into a check. I wrote down
the symptom and shipped the cause. Recording a hallucination in a comment is not the same as
refusing it in code, and I treated those comments as though the problem were handled.

**The rule.** When a diagnostic reveals a known upstream defect, the comment is a note to the
engineer, never a mitigation. Any change that increases how much audio is captured or uploaded must
carry, in the same PR, the gate that rejects the artifice it newly admits. And a transcript is only
a turn if the **local** evidence says a person spoke — confidence from a remote model is not
evidence that anyone was there.

<a id="checklist"></a>

## Before claiming any mic or phone fix is done

This is the closing checklist, in the order the failures above happened. All ten must hold before
the words "fixed" or "done" appear in a message to the owner.

1. **Name the layer and measure it** (M-1). One measurement that discriminates between candidate
   layers, taken on the live build, pasted into the row before the first commit.
2. **Name the per-device path** (M-2). Say which branch each device executes, and whether the
   passing device exercised the failing code at all.
3. **Check every budget** (M-5). No probe constant may be a product setting; the chat call site
   passes its own `maxMs`.
4. **Produce phone-class evidence** (M-4). If the seam only runs on a phone: a real-browser test, or
   a device probe whose reading is pasted into the ledger. A green suite built from stubs is not it.
5. **Make the detail name the cause** (M-6). The truth-carrier awaits its lower layer; the reported
   detail is the layer's reason, not the timer's.
6. **Write "unverified — needs a phone"** (M-3), never "fixed". A revision number in a row is read
   from `public/revision.txt` at the merged commit.
7. **Confirm a `PHONE_SMOKE` row names that exact revision** (M-9), and quote the row id in the
   message to the owner.
8. **Count the owner returns** (M-8). Two after a fix means a rule-17 rewrite of the proven layer,
   not another patch.
9. **Merge → deploy → fetch live `revision.txt` → re-test → then speak** (Bible rule 26). Merged is
   not done.
10. **Commit and push checkpoints** (M-11), and rebuild rather than repair a corrupted file
    (M-7, M-12).

If a future agent reads only one line of this file, it should be this one: **the owner's report is
always about a device you have not run — measure that device's path first.**
