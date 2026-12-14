# Mistake library — **SUPERSEDED** (frozen 2026-12-15)

> **This file is no longer a mistake register. Do not append to it.**
>
> The live register is [`AGENT_MISTAKES.md`](./AGENT_MISTAKES.md) — **M-1 … M-21**, each with what
> happened, the cost, the evidence re-read from git, why it happened, and a testable rule, plus a
> closing checklist that binds every mic or phone claim. Bible rule 27 requires it.
>
> This file was declared superseded on **2026-12-15** by the owner's instruction
> 「update the mistakes list as well, do not do the same type of mistakes again」. The decision was
> **supersede, not update**, for one reason: two registers both looking current is worse than one
> register and one gravestone. A reader who finds two lists of mistakes cannot tell which one the last
> agent read, and a rule that lives in two places is enforced in neither.

## Why it was not merely "updated"

The file had been **stale for three weeks**. Its newest row was 2026-11-23 and its last change was
`ba786834` (2026-11-23); every row it holds references PRs **#424–#448**, from 2026-11-16 to
2026-11-24. In that time the product shipped revisions `.284` → `.464`, and the mistakes made in that
window — the seven-round mic rewrite, the green suite that could not see the failing path, the
diagnostic constant that became the product's limit, the "committed is not shipped" family, the
invented ledger rows — are **not in this file at all**.

Updating it would have meant either duplicating a month of M-entries into a second format, or leaving
a file that looks maintained and answers "what went wrong?" with a list that ends before the worst of
it began. Neither is honest. So the content that is still true was **carried across** into
`AGENT_MISTAKES.md` (see the mapping below), and this page became what it is.

## What happened to each row here

Every row below was checked against the live register. Nothing was dropped silently: where the lesson
survives, it names the M-entry that now owns it; where the row is a **product status** rather than an
agent mistake, it belongs in the ledger and not in a mistake register at all.

| Row in this file | Where it lives now |
|---|---|
| Card greet silent (Edge `onPlaying` halted in-flight gTTS; **#440**, `07dd76e3`) | `AGENT_MISTAKES.md` M-11 names `07dd76e3` as a salvage commit. The **product** state lives in the bible's `Outstanding` (card greet — no sound / robot) and is still a phone row, not a closed mistake. |
| Card robot double (insurance + stacked fallbacks) | Product status → bible `Outstanding`. The reasoning error (an "insurance" fallback that could double-speak) is the same class as M-17's layers-added mistake, which now owns it. |
| Non–Yue-F mute / wrong sink (**#424–#448**) | Product status → bible `Outstanding` (R10 voice pitch/male/sink). Not an agent mistake; it was an unfixed bug. |
| Idle bad blend (**#441** v6 Quaternius) | Product status → bible `Outstanding` (R11 idle pose). |
| Picks wiped on refresh (**#432 #442**) | Product status → bible `Outstanding`. |
| Poke lean wrong (**#443**), and the **repeat** of R13 | Product status → bible `Outstanding` (R13). The **repeat** is a genuine mistake and is owned by M-1's principle (re-deriving a value instead of measuring the layer) and by the "one lane per worktree / re-read the diff" family in M-20/M-21. |
| Chat voice intermittent — `LineQueue.playing` latched, timestamp-as-proof-of-sound | **Carried across in substance.** Proving "she spoke" with `Date.now()` is the same error as proving a mic fix with a green suite: a proxy substituted for the real signal. Owned by **M-14** (a proxy number is not the device) and **M-4** (a suite that cannot see the failing path). |
| News repeat/short (**#444 #452**) | Product status → bible `Outstanding`. |
| Fixes on `main` but phone unchanged — stale SW / old bundle | **Owned by bible rule 35 and `AGENT_MISTAKES.md` M-18.** This row was the ancestor of that rule; the rule now has evidence M-18 verified. |
| Churn table: "Done on CI only" | **Owned by M-3 and M-4**, and by the closing checklist in `AGENT_MISTAKES.md`. |
| Churn table: "More SW bumps without owner smoke" | Owned by bible rule 35 / M-18. |
| Churn table: "Inventing SFX deletes" | Owned by bible rule 7 (*never silently drop owner-supplied assets*) and rule 3. Still true, still enforced there. |
| Churn table: idle `amoji.idle*.v6` migration | Product implementation note, not a mistake register row. |
| Churn table: gTTS/Edge after gesture, `haltBrowserSynth` | Product implementation note; the reasoning is M-17 (a fallback that duplicates a path). |

## The one thing worth keeping verbatim

The line at the top of the old file was right, and it is still right:

> **Merged ≠ fixed** until phone-smoke OK.

It is now `AGENTS.md`'s opening rule, bible rule 5, and step 9 of the checklist in
`AGENT_MISTAKES.md`. A reader who arrived here looking for it should go there.

## Change log

| Date (UTC) | Change |
|------------|--------|
| 2026-11-16 | Initial mistake library. |
| 2026-11-23 | r290: poke front/back lean flipped back toward the poked side; chat voice serial queue now releases a line with no audio-START (12 s counter watchdog) and resumes backgrounded audio. **Last content change.** |
| 2026-12-15 | **Declared superseded**, not updated. Live register is `AGENT_MISTAKES.md` (M-1 … M-21). Every row above mapped to the entry or document that now owns it, so no lesson is lost and no second "current" register exists. Two references were corrected in the same pass: bible standing rule 5 and the bible's resource-library header now name `AGENT_MISTAKES.md`. |
