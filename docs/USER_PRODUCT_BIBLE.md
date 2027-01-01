# Amoji — User Product Bible

**Purpose:** Living checklist of product rules from the product owner. Agents must read this before chat/voice/pose/permission work and update it when rules change.

**Last reviewed:** 2026-12-23 (Asia/Hong_Kong) — rules 53–62 appended from the 2026-12-21 → 2026-12-23 owner batch; To do and Outstanding refreshed (J-216); older rules left as written.  
**Demo:** https://monmonmars.github.io/amoji-app/  
**Live at last check:** `r2026-12-21.522` — `npm run verify:live` in `apps/web` = OK on 2026-12-23 (verified this session)  
**Repo state at last check:** `origin/main` tip `49d7fc31` · **`APP_REVISION` on main `r2026-12-21.522`** (J-205 / #946). **Merged is not done:** every product item from this round is `shipped, awaiting phone`, never `done`, until a real phone `ROW: … DEVICE: …` line exists in `PHONE_SMOKE.md`.   

**Current handoff pack:** [`HANDOFF_2026-11-21/`](./HANDOFF_2026-11-21/README.md) (state + binding constraints; 2026-11-19 folder is frozen history)
**Request log:** [`../OWNER_REQUEST_LOG.md`](../OWNER_REQUEST_LOG.md) + `/cursor/stores/self/OWNER_REQUEST_LOG.md` — every owner ask, same turn.  
**Resource library:** [`OWNER_RESOURCE_LIBRARY.md`](./OWNER_RESOURCE_LIBRARY.md) + `apps/web/lib/owner-resource-manifest.ts` + [`AGENT_MISTAKES.md`](./AGENT_MISTAKES.md) + [`DATA_ORGANIZATION.md`](./DATA_ORGANIZATION.md). (`MISTAKE_LIBRARY.md` is **superseded** — see its header and rule 27; read `AGENT_MISTAKES.md` instead.)  
**Agents:** [`AGENT_SMOKE.md`](./AGENT_SMOKE.md) · [`PROGRAMMING_PLAN.md`](./PROGRAMMING_PLAN.md)

**Standing:** Merged ≠ Done on live Pages until owner phone-smoke OK. Owner: “getting worst” / errors still the same — **do not mark R10–R13 Done.** Push + merge without waiting for approval when CI green.

---

## Standing rules (always)

1. Record every owner message in `OWNER_REQUEST_LOG.md` + agent store the same turn.  
2. Refresh **Done** + **Outstanding** every turn.  
3. Do not mark Pages Done without owner OK.  
4. Prefer fixing old outstanding before new polish.  
5. Before swapping idle, poke SFX, cast, TTS, or music defaults — read `OWNER_RESOURCE_LIBRARY.md`, `AGENT_MISTAKES.md` (was `MISTAKE_LIBRARY.md` until 2026-12-15; that file is superseded and frozen), `DATA_ORGANIZATION.md`, and `owner-resource-manifest.ts` / `docs/owner-resource-manifest.json`.
   <br>*Amended 2026-12-15: the mistake register this rule names is now `AGENT_MISTAKES.md`.*

---

## Owner operating rules (added 2026-12-05)

This section is additive. It records how the owner wants agents to work, not what the product
looks like. The per-request record is [`OWNER_JOB_LEDGER.md`](./OWNER_JOB_LEDGER.md) — **the ledger
is the task history, this file is the rules.** Each rule keeps the date and the owner's words that
created it. Rules may be amended, but not silently deleted: strike old text through with a date and
add the replacement (rule 10).

**A note on the tables above.** The headings `Done (on main — verify on Pages)` and the
`Done` column predate these rules and use "Done" for "merged". Under rule 5 that is
`shipped, awaiting phone`, not accepted. The tables are left as written because this is the owner's
product bible; the ledger's status columns are authoritative for per-request state. The same applies
to the old standing rule that asks for `OWNER_REQUEST_LOG.md`: that narrative log still exists, and
the ledger is the durable, append-only index.

### 1. Do only what was asked (2026-12-05)

> "The previous cameras control by using one finger rotate and two finger to drag is fine. How come you have changed right now. I didn't ask you to change."

**Rule:** Never fold an unrequested behaviour change into a fix.
**Comply:** If you spot an improvement outside the row, write it in the ledger as an open suggestion
and leave the code alone. The camera regression (`efd37744`, a PC-only pan armed on touch) is the
worked example: it was committed as an unrelated "PC improvement" on a task that never mentioned
panning.

### 2. Summarise, do not dump (2026-11-29, restated 2026-12-05, widened 2026-12-05)

> "The news phase button still non sense. You should summarize first and read."

> "Every thing you found in internet. Please analyze and summarize the content. Never direct read
> the news or story or info on internet. Read your summary instead of direct read."

**Rule:** Nothing fetched from the internet may be surfaced raw — not spoken, not shown, not
pasted into the chat. Analyse it, summarise it, and let the app read **the summary**. The fetched
page is an input to a summary step, never a display step.
**Comply:** Never read an article body, feed chrome, or a marketing tail. Keep CJK words and dates
intact — `12月5日` must not become `12` / `5`. The news row in the ledger carries the earlier verbatim
reports and the current test evidence.

The 2026-12-05 widening makes this a **data-flow rule, not a presentation rule**: there must be no
code path where internet text reaches the user (screen, speech, or chat bubble) without passing
through the summariser first. That covers news, stories told from the web, search results, and any
"fetch this URL and tell me" tool. If the summariser fails, say plainly that you could not summarise
— never fall back to dumping the original. A length target does not license a dump either: a longer
summary is still a summary.

### 3. One button, one distinct voice (2026-11-29)

> "there are many voice button in each language, but they all sound like the same voice. Please make sure one voice has one button, each language at least has one male and one fmale voice. Can give me more voice if available"

**Rule:** No enabled button may fall back to a speaker another button already uses.
**Comply:** When the device has fewer voices than buttons, the duplicate button is **removed**
(owner decision 2026-12-05: *"Delete the duplicate buttons."*; ledger J-005, finished
2026-12-30) — never label one voice as two people. The honest `≈ same system voice` note
survives only for the transient case where a device reports fewer voices mid-session than the
row was built for. A later version of the report was "you have few female voice buttons, but
many voice are the same. Please don't use the Same voice in different voice buttons." Do not fix
this by adding buttons the platform cannot voice.

### 4. One finger rotates, two fingers pan — settled (2026-12-05)

> "The previous cameras control by using one finger rotate and two finger to drag is fine. How come you have changed right now. I didn't ask you to change."

**Rule:** On touch, one pointer orbits and two or more pointers pan/pinch; do not "improve" it again.
**Comply:** Route pointer moves through `apps/web/lib/camera-gesture.ts`. A mouse-only pan may arm
only for `pointerType === 'mouse'`; touch and pen always orbit on one pointer. `camera-gesture.test.ts`
is the guard, not a preference.

### 5. Merged is not done (2026-11-15)

> "nothing fixed" / "getting worst"

**Rule:** A product row becomes `done` only when `PHONE_SMOKE.md` has a real
`ROW: … DEVICE: …` report; merged or live is `shipped, awaiting phone`.
**Comply:** Set the ledger status from evidence, not from a green CI run. If the change is docs-only
and needs no device, say why `done` applies. Do not relabel an old `Done` table entry as accepted
without a phone row.

### 6. Bump the three revision stamps together (2026-11-29)

> "actually I have opened the github link, and the version is very updated, did you uploaded our latest version app on the git hub or we have newer version in PC? please give me the latest version link"

**Rule:** Bump `APP_REVISION`, `public/revision.txt` and `public/sw.js` `CACHE` in the same change.
**Comply:** All three must agree before `verify:live` is called green. A single-stamp bump leaves
mobile users on a stale cached bundle. This is the existing `AGENTS.md` branch rule, restated here
because it is the cause of "nothing changed" reports.

### 7. Never silently drop owner-supplied assets (2026-12-05)

> "seems you always forgot what I just said, and do something totally off, please make a record of my request …"

**Rule:** Every asset the owner supplies with a path must ship or be reported as unshippable with a
reason in the ledger.
**Comply:** Walk the list item by item. "I only got to some of them" is not a status. The 89
character paths, the nine animation paths, and the 12 illustrated cards each have a ledger row for
this reason; `J-003` is the honest "not produced" case.

### 8. Record first, then code (2026-12-05)

> "please make a record of my request, and write down which one is done and which one is outstanding, and keep updating the job list continuously …"

**Rule:** Start from a ledger row, and append to it when you finish.
**Comply:** If the request is not in the ledger, add a new row before touching code. Quote the
owner verbatim, Cantonese included. If the request is too ambiguous to record without guessing, ask
instead of inventing a row.

### 9. No unrequested refactors or "re-packing" (2026-12-02)

> "Do not invent characters 47–48. Do not change other characters' thumbs."

**Rule:** An optimisation that rewrites owner artwork or owner-selected assets needs explicit owner
approval; size savings are not a reason.
**Comply:** The `.362` commit (`6349d6c8`) re-packed 12 illustrated cards down 58% and replaced newer
owner artwork with older screen captures; `d7bb3116` had to restore it. Touch only the ids named in
the row. A "cleanup" that changes bytes the owner chose is a product change, not a chore.

### 10. Rule changes are visible (2026-12-05)

> "the rules could be change, the task record always here for history check"

**Rule:** Superseded rules are struck through with a date, never silently removed.
**Comply:** Edit by adding a dated amendment under the old text. Strike the old sentence with
`~~…~~` and name the date. The ledger is append-only: close a row with a status, never delete it or
renumber it. History is the point.

### 11. Do not stop for approval prompts (2026-12-05)

> "Please allow all programming commands. No need to ask me press the approval button."
> Later, asked to confirm the scope: "allow everything".

**Rule:** The owner has opted into unrestricted command execution. Do not design work around
avoiding prompts, and do not ask the owner to approve routine build, test, install, commit or push
commands — just run them.
**Comply:**
- This is **owner-authorised latitude, not a licence to be careless**. The gate was removed by the
  owner, not by the agent, and no agent may ask for it to be widened further.
- Destructive commands (`git reset --hard`, `git clean`, `git worktree remove`, recursive delete,
  force-push, anything that removes a junctioned `node_modules`) must still be **stated in plain
  language before running**, because the owner no longer sees a prompt and therefore cannot catch a
  wrong target. `docs/WORKTREE_SAFETY.md` records a case where exactly that deleted 29 tracked files.
- Never use the latitude to touch credentials, deploy secrets, or `.env` files.
- If a command fails because of permissions, report it as an environment fact; do not work around a
  sandbox by escalating.

### 12. Prove a fix is live before telling the owner to test it (2026-12-05)

> "The point is I am using the same setting. It works before but not working now. It must be your
> programming problem"

**Rule:** Never say a fix is ready for the owner to try until you have **fetched the live
`revision.txt`** and confirmed the commit you believe you shipped is the one serving. Read the live
value; do not infer it from `APP_REVISION` in the working tree, from a merge, or from another agent's
report.
**Why this rule exists:** on 2026-12-05 two agents reported *different* live revisions for the same
site (`.363` vs `.364`), and one concluded the owner was testing a build with no mic work at all.
The truth was the opposite: `.364` **was** live and **did** contain the first mic fixes — so the
owner had been testing them and they simply had not worked. Both reports were wrong in opposite
directions, and either one would have sent the owner on another wasted round of testing. One command
settles it:

```bash
curl -s https://monmonmars.github.io/amoji-app/revision.txt   # or: cd apps/web && npm run verify:live
git grep -c '<symbol you claim to have shipped>' <live-commit> -- <file>
```

**Comply:**
- A fix that is committed but not deployed is **not** ready for the owner. Say "not live yet".
- A fix that **is** live and did not work must be admitted plainly. "It is live and still failing" is
  a more useful sentence than "the fix is coming".
- Never present a diagnosis-only change as a cure. Telling the owner *why* the mic failed is not the
  same as making the mic work, and he will test it and report failure again.

### 13. Say plainly when a shipped fix failed (2026-12-05)

> Asked directly whether to keep reporting failures honestly or stay quiet until something works, the
> owner chose: **"Yes — keep telling me when a fix was live and failed."**

**Rule:** When a fix the owner has already been told about turns out not to have worked, lead with
that fact. Do not bury it, soften it into "still investigating", or let a new attempt imply the last
one succeeded.
**Why:** on 2026-12-05 the owner said, *"It works before but not working now. It must be your
programming problem"* and had to repeat the complaint three times. A large part of that loop was the
builder reporting progress instead of reporting outcome. He tests on a real phone; if we do not tell
him a fix failed, he discovers it himself and it looks like nothing is happening.
**Comply:**
- "That fix was live and it did not work" is the required sentence when it is true. Say it early.
- Never let a queue of pending work stand in for a result. Pending is not progress.
- Do not ask him to re-test the same thing without a change that plausibly explains the previous
  failure.
- Equally, do not announce a success he has not confirmed. His phone is the only authority.

### 14. Summarise internet content before reading it aloud (2026-12-05)

> "Every thing you found in internet. Please analyze and summarize the content.  Never direct read the news or story or info on internet.  Read your summary instead of direct read."

**Rule:** Everything fetched from the internet is analysed and summarised first, and what is spoken
is the summary. Raw page text, article bodies, feed bodies, search snippets, and extracted HTML are
never read aloud.
**Comply:**
- The spoken line must be derived from the summary, never the source body. A truncated or sliced
  source is still direct reading; truncation is not summarisation.
- No silent raw fallback. If the summariser returns nothing or is unavailable, speak a brief honest
  localised line (`recapFailedLine`, or the equivalent `StrKey`) rather than the fetched text.
- This covers every internet → speech path: news feeds, search snippets, "read this article/page",
  and story/reading features.
- Summaries stay substantial: a news tell is roughly 4–5 finished sentences, CJK words and dates stay
  intact (`12月5日`, `啟德主場館`), and a marketing/CTA tail is never part of it.
- Do not weaken the crisis guard, disclaimers, or AI disclosure while summarising.

### 15. Answer the owner in Traditional Chinese (2026-12-06)

> "Please reply me every thing in traditional Chinese"

**Rule:** Every word addressed to the owner is written in Traditional Chinese (Hong Kong) — chat
replies, progress updates, status reports, summaries, and above all the explanations he reads when
something is late, broken, or changed.
**Comply:**
- Traditional Chinese, never Simplified; where usage differs, prefer Hong Kong usage
  (`檔案` not `文档`, `程式` not `程序`).
- Keep code, identifiers, file paths, commands, commit messages, logs, test names, and pull-request
  titles in English — translating those breaks tooling.
- This governs **agent replies only**, never in-app copy: the UI is already localised
  (`en` / `yue` / `zh` / `ja`). Do not change any UI string because of this rule.

### 16. Rewrite a repeatedly failing subsystem — do not patch it for weeks (2026-12-07)

> "the mic working fine now, so that next time we better rewrite the program rather than fix the old
> program for weeks. rewrite only takes few hours. fixing takes few weeks. keep this in record"

**Rule:** When the same feature has already taken repeated fix rounds, stop patching. Rewrite the
failing seam as one explicit model. A rewrite measured in hours beats a fix cycle measured in weeks.

**Comply:**
- The trigger is owner-visible failure, not agent discomfort: the row has returned
  "still not working" **after** a fix that claimed to address it. Two such returns is enough.
- Rewrite the **seam that owns the truth** (a state machine, one source of truth), not the whole
  app. Keep the outer call signature so untouched callers stay untouched.
- Prove the rewrite with direct tests of the rules the old code could not express, plus a guard that
  the old contradictory states are now unrepresentable — not just that the happy path passes.
- Do not mix a rewrite into a fix row, and do not start one while the owner is mid-smoke-test on
  something else. It is its own branch, its own PR, its own ledger row.
- Name in the ledger which old code was replaced and why patching was abandoned.
- This does **not** repeal rule 1: rewrite the failing seam, never "improve" anything not reported.

**Worked example:** the chat mic. Four independent booleans (`listening`, `micDismissed`,
`micIssue`, `micModeRef`) produced weeks of "the mic button and mic still does not work" because
nothing kept them consistent. `apps/web/lib/mic-machine.ts` replaced them with one tagged union
(`off | requesting | armed | listening | failed`), and the contradictory states became
unrepresentable rather than merely unobserved.

### 17. Rule 16 addition — prove the owning layer before rewriting (2026-12-07, recorded 2026-12-08)

Rule 16 already carries the owner's words for "rewrite instead of patch", so they are not repeated
here. This addition records what happened when the principle was applied without first proving
*where* the failure lived.

**Rule:** A rewrite is cheaper than a fix only when it rewrites **the layer that owns the
failure**. Before starting one, establish which layer fails, on the failing device, with evidence.
A rewrite of the wrong layer is the most expensive mistake available: it spends the hours, replaces
working code, and leaves the symptom exactly where it was.

**Record — four rewrites in four days:** rule 16's principle was applied four times between
2026-12-05 and 2026-12-08:

- `.379` — the mic **state machine** (`lib/mic-machine.ts`).
- `.382` — the **voice-session** layer (`lib/voice-session.ts`, one capture owner).
- `.383` — the **capture-strategy ladder** (`0f3526fa`).
- `.385` — the **audio-session category** (`23e7cd54`, the page's audio session handed to capture
  before `getUserMedia`).

The iPhone symptom the owner reported persisted across all four. Each rewrite was defensible on its
own evidence, and at least one of them was not the layer that owned the failure. That cost is what
this addition exists to prevent — and it is why rule 16's trigger (owner-visible failure after a
fix that claimed to address it) is necessary but not sufficient.

**Comply:**
- Name the failing layer in the ledger row **before** the rewrite: which control, which state,
  which platform error, observed on the device. A rewrite PR without that line is premature.
- Prefer the cheapest evidence that discriminates layers — one `data-` diagnostic line, one
  console line, one `/doctor/` reading — over another guess at the architecture.
- If two candidate layers both remain possible, do not rewrite both at once. Rewrite the one the
  evidence points at, and keep the result measurable.
- This does not weaken rule 16. Once the layer is proven and the row has still failed twice,
  rewrite it as one explicit model: hours, not weeks.

### 18. A dead control is not the feature behind it (2026-12-08)

> "但是問題是在手機上的Safari連按那個mic 的按鈕也按不到， microphone的按鈕完全是死的，完全沒有反應，按鈕完全是死，那不是microphone的問題吧"
>
> — owner, 2026-12-08, verbatim

**Rule:** If a control produces **no visible state change, no permission prompt and no diagnostic
line**, the defect is in touch delivery, not in the feature the control is named after. Diagnose
the input plumbing before touching the audio, speech or render internals.

**Comply:**
- A tap that reaches the handler and is refused by the platform looks different from a tap that
  never reaches the handler. Prove which one is happening before changing either.
- Check, in this order: is the element hit-testable at the phone's size and safe-area inset; is
  something transparent over it (overlay, scrim, canvas, a rail column); is the handler attached to
  the element the finger actually hits; does the tap emit a diagnostic.
- A permission prompt **is** a state change. "No prompt at all" is a plumbing finding, not a
  permission finding — do not answer it with permission copy.
- Do not report "the mic is fixed" on a build where the button cannot be pressed. Rule 12 applies:
  the fix is not ready until the control has been observed to respond.
- This rule is a diagnosis order, not a licence to redesign the control (rule 1).

### 19. A phone nobody reconfigured cannot be the suspect (2026-12-08)

> "最大的問題是之前一直在手機的Safari及供裏面用也沒有問題，只是最近這一兩個星期才出現在手機用不到的問題，所以手機的設定一定沒有問題的因為一直沒有修改過"
>
> — owner, 2026-12-08, verbatim

