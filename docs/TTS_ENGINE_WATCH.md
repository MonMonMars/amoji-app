# TTS engine watch list — reviewed, not shipping

This file records TTS engines that were looked at and **rejected or deferred**,
with the licence blocker that stopped them. It exists so that
`apps/web/lib/voice-catalog.ts` stays the **only** shipping list: a row in the
out-of-repo catalogue, or a line in this file, is never a ship order. If an
engine is not in `voice-catalog.ts` with `shipping: true`, the app does not
serve it, and nothing here changes that.

## 1. Where the review happens

| | |
|---|---|
| Catalogue | `D:\GrokBot_Files\libraries\tts-voices\tts-voices-catalog.html` |
| Location | **Out of repo.** Owner-side file on this machine, maintained by "Chat Voice Scout". |
| Status | **Not a source of truth for shipping.** A `Watch` or even an `OK` badge there means "worth looking at", not "cleared to ship". |
| Size | **606 rows** as of 2026-12-02 15:10 HKT |
| Official sample clips | `previews/` next to the catalogue (also out of repo) |

Entries below were checked against the catalogue card and the upstream licence
texts at the time of writing. The catalogue moves; this file is the dated
record of what the repo decided.

## 2. Watch — do not ship yet

### Flock Speech (Goldfinch / Junco)

Added to the catalogue 2026-12-02 15:02 HKT.

- **What it is.** Goldfinch v0.1 = 11.4M acoustic model + 13.5M Vocos vocoder,
  **44 MB ONNX**, CPU-only, English (US) conversational voice. Sibling
  **Junco** is a clear reading voice (training data LJ Speech, public domain).
- **Expressive tags the card advertises:** `[laugh]`, `[breath]`, `[sigh]`,
  `[lipsmack]`, `[throat]`, `[noise]`. Fillers like "uh" / "you know" are
  written as words, not tags.
- **No voice cloning.** Trained from scratch — not a LoRA of an existing base.
- **Weights: Apache-2.0** — verified on both `flockspeech/goldfinch` and
  `flockspeech/junco` (HF YAML license + LICENSE) and the official GitHub
  LICENSE.
- **Vocos vocoder: MIT** (© 2023 Charactr Inc), shipped in-repo by upstream as
  `onnx/vocoder.onnx`.
- **BLOCKER — phonemiser.** `espeak-ng` / `phonemizer` is **GPL-3.0** and is
  installed separately. The official License section says both are GPL-3.0 and
  are **not included** in the repository. Ours would be the copy that links
  them, so the obligation would be ours, not upstream's.
- **REVIEW — training-data provenance.** Training data is *DisfluencySpeech*,
  released Apache-2.0, but its **texts come from Switchboard transcripts**, and
  Switchboard is distributed by the **LDC under its own licence**. The
  recordings and the released model are new works — the card says so — but it
  also says plainly: *review these terms yourself if your use is sensitive to
  data provenance.*
- **English only.** No Cantonese/Yue, no Mandarin, no Japanese. It does **not**
  help the outstanding owner complaints about Cantonese or Japanese voices, so
  there is no product urgency pulling it forward.
- **Verdict: Watch. Not ship-now.** Do not add it to `voice-catalog.ts` as
  shipping until (a) the GPL phonemiser obligation and (b) the
  Switchboard/LDC provenance wording have been reviewed and written down.
- Official samples exist (`samples/laugh.wav`, `samples/chat.wav`); the owner
  saved `previews/flockspeech-goldfinch-laugh.wav` next to the catalogue.

## 3. Already-known non-shipping engines

`apps/web/lib/voice-catalog.ts` already carries **34** entries with
`shipping: false` (Kokoro, Piper, MeloTTS, Bark, Canto-Nano, Silencio2,
Chatterbox-Turbo, plus Edge voices the free relay refuses), each with its own
`license` and `notes` field. That is the existing mechanism and this doc
complements it rather than duplicating it — the catalog file is the machine-
readable half, this file is the reasoning that did not fit in a `notes` string.

**A new engine needs a contract, not just a catalogue row.** Today the app
ships gTTS plus a proxy-backed Edge neural tier at
`https://amoji-voice.monmonmars.workers.dev`
(`apps/web/lib/edge-tts.ts`). Anything ONNX-shaped — including Goldfinch — would
need a real serving path first: model hosting or bundling, a Worker/browser
inference path, caching, a failure mode when the model is missing, and a voice
budget test. That integration is real work, and it is the reason a 44 MB model
is not "basically free" just because the weights are Apache-2.0.

---

Verified 2026-12-02 (HKT) from the catalogue HTML and the official HF/GitHub
licence texts.
