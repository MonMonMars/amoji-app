# Amoji project status board

**Generated:** 2026-12-08 HKT (Asia/Hong_Kong)  
**Repo:** [MonMonMars/amoji-app](https://github.com/MonMonMars/amoji-app)  
**Live:** [github.io/amoji-app](https://monmonmars.github.io/amoji-app/) · [`revision.txt`](https://monmonmars.github.io/amoji-app/revision.txt) **= r2026-12-08.391** (matches `main`)  
**Phone smoke:** [`PHONE_SMOKE.md`](./PHONE_SMOKE.md) — the only place an item becomes **Done**  
**Visual board:** [Pages](https://monmonmars.github.io/amoji-app/docs/project-status.html) · repo [`project-status.html`](./project-status.html) — hand-maintained HTML that still carries its 2026-11-17 counts; **this file is the truth**, the HTML is decorative  
**Pixel pickers:** [Pages owner-resources](https://monmonmars.github.io/amoji-app/docs/owner-resources.html) (music · poke · **idle** · **stories** · **news** · **demo** tabs) · local: `cd docs && python3 -m http.server 8765`  
**`main` tip:** **r2026-12-08.391** — the tip SHA moves with every docs merge; read it live with `git rev-parse --short origin/main`.  
**Landed 2026-12-01/02 — #649→#661, `.339`–`.352` (earlier train; still unverified):** music/song ghost hand-spin + body shake (#649) · owner's song/listen picks authoritative (#650) · all audio silenced on leaving chat or opening Settings (#651) · PC mouse-wheel card scrolling (#652) · closer startup framing (1.518 m) + star close-up (#653) · star screen with a quit that quits (#654) · Mandarin's two real female speakers (#655) · real Hipparcos sky, 1 627 stars, draggable, no dependency (#656) · rails honour the owner's idle pick + 7 distinct poke sounds (#657) · serial re-stamp (#658) · star screen no longer buries her close-up (#659) · sky licence verified BSD-3-Clause (#660) · smoke rows `ROW: star-gaze` + `ROW: startup-framing` (#661).
**Landed 2026-12-08 — #730→#741, `.382`–`.390`:** one voice-session owner (#730, `.382`) · capture-strategy ladder (#732, `.383`) · background bed restored on unmute (#733, `.384`) · iOS audio session handed to capture before `getUserMedia` (#736, `.385`) · 50 jokes per language with a shuffled deck (#731, `.386`) · phone stage memory capped + context-loss recovery (#737, `.387`) · hero mic can no longer latch dead (#738, `.388`) · recorder must prove it is recording and always settle (#739, `.389`) · answer the question or say the model failed (#740, `.390`) · owner rules 17–26 recorded (#741, `.390`, docs only).
**Landed 2026-12-09 — #745→#746, `.391`:** a self-contained iPhone mic diagnostic page at `/mic-check.html` (#745, also stripped from the store build) · the microphone rewritten as ONE explicit machine — `lib/mic-state.ts` + `lib/mic-session.ts`, ledger `J-075` — which removes the 1.5 s `SPEECH_PROBE_MS` cap on every chat turn (a turn is now `MIC_TURN_MS` 25 s, floor `MIC_MIN_TURN_MS` 3.4 s, and ends ~2.4 s after the owner stops speaking) and deletes the engine watchdog that reported a slow network as `watchdog:inactive` (#746, `.391`).
**Owner rule — Merged ≠ Done:** every item above (the `.339`–`.352` train and the `.382`–`.391` round) is live and **none of it is device-verified**. Each one still needs a `ROW: … DEVICE: …` report from a real phone in [`PHONE_SMOKE.md`](./PHONE_SMOKE.md).
**Handoff pack (2026-12-02, current):** `HANDOFF_2026-12-02/` in this folder — packed by a parallel agent; that pack carries the long detail, this board stays the short truth if the two ever disagree.  
**Copy-pasteable handoff prompt:** [`HANDOFF_PROMPT.md`](./HANDOFF_PROMPT.md) — the stable entry point for a fresh agent; it points at the current pack and carries the serial. A byte-identical copy is bundled in the pack.  
**Older packs (frozen history — pointer only, do not read as current):** [`HANDOFF_2026-11-21/`](./HANDOFF_2026-11-21/README.md) (r280 snapshot) · [`HANDOFF_2026-11-19/`](./HANDOFF_2026-11-19/README_HANDOFF.md) (r264–r265 snapshot)

## Waiting on Pixel (owner)

**CI:** the **2026-12-09** round **landed** on `main` (**r2026-12-08.391**). Run `cd apps/web && npm run verify:live` — it must print **r2026-12-08.391**. All three stamps agree (verified 2026-12-09 13:36 HKT): `lib/revision.ts` `APP_REVISION` = `r2026-12-08.391`, `public/sw.js` `CACHE` = `amoji-r2026-12-08.391`, `public/revision.txt` = `r2026-12-08.391`; live `revision.txt` and live `sw.js` both read `r2026-12-08.391`. **No live gap.** (This paragraph said `.390` until 2026-12-09; that value is historical.)

**Pixel（粵）:** **r2026-12-08.391** 已經 live。請喺 **第一屏 hard refresh**（見到 amber **Refresh** 就 tap）。**最新 `.391` 一組係 mic 重寫（#746）加診斷頁（#745）— `ROW: R20`–`R23`：講一句足 5–10 秒唔好停，睇下係咪講完先收咪；失敗就照原文引個 detail（唔應該再係 `watchdog:inactive`）；仲唔得就開 `https://monmonmars.github.io/amoji-app/mic-check.html` 撳「開咪高峰」講足 6 秒，再撳「複製全部」貼返嚟 — 唔使 app login。** 上一輪 `.390` 最想試嘅四組，全部列喺 [`PHONE_SMOKE.md`](./PHONE_SMOKE.md)：**① mic 掣連按都要有反應，講完要有真 transcript（`ROW: J-071` / `J-072`）② 講個笑話／問問題要答返你，唔好再出「我喺度㗎」（`ROW: J-069` / `J-073`）③ 讀新聞唔好再讀「附優惠詳情」同 raw headline（`ROW: J-073`）④ iPhone Safari 換人／換衫之後人物唔好突然消失（`ROW: J-070`）**。舊五組仍然等答案：**① 開房距離近咗、個頭有冇被 cut 咗（`ROW: startup-framing`）② 睇星星畫面 — 側面大頭望上天、拖／pinch zoom、quit 返正常 chat 有冇還原 chrome（`ROW: star-gaze`）③ 音樂／唱歌 — 手腕有冇 360° 自轉、身同腳有冇震 ④ 右邊 7 個 poke 掣係咪 7 把唔同聲 ⑤ 國語女聲係咪兩個真唔同人（zh-CN / zh-TW，zh-HK 重複已刪）**。仲有：**C14 / C15 / C16 / C18 四隻 Mixamo idle 係「貼地」定「浮腳」？**

> **Historical:** 2026-11-18/19 嘅 merge ladder（#528 → #543，r248–r266）同 r271–r290 train **已全部 landed**，唔需要再跟。舊 ladder 文件 [`AGENT_FINISH_PIXEL_HANDOFF_2026-11-18.md`](./AGENT_FINISH_PIXEL_HANDOFF_2026-11-18.md) 只作歷史參考。

| Resource | Link |
| --- | --- |
| Handoff state (current) | `HANDOFF_2026-12-02/` — packed 2026-12-02 by a parallel agent; see its `README_HANDOFF.md` |
| Handoff state (frozen 2026-11-21) | [`HANDOFF_2026-11-21/STATE.md`](./HANDOFF_2026-11-21/STATE.md) — r280 snapshot |
| Binding constraints | [`HANDOFF_2026-11-21/README.md`](./HANDOFF_2026-11-21/README.md) · [`PROVENANCE.md`](./HANDOFF_2026-11-21/PROVENANCE.md) |
| **Next stamp** | Nothing above **`.391`** exists on `main` or live (`.391` landed 2026-12-09 with #745–#746), so the next unused stamp is **`r2026-12-08.392`** — confirm against `lib/revision.ts` before stamping. The 2026-12-08 series runs through `.391`; serials are reserved on branches, so a PR title can disagree with the merge commit (e.g. #739's title says `.386`, its merge commit reads `.389`) — always trust the file at the merge commit. Bump `APP_REVISION` + `sw.js` `CACHE` + `revision.txt` together, never one of the three. |
| Merged train (historical) | r271 #553 · r272 #554 · r273 #543 · r274 #545 · r275 #548 · r276 #534 · r277 #535 · r278 #555 · r279 #530 · r280 #556 |

**Gap vs live (.391):** `main` and live both read **`r2026-12-08.391`**, and live `sw.js` serves `amoji-r2026-12-08.391`. **No live gap.** The real remaining gap is not a revision mismatch: **no phone has verified anything** — the whole `.339`–`.391` stack is merged *and* live, and not one item is device-verified.

## r282 idle picker (merged — superseded, kept as history)

> **Superseded 2026-11-30 → 2026-12-01.** The full-screen bottom sheet this section describes was **deleted**, not restyled: #639 moved idle/poke into the side rails on 2026-11-30, and #657 made the left rail read the owner's own idle pick. Nothing here is a current UI description; the phone rows moved to [`PHONE_SMOKE.md`](./PHONE_SMOKE.md) § chat rails.

Owner ask: *"add small button beside the character in the chat room … select one by one … C18, C16 etc."*

| Item | State |
| --- | --- |
| Button beside canvas (`IdlePickerSheet.tsx`) | merged #560 / **r282** |
| C-coded rows + tap-to-pin + Auto rotation | code; pin persists in `amoji.idlePick.v6` |
| Shapeweld C156–C160/C164/C165 | 7 VRMAs, library #127–133, **picker-only** (curated rail stays 39) |
| 11 universal reaction SFX | appended to `CLIP_LIBRARY.universal`; existing #1–94 unchanged |
| Phone smoke | **Obsolete** — the sheet is gone; the live rows are the chat-rail rows in [`PHONE_SMOKE.md`](./PHONE_SMOKE.md) |

## Snapshot

| Bucket | Count |
| --- | ---: |
| **Merged to `main`** | 100+ stack · through **`r2026-12-08.391`** (#745–#746 plus the #731–#741 Dec 8 train and everything under it) |
| **Open PRs** | **1** — [#20](https://github.com/MonMonMars/amoji-app/pull/20) *Spike: optional CosyVoice TTS beside Edge*, a **draft, CONFLICTING spike that is NOT queued for merge** (open since 2026-10-17; Edge stays the default and Cosy is not bundled). Nothing else is open. |
| **Outstanding** — agents (no PR yet) | Nothing queued. Do **not** start new product work until a phone row comes back from `docs/PHONE_SMOKE.md`. |
| **Outstanding** — Pixel / human | **every `.339`–`.391` item is un-device-verified** · **R20–R23 + R16–R19 not reported** · **R10–R13 not Done** · **r280 idle planted-vs-floating answer** · stale SW · [`PHONE_SMOKE.md`](./PHONE_SMOKE.md) |
| **Hold** | licensed music · Stripe · PH · Search Console · spike [#20](https://github.com/MonMonMars/amoji-app/pull/20) · NanoBanana / PSX / BreathCalm / head-body swap |

**Honesty:** Merged ≠ owner Done. **Do not mark R10–R13 Done** — and do not call any `.339`–`.391` fix fixed — without an owner OK on live **r2026-12-08.391** after deploy and a SW hard-refresh.  
**Pages:** hard-refresh service worker after each revision bump — stale SW still a phone blocker.

### Progress by category (% merged to `main`)

| Category | Merged % |
| --- | ---: |
| Chat UX | 99% |
| Audio / TTS | 99% (TTS-001–218 keep/delete catalog **r278** / #555) |
| VRM / Idle | 99% (**r280** planted Mixamo C14/C15/C16/C18 — **phone** planted-vs-float answer still open, R11) |
| Music / perf pipeline | 99% (listen **r212** · beat **r213** · session **r214** · catalog **r215** · instant **#515** / **r220**) |
| News / TTS scrub | 99% (**#511** / **r218** — **phone** verify) |
| Docs | 99% |
| Merge to main | 99% |

---

## Done (merged to `main`)

Living tip through **#746** / **r2026-12-08.391**. Product bible: [`USER_PRODUCT_BIBLE.md`](./USER_PRODUCT_BIBLE.md).

### Dec 1–2 train (#649–#661, `.339`→`.352`)

The serial column is the value in `apps/web/public/revision.txt` **at that PR's merge commit** (`git show <mergeSha>:apps/web/public/revision.txt`); sorted by merge time it rises monotonically `.339` → `.352`. It **skips `.341`/`.342`/`.344`** — those numbers were reserved on branches and never reached `main`. Two bookkeeping artefacts are worth knowing: `lib/revision.ts` carries a `.341` changelog note for the song-picks work that #656 backfilled, and the Mandarin fix shipped at `.348` before #658 re-stamped it to `.349`. **For that train the last three rows read `.352`; the current live tip is `r2026-12-08.391` (the Dec 8 table below stops at `.390`).**

| Serial | PR | Item | Notes |
| --- | --- | --- | --- |
| `.339` | [#649](https://github.com/MonMonMars/amoji-app/pull/649) | Music/song body stops ghost hand-spinning and shaking | `applyIdleClipSoftening` only nudges bones the mixer rewrote that frame, `clampHandNoSpinBones` caps a wrist at ~149°; HypeMan/DJ/DJ02 now own hips + legs. `tests/music-motion-ghost.test.ts` fails a 360° crawl over 10 s |
| `.340` | [#650](https://github.com/MonMonMars/amoji-app/pull/650) | Owner's committed song + listen picks are authoritative | `owner-perf-selection.json` stamped; stale runtime blobs deleted on sight; song picks **replace**, never union; a committed 刪除 id can no longer replay |
| `.343` | [#652](https://github.com/MonMonMars/amoji-app/pull/652) | A mouse-wheel notch moves the cards on PC | `lib/wheel-nav.ts` is one policy for character/background/voice: one notch = one card, 260 ms apart; ArcFan + HScrollRow; ctrl+wheel and sideways trackpad untouched |
| `.345` | [#653](https://github.com/MonMonMars/amoji-app/pull/653) | Closer startup framing + the stargazing close-up | resting shot 2.15 m → **1.518 m** at the same 35° lens (head 17.0 % → 24.0 % of the frame, 1.42× bigger linearly); separate 1.2 m side framing eased in over 1.7 s, head pitch follows the published sky altitude. `tests/starview-framing.test.ts` |
| `.346` | [#651](https://github.com/MonMonMars/amoji-app/pull/651) | Every output is silenced when you leave chat or open Settings | `lib/audio-silence.ts` (`silenceAllAudio`) covers speech queue, all TTS tiers, captions, lip sync, reaction clips, beds, stray `<audio>`; `lib/chat-speech-gate.ts` drops a line that resolves after the route change |
| `.347` | [#654](https://github.com/MonMonMars/amoji-app/pull/654) | Stargazing is a game screen whose quit really quits | `components/StarStage.tsx` + `lib/star-scene.ts`: one flag, one exit handshake, Escape, camera hand-back, chat chrome hidden while the stage owns the room |
| `.348` → re-stamped `.349` | [#655](https://github.com/MonMonMars/amoji-app/pull/655) · [#658](https://github.com/MonMonMars/amoji-app/pull/658) | Mandarin's female voices are two real speakers | `tl=zh-HK` was the **same MP3** as `tl=zh-CN` (19008 B, md5 `5E7BAF4B…`) and is a Cantonese tag — removed. Mandarin ships zh-CN + zh-TW; unpinned female lines follow the character's cast region instead of collapsing onto one woman |
| `.350` | [#656](https://github.com/MonMonMars/amoji-app/pull/656) | The real Hipparcos sky, draggable, no dependency | `lib/sky/stars.json` = 1 627 stars, mag ≤ 5, 45 799 B; `lib/sky-projection.ts` does JD → GMST → LST → precession → alt/az → stereographic in-house (adding `astronomy-engine` would have churned the lockfile); drag pans, wheel/pinch zooms 25–120° |
| `.351` | [#657](https://github.com/MonMonMars/amoji-app/pull/657) | Left rail = the owner's idle pick; right rail = 7 distinct poke sounds | 9 chips from `committedOwnerPickerSelection()`, one per situation (his five owner ids + two neutral stands → `IdleMixamoIdle`, C156–C159 topping up); right rail is 7 recorded families (ouch / oh / what / yelp / arrr / huh / gasp) via `lib/poke-rail-sfx.ts`, not 7 TTS sentences |
| `.352` | [#659](https://github.com/MonMonMars/amoji-app/pull/659) | The star screen stops burying her close-up | sky wash + vignette at `z-[4]` **under** her, HUD + quit + title + footer at `z-50` **over** her; `tests/starwatch-stage.test.tsx` pins the two-layer contract |
| `.352` | [#660](https://github.com/MonMonMars/amoji-app/pull/660) | Sky catalogue licence verified BSD-3-Clause | docs only — `docs/SKY_CATALOGUE.md` |
| `.352` | [#661](https://github.com/MonMonMars/amoji-app/pull/661) | Smoke rows for the star screen and the resting distance | docs only — `ROW: star-gaze` + `ROW: startup-framing` in `docs/PHONE_SMOKE.md` |

> **Everything in this table is merged and live. Nothing in this table is Done.** See [Outstanding](#outstanding-actionable) for the per-feature phone rows.

### Dec 8 train (#731–#741, `.385`→`.390`)

Preceding mic/audio rounds also landed and are still unverified: `#730` voice-session owner (`.382`), `#732` capture-strategy ladder (`.383`), `#733` background bed restored on unmute (`.384`), `#735` status-page docs (`.384`).

The serial is the value in `apps/web/public/revision.txt` **at that PR's merge commit**. Serials are reserved on branches, so a PR title can name a lower number than its merge commit (e.g. #739's title says `.386`, the commit reads `.389`); the table uses the commit value.

| Serial | PR | Item | Notes |
| --- | --- | --- | --- |
| `.385` | [#736](https://github.com/MonMonMars/amoji-app/pull/736) | iOS audio session handed to capture before `getUserMedia` | `lib/audio-session.ts` holds `play-and-record` for the capture lease; WebKit was refusing capture under `playback` with `InvalidStateError`. `tests/mic-ios-audio-session.test.ts`. **shipped, awaiting phone** |
| `.386` | [#731](https://github.com/MonMonMars/amoji-app/pull/731) | 50 distinct jokes per language with a persistent shuffled deck | `lib/joke-bank.ts` (yue / zh / ja / en, 50 each, no duplicate strings) + `lib/joke-deck.ts` (Fisher–Yates pass, no pass-boundary repeat, persisted `amoji.jokeDeck.v1.<lang>`). **shipped, awaiting phone** |
| `.387` | [#737](https://github.com/MonMonMars/amoji-app/pull/737) | Phone drawing buffer capped, VRM memory freed on switch, lost context recovered | `lib/render-budget.ts` (DPR 1.5 + no MSAA on phone-class devices), `lib/vrm/dispose-tree.ts`, `lib/stage-health.ts` + the four-language tap-to-restore card. **shipped, awaiting phone** |
| `.388` | [#738](https://github.com/MonMonMars/amoji-app/pull/738) | Hero mic can no longer latch dead — one tap decision table | `lib/mic-tap.ts`: a stale handle is cancelled **and cleared**, the same tap starts the turn; `requesting` is visible; 12 s open / 45 s turn bounds. **shipped, awaiting phone** |
| `.389` | [#739](https://github.com/MonMonMars/amoji-app/pull/739) | The recorder must prove it is recording, and always settle | Title says `.386`; merge commit reads `.389`. `mic-recorder.ts` requires `state === 'recording'` inside 400 ms (`onCaptured`), always settles, and watches the track. **shipped, awaiting phone** |
| `.390` | [#740](https://github.com/MonMonMars/amoji-app/pull/740) | Answer the question, or say the model failed | Canned `FALLBACK_BANKS` deleted; `lib/reply-failure.ts` apology + attributed note; `TURN_BUDGET_MS` 20 s; news always reaches the model and promo badges are scrubbed. **shipped, awaiting phone** |
| `.390` | [#741](https://github.com/MonMonMars/amoji-app/pull/741) | Owner's standing rules 17–26 recorded | docs only — `docs/USER_PRODUCT_BIBLE.md`, no revision bump, no phone row applies |

> **Everything in this table is merged and live. Nothing in this table is Done.** Each product item still needs a `ROW: J-… DEVICE: …` line in [`PHONE_SMOKE.md`](./PHONE_SMOKE.md).

### Nov 21 train (#553–#556 + queue, r271–r280)

| Rev | PR | Item | Notes |
| --- | --- | --- | --- |
| r280 | [#556](https://github.com/MonMonMars/amoji-app/pull/556) | Planted Mixamo C14 Idle · C15 StandingIdle · C16 BreathingIdle · C18 HappyIdle | Toe-ground hips-Z offsets 0.114 / 0.148 / 0.227 / 0.135 · **phone** planted-vs-float answer open |
| r279 | [#530](https://github.com/MonMonMars/amoji-app/pull/530) | 時間 chip — device local + HK / Tokyo / London / NYC / LA / Sydney | `apps/web/lib/world-clock.ts` |
| r278 | [#555](https://github.com/MonMonMars/amoji-app/pull/555) | Settings TTS-001–218 keep/delete catalog | `tts-app-voice-picks.json` · **not** a live speaker-row flood |
| r277 | [#535](https://github.com/MonMonMars/amoji-app/pull/535) | 睇星星 stargaze + Observing the Star BGM | demo chip |
| r276 | [#534](https://github.com/MonMonMars/amoji-app/pull/534) | Demo chips 聽音樂 / 聽歌 / 唱歌 | demo chip |
| r275 | [#548](https://github.com/MonMonMars/amoji-app/pull/548) | ROM verify tests on idle-poke blend | CI locks |
| r274 | [#545](https://github.com/MonMonMars/amoji-app/pull/545) | Idle v2 no A→B smear; same-clip bone-blend skip | — |
| r273 | [#543](https://github.com/MonMonMars/amoji-app/pull/543) | Owner **採用** runtime (idle / poke) | supersedes #524 |
| r272 | [#554](https://github.com/MonMonMars/amoji-app/pull/554) | 8-way full-body poke + gendered poke voice | — |
| r271 | [#553](https://github.com/MonMonMars/amoji-app/pull/553) | iPhone chat TTS, mic, first-phase latch | — |

Also landed in the same rollout: #546 (r266), #523 (r267), #522 (r268), #540 (r269), #541 (r270), #528 (r263), #529 (r249), #547 (r264), #549–#551 (docs/import/locks).

### Nov 22 train (#557–#561, r281–r284)

| Rev | PR | Item | Notes |
| --- | --- | --- | --- |
| r284 | [#561](https://github.com/MonMonMars/amoji-app/pull/561) | Cantonese Edge `yue` = WanLung / HiuMaan / HiuGaai + OS fallback | `yue-three-voice.test.ts` · **phone** voice quality open |
| r283 | [#558](https://github.com/MonMonMars/amoji-app/pull/558) | TTS yue audit | catalogue evidence |
| r282 | [#560](https://github.com/MonMonMars/amoji-app/pull/560) | In-chat idle picker C-codes + Shapeweld VRMAs + reaction SFX | `IdlePickerSheet.tsx` · **phone** thumb-reach open |
| r281 | [#557](https://github.com/MonMonMars/amoji-app/pull/557) | Idle rail honesty | curated rail truth |
| — | [#559](https://github.com/MonMonMars/amoji-app/pull/559) | OSS scout docs | docs only |

All five merged at `9cda0774`; no product PR from this train remains open.

### Nov 18 evening (#508–#511, #515, r216–r220)

| PR | Item | Notes |
| --- | --- | --- |
| [#515](https://github.com/MonMonMars/amoji-app/pull/515) | Instant music/song play — no fades **r220** | **Phone** verify dance/song beds |
| [#511](https://github.com/MonMonMars/amoji-app/pull/511) | News + TTS scrub (RSS tags, stream lead repeats) **r218** | **Phone** 今日有咩新聞 — not owner Done until live OK |
| [#510](https://github.com/MonMonMars/amoji-app/pull/510) | Poke same-side lean regression tests | Locks #443-era drift · **Phone** R13 still open |
| — | Visible idle VRMA on v6 stands **r217** | Merged with idle amp fix (`c6119d48`) |
| [#508](https://github.com/MonMonMars/amoji-app/pull/508) | Per-row owner picker notes export **r216** | owner-resources |

### Nov 18 ship (#497–#507, r208–r215)

| PR | Item | Notes |
| --- | --- | --- |
| [#507](https://github.com/MonMonMars/amoji-app/pull/507) | Unified CD catalog + News/Demo tabs **r215** | owner-resources manifest |
| [#506](https://github.com/MonMonMars/amoji-app/pull/506) | PerformanceSession gate + BGM fade **r214** | listen / sing / dance / end |
| [#505](https://github.com/MonMonMars/amoji-app/pull/505) | Beat-aligned VRMA **r213** | Body phase from library bed clock |
| [#504](https://github.com/MonMonMars/amoji-app/pull/504) | Listen-only BGM phase **r212** | Generic 「播音樂」→ calm idle |
| [#503](https://github.com/MonMonMars/amoji-app/pull/503) | Owner perf picks — listen MV + sing audio/VRMA | **Phone** honor `ownerPerfPicks` / idle rails |
| [#502](https://github.com/MonMonMars/amoji-app/pull/502) | MV069–MV098 JP+US Mixkit vault | owner-resources Music tab |
| [#501](https://github.com/MonMonMars/amoji-app/pull/501) | News long body + boilerplate scrub | **Phone** yue multi-sentence |
| [#500](https://github.com/MonMonMars/amoji-app/pull/500) | ST001–ST038 fairy-tale vault + Stories tab | owner-resources |
| [#499](https://github.com/MonMonMars/amoji-app/pull/499) | MV039–MV068 J-pop Mixkit vault | owner-resources |
| [#498](https://github.com/MonMonMars/amoji-app/pull/498) | owner-resources play URL verify | Pages `../audio` paths |
| [#497](https://github.com/MonMonMars/amoji-app/pull/497) | Docs Pages copy + symlink trim | deploy hygiene |

### Nov 17 afternoon ship (#489–#496)

Dance LoopRepeat, card greet, poke 我鍾意信 skip, news long read, unified owner-resources.

---

## Merged train — historical record (r248→r280)

> Everything in this table is **merged**. It is kept for audit only; do not re-merge or re-order. Handoff detail: [`AGENT_FINISH_PIXEL_HANDOFF_2026-11-18.md`](./AGENT_FINISH_PIXEL_HANDOFF_2026-11-18.md) (historical).

| Order | PR | Serial | Notes |
| ---: | --- | --- | --- |
| 1 | [#528](https://github.com/MonMonMars/amoji-app/pull/528) | **r263** | All-lang main speaker — **merged** |
| 2 | [#529](https://github.com/MonMonMars/amoji-app/pull/529) | **r249** | Card audition audible — **merged** |
| 3 | [#547](https://github.com/MonMonMars/amoji-app/pull/547) | **r264** | Card greet phrases + speaker prime — **merged** |
| 4 | [#546](https://github.com/MonMonMars/amoji-app/pull/546) | **r266** | Picker F+M per locale — **merged** |
| 5 | [#523](https://github.com/MonMonMars/amoji-app/pull/523) | **r267** | Chat interrupt + history — **merged** |
| 6 | [#522](https://github.com/MonMonMars/amoji-app/pull/522) | **r268** | Music after PerformanceSession — **merged** |
| 7 | [#540](https://github.com/MonMonMars/amoji-app/pull/540) | **r269** | CC0 beds + music allowlist — **merged** |
| 8 | [#541](https://github.com/MonMonMars/amoji-app/pull/541) | **r270** | Full owner catalog (**supersedes #536/#537/#533**) — **merged** |
| 9 | [#543](https://github.com/MonMonMars/amoji-app/pull/543) | **r273** | Idle/poke 採用 runtime (**supersedes #524**) — **merged** |
| 10 | [#545](https://github.com/MonMonMars/amoji-app/pull/545) | **r274** | Idle v2 blend smear fix — **merged** |

### Demo / docs tail (r275→r280)

| Order | PR | Serial | Notes |
| ---: | --- | --- | --- |
| 1 | [#548](https://github.com/MonMonMars/amoji-app/pull/548) | **r275** | ROM verify tests — **merged** |
| 2 | [#534](https://github.com/MonMonMars/amoji-app/pull/534) | **r276** | 聽音樂 · 聽歌 · 唱歌 chips — **merged** |
| 3 | [#535](https://github.com/MonMonMars/amoji-app/pull/535) | **r277** | 睇星星 + star BGM — **merged** |
| 4 | [#555](https://github.com/MonMonMars/amoji-app/pull/555) | **r278** | TTS-001–218 keep/delete catalog — **merged** |
| 5 | [#530](https://github.com/MonMonMars/amoji-app/pull/530) | **r279** | 時間 world clock chip — **merged** |
| 6 | [#556](https://github.com/MonMonMars/amoji-app/pull/556) | **r280** | Planted Mixamo C14/C15/C16/C18 — **merged / live** |

**Superseded as of 2026-12-02:** none of the PRs listed here is open any more. The **only** open PR in the repo is [#20](https://github.com/MonMonMars/amoji-app/pull/20) (CosyVoice spike, draft + CONFLICTING, **not queued for merge**). Do not reopen or re-merge any of them.

| — | [#512](https://github.com/MonMonMars/amoji-app/pull/512) | r218 | Chat report chip — **merged** |
| — | [#549](https://github.com/MonMonMars/amoji-app/pull/549) | — | Handoff ladder + status board (docs) — **merged** |
| — | [#550](https://github.com/MonMonMars/amoji-app/pull/550) | — | owner-picker notes v2 → selection JSON — **merged** |
| — | [#551](https://github.com/MonMonMars/amoji-app/pull/551) | — | Pixel regression locks + agent-smoke gate — **merged** |
| — | [#544](https://github.com/MonMonMars/amoji-app/pull/544) | — | Umbrella — **closed unmerged** 2026-11-21 (superseded by #549–#551) |
| Hold | [#20](https://github.com/MonMonMars/amoji-app/pull/20) / [#1](https://github.com/MonMonMars/amoji-app/pull/1) | — | Spikes |

**No history-resume ask:** shipped on `main` via [#331](https://github.com/MonMonMars/amoji-app/pull/331) / [#366](https://github.com/MonMonMars/amoji-app/pull/366) / [#412](https://github.com/MonMonMars/amoji-app/pull/412) / [#470](https://github.com/MonMonMars/amoji-app/pull/470) — branch `cursor/no-history-resume-ask-0340` reconciled; no second product PR.

### Shipped this session (merged to `main`)

| PR | Item |
| --- | --- |
| [#518](https://github.com/MonMonMars/amoji-app/pull/518) | Idle v2 visible default **r227** |
| [#519](https://github.com/MonMonMars/amoji-app/pull/519) | Card voice audition all langs **r228** |
| [#520](https://github.com/MonMonMars/amoji-app/pull/520) | Demo weather+news left + audible chip taps **r230** |
| [#517](https://github.com/MonMonMars/amoji-app/pull/517) | Owner-resources Mixkit scrub + motion previews **r237** |

### Stale / superseded (close when convenient — no merge)

| PR | Superseded by | Note |
| --- | --- | --- |
| [#536](https://github.com/MonMonMars/amoji-app/pull/536) · [#537](https://github.com/MonMonMars/amoji-app/pull/537) · [#533](https://github.com/MonMonMars/amoji-app/pull/533) · [#538](https://github.com/MonMonMars/amoji-app/pull/538) | **#541** | Picker hash / inventory / GIF / motion HTML → full catalog |
| [#524](https://github.com/MonMonMars/amoji-app/pull/524) | **#543** | Honor motion picks → idle/poke 採用 runtime |

### Agent branches (in flight)

**None.** As of 2026-12-08 no product branch is in flight — #731–#741 all landed, and this status realignment is docs-only. The ~20 `D:\amoji-wt-*` worktrees are historical checkouts with their own installs; **never** junction their `node_modules` and never recursively delete them ([`WORKTREE_SAFETY.md`](./WORKTREE_SAFETY.md)).

---

## Outstanding (actionable)

**The one rule:** merged is not done until `docs/PHONE_SMOKE.md` rows come back from a real phone. The `.339`–`.352` and `.382`–`.391` rounds are merged **and** live at `r2026-12-08.391`; **not one of those items is device-verified.** Do not re-implement them, and do not describe them as fixed.

### Unverified visuals — name them exactly (phone rows)

1. **Startup framing (`.345`)** — the resting chat shot is 1.518 m, not 2.15 m. Open question: is she close enough now, and does the closer crop **cut off the top of her head** on a portrait phone? (`ROW: startup-framing`)
2. **Star-gaze screen (`.345` + `.347` + `.350` + `.352`)** — does she read as a **big head, side profile, looking up**, on your side of the frame, instead of a starfield with a HUD over it? Does the sky **drag / pinch-zoom** feel right and stop cleanly at its limits? Does **quit** land you back in normal chat with the **rails, mic and composer restored** and her back at the resting distance? (`ROW: star-gaze`)
3. **Seven poke sounds (`.351`)** — are the 7 right-rail chips **7 audibly different** recorded reactions (ouch / oh / what / yelp / arrr / huh / gasp)? They used to be 7 sentences read by one TTS voice, which is why every button sounded the same.
4. **Mandarin two-speaker split (`.349`)** — do the two Mandarin female buttons sound like **two different women** (zh-CN vs zh-TW), with the `zh-HK` duplicate gone?
5. **Song / music motion (`.339`)** — while a song or music bed plays: **no 360° wrist self-spin**, **no body or leg shake**. That was the owner's report; the fix is pinned by a 10 s frame crawl in `tests/music-motion-ghost.test.ts`, **not** by an eye on a phone.
6. **Jokes (`#731`, `.386`)** — ask 講個笑話 in each language and confirm a real setup → punchline is spoken, not 「我喺度㗎」; within one pass the 50-joke deck must not repeat. (`ROW: J-069`)
7. **iPhone mic (`#736` `.385` + `#738` `.388` + `#739` `.389`)** — three independent mechanisms were found and repaired in code: the audio-session category, a recorder that never entered `recording`, and a button whose own ref could never be cleared. Each is covered by tests, but **only a real iPhone can confirm a transcript**. The precise state is "shipped, awaiting phone" — not "the mic works". (`ROW: J-068` / `J-071` / `J-072`)
8. **Chat answers + news (`#740`, `.390`)** — ask an ordinary question; the reply must answer it, or say 「唔好意思，我而家連唔到語言模型」 with the dim note, never 「我喺度㗎」. Ask 讀個新聞; no 「附優惠詳情」, no raw headline, ≤ ~20 s per failed turn. (`ROW: J-073`)
9. **Phone stage memory (`#737`, `.387`)** — after switching character and changing clothes several times on iPhone Safari, she must stay visible; if the stage is lost, the 「立體畫面停咗 / 撳一下還原」 card must appear and the tap must bring her back. (`ROW: J-070`)

Still open from earlier trains: **C14 / C15 / C16 / C18 planted-vs-floating** (r280, R11) and **R10–R13** generally.

### Code (agents)

1. **Do not start new product work** until a phone row arrives — one surgical fix per reported row ([`PHASE_B_MAP.md`](./PHASE_B_MAP.md)).
2. **Phone smoke** — [`PHONE_SMOKE.md`](./PHONE_SMOKE.md) after each new revision goes live.
3. **Known flaky test — not a product bug:** `ambient-no-hum` fails intermittently **on this Windows box** (inherited from #651's noise-bed rewrite). Re-run it alone to confirm; do **not** chase it as a regression and do **not** weaken the test to make CI green.
4. **Picker ship-set** — `node scripts/import-owner-picker-selection.mjs` after a notes export (see `OWNER_RESOURCE_LIBRARY.md`).
5. **Duet path** — align with the library performance gate ([`SING_DANCE_PIPELINE.md`](./SING_DANCE_PIPELINE.md)).
6. **Stale SW** — hard-refresh until `revision.txt` shows **r2026-12-08.391**.

Do **not:** re-merge closed #497–#511 / #515 work; bump `APP_REVISION` on a docs-only PR; or mark R10–R13 Done without the owner.

### Phone / human (not agent Done)

1. **Stale SW** — hard-refresh until live `revision.txt` is **r2026-12-08.391** (tap the amber **Refresh** chip on the first screen, not mid-chat).
2. **The five un-verified `.339`–`.352` rows above** — startup framing · star-gaze · 7 poke sounds · Mandarin split · song motion — **plus the four `.385`–`.390` rows** (jokes · iPhone mic · chat answer/news · phone stage memory).
3. **Idle planted vs floating (r280)** — C14/C15/C16/C18; R11 not Done until the phone says planted.
4. **R10 voice / R11 idle / R12 lighting / R13 poke** — **not Done**.
5. Full [`PHONE_SMOKE.md`](./PHONE_SMOKE.md).

---

## Hold

Unchanged — licensed music, Stripe live, PH, Search Console, modular GLBs, and the open [#20](https://github.com/MonMonMars/amoji-app/pull/20) CosyVoice spike (the #1 bake-off is closed). Plus the 2026-11-21 pack HOLDs: NanoBanana, PSX, BreathCalm, CMA00350–431 Want/Skip, head/body swap, no Higgsfield without Mon, no Cursor Flash / pool / Cloud without explicit go.

---

## Documents audit

| Document | Path | Status |
| --- | --- | --- |
| **This status board** | `docs/PROJECT_STATUS.md` | **Refreshed 2026-12-09 HKT** · live **r2026-12-08.391** |
| Handoff pack (current) | `docs/HANDOFF_2026-12-02/` | Written 2026-12-02 by a parallel agent — the long detail; pointer-only from here |
| Handoff state (frozen) | `docs/HANDOFF_2026-11-21/` | r280 snapshot — **banner-only pointer**; do not read as current |
| Handoff (frozen 2026-11-19) | `docs/HANDOFF_2026-11-19/` | r264–r265 snapshot — **banner-only pointer**; body kept byte-identical as history |
| Pixel handoff ladder | `docs/AGENT_FINISH_PIXEL_HANDOFF_2026-11-18.md` | r248–r266 ladder — **all merged**; banner refreshed, body kept as history |
| ROM clamp verify note | `docs/AGENT_ARM_ROM_VERIFY_HANDOFF.md` | Shipped long ago (#351 clamps, r275 tests); banner-only pointer |
| Agent smoke | `docs/AGENT_SMOKE.md` | `pixel-no-repeat.test.ts` demo rail + news/weather live-path guards; header pointer refreshed |
| Phone smoke | `docs/PHONE_SMOKE.md` | Owner verify — carries the `star-gaze` and `startup-framing` rows |
| Sing/dance pipeline | `docs/SING_DANCE_PIPELINE.md` | PerformanceSession on **r214** (working; phone pass still owed) |
| Visual board | `docs/project-status.html` | Hand-maintained HTML, **not regenerated** — its counts are stale; trust this file |