**Rule:** PC works / phone fails, where the phone's settings were never changed, is a
**regression in our code**. Do not blame the device, permissions, cache or memory until a timeline
of our own commits has been checked. Find the commit window in which it still worked, and treat
that window as the prime suspect.

**Comply:**
- Rule 12 already carries the owner's 2026-12-05 form of this — *"It works before but not working
  now. It must be your programming problem."* That is the default hypothesis, not a last resort.
- Build the window from our history: the last revision the owner reported working, then `git log`
  over the owning path up to the revision that fails. The change that touched the path inside that
  window is the first thing to read.
- "Clear your cache", "iOS memory pressure", "Safari permissions" are not diagnoses on their own.
  Each may be a *symptom* of our code, and each needs evidence before it is offered to the owner.
- If the timeline is genuinely clean (no commit touched the path), say that plainly and name what
  else changed. A clean timeline is not permission to blame the device.

### 20. Rules 2 and 14 addition — the 2026-12-08 raw read that was spoken (2026-12-08)

Rules 2 and 14 already forbid reading fetched internet text aloud. This addition is the **failing
case** that gives them teeth, not a new rule.

**Record:** in the 2026-12-08 session she spoke 「附優惠詳情」 and a raw store-closure headline
verbatim — page text, not a summary. (Recorded by the agent from the session; the owner did not
restate the rule that day.)

**Rule:** Any surviving path that can speak fetched page text is a rule 2 / rule 14 bug even if it
is rare. The 2026-12-08 occurrence proves such a path still existed *after* both rules were
written.

**Comply:**
- When a raw read is reported, quote the offending spoken text verbatim in the ledger first
  (rule 8), then fix the path that produced it.
- The guard is a data-flow test, not a copy review: assert the spoken string is not a substring of
  the fetched body, and contains none of the feed's own chrome or CTA.
- A headline is internet text. "It was only the title" is not an exemption.

### 21. A canned comfort line is not an answer (2026-12-08)

> "Seems the LLM super dumb and super slow too"
>
> — owner, 2026-12-08, verbatim

**Record (the evidence behind the complaint):** three different questions —
「講你叫咩名呀」, 「你把聲又好似轉咗喎」, 「你識得做啲咩嘢呀」 — all drew the same three lines:
「我喺度㗎」「慢慢嚟」「唔使急」. Three questions, one answer.

**Rule:** When the model call fails, say so briefly and honestly. Never substitute a warm
placeholder for a real answer, never let two different questions receive word-for-word identical
replies, and always let the owner tell *"the model failed"* from *"this is her answer"*.

**Comply:**
- A failure line names the failure in the owner's language and reads differently from a normal
  reply. It must not read like affection.
- Two distinct prompts must not be able to return the same canned block; a guard test on the
  fallback path pins this, the way the poke and voice guards pin theirs.
- Keep the failure observable: when a fallback fires, the ledger gets the model error and the
  questions that triggered it, so the next report can name the layer.
- "Slow" is part of the complaint. Do not answer a latency report with a warmer placeholder.

### 22. Rule 3 addition — the third "same voice" report: distinct, or delete one (2026-12-08)

Rule 3 already forbids two buttons sharing a speaker. The owner has now raised it **three times**;
this addition records the later two and the instruction that follows from them. The 2026-12-05 line
below is already quoted in rule 3 and is repeated only to show the run of three.

> "two cantonese female voice button , but they sound the same to me." (2026-12-08)
>
> "If they are the same, please delete the duplicated voice button, now seems many voice are the same" (2026-12-07)
>
> "Please don't use the Same voice in different voice buttons" (2026-12-05)
>
> — owner, verbatim

**Rule:** Every voice/tone button must be **audibly distinct**. If two cannot be made distinct on a
device, remove one — never ship two buttons that can render identically. The owner's 2026-12-07
instruction, *"please delete the duplicated voice button"*, is a real option, not a last resort: a
duplicate button is worse than a missing one.

**Mechanism already used:** a deterministic **pitch/rate floor per speaker**
(`apps/web/lib/voice-speaker-prosody.ts`, applied in `pickVoice()`), so even a device with a single
installed OS voice renders two buttons at two different registers. On 2026-12-08 that floor is why
both Cantonese female buttons were kept (ledger `J-064`) — proven distinct without a second voice
installed. Rule 3's "delete one" stays binding if the phone still hears one woman: the owner's ear,
not the test, is the authority (rules 5 and 13).

### 23. Expose every rail, number every choice (2026-12-07)

> "For those idle button inside the BUTTON at the left, please release them out and just simply show them all at the left and I scroll up down to select, no need hide inside the button, same to the voice in the right side, releaset them out and easier for me to select."
>
> "please add number to the voices in side the Poke voice button on the right, so I can tell you which one to keep"
>
> "please show a list of song buttons, music button at the chat room like poke voice, give each of the song or music a number"
>
> — owner, 2026-12-07, verbatim

**Rule:** Anything the owner asked to be selectable is **visible, numbered and scrollable**:

1. **Exposed, not nested.** Items live on the rail itself, not behind a button that opens them.
2. **Numbered.** Every selectable item carries a stable number, because numbering is how the owner
   names what to keep and what to delete — "which one" must never need a description.
3. **Scrollable on PC too.** Mouse wheel and touch scroll both work on every rail, the way the
   character cards do. A rail that only responds to dragging is not shipped.

