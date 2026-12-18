# Mic utterance boundary (J-173 / follow-up)

**Status:** J-173 ships the **last surgical patch** on the old capture path. Owner binding rule (2026-12-18):

> 如果今次不行，便獨立重寫

If live **`r2026-12-18.488`** still fails `ROW: mic-partial-wrong` on phone, stop patching. Open an **independent** mic rewrite — own branch, own PR, own ledger row (Bible rule 16; precedent `lib/mic-machine.ts`). Do not fold into another timing tweak.

## Owning layer (proven)

| Evidence | Layer |
|----------|--------|
| J-164 root cause on `.479` | `VAD_END_MS = 700` closed always-on segments after a clause pause → Whisper saw only the first breath |
| J-164 fix → live `.481`+ | Raised to 1.2 s + turn 1.0 s — same **seam**, three files |
| Owner `.487` (J-173) | Still 「only first few words」, slow, later sentences wrong — **second phone failure on the same endpointer** |

## What J-173 changed (not a full rewrite)

- New **`apps/web/lib/mic-utterance.ts`** — single source for recorder (1.8 s), turn (1.5 s), and PC recognizer (1.6 s) trail windows.
- `lib/voice-activity.ts`, `lib/mic-state.ts`, `lib/listen.ts` import those values; no new fourth knob.

## Independent rewrite (if this patch fails)

Unpark separately from J-163 voice lane:

1. One **utterance capture** state machine (segment open → trail → upload → STT) shared by iPhone recorder and PC recognizer backends.
2. Retire parallel partial-STT + final-STT races in `ChatPanel` once the machine owns provisional vs authoritative text.
3. Own PR; do not mix with camera / Animates rows.

Parked broader work: `cursor/j163-mic-voice-rewrite-0340-0eac` (J-163).