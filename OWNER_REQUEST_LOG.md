# Owner request log (repo index)

**Full log:** `/cursor/stores/self/OWNER_REQUEST_LOG.md` — append every owner ask the same turn.

**Last updated:** 2026-12-29 (Asia/Hong_Kong)

## 2026-12-29 — Let the character dance when listening to music and sing when singing

**Owner ask (verbatim, Pixel/Designer):**

> `I’m please let the character dance when listen music and sing when singing. I have selected moment poses for you accordingly long time ago.`

**Folded into the same J-230 ship (same day, verbatim):**

> `Different song or music use different dance poses movements.`
>
> `Slow song use slow move. Fast song use fast moves.`

**Ledger:** J-230 (`r2026-12-29.546`). Root causes: listen rail rows and the offered `listen music` show passed `listenOnly = true` to `beginShow`, and `beginPerformanceSession` disarmed `pendingBody = null` when `listenOnlyBed` was true, so music played over a frozen idle; `MUSIC_MOTION_CLIPS.listen` was `lib_C41` (static ListeningToMusic) instead of his dance moves; `musicMotionClipIds` always started at one fixed owner pick; live ditty paths called `triggerMove('sing')` without the Sing performance profile/hold. Fix: listen now arms the dance body and maps to the owner-selected dance pool (per-character dance pin → enabled dance rails/採用 → J-004/J-031 `OWNER_DANCE_CLIP_IDS`); sing uses the singing/owner sing motion and `startLiveSingShow(ms)` for live ditties; audio stop still returns to idle; explicit "just listen / no dancing" keeps `listenOnly: true`. Per-track distinctness + tempo: `musicMotionClipIds(..., { trackId, style })` picks deterministically by track id inside its tempo bucket, stable per track (owner listen rows 4–7 → `lib_C113`/`lib_C114`/`lib_C118`/`lib_C119`; owner songs → `IdleMixamoHappy`/`Sing`/`lib_C120`, honest that only one dedicated `Sing.vrma` exists). Tempo from `MEASURED_BPM` or the catalogue style prior (jpop 128 / uspop 112 — heuristic, no measured stream BPM): ≤95 BPM = slow → calm owner poses (`lib_C112`/`lib_C121`, `Sing`/`lib_C120`) with timeScale 0.65–0.90; >95 BPM = fast → energetic owner poses with timeScale 1.05–1.45. Awaiting real-phone smoke (`ROW: dance-sing-music`).

## 2026-12-28 — All music and song not working (second return of the silent-music class)

**Owner ask (verbatim, Pixel/Designer):**

> `All music and song not working. Buy it works before. Long time ago.`

**Ledger:** J-229 (`r2026-12-28.545`). Rule-16 rewrite of the playback seam as one tap-to-sound model. Root causes: (1) demo phase chips `listenMusic`/`listenSong`/`singSong`/`music`, music pick chips, typed/spoken music-song asks and offered sing/dance shows called `beginShow` without `immediate: true`, so `sayLocal(intro)` then `whenSpeechIdle(startBed)` started the bed 6–10 s after the tap — beyond the iOS user gesture; (2) on Apple touch `playClip` awaited `ac.resume()` + `fetch`/`decodeAudioData` before `play()`, and `armClipFromElement` routed same-origin elements through a suspended WebAudio context even when not running (currentTime advances, silence); (3) a failed Mixkit stream tried curated Jamendo (another external CDN) before a bundled local clip; (4) `haltClip` assigned `src=''` which fetched the HTML shell as audio. Fix: every music/song button starts audio synchronously inside the tap with a text-only intro row; Apple plays local clips through native `<audio>` immediately; suspended contexts are never tapped; failed external streams fall back to bundled local clips first; speech duck only lowers gain. Verified this turn: all Mixkit listen URLs (727/772/897/97) HTTP 206 `audio/mpeg` CORS `*`, all 82 catalogue local clips exist and are non-silent (ffmpeg), live Pages audio HTTP 206. Awaiting real-phone smoke (`ROW: music-dead`).