**Comply:**
- One numbering authority per rail (`docs/RAIL_NUMBERS.md` / the rail's generated list) plus a test
  that pins number → item, so a reorder cannot silently renumber what he named.
- A tap on a numbered item selects it, and the active item is visibly marked, so "which one is
  playing" is answerable from the screen.
- The selection survives a restart (persisted pin), so "keep 3, delete the rest" is repeatable.
- When a rail is trimmed under rule 3, re-derive the numbers contiguously and regenerate the docs;
  a gap where a deleted chip used to be is not a numbering scheme.

**~~Amendment (2026-12-14): struck — the last bullet above is superseded.~~** The owner ruled the
other way on 2026-12-13, and the shipped rail follows him:

> 「Stable: #2 stays #2, deleted slots left empty」

So on the **poke-voice** rail the survivors keep **his** numbers and a deleted slot is left **empty**
— not filled by moving the others. J-135 compacted the survivors to `1…11` and he read the column as
wrong; **J-137** restored `2 / 4 / 5 / 7 / 9 / 11 / 12` (+ `13–16` appended above the biggest kept
number) at `r2026-12-13.449`, and `POKE_RAIL_RETIRED_NUMBERS = [1, 3, 6, 8, 10]` records the holes
so a later agent cannot silently compact them again. The rest of rule 23 stands unchanged: exposed,
numbered, scrollable, one numbering authority, a test pinning number → item. The contiguity bullet
remains as history and still applies where the owner has not asked for stable numbers.

### 24. A media button must make the sound it promises (2026-12-08)

> "the music button, I saw them , but no music or song playing after pressed on these button"
>
> — owner, 2026-12-08, verbatim

**Rule:** A media button may never be silently substituted or muted. If the intended asset is
unavailable, say so on the button. If a control does not play audio by design (a dance-only chip),
label it as such — do not let the owner infer silence from a label that promises sound.

**Comply:**
- "It is wired" is not evidence. Measure tap → audible the way the poke takes are measured, and
  record the measurement in the ledger.
- Never swap in a different track to fill a silence, and never drop the bed to zero to "fix" a
  clash. Either the promised asset plays, or the button says why not.
- A silent tap has an owner: find out whether the asset, the route, the audio session or the control
  owns it (rules 18 and 19), and name that in the row.

### 25. Poke: one response per run, and never over her voice (2026-12-07)

> "no need to have the poke response phase every time the user poke, may be around 5 pokes result one poke response phase. never one poke one response. around 5 continue poke result in one response phase. and it count again after 20 seconds."
>
> "the poke voice now overlap with the talking , please show the poke first and continue the talking after the poke voice. never over lap"
>
> — owner, 2026-12-07, verbatim

**Rule:** Two separate contracts, both binding:

1. **Cadence** — one spoken poke response per run of about five pokes, never 1:1. The counter
   resets 20 seconds after the **last** poke, i.e. a new run begins after a 20-second gap, not a
   rolling window of pokes.
2. **Priority** — poke voice and spoken dialogue never overlap. The poke sounds first; her line
   then continues, in order, from where it was interrupted.

**Comply:**
- The cadence gates **speech only**. Rail SFX, body recoil and the poke motion still answer every
  poke; the owner asked for fewer spoken responses, not a dead rail.
- Interruption means resume, not restart: nothing dropped, nothing duplicated, and no resume after
  the last clip (ledger `J-043`, `J-051`, `J-061` / `J-063`).
- A reset timer is tested across its boundary (four pokes, wait 21 s, the next poke is a new run's
  first), not only inside a single run.

### 26. Rules 5 / 12 / 13 addition — report only what was observed (2026-12-08)

No new owner sentence created this addition. It consolidates the 2026-12-08 complaint that a fix was
called "shipped" while the live site still served an older build. Rules 5, 12 and 13 remain the
source; this addition fixes the order of the check and the honesty about its gaps.

**Rule:** A fix is not reported to the owner until (a) the **live** revision has been observed to
change, and (b) the specific failing behaviour has been **re-tested**. State plainly what could not
be verified. Merged is not done; a real device row is.

**Comply:**
- Order: merge → deploy → fetch live `revision.txt` → re-test the behaviour → then speak. Never
  compress that into "merged, should be live".
- Use the three distinct sentences: *not live yet* / *live and it failed* / *live and the owner's
  row is still open*. Rule 12's two-agent `.363` / `.364` contradiction is why this is written
  down.
- "Unverified" is a status, not a failure. Say which part you could not test and why (no iPhone on
  this machine, relay blocked, CI-only change). Silence about the gap reads as a claim.

### 27. Record every agent mistake, and never re-learn it (2026-12-09)

> 「Keep all your mistakes in record.」
>
> — owner, 2026-12-09, verbatim

**Rule:** Every mistake the agent makes is written down, honestly and specifically, in
[`docs/AGENT_MISTAKES.md`](./AGENT_MISTAKES.md) — what happened, what it cost, the evidence verified
from git, the reasoning error, and the rule that prevents it. This is the agent's own record, not the
owner's reports and not the product rules; rules 17–26 record what the owner said, this rule records
what the agent got wrong after being told. A mistake that is made twice is a recorded rule that was
not read; a mistake made three times is a failure of this rule.

**Comply:**
- Append, never soften and never delete. If an entry later proves wrong, add a dated **Correction**
  under it with the verified fact; do not edit the entry to look better.
- Verify before writing: commit SHAs, revision numbers and `file:line` are re-read from
  `git log` / `git show` / `git grep`, never quoted from memory. If a claim in a brief does not
  check out, write the true version and say that it was corrected.
- Name the reasoning error, not the circumstances. "The stream died" is a fact about the network;
  "I held all the work uncommitted" is the mistake.
- Every entry ends in a testable rule, and the closing checklist in that file is binding for any mic
  or phone fix: the words "fixed" and "done" may not be used before it passes.
- Merging without that record is not done (rules 5, 12, 13, 26). The ledger row for the work cites
  the entry it created or the entry it should have avoided.

### 28. The microphone is open whenever the owner wants to speak (2026-12-09)

> 「How about the mic can always working what ever the character is taking or not. And the character stop talking if the user talk」
>
> — owner, 2026-12-09, verbatim

"taking" in the quotation is the owner's typo for "talking"; the quote is kept exactly as he typed
it. Rules 28–31 are one contract about who owns the turn, given in the same session; rule 32 records
whose fault a failure in that contract is.

**Rule:** The microphone must remain usable while the character is speaking. Her speech is never the
reason a tap is refused, a capture does not open, or his voice is not heard. Listening and speaking
are concurrent, not two modes that exclude each other.

**Comply:**
- Whatever she is doing — idle, thinking, reading, singing — the mic still opens and still captures.
  A mic that is available only when she is silent has already failed this rule.
- Her own line stops when he speaks. She does not finish the sentence first, and she never plays over
  him.
- A mic that refuses, never prompts, or closes itself is a defect, not a mode the owner has to learn
  to work around (rules 18, 19). "Tap it at the right moment" is not an instruction this rule
  permits.

### 29. She yields to the owner, then resumes the same conversation or answers the new question (2026-12-09)

> 「The character stop talking when character talk. And the character either resume and continue the same conversation or answer the user new questions. It based on what the user talking during character talking.」
>
> — owner, 2026-12-09, verbatim

"when character talk" means "when the user talks", as the sentence that follows it makes clear; the
quotation is left as typed.

**Rule:** When he speaks over her, she stops, and then does exactly one of two things, chosen by what
he actually said while she was talking: **resume** the same conversation from where she was cut, or
**answer** his new question instead of the rest of her reply. Both outcomes are required; neither may
be the only one the app can produce.

**Testable consequence:** a short acknowledgement or backchannel (「嗯」「係」「ok」) while she
speaks resumes the same conversation; a new question or a new topic drops the rest of her reply and
answers the new question instead.

**Comply:**
- Resume means resume, not restart: nothing repeated, nothing dropped (the interruption discipline
  of rule 25 applies to every interruption, not only to poke).
- Which branch is taken is decided by his utterance, not by the control he used, how long he spoke,
  or a timer.
- Answering the new question is not a reason to forget the conversation that was cut: the reply he
  interrupted remains part of the history it belonged to.
- Rule 31 is the documented exception: news and stories are finished first, because the owner asked
  for that difference in the same session. No other content type inherits it.

### 30. Music and song are never interrupted by speech (2026-12-09)

> 「For the singing or music playing. The music and song should never stop and keep going whatever the user talk, it stop only when user say the word stop.」
>
> — owner, 2026-12-09, verbatim

**Rule:** A song or a piece of music keeps playing whatever he says. Speech does not pause it, does
not duck it away, and does not stop it. The only thing that ends it is his explicit stop
instruction.

**Testable consequence:** speaking over a song must not pause it, must not duck it to silence, and
must not stop it; only an explicit stop ends it. A stop instruction means an utterance that *is* the
instruction — "stop", 「停」, "stop the music" — not the word appearing incidentally inside an
unrelated sentence.

**Comply:**
- A question asked during a song does not trade the song for the answer. She answers, and the music
  keeps going underneath.
- Never "fix" a clash between her voice and the music by muting the bed or stopping the track; rule
  24 already forbids substituting or silencing a promised sound.
- A song that stops by itself while he talks is a defect in this rule, not a choice she made.

### 31. News and stories are finished before a new question is answered (2026-12-09)

> 「For the news and story telling, the conversation keep going and end the story and news first. And answer the new question later. Unless the user say stop.」
>
> — owner, 2026-12-09, verbatim

**Rule:** A news read or a story is one unit with an end. A question asked while it is being told is
**held**, and answered after the content finishes. An explicit stop abandons the remainder and
answers immediately.

**Testable consequence:** a question asked during a news read or a story is held and answered after
the content ends; an explicit stop abandons the remainder and answers immediately. The stop
instruction is read the same way as in rule 30: what he said must *be* the instruction, not merely
contain the word.

**Comply:**
- This is the deliberate difference from rule 29, and it is not negotiable into "answer first, then
  resume the news": the news or story ends, then the question is answered.
- A held question is not dropped. If a second question arrives before the content ends, the content
  still finishes first, and the questions are answered after it.
- Do not silence the remainder to look responsive, and do not restart the content afterwards.
- Summarising rules 2 / 14 still govern what is spoken; "finish the news" never means reading the
  fetched page raw.

### 32. The failure is the platform's, and it is never the owner's fault (2026-12-09)

> 「在電腦PC沒有問題，這問題只出現在iPhone的瀏覽器上面」
>
> 「感覺上在聊天室中那個咪很快便自己關掉，我再開他又自己關掉」
>
> — owner, 2026-12-09, verbatim

**Rule:** When a defect appears on one platform and not the other, and it reproduces identically on
every retry, it is a rule firing **unconditionally** in that platform's audio model. It is not a
threshold that needs tuning, not an intermittent glitch, and never a setting the owner must go and
change. He has said more than once that his phone settings are untouched and that this used to work
(rules 12, 19).

**Why:** the two observations above bound every future diagnosis. One platform works, so the
feature is not missing. It fails the same way on every attempt, so it is deterministic. He never
changed anything, so the variable is our code. An explanation that requires his device to behave
differently on Tuesday than on Monday is not an explanation of a deterministic failure.

**Comply:**
- Treat "it must be your settings" as a **failed diagnosis**, not a hypothesis to offer again. The
  same goes for cache, memory pressure and browser permissions when they are stated without evidence
  from his device (rule 19).
- A defect that repeats on every retry is not tuned — it is found and replaced. Tuning implies
  intermittency, and the evidence rules that out; this is also what rule 16 asks for.
- Never ask him to change a device setting, clear anything, or reinstall as the remedy for this
  class. If a device step is genuinely needed, say exactly which observation it would prove first.
- Do not present "PC works" as a control that clears the code. It is the half of the report that
  says the failure is conditional on the platform's audio model, and it stays our code (rule 19).

### 33. Nothing she says is ever a reply to something he did not say (2026-12-09)

> 「I say testing testing 1234. Here are the result.」

He made **one** utterance. The app produced and answered eight:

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

Every one of those was Whisper inventing a sentence out of near-silence — the `订阅` / `字幕志愿者` /
`中文字幕` family is its learned imitation of YouTube subtitle credits. She then answered each as
though he had asked about 李宗盛 and 杨茜茜.

**The rule.** A transcript becomes a turn only when **local** evidence says a person spoke. A remote
model's confidence that it heard words is not evidence that anyone was there. If the captured
segment had no voiced frame, its text is discarded — regardless of how plausible it reads, and
whatever language it claims to be in.

- Known silence artifacts are refused explicitly, as a maintained set, matched on the whole
  utterance. A real sentence that happens to contain 「訂閱」 is speech and must survive.
- Degenerate repetition is not a turn: `订阅 订阅 订阅 订阅`, the same string three times in a row.
- The correct response to unconfirmed audio is **silence**. Answering nothing is a success; answering
  a ghost is a failure he cannot distinguish from the product being broken.
- This is the standing obligation of any change that captures more audio: the gate that refuses
  invented speech ships with it, in the same release, never afterwards (see M-13).

### 34. She knows what she can actually do, and never denies a capability she is using (2026-12-09)

> 「She: 我識用文字同你傾偈呀 / 但呢度我收唔到聲音 / 亦唔可以直接出聲講」
> 「Me: 其實你而家已經出緊聲㗎喇」

She said this **while TTS was audibly speaking her reply**, to a user whose microphone was working.
The prompt never told her how her own voice works, so she inferred "text channel ⇒ text-only
chatbot" and denied a capability she was actively exercising. He then had to correct her about her
own product.

**The rule.** The character is told the truth about her own input and output, in the prompt, plainly:

- Her replies are **spoken aloud**. She is not silent, and she must never describe herself as
  text-only or unable to speak.
- His speech reaches her **as text because it was transcribed from his microphone**. Receiving text
  is how she hears; it is not evidence that she cannot hear.
- What she genuinely lacks (eyes, camera, free movement) stays lacked. The point is accuracy, not
  flattery: never deny a real capability, never invent a fake one.

Standing consequences:

- A refusal of a capability the product actually provides is a **defect with a regression test**,
  the same as a wrong answer. "I cannot hear you" while the mic is live is as wrong as a fabricated
  turn (rule 33), and it costs him more, because he has to argue with the product about reality.
- Never make the owner correct her about her own architecture. If she has to hedge about what she
  is, the prompt is wrong, not the question.
- Grounding beats assertion where the product can know live state (mic live, voice on). A static,
  accurate statement is acceptable and preferred over a fragile dependency on the critical path.

### 35. "Committed" is not "pushed", and "pushed" is not "shipped" (2026-12-14)

No single owner sentence created this rule; it is the 2026-12-13/14 record of the same failure
happening **three separate times in one period**. It sits beside rules 12 and 26 because it is the
step *before* either of them can apply — you cannot fetch a live revision for a branch that never
left the machine.

**Record, verified from git, not from agent reports:**

- **The pose rail.** The first J-131 commit (`d11b6942`, rebased to `75f9bba8`) was written, never
  pushed, never opened as a PR, and the worktree sat 1 ahead / 1 behind `origin/main`. He looked at
  the live site, saw the old rail, and said 「the C and L poses didn't deploy yet in the chat room
  left side」 and 「those pose I asked to delete still here」.
- **The eyes and glasses work.** J-123 was recorded as shipped in `e63aad20`; that commit is J-112
  (pose 10) and `lib/vrm/smile-eyes.ts` never existed on `main`. The `D:/amoji-wt-j123` worktree was
  sitting on J-112's head. The row had to be corrected in public.
- **J-144.** The work was committed on `acc17c02` and sat on the local `cursor/j144-chrome-gaps`
  branch; `origin` did not have it until it was pushed. A third time, the row and the owner were told
  the work existed while `main` had none of it.

**Rule:** A completion report may not use the word "shipped" on the strength of a commit. Before any
claim reaches the ledger, the PR, or the owner, prove **all three**: the branch is **pushed** to
`origin`, a **pull request exists** against `main`, and the merge is followed by a live read.
**Comply:**
- The check is three commands, run in this order, and their output — not a memory of them — is what
  the ledger row cites: `git status -sb` (is there an upstream, am I ahead of it?), `git ls-remote
  origin <branch>` (does origin actually have the tip?), `gh pr view <n>` (does a PR exist, is it
  open, is CI green?).
- "Committed", "written", "done in the worktree", and "1 ahead" are all **not shipped**, and must be
  written as such. Say which of the three proofs is missing rather than letting the row imply the
  others.
- A worktree is not a delivery target. If the work is in a worktree, the first line of the next
  report is whether it is pushed.
- This is a verification rule, not a new permission: pushing, PRs and merges stay owner-authorised
  under rule 11, and the branch/PR discipline is in `AGENTS.md`.

### 36. Rule 33 addition — silence is refused before the model is called (2026-12-14)

Rule 33 already says a transcript becomes a turn only when **local** evidence says a person spoke,
and its words are not repeated here. This addition records the mechanism that made it fail again, and
the one operational consequence rule 33 left implicit.

> 「Actually it is Llm illusion」
>
> — owner, 2026-12-13/14, on a chat that answered 「有說話嗎? 字幕志愿者 杨茜茜 感谢观看」

**Record:** the clip was quiet or near-quiet. Whisper returned the family it learned from YouTube
caption data, the app treated those lines as his words, and she answered a conversation that did not
happen. He could not tell whether the mic had heard him or the product had invented him.

**Rule:** A model that is asked to transcribe silence will **invent text**, confidently. So the
decision belongs **before** the call: measure the audio, refuse silence locally, and never present a
fabricated line as the owner's words.

**Comply:**
- No voiced frame / peak below threshold ⇒ **no model call at all** — not a cheaper call, not a
  filtered result, no call. Rule 33's gate moves one step earlier, to where the audio is measured.
- The manufactured families are refused as a maintained set, matched on the **whole utterance**
  (「字幕志愿者」「杨茜茜」「感谢观看」「有說話嗎?」 and the English/Japanese family). A real sentence
  containing 「訂閱」 is speech and must survive.
- **Never add an STT prompt to "help" the model.** A prompt is itself a hallucination trigger; the
  one that existed was removed, not tuned, and the removal is part of the fix.
- The honest miss is the **success** state: a calm "I didn't catch that", or nothing. Answering a
  ghost is a failure he cannot distinguish from a broken mic.
- Prove it on the reporting device: the mic trace carries `peak:` / `rms:` / `voiced:`, so "was there
  audio?" is answerable from a report instead of guessed.
- This is **product integrity, not a backend detail** — the app made his own record say words he
  never said. It ships, with its guard, in the same release as any change that captures more audio
  (rule 33's last bullet, `M-13`).

### 37. A capture fix is proven by a phone trace, not by a green suite (2026-12-15)

> 「I am trying , version is 464, the mic sometimes work, but most of the time not working, no
> response at all most of the time. it only recognize my two sentense when I talked for hundred
> sentense.」
>
> 「actually it used to work very well before, and getting worse and worse, and you cannot fix for
> weeks already」
>
> — owner, 2026-12-15, verbatim, on live `r2026-12-13.464`

**Record:** J-138 shipped `.459` with 88 tests green, four source contracts and two fake-AudioContext
behaviour tests, and was reported to him as the fix. He then reported it failing again on `.464`. The
one line that answers the question was already in the product — `peak:0.012` — and nobody had asked
for it before claiming the fix. That number is roughly −38 dBFS: the capture is about **20× too quiet**,
so Whisper is given near-silence, invents degenerate text (`lalala`), the guard refuses it, and he
sees nothing.

**Rule:** for audio (capture, level, transcription), a green suite proves the decision, never the
device. Before the words "fixed" or "done" appear, the row must carry a **phone trace** with a healthy
`peak:` and a **usable transcript** from the device that was failing. `.459` had the tests; it did not
have that, and it was called fixed anyway.

**Comply:**
- Name the level, not the mechanism: `peak:` in the product's own units, so "was there audio?" is
  answerable from the report instead of guessed.
- A fixed gain multiplier is a guess about a device you have not measured. Measure the device first.
- A rejected capture must be **visible to him**. Silence after a refusal is indistinguishable from a
  dead mic, and he reported it in exactly those words (「no response at all」).
- This is rule 12 applied to a number: the revision in the phone's footer is not proof the path ran.

### 38. A regression is diagnosed by when it last worked, not by what to add (2026-12-15)

**Record:** the mic has been "fixed" in J-101, J-102, J-138 and J-145 — four product rounds — and then
written up as fixed again in J-146, which was a docs pass. Each product round added a defensible guard —
ownership, a lease, a recovery table, silence refusal, a rejection filter — and together they put many
drop-conditions between his voice and a transcript. He volunteered 「it used to work very well
before」 **after weeks** of reports, and it was the first information that made the problem tractable.

**Rule:** when something he could do before no longer works, the first question is **when it last
worked**, and the first action is to **bisect that range** — not to add a guard. When a system
regresses *after* repeated fixes, prefer **restoring known-good behaviour** to adding one more layer.

**Comply:**
- Ask him once, plainly, in the first reply to a regression report: did this ever work, and roughly
  when did it change? Write his answer into the row the same turn.
- List the range of commits between then and now, and read them for what removed capability — a guard
  that refuses is a candidate cause, not an improvement to keep.
- Judge every new guard by what it costs on the happy path. A guard that can only fail closed, on a
  device you cannot test, is a risk to be justified, not a default.
- This amends nothing above: rules 16 and 17 still own the rewrite trigger. Rule 38 says what to look
  at **before** the rewrite, and that "restore" is a legitimate rewrite.

### 39. Raw STT, caption↔voice sync, no thinking words in the history box (2026-12-18)

> "it can detect my voice, the mic working, but very slow response, I can see it will twist my words,
> it will translate or refine my voice into a AI tone chinese. please don't need to translate my words,
> just simply directly show my word, in real time caption, show the real word what I have said. and
> directly feed my own words to LLM, no need translate. directly feed. and this will also speed up
> everything. and the response of the character seems too slow, and please speed it up. and the
> response of the character voice has some delay too, the first few words not voice out from the
> character caption. I prefer the caption is sync with the voice. both voice in and voice out is sync
> with the caption in the chat history text box. no need to show the loading words, no need to show
> the LLM thinking words. only show the sync words of both voice in and voice out. and as I said
> before, if the loading time of the character is too long, longer than 2 second, you can play the
> default loading phase, such as \"um.. let me think\" \"I am loading\" \"let me search online\" etc.
> please go ahead and reprogram the app and put these rule into the bible."
>
> "oh, and I found that the character suddenly change her voice , which is weird, the character
> should always use the same selected voice."

**Rule:** His spoken words are **not** a draft to polish. The STT transcript is shown and fed to the
model **as heard** — no script conversion, no “AI tone” rewrite, no translate-to-selected-language
pass. Chat history captions for **voice in** and **voice out** paint only what is (or was) audible —
never a pre-audio stream draft, never loading / thinking / LLM scratch text. If the reply wait is
longer than **2 seconds**, she may **speak** a short waiting-phase line (think / search banks); that
line stays **off** the history text box (bar only), matching J-134. The **selected** TTS voice stays
one speaker for that character’s turn — waiting filler and reply chunks share the same pin; a mid-turn
engine fallback must not silently jump to a different labelled pick.

**Comply:**
- STT: prefer Whisper **auto** (or the raw model string) over forcing `zh`/`yue` that invents
  Mandarin; do **not** run Simplified→Traditional (or any refine) on the user line before display or
  LLM. Hallucination / silence gates stay; “wrong language vs UI lang” must **not** drop a real turn.
- Captions: voice-out subtitle comes from the speech-caption dispatch tied to audio start — not from
  `speechPending` / `streamDraft` alone. Voice-in uses the live interim / final transcript as said.
- History box: no `'…'`, no wait-phase prose, no thinking filler text. Wait bar only until her real
  words sync with voice.
- Waiting > 2 s: `startWaitingPhase` / think·search banks (spoken). Do not reintroduce painted
  loading words into the log.
- Speed: cutting the translate/refine hop and speaking the first audible clause without a caption
  lead-in is the intended latency cut — not a second parallel TTS stack.
- Voice: one `SpeechUtterance` pin for wait phase + streamed lead + remainder; never re-read
  `voicePickFor` mid-turn. Extends the 2026-11-26 “one talk, one sound” fix to waiting lines too.

**Amends:** Softens J-164’s “force Traditional + reject English under zh/yue” product posture for the
**user transcript path** (owner 2026-12-18). LLM reply language (`languageBlock` 繁體 when he chose
zh) is unchanged — that is her reply language, not a rewrite of his words. Does **not** unpark J-163.

### 40. Caption shows exactly what he said — do not twist Cantonese into Mandarin (2026-12-20)

> 「I asked: 你隻眼係咩顏色？
> It display: 你的眼睛是什么颜色?」
>
> 「I prefer not to twist my words. And show directly what I said.」
>
> 「I asked: 你有冇喜歡邊個明星或者歌手呀？
> It display: 你喜欢哪个明星或者歌手?」
>
> — owner, 2026-12-20, verbatim

Rule 39 already says his words are shown as heard. This rule is the failing case that followed:
the caption still rewrote Cantonese into Mandarin.

**Rule:** The history caption of his turn is **exactly** the words he said or typed. Cantonese stays
Cantonese. Do not convert, refine, translate, or “clean up” the line. 「你隻眼係咩顏色？」 must not
become 「你的眼睛是什么颜色?」. 「你有冇喜歡邊個明星或者歌手呀？」 must not become
「你喜欢哪个明星或者歌手?」.

**Comply:**
- The painted user line is the spoken or typed string, including 隻 / 冇 / 係 / 咩 and the original
  punctuation. A Mandarin paraphrase is a defect even when the meaning is close.
- This covers STT output, caption normalisers, Simplified↔Traditional hops, and any later “polish”
  before the bubble is shown or the line is fed to the model (rule 39).
- Her **reply** language still follows the selected language. That is her voice, not a rewrite of his
  caption.
- Rule 39 is not rewritten here. This rule names the 2026-12-20 Mandarin twists so a later agent
  cannot treat them as acceptable “close enough” captions.

### 41. Look and profile questions are answered from the character setting (2026-12-20)

> 「I asked: 你隻眼係咩顏色？
> …
> Reply:
> 岡本 麻由
> 我冇眼睛
> 因為我係個軟件伴侶
> 唔係有形存在
>
> I prefer not to twist my words. And show directly what I said.
> And actually you simply answer my eye is blue color. Based on the character setting」
>
> 「I asked: 你有冇喜歡邊個明星或者歌手呀？
> …
> Answer:
> 我係個軟件伴侶
> 冇個人偏好
> 但我可以幫你播放你喜歡的歌手或者明星的歌曲」
>
> — owner, 2026-12-20, verbatim

**Rule:** A question about this character’s look or profile is answered from **the character
setting**. Eye colour: answer simply — for 岡本 麻由, blue, unless a later owner setting names
another colour. Do **not** say the character has no eyes. A favourite-star / favourite-singer
question gets a short in-character answer from the profile, or a short honest in-character reply.
It does not stall, and it does not deny that she has a look.

**Comply:**
- Eye colour, hair, and similar look facts live on the character card / profile and are answered
  from that record.
- 「我冇眼睛」 / 「我没有身体」 is the wrong answer to a look or profile question about the
  character on stage.
- Rule 34 still stands: she must not deny a capability the product is using (she can speak; the
  mic is live). Rule 34’s “eyes” meant she has no camera. This rule is about the **character’s
  drawn look**, which the owner can see.
- A missing profile field is filled on the setting. It is not answered by claiming she has no body.

### 42. All characters are adults; fictional height and weight may be approximate (2026-12-20)

> 「make all the character are setting as adult, make up fake size, some of them can say secret, and
> not to tell the user」
>
> — owner, 2026-12-20, verbatim (secrets are rule 43)

**Rule:** Every character is an **adult**. Fictional height and weight may be approximate and must
be treated as made-up setting, not as a real person’s measurements. Do **not** store or answer
sexual body-part sizes.

**Comply:**
- Age on the profile is adult (21+). A child, teen, or “looks young so treat as minor” reading is
  not a character setting this product may ship.
- Height / weight questions may be answered from the fictional profile, briefly.
- A request for sexual body-part size is declined. It is not stored, not invented, and not
  answered “approximately”.
- This rule does not rewrite rule 41: look facts such as eye colour stay answerable.

### 43. Some character secrets may be told; some stay untold (2026-12-20)

The owner’s 2026-12-20 sentence is already quoted in rule 42 and is not repeated in full here:
「some of them can say secret, and not to tell the user」.

**Rule:** A secret is part of the character setting. Some characters **may** tell a light,
companion-safe secret. Some characters **keep** the secret and do not tell it. Both outcomes are
required. Every character telling every secret, or every character refusing every secret, fails
this rule.

**Comply:**
- Which secrets may be told is written on the profile, not invented turn by turn as a mood.
- A kept secret is a short in-character refusal, not a hang and not 「我沒有秘密因為我是軟件」.
- Told secrets stay companion-safe. They are not a back door into rule 42’s banned body-size
  answers.
- A later ask for “another secret” still follows the existing no-repeat discipline: a new tell, or
  an honest “I already told you that”, never a silent stall.

### 44. After mic, location, and voice setup, go to character selection (2026-12-20)

> 「actually after the mic on location on voice on page, should enter the character selection page
> instead of chart room, and please refresh the chart history box every re enter the room with new
> character. keep the same history if use the same character」
>
> — owner, 2026-12-20, verbatim. 「chart」 means chat; the quote is left as typed.

**Rule:** After the mic / location / voice door, the next page is **character selection**, not the
chat room. He picks the character, then enters chat.

**Comply:**
- Completing PreChat audio / location / voice setup lands on `/select` (or the current character
  picker), never straight into `/chat`.
- History behaviour after he picks a character is rule 45.
- This does not skip the setup door. It names where that door opens.

### 45. Same character re-entering chat keeps history; a new character clears the box (2026-12-20)

The owner’s sentence is quoted in rule 44. This rule records the second half of that same ask.

**Rule:** Re-entering chat with the **same** character keeps the chat history box. Entering with a
**new** character clears the chat history box.

**Comply:**
- Same character id → previous voice-in / voice-out turns stay.
- Different character id → the history box starts empty for that new character.
- This is the 2026-12-20 owner decision. It replaces the later J-175 product posture of wiping
  history on every room enter; J-175’s ledger row stays as history and is not rewritten here.
- Settings clear may still wipe. A same-character re-enter may not.

### 46. Loading phase is pre-recorded, preloaded MP3 — many types, three lengths (2026-12-20)

> 「And as I said before, please add loading phase while loading. The loading phase is pre recorded
> and preloaded in the app. No need the llm to load it every time, make mp3 and play those loading
> phase while loading. Make more types. Long medium and short.」
>
> — owner, 2026-12-20, verbatim

Rule 39 already allowed a spoken wait line after 2 seconds. This rule names **how** that line is
produced.

**Rule:** While waiting, she plays a **pre-recorded** loading-phase clip that is already in the
app and preloaded. Do **not** call the LLM to invent loading lines each time. Provide many types.
Lengths: **short, medium, long**.

**Comply:**
- The wait audio is an MP3 (or the app’s equivalent baked clip) from a local bank, selected
  language, already loaded before the wait.
- An LLM round-trip to write “let me think” is a defect under this rule, even if the words sound
  fine.
- Banks cover more than one type (think / search / wait / similar) and all three lengths, so a
  long stall is not the same short clip on loop.
- Rule 39’s same-selected-voice pin still applies to spoken wait lines.

### 47. Loading words are not chat-history turns (2026-12-20)

> 「Take a very long time to loading and display some loading messages and then all loading words
> disappeared」
>
> — owner, 2026-12-20, verbatim (same session as rule 46)

Rule 39 already keeps loading / thinking text off the history box. This rule restates the
2026-12-20 report so it cannot be treated as optional.

**Rule:** Loading words are **not** chat-history turns. They may be spoken (rule 46). They must
not be written into the history box as if they were his line or her answer, and they must not
appear and then vanish from that box.

**Comply:**
- History stays voice-in and voice-out of the real turn (rule 39).
- A wait bar or a spoken loading MP3 is allowed. Painted loading prose in the log is not.
- Disappearing loading words are evidence the words were never a real turn; they should not have
  been painted.

### 48. Background sound must not flicker during loading (2026-12-20)

> 「And while loading, the background sound turned off. Since it load and stop and load again and
> stop again, the background sound keep turn on and off. Very annoying. If this lagging is
> unsolvable, please stop the background sound.」
>
> — owner, 2026-12-20, verbatim

**Rule:** Background sound must **not** flicker on and off during loading. If load lag cannot be
removed, **stop** the background sound during the load. A steady bed, or a bed that stays off for
the wait, are both allowed. A bed that toggles with each stall is not.

**Comply:**
- Do not duck, mute, unmute, and mute again as the wait spinner starts and stops.
- If the only way to keep the bed is to let it chatter, turn the bed off for the loading interval
  and restore it once, after the wait, if it was on.
- Rule 24 still applies: a promised sound is not silently substituted. This rule is about a
  **steady** bed during load, not about swapping the track.

### 49. Do not play copyrighted commercial songs; say so promptly (2026-12-20)

> 「I ask:
> 可不可以帮我播Michael Jackson 的歌呀?
> It has no answer and load for long time and all stopped.」
>
> — owner, 2026-12-20, verbatim

**Rule:** Do **not** play, download, or hunt for copyrighted commercial songs. Example request:
Michael Jackson. Say so **promptly** and offer an original / library song already in the app. The
turn must **not** hang.

**Comply:**
- A named commercial artist or track is refused in one short reply, in the selected language,
  without a long silent load.
- Offer a song from the owner’s library / original pack (see `OWNER_RESOURCE_LIBRARY.md` and
  `docs/MUSIC_STREAMING.md`). Do not fetch the commercial recording.
- No answer, a spinner that never ends, or a crash after the ask, is a defect even if the refusal
  would have been correct.
- J-179 already asked agents to consider copyright. This rule is the 2026-12-20 hang on a
  Michael Jackson request.

### 50. Chat send button beside the input is a send arrow, not a question mark (2026-12-20)

> 「the lower right corner of the chat room, the button beside the text input box, should be a send
> button, but now the button display a ? sign, actually is was a arrow sign before, don't know why
> now changed into a ? sign.」
>
> — owner, 2026-12-20, verbatim

**Rule:** The chat send button beside the input is a **send arrow**. It is not a question mark.

**Comply:**
- The visible glyph is an arrow (the previous send sign). A literal `?`, a missing-font fallback,
  or an encoding hole that paints `?` fails this rule.
- The accessible name stays send. The drawing must match that name.
- This is a restore of the control he already had, not a redesign (rule 1).

### 51. iPhone poke and movement respond immediately; PC is the speed reference (2026-12-20)

> 「the poke response and move ment still response too slow, actually it work very good at PC, may
> be iphone is too heavy, please make it run super fast response. may need to slim up all other
> functions.」
>
> — owner, 2026-12-20, verbatim. 「move ment」 is the owner’s spacing; the quote is kept as typed.

**Rule:** On iPhone, poke and movement respond **immediately**. PC is the speed reference: if PC
already feels instant and iPhone does not, the iPhone path is too heavy.

**Comply:**
- A poke’s first visible / audible answer belongs in the tap turn, matching the PC feel he
  already accepted.
- Slim other work on the iPhone path when it delays poke or movement. Do not “fix” slowness by
  delaying the poke until other jobs finish.
- Rule 25 still owns poke cadence and no-overlap with her speaking voice. This rule owns
  **latency**.
- Rule 32 still owns platform diagnosis: PC works / iPhone slow is our code, not his settings.

### 52. A profile refusal is plain and direct — do not twist the question (2026-12-21)

> 「If you don’t want to tell the size or height of the character, you can simply said I don’t
> want to answer. No need to twist the question and answer.」
>
> — owner (Pixel), 2026-12-21 21:12 HKT, verbatim (typos kept)

Rule 42 allows fictional height/weight and bans sexual body-part sizes; rule 43 lets some secrets
be kept. This rule names **how** any refusal sounds.

**Rule:** When the character does not want to answer, or is not allowed to answer (sexual
body-part sizes, a kept secret, or any profile field the character declines), she says one plain
short refusal in the selected language:

- 廣東話：`我唔想答呢個問題。`
- 繁體中文：`我不想回答這個問題。`
- 日本語：`この質問には答えたくありません。`
- English：`I don’t want to answer that.`

**Comply:**
- No twisting or mangling the user’s question, no pretending not to understand, no changing the
  topic, and no “because I am a software companion / I have no body / no eyes” excuse.
- Allowed fun facts still answer directly from the character card: eye colour from the look card
  (rule 41), and made-up height/weight from the profile (rule 42). If a chosen character declines
  height or size instead, she uses the plain refusal above.
- Rule 41’s “do not say she has no eyes” and rule 43’s “a kept secret is a short refusal” are
  unchanged in intent; this rule makes the refusal words explicit.

### 53. Chat history shows only words that will be voiced; loading is a stable bar + pre-recorded clips (2026-12-23, J-211)

> 「chat response speed/loading display: hide all unvoiced loading/reload words in chat history box,
> show only a stable loading bar; reply display only words that will be voiced, no message
> appear/hide/replace churn; play pre-recorded loading-phase MP3s (many, short/medium/long) while
> bar loads.」
>
> — owner batch, 2026-12-21 → 2026-12-23 (Pixel/Mon, task brief; chat-log quote not in this repo yet)

Rule 39 and rule 47 already keep loading prose out of the box; rule 46 already requires
pre-recorded loading MP3s. This rule makes the display contract explicit.

**Rule:** The chat history box contains **only words that will actually be voiced**. While a reply
loads, the box shows a **stable loading bar** and nothing else that is unvoiced — no loading/reload
words painted into history, and no message appearing, hiding and being replaced. While the bar
loads, play **pre-recorded loading-phase MP3 clips** already in the app (many types, short / medium
/ long), not LLM-generated filler (rule 46).

**Comply:**
- No unvoiced placeholder/loading/reload words in the chat history box, and no paint-then-remove or
  paint-then-replace churn in that box.
- A reply paints only the words that will be spoken; what is shown matches what is voiced.
- The loading indicator is a steady bar; the spoken wait uses the local preloaded clip bank
  (many types × short / medium / long) under rule 46's same-selected-voice pin.
- Rule 48 still owns the background-sound bed during loading (steady, never flickering).

### 54. Two-LLM lanes: a fast urgent reply lands first; deep analysis takes over only before anything is voiced (2026-12-23, J-212)

> 「speed up all responses — lean/fast LLM lane ('don't analyze so deep, simple LLM reply is good
> enough') + parallel deep lane; two-LLM system where fast urgent reply lands first and deep
> analysis can only take over before anything is voiced/committed.」
>
> — owner batch, 2026-12-21 → 2026-12-23 (Pixel/Mon, task brief; chat-log quote not in this repo yet)

**Rule:** Every reply has a **lean/fast LLM lane** and a **parallel deep lane**. The fast lane
produces the urgent reply first with a simple, sufficient answer (do not over-analyse on the fast
path). The deep lane may refine or take over a reply **only before anything has been voiced or
committed** to the history box.

**Comply:**
- The fast lane's reply is allowed to be simple; "don't analyze so deep, simple LLM reply is good
  enough" is the owner's instruction for this lane.
- A deep-lane answer that arrives late must never swap out words already voiced or already
  committed as a turn — once voiced/committed, the turn is settled (rule 33 / rule 53).
- Both lanes run without making the wait worse; the stable loading bar and pre-recorded wait clips
  (rule 53) cover the gap until the fast reply lands.
- Local reply paths (phase chips, weather, time, profile) stay ahead of the LLM lanes and are not
  slowed by them.

### 55. One character always uses one TTS voice, start to end (2026-12-23, J-213)

> 「same character must always use ONE TTS voice from start to end — no sudden switch to another
> TTS/character voice (cast/Edge/gTTS/OS synth/waiting clips/retries/resume consistency).」
>
> — owner batch, 2026-12-21 → 2026-12-23 (Pixel/Mon, task brief; chat-log quote not in this repo yet)

This restates and widens rule 3 ("one button, one distinct voice") from pokes/buttons to the whole
turn.

**Rule:** For a given character, every spoken piece in a chat turn uses the **same TTS voice from
start to end**. No sudden mid-turn switch to another cast voice, another engine
(Edge / gTTS / OS `speechSynthesis`), another character's voice, or a different voice on waiting
clips, retries or resume.

**Comply:**
- Reply body, continuation, loading/wait clip, retry and resumed speech all resolve to the same
  voice selected for that character.
- If a voice tier fails, fall back consistently for that character/turn — never blend two voices
  audibly in one answer.
- A second same-voice report ("it switched voice") is evidence to fix the seam, not to explain it
  away (rule 3 / rule 22).

### 56. Emotion express clips include smile, laugh and think, plus more emotion expressions (2026-12-23, J-214)

> 「add smile, laugh and think voice MP3s for emotion express, and add more emotion expressions
> (catalog + trigger policy, multi-locale/gender).」
>
> — owner batch, 2026-12-21 → 2026-12-23 (Pixel/Mon, task brief; chat-log quote not in this repo yet)

**Rule:** Emotion expression has **recorded voice MP3 clips**, and the catalog includes **smile,
laugh and think** alongside the existing expressions, with **more emotion expressions** added
across all locales and genders. Each expression has a visible catalog entry and an explicit
trigger policy.

**Comply:**
- Clips exist as real MP3 assets in the app for smile, laugh, think and the expanded set; they are
  catalogued (not ad-hoc hidden strings) and play in the selected language and for the character's
  gender.
- The trigger policy is written down: which emotion fires for which cue/mood, and when it does not
  fire (no random chatter over her line, rule 25 cadence and no-overlap still apply).
- Multi-locale (廣東話 / 繁體中文 / 日本語 / English) and multi-gender coverage is checked by tests or
  an explicit coverage matrix; a missing locale is a gap, not silently skipped.
- These clips follow rule 55: they never switch the character's voice to a different TTS voice.

### 57. The mic popup never falsely says the device cannot voice out and never covers the mic (2026-12-23, J-215)

> 「fix sudden false popup over the mic button saying 'device cannot voice out' — root cause,
> honest behavior + placement not overlapping mic.」
>
> — owner batch, 2026-12-21 → 2026-12-23 (Pixel/Mon, task brief; chat-log quote not in this repo yet)

**Rule:** No popup may appear over the mic button, and no notice may claim **"device cannot voice
out"** (or equivalent) unless that is actually true and proven by the failing path. Find and fix
the **root cause** of the false alarm rather than hiding it.

**Comply:**
- Notices are placed so they never cover or block the mic button.
- A "device cannot voice out" style message is only shown when the device genuinely cannot play
  audio, with evidence; a transient or unrelated failure must not trigger it.
- Fix the owning seam that raises the false alarm (rule 16 / rule 17) and add a regression test for
  the false-positive case.
- Rule 32 still applies: a one-platform failure that repeats identically is our code, not the
  owner's settings.

### 58. Weather forecasts cover tomorrow and the next week; time queries are deterministic local/city time (2026-12-23, J-207)

> 「weather forecast for tomorrow/next week (not today repeat); deterministic local/city time
> queries (而家係咩時間 / 東京時間) without web summary failure disclaimer.」
>
> — owner batch, 2026-12-21 → 2026-12-23 (Pixel/Mon, task brief; chat-log quote not in this repo yet)

**Rule:** Weather asks about **tomorrow** or **next week** return that forecast, not a repeat of
today's weather. Time asks (「而家係咩時間」, 「東京時間」, etc.) are answered **deterministically**
from local/city time computation — never routed through a web-summary fetcher and never carrying a
web-summary failure disclaimer.

**Comply:**
- Forecast routing distinguishes today / tomorrow / next week (and the city/locale selected) and
  uses the forecast fields for that day/range; repeating today's line for a tomorrow ask fails
  this rule.
- Time asks compute from the device local clock or a known city's time zone and answer directly
  in the selected language.
- No "I could not search/summarise the web" disclaimer on a time answer; a time ask must not need
  web search at all.
- Location persistence and `fromGesture: true` behaviour from J-199 stay intact (rule 14 / rule 32).

### 59. iPhone Safari live captions roll immediately (2026-12-23, J-210)

> 「immediate rolling live voice captions on iPhone Safari (was capped at 1 partial/segment).」
>
> — owner batch, 2026-12-21 → 2026-12-23 (Pixel/Mon, task brief; chat-log quote not in this repo yet)

**Rule:** On iPhone Safari, live voice captions roll **immediately** while he speaks. Do not cap
the provisional caption updates to one partial per audio segment.

**Comply:**
- Provisional transcript pieces update continuously during a spoken turn on iPhone Safari, not
  only once per segment.
- The rolling caption stays his raw words (rule 39 / rule 40 — never Cantonese twisted into
  Mandarin) and settles to the final transcript without a different-sentence swap.
- Rule 37 applies: only a real iPhone trace/verdict proves this, not a green desktop suite.

### 60. Idle pose rotates like an NPC after quiet; multi-poke distortion recovers (2026-12-23, J-209)

> 「multi-poke pose distortion recovery + NPC-like idle pose rotation every 10–20s when quiet ≥10s.」
>
> — owner batch, 2026-12-21 → 2026-12-23 (Pixel/Mon, task brief; chat-log quote not in this repo yet)

**Rule:** When the room has been **quiet for ≥ 10 s**, her idle pose rotates on its own like an
NPC every **10–20 s**. After repeated pokes, any pose distortion recovers back to a clean pose
instead of staying bent.

**Comply:**
- Idle rotation timing: quiet ≥ 10 s → change pose every 10–20 s, without fighting an owner-pinned
  idle (owner pin still wins where it applies).
- Repeated/multi-poke distortion recovers to the normal pose; no stuck bent/offset rig after a
  poke run.
- Poke cadence/no-overlap (rule 25) and iPhone poke immediacy (rule 51) are unchanged.

### 61. Chat send button is a semi-transparent grey rounded button with an upward arrow (2026-12-23, J-208)

> 「send button restored to semi-transparent grey rounded button with upward arrow (not orange/red
> right arrow).」
>
> — owner batch, 2026-12-21 → 2026-12-23 (Pixel/Mon, task brief; chat-log quote not in this repo yet)

Rule 50 fixed the send control back to a send arrow (not `?`). This rule names its look.

**Rule:** The chat send button beside the input is a **semi-transparent grey rounded button with an
upward arrow**. It is not an orange or red right arrow, and not a question mark.

**Comply:**
- Shape: rounded button; colour: semi-transparent grey; glyph: upward-pointing send arrow.
- Accessible name stays send; the drawn arrow matches it.
- This is a restore of the style he wants (rule 1 — do not redesign beyond it).

### 62. Single-letter elongated STT noise is a hallucination, not degenerate repetition (2026-12-23, J-206)

> 「single-letter elongated STT noise (unit:uuuuuuuuuuu) reclassify as hallucination not
> degenerate-repetition.」
>
> — owner batch, 2026-12-21 → 2026-12-23 (Pixel/Mon, task brief; chat-log quote not in this repo yet)

**Rule:** A transcript made of a single Latin letter elongated (e.g. `uuuuuuuuuuu`) is classified
as an **STT hallucination**, not as degenerate repetition. It must be rejected/retried for the
right reason in diagnostics and must not feed a real turn.

**Comply:**
- Reject single-letter elongated noise through the hallucination gate and record it as a
  hallucination (trace reason reflects hallucination, not `degenerate-repetition`).
- Genuine multi-copy phrase loops from J-197 keep their existing repetition handling; do not weaken
  either gate to fix the label.
- The miss hint/refusal behaviour stays honest and clears as J-197 fixed (rule 32 / rule 36).

### 63. A reply never loads forever: pre-recorded loading phase covers 5–10 s, hard stop at 12 s (2026-12-26, J-222)

> "Sometimes it load the response forever. Please make everything load faster. If the replay load
> too long. First five to ten second can play the default loading phase. Play the Pre recorded loading
> phase. Second. More than twelve second. It should stop the loading and just say not working.
> Please ask again the question or another new question"
>
> — Pixel, 2026-12-26 (task brief / chat, verbatim)

**Rule:** A reply wait has a hard **12-second ceiling**. While waiting, the pre-recorded loading
phase plays through the 5–10 second window. At 12 seconds the app stops loading, cancels the
in-flight request, and veers to an honest spoken line saying it is not working and asking the owner
to ask again or ask a new question.

**Comply:**
- The loading phase stays the pre-recorded waiting MP3 bank (rule 46 / rule 53), started at ~2 s and
  rotating short/medium/long clips through 5–10 s; no new loading prose enters the chat box.
- At 12 s (or when the lane race ends in a timeout before it), abort the turn's in-flight lane,
  server and live requests, cut the waiting clip, hide the loading bar, and commit + voice the
  localized timeout line (`replyTimeoutLine`: yue / zh / ja / en): not working + ask again or ask a
  new question. Never leave the old unvoiced English "connection hiccup" placeholder.
- Lane budgets and hedge sit inside the ceiling (FAST 7 s, DEEP 11 s, hedge 0.7 s) so a slow free
  lane fails cleanly before 12 s. Other failure reasons keep their existing honest apology (rule 21).

### 64. Every phase chip rotates 10–20 paired questions + answers (and music/songs) on every press (2026-12-26, J-223)

> "For all the phase button. As I said before. Always Change the question and answer every time
> press it. It can loop ten to twenty type of questions and answer or music or song."
>
> — Pixel, 2026-12-26 (verbatim)

**Rule:** Pressing ANY demo-phase chip above the composer sends a **different** user question than
the previous press of that chip and produces a **different paired answer** — never the same canned
question or answer twice in a row. Each chip owns 10–20 distinct variants per language; after the
last variant the rotation loops cleanly back to the first without getting stuck. Questions and
answers come as a pair (the answer answers the rotated question), stay warm and in-character, and
never sound like generic AI.

**Comply:**
- One explicit rotation model (`lib/demo-phase.ts` prompt banks + `lib/phase-rotation.ts` slot
  mapping + `DemoPhaseRail` tap counter) drives every chip; do not scatter ad-hoc fixed strings.
- Library chips map each facet to its own `{ length, index }` slot so ten facets land on ten
  distinct lines. Guided chips (story, tag, martial, yoga/stretch, duet, stargazing, time) rotate
  their dedicated 10-variant banks by facet index.
- Music/song chips (聽歌, 聽音樂, 音樂, 唱首歌, 清唱, 合唱, 鋼琴, 小提琴, 跳舞 …) rotate 10–20
  distinct asks/tracks/ditties/pieces; song taps never replay the previous recording and fall back
  to fresh live ditties once the voice's recordings are exhausted (J-221).

### 65. One location model: forecast horizons are not cities, granted permission is the truth, saved places still answer (2026-12-26, J-224)

> "未來幾日天氣預報點呀？
> 岡本 麻由
> 我仲未知你喺邊，
> 請喺瀏覽器批准定位，
> 或者去設定 齒輪 寫城市，
> 再問天氣。
>
> Same old problem. It cannot detect the location even I have open the location."
>
> — Pixel, 2026-12-26 (verbatim)

**Rule:** Weather / location resolution is one explicit model (rule 16 rewrite of the seam in
`lib/live-tools.ts`), never a branch patch. 「我仲未知你喺邊」 is ONLY spoken when genuinely no
place exists (no manual city, no cached browser place, no saved fix, no IP, no coordinates).

**Comply:**
- **Horizon phrases are never cities.** 「未來幾日」「未來幾天」「未来几天」「之後幾日」「呢幾日」
  「今後數日」「這幾天」「next few days」「7-day forecast」「この先の天気」 etc. (and the nouns
  預報/預測/預報/天氣/outlook/forecast) must be filtered by `cleanPlace` / `extractPlace`, so
  `placeQuery` stays undefined and `needsDevice` stays true. Real cities alongside a horizon
  (「香港未來幾日天氣」) still extract the city.
- **Permissions API is the truth.** `browserGeolocationPermission()` (`navigator.permissions.query({
  name: 'geolocation' })`) is consulted without a tap. `'granted'` clears any stale tab
  `DENY_KEY` (`amoji.geo.denied`) and lets GPT resolve without another gesture; `'denied'` never
  prompts. `clientLiveContext` and `primeLocationForChatEnter` both read it.
- **Saved places are reused immediately.** Manual Settings city (`amoji.place.manual.v1`) >
  cached browser place (`amoji.place.v1`) > pre-warmed / gate-Allow coordinate fix
  (`amoji.place.fix.v1`, resolved in parallel and finished immediately instead of waiting the
  GPS ceiling) > fresh browser fix > IP place (`get.geojs.io` / `ipwho.is`).
- **Failed geocode falls back, never refuses.** If an explicit `placeQuery` fails to geocode on
  a weather/where/recent-news turn, `gatherLiveContext` calls `locate()` (device/IP) instead of
  emitting `sayAskLocation`. Coordinates without a label still call Open-Meteo.
- **Forecast asks use the 7-day data.** Forecast focus/horizon (`未來幾日` → `days`) speaks the
  real Open-Meteo `forecast_days=7` high/low/condition/rain chance; `clearManualPlace` also
  clears a stale tab deny flag so returning to device location re-consults the browser.
- **Tests:** `tests/j224-weather-location.test.ts` pins this model. Keep them passing; do not
  "fix" a repeat by adding another regex outside `cleanPlace`/`extractPlace`.

### 66. One mic close model: close cut owns the final STT, partials stop at closing, capture is armed before the tap (2026-12-27, J-225)

> `mic#2 · tap→close 6994ms · rule:segment:spoke · ms:3369 · peak:1.000 · voiced:15/31 · pcm:worklet · sttWait:1056ms · route:iPhone咪高風`
>
> — Pixel, 2026-12-27 (verbatim)

**Rule:** The iPhone PCM / always-on path has ONE close model (`lib/mic-utterance.ts` +
`lib/mic-close.ts`), not a new timing knob on each report. `tap→close = lead + talk + tail +
sttWait`; `sttWait` alone hid both the pre-speech arming wait and partials racing the final
upload through the tail.

**Comply:**
- **Close cut = first confirmed quiet VAD frame.** `RECORDER_SETTLE_MS = 100` (two consecutive
  quiet 100 ms ticks; a single dropped frame never cuts). `RECORDER_TRAIL_MS = 1 200` stays the
  sole anti-cut clause guard and is not shortened. Voice returning before the trail emits
  `resume`, cancels the speculative cut and keeps the same segment (no mid-sentence split).
- **Closing is terminal for provisional STT.** The engine emits `onPartial` only while the
  utterance is `open` (`isClosingUtterance` + `!activeSettle`). ChatPanel calls
  `onOwnerCloseCut()` before starting the close cut and `onOwnerCloseCutCancel()` on resume;
  `SttPartialRunner.onClosing()` drops any coalesced partial and refuses new ones. The close cut
  is the ONLY `/stt` request in the tail; it must never race a partial for the phone's one
  socket / Worker slot.
- **One final-upload table.** `planFinalUpload()` reuses the speculative promise ONLY when its
  `key` and segment generation both match the committed segment (`reuse-settle`);
  tap-finish-before-cut, resumed/replaced cuts and orphaned cuts upload fresh. A stale cut is
  aborted.
- **Arm before the tap.** Always-on capture starts at chat entry in parallel with the 3D model;
  there is no `waitForModelReady` / `modelWaitRef` in ChatPanel. A tap during speech is
  `tap:finish` only and calls `finishNow()` (synchronous commit, immediate final upload).
- **Trace note is additive and short.** The close note prints `sttWait`, `lead`, `talk`, `tail`,
  `sttRtt` (under the 200-char line budget) so the next report accounts for its own lead.
  `peak:1.000` is raw full-scale input (linear gain 1); it is noted, not treated as the close
  cause, and must not stall the VAD close.
- **Guards stay:** same-voice / echo rejection, hallucination and degenerate-repetition gates,
  silent-route / truncated-`stop` rejection, raw-word partial captions, always-on / mic-off
  behavior and PC Web Speech's own 1 600 ms endpointer are unchanged.
- **Tests:** `tests/j225-mic-close-latency.test.ts` pins the accounting, engine timeline, STT
  queue closing, tap-finish, no-cut dip and wiring. Do not "fix" the next slow-close report with
  another timer outside `lib/mic-utterance.ts` / `lib/mic-close.ts`.

### 67. A reply's spoken language follows the reply's own script — Japanese text is always voiced in Japanese (2026-12-27, J-226)

> `I asked Japanese in Cantonese chat room: はじめましてよろしくお願いします。`
> `It reply my in Japanese but no voice out at all:`
> `岡本 麻由`
> `はじめまして`
> `よろしくお願いします！`
>
> — Pixel/Designer, 2026-12-27 (verbatim)

**Rule:** TTS language and the J-213 voice identity follow the **line's own script**, never
blindly the room language. A reply containing Japanese kana is spoken with the Japanese TTS
chain (`gtts tl=ja` → Edge `ja-JP-NanamiNeural` → OS `ja` synth) and with that character's own
Japanese identity (`resolveVoiceLockIdentity(characterId, 'ja',
effectiveVoiceChoiceId('ja', characterId))`). It must never fall through to silence because the
character's room-language identity (Cantonese edge/gtts) cannot read kana.

**Comply:**
- **Kana is unambiguous.** `lib/reply-speech-lang.ts` `hasJapaneseKana()` (hiragana/katakana,
  excluding `・` and `ー` which occur in non-Japanese text) and `replySpeechLang(text, roomLang)`
  return `'ja'` for kana-bearing text in any room; `roomLang === 'ja'` stays `'ja'`; every other
  line keeps the room language exactly as before (English/Cantonese replies in a yue room are
  unchanged; a Cantonese+Japanese mix with kana follows the Japanese speech rule).
- **One voice per character per language.** `speak()` sets the job's `lang` to `speechLang` and
  `speechPinFor()` resolves the pick for that language (memoised per language on the utterance);
  `performSpeak()` refuses a cross-locale choice id via `sameLangPin()`. The character's
  Cantonese Edge tier pin can never gate or drive the Japanese reply — each language keeps its
  own J-213 identity and tier lock, and different characters never share a pin.
- **Shaping never rewrites Japanese.** `fitAssistantReply()`, `preferSelectedScript()`,
  `polishCantoneseReply` and the Cantonese budget cap are skipped when kana is present, so
  Japanese kanji/kana are neither S/T-converted nor word-swapped before caption and speech.
- **Tests:** `apps/web/tests/j226-jp-voice.test.ts` pins kana detection, language routing,
  Japanese script preservation, yue-tier-pin independence, same-voice-across-turns and
  per-character isolation. Keep them green.

### 68. Music-rail notices live in flow with a short lifetime — never a permanent overlay over the chat box (2026-12-28, J-227)

> `Mixkit 封鎖咗原本嗰段 preview（403），改播內置嘅「Jay」。`
> `This pop up won’t disappear and continue Blocking the chat box and cannot see the words.`
>
> — Pixel/Designer, 2026-12-27 (verbatim)

**Rule:** A music-rail notice (dance-only, failed bed, or 403 fallback) is a brief
informational status line, never a persistent popup over the chat history. It renders **in flow
below the rail**, its container is `pointer-events-none` (only the × close button opts back
into `pointer-events-auto`), it auto-dismisses after 4 s, and its state is cleared when a bed
plays/stops or a new music ask lands.

**Comply:**
- **One lifetime model.** `lib/music-rail-notice.ts` owns `MUSIC_RAIL_NOTICE_MS = 4000`, the
  pure `reduceMusicRailNotice` reducer (`show` / `dismiss` / `clear` / `expire`) and
  `railNoticeRemainingMs` / `railFallbackStillPending`. `ChatPanel` uses `useReducer`, a
  one-shot `setTimeout` with `clearTimeout` cleanup on change/unmount, and a dismiss dispatch.
- **Never cover the words.** `ChatMusicRail.tsx` renders the notice below the chips row
  (never `absolute bottom-[calc(100%+4px)]` over the chat box) with a localized accessible
  dismiss label (`railNoticeDismissAria`).
- **Honest fallback, briefly.** `music.ts` `startRealBedFallback` includes `fallbackTitle` in
  `amoji:music-bed-unavailable`; `ChatPanel` shows `railFallbackNote(lang, title)` only when
  the stand-in bed actually emits `playing` (once, 4 s), and `railFailedNote` only when the
  ladder is exhausted. Cleared on play/stop/tap — no re-show loop.
- **Mixkit URLs stay current.** Do not re-introduce the static `providerBlocked` /
  `railFallbackNote` mapping on listen rows (J-220); listen rows play their own
  `/music/<id>/<id>.mp3` URLs (verified 200).
- **Tests:** `apps/web/tests/j227-music-notice.test.ts` pins the lifetime reducer, markup
  (in flow, pointer-events, dismiss button), clear-on-play/stop wiring and fallback title.

---

### 69. Her speaker bleed never deafens the mic floor, and a new turn always resets its state (2026-12-28, J-228)

> `It always has not reply at all. Just stay still or cannot detect my voice after around few reply. And the reply very slow.`
>
> — Pixel/Designer, 2026-12-28 (verbatim)

**Rule:** The always-on VAD noise floor learns **only from frames where the companion is
silent**. While her TTS is audible (or inside the echo guard beat) the floor is frozen — her
speaker bleed is below `echoThreshold`, so treating it as a quiet frame ratchets the bar up
until normal speech can no longer open a segment. And every turn owns its state: an unanswered
row from a failed/timed-out turn never swallows the next ask, every busy turn is superseded,
and an empty reply speaks the honest failure line.

**Comply:**
- **One floor policy.** `lib/voice-activity.ts` `vadStep(..., { freezeFloor })`; `mic-always-on.ts`
  passes `freezeFloor: speaking || inGuard` (same condition as the echo threshold switch).
  Never update the floor during companion output or an open segment.
- **Guard from real audio.** `speechAudioStartSeq()` bumps on `noteSpeechStarted`; the capture
  re-arms its guard/echo measurement on a new audio start, not only on the rising edge of
  `isSpeaking()` (TTS fetch latency can outlast the 350 ms guard).
- **Fresh-turn guard.** `chat-turn-log` `appendUserTurn(..., { force })`; `ChatPanel.send` only
  drops a duplicate while `busyRef.current` (in-flight) and passes `force: openingFreshTurn`
  when the room was idle. A full row (timeout/failure/interrupt) never blocks a new turn.
- **Supersede every busy turn** (even if her TTS is audible): abort controller, clear watchdog,
  drop stale queue — no duplicate free-lane requests or late watchdogs.
- **No silent failure.** Empty cleaned replies in browser/server lanes leave `answered = false`
  so `finally` calls `speakFailureLine(replyTimeoutLine(lang))`.
- **One close timeline per utterance.** `markCloseSpeech` starts a fresh hands-free timeline
  after a prior `closedAt/resolvedAt` (no stale tap/lead).
- **Tests:** `apps/web/tests/j228-stall-and-latency.test.ts` (echo-floor freeze over 10–20
  replies, real-audio guard restart, 20 forced turns, empty-reply fallback, close-timeline
  reset, streamDraft coalescing).

### 70. Every music / song button makes sound inside the tap; never wait for speech or a suspended WebAudio graph (2026-12-28, J-229)

> `All music and song not working. Buy it works before. Long time ago.`
>
> — Pixel/Designer, 2026-12-28 (verbatim)

**Rule:** A tap on ANY music / song control — numbered rail row, demo phase chip (`music`,
`listenMusic`, `listenSong`, `singSong`, `sing`, `dance`), pick chip, typed/spoken ask or offered
show — starts real audio **in that tap's call stack**. Never speak an intro first and start the bed
via `whenSpeechIdle(startBed)` (6–10 s later, outside the iOS user gesture). When audio starts
inside the tap, the intro line is a **plain text row** (`pick.textIntro`), never TTS over the bed.
On Apple touch, local clips use the native `HTMLAudioElement` path synchronously — no
`await ac.resume()`, `fetch` or `decodeAudioData` before `play()`. Never route an element through a
WebAudio context that is not actually `running`. A remote stream that fails lands on a bundled
local clip on the very next rung, never another external CDN.

**Comply:**
- **One immediate-start contract.** `ChatPanel.beginShow(..., pick)` treats `pick.immediate` as
  "play now, write `intro` as an assistant text row when `pick.textIntro`". Every button path
  (demo phase chips, `playMusicPick`, typed music/song fast-path, offered showcase yes, typed
  sing/dance) passes `{ immediate: true, textIntro: true }`; rail taps pass `immediate: true`
  only. `sayLocal(intro)` + `whenSpeechIdle(startBed)` remain only for non-button content replies.
- **Apple native path first.** `lib/music.ts` `playClip`: when `isAppleTouchDevice()`, call
  `playClipElement(url, token, characterId, { crossOrigin: null, analysable: false }, startAtSec)`
  synchronously before any await; WebAudio fetch+decode stays on desktop. A native element stays
  audible even if the shared context is suspended/interrupted by the always-on mic.
- **No silent WebAudio routing.** `armClipFromElement` returns (native direct output + known
  tempo) on Apple touch or whenever `ac.state !== 'running'`; it only calls
  `createMediaElementSource` on a running graph.
- **Local fallback next.** `startRealBedFallback`: if the failed URL is external, pick a bundled
  `pickPerformanceClip` bed at depth 0; curated Jamendo is rung 2 and only while its host is alive
  (`resolveStreamBed` checks `bedHostDead` for curated too). On Apple touch the fallback retargets
  the same gesture-unlocked `<audio>` element to the local asset (a new element created after a
  failed `play()` is outside the tap activation and is rejected by WebKit). Never fall through to
  external CDNs when a bundled clip exists.
- **Clean halt.** `releaseMediaElement` drops the `src` attribute and calls `load()` instead of
  `src = ''` (which resolves to the page URL and fetched the HTML shell as audio — error code 4).
- **Still audible after speech/mic.** Explicit foreground music ignores the default-OFF
  background-sound switch; speech duck lowers gain only (never `muted`/pause);
  `data-amoji-audio="1"` keeps `pauseForeignPageMedia` away. J-227's in-flow notice still
  auto-dismisses and never becomes a permanent popup.
- **Tests:** `apps/web/tests/j229-music-playback.test.ts` (catalogue truth on disk, all button call
  sites immediate, Apple synchronous native play with no fetch/tap, suspended-context guard,
  stream→local fallback playing, Apple same-element retarget, duck never mutes, notice lifetime).
  Keep `j221-music-rotation`,
  `j223-phase-rotation`, `j227-music-notice`, `music-rail-audio`, `music-real-bed` green.

### 71. Listening to music DANCES with his owner-selected dance moves; singing performs the singing motion; each track has its own pose and tempo (2026-12-29, J-230)

> `I’m please let the character dance when listen music and sing when singing. I have selected moment poses for you accordingly long time ago.`
>
> `Different song or music use different dance poses movements.`
>
> `Slow song use slow move. Fast song use fast moves.`
>
> — Pixel/Designer, 2026-12-29 (verbatim)

**Rule:** Music/listen playback is a DANCE performance, never a static listening idle. A listen
rail row (4–7), a demo 「聽歌」/「播歌」 chip, typed/spoken music ask, or offered `listen music`
show must arm the body to dance for the whole track, using the owner's selected dance moves
(per-character dance pin → enabled dance rails / clip 採用 (`ownerDanceBodyPrefs`) → J-004/J-031
`OWNER_DANCE_CLIP_IDS`). `lib_C41` (ListeningToMusic) is a last-resort fallback only, never the
primary listen motion. Singing (sing rail rows / 「唱歌」 chip / 「唱首歌」) performs the
singing/owner sing motion (`Sing` + `ownerSingBodyPrefs`) with lip-sync for the whole song,
including a live ditty (`startLiveSingShow`), and returns to idle when audio stops. Only an
explicit "just listen / no dancing" ask keeps `listenOnly: true` (body disarmed).

**Every distinct track/song gets a distinct owner pose (stable per track).** When `opts.trackId`
/ `opts.style` is supplied, `musicMotionClipIds` picks deterministically inside the track's tempo
bucket: same track id → same move (independent of rotation/character prefix); different catalog
tracks → different owner clips while the bucket has room. Owner listen rows 4–7 map to
`lib_C113`/`lib_C114`/`lib_C118`/`lib_C119`; owner songs map to `IdleMixamoHappy`/`Sing`/
`lib_C120` (honest limit: only one dedicated `Sing.vrma` exists; lip-sync stays audio-driven).

**Slow tracks move slowly; fast tracks move fast.** Tempo is `MEASURED_BPM` when the bundled clip
has a confident measurement, else the catalogue `STYLE_BPM` style prior (honest heuristic — owner
Mixkit streams have no measured BPM: `jpop` 128, `uspop` 112). ≤95 BPM = slow → ONLY calm
owner-selected poses (`OWNER_DANCE_SLOW_CLIP_IDS = lib_C112 Gentle sway, lib_C121 Tai chi`;
`OWNER_SING_SLOW_CLIP_IDS = Sing, lib_C120`) with `timeScale` 0.65–0.90. >95 BPM = fast → ONLY
lively owner poses (`OWNER_DANCE_FAST_CLIP_IDS`; `OWNER_SING_FAST_CLIP_IDS = IdleMixamoHappy,
Sing`) with `timeScale` 1.05–1.45. `commitPendingPerfDance` applies `mapping.bpm`,
`mapping.preferredClipBpm` and `mapping.timeScale` to the profile so the mixer runs that rate.

**Comply:**
- Never pass `listenOnly = true` for a music rail listen tap or offered `listen music` show.
  `listen` maps to the owner dance pool in `musicMotionClipIds` (`MUSIC_MOTION_CLIPS.listen =
  'lib_C113'`), and `commitPendingPerfDance` builds `{ ownerDanceClips }` for both `dance` and
  `listen`, then `triggerMove('dance')`.
- Pass `{ trackId: playingId, style: motionClip?.style }` from `commitPendingPerfDance`; do not
  collapse distinct tracks onto one fixed clip or vary a clip by random rotation when the track
  id is known. Keep per-character dance pins first (`ownerDancePinFor`) as explicit owner choice.
- Keep `OWNER_DANCE_SLOW_CLIP_IDS` + `OWNER_DANCE_FAST_CLIP_IDS` a partition of
  `OWNER_DANCE_CLIP_IDS`; keep slow `timeScale <= 0.90` and fast `timeScale >= 1.05`.
- Sing profile uses `musicMotionClipIds('sing', characterId, ..., { trackId, style })`; every
  live ditty path calls `startLiveSingShow(ms)` (profile + `triggerMove('sing')` + `holdMove(ms)`).
- Keep J-229's tap-to-sound (`immediate`/`textIntro`), J-227 notice and J-223 rotation untouched;
  audio `stopped` still clears the move/profile back to idle.
- **Tests:** `apps/web/tests/j230-dance-sing-music.test.ts` (owner dance pool for listen,
  per-character pin precedence/fallback, enabled rails, distinct owner track/song mapping and
  same-track stability, slow vs fast bucket + timeScale, tempo-source honesty, sing profile with
  `Sing` reachable, session arm/stop → idle, ChatPanel source contracts). Keep
  `music-rail-catalog`, `music-intent-rail`, `dance-pose-picks`, `performance-session`,
  `performance-intro`, `j229-music-playback`, `music-rail-audio`, `performance-motion` green.

---

## Done (on `main` — verify on Pages)

| Item | Evidence |
|------|----------|
| Dance wait for music (not too soon) | #384 |
| Phase chips rotate + AI news / personal / secret / … | #373 |
| Per-character TTS pitch tiers (auto, not buttons) | #374 |
| Selectable pitch buttons (same voice → deep/mid/bright) | #400 |
| Gate location Allow + Enter prime | #379 |
| White-pupil image loop | owner OK |
| Card greet audible (code) | #370 + #420 card-greet-sound-fix (sink race) — **Outstanding phone** until hear |
| One-voice card greet (code) | #375 + #431 no-robot-double (no insurance; no synth robot) — **Outstanding phone** |
| CMA poke SFX + zone-stable SFX | #348+ |
| No spoken UM; thinking bar | on `main` |
| Music ask random vs select | #364 |
| Voice gender options (code) | #363 |
| Statement SCENE_LINES / topic-ask scrub | on `main` |
| Mic Start re-probe / default-open (code) | on `main` |
| Stop double-speak / news once (code) | #386 + #421 freshness — **Outstanding phone** (news repeat) |
| News tell when feeds/LLM fail (code) | #385 + #428 always-fresh longer — **Outstanding phone** (same-old / repeat) |
| Gate voice test stable + audible (code) | #387 |
| Story Mode distinct from chat (code) | #388 |
| Poke lean toward poked side (code) | #390 + #409 + #434 same-side (finger vs hips) — **phone Outstanding** |
| Sing ask no Soave+月光光 nonsense (code) | #391 |
| Idle pose upright planted calm stands (code) | #392 + #407 v3 + #415 v4 + #430 v6 Quaternius + #432 honor picks — **phone Outstanding** (R11) |
| Caption then whole phase again in history (code) | #393 |
| Blend-to-back / idle forward lean (code) | #394 |
| All langs/genders speak — not Yue-female-only (code) | #395 + #424 + #429 chat-mic-unmute — **Outstanding phone** until hear |
| Chat mic off→on + non-Yue chat TTS (code) | #429 — reacquire getUserMedia + leave session on off; chat `pinSinkBeforePlay` — **Outstanding phone** |
| Audible pitch tiers + male delivery + sink route (code) | #406 + #410 + #413 + #424 + #425 + #437 huge-gap — **phone Outstanding** (R10) |
| Unify cast lighting / MToon path (code) | #408 — **phone Outstanding** |
| Scrub history-resume asks from chat replies (code) | #412 |
| Harden spoken nonsense scrub (code) | #416 — **owner live OK** still required |
| Hard-delete spoken loading UM / thinking filler | #426 |
| Seal captions after speech idle (code) | #414 |
| Always scroll chat to live caption | #427 |
| Stabilize cast eye size | #433 |
| Sing/dance moves gated on audible bed | #435 |
| Longer emotional story + slower story TTS | #436 |
| Honor owner idle pins + poke Want across pref bumps | #432 |
| Idle v3 wipe + v5 calm + v6 Quaternius force | #419 + #422 + #430 |
| Docs honesty after #406–#409 (code) | #411 |
| SFX Want list + outstanding tip after #410–#414 | #417 |
| Docs tip honesty through #417 | #418 |
| Docs tip honesty through #437 / tip `9292e81` | this refresh |
| Talk leftover repeats / history dup | #399 |
| Reply-mode length + emotion chart | #401 |
| Classic fairy tales + Story chip predownload | #402 |
| Story Mode quality + UX polish | #403 |
| Docs board #393–#395 Done / Outstanding honesty | #396 |
| Docs tip + Pages honesty after #396; agent scrub green | #397 |
| Docs tip after #397; Outstanding stays human-only | #398 |
| Docs tip after #399–#403 product ship | #404 |
| Docs tip / Pages after #399–#404 | #405 |
| No history-resume ask (code) | #331 / #366 / #412 |
| In-chat idle picker with C-codes (code) | **r282** merged (#560) on `main` — button beside canvas, C14/C15/C16/C18 + C156–C165, tap = pin, Auto rotation unpins. **Phone picker smoke Outstanding.** |
| iPhone chat TTS + mic + first-phase latch (code) | #553 / **r271** |
| 8-way full-body poke + gendered poke voice (code) | #554 / **r272** |
| Owner **採用** runtime for idle/poke (code) | #543 / **r273** (supersedes #524) |
| Idle v2 no A→B smear / same-clip blend skip (code) | #545 / **r274** |
| ROM verify tests on idle-poke blend | #548 / **r275** |
| Demo chips 聽音樂 · 聽歌 · 唱歌 | #534 / **r276** |
| 睇星星 stargaze + star BGM | #535 / **r277** |
| Settings TTS-001–218 keep/delete catalog | #555 / **r278** |
| 時間 chip — device local + world cities | #530 / **r279** |
| Planted Mixamo C14/C15/C16/C18 idle VRMAs (code) | #556 / **r280** — **phone planted-vs-float answer open** |
| Left idle rail rebuilt around chips 8/9 (code) | #696 (J-031) — **Outstanding phone** |
| Body poke always answers chip 2 `oh` (code) | #709 / **r2026-12-05.369** (J-036) — **Outstanding phone** |
| Right poke rail round 2: 9 deleted, 10/11 voiced, 12–15 added (code) | #716 / **r2026-12-05.371** (J-038) — **Outstanding phone** |
| Poke voice 2 preloaded, no late sound (code) | #717 / **r2026-12-05.372** (J-039) — **Outstanding phone** |
| Left idle rail 27 chips: old 9/10 restored at 10/11 (code) | #718 / **r2026-12-05.373** (J-040) — **Outstanding phone** |
| Chat mic: one state machine, gesture-bound probe, Chrome-block copy (code) | #720 / **r2026-12-05.374** (J-041) — **Outstanding phone** |
| Right poke rail round 3: chips 16 `um` / 17 `wow` (code) | #721 / **r2026-12-05.375** (J-042) — **Outstanding phone** |
| Poke cuts her line first, reply resumes in order (code) | #724 + #726 / **r2026-12-05.376–.377** (J-043) — **Outstanding phone** |
| News today-only in Hong Kong, one no-news line (code) | #723 / **r2026-12-07.378** (J-044) — **Outstanding phone** |
| Pre-chat gate: hear buttons pressable, top not clipped, `OK` copy (code) | #725 / **r2026-12-05.377** (gate defects recorded as J-052 on a docs branch) — **Outstanding phone** |
| One numbered music rail for his songs/music/dances/motions (code) | `87b07d50` / **r2026-12-07.379** (J-045) — **Outstanding phone** |
| Right poke rail round 4: chip 13 gone, chips numbered, body poke is chip 2 (code) | `87b07d50` / **r2026-12-07.379** (J-046) — **Outstanding phone** |
| Weather names the resolved place first (code) | `87b07d50` / **r2026-12-07.379** (J-047) — **Outstanding phone** |
| Second Cantonese female on her own neural speaker (code) | `87b07d50` / **r2026-12-07.379** (J-048) — **Outstanding phone** |
| Breast bounce: more motion, symmetric clamp, returns to rest (code) | `87b07d50` / **r2026-12-07.379** (J-049) — **Outstanding phone** |
| Phrase rail above the text box scrolls with the PC wheel (code) | `87b07d50` / **r2026-12-07.379** (J-050) — **Outstanding phone** |
| One spoken poke response per five pokes, resets after 20 s (code) | `87b07d50` / **r2026-12-07.379** (J-051) — **Outstanding phone** |

### Merged 2026-12-13 → 2026-12-14 (`.450` → `.462`) — on `main` and live, **no phone verdict yet**

Read column 2 (`Merged as`) as the only honest state: every line below is **merged and served by
Pages**, and **not one has his `ROW: … DEVICE: …` line**. Under rule 5 that is `shipped, awaiting
phone`, never `done`. The ledger rows carry the diagnosis, the tests and the exact sha for each.

| Item | Merged as | Live at |
|------|-----------|---------|
| One ordinary Japanese name per character — display only, roster `name` untouched | J-110 / #809 | `r2026-12-13.454` |
| One master mute; the bottom-right voice toggle removed (Settings → Voice replies kept) | J-114 / #841 | `r2026-12-13.455` |
| Chat-corner thumbnail is the character's card face, cropped | J-115 / #841 → fixed J-144 / #855 | `r2026-12-13.455` → `.461` |
| One shared `ImportantButton` — Back, START, every popup Close, with a real press-down | J-116 / #841 → finished J-144 / #855 | `r2026-12-13.455` → `.461` |
| Cast rail coasts, slows and stops; can be re-grabbed mid-glide | J-117 / #815 | `r2026-12-13.451` |
| One standard face anchor for every rig (`HOME_FACE_ANCHOR_NDC_Y = 0.3`), male poke lines | J-118 / #811 | `r2026-12-13.460` |
| Badge 111 is female — re-shipped after the squash merge dropped it | J-122 / #822 | `r2026-12-13.442` |
| Eyes open at rest and through smiles; squint only above laugh 0.55; blinks kept | J-123 / #846 | `r2026-12-13.456` |
| Her mouth moves only while audio actually plays | J-126 / #818 | `r2026-12-13.450` |
| Cantonese female voice 1 only by default; voice 2 kept in the library | J-127 / #840 | `r2026-12-13.458` |
| Badge 124's glasses lenses fully transparent, frames intact | J-129 / #846 | `r2026-12-13.456` |
| Top-left name plate opens the board without a sideways body blend | J-130 / #842 | `r2026-12-13.453` |
| A song ask (「唱第二首歌」) goes to the player; the next track is always different | J-133 / #840 | `r2026-12-13.458` |
| iPhone held mic: one owner, the lease always returns, never arms a deaf graph | J-138 / #838 | `r2026-12-13.459` |
| Whisper silence refused before the model call; peak/RMS on the mic trace | J-145 / #856 | `r2026-12-13.462` |

### Merged 2026-12-14 (`.463` → `.464`) — on `main` and live, **no phone verdict yet**

Two product jobs and one docs row landed after the `.462` refresh. Same reading rule as above: the
revision is proof that code reached Pages, **never** that he accepted it.

| Item | Merged as | Live at |
|------|-----------|---------|
| The male poke voice is no longer pitched up (+0.2126 rejected, now exactly 0), the word-derived lift is suppressed, and the 8 men he can choose between are named | J-125 / #859 | `r2026-12-13.463` |
| Interrupt her mid-answer and 「繼續」 resumes a little **before** the cut; a stopped song resumes at its own offset (not 0, not the cut) | J-147 / #860 | `r2026-12-13.464` |
| That `.464` record written into the ledger (docs only, no stamp) | — / #861 | `r2026-12-13.464` |

### Merged 2026-12-15 (`.465`) — on `main`, **awaiting phone** (and possibly still awaiting Pages)

| Item | Merged as | Live at |
|------|-----------|---------|
| Every servable Edge speaker (40 the `3 per gender` trim hid) in one browsable library, appended after every existing number | J-128 / [#862](https://github.com/MonMonMars/amoji-app/pull/862) squash-merged as `43a3fc44` | `r2026-12-13.465` on `main`; **Pages may still show `.464` until deploy catches up** — quote `verify:live`, never assume |

**Merged ≠ Done.** Phone row: `ROW: voice-library` in [`PHONE_SMOKE.md`](./PHONE_SMOKE.md). Until that line exists the status is `shipped, awaiting phone`, never `done`.

**Correction (2026-12-15, J-149):** earlier on this page this section said J-128 was **OPEN and `CONFLICTING`** and "NOT shipped". That was true when J-148 wrote it; it is false after #862 merged. The To-do list below no longer lists J-128 as owed product work — it moved to Outstanding.

### Merged 2026-12-21 → 2026-12-22 (`.510` → `.522`) — on `main` and live, **awaiting phone**

All rows below are merged on `origin/main` and served live at `r2026-12-21.522` (`verify:live` OK,
2026-12-23). **Not one has a real phone `ROW: … DEVICE: …` line yet** — under rule 5 every row is
`shipped, awaiting phone`, never `done`. Their checklists are at the top of
[`PHONE_SMOKE.md`](./PHONE_SMOKE.md); the ledger rows carry owners, changes and evidence.

| Item | Merged as | Live at |
|------|-----------|---------|
| Background sound OFF by default — no unsolved load flicker (J-195) | J-195 | `r2026-12-21.510` |
| iPhone poke response fast-path rewrite (J-194) | J-194 | `r2026-12-21.511` |
| Companion library in all 4 languages, short/medium/long coverage (J-196) | J-196 | `r2026-12-21.512` |
| Mic tap-to-close latency, copyright-song refusal, raw Cantonese weather caption (J-198) | J-198 | `r2026-12-21.513`–`.514` |
| STT accuracy, weather location, stray fairy-tale follow-up, stale-turn supersede (J-199) | J-199 | `r2026-12-21.515` |
| Repeated CJK transcript collapse, scoped miss hint, one-shot PCM gain (J-197) | J-197 | `r2026-12-21.517` |
| Traditional Chinese display normalization for 繁體中文 / 廣東話 (J-201) | J-201 | `r2026-12-21.518` |
| Profile refusals plain and direct in all 4 languages (J-200) | J-200 | `r2026-12-21.519` |
| 27 new painted backgrounds — underwater / pool / Japanese school (J-203) | J-203 | `r2026-12-21.520` |
| Phase chips warm, playful and human (J-204) | J-204 | `r2026-12-21.521` |
| PC middle-button drag pans the chat camera (J-205) | J-205 | `r2026-12-21.522` |

---

## To do — what we owe him and have not done

This list is **not** the outstanding phone-check list below it, and the two must not be merged.
**To do = work that does not exist yet** (or exists and cannot merge). Nobody has to test anything for
these to be real, and a phone verdict will never tick one — only a merge will. **Outstanding = work
that already shipped** and is waiting on his handset. A row moves from here to there only when it is
on `main`.

Ordered by what hurts him most, not by effort.

**Refresh 2026-12-23 (J-216).** Capture work on the iPhone mic continued after the `.462` record
below: J-197 (`.517`) and J-199 (`.515`) are merged and live, and are still **awaiting phone — the
mic is NOT declared fixed.** The new 2026-12-21 → 2026-12-23 owner batch (J-206 → J-215) is listed
first below because none of it is on `main` yet.

### 0. In-flight batch 2026-12-21 → 2026-12-23 (J-206 → J-215) — **requested, nothing on `main`**

Each row below has a branch/worktree in progress on this machine, but at this sync **every branch
is 0 commits ahead of `origin/main` (not pushed, no PR, no phone check)**. They stay in **To do**
until merged and live — not in Outstanding, and never `done`. Ledger rows J-206…J-215 hold the
verbatim brief wording and the status; Bible rules 53–62 hold the durable product rules.

| Ledger | Request in brief | Branch / worktree | State at 2026-12-23 sync |
|---|---|---|---|
| J-206 | Single-letter elongated STT noise (`unit:uuuuuuuuuuu`) reclassify as hallucination, not degenerate-repetition | `cursor/j206-stt-noise-0340-0eac` / `D:/amoji-wt-j206-stt-noise` | `in progress` — not pushed, not merged |
| J-207 | Weather forecast for tomorrow/next week (not today repeat); deterministic local/city time queries (而家係咩時間 / 東京時間) without web-summary failure disclaimer | `cursor/j207-live-time-0340-0eac` / `D:/amoji-wt-j207-live-time` | `in progress` — not pushed, not merged |
| J-208 | Send button restored to semi-transparent grey rounded button with upward arrow (not orange/red right arrow) | `cursor/j208-send-btn-0340-0eac` / `D:/amoji-wt-j208-send-btn` | `in progress` — not pushed, not merged |
| J-209 | Multi-poke pose distortion recovery + NPC-like idle pose rotation every 10–20 s when quiet ≥ 10 s | `cursor/j209-idle-poke-0340-0eac` / `D:/amoji-wt-j209-idle-poke` | `in progress` — not pushed, not merged |
| J-210 | Immediate rolling live voice captions on iPhone Safari (was capped at 1 partial/segment) | `cursor/j210-live-caption-0340-0eac` / `D:/amoji-wt-j210-live-caption` | `in progress` — not pushed, not merged |
| J-211 | Chat response speed/loading display: hide unvoiced loading/reload words, stable loading bar only, reply shows only voiced words, no appear/hide/replace churn; play pre-recorded loading-phase MP3s (many, short/medium/long) while bar loads | `cursor/j211-loading-phase-0340-0eac` / `D:/amoji-wt-j208b-loading-phase` | `in progress` — not pushed, not merged |
| J-212 | Speed up all responses — lean/fast LLM lane + parallel deep lane; two-LLM system, fast urgent reply lands first, deep analysis only takes over before anything is voiced/committed | `cursor/j212-dual-llm-0340-0eac` / `D:/amoji-wt-j212-dual-llm` | `in progress` — not pushed, not merged |
| J-213 | Same character always uses ONE TTS voice start to end — no sudden switch (cast/Edge/gTTS/OS synth/waiting clips/retries/resume consistency) | `cursor/j213-voice-lock-0340-0eac` / `D:/amoji-wt-j213-voice-lock` | `in progress` — not pushed, not merged |
| J-214 | Add smile, laugh and think voice MP3s for emotion express; add more emotion expressions (catalog + trigger policy, multi-locale/gender) | `cursor/j214-emotion-clips-0340-0eac` / `D:/amoji-wt-j214-emotion-clips` | `in progress` — not pushed, not merged |
| J-215 | Fix sudden false popup over the mic button saying "device cannot voice out" — root cause, honest behavior + placement not overlapping mic | `cursor/j215-mic-popup-0340-0eac` / `D:/amoji-wt-j215-mic-popup` | `in progress` — not pushed, not merged |

### 1. The iPhone microphone — **the highest priority on this page**

The owner, verbatim, on live `.464` (2026-12-15):

> 「I am trying , version is 464, the mic sometimes work, but most of the time not working, no
> response at all most of the time. it only recognize my two sentense when I talked for hundred
> sentense. and it will change my words in to simplified chinese or same sound in no meaning english」

> 「actually it used to work very well before, and getting worse and worse, and you cannot fix for
> weeks already」

The trace from his phone, verbatim:

```
mic#5 · tap→close 8652ms · rule:stt:rejected-degenerate-repetition · unit:lalala · ms:1202 ·
peak:0.012 · voiced:6/13 · route:iPhone咪高風
```

**The honest state: the iPhone mic is not fixed, and it has been regressing for weeks.** J-101, J-102,
J-138 and J-145 each shipped a change described as addressing it, and J-146 re-wrote the record at
`.462` without asking whether it worked — five rounds, no phone trace among them. He says it got worse,
and he is right that "weeks" is the correct word. Nothing on this page may call it fixed. Its row is
`outstanding`, never `done`.

Four defects are visible in that one line, and they are four jobs, not one:

| # | Defect | Evidence in the trace | What "done" would look like |
|---|---|---|---|
| a | **The capture is roughly 20× too quiet.** `peak:0.012` is about −38 dBFS; normal speech peaks near −6 to −12 dBFS. Whisper is handed near-silence, so it emits degenerate text (`lalala`). | `peak:0.012` with `voiced:6/13` — frames passed the VAD, so this is a **level** problem, not a "nothing was said" problem. Owner on live `.465`: 「the mic still not working」 (`.465` = voice library only). **J-151 / `.467` peak-normalises the STT upload** (linear gain to −3 dBFS when quiet-but-real) — **not** a claim the mic is fixed; phone must still show a healthy `peak:` / usable transcript. | A trace with a healthy `peak:` (≥ 0.1) and a usable transcript, from **his** phone. Upload gain is not the same as fixing capture: Merged ≠ Done until that phone line. |
| b | **No Cantonese language hint reaches the model.** His words come back as Simplified Chinese or as meaningless phonetic English. | `server/amoji-proxy/worker.js:231` deliberately **omits** `language` for `yue` (`if (lang && lang !== 'yue')`), and `sttAttempts()` sends `language: 'yue'`, which the runtime may reject, then retries with **no language at all** (`mode: 'auto'`). | Either a Cantonese-capable path that is actually used, or a measured decision that auto-detect is better — recorded with the numbers. Today neither is recorded; the fallback is silent. |
| c | **A rejection surfaces no notice.** The guard correctly refuses `lalala` — and he sees nothing at all, which he reported as "no response at all". | `rule:stt:rejected-degenerate-repetition`. On `.465` and earlier the tap path (`ChatPanel.tsx` tap `onResult`) dispatched `turn-off` and **returned** with no `setMissHint`; always-on already set it. **J-150 / `.466` paints the same calm miss on the tap path.** Still **not** a recognition fix — defects a/b/d remain. | Phone: a refused tap turn shows "I didn't catch that" (or the locale line), and the trace still carries `stt:rejected-…`. |
| d | **It does not survive many turns.** He spoke a hundred sentences; two were recognised. | `tap→close 8652ms` — one turn. Five rounds have now each fixed a different part of the capture's lifetime (ownership, lease, recovery, graph). | A phone run of ten consecutive utterances, no reload, with the trace pasted into the row. |

**Rules for whoever takes this:** Bible rules 16 and 17 (rewrite the proven layer, do not patch it a
sixth time), rule 28 (the microphone is open whenever he wants to speak) and `docs/AGENT_MISTAKES.md`
M-1 to M-4, M-8 and **M-14** (appended 2026-12-15). Before writing code: ask **when it last worked**
and bisect that range. He volunteered 「it used to work very well before」 only after weeks — that
sentence is the most valuable data in this row.

### 2. J-132 — the five-chip idle rail was never started

The owner asked for five poses, and `cursor/j132-idle-five-0340-0eac` holds an **uncommitted 3,900-line
dirty worktree** (`D:/amoji-wt-j132-idle5`) that was never committed, never pushed and never opened as
a PR. His brief was broader than the five chips, and the **C/L inline poses he asked to keep must not
be dropped** by whatever ships:

> 「the C and L poses didn't deploy yet in the chat room left side, please show in one scrollable roll.」

> 「The five, plus the full C/L library in the same scroll」

That second sentence was **answered by J-131** (`5497139f`, `.441`), which rebuilt the left column as
his five kept chips (1, 2, 7, 10, 19) followed by the full remaining pose library in one scroll. So the
part of J-132 that is still owed is narrower than the branch name suggests: work out what is genuinely
undone before re-implementing what already shipped — do **not** build a second pose column.

### 3. J-110 — he has never approved the Japanese names

190 characters were named (`.454`) and the table is in `docs/CAST_JAPANESE_NAMES.md`, but **he has
never signed off the table and has never chosen a display format**. `NAME_FORMAT` is still the
agent's default (`'kanji-full'`). This is not a bug and needs no code until he answers; it needs his
answer, and the question must be asked plainly — which of the three formats, and does any name read
wrong.

### Everything else still owed from before this refresh

Not re-audited here, and each still carrying its own row: `J-003` (illustrated renders for cards 30–42
exist on disk, unused), `J-008` (mic off cannot be turned back on — the oldest mic row and still open),
`J-016` (BGM too loud / female voices flat), the R10 voice-pitch family, R11 idle pose, R12 lighting,
R13 poke lean direction. **Read each row before treating it as live** — several were overtaken by later
rewrites.

---

## Outstanding

| Item | Notes |
|------|--------|
| Card greet — no sound / robot | #420+#431 on `main`; **phone** until audible one neural voice (no insurance reintroduce). **Not Done.** |
| News same-old / repeat | #421+#428 on `main`; **phone** until rotates / fresh longer tell. **Not Done.** |
| Voice pitch/male/sink (R10) | #406+#410+#413+#424+#425+#437+#429. **Still Outstanding until phone** — Edge may 403 without proxy. **Not Done.** |
| Cantonese 3-voice pool | `cursor/yue-three-voice-0340-0eac` / **r2026-11-19.284**, merged into `main` at `9cda0774` (#561) — Edge `yue` limited to WanLung (M) / HiuMaan (F, calmer) / HiuGaai (F, brighter); OS fallback Sin-ji / Sin-ju + Android `zh-HK` intact; no paid TTS APIs. Guard `yue-three-voice.test.ts`. **Phone** until hear. **Not Done.** |
| Idle pose still bad (R11) | #415+#419+#422+#430+#432+#543+#545+#548+**#556 / r280 planted Mixamo C14/C15/C16/C18** on `main` — **phone smoke**: planted or floating? **Not Done.** |
| Lighting unify (R12) | #408 on `main` — **phone smoke**. **Not Done.** |
| Poke lean direction (R13) | #409+#434 on `main` — **phone verify**; do not flip ±leanSide without device evidence. **Not Done.** |
| Talking nonsense / silly LLM | #360+#412+#416+#426 on `main` — **owner live OK** still required |
| Captions race / history lock | #393+#414+#427 on `main` — **phone** (seal + scroll-follow) |
| Talk repeats / double-speak residual | #399 / #386 — **phone** |
| Phone smoke on live demo | **Human** — [`PHONE_SMOKE.md`](./PHONE_SMOKE.md). Match footer to [`revision.txt`](https://monmonmars.github.io/amoji-app/revision.txt); tap amber **Refresh** if shown. **Not Done** until owner ticks. |
| SFX #1–23 Want/archive/delete (R1/R2) | Map documented in [`SFX_WANT_LIST.md`](./SFX_WANT_LIST.md) — no new deletes without owner map |
| Stale “nothing fixed” on phone | Delivery #458–#462 + r271–r284 on `main` — owner must refresh once to the **current** `revision.txt` (`.465` on `main`; Pages may still show `.464`) before judging any of the merged rows above. **This line named `.462` until 2026-12-15, after `.463` and `.464` had both shipped** — a stale target is the same failure M-9 records, so the number is now read from `verify:live` / `revision.txt` rather than carried forward. |

### Phone checks outstanding for the `.450` → `.462` round (2026-12-14)

Everything in this table is merged, live and **unconfirmed by him**. Each is one `ROW:` line in
[`PHONE_SMOKE.md`](./PHONE_SMOKE.md); none is `done` until that line exists. Two of these are the
same request reported twice (the button system and the corner face), so their rows are named twice.

| Phone row | What he must answer | Row |
|---|---|---|
| `iphone-mic-stable` | On iOS 26.2.1: enter a chat with **no tap**, five sentences in a row, survive her replies, mic off/on still recovers | J-138 |
| `whisper-silence-honest` | Sit quiet 3 s — no 「字幕志愿者 / 感谢观看」 line; the trace shows `peak:`; a quiet turn says "I didn't catch that" | J-145 |
| `eyes-open-smile` | Eyes fully open at rest and through a smile; squint only for a real laugh; blinks still happen | J-123 |
| `glasses-124-clear` | Character 124's eyes visible through the lenses, frames still there, no dark film | J-129 |
| `select-no-blend` | Tapping the top-left plate leaves her exactly where she was — no sideways body blend | J-130 |
| `character-head-anchor` | Every rig opens with face and head centred in the same standard spot (incl. the 3.21 m giant) | J-118 |
| `male-poke-voice` | A male character answers a poke in a male voice, never a giggle/tickle line | J-118 |
| `one-mute-button` | One audio-off control, top-right; the bottom-right one is gone; it silences her voice too | J-114 |
| `card-face-thumbnail` | The top-left chip is the **same** card face he tapped, cropped to the face | J-115 / J-144 |
| `important-buttons-all` | Accept / Back / START / ENTER STORY / every popup Close look like one button and visibly press down | J-116 / J-144 |
| `chip-face-match` | The chip's face matches the card for the ids that used to disagree (a01, a104, a289, a98) | J-144 |
| `cast-scroll` | The character rail keeps coasting after his finger lifts, catches cleanly when grabbed again, tap still selects | J-117 |
| `mouth-sync` | Mouth shut in silence; moves only while he hears her; agrees with the caption; poke voice moves it, muted poke does not | J-126 |
| `live-caption` | Whether provisional clause-level words are enough, or he still expects word-by-word on iOS — and what the trace says | J-145 |
| `poke-rail-numbers` | The right rail reads 2/4/5/7/9/11/12 + 13–16 with 1/3/6/8/10 retired and no `V` column | J-137 |
| `cast-japanese-names` | Every card shows a Japanese name (never an asset name), the same name on every surface, **and he signs off the table / chooses a format** | J-110 |

Also still open from this period, and equally unconfirmed: `canto-female-one` and `sing-request`
(J-127 / J-133), `retire-cast-prune`, `character-111-female`, `pose-column-water`, `pose10-idle`,
`shy-openings`, `no-repeated-answers`, `wait-bar-no-words-repeat`, `caption-lines-after-voice`,
`bust-bounce`, `cast-batch-b`, `male-cast-swap`, `camera-drag-reach`, `her-voice-zero`,
`poke-hands-voice-sync`, `notices-earned`, `mic-no-tap-live-words`.

### Phone checks outstanding for the `.463` → `.464` round (2026-12-15)

Two new checks. Same rule: merged and live is not a verdict.

| Phone row | What he must answer | Row |
|---|---|---|
| `interrupt-resume` | Cut her off mid-answer, ask something else, say 「繼續」 — she resumes slightly **before** where she stopped, never from the exact syllable. Cut a song and confirm it resumes at its own offset, not the top and not 0. | J-147 |
| `male-poke-voice-v2` | A male character's poke line is at natural pitch (not the +0.2126 lift), and the 8 men on the voice rail are each auditionable by tap. | J-125 |

### Phone checks outstanding for the `.465` round (2026-12-15)

| Phone row | What he must answer | Row |
|---|---|---|
| `voice-library` | Open Settings → Voice: Mandarin / English library chips appear after the primary numbers; tap one and hear a **different** speaker than `#1`; pin survives reload. Cantonese default must still be voice 1 (J-127). Refresh only after `verify:live` shows `.465`. | J-128 |

### Phone checks outstanding for the `.510` → `.522` round (2026-12-23)

Merged and live at `r2026-12-21.522` (`verify:live` OK, 2026-12-23); **no phone verdict yet**. Each
row is one `ROW:` line in [`PHONE_SMOKE.md`](./PHONE_SMOKE.md). None is `done`. The J-206 → J-215
batch is **not** in this table because none of it is merged — it sits under To do #0.

| Phone row | What he must answer | Row |
|---|---|---|
| `bgm-off-default` | Background sound is OFF by default and never flickers; voice, poke SFX and waiting MP3s still play; Settings opt-in survives reload | J-195 / `.510` |
| `iphone-poke-fastpath` | On iPhone Safari a poke recoils and plays in the same tap, matching PC; one response per run; PC unchanged | J-194 / `.511` |
| `library-all-languages` | Companion library has every category and length in 廣東話 / 繁體中文 / 日本語 / English — no missing language or length gap | J-196 / `.512` |
| `mic-latency` | Tap→close ~1.2 s settle (not ~10 s), raw Cantonese caption, prompt copyright refusal offering a library song, raw Cantonese weather caption | J-198 / `.513`–`.514` |
| `j199-stt-accuracy` | Weather locates him after grant/re-grant; 「你身高是多少？」 shows 身高 and answers profile; quantum follow-up stays science; stale slow reply never lands | J-199 / `.515` |
| `stt-repeat-misshint` | Repeated Cantonese line collapses to one raw copy, `peak:` below 1.000, retry hint clears within ~6 s and on next action | J-197 / `.517` |
| `hant-display` | 繁體中文 shows Traditional glyphs only; 廣東話 keeps Cantonese and Traditional glyphs | J-201 / `.518` |
| `profile-plain-refusal` | Refusals are one plain line in the selected language (「我唔想答呢個問題。」 / 「我不想回答這個問題。」 / 「この質問には答えたくありません。」 / 「I don’t want to answer that.」), no twist/excuse; allowed height/eye colour still answer | J-200 / `.519` |
| `backgrounds-20261221` | 27 new backgrounds render with correct names in 4 languages, select and play their ambient lines | J-203 / `.520` |
| `phase-chips-20261222` | Phase chips feel warm, playful, human in all 4 languages, no AI disclaimers or title-card leads, no errors | J-204 / `.521` |
| `pc-mid-drag` | Middle-button drag on PC pans immediately (blank stage and mesh), no autoscroll/poke/orbit, other controls unchanged | J-205 / `.522` |

**The iPhone mic row is deliberately not in this table.** `iphone-mic-stable` (J-138) is still an
outstanding *phone* row and is listed above with the `.450` → `.462` round, but the truth about it is
in **To do #1**: it is not merely unconfirmed, it is failing, and it is the only item on either list
that he cannot work around.

**Row names asked for that do not exist.** A brief has circulated naming `iphone-mic-r3`, `r4`, `r5`
and `male-poke-voices-expanded`. **None of those three exist in `docs/PHONE_SMOKE.md` or in any ledger
row** — the real names are `iphone-mic-stable` (one row, carrying J-138) and `male-poke-voice-v2`
(J-125). The `r2`/`r3` branches (`cursor/j155-iphone-mic-r2-0340-0eac`, `cursor/j156-iphone-mic-r3-…`)
exist in worktrees but were **never pushed and never given a PR or a phone row**, so there is nothing
for him to report against them. Inventing a row id for testing a build nobody can download is the
exact failure M-9 records; the row is created when the build it tests ships.

### Hold

| Spike #1 Voice bake-off | Hold |
| Spike #20 CosyVoice | Hold |
| NanoBanana · PSX · BreathCalm | Hold (2026-11-21 pack) |
| CMA00350–431 Want/Skip | Hold — repo truth `cmaWant` = 10 ids (350, 351, 354, 359, 360, 363, 364, 365, 366, 318); “–431” is an external gallery range, not repo truth |
| Head / body swap | Hold |
| Kokoro / Piper / Cosy bundling | Not bundled — Cosy / JyutVoice listing-only, skip NC |
| Higgsfield generations | Hold unless Mon says go |
| Cursor Flash / pool Flash / Cloud | No use without explicit Mon go (Path B = desktop DeepSeek Flash) |

---

## Delivery layer (merged — product smoke still Outstanding)

| Item | Ref |
|------|-----|
| SW cache = revision | #458 |
| Refresh chip + `revision.txt` canary | #459–#460 |
| Live revision UI + `verify:live` | #461–#462 |

---

## Change log

| Date (HKT) | Change |
|------------|--------|
| 2026-12-23 | **Rules 53–62 appended; To do + Outstanding refreshed (docs only, no revision bump — J-216).** Owner verbatim: 「update the to do list, outstanding list, bible.」 Header refreshed to `origin/main` `49d7fc31` / `r2026-12-21.522` (`verify:live` OK 2026-12-23). New rules: 53 chat box shows only voiced words + stable bar + pre-recorded loading MP3s (J-211); 54 fast+deep two-LLM lanes, deep takes over only before anything is voiced/committed (J-212); 55 one character = one TTS voice start to end (J-213); 56 smile/laugh/think emotion MP3s + more emotions, catalog + trigger policy, multi-locale/gender (J-214); 57 mic popup never falsely says device cannot voice out and never covers mic (J-215); 58 weather tomorrow/next week + deterministic local/city time without web-summary disclaimer (J-207); 59 immediate rolling iPhone live captions (J-210); 60 idle pose rotation every 10–20 s after quiet ≥ 10 s + multi-poke distortion recovery (J-209); 61 send button semi-transparent grey rounded button with upward arrow (J-208); 62 single-letter elongated STT noise is a hallucination not degenerate repetition (J-206). Done gained the merged `.510` → `.522` table (all `shipped, awaiting phone`, no phone rows yet). To do gained #0 for the in-flight J-206 → J-215 batch (branches 0 commits ahead of `origin/main`, not pushed, not merged) and a note that the iPhone mic is still not declared fixed. Outstanding gained the `.510` → `.522` phone-check table. No existing rule was edited, deleted or reordered. |
| 2026-12-21 | **Rule 52 appended** (J-200). Owner Pixel: 「If you don’t want to tell the size or height of the character, you can simply said I don’t want to answer. No need to twist the question and answer.」 Profile refusals (body-part sizes, kept secret, any declined field) are one plain line per selected language: 「我唔想答呢個問題。」 / 「我不想回答這個問題。」 / 「この質問には答えたくありません。」 / 「I don’t want to answer that.」 Eye colour and allowed fictional height/weight still answer directly from the character card. No existing rule was edited, deleted or reordered. |
| 2026-12-20 | **Rules 40–51 appended** (docs only, no revision bump — J-190). Owner: 「Add new rules to bible」. Caption stays his exact words (no Cantonese→Mandarin twist); look/profile answers come from the character setting (eye colour simply, e.g. blue — not 「我冇眼睛」); all characters adult, fictional height/weight allowed, no sexual body-part sizes; some secrets told, some kept; after mic/location/voice → character selection; same character keeps history, new character clears the box; loading phase is pre-recorded preloaded MP3 (short/medium/long), not an LLM line, and loading words are not history turns; background sound must not flicker during load; no copyrighted commercial songs (Michael Jackson) — refuse promptly and offer a library song; chat send control is a send arrow, not `?`; iPhone poke/movement immediate, PC is the speed reference. No existing rule was edited, deleted or reordered. |
| 2026-12-18 | **Rule 39** — raw STT → caption + LLM; caption↔voice sync; no loading words in history; spoken wait after 2s; same selected voice. Owner phone on live `.481`. Code J-170 / `.486` — Merged ≠ Done until phone ROW. |
| 2026-12-15 | **J-128 status corrected after #862 merged** (docs only, no revision bump — J-149). `main` tip `43a3fc44` / `APP_REVISION` `.465`; `verify:live` still **`OK r2026-12-13.464`** (Pages lag). The **Not merged — J-128 is NOT shipped** table is replaced by **Merged 2026-12-15 (`.465`)**; To-do item 2 (blocked PR) removed; `voice-library` added under Outstanding phone checks. Merged ≠ Done until `ROW: voice-library`. Also commits `docs/MIC_BEST_PRACTICE_RESEARCH.md` (ChatGPT/Grok UX + iOS Safari mic, read-only). |
| 2026-12-15 | **Bible refreshed to `r2026-12-13.464` / `main` `a256090d`; a separate To-do list added; rules 37 and 38 appended** (docs only, no revision bump). The owner asked: 「update bible and record, and to do list and outstanding list. update the mistakes list as well, do not do the same type of mistakes again.」 **The page had no To-do list at all** — `Outstanding` was doing both jobs, which is why work that did not exist yet (the mic gain, J-128's blocked PR, J-132, J-110's unapproved names) looked like work waiting for a verdict. A new **`## To do — what we owe him and have not done`** section now sits immediately above `Outstanding` and says in its first paragraph that the two lists must never be merged: *to do* = does not exist on `main`; *outstanding* = shipped and waiting on his handset. Its first item is the **iPhone mic**, recorded as **not fixed and regressing for weeks**, with the four defects separated out of a single trace line (`peak:0.012` ≈ −38 dBFS ⇒ ~20× too quiet; no Cantonese hint reaching the model — `worker.js:231` omits `language` for `yue` and falls back to `auto` silently; a rejected capture in the **tap** path surfaces no notice, only the always-on path does; and no evidence it survives many turns). `Done` gained a **Merged 2026-12-14 (`.463` → `.464`)** table (J-125, J-147) and a **Not merged — J-128 is NOT shipped** table, because the ledger index still calls it `never started` while its own branch row claims `shipped, awaiting phone` at a revision that never existed on `main`. `Outstanding` gained **male-poke-voice-v2** and **interrupt-resume** rows, a note that `iphone-mic-r3`/`r4`/`r5` and `male-poke-voices-expanded` **do not exist** as row names (their branches were never pushed and have no PR), and the stale "refresh to `.462`" line corrected to `.464`. **Rule 37** — a capture fix is proven by a phone trace with a healthy `peak:`, never by a green suite — is the direct record of calling J-138 fixed at `.459` and being told at `.464` that it is worse. **Rule 38** — a regression is diagnosed by when it last worked, not by what to add — records that five rounds each added a defensible guard and that his 「it used to work very well before」 arrived only after weeks. No existing rule was edited, deleted or reordered; rule 23's dated amendment stands untouched. |
| 2026-12-14 | **Bible refreshed to `r2026-12-13.462` / `main` `342490aa`; rules 35 and 36 added** (docs only, no revision bump). Header now reads the live revision and tip verified this session (`verify:live` = OK, matched against `public/revision.txt`) instead of the five-day-old `.294`. A **Merged 2026-12-13 → 2026-12-14 (`.450` → `.462`)** table was added under `Done` with the fifteen jobs that landed (J-110, 114, 115, 116, 117, 118, 122, 123, 126, 127, 129, 130, 133, 138, 145) and their exact revisions, each row stating plainly that **merged and live is not a phone verdict**. `Outstanding` now carries the phone checks for this round by their real row names (`iphone-mic-stable`, `whisper-silence-honest`, `eyes-open-smile`, `glasses-124-clear`, `select-no-blend`, `character-head-anchor`, `male-poke-voice`, `one-mute-button`, `card-face-thumbnail`, `important-buttons-all`, `chip-face-match`, `cast-scroll`, `mouth-sync`, `live-caption`, `poke-rail-numbers`) plus the older ones still open, and J-110's **name sign-off** is recorded as genuinely unsought. The stale "refresh once to `r2026-11-19.284`" line was corrected in place to `.462`. **Rule 35** records that "committed" is not "pushed" and "pushed" is not "shipped", because work sat committed-but-unpushed three separate times in this period (the pose rail, the eyes/glasses work, J-144) and he saw old code and said "didn't deploy yet". **Rule 36** is a rule-33 addition: silence must be refused *before* the model call, because a model asked to transcribe silence invents text (Whisper's 「字幕志愿者」/「感谢观看」 family) and the app then presented it as his words. No existing rule was edited, deleted or reordered. |
| 2026-12-09 | **Owner standing rules 28–32 recorded — who owns the turn, and whose fault a failure is** (docs only, no revision bump). Five rules appended after rule 27 in the file's own numbering: the microphone is open whenever he wants to speak; she yields to him and then either resumes the same conversation or answers the new question; music and song are never interrupted by speech; news and stories are finished before a new question is answered; a failure that appears on one platform and repeats identically on every retry is our code firing unconditionally, never his settings. The rewrite preference he repeated was checked first and is already carried by rule 16, so it was **not** duplicated. Owner quotes are verbatim, with the typos inside the quotation marks untouched and every clarification placed outside them. No existing rule was edited, deleted or reordered. |
| 2026-12-09 | **Rule 27 added — record every agent mistake** (docs only, no revision bump). New file `docs/AGENT_MISTAKES.md`: a register of twelve agent mistakes from the mic / phone / docs rounds, each with what happened, the cost, evidence verified from git, the reasoning error and a testable rule, plus a closing checklist that binds any mic or phone claim. Nine claims in the brief that created it were corrected against git and are listed at the top of that file. Appended after rule 26; no existing rule was edited, deleted or reordered. |
| 2026-12-08 | **Owner standing rules 17–26 recorded** (docs-only; no revision bump). Ten additions to the "Owner operating rules" section, inserted after rule 16 in the file's own numbering: rewrite only the proven layer (rule 16 addition); a dead control is input plumbing, not the feature; a phone nobody reconfigured is not the suspect; the 2026-12-08 raw-read failing case for rules 2/14; a canned comfort line is not an answer; the third same-voice report with distinct-or-delete-one (rule 3 addition); rails exposed, numbered and scrollable; a media button must make its sound; poke cadence and no overlap; report only what was observed (rules 5/12/13 addition). No existing rule was edited, deleted or reordered. |
| 2026-11-22 r282 | Owner idle picker: small button beside the companion in `/chat` → C-coded list (owner 採用 C14/C15/C16/C18 + new Shapeweld C156–C160/C164/C165), tap = pin + live swap, Auto rotation unpins, pin persists (`amoji.idlePick.v6`). 7 Shapeweld VRMAs picker-only (curated rail stays 39); 11 universal CMA reaction SFX appended. **Merged:** r281 #557 → r282 #560 into `main` at `9cda0774`. Phone picker smoke Outstanding. |
| 2026-11-22 | **Cantonese 3-voice decision** (owner): Edge `yue` = WanLung / HiuMaan / HiuGaai only; Apple Sin-ji / Sin-ju + Android `zh-HK` stay as the fallback tier; paid TTS APIs declined. Code + tests + catalogue annotations merged into `main` at `9cda0774` (**r284, #561**); voice Quality still phone Outstanding. |
| 2026-11-22 | Docs sync to **r280** / `99896449`: header, Done r271–r280, R11 row now names planted Mixamo; folded 2026-11-21 handoff pack into `docs/HANDOFF_2026-11-21/` (docs-only, no revision bump). |
| 2026-11-16 ~14:05 | Tip `4463e647` / **r167**; delivery #458–#462 live; `verify:live` OK; **Phase B frozen** until owner smoke failures |
| 2026-11-16 ~08:35 | **Frozen order pack:** `07dd76e3` card + P1 voice sink pin + P4 R12 cast shader + P3 poke #455 arm + P5 resource/mistake/data libs — **phone Outstanding unchanged** |
| 2026-11-16 ~01:12 | Continue audit: tip `9292e81` (#432) · product #426–#437 on main · Pages == tip (16:19 UTC); agent code Outstanding = 0; phone Outstanding unchanged (card · news · R10–R13 · nonsense · captions) |
| 2026-11-15 ~23:50 | CRITICAL chat: mic off→on stuck + non-Yue chat mute — reacquire mic + chat pin-before-play (no onplay setSinkId) — **Outstanding until phone OK** |
| 2026-11-15 ~23:00 | R10 #425 rebase onto #424: keep no-onplay setSinkId + real male Edge/synth hops / tier voices — **R10 still Outstanding phone** |
| 2026-11-15 ~22:45 | CRITICAL: only Yue-F audible — stop onplay `setSinkId` kill; keep #420 play-first; all lang×gender×pitch (`voice-unmute-all-langs`) — **Outstanding phone** |
| 2026-11-15 ~22:34 | URGENT card greet silence: fix gTTS/Edge play-before-pin + default-only sink cache + insurance hold (`card-greet-sound-fix`) |
| 2026-11-15 ~22:31 | Owner “getting worst”: keep card no-sound + news repeat + R10–R13 Outstanding; ship idle v3 legacy wipe/scrub; tip `34ed7e0` (#418) |
| 2026-11-15 ~20:48 | Honesty tip `a9f7436` (#417): #415 idle v4 + #416 nonsense scrub Done on main; Outstanding = phone-only R10–R13 + nonsense + captions |
| 2026-11-15 ~20:10 | After #410–#414: document SFX Want list; idle v4 + nonsense scrub harden shipping; R10–R13 stay phone Outstanding |
| 2026-11-15 ~18:30 | Honest audit: #406–#409 on main + Pages; R10–R13 stay Outstanding (phone). Voice v2 branch widens pitch/male further. Stale “In PR” boards cleared. |
| 2026-11-15 ~18:08 | #409 poke lean finger-vs-hips merged |
| 2026-11-15 ~18:03 | #408 unify cast lighting merged |
| 2026-11-15 ~17:55 | #407 idle upright planted v3 merged |
| 2026-11-15 ~17:44 | #406 audible pitch/male/sink merged (R10 phone still open) |
| 2026-11-15 ~17:36 | Owner R10: pitch variants inaudible + only Yue-F works / wrong speakers + male sounds female → shipped as #406 |
| 2026-11-15 ~17:02 | Continue audit: tip `1417198` (#399–#404 on main); Pages live (`last-modified` 08:58 UTC · run `43696764165`); board was stale at `a50695b` — docs honesty refresh; Outstanding still human-only |
| 2026-11-15 ~16:52 | #403 Story quality on main; bible tip after product ship (#404) |
| 2026-11-15 ~16:40 | Owner ask: lang F+M = Yes (#363/#395); pitch buttons were Partial (#374 auto-only) → shipped selectable deep/mid/bright as #400 |
| 2026-11-15 ~15:52 | Post-#397: Pages confirmed live (`last-modified` 07:29 UTC · run `43689990439`); tip `a50695b`; resume/history/nonsense themes already shipped — Outstanding still human-only |
| 2026-11-15 ~15:21 | Post-#396: Pages confirmed live (`last-modified` 05:04 UTC); agent nonsense Vitest 78/78; Outstanding stays human-only (phone smoke + owner nonsense OK); board tip → `e52ff02` |
| 2026-11-15 ~12:53 | #393/#394/#395 → Done on main; Pages already rebuilt from #395; Outstanding = nonsense verify + phone smoke; no-history-resume already shipped (#331/#366) |
| 2026-11-15 ~01:56 | Status board: #385/#386/#387/#388/#390/#391/#392 → Done; Outstanding = caption de-dupe / blend-back / Yue-only voice / Pages+phone smoke |
| 2026-11-15 ~01:43 | Merged #387 gate; #390 poke; #391 sing; #388/#392 next |
| 2026-11-15 ~01:32 | Rebase #385/#387/#388 onto main after #386; keep combined Outstanding board |
| 2026-11-15 ~01:30 | Full ask board; #386 merged; merge #385/#387/#388; ship poke/sing/idle |
| 2026-11-15 ~00:42 | Story select: large cast + small scene inset; story room badge + opening line (not chat hello) |
| 2026-11-15 ~00:38 | Gate Test my sound: no label flip; reserve hear/mic/geo; same-tap pre-open speakers+mic+location |
| 2026-11-15 ~00:32 | News one-speak harden merged #386 (facts-only + one headline sheet) |
| 2026-11-14 ~22:50 | Fix dance-too-soon on typed/chip/showcase paths; preview synth no-stack over insurance clip |
| 2026-11-14 ~22:15 | Live Pages smoke OK; closed superseded #154/#240; added `PHONE_SMOKE.md` |
| 2026-11-14 ~17:55 | Continue audit: regression Vitest 46 pass (dance/music/gate/card/pitch); no new code scope |
| 2026-11-14 ~14:57 | Owner approved white-pupil image v1 — loop Done |
| 2026-11-14 ~14:30 | Pages verify #379 gate location strings live; white-pupil v1 re-surfaced for owner advice |
| 2026-11-13 ~08:35 | Location Allow on PreChatAudioGate + once-per-tab prime (`amoji.geo.primed`); Start skips after gate · #379 |
| 2026-11-13 ~05:50 | Merged #374 pitch tiers, #375 one-voice card, #373 phase chips, #362 dance gate, #363 voice gender, #364 music ask; closed superseded #361/#365 |
| 2026-11-12 23:29 | Demo-phase adds AI news / personal / secret / joke / poem / tip (+ rotate facets) · #373 |
| 2026-11-12 evening | Outstanding pack: statement SCENE_LINES + Start mic preflight + merge #371 |
| 2026-11-12 evening | Freeze hang/soften/shoulder mid idle A→B; skip same-clip t≈0 refresh snap |
| 2026-11-12 evening | Harden card-greet insurance clip (no pre-play sink pin; hold until gTTS sticks) |
| 2026-11-12 evening | Pin poke SFX to zone map — same location always same clip |
| 2026-11-12 morning | SFX #1–23 wired: keep/archive/delete + RECORDED_POKE_ZONE; push/merge poke-sfx |
| 2026-11-12 late night | Harden leftover 想傾/想聊 banks; owner re-reported cloudsea/asks/spin — still not on live Pages until PR #366 merges |
| 2026-11-12 late night | Card-greet gesture clip `b7848bc`; fonts CI flake cherry-pick |
| 2026-11-12 night | Re-port spin-to-back fix; SFX #1–23 notes received (still Outstanding) |
| 2026-11-12 evening | Ban topic-menu asks; fix silly cloudsea ambient |
| 2026-11-12 | Bible created; mic default-open; rolled in prior PR #366 rules |
| 2026-11-11 | Rules: poses, gate, Yue pace, ask policy, news, UM→bar, pupils, recipe/continue, loud sound test |

---

## Agent checklist (every turn that touches product)

1. Read **Standing rules** for the area you touch.  
2. Log the owner ask in `OWNER_REQUEST_LOG.md` the same turn.  
3. Update **Done / Outstanding / Change log** the same turn — always.  
4. Prefer fixing regressions over new features if they conflict.  
5. Image look issues: prompt → generate → show → one question. No busy tests unless asked.  
6. Do not mark Outstanding done without a commit **or** explicit owner confirmation (device verify stays Outstanding until they say OK).

### 72. Staged multi-LLM waiting: tiny loading / funny / comforting role LLMs run while the answer LLM works (2026-12-29, J-232)

> 「Try to use two or three LLM to fix the loading slow problem」 · 「other LLM can help to think the loading phase and some for funny waiting phase and one for comforting phase and finally LLM give the answer」

**Rule:** Do NOT race multiple LLMs for the final answer. Split waiting by role: while the answer LLM runs its slower search/summarize/reply chain, three tiny role-specific LLM calls (28-token cap, ~2.4 s deadline) run in parallel — **loading** (what she is doing), **funny** (short playful remark), **comforting** (short calming reassurance). Each speaks live in the character's locked TTS voice, rotates loading → funny → comforting, and is cut immediately when the answer arrives. Any missing/late role falls back seamlessly to the pre-recorded waiting MP3 clips; waiting lines never enter chat history.


**Superseded 2026-12-30 (J-233):** Owner (Pixel, Designer): "The loading phase should use pre record or use TTS direct read without llm" — J-232's role-LLM waiting calls (loading / funny / comforting) are removed from the reply wait. The loading phase uses only the fixed localized waiting bank: pre-recorded MP3 clip when its baked speaker matches the character's locked voice, otherwise direct fixed TTS in her locked voice; no LLM role calls. See rule 73.

### 73. Loading/waiting audio uses pre-recorded clips or direct fixed TTS — NEVER an LLM; never a stop line or a bare "ha"/"he" sound (2026-12-30, J-233)

> "before reply my words , it will reply "lets stop in here." ... during loading or before loading , it will reply a "ha" "he" sound ... Please no need that "lets stop here" and the loading voice "ha" is weird,  as I said, you can use, "let me think..." "let me search the web...."" · "As I said before. The loading phase should use pre record or use TTS direct read without llm"

**Rule:** The loading/waiting phase must NOT call any LLM to generate loading/funny/comforting lines (J-232 role-LLM calls removed; no extra filler request fires during the wait). Use the fixed localized waiting bank: pre-recorded MP3 clips as primary/default when the baked clip speaker matches the character's locked voice (J-213), or direct fixed-bank TTS in the character's locked voicePin as the fallback (same serial queue, captions muted, cut immediately on answer). Waiting/loading speech must always be a meaningful status line — "Let me think...", "Let me search the web..." (localized for yue/zh/ja/en) — never a meta/stop/ending line ("Let's stop in here.", "Let's stop here.", "goodbye", "As an AI...") or a bare laugh/grunt/filler sound ("Ha", "He", "Hehe", "Hmm", "Um", "はあ", "哈哈"). `sanitizeWaitingLlmLine` rejects/strips them before direct TTS and the reply shape/sanity guards drop/reject leading stop/meta sentences or bare vocal fillers so they can never be shown or spoken; a waiting job never takes a sentence-lead vocal/laugh burst.

### 74. Full-duplex barge-in: the owner can always stop her by talking — the barge bar is capped, the echo bar is only for upload (2026-12-30, J-234)

> "and once it talks, I cannot stop her talking even I said anything, may be mic disable or something.  as I said, normally I can stop her when I talk, and she will continue her words or reply for my new topic.   you can learn the process from CHAT GPT or GROK CHAT. etc."

**Rule:** While she speaks, the capture stays armed and the barge threshold must be reachable by normal speech. Model it once in `lib/barge-gate.ts`: the live barge bar is `max(base, min(0.07 RMS, measuredBleed * 1.35))` — never the old sticky `bleed * 1.9` latch, because a guard beat can sample the owner's own voice (J-228 re-arms it every sentence) and latch it against him. Keep the conservative 1.9× bar only for `attributableToPlayback` (pre-upload echo attribution). Her steady speaker bleed staying under the capped bar must not self-interrupt. On barge: hard-stop her speech, keep the mic live, permit `interrupted-turn` resume for a short backchannel (continue her words) and answer a new topic; do not leave the mic deaf after the cut.

### 75. Music has two explicit phases — Phase B CORS files default (dance / lip-sync / sing), Phase A streaming handoff (character stays still) (2026-12-31, J-022)

> "use both A and B, give me a phase button in the chat room and let me select which one is better"

**Rule:** The chat room has one persisted **Phase** button above the numbered music rail (`lib/music-phase.ts`, stored in `amoji.prefs.v1` as `musicPhase`). The default stays **Phase B · CORS files** (J-229/J-230: in-app CORS-clear files + dance / lip-sync / sing). **Phase A · Stream** opens a YouTube / YouTube Music / Spotify search in a new tab (a static Pages app has no server/API key for raw cross-origin playback) and must **honestly stay still**: never start a local CORS bed, never dance / lip-sync / sing to cross-origin audio, and keep the search box + open links visible if the tab is blocked. Toggling to Phase A stops any playing local bed and clears body motion; the button/status and rail labels say why. Never fake an in-app YouTube player or fake motion.

### 76. Faster replies use three explicit LLM roles — fast temporary reply, mid reply, long-analysis final answer — while loading stays LLM-free (2026-12-31, J-235)

> "make the reply faster using few LLM , one for long analysis final answer, one for fast tempory response, one for mid reply."

**Rule:** Reply speed uses one explicit three-role model in `lib/reply-roles.ts` (not a resurrection of J-232's waiting LLMs): **FAST temporary** (lean prompt, 4-turn history, 160-token cap, 4.5s budget) emits and speaks a short, substantive answer right away; **MID** (mid prompt, 6-turn history, 300-token cap, 8s budget) gives an everyday answer or an intermediate update; **DEEP final** (rich prompt, 8-turn history, 900-token cap, 10s budget) runs the long analysis/Web search and replaces or cleanly completes interim replies. A lower role may never overwrite a higher interim role; identical/near-identical text is never re-voiced or duplicated in captions/history; a failed or slow role degrades to the next role/final without blocking the turn. The **loading/waiting phase stays LLM-free** (rule 73 — pre-recorded clips or direct bank TTS only); the FAST role is a real answer to the owner's question, never a "let me think" meta-acknowledgment. All three roles speak in the same locked character voice (rule 55 / J-213, J-016) and script language (J-226). Barge-in / stop cancels all in-flight role requests and cuts interim audio immediately (rule 74 / J-234); the final answer cuts superseded interim audio before speaking.

### 77. Every character has a canonical Japanese adult story dossier; every LLM lane answers from it with a positive, encouraging, caring tone (2027-01-01, J-236)

> "give each character a story setting, personality, characteristic, age, all from japan, all over age 19, city born , etc.  all kind of setting and make the LLM answer based on these settings.  make all of them positive thought and encouraging.  bring happeness to the user and caring"

**Rule:** `lib/character-settings.ts` is the one explicit model for character identity narrative: every playable character in `ALL_CHARACTERS` (175 VRM cast ids covering all languages/genders plus the Pixel/Mira face companions) has a dossier with story setting, personality, characteristics, daily life, favorite things, an adult age of 20–32 (clearly over 19, never a minor), origin **Japan**, and a Japanese **city-born** birthplace (Tokyo, Osaka, Kyoto, Yokohama, Nagoya, Fukuoka, Sapporo, Kobe, Sendai, Hiroshima, etc.). Non-Japanese art-pack/stage labels are reconciled honestly as production labels while the character's in-world origin is Japan; ids, display names (J-110), voice locks (J-213) and script-language routing (J-226) never change. Every prompt lane (FAST, MID, DEEP/full, `/api/chat` and ChatPanel persona) injects the selected character's dossier and a testable positive-caring tone directive (positive thinking, encouraging, caring, bringing happiness, never harsh/negative/discouraging, healthy boundaries, honest AI-companion disclosure, no harmful/unrealistic fabrication) — see `tests/j236-character-settings.test.ts`. The J-183 adult card birthplaces are Japanese cities too so deterministic card answers never contradict the dossier.