## 2026-12-28 — No reply / stays still / mic cannot detect voice after a few replies / slow reply

**Owner ask (verbatim, Pixel/Designer):**

> `It always has not reply at all. Just stay still or cannot detect my voice after around few reply. And the reply very slow.`

**Ledger:** J-228 (`r2026-12-26.544`). Root causes traced: (1) `lib/voice-activity.ts` `vadStep` learned the noise floor on every frame where `voiced` was false, so her own TTS speaker bleed (~0.05 RMS, below the echo bar) ratcheted `floor` to `VAD_FLOOR_MAX` after a few replies (bar ~0.198 RMS → normal speech 0.02–0.08 deaf); fixed with `freezeFloor: speaking || inGuard` plus echo-guard restart at real audio start (`speechAudioStartSeq`). (2) `ChatPanel.send` dropped a repeated ask when a leftover unanswered row survived a timed-out/failed/interrupted turn; now only an in-flight duplicate is dropped, busy turns are always superseded, empty cleaned replies speak the localized failure line instead of retiring silently, and `mic-close` starts a fresh timeline per utterance. Stream repaint coalescing cuts per-token panel re-renders. Awaiting real-phone smoke (`ROW: stall-after-few`).

## 2026-12-27 — Mixkit 403 fallback popup never disappears and blocks the chat box

**Owner ask (verbatim, Pixel/Designer):**

> `Mixkit 封鎖咗原本嗰段 preview（403），改播內置嘅「Jay」。`
> `This pop up won’t disappear and continue Blocking the chat box and cannot see the words.`

**Ledger:** J-227 (`r2026-12-26.543`). The music-rail notice was an absolutely positioned toast floating above the rail over the chat history with no timer and no dismiss control, and its state was only cleared on another rail tap. It is now an in-flow pointer-events-none row below the rail (only the × button is tappable), auto-dismisses after 4 s (timer cleaned on change/unmount), is dismissible, and clears on bed play/stop/new music ask. The exact 「Jay」 copy is the pre-J-220 static fallback string (`railFallbackNote`); current listen rows play their own Mixkit URLs (727/772/897/97 all HTTP 200). A runtime stream failure still names the stand-in bed briefly when it actually starts.

## 2026-12-27 — Japanese reply in Cantonese chat room spoken with no voice

**Owner ask (verbatim, Pixel/Designer):**

> `I asked Japanese in Cantonese chat room: はじめましてよろしくお願いします。`
> `It reply my in Japanese but no voice out at all:`
> `岡本 麻由`
> `はじめまして`
> `よろしくお願いします！`

**Ledger:** J-226 (`r2026-12-26.542`) — note: the parallel mic-close PR took the earlier J-225 / `.541` slot, so this row is J-226 / `.542`. A reply's spoken language now follows its own script: kana-bearing text is voiced in Japanese with the character's Japanese identity (`gtts tl=ja` → Edge `ja-JP-NanamiNeural` → `ja` synth) instead of the yue identity (`zh-HK-HiuMaanNeural` / `tl=yue`) that 502s on kana and settled silently behind the J-213 lock; shaping keeps Japanese script intact. English/Cantonese replies in the same room are unchanged.

## 2026-12-27 — iPhone mic still slow to close/caption after speaking (6994 ms trace)

**Owner ask (verbatim live trace, Pixel/Designer, iPhone Safari, route `iPhone咪高風`):**

> `mic#2 · tap→close 6994ms · rule:segment:spoke · ms:3369 · peak:1.000 · voiced:15/31 · pcm:worklet · sttWait:1056ms · route:iPhone咪高風`

**Ledger:** J-225 (`r2026-12-26.541`). Rule-16 close-seam rewrite: `lib/mic-utterance.ts` + new explicit `lib/mic-close.ts` ledger/decision model; close cut at first confirmed quiet VAD frame (500 ms → 100 ms = two quiet ticks); provisional partials stop at closing (`isClosingUtterance` + `SttPartialRunner.onClosing`) so the final `/stt` no longer races them through the tail; always-on capture arms at chat entry without waiting for the 3D model (removes the invisible ~2.5 s lead); trace note now prints lead/talk/tail/sttRtt so `tap→close` adds up.

## 2026-12-26 — weather/location lookup says unknown even though browser location is granted

**Owner ask (verbatim):** 「未來幾日天氣預報點呀？」 / 岡本 麻由：「我仲未知你喺邊，請喺瀏覽器批准定位，或者去設定 齒輪 寫城市，再問天氣。」 + "Same old problem. It cannot detect the location even I have open the location."

**Ledger:** J-224 (`r2026-12-26.540`). Rule-16 location seam rewrite: forecast horizons (「未來幾日」) are never extracted as a city; Permissions API `granted` overrides a stale deny flag; cached place, Settings city and the /select gate's pre-warmed fix are reused in chat; failed geocode falls back to device/IP location; multi-day forecast asks answer from the real 7-day Open-Meteo data instead of the 「我仲未知你喺邊」 refusal.

## 2026-12-26 — every phase button rotates question + answer (and music/song)

**Owner ask (verbatim):** "For all the phase button. As I said before. Always Change the question and answer every time press it. It can loop ten to twenty type of questions and answer or music or song."

**Ledger:** J-223 (`r2026-12-26.539`). Every demo-phase chip rotates 10–20 paired Q/A variants and loops cleanly; music/song chips rotate 10–20 asks/tracks/ditties.

## 2026-12-20 — chat send button shows a question mark

**Owner ask (verbatim):** 「the lower right corner of the chat room, the button beside the text input box, should be a send button, but now the button display a ? sign, actually is was a arrow sign before, don't know why now changed into a ? sign.」

**Ledger:** J-188.

## 2026-12-20 — after mic/location/voice → character select; history by character

**Owner ask (verbatim):** 「actually after the mic on location on voice on page, should enter the character selection page instead of chart room, and please refresh the chart history box every re enter the room with new character. keep the same history if use the same character」

「chart」 means chat. This replaces J-175's clear-history-on-every-room-enter.

**Ledger:** J-185.

## 2026-12-19 — 491 mic mishear, words vanish, reply with no phrase

**Owner ask (verbatim):** "I am testing the 491. The mic still have problems. I say every words it will mis recognize my words. And turn into a very different phase. And then the strange words will then disappear and the character will reply me while there are no phase at all. Very strange. I don’t know it is mic problem or llm problem or voice analysis problem"

**Device:** first not stated; later 「I use iPhone safari」.

**Follow-up (verbatim):** said 「今日有什麼新聞？」; caption 「有什麼三百五」; 中野 由紀子 answered 三百五; sticky bottom 「有没有参照」.

**Later (verbatim, live still `.491`):** said 「而家係咩時間及天氣？」; first caption `messitsxzaxs`; continue-later with no character name; then `什麼時間和天氣?`; weather reply asked for location.

**Ledger:** J-177. iPhone Safari = recorder + `/stt`. First `messitsxzaxs` is Whisper `/stt` text from the short partial WAV, painted on `.491` with no gate. Continue-later is J-175 quiet-room barge. Second caption is the later full-utterance `/stt`. Deformed Mandarin is Whisper `zh`. Weather location prompt is a separate bug. **Not done.**

## 2026-12-18 — top Back too large

**Owner ask (verbatim):** "The back button on the top seem too large."

**Ledger:** J-165 → `r2026-12-13.481` (with J-164 on PR #881).

## 2026-12-17 — please fix the mic (.479 iPhone Safari)

**Owner ask (verbatim, 22:20 HKT):** "please fix the mic"

**Owner report (verbatim, 22:25 HKT):** "I have tested the 479 version in iphone safari, seems it take a very long time recognize my voice.  and sometimes it can recognize my voice, but not every time can, and even it can recognize my voice, it take a very long time and only very small part of my voice and it will translate to other language, sometimes english, sometimes simplified chinese, but actually I have selected traditional chinese.   the reply should based on my selected language.  and the reply should be real time and sync with caption, like Grok bot talk and chat GPT talk."

**Ledger:** J-164 → `r2026-12-13.480`. **Mic is not fixed** until `ROW: mic-lang-caption`.

## 2026-11-30 — idle/poke buttons must not cover the character

**Owner ask (verbatim):** "I can see you added the idle buttons at the chat room, but while I
select the button, you have blocked the view of the character, can you please make the button
one by one showing at the chart room, using very small number buttons, at the chat room left
side or right side empty space, so I can see the character immediately while I selected the
button. and beside the idle button, please add the POKE voice buttons on the chat room empty
spce. left side idle buttons, right side poke voice button."

**Cause:** the r282 in-chat picker (`components/IdlePickerSheet.tsx`) was a `fixed inset-0
z-40` bottom sheet with a `bg-black/45` scrim and a panel up to `78dvh`. Tapping its trigger
covered her, by construction — the sheet was the feature.

**Change:** the sheet and its trigger are deleted. `components/ChatIdlePokeRails.tsx` mounts
two narrow columns in the side margin of `/chat`: left = the same idle rows, one numbered
chip per row; right = every shipped poke line from `lib/poke-speech.ts` (head 1–3, side 4–6,
front 7–9), played through the existing `playPokeBurst()` (voice path unchanged, no motion).
Auto rotation is chip `↺` at the top of the idle rail. No overlay, no entrance animation,
44×44 tap boxes around 22×22 visible chips. Geometry lives in `lib/chat-rails-geometry.ts`
and is asserted against the camera-derived projected character column (35° FOV, 2.15 m home
distance, 0.48 m standing arm span).

**Not done — needs the owner's phone:** `ROW: chat-rails` at the top of
[`docs/PHONE_SMOKE.md`](./docs/PHONE_SMOKE.md). **Merged ≠ Done.**

## 2026-11-24 — side poke broken a second time; now pinned by numbers (r291)

**Owner ask (verbatim, on live r290):** the front/back poke "is correct … the front poke will result in back blend" — **do not regress it** — but "the side poke also blended to the opposite side", and "the poke area of side is too small and always result in poke front and back even I poke on the side. please make the side area larger and make the blend opposite".

**Why it keeps breaking:** the lateral lean has been flipped before (#443/#554 encoded "recoil away"; r286/#562 restored same-side). r291 removes the *source* of the ambiguity instead of negating a sign at the end: the lateral component of the fall is anchored to the finger's screen side by reflecting **only** the camera-right axis (`flipPokeFallToFingerSide` in `lib/poke-hit.ts`), while the camera-forward component is preserved bit-for-bit, so r290's axial front/back lean is untouched. The side boundary now comes from the shipped torso (`a≈0.17 m` half-width, `b≈0.13 m` half-depth): `|s| > 0.55|f|` and `|s| > 4 cm` (was `0.9|f|` and `3 cm`), i.e. the lateral band is the outer ~60% of her half-width instead of the outer ~43%; a depth-dominated camera ray on a side-zone hit is promoted to `frontLeft`/`frontRight`/`backLeft`/`backRight` rather than resolving as `front`.

**Pinned by tests:** `apps/web/tests/poke-side-lean.test.ts` asserts the numeric sign of the lateral output (screen-left → `fall.x < -0.5`, `chestRoll > 0.6`, `headZ > 0`; screen-right → exact mirror), that dead-centre and ≤4 cm taps stay axial, that a realistic half-width flank hit is not `front`, and that the r290 front/back numbers are unchanged. `apps/web/tests/poke-lean-direction.test.ts` drives the real `seed-san.vrm` and checks head **and** chest move to the finger's side in both directions. A future sign flip must fail those assertions, not merely "differ from the other side".

**Not done — needs the owner's phone:** `ROW: poke-side` at the top of `docs/PHONE_SMOKE.md`. **Merged ≠ Done.**

## 2026-11-23 — four long-standing bugs, and a blanket approval to proceed

**Owner ask:** four bugs that previous agents could not fix: (1) the voice buttons exist for many languages but only Cantonese works, and some languages surface under the wrong speaker; (2) character and voice cards should speak a greeting when tapped; (3) the poke motion direction and the poke reaction sound are always wrong; (4) during a song the character should sing, and during music she should dance on the beat.

**Owner decisions this day:**
- **Poke interrupts speech.** Offered "cut the sentence so the impact is heard at once" vs "wait for the sentence to finish"; owner chose **interrupt**. She may stop mid-word — that is intended and must not be reported as a defect.
- Approved merging the r285 train (#564 #563 #565), the r286 train (#562), and the r287 train (#568 #569 #570 #566 #567) in order.
- Approved closing nine superseded stale PRs and reviving four (#527 → #566, #531 → #568, #539 → #569, #526 → #567); #20 CosyVoice stays on Hold.
- **Blanket approval:** "I simply allow all your actions. No need to ask me for permission" — proceed without per-action confirmation; keep reporting what shipped.
- Confirmed continuing after two agent attempts were stopped mid-run.
- **Resume after a poke (new ask, same day):** "how about the poke will stop the talk, but after the reaction, the character will say something to resume the previous talk." The cut stays as decided above; the change is that the interrupted conversation reply is picked back up after the reaction instead of being lost.

**Shipped (code):**
- **r285** — voice chain now ends gTTS → Edge → device `speechSynthesis` (the last hop used to refuse, so a failed network tier meant silence); locale-restricted synth pool so Japanese text can no longer get an English voice; `referrer: same-origin` so Google `translate_tts` stops answering 404; RMS/spectral visemes and spectral-flux beat detection replace the wall clock; six VRMA files stripped of dead FBX image blocks.
- **r286** — poke impact clip and reaction line land inside `POKE_REACTION_MS`; poke cuts speech via the existing `stopSpeaking()` path; R13 same-side lateral lean restored after #554 mirrored it and rewrote the tests to defend the mirror.
- **r287** — live-Pages verification in CI reaching four owner-picker markers; resource library index re-measured; open web search revived for general questions; kung-fu speech gated on real motion; repo-hygiene guard.
- **r288** — rest-hips sign normalisation so the seven freed dance clips bounce up instead of sinking (146 of 153 clips byte-identical).
- **r289** — poke resume: before the poke cut, the active resumable conversation line is snapshotted through a narrow `LineQueue` accessor; after `POKE_REACTION_MS` and her reaction line, she re-speaks that line (line-level, from its start) prefixed with a short same-language resume phrase. Only chat replies are tagged resumable, so poking a reaction / card greet / preview / filler / announcement stays a hard cut. A new user turn, mute, card audition, dance/sing show or martial clip cancels the continuation; a second poke replaces it (one pending resume at most).

**Also fixed today, not a revision:** the primary checkout's `apps/web/node_modules` and the `.pnpm` package directories had been emptied by a `git worktree remove` that followed a junctioned `node_modules`; repaired from the local pnpm store. Two orphan worktree directories with live `node_modules` junctions into the primary were unlinked and removed. Four merged worktrees pruned.

**Not done — needs the owner's phone:** all five fixes are merged and live, none is device-verified. Rows are at the top of [`docs/PHONE_SMOKE.md`](./docs/PHONE_SMOKE.md). **Merged ≠ Done.**

## 2026-11-22 — owner idle picker with C-codes

**Owner ask (verbatim intent):** "how about add small button beside the character in the chat room, and let me press and select one by one, give each of them a number C18, C16. etc."

**Repo state at logging:** docs fast-forwarded on `main` (`764f8bb7` = r280 docs). The stack has since merged into `main` at `9cda0774`: `cursor/idle-rail-honesty-0340-0eac` (#557, r281) → `cursor/idle-picker-c-numbers-0340-0eac` (#560, **r2026-11-19.282**). Merged in order docs → idle-rail-honesty → idle-picker.

**Shipped in r282 (code):**
- Small idle button beside the companion canvas (`components/IdlePickerSheet.tsx`), bottom sheet with one row per idle.
- Rows carry the C-code prominently: owner 採用 **C14 / C15 / C16 / C18** plus new Shapeweld **C156–C160 / C164 / C165**; L-code fallback for Sam/RPM.
- Tap = pin + immediate live swap; **Auto rotation** clears the pin; pin persists per companion in `amoji.idlePick.v6`.
- C164/C165 labelled **feet-planted** — the alternatives to the floating Mixamo C16/C18.
- 7 Shapeweld VRMAs copied to `public/models/anims/lib_C156…C165.vrma`, library #127–133, **not promoted onto curated rails** (`CHAT_IDLE_CURATED` stays 39).
- 11 universal CMA reaction SFX appended (`haha`→laugh, `hmm`→um aliases); existing 1–94 clip indices unchanged (male block now #100–#110).

**Phone smoke Outstanding:** does the button sit comfortably beside her on a Pixel/iPhone, do rows fit without horizontal scroll, and does a pinned idle survive reload? See [`docs/PHONE_SMOKE.md`](./docs/PHONE_SMOKE.md).

## 2026-11-22 — Cantonese voice pool: only WanLung / HiuMaan / HiuGaai

**Owner instruction (verbatim intent):** “only use those 3 voice:（WanLung 男 / HiuMaan 女 / HiuGaai 女）”.

**Owner decisions recorded the same turn:**

- Edge `yue` pool = exactly `zh-HK-WanLungNeural` (M), `zh-HK-HiuMaanNeural` (F, calmer), `zh-HK-HiuGaaiNeural` (F, brighter).
- Keep `Sin-ji` / `Sin-ju` (Apple) and Android `zh-HK` as the **fallback tier** — do not strip the OS voice tier.
- **No paid TTS APIs.** Doubao / Volcano Engine / Speechify explicitly rejected (proprietary, no third-party licence). No new vendor.
- No Apple Enhanced/Premium download guidance.
- Variety now comes from `basePitch` / `baseRate`, not a fourth speaker.

**Branch:** `cursor/yue-three-voice-0340-0eac` from `main` `764f8bb7` · **r2026-11-19.284** · guard `apps/web/tests/yue-three-voice.test.ts`. **Merged into `main` at `9cda0774` (r284, PR #561); Pages is live on r284.** Voice quality still needs a real-phone check (`PHONE_SMOKE.md`) — not Done.

## 2026-11-22 — r280 docs sync + 2026-11-21 handoff pack folded into repo

**Repo state at logging:** `main` = `99896449` = **r2026-11-19.280** (clean, synced). r271–r280 landed via #553 #554 #543 #545 #548 #534 #535 #555 #530 #556.

**Docs-only change** (branch `cursor/docs-r280-sync-0340-0eac`): headers in `PROJECT_STATUS.md` / `PHONE_SMOKE.md` / `AGENT_SMOKE.md` / `USER_PRODUCT_BIBLE.md` / `VOICE_SOUND_INVENTORY.md` now read r280; 2026-11-21 pack folded into `docs/HANDOFF_2026-11-21/`. **No product code, no `APP_REVISION` / `sw.js` / `revision.txt` bump.**

### Binding constraints recorded from the 2026-11-21 pack

- **Do NOT merge:** #536, #537, #533, #524. **#544 closed unmerged**, superseded by #549–#551.
- **HOLDs:** NanoBanana, PSX, BreathCalm, CMA00350–431 want/skip, head/body swap. Kokoro / Piper / Cosy **not bundled** (Cosy / JyutVoice listing-only, skip NC). **No Higgsfield without Mon.**
- **No Cursor Flash / pool Flash / Cloud** without explicit go (Path B = desktop DeepSeek Flash via OpenRouter).
- **CMA range:** repo truth is `docs/owner-resource-manifest.json` → `cmaWant` = **10 ids** (350, 351, 354, 359, 360, 363, 364, 365, 366, 318). The “–431” upper bound in the pack is GrokBot's **external gallery range**, **not** repo truth.
- **Blocking question for Pixel:** on the first screen after an **r280 hard refresh**, do **C14 / C15 / C16 / C18** look **planted or floating**? Fallback is Rocketbox from `D:\Blender\...\animations\idle\rocketbox\` (25 FBX — needs a real Cxx ↔ filename map first: `f_/m_idle_{breathe,neutral}_0N.max.fbx`). Next stamp would be **`r2026-11-19.281`**. **Never ship C186 / C187 / C188 / C191.**
- **r280 owner 採用 set:** `ID-R04, ID-R05, ID-R10` + the four clip ids; `idleRailNums` stays `[4, 5, 10]` — clip 採用 must not promote curated rails.


**2026-11-17 r182 (`cursor/continue-backlog-0340-0eac`):** Topical news (incl. HK yue AI) — junk-only / empty pools say honest miss; no unrelated recent headline or wiki-only substitute; portal picks use `topicalHeadlineMatches`. Vitest 2199 pass. **Phone smoke:** yue「最新有咩 AI 新聞？」+ junk-feed miss path.

**2026-11-16 r181 (`cursor/finish-all-outstanding-0340-0eac`):** Poke uses pinned chat voice (gTTS/Edge via `speak` + optional zone SFX); dance body survives library bed swap; weather place-ask copy + `primeLocationForChatEnter` on `needsDevice`; mic/dance/story/search-weather from r180 on `main`. **Phone smoke still required** for R10–R13 / card / news.

## Standing rules

1. Log every owner message in the agent store the same turn.
2. Refresh `docs/USER_PRODUCT_BIBLE.md` Done/Outstanding when ship status changes.
3. Merged ≠ Done until `docs/PHONE_SMOKE.md` on device.
4. Do not mark R10–R13 / card / news Done without owner OK.
5. **Consult before swapping defaults:** `docs/OWNER_RESOURCE_LIBRARY.md`, `docs/owner-resource-manifest.json`, `apps/web/lib/owner-resource-manifest.ts`, `docs/SFX_WANT_LIST.md`, `docs/AGENT_MISTAKES.md`, `docs/DATA_ORGANIZATION.md`. (`docs/MISTAKE_LIBRARY.md` was the register until 2026-12-15; it is **superseded** and frozen — read `AGENT_MISTAKES.md`, which carries M-1 … M-21.)
6. No insurance robot card clips; no OS synth primary for card greet.
7. No new SFX deletes without owner map; no `amoji.idle*.v7` without owner OK.
8. **Frozen fix order** (owner 2026-11-16): execute `/opt/cursor/artifacts/FIX_ORDER_FROZEN.md` — stabilize before audio/idle **redesign**; one conflict-prone PR at a time; update `/opt/cursor/artifacts/tasks-list.md` after each merge.

## This pack

| Deliverable | Status |
|-------------|--------|
| Resource / mistake / data docs + manifest | **Merged `main` `193776fca`** (#456) |
| Card voice `e7e20f55` | **Merged `main` `07dd76e3`** |
| P0–P6 stabilization pack | **Merged `main`** — see `docs/PROGRAMMING_PLAN.md`, `tasks-list` artifact |
| Phase A + delivery layer | **Complete** (`#458`–`#462`, `r2026-11-16.167`) |
| Phase B rewrites | **Frozen** until owner names failing `PHONE_SMOKE.md` rows |
| **`main` tip** | **`4463e647`** · agent check: `cd apps/web && npm run verify:live` |

**`main` tip:** `4463e647` · **`r2026-11-16.167`**