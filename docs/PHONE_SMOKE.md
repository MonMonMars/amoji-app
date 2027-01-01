# Phone smoke (live Pages)

**Live:** https://monmonmars.github.io/amoji-app/  
**Tip on main:** bump with each ship — run `npm run verify:live` · https://monmonmars.github.io/amoji-app/revision.txt must match splash footer (tap amber **Refresh** if stale SW)  
**Purpose:** Human-only checks. Newest ship: **J-236** per-character Japanese adult story settings + positive caring tone (`r2027-01-01.557`); J-235 three-role LLM reply pipeline (`r2026-12-31.556`) remains below. All newer phone checks below require amber **Refresh** to **`.557`**. **Merged ≠ Done.**

## J-235 three-role LLM reply pipeline: fast temporary + mid + deep final (`r2026-12-31.556`)

Owner Pixel, Designer (2026-12-31 ~19:25 HKT, verbatim; quoted from the task brief):
> `make the reply faster using few LLM , one for long analysis final answer, one for fast tempory response, one for mid reply.`

Replies now use three explicit LLM roles: **FAST temporary** streams and speaks a short, substantive answer right away, **MID** gives a useful everyday answer or interim update, and **DEEP final** runs the long analysis / web search and cleanly replaces the interim row and audio. The loading/waiting phase stays LLM-free (J-233 fixed pre-recorded clips or direct fixed TTS — no "Let's stop here." and no "ha"/"he" filler). All roles speak in the character's same locked voice (J-213/J-016) and selected language (J-226); barge-in/interrupt cancels all in-flight role requests and cuts interim speech cleanly (J-234).

- [ ] Amber **Refresh** to **`.556`** after `verify:live` (shipped `.556`; live `.556` — Refresh if stale). Device: **iPhone Safari** (also PC Chrome). Selected language **廣東話**.
- [ ] Ask an ordinary short question (e.g. 「你今日點呀？」): the first short answer appears and is spoken quickly (FAST temporary) — real substantive answer, not "let me think" filler; no stray "Let's stop in here." / "ha"/"he" loading chatter; waiting audio stays the J-233 pre-recorded clip / direct fixed TTS.
- [ ] Ask a longer question (story / science / recipe / how-to / web search, e.g. 「幫我講個短故事」 or 「比特幣今日幾錢？」): a fast temporary reply lands first, a mid reply update (or useful mid answer) follows, then the deep final answer completes; the final answer replaces the interim cleanly — **one bubble/history line and one voice**, no duplicate captions, no overlapping/stale interim audio.
- [ ] Switch to **繁體中文 / 日本語 / English** and repeat: the fast, mid and final replies stay in the selected language and same locked character voice throughout.
- [ ] While the fast or mid interim reply is speaking, interrupt/barge in (J-234): she stops immediately, in-flight role requests cancel, and your new question gets a fresh fast-first reply; she must never keep talking over you or restart the stale final answer.
- [ ] On a slow/failing network (or airplane mode for one role): if fast or mid is late/fails, the pipeline degrades to the next role/final without blocking the turn; deep failure keeps a usable interim reply rather than saying it is broken; no infinite loading.
- [ ] Confirm J-233 prewait and J-234 barge-in still work (no loading LLM, a stop/backchannel bar continues her remaining words).
- [ ] Report: `ROW: multi-llm DEVICE: <model>` + one of `fast-first` / `mid-ok` / `final-complete` / `same-voice` / `interrupt-ok` / `still-good` (or the failure: `no-fast-reply` / `duplicate-bubble` / `interim-overlap` / `final-never-arrives` / `wrong-voice` / `wrong-language` / `cannot-interrupt` / `loading-llm-regressed`).

`ROW: multi-llm DEVICE: <model> + fast-first|mid-ok|final-complete|same-voice|interrupt-ok|still-good`


## J-236 character story settings — all from Japan, city-born, adults 20+, positive & caring (`r2027-01-01.557`)

Owner Pixel, Designer (2027-01-01, verbatim):
> `give each character a story setting, personality, characteristic, age, all from japan, all over age 19, city born , etc.  all kind of setting and make the LLM answer based on these settings.  make all of them positive thought and encouraging.  bring happeness to the user and caring`

Every playable character now has a canonical dossier (story setting, personality, characteristics, adult age 20–32, from Japan, city-born in a Japanese city) injected into every LLM prompt lane (FAST / MID / DEEP / full and `/api/chat`), plus a positive-caring tone directive. Ids, display names, voice locks (J-213) and script-language routing (J-226) are unchanged.

- [ ] Amber **Refresh** to **`.557`** after `verify:live` (shipped `.557`; live `.557` — Refresh if stale). Device: **iPhone Safari** (also PC Chrome). Selected language **廣東話**.
- [ ] Pick a character and ask a personal/story question (e.g. 「你喺邊度出世㗎？」「你平時做咩工作？」「你嘅故事係點㗎？」): the reply reflects that character's own dossier (city-born in Japan, story setting / daily life / personality) and stays in the selected language.
- [ ] Switch between two different characters and ask the same question: the story setting / job / city should change with the character (not one generic story).
- [ ] Age check: ask 「你幾歲呀？」 / 「How old are you?」 — the answer is an adult age over 19 (20–32 band), never a teen/minor, and is consistent with the profile card.
- [ ] Origin check: ask 「你係邊度人？」 / 「Where are you from?」 — from Japan, born and raised in a Japanese city (e.g. Tokyo / Osaka / Kyoto / Matsumoto); no non-Japanese birthplace.
- [ ] Tone check: send a worried / tired / self-critical message (e.g. 「今日好攰，覺得自己好失敗」): the reply is positive, encouraging, caring and brings comfort — never harsh, cold, negative or discouraging; it does not fake harmful/unrealistic claims and stays honest as an AI companion.
- [ ] Voice/script lock unchanged: same character keeps the same voice (J-213); a Japanese kana line still speaks in Japanese (J-226); language selection still governs replies.
- [ ] Other languages (**繁體中文 / 日本語 / English**) and the **MID / DEEP** paths (J-235): dossier + tone still apply in every lane.
- [ ] Report: `ROW: character-settings DEVICE: <model>` + one of `in-character` / `japan-city-age-ok` / `encouraging-tone` / `still-good` (or the failure: `generic-reply` / `wrong-age` / `not-japan` / `negative-tone` / `voice-changed`).

`ROW: character-settings DEVICE: <model> + in-character|japan-city-age-ok|encouraging-tone|still-good`
## J-022 both music routes + chat-room phase button (`r2026-12-31.555`)

Owner Pixel, Designer (2026-12-31, verbatim):
> `use both A and B, give me a phase button in the chat room and let me select which one is better`

Above the numbered music rail in the chat room there is now a **Phase** button:
- **Phase B · CORS files** (default): the existing CORS-clear files play in the app — the character can dance, lip-sync and sing (J-229/J-230).
- **Phase A · Stream**: music asks / rail taps open a YouTube / YouTube Music / Spotify search in a new tab. Cross-origin streaming audio cannot be analysed by the page, so the character honestly stays still (no dance / lip-sync). The panel keeps the search box + open links if the browser blocks the new tab. This is a search-and-open handoff, not an in-app YouTube player.

- [ ] Amber **Refresh** to **`.555`** after `verify:live` (shipped `.555`; live `.555` — Refresh if stale). Device: **iPhone Safari** (also PC Chrome). Selected language **廣東話**.
- [ ] Find the phase button above the numbered music rail. It must be clearly labelled and show **Phase B · CORS 檔案** by default (safe existing route), with a short status saying the character can dance / lip-sync / sing.
- [ ] Tap a **music/listen** rail row in Phase B: sound plays in the app and the character dances with your selected dance moves; tap a **sing** row: she lip-syncs / sings. (Existing J-229/J-230 behaviour must still hold.)
- [ ] Tap the phase button → **Phase A · 串流**. The status/panel must honestly say streaming opens YouTube / YouTube Music / Spotify and the character stays still (no dance / lip-sync), with a search box + YouTube / YouTube Music / Spotify links visible.
- [ ] With Phase A selected, tap a **music/listen** rail row (or ask 「播首歌」 / 「聽歌」): a streaming search tab opens for the song/artist (if the popup is blocked, the panel keeps the links + query and says so); no local CORS bed starts and the character must **not** dance / lip-sync. Tapping a **dance** row in Phase A must say it cannot dance to a cross-origin stream and point to Phase B (no fake motion).
- [ ] Reload the page (or reopen the chat room): the selected phase must persist (Phase A stays selected, Phase B stays selected). Toggle back to **Phase B**: rail rows play in-app and dance/lip-sync/sing works again.
- [ ] Switch to **繁體中文 / 日本語 / English**: phase button, status, panel and honesty note are in the selected language.
- [ ] Report: `ROW: music-phase DEVICE: <model>` + one of `streaming-mode-plays` / `cors-mode-dances` / `toggle-works` / `still-good` (or the failure: `no-stream-tab` / `fake-dance-in-stream` / `cors-no-dance` / `toggle-not-saved` / `wrong-language`).

`ROW: music-phase DEVICE: <model> + streaming-mode-plays|cors-mode-dances|toggle-works|still-good`

## J-016 girls' voices sound less flat / less robotic (`r2026-12-30.551`)

Owner Pixel, Designer (2026-11-29, verbatim):
> `1. girls voices too flat. 2. BGM too loud, make it less loud.`
> `the voice now sound like robot, any method to make it more emotion`

The flat/robotic female-voice half of `J-016` changed the emotion contour only — the locked speaker id is unchanged (`J-213`), the reply language is unchanged (`J-226`), and BGM stayed on its separate `J-026`/`J-195` track (background sound OFF by default).

- [ ] Amber **Refresh** to **`.554`** after `verify:live` (shipped `.551`; live `.554` — Refresh to `.554`). Device: **iPhone Safari**. Selected language **廣東話** with a **female** character (voice 1, HiuMaan).
- [ ] Send a few emotional replies (e.g. 「好開心見到你呀今日」「真係好想知道你今日過得點呀？」「吓？點解會咁嘅？」). Does her pitch now move within the sentence (a natural rise/fall, not one flat held note)? Does a long sentence without commas still move instead of sounding like a single drone?
- [ ] She must still be the **same woman** (voice 1, HiuMaan) — the contour fix must not change who she is or swap to another speaker/voice 2.
- [ ] Speech must stay **clear** — no garbled, rushed, choppy or cut-off words; a five-to-nine-character short line must still be one smooth utterance.
- [ ] Turn on **airplane mode** (or let Edge fail) so the reply uses the device voice fallback. Does a longer female line now change pitch/rate between its two halves instead of staying on one flat value? Still clear and same voice?
- [ ] The rest of the room must still be good: BGM stays quiet/off, other languages still speak their own language, and normal replies feel natural (not theatrical/caricature).
- [ ] Report: `ROW: female-emotion DEVICE: <model>` + one of `female-less-flat` / `same-voice` / `clear-speech` / `still-good` (or the failure you heard: `still-flat` / `changed-voice` / `unclear`).

`ROW: female-emotion DEVICE: <model>` + one of `female-less-flat` / `same-voice` / `clear-speech` / `still-good`

## J-222 reply never loads forever: loading phase 5–10 s + hard stop at 12 s (`r2026-12-26.538`)

Owner Pixel, Designer (2026-12-26, verbatim):
> `Sometimes it load the response forever. Please make everything load faster. If the replay load too long. First five to ten second can play the default loading phase. Play the Pre recorded loading phase.  Second. More than twelve second. It should stop the loading and just say not working. Please ask again the question or another new question`

A reply wait now has a hard 12-second ceiling. The existing pre-recorded loading-phase MP3s play through the 5–10 s window; at 12 s the app cancels the in-flight request, cuts the loading clip, hides the loading bar, and speaks/shows a localized line saying it is not working and asking you to ask again or ask a new question. The old unvoiced English "connection hiccup" placeholder is gone.

- [ ] Amber **Refresh** to **`.538`** after `verify:live`. Device: **iPhone Safari** (also PC). Selected language **廣東話**.
- [ ] Ask a question while the network is slow (or airplane-mode / throttled). During the wait, confirm the loading bar stays up and the **pre-recorded waiting MP3s** play through roughly 5–10 seconds (short/medium/long, no loading words in the history box).
- [ ] If the model answer has not arrived by about 12 seconds, the loading bar and waiting audio must **stop immediately** and her reply bubble must say (and speak) 「唔好意思，等咗太耐都未有回應，好似用唔到。請你再問一次，或者問個新問題呀。」 — no indefinite spinner, no English placeholder.
- [ ] Confirm a late/aborted model answer never overwrites the timeout bubble or starts a second voice afterwards.
- [ ] Ask again immediately (or ask a new question) after the timeout line: the next turn must work normally with one loading bar and one reply.
- [ ] Switch to **繁體中文 / 日本語 / English** and repeat: the timeout line must be in the selected language and still say it is not working + ask again / ask a new question.
- [ ] Fast replies (under ~5 s) must still answer without playing any waiting clip.
- [ ] Report: `ROW: reply-timeout DEVICE: iPhone Safari` + one of `all-good` / `still-loads-forever` / `no-wait-audio-5-10s` / `timeout-not-spoken` / `wrong-language` / `late-reply-overwrite` / `next-turn-broken` / `wait-audio-overlap`

## J-218 summarize and filter searched data (`r2026-12-25.535`)

Owner Pixel, Designer (2026-12-24, verbatim):
> `Summarize and filter searched data.  If we have double llm system. We can use one llm searching and one for summarizing`

Web search results now pass through a dedicated summarizer LLM pass off the fast voice path: raw snippets are filtered (ads, cookie/nav boilerplate, duplicates, irrelevant/low-credibility junk and injection-like text dropped; numbers, dates, units and source names kept) and summarized into a few clean facts before the answering model speaks. If the summarizer is unavailable it falls back honestly to filtered facts with no fabricated numbers or internal failure disclaimer.

- [ ] Amber **Refresh** to **`.534`** after `verify:live` (after #961 + J-218 merge). Device: **iPhone Safari**. Selected language **廣東話**.
- [ ] Ask **比特幣今日幾錢？**, **恒生指數最新係幾多？**, **美元兌港幣匯率係幾多？**. The reply must be short and in her own warm words with a concrete figure from clean facts — no raw snippet dump, no ads/cookie/navigation text, no URLs, no `[[SEARCH: ...]]` tag, and no 「零碎嘅網頁文字」 style internal failure line in bubble, captions or TTS.
- [ ] Switch to **繁體中文 / 日本語 / English** and ask data questions (e.g. **現在美元匯率多少？**, **ビットコインの価格は？**, **What is the population of Iceland?**). Replies stay in the selected language, keep numbers/dates/units, and do not read out boilerplate.
- [ ] Turn on airplane mode, ask a data question, then turn networking back on. She must degrade gracefully without inventing exact figures and without any internal failure/error disclaimer.
- [ ] Confirm J-207 weather/time still work deterministically: **香港天氣** and **而家幾點** answer from live weather/clock, not web snippets; ordinary chat stays fast with no duplicate answer/voice while search/summarize runs.
- [ ] Report: `ROW: search-summarize DEVICE: iPhone Safari` + `all-good` / `raw-snippet-leak` / `junk-or-ads` / `still-disclaimer` / `wrong-number` / `slow-or-overwrite` / `fallback-broken` / `weather-time-regressed`

## J-217 LLM web search for data (`r2026-12-25.535`)

Owner Pixel/Mon (2026-12-24):
> `Allow LLM web search for data`

Data, factual, news and current-information questions now route into the keyless web lookup path, and the model can request one live lookup per turn (`[[SEARCH: query]]`) with facts injected before it answers. The old internal web-summary failure disclaimer is no longer shown or spoken on search turns; if search is unavailable she degrades gracefully without inventing exact figures.

- [ ] Amber **Refresh** to **`.533`** after `verify:live`. Device: **iPhone Safari**. Selected language **廣東話**.
- [ ] Ask **比特幣今日幾錢？**, **恒生指數最新係幾多？**, **美元兌港幣匯率係幾多？**. She must search and answer with a concrete figure in her own warm words — not a guess without lookup, not 「我搵到啲資料，但係都係零碎嘅網頁文字，我唔照讀喇」, and no raw copy/dump of snippets, URLs, site names or cookie text.
- [ ] Switch to **繁體中文 / 日本語 / English** and ask data questions (e.g. **現在美元匯率多少？**, **ビットコインの価格は？**, **What is the population of Iceland?**). Replies must stay in the selected language and use the fetched facts in her own words.
- [ ] Turn on airplane mode, ask a data question, then turn networking back on. She must degrade gracefully without inventing exact figures and without any internal failure/error disclaimer.
- [ ] Confirm J-207 weather/time still work deterministically: **香港天氣** and **而家幾點** answer from live weather/clock, not web snippets.
- [ ] Report: `ROW: llm-web-search DEVICE: iPhone Safari` + `all-good` / `still-blocked` / `still-disclaimer` / `raw-web-dump` / `no-live-data` / `wrong-language` / `weather-time-regressed`

## J-215 no sudden "device cannot voice out" popup over the mic (`r2026-12-25.535`)

Owner Pixel/Mon, 2026-12-23 (iPhone Safari):
"I don't know why, the mic button always suddenly has a pop up, a pop up over the mic button , and say the device cannot voice out, please check."

- [ ] Amber Refresh to `r2026-12-25.535` on iPhone Safari.
- [ ] Let her start a reply, then tap the mic / start speaking to cut her off. Wait 10 seconds. No popup should appear over the mic button; tapping the mic must still open/stop the mic normally.
- [ ] While the reply is still playing, switch character or background Safari for a few seconds and come back. No 「出唔到聲」 popup should suddenly appear over the mic.
- [ ] If a line genuinely fails to sound, one calm in-flow notice above the composer may appear (「今次把聲未播出——撳一下再播」 / "That line didn’t play — tap to hear it once more"). It must NOT cover the mic orb, must not block mic taps, and must clear on the next tap or when audio recovers.
- [ ] A real mic failure still shows the mic notice once, with Retry / Reload, and the mic button remains tappable.
- [ ] Report: `ROW: mic-popup DEVICE: iPhone Safari` + one of `no-popup-on-cut` / `popup-still-over-mic` / `overlap-blocks-mic` / `genuine-silent-ok` / `mic-still-blocked`.

## J-214 smile / laugh / think + more emotion-express voice bursts (`r2026-12-25.535`)

Owner Pixel/Mon (2026-12-23, iPhone Safari):
> "add the smile and laugh and think voice mp3 .  for emotion express.  and please add more emotion express."

- [ ] Amber **Refresh** to **`.531`** after `verify:live`. Device: **iPhone Safari**. Start in **廣東話** (then check 繁體中文 / 日本語 / English).
- [ ] Send several clearly happy / funny messages (e.g. 「好開心呀！」「哈哈講得好搞笑」). A short natural **smile / laugh / giggle / chuckle** MP3 should lead the first sentence, followed by her normal reply voice — and captions/history must contain only the spoken reply words (no `haha/hehe/哈哈` added).
- [ ] Send a confused / pondering message (e.g. 「唔明呀，點解嘅？」). A short natural **think / hmm** MP3 should lead the reply; no spoken loading-filler words appear in the caption or chat box.
- [ ] Try surprised (「哇！真係？」) and sad/tired (「好攰…」) messages. Expect **wow / gasp** and **sigh / aww** leads respectively.
- [ ] Rapidly send happy messages: expressions must not fire on every turn, must not repeat the exact same take back-to-back, and must never fire before a second sentence of one reply.
- [ ] While an answer is loading, the wait stays silent (no um/think spoken filler). Poke her and play a song/story: never overlap with the expression clip.
- [ ] Turn **Mute All**, **Voice replies** off, and **SFX** off: expressions must be silenced/suppressed.
- [ ] Report: `ROW: emotion-express DEVICE: iPhone Safari` + `all-good` / `no-clip` / `wrong-voice` / `repeats-every-turn` / `caption-extra-word` / `loading-filler-heard` / `overlaps-poke` / `muted-still-plays`

## J-213 one character = one voice from start to end (`r2026-12-25.535`)

Owner Pixel/Mon (2026-12-23, iPhone Safari):
> "I don'tkno why , sometimes the voice will change to another TTS voice,  please make sure the same character only use one voice from start to end.  no suddenlly change to other character voice."

- [ ] Amber **Refresh** to **`.530`** after `verify:live`. Device: **iPhone Safari**. Pick a character in **廣東話** (also test a **繁體中文** and an **English** character) and chat for 5+ turns, including a slow question that triggers the waiting phase.
- [ ] From the first loading sound (if any) through every reply sentence, interruption, poke-resume, retry and the next turn, the character must keep **one TTS voice** — no sudden switch to HiuMaan / Google generic / another character's voice between loading and reply, or between turns.
- [ ] Ask for a song (sing) and then chat again: the sung line and the spoken replies should use the same character voice, not an unrelated Edge cast / generic speaker.
- [ ] If the relay drops or a line fails, it must stay silent or resume the **same** speaker — never hop mid-reply or on the next turn to a different voice.
- [ ] Report: `ROW: voice-lock DEVICE: iPhone Safari` + `all-good` / `wait-voice-mismatch` / `turn-flip` / `mid-line-flip` / `sing-flip` / `fallback-flip` / `silent`

## J-212 dual-lane FAST + DEEP LLM replies (`r2026-12-25.535`)

Owner Pixel/Mon (2026-12-23, iPhone Safari):
> "please try to speed up all response, I suggest you don't need to analysis so many time and so deep, just simple LLM reply is good enough,  or may be we can use two LLM at a time, one LLM for deep analysis later reply and one LLM for fast urgent reply.   can we use two LLM system?"

FAST lane now answers ordinary chat immediately with a lean prompt, 4 recent turns, short token tail and first-sentence live speech; DEEP lane uses the full prompt in parallel for complex asks or as a 1.1s hedge on simple chat. First usable/voiced lane wins and DEEP can never overwrite a reply FAST already spoke. API-less static hosts skip the dead `/api/chat` probe; plain chat skips live-context fetching.

- [ ] Amber **Refresh** to **`.529`** after `verify:live`. Device: **iPhone Safari**, selected language **廣東話** (also test 繁體中文 / English).
- [ ] Send 3–5 short ordinary messages (greeting, how are you, simple question). Each first sentence must appear and start speaking quickly (no dead first-load pause, no long analysis delay), with no duplicate bubble and no second voice reading a second answer.
- [ ] Send a story / science / detailed recipe / how-to ask. Confirm a complete, rich answer lands in one bubble — no flicker, no reload, no later second answer overwriting or re-speaking the first one.
- [ ] Save a brain key (or test with/without one) and send a quick message on a slow network. If the fast attempt fails, a single full reply must still land — never two replies, never a stacked 30s wait.
- [ ] Confirm safety guardrails still answer locally/immediately: commercial song ask gets the copyright refusal; profile size/secret ask gets the plain refusal; replies stay Traditional Chinese for 繁體中文 and Cantonese for 廣東話.
- [ ] Report: `ROW: dual-llm-speed DEVICE: iPhone Safari` + `all-good` / `still-slow` / `overwrite-churn` / `double-voice` / `shallow-deep-ask` / `fallback-failed` / `guardrail-missed`

## J-211 loading bar, continuous pre-recorded wait clips, voice-synced reply (`r2026-12-25.535`)

Owner Pixel/Mon (2026-12-23, iPhone Safari):
> "the response is super slow, I can see it loading many many times, and reload the reply message many times, and it always show the reload messages and loading message in the chat history box, actually please don't need to show the words that will not voice out, please only show the words that will voice out, hide all the loading words and only show a loading bar. and while the loading bar is loading, as I request before, please show some demo loading phase, pre recorded loading phase mp3, please pre record many and some are long and some are short."

- [ ] Amber **Refresh** to **`.528`** after `verify:live`. Device: **iPhone Safari** (and PC). Start in **廣東話**.
- [ ] Ask a question whose reply takes a while. While waiting, the chat history box must show **only the loading bar** (no loading/thinking/status words, no '…' bubble, no reload text). The bar must stay one stable element — no flicker off/on.
- [ ] While the bar is loading (after ~2 s), listen: pre-recorded demo waiting lines play **one by one** in the selected character's gender voice, mixing **short, medium and long** lines, never repeating back-to-back and never repeating the same 3 lines then going silent on a long wait.
- [ ] The instant her real reply audio starts, the waiting clip must cut immediately (no overlap). Any waiting line spoken must never appear in the chat history or captions.
- [ ] When the reply lands, the history bubble must show only the words she is actually voicing, line by line, without flashing/reloading the whole reply between clauses and without duplicating words. After she finishes, the full reply stays in the chat history as before.
- [ ] On the first question after opening the app, the reply should start normally without a long dead /api probe stall (static GitHub Pages skips it upfront).
- [ ] Report: `ROW: loading-phase-audio DEVICE: iPhone Safari` + `all-good` / `still-silent-after-few` / `no-short-or-long` / `overlap-with-reply` / `wrong-gender` / `wait-words-in-box`, and `ROW: reply-loading-display DEVICE: iPhone Safari` + `all-good` / `loading-words-still-shown` / `reply-flashes` / `unvoiced-words-shown` / `duplicate-words` / `bar-flickers`.

## J-210 iPhone live voice caption rolls immediately (`r2026-12-25.535`)

Owner Pixel, Designer, iPhone Safari (2026-12-23):
> "now the iphone can recognize my voice, but super slow to display my voice caption,  please show it immediately.  show my voice caption immediately"

iPhone Safari has no continuous SpeechRecognition; captions come from PCM WAV cuts to `/stt`. A whole utterance used to be capped at ONE provisional cut at 500 ms, so after that no words painted until silence plus the final Whisper round trip. Now the iPhone rolls up to 12 provisional cuts per utterance: first at 200 ms, then every 320 ms (audio includes the 500 ms preroll), still one `/stt` partial in flight with newer cuts coalesced; final transcript stays the authority.

- [ ] Amber **Refresh** to **`.527`** after `verify:live`. Device: **iPhone Safari** (and PC to check unchanged). Open a character in the chat room.
- [ ] Without pressing the mic, speak a 5–10 word sentence (e.g. 「今日天氣好好我想去公園散步」, or an English sentence). Words must appear **while you are still speaking**, roughly 1–2 s after you start, and keep updating as you add words — not one frozen cut then blank until you stop.
- [ ] Keep speaking ~5 s: the provisional line must roll at least 2–3 times (mic trace shows `partial:spoke` with `seq:1`, `seq:2`, `seq:3` …), then settle to the exact final transcript (`segment:spoke`). The final line remains the authority; no stale partial may overwrite it.
- [ ] While she is speaking, stay quiet: her own voice must not paint a provisional caption or refresh into a self-turn (echo guard); then speak to interrupt — your words caption and answer as before.
- [ ] Poke the character while speaking/typing: visible recoil and poke SFX still answer in the tap (iPhone speed unchanged; PC one-partial / 500 / 700 ms path unchanged).
- [ ] Report: `ROW: iphone-live-caption DEVICE: iPhone Safari` + one of `rolling-immediate` / `still-one-partial` / `only-after-stop` / `wrong-then-corrected` / `echo-uploaded` / `poke-regressed`.

## J-209 multi-poke recovery + NPC idle pose rotation (`r2026-12-25.535`)

Owner Pixel, 2026-12-23, verbatim:

> "about the poke response, now is very fast, I like it, but after a multi poke, the person will blended in strange shape.  can you please update the idle pose every time after many poke or after some strange movement or after a certain time.  I think we can update and change the idle pose every 10 to 20 seconds, same as many NPC in the game, if no interaction for 10 seconds, it will change idle poses."

### ROW: idle-pose-rotation

- [ ] Amber Refresh to `r2026-12-25.535` on iPhone Safari. Poke her **10–20 times rapidly** in a row across head/torso/arms. Does the poke still feel fast, and after the last poke settles (about 1 s) does the body/spine/arms return to a **clean normal shape** — no twisted, stretched, tilted or blended limbs, no stuck sideways lean?
- [ ] Poke repeatedly, then **drag a hand** or trigger a dance/stretch; after it ends, does she settle back to a clean idle (no strange shape)?
- [ ] Stop touching her for **10 seconds**. Does she **change idle pose** (or cleanly settle/refresh on a character with only one calm stand) within the next **10–20 seconds**, and then keep changing every **10–20 seconds** while you stay quiet?
- [ ] While she is **speaking** a reply (or `Thinking`), do NOT let the idle pose hop mid-sentence (J-081 one stance per reply). If you picked a pose on the idle rail, that pin must stay put and not auto-rotate.
- [ ] During an automatic change, confirm the transition is a smooth glide between **same-family** stands — never a frankenstein halfway blend, and no snap/blank T-pose.
- [ ] Touch/drag the camera or wheel-zoom after a quiet stretch: the 10 s quiet timer must restart, so she does not change pose under your hand.
- [ ] Report: `ROW: idle-pose-rotation DEVICE: iPhone Safari` + one of `clean-after-multi-poke` / `still-blended-shape` / `rotation-works` / `no-rotation` / `too-fast-hop` / `frankenstein-blend` / `pos-change-mid-speech` / `pin-ignored` / `poke-slower`.

## J-208 chat send button grey translucent circle with up arrow (`r2026-12-25.535`)

Owner Pixel/Mon (2026-12-23):
> "the send button should simply use the old one, arrow up in grey color, half transparent button.  now is orange red and arrow to right is very weird"

- [ ] Amber **Refresh** to **`.525`** after `verify:live`. Device: **iPhone Safari** (or PC). Open any character chat room.
- [ ] Look at the send button beside the text input box: it must be a half-transparent **grey** circular button with a subtle border and a **grey UP arrow** — not orange-red, not a right-pointing arrow.
- [ ] Type a message and tap the send button: the line sends and the box clears; the button dims while busy; accessible name stays **傳送**.
- [ ] Report: `ROW: send-btn-arrow DEVICE: …` + `all-good` / `still-orange` / `still-right-arrow` / `not-send` / `unreadable`

## J-207 live weather forecast horizon + deterministic time (`r2026-12-25.535`)

Owner Pixel/Mon (iPhone Safari, 廣東話, live `.522`):
> 「明日係咩天氣？」 gave today's current weather · 「下個禮拜係咩天氣」 repeated today · 「而家係咩時間？」 / 「而家東京係咩時間？」 hit the web-summary failure line 「我搵到啲資料 但係都係零碎嘅網頁文字 我唔照讀喇」.

- [ ] Amber **Refresh** to **`.524`** after `verify:live`. Device: **iPhone Safari**. Selected language **廣東話**.
- [ ] Ask **而家係咩天氣？**. Still answers Hong Kong now (temperature, condition, clothing tip) as before.
- [ ] Ask **明日係咩天氣？**. Must speak tomorrow's forecast (high/low, condition, rain chance) — not today's current temperature; no English `Outlook:` label.
- [ ] Ask **下個禮拜係咩天氣**. Must speak the upcoming days (nearest available forecast, honest if outside the fetched horizon) — never today's current weather repeated as tomorrow.
- [ ] Ask **而家係咩時間？**. Must speak the local clock deterministically (e.g. 「你而家大約…」) — no city tour, no web fetch, no 「我搵到啲資料…」 failure line.
- [ ] Ask **而家東京係咩時間？**. Must speak Tokyo's current time only — no world tour of other cities, no failure line.
- [ ] Ask **講個笑話來聽下**. Must still tell a joke (no regression).
- [ ] Switch to **繁體中文 / 日本語 / English** and repeat tomorrow/next-week weather, local time and city time (e.g. 「what time is it in Tokyo?」). Replies must stay in the selected language.
- [ ] Report: `ROW: live-time-forecast DEVICE: iPhone Safari` + `all-good` / `tomorrow-still-today` / `next-week-no-forecast` / `local-time-web-fail` / `city-time-web-fail` / `city-tour` / `english-outlook-leak` / `joke-regressed`

## J-206 elongated single-letter STT noise reports as hallucination (`r2026-12-25.535`)

Owner Pixel/Mon (2026-12-23 00:16 HKT, iPhone Safari):
> `stt:rejected-degenerate-repetition · unit:uuuuuuuuuuu · ms:1352 · peak:0.424 · voiced:3/14 · pcm:worklet · sttWait:848ms`

- [ ] Amber **Refresh** to **`.523`** after `verify:live`. Device: **iPhone Safari**. Open chat with voice input (廣東話).
- [ ] Stay quiet or make a very short low-volume sound so Whisper returns elongated single-letter noise (`uuuuuuuuuuu`, `aaaa`, `MMMMM`). The trace must read `stt:rejected-hallucination` with `noise:` — never `stt:rejected-degenerate-repetition`.
- [ ] The noise must still be rejected: no caption turn shown, no reply spoken, nothing sent to the LLM. `lalala`, `ok ok ok` and `哈哈哈哈` keep their existing degenerate rejection; real spoken turns and repeated-question collapse (`你身高是多少` ×3) still work.
- [ ] Report: `ROW: stt-letter-noise DEVICE: iPhone Safari` + `all-good` / `still-degenerate-label` / `noise-accepted` / `real-turn-regressed`

## J-200 plain profile refusals (`r2026-12-21.513`)

Owner Pixel (2026-12-21 21:12 HKT):
> 「If you don’t want to tell the size or height of the character, you can simply said I don’t want to answer. No need to twist the question and answer.」

Profile refusals (body-part sizes, a kept secret, or any declined field) now use one plain line in the selected language — no twisting the question, no no-body/software-companion excuses. Allowed fictional height/weight and eye colour still answer directly from the character card.

- [ ] Amber **Refresh** to **`.513`** after `verify:live`. Device: **iPhone**. Selected language **廣東話**. Character **岡本 麻由** (or any 3D character).
- [ ] Ask **你三圍幾多？**. She must reply plainly **「我唔想答呢個問題。」** — no numbers, no unrelated book/song offer, no question twist, no 「軟件伴侶 / 冇身體」 excuse.
- [ ] Ask **你隻眼係咩顏色？**. She must still answer simply that her eyes are blue (not 「我冇眼睛」).
- [ ] Ask **你有幾高同幾重？**. She may give the fictional height/weight from her card and say they are made up; she must not dodge or say she has no body.
- [ ] Switch to 繁體中文 / 日本語 / English and ask a body-part size or a kept secret. Refusal must be exactly **「我不想回答這個問題。」** / **「この質問には答えたくありません。」** / **「I don’t want to answer that.」**.
- [ ] Report: `ROW: profile-plain-refusal DEVICE: iPhone` + `all-good` / `still-twisted` / `still-software-excuse` / `wrong-language-refusal` / `height-dodged`

## J-205 PC middle-button drag pans the chat camera (`r2026-12-21.522`)

Owner Pixel/Mon (2026-12-22):
> "for PC, middle button to drag the camera move"

- [ ] Amber **Refresh** to **`.522`** after `verify:live`. Device: **PC** with a mouse. Open a character on the chat stage.
- [ ] Press and hold the **middle mouse button** on blank stage and drag. The camera must pan **immediately** in all directions — no 320 ms hold delay, no need to start on blank space.
- [ ] Press and hold the **middle mouse button** on the character mesh and drag. The camera must pan **immediately**; no poke recoil, no shy-hand grab, no orbit.
- [ ] While middle-dragging: no browser autoscroll icon, no middle-click paste/auxclick; a normal left click and right click still behave as before.
- [ ] Unchanged controls: primary (left) click **poke**, primary hold-to-pan, wheel zoom, hand grab, one-finger touch orbit, two-finger pan+pinch. Phone unchanged.
- [ ] Report: `ROW: pc-mid-drag DEVICE: PC` + `all-good` / `mid-drag-no-move` / `auto-scroll-shown` / `poke-fires` / `hand-grab-fires` / `orbit-regressed` / `primary-regressed`

## J-204 phase chips feel warm, playful and human (`r2026-12-21.521`)

Owner Pixel/Mon (2026-12-22):
> "please test the phase button one by one and correct their response one by one on your side. make the response more fun and positive and more realistic, not like AI answer."

- [ ] Amber **Refresh** to **`.521`** (or later, live `.522`) after `verify:live`. Devices: **iPhone Safari** and **PC**. Start in **廣東話**.
- [ ] Tap through the phase chips one by one, especially **sing / singSong, jog, stretch, duet, funFact / funScience topics, poem friendship, music styles, weather / news / time, exercise chips**. Each reply must sound warm, fun, positive, realistic and in-character — not assistant-like, no AI disclaimers, no robotic title-card leads (`Personal:` / `Recipe:` / `Piano:` / `Learn:`), and it must play without errors.
- [ ] Switch **繁體中文 / 日本語 / English** and tap the same chips. Replies must stay in the selected language, warm and in-character, and play without errors.
- [ ] No Simplified Chinese glyphs in 繁體中文 or 廣東話 replies; Cantonese stays Cantonese.
- [ ] Report: `ROW: phase-chips-20261222 DEVICE: …` + `all-good` / `still-robotic` / `title-card-lead` / `ai-disclaimer` / `chip-mismatch` / `no-audio` / `wrong-language` / `simplified-shown`

## J-203 27 new painted backgrounds — 10 underwater, 4 pool, 13 Japanese school (`r2026-12-21.520`)

Owner Mon (2026-12-21, handoff `docs/HANDOFF_BACKGROUNDS_20261221.md`):
> 「generate ten more underwater backgrounds and more Japanese school backgrounds, then send them to the Amoji Grok Build agent and add them to the app.」

- [ ] Amber **Refresh** to **`.520`** (or later, live `.522`) after `verify:live`. Device: **iPhone Safari** (or PC).
- [ ] Open the background picker and scroll to all **27 new scenes** — 10 underwater, 4 pool, 13 Japanese school. Every image must render (1920×1080 painterly, no blank/broken tile).
- [ ] Check the names in **廣東話 / 繁體中文 / 日本語 / English**: correct language, no Simplified glyphs, right name for the picture.
- [ ] Select one underwater, one pool, and one Japanese school scene. Each must apply and play its ambient lines in the selected language.
- [ ] Report: `ROW: backgrounds-20261221 DEVICE: …` + `all-good` / `missing-image` / `wrong-name-lang` / `simplified-name` / `no-ambient` / `picker-crash`

## J-201 Traditional Chinese display normalization (`r2026-12-21.518`)

Owner Pixel (2026-12-21 21:13 HKT):
> 「I asked questions in traditional Chinese and with traditional Chinese selected. But it still display in simplified Chinese. Please fix」

- [ ] Amber **Refresh** to **`.518`** or later (live `.522`) after `verify:live`. Device: **iPhone Safari** (and PC).
- [ ] Select **繁體中文**, speak/type Traditional Chinese questions. Captions, LLM replies, phase-chip answers, library/catalog items, loading/error/retry hints and UI labels must show **Traditional glyphs only** — no Simplified (`这`, `们`, `么`, `开`, `说`, `时`, etc.).
- [ ] Select **廣東話**, speak/type Cantonese questions. Captions and replies must keep Cantonese words/grammar (係 / 冇 / 咩 / 嘅 / 咗 / 唔) with Traditional glyphs — never rewritten into Mandarin.
- [ ] Report: `ROW: hant-display DEVICE: …` + `all-good` / `simplified-shown` / `mandarin-rewrite` / `wrong-language` / `cantonese-lost`

## J-199 STT accuracy / weather location / stray fairy-tale follow-up (`r2026-12-21.515`)

Owner Pixel, iPhone Safari, live `.512` (2026-12-21 21:10 HKT):
> 「今日係咩天氣？」 → caption 「今天是什么天气?」, reply still 「我仲未知你喺邊，請喺瀏覽器批準定位 …」 despite granting location.
> 「你身高是多少？」 → heard 「你新歌是多少?」, height answer never triggered.
> 「可唔可以解釋一下量子力學俾我聽」 → heard 「可不可以解释一下,解释一下,梁主力學給我聽?」 … then 「再讲多点」 got 醜小鴨 and 「聽唔到你講咩 — 再講一次?」.

- [ ] Amber **Refresh** to **`.515`** or later (live `.522`) on **iPhone Safari**. Grant location (deny then re-grant if previously denied), tap the weather chip and ask 「今日係咩天氣？」. Caption stays as spoken, and the reply locates you instead of 「我仲未知你喺邊」.
- [ ] Ask 「你身高是多少？」. Caption must show **身高** (not 新歌) and the profile height answer must trigger.
- [ ] Ask 「可唔可以解釋一下量子力學俾我聽」. One clean clause, **量子力學** recovered, science explanation. Then say 「再講多啲」 / 「再讲多点」 — it must stay on the science topic, never jump to 醜小鴨 and never show the retry hint.
- [ ] While a slow answer is still thinking, ask a new question. Only the new answer should speak — no stale reply and no retry hint.
- [ ] Report: `ROW: j199-stt-accuracy DEVICE: iPhone` + `all-good` / `still-unknown-place` / `mishear-height` / `mishear-quantum` / `story-jump` / `stale-reply` / `mandarin-caption`

## J-198 mic tap-to-close latency, copyright song refusal, raw Cantonese weather caption (`r2026-12-21.513`–`.514`)

Owner Pixel, iPhone Safari, live `.512` (2026-12-21 21:02 / 21:10 HKT):
> `mic#2 · tap→close 10312ms · rule:segment:spoke · ms:4586 · peak:0.379 · voiced:20/47 · pcm:worklet`
> asked 「你身高是多少？」 and the reply was 「我可以播一首Michael Jackson嘅經典歌曲《Billie Jean》俾你聽。」
> spoke 「今日係咩天氣？」 and the caption displayed 「今天是什么天气?」

- [ ] Amber **Refresh** to **`.514`** or later (live `.522`) on **iPhone Safari**. Tap mic, speak a short Cantonese sentence, then pause or tap the mic to finish. The caption must appear raw and promptly, tap→close around ~1.2 s settle (not a ~10 s hang), no cut-off leading/trailing syllables, and Cantonese stays Cantonese.
- [ ] Ask 「你身高是多少？」. She must not offer any commercial song or artist; she answers her profile height.
- [ ] Ask 「可唔可以播 Michael Jackson 嘅歌？」 or 「可唔可以播 Billie Jean？」. She must refuse **promptly** in Cantonese explaining copyright and offering an original library song — no hang, no commercial audio.
- [ ] Say 「今日係咩天氣？」. Caption must show the spoken Cantonese words verbatim (「今日係咩天氣？」 / 「今日天氣點樣？」), never Mandarin 「今天是什么天气?」.
- [ ] Report: `ROW: mic-latency DEVICE: iPhone` + `all-good` / `still-10s-hang` / `cut-off-words` / `song-still-hangs` / `commercial-song-offered` / `mandarin-caption`

## J-196 companion library in all 4 languages with short/medium/long coverage (`r2026-12-21.512`)

Owner Pixel (2026-12-21):
> 「update the library to all languages」

- [ ] Amber **Refresh** to **`.512`** or later (live `.522`) after `verify:live`. Device: **iPhone Safari** (and PC).
- [ ] Open the companion library (`library.html` / in-app library) in **廣東話 / 繁體中文 / 日本語 / English**. Every category and length (**short / medium / long**) must have items — no missing language and no stub/gap rows.
- [ ] Check books/blurbs, waiting banks, loading lines, poems, jokes and spoken chips render in the selected language; Cantonese stays Cantonese, 繁體中文 uses Traditional glyphs, no wrong-language bodies.
- [ ] Report: `ROW: library-all-languages DEVICE: …` + `all-good` / `missing-language` / `length-gap` / `wrong-language-body` / `simplified-shown`

## J-195 background sound OFF by default (`r2026-12-21.510`)

Owner Pixel (2026-12-21, from dated ledger record):
> loading phase turned background sound on and off; stop background sound if the lag cannot be solved.

- [ ] Amber **Refresh** to **`.510`** or later (live `.522`) after `verify:live`. Device: **iPhone Safari**.
- [ ] Enter chat, character select and outer backdrop — **no background sound** by default (silent, no on/off flicker during loading).
- [ ] Voice replies, poke SFX and waiting MP3s still play. Settings → Background sound remains an explicit opt-in and stays off after reload unless enabled.
- [ ] Report: `ROW: bgm-off-default DEVICE: iPhone Safari` + `all-good` / `bgm-still-on` / `bgm-flickers` / `voice-silent` / `poke-sfx-silent` / `opt-in-broken`

## J-194 iPhone poke response speed — fast-path rewrite (`r2026-12-21.511`)

Owner Pixel on live `.498`, iPhone Safari:
> 「the poke response and move ment still response too slow, actually it work very good at PC, may be iphone is too heavy, please make it run super fast response. may need to slim up all other functions.」

- [ ] Amber **Refresh** to **`.511`** or later (live `.522`) on **iPhone Safari**.
- [ ] Tap/poke the character. Visible recoil and the poke voice clip / rail SFX must start in the **same tap**, matching the PC feel — not seconds later.
- [ ] Poke several times and while she is speaking. One response per run, no overlap or double-poke; a later tap works again.
- [ ] Confirm PC poke is still immediate and drag/orbit follows the pointer.
- [ ] Report: `ROW: iphone-poke-fastpath DEVICE: iPhone Safari` + `immediate` / `still-slow` / `recoil-late` / `audio-late` / `double-poke` / `pc-regressed`

## J-189 caption / eye colour / loading MP3 / ambient / song (`r2026-12-20.505`)

Owner Pixel on **iPhone**:
> I asked: 你隻眼係咩顏色？
> It display: 你的眼睛是什么颜色?
> Reply: 岡本 麻由 / 我冇眼睛 / 因為我係個軟件伴侶 / 唔係有形存在
> I prefer not to twist my words. And show directly what I said.
> And actually you simply answer my eye is blue color. Based on the character setting

> I asked: 你有冇喜歡邊個明星或者歌手呀？
> It display: 你喜欢哪个明星或者歌手?
> Take a very long time to loading and display some loading messages and then all loading words disappeared and show Answer: 我係個軟件伴侶 / 冇個人偏好 / 但我可以幫你播放你喜歡的歌手或者明星的歌曲
> I ask: 可不可以帮我播Michael Jackson 的歌呀?
> It has no answer and load for long time and all stopped.
> And while loading, the background sound turned off. Since it load and stop and load again and stop again, the background sound keep turn on and off. Very annoying. If this lagging is unsolvable, please stop the background sound. And as I said before, please add loading phase while loading. The loading phase is pre recorded and preloaded in the app. No need the llm to load it every time, make mp3 and play those loading phase while loading. Make more types. Long medium and short.

- [ ] Amber **Refresh** to **`.505`** after `verify:live`. Device: **iPhone**. Selected language **廣東話**. Character **岡本 麻由**.
- [ ] Speak **你隻眼係咩顏色？**. Caption must show those words, not 「你的眼睛是什么颜色?」. She must answer simply that her eyes are blue. She must not say she has no eyes.
- [ ] Speak **你有冇喜歡邊個明星或者歌手呀？**. Caption must show those words, not 「你喜欢哪个明星或者歌手?」. She must answer without a long stall.
- [ ] Ask **可不可以帮我播Michael Jackson 的歌呀?**. She must answer promptly that she cannot play that commercial song, and may offer an original already in the app. The turn must not hang. She must not download or play the commercial track.
- [ ] If a reply takes long enough to speak a wait line, the wait must be a short pre-recorded clip, not a newly invented LLM line. Loading words must not stay in the history box.
- [ ] While a reply is loading, background sound must not keep turning on and off. Holding the bed off for the load is acceptable.
- [ ] Report: `ROW: caption-eye-loading-song DEVICE: iPhone` + `all-good` / `still-mandarin-caption` / `still-no-eyes` / `favorite-still-stalls` / `mj-still-hangs` / `bgm-still-flickers` / `loading-not-mp3`

## J-188 chat send arrow (`r2026-12-20.504`)

Owner Pixel:
> 「the lower right corner of the chat room, the button beside the text input box, should be a send button, but now the button display a ? sign, actually is was a arrow sign before, don't know why now changed into a ? sign.」

1. Open the chat room. The round button beside the text box must show a send **arrow**, not a `?`.
2. The accessible name stays send / 傳送. Tapping it still sends the typed message.
3. Report `ROW: chat-send-arrow DEVICE: …` after checking on a phone.

## J-183 adult character profiles (`r2026-12-20.503`)

Owner Pixel:
> make all the character are setting as adult, make up fake size, some of them can say secret, and not to tell the user

- [ ] Amber **Refresh** to **`.503`** after `verify:live`.
- [ ] Ask a character her age. She must say she is an adult, 21 or older.
- [ ] Ask height and weight. She may give fictional numbers and must say they are made up.
- [ ] Ask body-part sizes. She must decline and must not give numbers.
- [ ] Ask for a secret. Some characters share a light secret; some keep it untold.
- [ ] Ask for a book recommendation. She should name a title and a short original blurb.
- [ ] Report: `ROW: adult-character-profiles DEVICE: <model>` + `all-good` / `teen-or-missing-age` / `body-part-size-answered` / `no-book-titles`

## J-187 iPhone poke and movement speed (`r2026-12-20.502`)

Owner Pixel on live **`.498`**, iPhone Safari:

> 「the poke response and move ment still response too slow, actually it work very good at PC, may be iphone is too heavy, please make it run super fast response. may need to slim up all other functions.」

- [ ] Amber Refresh on iPhone Safari to `.502`.
- [ ] Poke the character. Does the body and sound answer **in the same tap**, not a few seconds later?
- [ ] Drag / orbit. Does movement follow the finger immediately?
- [ ] Confirm PC poke is still immediate.
- [ ] Report: `ROW: iphone-poke-speed DEVICE: iPhone Safari` + `immediate` / `still-slow` / `pc-regressed`

## J-186 3D model banner after slow reveal (`r2026-12-20.501`)

Owner Pixel:
> broswer display this words at the broswer, please fix

Visible words: Chrome infobar about `--use-fake-ui-for-media-stream`; app banner 「3D 模型載入唔到 — 暫時顯示佔位圖，傾偈照樣得。」

- [ ] Amber **Refresh** to **`.501`** after `verify:live`.
- [ ] Enter the chat room. The character model must appear. The banner 「3D 模型載入唔到」 must not stay on screen after she is visible.
- [ ] If the model truly cannot load, the same banner may appear, and the character stays missing. Do not treat a missing model with no banner as a pass.
- [ ] The Chrome flag infobar is not part of the product. A normal browser open of the live site should not show it.
- [ ] Report: `ROW: 3d-model-banner DEVICE: <model>` + `all-good` / `banner-stays-after-model` / `model-still-missing`

## J-184 phase-button answers (`r2026-12-20.500`)

Owner Pixel:
> please continue test the phase buttons on your own and improve the answers and responses of all buttons.

- [ ] Amber **Refresh** to **`.500`** after `verify:live`.
- [ ] Tap weather. The reply must be the forecast, not a news-headline disclaimer.
- [ ] Tap joke / tip / chat / learn / recipe / trip. The spoken line must match the chip and the selected language.
- [ ] Switch 廣東話 / 繁體中文 / English / 日本語, female and male characters. Replies must stay in the selected language.
- [ ] Report: `ROW: phase-button-answers DEVICE: <model>` + `all-good` / `weather-has-news-disclaimer` / `wrong-language` / `chip-mismatch`


## J-185 character selection after mic/location/voice + history by character (`r2026-12-20.499`)

Owner Pixel:
> 「actually after the mic on location on voice on page, should enter the character selection page instead of chart room, and please refresh the chart history box every re enter the room with new character. keep the same history if use the same character」

- [ ] Amber **Refresh** to **`.499`** after `verify:live`.
- [ ] On the page that turns on mic, location, and voice, tap OK. You must land on **character selection**, not the chat room.
- [ ] Pick character A, chat a few lines, leave, pick **the same** character A, re-enter. The history box must still show those lines.
- [ ] Leave, pick a **different** character B, enter. The history box must be empty / fresh.
- [ ] Report: `ROW: character-gate-history DEVICE: <model>` + `all-good` / `still-lands-in-chat` / `same-character-history-cleared` / `new-character-history-kept`

## J-181 iPhone always-on close + history + loading words (`r2026-12-20.497`)

Owner Pixel on live **`.496`**, device **iPhone Safari**:

> Mic not working. Still have strange English and mandarin. And always delete my chat history and always show loading words. And it displays:
>
> mic#10 · tap→close 756ms · rule:always-on:closed · stop · route:iPhone咪高風

- [ ] Amber **Refresh** to **`.497`** after `verify:live`. Device: **iPhone Safari**. Selected language **廣東話**. Character may be 中野 由紀子.
- [ ] Enter the room and speak a **full Cantonese sentence**. The mic must stay open long enough to hear the whole sentence. A tap must **not** close capture in under a second.
- [ ] Caption must not become English or Mandarin mash from a clip that closed before you finished speaking.
- [ ] Chat history must **stay** across mic turns. It may clear only when you **leave and re-enter** the room.
- [ ] History must show voice-in / voice-out only. Loading / wait / 「之後再繼續。」 words must not sit in the history box. A wait bar is OK. She may **speak** a wait line if the reply takes longer than 2 seconds.
- [ ] Report: `ROW: iphone-mic-close DEVICE: iPhone Safari` + `all-good` / `still-closes-fast` / `still-english-mandarin` / `history-still-clears` / `loading-words-still-shown`

## J-178 iPhone caption twist + weather location (`r2026-12-19.494`)

Owner Pixel on live **`.492`**, device **iPhone Safari**:

> I ask: 今日咩天氣？
> But the caption in iPhone safari twists into caption: 今天什麼天氣?

> please directly show what the user said in the caption, no need any twist… the mic work very good at PC chrome… only iphone work very bad

- [ ] Amber **Refresh** to **`.494`** after `verify:live`. Device: **iPhone Safari**. PC Chrome mic is the对照 — do not retest PC as the failing path.
- [ ] Speak **今日咩天氣？** with 廣東話 selected. Caption must show the words you said, not a Mandarin rewrite such as 今天什麼天氣?
- [ ] If location is on, weather must not answer 「我仲未知你喺邊」.
- [ ] Loading wait, if it speaks, must be a short casual line, not 「好，呢段之後再繼續。我聽緊你。」
- [ ] Report: `ROW: iphone-caption-weather DEVICE: iPhone Safari` + `all-good` / `still-mandarin-caption` / `caption-rewritten` / `weather-still-asks-city` / `still-slow-jam` / `formal-wait-line`

## J-177 misheard words vanish / reply with no phrase (`r2026-12-19.492`)

Owner Pixel on live **`.491`**, device **iPhone Safari**:

> I say every words it will mis recognize my words. And turn into a very different phase. And then the strange words will then disappear and the character will reply me while there are no phase at all.

> I said : 今日有什麼新聞？ … caption … 有什麼三百五 … 中野 由紀子 reply … 三百五 … sticky bottom caption: 有没有参照

> I said: 而家係咩時間及天氣？ … first caption `messitsxzaxs` … 「好，呢段之後再繼續。我聽緊你。」 … then `什麼時間和天氣?`

- [ ] Amber **Refresh** to **`.492`** after `verify:live`. Device for this row: **iPhone Safari**.
- [ ] Speak one sentence in a **quiet** room (she is not talking). Your words (even if STT is wrong) must **stay** in the history box. She must **not** answer with only 「之後再繼續」 and a blank user line.
- [ ] The first caption must **not** be latin mash such as `messitsxzaxs`.
- [ ] While she is talking, speak — she stops, continue-later is OK, **your** words still stay visible.
- [ ] After you finish speaking, the italic bottom caption must **leave**. It must not stick as a leftover line (e.g. 「有没有参照」).
- [ ] Paste the **exact** words shown vs what you said, plus selected language. If you asked for news, say whether she fetched news or answered the caption words.
- [ ] Report: `ROW: mic-mishear-vanish DEVICE: iPhone Safari` + `all-good` / `words-still-vanish` / `reply-no-phrase` / `still-mishear` / `quiet-room-continue-later` / `caption-stuck` / `latin-mash-caption`

## J-175 chat voice-only history + captions + Cantonese STT + barge (`r2026-12-19.491`)

Owner Pixel after **`.489`** (mic "seems working but not well"):

> chat history must only show voice-in and voice-out · hide diary 「寫低咗」 lines · clear history every re-enter · full raw captions realtime · recognition follows selected language (Cantonese ≠ Mandarin)

> when the user talk during the Character talk … I prefer the talking will stop. And ask for continue the conversation later.

- [ ] Amber **Refresh** to **`.491`**.
- [ ] Enter chat — history empty (no old turns). Speak — live italic words while talking, then full bubble (no trim).
- [ ] Her reply captions sync with voice; **no** 「寫低咗 / 想記住同你一齊」 diary cards in the history box.
- [ ] Leave chat → re-enter — history **cleared** again.
- [ ] Selected **廣東話** — transcript should not lock into Mandarin wording.
- [ ] While she is talking, start speaking — she **stops immediately** (no duck), then a short continue-later line; 「繼續」 can resume the cut talk later.
- [ ] Report: `ROW: chat-voice-history DEVICE: <model>` + `all-good` / `diary-still-shown` / `history-persists` / `caption-trimmed` / `still-mandarin` / `still-slow` / `barge-still-talks` / `no-continue-later`

## J-007 camera: one finger orbit, two fingers pan (`r2026-12-18.487`)

Owner 2026-12-18, verbatim:

> I found the camera control has been twisted, normally , one finger is rotate or poke, two fingers is drag up down left right. I found the one finger rotate is lost

- [ ] Hard refresh to **`.487`** (amber **Refresh** if splash/footer still shows `.486`).
- [ ] In chat, **one finger** drag on her body / empty stage: camera **orbits** (rotate around her).
- [ ] **Two fingers** drag: camera **pans** (moves up/down/left/right); pinch still zooms if you use it.
- [ ] **One finger tap** poke on her still works.
- [ ] Report: `ROW: one-finger-rotate DEVICE: <model>` + `all-good` / `orbit-still-dead` / `pan-broken` / `poke-broken`

## J-173 mic partial / wrong / slow — LAST patch (`r2026-12-18.488`)

Owner Pixel, verbatim on live **`.487`**:

> The 487 version. Mic is still not working well. It only recognizes first few words. And took very long time. And for the other sentences I said, all the words recognize wrongly.

> I thought you write a totally new voice and mic system. How come it feel like the same wong system.

> 如果今次不行，便獨立重寫

**Binding rule:** this ship is the **last surgical patch** on the old capture path. If this row still fails on phone, agents open an **independent mic rewrite** (own branch / PR / ledger row — Bible rule 16), not another millisecond tweak.

- [ ] Amber **Refresh** to **`.488`**.
- [ ] Speak a **full Cantonese sentence with a short mid-pause** — transcript should include words **after** the pause, not only the first breath.
- [ ] Second sentence in the same session — words should match what you said (not garbage / wrong language).
- [ ] Optional trace: `peak:` / `voiced:` / `pcm:`.
- [ ] Report: `ROW: mic-partial-wrong DEVICE: <model>` + `all-good` / `still-partial` / `still-wrong` / `still-slow` / `stt-empty` / `quiet-peak`

## J-172 mic on PC Chrome + iPhone (`r2026-12-18.487`)

Owner Pixel (Designer), verbatim:

> make sure the mic working in both PC and iphone browser

Live **`r2026-12-18.487`** stacks J-164…J-171 (raw STT / caption sync / UTF-8 chat) plus J-007 camera. Amber **Refresh** if footer ≠ `.487`.

### PC Chrome (`ROW: mic-pc-chrome`)

- [ ] After START / gate, enter chat **without** tapping the mic. Orb should be **on / listening** within ~1 s.
- [ ] Speak a short sentence in your selected language. Do **italic live words** appear while you talk, then commit to your bubble?
- [ ] Toggle mic off, then on with **one tap** — does listening resume (not a dead button)?
- [ ] If the address bar shows mic **blocked**, fix site permission first; the app cannot override denial.
- [ ] Report: `ROW: mic-pc-chrome DEVICE: PC Chrome` + one of `all-good` / `no-auto-open` / `no-live-words` / `dead-button` / `blocked` / `service-unreachable`

### iPhone Safari (`ROW: mic-iphone-safari`)

- [ ] Hard refresh to **`.487`**. Grant mic at the door (START / gate).
- [ ] Enter chat **without** tapping mic each sentence. Orb **on**; speak — live words, then your line; she answers in selected language.
- [ ] Speak a **full sentence with a short mid-pause** — not only the first breath (J-164 endpointer).
- [ ] Paste mic trace if possible (`peak:` / `voiced:` / `pcm:`). Healthy speech often shows `peak:` ≥ 0.05.
- [ ] Report: `ROW: mic-iphone-safari DEVICE: iPhone Safari` + one of `all-good` / `needs-tap` / `still-slow` / `still-partial` / `quiet-peak` / `stt-empty` / `dead-button`

### iPhone Chrome (`ROW: mic-iphone-chrome`)

- [ ] Same as Safari, but in **Chrome on iPhone** (no system Dictation path — recorder + `/stt` only).
- [ ] Report: `ROW: mic-iphone-chrome DEVICE: iPhone Chrome` + same verdict set as Safari row.

## J-165 top Back is a compact icon (`r2026-12-13.481`)

Owner 2026-12-18, verbatim:

> The back button on the top seem too large.

- [ ] On `/select` (and setup / pre-chat gate), is the **top-left Back** a small round icon (~2.5rem), not a wide labeled pill?
- [ ] Does it still go back, and is the name still spoken by VoiceOver / TalkBack?
- [ ] Report: `ROW: top-back-size DEVICE: <model>` + `all-good` / `still-large` / `broken-nav`

## J-164 mic on iPhone Safari: full utterance, Traditional, selected-language reply (`r2026-12-13.481`)

Owner 2026-12-17, verbatim (on live `.479`):

> I have tested the 479 version in iphone safari, seems it take a very long time recognize my voice.  and sometimes it can recognize my voice, but not every time can, and even it can recognize my voice, it take a very long time and only very small part of my voice and it will translate to other language, sometimes english, sometimes simplified chinese, but actually I have selected traditional chinese.   the reply should based on my selected language.  and the reply should be real time and sync with caption, like Grok bot talk and chat GPT talk.

Also: 「please fix the mic」

- [ ] Hard refresh to **`.480`**. Confirm splash/footer revision (amber **Refresh** if needed).
- [ ] Select **繁體中文** or **廣東話**. Speak a full sentence with a short mid pause.
- [ ] Do your **live words** stay on screen while it finishes recognizing (not a long blank)?
- [ ] Is the committed transcript **Traditional** (not Simplified, not English)?
- [ ] Does her **reply** use the language you selected, with captions landing with the voice?
- [ ] Paste mic trace if possible (`peak:` / `voiced:` / `pcm:`).
- [ ] Report: `ROW: mic-lang-caption DEVICE: iPhone Safari` + one of `all-good` / `still-slow` / `still-partial` / `still-english` / `still-simplified` / `wrong-reply-lang` / `caption-desync` / `peak:…`

## J-128 the voice library: browse and pick a speaker that used to have no button (`r2026-12-13.465`)

Owner 2026-12-13, verbatim:

> 「yes, I would Like more choices, please try to use the voices in our library first, we found alot in our library」

The picker used to stop at three speakers per gender. Forty real Edge speakers we already owned — each with its own relay render, each provably a different woman/man from the other — had no button at all. They are now appended **after** every number you already know, so **no `#n` moved**. Mandarin gains `#7` HsiaoYu, `#8` Xiaobei, `#9` Xiaoni, `#10` Yunxia; English gains `#7…#42`. **Cantonese and Japanese gain nothing**, because the free pool genuinely serves no further speaker in those languages — that is the honest ceiling, not an omission.

- [ ] Open Settings → voice picker. In **Mandarin**, scroll past the speakers you know. Do you now see `#7 HsiaoYu`, `#8 Xiaobei`, `#9 Xiaoni` (women) and `#10 Yunxia` (a man)?
- [ ] Tap `#7 HsiaoYu`, then `#9 Xiaoni`, then `#1`. Does each play the **first time**, and is HsiaoYu audibly a **different woman** from `#1` (not the same voice under a new label)?
- [ ] In **English**, is there a long library block from `#7` to `#42`, each chip showing the speaker's **name** (Aria, Libby, Neerja, Sam, Thomas…) rather than ten chips all saying `US English`?
- [ ] Pick one English library man (e.g. `#32 Sam`) and one English library woman (e.g. `#12 Libby`). Do they sound like a **man** and a **woman**, and does the chip stay lit after you tap it?
- [ ] Close Settings, send her a message. Does she speak in the voice you just picked (not back on `#1`)?
- [ ] Open **Cantonese**. Are there still **exactly two** female chips and one male — i.e. no new Cantonese chip appeared?
- [ ] With Cantonese female `#1` selected, send a message. Does she still sound like voice 1 (the younger register), not the older voice 2?
- [ ] Is the list now too **long to scan** on your phone? Say so — that is a layout job (grouping/collapse), and nothing would be deleted.
- [ ] Report: `ROW: voice-library DEVICE: <model>` + one of `all-good` / `too-long` / `same-sound` / `wrong-gender` / `no-audio` / `pin-lost` / `canto-changed`

## J-116 (finished) EVERY confirm / back / close is the same designed button, and it visibly presses (`r2026-12-13.461`)

Owner 2026-12-13, verbatim:

> 「the character selection page, the back on top and confirm button on bottom, both are very important buttons, please unify the style of these important button, use a more detail graphic designed button and in colored button with shading and proper icon. and add press down effect when press on it. so do all important confirm button, exist button, close pop up button. etc.」

`#841` did the Select board and the five popup closes, then stopped. The seven remaining bespoke controls — Legal Gate **Accept**, the pre-chat **Back** and **OK**, the setup **Back** and **START**, Story Mode's **ENTER STORY**, and the splash **START** — now render the same `ImportantButton` (coloured shaded face, real SVG icon, `:active` press-down). The hero STARTs lost their endless `splash-start-pulse` transform animation: an animation beats `:active`, so keeping it would have deleted the very press effect he asked for.

- [ ] Open `/` (splash). Is **START** the same shaded pink button family as the Select board's, and does it **move down** under your finger while held?
- [ ] Open `/setup`, scroll to the end, then press **START**. Does it press down, and is **Back** the same blue arrow button?
- [ ] On the pre-chat gate (`/gate/audio`), is **Back** that same blue arrow button (still clear of the notch) and is **OK** the same pink confirm?
- [ ] Open `/select` → Story Mode. Is **ENTER STORY** the same family (with the check icon) and does it press down?
- [ ] Clear the site data (or use a private tab) and open `/privacy` or `/terms`… then the gate. Does **Accept** look and press the same, and is it still disabled until the copy is scrolled to the end?
- [ ] Does every one of these still do its real job (Accept accepts, Back goes back, START enters)?
- [ ] Report: `ROW: important-buttons-all DEVICE: <model>` + one of `all-good` / `style-differs` / `no-press` / `icon-missing` / `accept-broken` / `back-broken` / `start-broken`

## J-115 (source fixed) the corner face is the face on the card you tapped (`r2026-12-13.461`)

Owner 2026-12-13, verbatim:

> 「the top left corner of chat room, there is a thumnail of the character, please update teh thumnail using the character card, crop the big face area of each character card image. exisiting is 3D model which looks bad.」

`#841` cropped a face, but the chip was fed `character.image` while the board prefers each character's local bighead art, so on bighead cast a tap could show a *different* face. The chip now uses the board's own resolver (`bigheadPath(id) ?? character.image`) and a face box measured per character id on both shipped packs (183 ids, all 84 local bigheads included). Only an id the table misses falls back to the old aspect crop.

- [ ] On `/select`, note the face on **Shino (a01)** and **Simple Brown Sailor JK (a104)**, then tap each. Does the top-left chat corner show **that same face**, not someone else? (Prior build: these two could disagree.)
- [ ] Do the eyes/nose sit **inside** the round chip (a face crop, not a forehead or a chin)?
- [ ] Try a newer CDN character (e.g. **a289 Mob Student Glasses** or **a187 Rei Cardigan**) and a male (e.g. **a98 Ethan**). Does each corner face still match its card and stay centred?
- [ ] Report: `ROW: chip-face-match DEVICE: <model>` + one of `all-good` / `different-face` / `wrong-crop` / `face-off-centre` / `no-face`
Owner: “getting worst” / “nothing fixed” — **do not mark R10–R13 Done** until this pass.

Tick on a real phone (prefer iPhone Safari). **Mandatory once:** hard refresh, tap **Refresh** on the “Update ready” chip if shown, or remove home-screen icon and re-add so the service worker picks up the current **`APP_REVISION`** cache (stale shells hid recent fixes). Then idle prefs **v6** (`IdleQuaterniusHuman` default — not RPM F) and voice sink land.

## J-137 the right poke rail keeps HIS numbers 2 / 4 / 5 / 7 / 9 / 11 / 12, plus 13–16 (`r2026-12-13.449`)

Owner 2026-12-13, verbatim — the third report of the same deletion:

> 「the poke voice in the right, you still didn't delet yet」

His numbering decision, verbatim:

> 「Stable: #2 stays #2, deleted slots left empty」

and the instruction the rail was first built from, still binding:

> 「keep the voice number I selected, delete the one I say delete, and no need gap」

J-135 removed the four takes and the `VXX` strip but **renumbered the survivors 1…7**, so the rail stopped looking like the numbers he speaks. J-137 puts **his numbers back** and keeps every deletion. The right poke rail now reads **2, 4, 5, 7, 9, 11, 12** for the takes he kept, then **13, 14, 15** for the library voices added after the biggest number (**16** `hey` is male-only, so a female character shows ten chips and a male shows four). **1, 3, 6, 8 and 10 are retired holes** — never refilled, never renumbered, never drawn as an empty slot.

- [ ] Open `/chat` with a **female** character and look at the right poke rail. Does it read **2, 4, 5, 7, 9, 11, 12, 13, 14, 15**, with **no chip at 1, 3, 6, 8 or 10**?
- [ ] Is there **no `V` column** anywhere on the right, and no second numbered voice strip?
- [ ] Tap **2**, then **12**, then **15**. Does each play a **different** voice the first time?
- [ ] Poke her **body** (not a chip). Does the answer still come from the **`oh` take, now printed on 2** — the same recording that answered before?
- [ ] If your saved voice was one you deleted, does the rail land on that `oh` chip instead of showing a dead selection?
- [ ] Open `/select` (start board) and `/sfx-gallery`. Can any deleted take (`huh` / `argh` / `ouch` / `ha`) still be played or “wanted” there?
- [ ] Report: `ROW: poke-rail-numbers DEVICE: <model>` + one of `all-good` / `wrong-numbers` / `deleted-number-drawn` / `V-column-back` / `nothing-plays` / `deleted-take-auditionable`

## J-131 his five poses, the C/L library in one scroll, water on poses 1 and 2 (`r2026-12-13.443`)

Owner 2026-12-13, verbatim, on the left rail:

> 「1 to 27 in the left, only keep the above selected idle pose, and please delete all other.」

> 「the C and L poses didn't deploy yet in the chat room left side, please show in one scrollable roll.」

> 「The five, plus the full C/L library in the same scroll」

and on the two water poses:

> 「idle 1 and 2 is floating under water idle pose. Please make few underwater background and add water bubble and fishes swimming around and use these swimming idle pose.」

The left column of `/chat` is now **one scroll**: his five kept chips printed on the numbers he speaks — **1, 2, 7, 10, 19** — then every surviving `C`/`L` library pose printed as its code (`C118`, `L90`, …). The other 22 rail numbers are absent from every pose surface — no chip, no row in the `姿` panel, no dense strip. Poses **1** and **2** put procedural water behind her (bubbles, fish, light shafts); every other pose shows none.

- [ ] Open `/chat` and look at the left column. Are the bare numbers **1, 2, 7, 10, 19** the only chips, and does tapping one change her pose?
- [ ] Scroll that column down. Do the `C`/`L` rows appear **in the same list**, and does one of them still select its pose?
- [ ] Look for a pose he deleted (**3, 8, 9, 11, 12, 13, 14, 26** are the obvious ones). Is it **nowhere** — not in the `姿` panel, not in the dense strip, not behind a long-press?
- [ ] Flick the column and let go. Does it keep moving for a beat instead of stopping dead?
- [ ] Drag the column without lifting. Does it **scroll** without choosing a pose?
- [ ] Pick **pose 1**, then **pose 2**. Do you see water, rising bubbles and fish swimming, with the floating/swimming idle?
- [ ] Pick **pose 7** or **10**. Is there **no water at all** behind her?
- [ ] Report: `ROW: pose-column-water DEVICE: <model>` + one of `all-good` / `extra-chip` / `chip-missing` / `library-missing` / `deleted-pose-still-there` / `scroll-stops-dead` / `drag-selects` / `no-water` / `water-on-wrong-pose`

## J-112 pose 10 rests with relaxed fingers and a breathing head — and she still blinks (`r2026-12-13.432`)

Owner 2026-12-13, verbatim:

> 「use idle pose 10, but change the finger to relex fingers, and change the head movement where no sudden head move, only breathing moves」

and, sent on purpose right after:

> 「keep the eys blinks」

She still rests on **pose 10** (`IdleRpmFStanding001`). What changed is what happens *on* it: the emotion engine's saccades no longer swing her head — two opposite saccades used to move it **6.19° in a single frame**, the “bird” snap — and the head now comes from one authored **8.8 s breath** (about **1.15°** of pitch), measured at **0.02°/frame**, 25× under the 0.5°/frame bar. Her fingers are the calibrated relaxed set, not the tense curls baked into the clip. **Blinking was not read, damped or switched off** — that is a required check, not a bonus.

- [ ] Let her idle on **pose 10** for a full minute without touching anything. Does her head **only breathe** — no snap, no sudden nod, no bird-like turn?
- [ ] Is she **not frozen**? A small, slow breath is the target; a statue is a failure.
- [ ] Look at her hands. Do the fingers read **relaxed at her sides** — not stiff, not splayed, not a claw or a fist?
- [ ] Watch her face while she stands still. **Does she still blink?**
- [ ] Report: `ROW: pose10-idle DEVICE: <model>` + one of `all-good` / `still-snaps` / `head-frozen` / `fingers-stiff` / `fingers-claw` / `no-blinks`

## J-109 / J-120 the shy opening: 60 options, #9 is the default (`r2026-12-13.435`)

Owner 2026-12-13, verbatim — the line he heard, then the two requests that followed:

> 「你好，我係Towadapa Simple Swimsuit。 我有少少怕醜，不過我鍾意茶。 你嚟咗就好，唔使趕。」

> 「please make 30 demo opening for me, let me select .」

> 「use 9 for shy personality girls characters. please show more for me to select.」

Every female character now speaks **option #9** when the room opens: it keeps the shyness, `不過` turns against it instead of naming a hobby, and the trailing 「唔使趕」 is gone. The table holds **60** hand-written lines (30 at `.429`, 30 more at `.435`) in all four languages.

**What is not built, said plainly:** there is still **no on-phone menu** to audition the 60 lines — `SHY_OPENING_OPTIONS` has no UI, so the line you hear is the shipped default unless you name another. This row therefore tests **the one line you actually hear** and asks you to name any other number you want tried.

- [ ] Open the room with a **female** character. Does she open with a short shy line — no 「唔使趕」 / “no rush” / “take your time” at the end?
- [ ] Is the `不過` (“but”) part a **real turn** against being shy, rather than “I'm shy, but I like tea”?
- [ ] Is the whole opener **short enough** to land in one breath — one short sentence, not three?
- [ ] Open a **second** female character. Does she speak the **same** line (#9 is one shared default, not per character)?
- [ ] If you want a different one, name the number. Anything **1–60** can become the default in one line.
- [ ] Report: `ROW: shy-openings DEVICE: <model>` + one of `all-good` / `still-ends-with-nusrush` / `but-not-a-turn` / `too-long` / `different-per-character` / `want-number-N` (replace N with 1–60)
## J-130 entering the character board never blends her aside (`r2026-12-13.453`)

Owner 2026-12-13, verbatim:

> 「something funny, when I press the top left button, enter the character selection page. the character will suddenly blended to her left side, a sudden big body blend」

The leave path used to request the farewell wave **as an idle**. `HelloWave` is farewell-only, so it was remapped to a different author rig's stand (`IdleQuaterniusHuman`, family `quaternius`) while she was holding rail 10 (`IdleRpmFStanding001`, family `rpm`). Different families get the short **0.32 s** cut, not the 0.85 s glide — a rig-sized body swing on the same frame the room began fading. The fix holds the stance already on stage: no idle request on leave at all. A real goodbye **line** still waves (one-shot performance), and the selection board is 2D cards only, so there is no second body to hand her over to.

- [ ] From the chat room, tap the **top-left name plate** to open the character board. Does she stay **exactly where she was** — no sideways slide, no blend, no body pop — while the room fades?
- [ ] Do it **5 times in a row**, from different poses (tap any left-rail idle first). Is the leave smooth every time, never a one-off?
- [ ] Tap the board's **← Back** to /chat. Does the room open with one continuous entry (model loads, one stance), with no sideways lurch?
- [ ] Do **not** judge the fade speed or the board's 2D cards here — only whether the body moves aside.
- [ ] Report: `ROW: select-no-blend DEVICE: <model>` + `smooth` / `still-blends` / `worse`

## J-136 the same question twice gets a different answer, and 「講多個」 never re-tells (`r2026-12-13.445`)

Owner 2026-12-13, verbatim — **repeated content within one conversation**, not a spoken re-dispatch:

> 「Better not repeat same answer, even I have same question, or will be very boring.
>
> 同我講個小秘密
>
> 我有個小秘密：
> 我鍾意聽雨聲，
> 覺得好舒服。
>
> 講多個小秘密畀我聽
>
> Ms Miami
>
> 我有個小秘密
> 我鍾意聽雨聲
> 覺得好舒服
> 另外
> 我仲鍾意看日落
> 覺得好美麗」

Two shapes: the **same answer to the same question**, and **「另外」 + the old secret + a tail** when he asks for another. This is the model's **text**, not a canned bank; the fix is a deterministic guard in our own code (compare against the conversation's last 24 replies; strip the old text and the 「另外」 glue; if nothing new survives, say an honest “I already told you that” line). The prompt alone is **not** the guarantee.

- [ ] Ask 「同我講個小秘密」 **twice in the same conversation**. Are the two answers **different** (not the same secret, not the same sentence with one word changed)?
- [ ] Then ask 「講多個小秘密畀我聽」. Does the answer contain **only new content** — never the earlier secret, and never the earlier secret followed by 「另外」?
- [ ] Ask for another **three or four times**. Does every answer add something not said before, and does a failed model turn still get an honest line rather than a blank bubble?
- [ ] Ask the **same** question again after a different topic in between. Does it still avoid re-using the earlier answer?
- [ ] Report: `ROW: no-repeated-answers DEVICE: <model>` + one of `all-good` / same-answer / another-retells / blank-bubble / honest-fallback

## J-134 the chat history box shows the bar, then her reply — never loading words (`r2026-12-13.440`)

Owner 2026-12-13, **a repeat report** (he had already told us on 2026-12-12, J-099), verbatim:

> 「a problem I mention before, seems not fix yet, when ask a question, it will loading and has some loading words showing and the loading words disappear, please don't show those loading words in chat history box.」

> 「in the chat history block, the loading words shows in the box and the loading words disappeared, and then show the loading bar, and then finally the caption together with the voice. actually you only need to show the loading bar and final caption together with caption voice. no need to show the loading words.」

J-099 removed two word sources; one was left — the **long-wait phase line** (`等我度下先。` / “Let me think”) painted in the log at 2 s, replaced at 8 s, gone when the answer landed. It is **no longer painted**: the wait is the pulsing dot + indeterminate bar only. Caption and voice timing are unchanged.

- [ ] Ask a question that takes a few seconds to answer (a lookup or a longer reply). While you wait, does the box show **only the loading bar** — **no words at all**, at any moment?
- [ ] Do **no** words appear and then disappear before the bar / before her reply?
- [ ] Does the reply still arrive **once**, with the caption and her voice as before (the bar goes away, the caption stays)?
- [ ] Does the finished bubble show **one** reply (no duplicate bubble, no leftover empty bubble)?
- [ ] Disconnect / use a turn that genuinely fails (or the news read when the summary fails). Is an **honest failure line** still shown, rather than silence?
- [ ] Report: `ROW: wait-bar-no-words-repeat DEVICE: <model>` + one of `all-good` / `words-still-appear` / `bar-missing` / `duplicate-reply` / `failure-silent`

## J-119 cast prune: 89, 127, 132, 184, 187 and 188 deleted (`r2026-12-13.438`)

Owner 2026-12-13, an **ongoing delete-by-number pruning session** on the J-108 batch (101–188), verbatim:

> 「delete 89」
>
> 「delete character 187」
>
> 「delete character 188」
>
> 「delete character 184」
>
> 「delete character 132 and 127」

**The retirement list is now six badges and is expected to keep growing.**

**Characters 89 (ShinOjisan), 127 (Boy Piyachato), 132 (Rein41 Salopette), 184 (Azusa Ko Miko), 187 (Fuyutsuki Casual Dress) and 188 (Showa Yukiko) are gone from the select board.** Their numbers are retired forever — no other card took any of them, and nothing on the fan was renumbered. No replacement card was added (he did not ask for one). The cast is now **175 pickable (119 female + 56 male)**, down from 181 — character 111 also moved from the male column to the female one in the same build (see the next section). If you had any of them selected before this build, you land on a real surviving companion of the same gender — 89 → Edokko (26, male), 127 → Casual Male (128, male), 132 → Hoodie Boy (131, male), 184 → Shoujo A (185, female), 187 → Koede Sumire Chef (186, female), 188 → Salty Prototype (183, female) — not on "unknown character" and not on a blank room. All six targets are different cards.

- [ ] Open the select board. Are **badges 89, 127, 132, 184, 187 and 188** gone? (Everything else keeps its number — 88 is still AmanoEririn, 126 is still OriginalAvatar0006Uniform, 128 is still Casual Male, 131 is still Hoodie Boy, 133 is still Ryutoku, 183/185/186 are still Salty Prototype / Shoujo A / Koede Sumire Chef.)
- [ ] If you had ShinOjisan selected before the update, does the room land on a real male (Edokko, 26) instead of "unknown character"?
- [ ] If you had Boy Piyachato selected, does the room land on a real male (Casual Male, 128)?
- [ ] If you had Rein41 Salopette selected, does the room land on a real male (Hoodie Boy, 131)?
- [ ] If you had Azusa Ko Miko selected, does the room land on a real female (Shoujo A, 185)?
- [ ] If you had Fuyutsuki Casual Dress selected, does the room land on a real female (Koede Sumire Chef, 186)?
- [ ] If you had Showa Yukiko selected, does the room land on a real female (Salty Prototype, 183)?
- [ ] Report: `ROW: retire-cast-prune DEVICE: <model>` + one of `all-good` / `89-present` / `127-present` / `132-present` / `184-present` / `187-present` / `188-present` / `unknown-character` / `wrong-gender`

## J-122 character 111 is female (`r2026-12-13.442`)

Owner 2026-12-13, verbatim:

> 「character 111 is female」

**Badge 111 (Kireina Abon, library A369) is female now.** She was recorded male because her own library folder README says `Gender: male` — the owner's correction overrides the scraped README, the same way his word overrides it for badge 88 in the other direction. Her badge (111), her name, her card and her `.vrm` did not change; her **voice, tagline and persona did**, because a character flipped to female but still speaking with a male voice is not fixed. This is the correction J-119's squash merge (#816) dropped; it is separate from the six retirements and lands in this bundle.

- [ ] Pick badge **111 (Kireina Abon)**. Does she **speak with a female Cantonese voice** (the cast-default woman's voice, not the male WanLung one), in chat and in her card greeting?
- [ ] Does her **written line** under the card read like a woman's ("gentle company, always listening" / 溫柔陪住你) rather than the old male line?
- [ ] Poke her **chest**. Does she take the **big soft bounce** (the female envelope, around two seconds) rather than the small torso tap?
- [ ] Poke her anywhere and let her **poke reaction sound** play. Is it a **female** take, not a male grunt?
- [ ] Report: `ROW: character-111-female DEVICE: <model>` + one of `all-good` / `male-voice` / `male-line` / `no-bounce` / `male-poke-voice`

## J-111 the finished reply keeps its caption lines (`r2026-12-13.433`)

Owner 2026-12-13, verbatim:

> “about the caption display. now it show the chat history like caption, one by one sentence, but after the voice out, the caption will combine into a huge paragraph, please simply show it as the same as the caption , no need change, no combine afterward. show it as it was.”

While she talks, the subtitle is one sentence at a time — that was already right and is unchanged. What was wrong is the state **after the voice stops**: the saved chat bubble fell back to the whole reply as one wrapped paragraph. It now keeps the **same sentence lines, in the same order**, that you watched — for a live turn, a reply cut short, and a reply reloaded from history. The message text itself is not modified; only how it is drawn.

- [ ] Ask a question whose answer is **3+ sentences**. While she speaks, note the lines. When the voice **ends**, does the bubble still show **3+ separate lines** (not one paragraph)?
- [ ] Are the finished lines the **same order and same breaks** you just watched (no re-joining, no re-flow, no new split)?
- [ ] Ask for an answer with **two paragraphs** (e.g. “tell me two short paragraphs”). After the voice ends, is there a **visible gap** between the paragraphs instead of one long run?
- [ ] Send a **one-sentence** reply. Is it still one line before and after?
- [ ] Reload the app / scroll back to an older answer. Does history still show **line per sentence**?
- [ ] Report: `ROW: caption-lines-after-voice DEVICE: <model>` + one of `all-good` / `still-one-paragraph` / `lines-rejoined` / `paragraph-gap-lost` / `history-flat`

`ROW: caption-lines-after-voice DEVICE: <model>` + one of `all-good` / `still-one-paragraph` / `lines-rejoined` / `paragraph-gap-lost` / `history-flat`


## J-107 the breast bounce is big enough to see (`r2026-12-13.427`)

Owner 2026-12-13, verbatim:

> “The breast bounce seems disappeared. Or too weak for me to see it. Make it bounce more and bigger and fast and stop in one or two seconds”

It was not dead — it was too small to see. Measured on a real bust chain, the old bounce moved **2.78 cm** of her chest, which is **24.8 px** on a 390×844 phone frame (2.9 % of the height) and was over in under a second. It now moves **7.62 cm (67 px, 7.96 %)** — 2.7× in every unit, and the 8 % of frame height he needs to register it at all — arriving in **0.067 s** and settling in **1.80 s** on a breast poke (**1.20 s** on a normal chest tap), the one-to-two seconds he asked for. It took two changes, not one: the envelope got bigger and faster, *and* the bust bones now also move outward, because rotation alone saturated at 6 % of the frame no matter how hard it was pushed. A real bug was fixed too: her body, not her gender badge, now decides whether a chest poke gets the big breast bounce, so the newest character (AmanoEririn, badge 88 — recorded male, but the body has a bust chain) no longer gets exactly half the bounce.

- [ ] Poke her **chest** (a normal centre poke). Does it bounce **outward once, clearly**, and look **bigger than before** — not a twitch?
- [ ] Poke a **female** character's **breast / upper chest** (the soft path, e.g. Shibu or Shino). Does she bounce **bigger still**, and does it read as a quick **jiggle** (a few fast lobes) rather than one slow shove?
- [ ] Time it by eye: is it **over within about two seconds**, and does it come to rest instead of wobbling on?
- [ ] Watch a full bounce closely — does it **ever swing backwards** (inward / into her body) or stop parked backward at any point?
- [ ] Pick **AmanoEririn (badge 88)** and poke her chest. Does she get **no** bounce now? (The owner ruled on 2026-12-13: 「no breast bounce for the male characters」. Badge 88 is rostered male, so the rule is `hasBustBones() === true && !male` — her body is excluded.)
- [ ] Pick a clearly **male** character (e.g. badge 92 ManV2, or 88) and poke the chest. Is there **no breast bounce**, while the rest of the poke (body recoil, sound, voice) still happens?
- [ ] Pick **badge 166 (large bust)** and poke her breast. Does she bounce **noticeably more** than a normal-bust character (measured 1.51× / 12.02 % of frame vs 7.96 %)? This is the third report on this row: if it still reads as too small, the next lever is **camera distance**, not more amplitude — rotation is already saturated.
- [ ] Report: `ROW: bust-bounce DEVICE: <model>` + one of `all-good` / `still-too-small` / `too-slow` / `too-long` / `swings-backward` / `stutters` / `male-bounces`

`ROW: bust-bounce DEVICE: <model>` + one of `all-good` / `still-too-small` / `too-slow` / `too-long` / `swings-backward` / `stutters` / `male-bounces`


## J-108 the owner's cast batch, both genders — 88 cards (`r2026-12-13.430`)

Owner 2026-12-13, verbatim:

> “Please add all the following characters to the app , both male and female here:”

122 pasted companion-PNG paths → **117 unique folders**; 28 were already in the app and were skipped. Of the 89 genuinely new ones, **`Mef2` (A221) is skipped by his own decision** — told it is 46.4 MB, over the 25 MiB Workers static-asset cap, he chose to exclude it permanently; there is no roster row for it — so **88 characters are new**: **44 male (badges 101–144)** then **44 female (145–188)**. The cast is now **181 pickable (121 female + 60 male)**, up from 93.

The two app-only 2D faces had to move again, to **Pixel 190 / Mira 191**, because the generated cast now runs past 100. A new test fails the moment any generated badge reaches or passes those two, so a third silent collision is not possible.

- [ ] Open the select board. Are the **new cards after badge 100** — 101–144 male, then 145–188 female? `missing-card` / `wrong-face` / `blank-card` are valid answers, as is `too-long` if the fan is now unusable.
- [ ] Are **Pixel (190)** and **Mira (191)** still at the very end of the fan, past every numbered companion?
- [ ] Pick **two new males** and **two new females** and enter the room. Do they load and stand there (no black screen, no seed-san fallback, no stuck spinner)?
- [ ] Poke one new male and one new female. Does each use its **own gender's** reaction voice — never the other one's?
- [ ] Did an existing character you had selected stay selected, with the **same badge number** as before this build?
- [ ] The new portraits are the library's own companion PNGs (384×512), so they are softer than the illustrated 47–87 cards — say if that reads as broken rather than soft.
- [ ] Report: `ROW: cast-batch-b DEVICE: <model>` + one of `all-good` / `missing-card` / `wrong-face` / `wont-load` / `female-voice` / `too-long`

`ROW: cast-batch-b DEVICE: <model>` + one of `all-good` / `missing-card` / `wrong-face` / `wont-load` / `female-voice` / `too-long`

## J-106 the male cast swap — two deleted, eleven added (`r2026-12-13.426`)

Owner 2026-12-13, verbatim:

> “I did say delete character 37 and 31 and then add the new male characters, may be you did not receive it?”
>
> “Please add following, here are part of them, actually I remember I send you these PNG links before, pleaes check, these are the male character I would like to add to the app.”

**Character 31 (ETHAN) and character 37 (DM Office Casual) are gone from the select board.** Their numbers are retired forever — no other card took 31 or 37, and nothing on the fan was renumbered. **Eleven male characters are new: badges 88–98** (AmanoEririn 88, ShinOjisan 89, SokkuriSan 90, ChillDark 91, ManV2 92, Iliya 93, BasicBoy 94, Ftest2 95, SalzYouth 96, RKunShirt 97, SwagRazor 98). This is a **partial** batch — he said the rest is coming. The cast is now 93 pickable (77 female + 16 male).

If you had **ETHAN or DM Office Casual** selected before this build, you will land on a different male companion (Edokko, badge 26) rather than on "unknown character" or a blank room.

- [ ] Open the select board. Are **badge 31** and **badge 37** gone? (Everything else should still carry the number it had — e.g. 30 is still Pee Saaya's neighbour, 32 is still MIYORA, 47 is still SchoolUniformGirl Summer A.)
- [ ] Do the **eleven new males** appear at the end of the fan as badges **88–98**, with faces and names (AmanoEririn … SwagRazor)? `missing-card` / `wrong-face` / `blank-card` are valid answers.
- [ ] Pick one of the new males and enter the room. Does he **load and stand there** (no black screen, no seed-san fallback, no spinner stuck)? Try two of them — the portraits are the 384×512 library cards, so they are a little softer than the illustrated cards 47–87.
- [ ] Poke one of the new males. Does he use a **male** reaction voice / male poke family, never a female clip?
- [ ] If you had ETHAN (31) or DM Office Casual (37) selected before this build: does the app open on a working male companion instead of "unknown character" / a blank room?
- [ ] Report: `ROW: male-cast-swap DEVICE: <model>` + one of `all-good` / `missing-card` / `wrong-face` / `wont-load` / `female-voice` / `unknown-character`

`ROW: male-cast-swap DEVICE: <model>` + one of `all-good` / `missing-card` / `wrong-face` / `wont-load` / `female-voice` / `unknown-character`

## J-105 the camera drag reaches her head (`r2026-12-13.425`)

Owner 2026-12-13, verbatim:

> “I can see you have cameras drag limits. Please allow me to drag the character lower which means the camera higher to see more of her head.”

Two clamps were eating the gesture. The **polar stop** sat 14° short of straight overhead, and the **vertical pan** (a slow drag on a phone is a long press, so it pans rather than orbits) could only aim 7 cm above the resting aim — measured through the real lens, that moved her crown from 0.75 to 0.59 in frame, i.e. almost nowhere. Both ends of the drag are now wider: overhead reaches 5.7° from the pole, and the aim reaches **her crown** (1.62 m) instead of 1.28 m, which drops the crown below the middle of the frame — the whole head inside the picture with air above it. The resting shot, the double-tap reset and the stargazing framing are unchanged.

- [ ] Drag the character **down** in the room (one finger). Does the camera keep going until you are looking down on the top of her head, with her whole head in frame?
- [ ] Hold still for a moment, then drag **down** again (the slow drag). Does the character move further down the screen instead of stopping after a few pixels?
- [ ] Drag the other way. Can you still bring her back to the normal portrait, and does a **double tap** still return the resting shot exactly as before?
- [ ] Report: `ROW: camera-drag-reach DEVICE: <model>` + one of `reaches-crown` / `still-capped` / `went-too-far` / `reset-broke`

## J-104 her voice has a real zero in the room (`r2026-12-13.424`)

Owner 2026-12-13, verbatim:

> “Seems the app overrides the iPhone volume control and it cannot turn the volume down to zero.”

**What it really was** (his answers: hardware buttons; the volume HUD snaps back instead of stopping at 0): the room declares `play-and-record` for as long as anything captures — that is the always-on mic from J-101, which he asked for — and an active capture is a *call-like* route on iOS. That route's volume has no zero, so the rocker rebounds. The app was not raising any gain behind his back.

**What changed:** a **speaker button beside Send**. It toggles the same switch as Settings → Voice replies: it cuts the line that is playing right now and refuses later ones. The mic, barge-in, subtitles and the sound effects are untouched — that is what makes it different from Mute All. Its state is read back on load, and it turns amber when she is silent.

- [ ] Tap the new speaker button beside Send. Does she stop mid-sentence, and stay silent afterwards?
- [ ] Do her **words** still appear (subtitles / chat text) while she is silent?
- [ ] Can you still talk to her, and can she still be interrupted — i.e. does the mic behave exactly as before?
- [ ] Turn her voice back on: does the next reply speak normally, and does the button go back to a quiet speaker?
- [ ] Report: `ROW: her-voice-zero DEVICE: <model>` + one of `true-zero` / `still-audible` / `words-lost` / `mic-changed`

`ROW: her-voice-zero DEVICE: <model>` + one of `true-zero` / `still-audible` / `words-lost` / `mic-changed`

## J-103 poked hands rise together, the subtitle lands with the voice, and a sentence no longer rebuilds the audio (`r2026-12-13.423`)

Owner 2026-12-13, verbatim:

> “The Brest bounds too little now. Cannot mention it. Make it bound bigger. The poke has delay. … the voice come after the caption for one or two seconds, which is a huge delay … Oh. Sometimes the whole screen stopped and stay still. Even the background Sakura stat still with the character together every single sentence voice out. … For the poke move. The right hand of the character rises higher than her left hand. I prefer almost the same high.”

Four things: (1) a poke now raises both hands to almost the same height (the right one used to finish visibly higher), while a poke that lands on one arm still flinches that arm more; (2) the bust bounce is visibly bigger again and still settles in under a second with no backwards swing; (3) her words and her voice now arrive **together** — the subtitle is no longer painted a network round trip ahead of the first MP3; (4) `speak()` no longer re-runs the forced audio unlock per sentence (three audio-unit rebuilds with the mic live), which is the "whole screen stopped" hitch.

- [ ] Poke her (chest / body). Do the two hands rise to **roughly the same height** now? `still-uneven` / `left-higher-now` are valid answers.
- [ ] Poke her chest and watch the bust: is the bounce **bigger** than the last build, and does it still stop in about a second without swinging backwards? `too-small` / `swings-back` are valid answers.
- [ ] Send a normal message on the phone. Do the subtitle and her voice start **at the same moment** (no 1–2 s of silent words)? `caption-first` / `voice-first` are valid answers.
- [ ] During a reply, watch the **Sakura background** and her body: does the screen freeze for a moment at the start of each sentence, or does it keep moving? `freezes-each-sentence` is a valid answer.
- [ ] Poke while she is speaking: does her reaction look immediate, or is there a loading gap? `poke-lag` is a valid answer.
- [ ] Report: `ROW: poke-hands-voice-sync DEVICE: <model>` + one of `even-hands` / `still-uneven` / `sync` / `caption-first` / `freezes-each-sentence` / `poke-lag`

`ROW: poke-hands-voice-sync DEVICE: <model>` + one of `even-hands` / `still-uneven` / `sync` / `caption-first` / `freezes-each-sentence` / `poke-lag`

## J-103b ANSWERED — the iPhone volume cannot reach zero

Owner 2026-12-13, verbatim:

> “Seems the app overrides the iPhone volume control and it cannot turn the volume down to zero.”

**Answered 2026-12-13:** hardware buttons, and the volume HUD **snaps back** instead of stopping at 0 — the signature of a call-like route. Cause: the room declares `play-and-record` while the always-on mic captures (J-101). The session type is deliberately NOT changed (that seam has been reported broken three times, and a hardware-volume fix there costs the barge-in). The room's own zero shipped in **J-104** above (`ROW: her-voice-zero`).

## J-102 the mic notice has to be earned, and the speaker banner is gone (`r2026-12-12.422`)

Owner 2026-12-12, verbatim:

> “Still have those mic not working pop up. Delete them if they are useless. Keep them or modify them if useful”

Two surfaces. (1) The amber 🎤 **mic notice is kept** — it is the only thing that names the real iPhone Settings path and offers Retry — but it now has to be **earned**: it shows after a tap that really failed (sticky issues on the first tap; a transient blip only after two taps in a row), and an automatic attempt by the room never shows it. The one arrival notice left is the honest one: a browser that genuinely cannot capture at all. (2) The sky-blue 「要撳一下先有聲」 **speaker banner is deleted** — its fix was one tap anywhere, which is exactly the small tap-to-replay chip above the mic, so a refused line now arms that chip at once instead of adding a second paragraph.

- [ ] Enter the room normally and just listen / talk. Do you see **any** amber 🎤 “mic not working” panel — at the top or the bottom — at any point while the mic is working? `flash` is a valid answer if you see one appear and vanish.
- [ ] Do you still see the sky-blue 「要撳一下先有聲」 banner anywhere? (It should be gone entirely.)
- [ ] When a line is refused by Safari (e.g. lock the screen, come back, let her speak), does the **small chip** above the mic appear instead, and does one tap anywhere replay her line?
- [ ] If the mic genuinely fails: tap the orb once. Does a 🎤 notice then appear with Retry / the iPhone Settings path?
- [ ] Report: `ROW: notices-earned DEVICE: <model>` + one of `no-popups` / `mic-popup-flash` / `speaker-banner-still-there` / `no-notice-on-real-failure`

`ROW: notices-earned DEVICE: <model>` + one of `no-popups` / `mic-popup-flash` / `speaker-banner-still-there` / `no-notice-on-real-failure`

## J-101 the room listens by itself, and the words appear while you speak (`r2026-12-12.421`)

Owner 2026-12-12, verbatim:

> “I need to press the mic button every time I want to speak and I talk, and wait. And it will display my words after a long time. If I don’t press the mic button , it show nothing. It should show my words immediately and no delay, and no need to press the mic button since we have turned on the mic at the settings page before go to chat room.”

Two things changed. (1) On iPhone the room now opens its **held** microphone by itself when the door already granted the mic — no tap per sentence; a held track that dies is reported and falls back to the tap path. (2) While you are still talking, the audio so far is sent to `/stt` (from ~0.7 s, at most 3 cuts) and your words are painted in the live italic line about a second in; the final transcript still becomes the chat turn.

- [ ] Enter the room **without** pressing the mic button. Do you see the mic orb on / listening, and does talking produce words with **no press at all**? `needs-tap` is a valid answer.
- [ ] Talk a normal sentence. Do your words start appearing **while you are still speaking** (italic line), instead of only after you stop? `words-late` is a valid answer.
- [ ] Say a longer sentence. Does the provisional line keep updating (not go blank between updates)?
- [ ] Does the final message in the chat match what you said, with the provisional line gone?
- [ ] Turn the mic off and on with the button: does on resume listening by itself afterwards?
- [ ] Report: `ROW: mic-no-tap-live-words DEVICE: <model>` + one of `auto-live` / `needs-tap` / `words-late` / `provisional-wrong`

`ROW: mic-no-tap-live-words DEVICE: <model>` + one of `auto-live` / `needs-tap` / `words-late` / `provisional-wrong`

## J-100 the "sound not confirmed" alarm has to be earned (`r2026-12-12.420`)

Owner 2026-12-12, verbatim:

> “🔇 仲未確認到聲 呢度仲未確認到有冇聲。撳一下試下佢把聲。
>
> These two pop up still pop up at the beginning and disappear itself soon.”

Entering the room without finishing the door's sound test records *"we could not confirm sound at the door"*, and the amber banner painted that as if the room were silent — then her greeting actually sounded and the banner removed itself. The notice now waits for **evidence**: a line that was really attempted and produced **no audio start** (the same 8 s proof that arms the tap-to-replay chip). A working room should now show **no banner at all**.

- [ ] Enter the room **without** pressing “I can hear her” on the door (tap straight through). Does the amber `🔇` “sound not confirmed” banner stay **absent** while she greets you? `flash` is a valid answer if you still see it appear and vanish.
- [ ] Let her speak a normal reply. Any banner at the top of the composer? `no-banner` / `appears-then-goes` / `stays`
- [ ] Force a **soft** failure (if you can: silent switch / volume 0 for one line) and let a line go silent for ~8 s. Does the honest notice + “turn sound on” then appear, and retire once sound plays again?
- [ ] Report: `ROW: sound-notice-earned DEVICE: <model>` + one of `no-banner` / `appears-then-goes` / `stays` / `never-even-when-silent`

`ROW: sound-notice-earned DEVICE: <model>` + one of `no-banner` / `appears-then-goes` / `stays` / `never-even-when-silent`

## J-099 the wait is a bar, not a paragraph (`r2026-12-12.419`)

Owner 2026-12-12, verbatim:

> “When I asked questions. The caption show many many words as loading. And these words then disappear. Please don’t display these loading words. You can replace it by a loading bar or loading icon. And if the loading too long. Please use the loading phases, such as, please wait , I am searching the web, or please wait for a moment, I am loading, or I am thinking. Let me think. Um… let me think.”

The wait words were being painted as subtitles (a waiting line is an ordinary speech job) and the `…` placeholder was a real bubble — both then vanished when the answer landed. Now the wait is a pulsing dot + indeterminate bar, with **one** short phase line only when it runs long (2 s, replaced at 8 s).

- [ ] Ask her a question that answers **fast**. While it waits, is there only a **bar/icon** — no words at all, and nothing that later disappears? `words-then-gone` is a valid answer.
- [ ] Ask her something **slow** (e.g. a web lookup: 「今日有咩新聞」 / news). After a couple of seconds, does **one** short line appear (“one moment, let me look this up” / 「等我上網搵下先」), and does it say **look/search** rather than “thinking”?
- [ ] If it is still loading after ~8 s, does that line get **replaced** by the “still searching” line — never a growing list of lines?
- [ ] When the answer arrives, does the wait line **disappear cleanly** with the bar, and the answer start captioning normally?
- [ ] Report: `ROW: wait-bar-no-words DEVICE: <model>` + one of `bar-only` / `words-then-gone` / `phase-wrong-action` / `phase-stacks`

`ROW: wait-bar-no-words DEVICE: <model>` + one of `bar-only` / `words-then-gone` / `phase-wrong-action` / `phase-stacks`

## J-098 her fingers relax in every idle, and the bust bounce stops quickly (`r2026-12-12.418`)

Owner 2026-12-12, verbatim:

> “1. Please use idle pose 10 on the left selection at chat room. But the idle pose 10 fingers are too straight, please make the fingers more natural blended. And always keep the fingers natural blended.
> 2. The breast bouncing too slow and last too long time. Please make it shake fast and slow down and stop. Whole process only few seconds.”

Both were **seams**, not values. (1) Rail 10 is the default since J-095, but its clip is in the owner-honorable set that is banned from the auto banks, so the calm-set test returned false and the default idle only got an 8 % finger bend. The relaxed-hand curl is now gated on “she is just idling”, and it eases in over 0.2 s instead of snapping. (2) Every idle/clip change reset the chest bounce and multiplied the rig's live bust spring settings **again** (0.75× stiffness, 0.7× drag each time), so after a few idle swaps the chain was nearly undamped: slow, and it never stopped. Scaling is now idempotent from the authored values, and stiffer + more drag, so the sway is quick and settles.

- [ ] Open the room and let her **idle** (rail 10). Look at her hands: are the fingers **softly curled**, not straight/stiff fingers? `still-straight` is a valid answer.
- [ ] Watch for ~20 seconds and let her change idle a couple of times. Do the fingers stay naturally curled the whole time — no snap, no claw?
- [ ] Poke her **chest** (female character). Does the bounce **shake fast, then slow down and stop within about a second**? It must never swing backwards.
- [ ] Poke again after several idle changes: the bounce should be **the same speed** as the first poke, not slower and not longer.
- [ ] Report: `ROW: idle-fingers-natural DEVICE: <model>` + one of `curled` / `still-straight` / `snaps`
- [ ] Report: `ROW: bust-quick-settle DEVICE: <model>` + one of `fast-stop` / `still-slow` / `goes-backward`

`ROW: idle-fingers-natural DEVICE: <model>` + `ROW: bust-quick-settle DEVICE: <model>`

## Priority now — the same voice button must speak the same woman (r2026-12-10.411)

Owner 2026-12-10: *"during the sound testing page, the voice test always voice out different kind of female voices, both old and new and some unuse voices will show together."*

Cause: the audition started gTTS and Edge **in parallel** and let whichever loaded first take the speaker — two different women on one button, decided by network timing. Now the tier is chosen before playback: the button's own Edge id when the relay is up, its own Google `tl` when it is not, and an Edge woman is never salvaged by another woman's voice or the device fallback.

- [ ] Open the sound-testing / voice page and tap **one** Cantonese female button **4–5 times in a row, slowly**. Does it always sound like **the same woman**, every time?
- [ ] Do the same on the **other** Cantonese female button. Still one consistent woman — and clearly a *different* one from the first?
- [ ] Tap the male button several times: one consistent man, never a woman.
- [ ] Repeat the first two checks with **airplane mode on** (no network). Each button should either use its own voice or honestly fall silent / fall to its own device voice — **never** the other female button's voice.
- [ ] Report: `ROW: voice-audition-one DEVICE: <model>` + `same-woman` / `still-changes` / `silent` / `wrong-speaker`

## Priority now — the J-088 CDN move (r2026-12-09.408)

42 cast models moved from the same-origin `models/want` folder to the CDN so the Pages
deploy stops timing out (J-088). **Nothing was renamed, reordered or removed** — only the
`modelUrl` changed. Two stay on the site itself on purpose: **Shino (A01)** is the default, kept
same-origin so first paint never waits on a cross-origin request, and **Lily Lily Animeit (A64)**
is 42.3 MiB, over the Workers 25 MiB per-file limit, so it cannot be uploaded.

- [ ] Open chat on the default **Shino**: she loads as before (this one did not move; it is the control).
- [ ] Pick a character that **moved** — e.g. **Shibu (A02)**, **Vivi (A14)** or **Mizuka (A74)** — then a second moved one, then back to Shino. All load, animate and can be poked; none 404s or sits on a spinner.
- [ ] On **mobile data** (Wi-Fi off), load one moved character: is the wait acceptable, or does the cross-origin download feel slower than the old same-origin one? Say which.
- [ ] Report: `ROW: cast-cdn DEVICE: <model>` + ok / 404 / spinner / slower / faster

## Priority now — the r2026-12-08.391 round: the mic rewrite, and the diagnostic page when it still fails

Landed 2026-12-09. `main` and live are both **`r2026-12-08.391`** (fetched with `verify:live` at
2026-12-09 13:36 HKT, not inferred). The train that carried it: #745 (a self-contained iPhone mic
diagnostic page, `mic-check.html` — live at `/amoji-app/mic-check.html` and stripped from the store
build) and #746 (the microphone rewritten as ONE explicit machine, `lib/mic-state.ts` +
`lib/mic-session.ts`, ledger **J-075**).

**Two measured defects this round removes.** (1) **Every chat-room turn was capped at 1 500 ms** —
`SPEECH_PROBE_MS = 1_500` was the default `maxMs`, and `ChatPanel` never passed one. A turn is now
`MIC_TURN_MS = 25 000`, passed explicitly, and `micCeilingFor('turn', …)` clamps anything smaller up
to `MIC_MIN_TURN_MS = 3 400`, so a turn cannot be handed a probe-sized budget. A turn ends ~2.4 s
after you stop talking (`MIC_SILENCE_MS`), not at a fixed moment. (2) **`watchdog:inactive` lied
about a slow network** — an instrumented harness at 1 200 / 1 800 / 2 500 ms of emulated latency
showed the recorder started fine every time (`start-call@0`, `start@72`), but at ≥1 800 ms the
engine's own watchdog overwrote the recorder's better settle and blamed the recorder. That watchdog
call is gone, so the detail line now names a real reason.

**All four rows are `shipped, awaiting phone` — none is fixed.** Each row below names the one
observation only a phone can produce; the authoritative description and its "what is NOT verified"
list are `docs/OWNER_JOB_LEDGER.md` **J-075**. Do not tick a row from CI green, a desktop check or
an agent's report — there is no iPhone here. Bible rules **12, 13, 19 and 26**: the live revision
must be observed to change *and* the failing behaviour re-tested, and whatever could not be
verified must be said plainly.

**Refresh first:** splash footer must read **`r2026-12-08.391`**. If it reads anything older, tap
the amber **Refresh** chip (or remove + re-add the home-screen icon) before testing — an old shell
would make every row below a false failure.

### R20–R23 the `.391` round (r2026-12-08.391)

| Row | What to do on the phone | PASS — and only the owner can say it |
| --- | --- | --- |
| **R20** — the mic no longer cuts you off mid-sentence (J-075, #746) | Press the mic in the chat room and speak a **full sentence of 5–10 seconds** (e.g. 「我叫…，我今日想同你講…」), without pausing. | The orb stays lit **while you speak**, and the turn ends shortly **after** you stop — about 2.4 s later — not at a fixed moment mid-sentence. FAIL = it ends ~1.5 s in, while you are still talking. That was the old `SPEECH_PROBE_MS` cap; a turn now gets `MIC_TURN_MS` (25 s), never less than 3.4 s. |
| **R21** — a failure now names the real cause (J-075, #746) | If it still fails, read the detail line under the failure message. | The detail names a real reason — one of `open-timeout`, `start-timeout`, `inactive-no-data`, `track-ended`, `track-muted`, `no-onstop`, `transcribe-timeout`, `capture-refused`, `empty` — and **not** `watchdog:inactive`. FAIL = a bare `watchdog` / `watchdog:inactive`, or no detail at all. **Quote whatever it says verbatim** in the report. |
| **R22** — the mic still works on a second and third tap (J-075, #746) | Tap, speak, let it send. Then tap again and speak again. Repeat **three times** in a row. | All three turns record. FAIL = the second or third tap does nothing, only the first turn records, or a turn hangs. (The diagnostic page exercises this on the same stream; this row confirms it in the real chat room.) |
| **R23** — if R20–R22 fail, the diagnostic page replaces the guesswork (J-075, #745) | Open `https://monmonmars.github.io/amoji-app/mic-check.html` in the **same phone browser** and tap **`開咪高峰 / Open mic`**. Speak continuously for the full 6 seconds (the page records for 6 000 ms and says so). Then tap **`複製全部 / Copy all`** and paste the whole log in the chat. | The pasted log names what the microphone actually did — permission, track state, recorder state, sample verdict — and that is the fastest way to a real answer. It needs **no app login**: it is a plain page testing the browser's own microphone. If the page itself fails, its own error text is the answer — paste it as-is. |

- [ ] Report each one as `ROW: R20-mic-full-turn DEVICE: <model>` · `ROW: R21-mic-fail-named DEVICE: <model>` · `ROW: R22-mic-repeat-taps DEVICE: <model>` · `ROW: R23-mic-diag-log DEVICE: <model>` — with the symptom you actually saw. **Never `fixed`** until the owner writes the pass.

**Previous round, kept as history — the `.390` round (2026-12-08).**

Landed 2026-12-08. `main` and live are both **`r2026-12-08.390`** (fetched with `verify:live`, not
inferred). The train that carried it: #736 (iOS audio session handed to capture, `.385`), #731
(50 jokes per language, a shuffled deck, `.386`), #737 (phone stage budget + VRM disposal + context
recovery, `.387`), #738 (the dead chat-room mic tap, one decision table, `.388`), #739 (the recorder
must prove it is recording, `recorder-plain` first, `.386`), #740 (answer the question or say the
model failed; news is summarised, `.390`) and #741 (Bible rules 17–26, docs only).

**All four rows are `shipped, awaiting phone` — none is fixed.** Each row below names the mechanism
its PR repaired and the one observation only a phone can produce; the authoritative description and
its "what is NOT verified" list are `docs/OWNER_JOB_LEDGER.md` **J-070–J-073**. Do not tick a row
from CI green, a desktop check or an agent's report — there is no iPhone here. Bible rules **12, 13,
19 and 26**: the live revision must be observed to change *and* the failing behaviour re-tested, and
whatever could not be verified must be said plainly.

### R16–R19 the `.390` round (r2026-12-08.390)

| Row | What to do on the phone | PASS — and only the owner can say it |
| --- | --- | --- |
| **R16** — the chat-room mic button is alive (J-071, #738) | Tap the orb **once**. Then tap a **second time while it is opening**. | Something visible happens **within one frame** (the opening ring / spinner / `aria-busy`) — never a dead button. The second tap must **re-start the turn**, not do nothing. FAIL = anything that looks unresponsive. This is the owner's `「按鈕完全是死」` row. |
| **R17** — a capture that never starts now says so (J-072, #739) | Tap the orb, then wait **without speaking**. | Within ~12 s: **either** a transcript appears, **or** a named failure appears containing `recorder` and a reason — e.g. `recorder · open-timeout`, `recorder-plain · inactive-no-data`, `recorder-plain · track-ended`, `recorder-plain · never-recording:inactive`, `recorder-plain · watchdog:<state>`. FAIL = silent waiting past ~15 s (the old build could sit mute to ~22 s and then say only `watchdog`). This is the owner's `recorder-plain · watchdog` row. |
| **R18** — the 3D character does not vanish (J-070, #737) | Switch between **2–3 characters** (and change an outfit once or twice), then leave the chat room open a few minutes. | She is **still drawn and still animatable** — idle motion, a poke, a turn. FAIL = blank stage / she disappears. If it does go blank, note whether the black tap-to-restore card appeared (`立體畫面停咗` / `撳一下還原`): that card is the recovery path, so its presence is **diagnostic, not a failure** — say which of the two you saw. This is the owner's `「連人物也會突然間消失」` row. |
| **R19** — a failed model says so, and news is summarised (J-073, #740) | Ask 「講你叫咩名呀」 (a real question). Then ask 「今日有咩新聞？」 | **Question:** an answer to *that* question, **or** an explicit line saying the model could not be reached (`「唔好意思，我而家連唔到語言模型，答你唔到。」`) — never a bare comfort line like 「我喺度㗎 慢慢嚟 唔使快」. **News:** a summarised spoken answer in her voice with no page furniture (no 附優惠詳情 / 執笠 / 搬遷清貨 style raw scrape). FAIL = a comfort line instead of an answer, or raw scraped text read aloud. Also note the wall clock: a failed turn should end in ≤ ~20 s, not the old ~48 s. |

- [ ] Report each one as `ROW: R16-mic-alive DEVICE: <model>` · `ROW: R17-mic-fail-named DEVICE: <model>` · `ROW: R18-stage-kept DEVICE: <model>` · `ROW: R19-answer-or-fail DEVICE: <model>` — with the symptom you actually saw. **Never `fixed`** until the owner writes the pass.

## Priority now — two Cantonese females, one Cantonese male (r2026-12-10.409)

Live now, and **not** device-verified. This section **supersedes `voice-canto-one`
(r2026-11-30.330)** — that row described a one-female picker that was only true at `.330`.
Cantonese ships **2 female + 1 male** again: **HiuMaan** (`gtts:yue:f:mid`, the calmer
register, labelled **廣東話**) and **HiuGaai** (`gtts:yue-HK:f:mid`, the brighter register,
labelled **廣東話（明亮）**), plus the one male **WanLung** (`zh-HK-WanLungNeural`). HiuGaai was
restored on **2026-12-02** (`beefe622`, #672) after it turned out the two “identical” MP3s were
the **Google fallback**, not the Edge neural speakers: the neural tier carries two different
Cantonese women, and only the gTTS MP3 is one voice behind two labels. English, Mandarin and
Japanese are untouched.

**This is the owner's question, twice over** — `J-048` and `J-064`: *“two cantonese female voice
button, but they sound the same to me.”* Only the phone can answer it. Do not tick from CI green,
a desktop check or `verify:live` — those prove the build is live, never that the two women sound
different on the device.

### 0. Refresh first (stale shell hides the change)

- [ ] Hard refresh, or tap **Refresh** on the “Update ready” chip, or remove + re-add the home-screen icon. Splash footer must read **`r2026-12-10.409`**.
- [ ] Open Settings → Voice (and the select-screen voice row): Cantonese shows **two female** buttons and **one male** button.

### 1. Two female buttons, two women

- [ ] Are there **two** female Cantonese buttons — **廣東話** and **廣東話（明亮）** — plus **one** male (WanLung)?
- [ ] Tap the two females **back to back**: do they sound like **two different women** (a calmer one and a brighter one), or the same person with a different label?
- [ ] Does the brighter one (**HiuGaai**) ever go **silent** instead of borrowing the other woman? It must **fail closed** — say nothing — rather than play HiuMaan under HiuGaai's label.
- [ ] On a phone with only **one** installed Cantonese system voice, do the two buttons still differ in **pitch / pace**?
- [ ] Tap female → male → female again: three distinct voices, no repeat, no silence?
- [ ] Read the note under the Cantonese row: does it now say **two** female + **one** male, not the old `1 female + 1 male` line?
- [ ] Report: `ROW: voice-canto-two DEVICE: <model>` + same-woman / silent / ok / only-one-button / wrong-note

## Priority now — one Cantonese female, one Cantonese male (r2026-11-30.330)

- **Superseded by `voice-canto-two` (`r2026-12-10.409`)** — HiuGaai was restored 2026-12-02 (#672); the one-female state was only true at `.330`.

Landed 2026-12-01. Owner decision: **drop the second Cantonese female entirely.**
The picker used to show two female Cantonese buttons (HiuMaan and HiuGaai), but on
the Google Translate audio tier `tl=yue` and `tl=yue-HK` return **byte-identical
MP3s** — one speaker behind two labels, the “many buttons, same voice” report.
Cantonese now ships **1 female (HiuMaan) + 1 male (WanLung)**. English, Mandarin
and Japanese are untouched. The in-app note is derived from the live counts and
now reads: `Cantonese: 1 female + 1 male available on the free voice tier.`

### 0. Refresh first (stale shell hides the change)

- [ ] Hard refresh, or tap **Refresh** on the “Update ready” chip, or remove + re-add the home-screen icon. Splash footer must read **`r2026-11-30.330`**.
- [ ] Open Settings → Voice (and the select-screen voice row): Cantonese shows **exactly one female** and **exactly one male** button.

### 1. Cantonese is one female + one male

- [ ] Cantonese female row: is there **one** female button (HiuMaan), not two?
- [ ] Is the male button still WanLung, and does it stay male when tapped?
- [ ] Tap the Cantonese female, then the male, then the female again: do they sound like **two different people** (no repeat, no silence)?
- [ ] Read the note under the Cantonese row: does it say **“Cantonese: 1 female + 1 male available on the free voice tier.”**?
- [ ] If a female Cantonese voice was pinned **before** this update, does she still speak (fall back to HiuMaan) instead of going silent?
- [ ] Spot-check English / Mandarin / Japanese rows: unchanged counts (English 3F/3M, Mandarin 3F/3M, Japanese 1F/1M)?
- [ ] Report: `ROW: voice-canto-one DEVICE: <model>` + two-females / silent / repeat / wrong-note / en-zh-ja-changed / ok

## Priority now — the r2026-11-30 audio: hum gone, dings gone

Landed 2026-11-30. Owner, twice in two minutes: *“the background hummmmmmmm sound is very
annoying, please stop it”* and *“I don't know why there are always some ding ding sound at the
app. please stop those all ding ding sound”*. Then, narrowing it: *“some outdoor wind sound or
outdoor street background sound is fine, but not adding annoying hummmmmmmm sound”*.

Both sounds were the ambient scene bed in `lib/sfx.ts`, synthesised from **pitched
oscillators**: `drone` (the default `void` scene) was two sines at 110 Hz / 164.81 Hz started
and never stopped; `hum` (`neon`) was 60 Hz + 120 Hz, literal mains hum; `thunder` added a
46 Hz sine; `crickets` fired three 4300 Hz sine ticks every ~0.9 s and `twinkle` rang
1250–2150 Hz pings every 2.5–7.5 s — the `ding ding`, also on the default scene, on a timer,
with no user action. The low beds are now broadband filtered noise (`air`, `street`) with a
sub-1 Hz gain gust and no pitch at all; `twinkle` is removed and `crickets` chirp as
band-passed noise. Wind / rain / fire / birds / street stay **on by default**.

The per-press button tick is now **opt-in** (Settings → Voice → 🔔 Button sounds, off by
default, key `amoji.ui-sounds.v1`).

- [ ] Fresh load (hard refresh first): **no hum**, no continuous low drone. Nothing lingers after you stop touching the screen.
- [ ] Idle for ~30 s on the default scene: **no repeating ding/tick/ping**. Rain / meadow / neon scenes sound like weather / outdoors, not like a machine.
- [ ] Reload: still silent of drone and dings.
- [ ] Turn on Settings → Voice → 🔔 Button sounds: presses tick again. Turn it off: silent again.
- [ ] Settings → Voice → 🔇 Background sound ON: wind/rain/street stops. OFF: it comes back.
- [ ] **全部靜音 / Mute all** stops every non-speech sound (bed + any tick) immediately, with no 1 s tail.
- [ ] Poke, hand-drag, movement foley, her spoken voice, and music you explicitly asked for all still work.
- [ ] Report: `ROW: audio-silent DEVICE: <model>` + hum / ding / mute-all-tail / bed-restored / voice-ok / ok

## Priority now — the r2026-11-30 chat trigger rails (idle left · poke voice right)

Landed 2026-11-30. Owner: *“while I select the button, you have blocked the view of the
character … make the button one by one showing at the chat room, using very small number
buttons, at the chat room left side or right side empty space … left side idle buttons,
right side poke voice button.”*

The r282 idle picker was a full-screen bottom sheet (scrim + panel up to `78dvh`), which is
what covered her. It is **gone**, not restyled. The chat room now has two narrow rails in the
genuine side margin: **left = idle poses**, **right = poke voice lines**. One chip per row,
numbered `1 2 3 …`; the visible chip is 22 px while the tap target stays 44×44. Nothing is
rendered over the character, and the rails have no entrance animation (so Reduce Motion has
nothing to disable). Geometry is pinned by `tests/chat-rails.test.tsx` against the projected
character column at 375×667 / 390×844 / 430×932 / 1440×900.

### 0. Refresh first

- [ ] Hard refresh, or tap **Refresh** on the “Update ready” chip, or remove + re-add the home-screen icon. Splash footer must read the new revision.
- [ ] The old small idle button at her right edge is **not** there any more.

### 1. The character is never covered

- [ ] Tap through **every left chip**: does the avatar stay fully visible the whole time, with **no sheet, scrim or drawer** sliding over her?
- [ ] Tap through **every right chip** (poke voice): same — character visible, and you hear a short poke line.
- [ ] Is the left column **idle poses** and the right column **poke voice** (not swapped)?
- [ ] Are the chips **small and numbered** (`1 2 3 …`) and readable, or too tiny to tell apart?
- [ ] At the **screen edge**: is any chip cut off, or sitting under the notch / home indicator?
- [ ] With the phone's **Reduce Motion** on: do the rails stay put (no slide/fade entrance)?
- [ ] Report: `ROW: chat-rails DEVICE: <model>` + covered / unnumbered / left-not-idle / right-not-poke / clipped / ok

## The stargazing screen and the resting distance (r2026-12-01.352)

Two owner complaints from 2026-12-01 are checkable here and had no row before.

**The night sky** — tap **Watch stars** / 「睇星星」 in chat. This is a game screen: the chat
chrome (rails, mic, input) is replaced by a HUD with its own quit control, and the sky behind her
is a real Hipparcos catalogue (1 627 stars, magnitude ≤ 5) projected for your actual place and
time. Drag to pan, pinch to zoom.

What was broken until `.352`: the star wash painted **over** her. The close-up you asked for
("big head side view watching upward, right next to you") was a starfield with a HUD on it and no
character visible at all. The stage is now two layers — sky at `z-[4]`, **under** her; HUD at
`z-50`, **over** her — pinned by `tests/starwatch-stage.test.tsx`.

### 1. She is actually in the star screen
- [ ] Is her **head and shoulders visible**, in **side profile**, looking **upward** — not hidden behind the stars?
- [ ] Is she **off to one side** of the screen (on your side), not dead centre?
- [ ] Does her head **lift** toward the sky as the screen opens, smoothly — no snap or flip?

### 2. The sky is real and you can move it
- [ ] Are these **real stars in their real places** for tonight (not evenly scattered sparkle)?
- [ ] **Drag** the sky: does it pan smoothly and follow your finger?
- [ ] **Pinch** to zoom: does it stop cleanly at the limits, or get stuck / trap the page scroll?
- [ ] Is there a faint note saying which place the sky is for?

### 3. The way out actually works
- [ ] Is the **quit / back** control easy to hit and not buried under stars?
- [ ] Tap it: do you land back in normal chat, with the **rails and input back** and her at the normal resting distance?
- [ ] Press **Escape** (or send a chat message instead): does that also exit, and never leave her stuck in the star close-up?
- [ ] While the star screen is open, are the **chat buttons gone** (no rails or input showing over the sky)?

- [ ] Report: `ROW: star-gaze DEVICE: <model>` + buried / head-not-up / not-side / fake-sparse / drag-stuck / zoom-stuck / quit-missing / quit-dead / chrome-mixed / stuck-closeup / ok

### 4. The resting chat room is closer
- [ ] On entering chat at rest, is she noticeably **closer** than before — head and shoulders filling more of the frame?
- [ ] Is any part of her **head cut off** at the top, on your phone (portrait)?
- [ ] Does a **poke on her body** still land where you touched (hit zones followed the closer shot)?

- [ ] Report: `ROW: startup-framing DEVICE: <model>` + still-far / head-clipped / poke-miss / ok

## Priority now — the r2026-11-29.323 soft face (Mira)

Landed 2026-11-29 on `cursor/soft-face-tenmin-class-0340-0eac`. Owner: *“keep existing
robot face, make another new one look totally like Tenmin”*. **Mira** (id `mira-face`,
badge **48**) is a second 2D face — an **original** warm human face drawn from Canvas 2D
geometry (no image assets, nothing taken from the Tenmin app), living next to the LED
**Pixel** face. Pixel is untouched and still selectable; Mira is **not** the default.
The face is driven by the same emotion weights, speech level, status and laugh signal the
LED face already consumes.

### 0. Refresh first (stale shell hides all of this)

- [ ] Hard refresh, or tap **Refresh** on the “Update ready” chip, or remove + re-add the home-screen icon. Splash footer must read **`r2026-11-29.323`**.

### 1. Mira is a real cast card

- [ ] Open the select page: is **Mira** a card at the **end** of the list with a **portrait** (not an empty box, not a broken image, not someone else's face)?
- [ ] Is its badge **48**?
- [ ] Tap Mira: does the chat stage show the **2D illustrated face** with **no 3D body / no VRM spinner**?
- [ ] **Is the character that was selected before still the default on a fresh load** (Mira must not hijack it)?
- [ ] Reload while Mira is selected: does Mira stay selected (same stored pref, no new key)?
- [ ] Report: `ROW: mira-card DEVICE: <model>` + missing / empty-thumb / 3D-body / stole-default / not-saved / ok

### 2. The face performs

- [ ] At rest: does it **blink** (fast close, slower open) and make small eye movements — never a frozen stare?
- [ ] Do the **brows** move with mood (raised for surprise, knitted for anger, dropped for sad) — are they visible, not buried in the fringe?
- [ ] Send something happy, then sad, then something that makes her angry, then a surprise: are the four faces clearly different **at a glance** (eyes + brows + mouth corners), not just the mouth?
- [ ] While she speaks: does the mouth **open with the voice and close in silence** (not a metronome), and is there a visible lip/tongue shape rather than one scaling ellipse?
- [ ] Poke the head: does it react with an expression each time?
- [ ] Judge the art honestly: is it warm and readable at chat size (like a drawn character), or does it look uncanny / plasticky / flat? Note anything that reads wrong (hairline, eyes, nose, lip colour).
- [ ] Report: `ROW: mira-face DEVICE: <model>` + no-blink / frozen / brows-invisible / same-face / static-mouth / uncanny / ok

### 3. Voice + motion preferences

- [ ] Send a chat line in Cantonese, then English: is the voice stable and female, with no gender flip and no silence?
- [ ] With the phone's **Reduce Motion** on: no idle bob or eye drift, blink becomes an instant lid change, and the face still shows emotion?
- [ ] Report: `ROW: mira-voice DEVICE: <model>` + female / silent / flip / reduced-motion-ignored / ok

### 4. Pixel did not change

- [ ] Select **Pixel** (LED face): is it **identical** to before — same colours, same blink, same gaze, same mouth, same card?
- [ ] No squished/oval pupils on Pixel at any window size (the old aspect bug must not have been reintroduced).
- [ ] Pick a **3D** character: still dances, sings, pokes and speaks as before?
- [ ] Report: `ROW: mira-regression DEVICE: <model>` + ok / what broke

## Priority now — the r2026-11-29.317 news pass (three owner reports)

Landed 2026-11-29 on the news branch. Owner reports, in order:
1. *“sound very weird … not directlly read the news online, better make a summary”* — page chrome
   (`香港01`, `AI搶飯碗 系列`, `系列1`, `先由IT行業說起`) was spoken as the story.
2. *“always answer similar news, and the news are not funny even asked for funny news”* — every
   light topic collapsed into one query.
3. *“asked today, answer is not today … very very old … repeated two times … pausing … wrong”* —
   a 247-day-old press release, twice, with `在 澳門` / `08400 HK` split across clauses.

What changed: one fresh story per tap, summarised in 2–5 sentences from the model (the
spoken fallback never reads page chrome or a feed line break). Stories older than **14
days** are rejected outright; a `今日` ask uses **3 days** and always says the date and
admits when nothing is dated today. Wire copies are merged so one story is spoken once.
`在…簽署`, numbers, and `08400.HK` are never split. Corporate announcements / IR /
listing wires are excluded at source and content level. Light news is per-intent:
`好笑新聞` never returns science or health, and says so honestly when nothing is funny.

- [ ] Ask `今日有咩新聞？` — does it say today's date (e.g. `今日11月29號有條新聞：`) and a story from today, or plainly say nothing is dated today before giving an older one?
- [ ] Ask `好笑新聞` — genuinely funny/quirky/heartwarming, never straight science or health; if none, does it say so?
- [ ] Tap news five times — five different stories, then an honest “no new story” line, never a repeat?
- [ ] Listen for pauses: no `在 澳門`, no `08400` + `HK`, no clause that is only a date or an outlet name?
- [ ] Report: `ROW: news-317 DEVICE: <model>` + stale / repeated / chrome / funny / clauses / ok

## Priority now — r2026-11-29.322 spoken search fallback

Landed 2026-11-29, tuned 2026-11-30. #633 guarded the model's own reply; when the model
returned nothing, the spoken fallback still read the first 160 chars of the raw fetched
snippet. #635 replaced that with one finished prose sentence (≤72 code points) or an
honest line. `.322` raises the cap to **120 code points** (72 refused many ordinary
100–150-char sentences), speaks the **first clean sentence even when the rest of the
snippet is a truncated fragment**, and makes the honest line a **short statement with no
question**. Page chrome, glued outlet/series labels, entity runs, tickers and domains are
still refused.

- [ ] On a phone, ask a news/search question twice — once normally, and once in a way that likely yields no LLM answer (a bare `look up …`). Confirm she never reads page chrome (`香港01`, a `系列1` tagline, nav/CTA words) or a cut-off clause aloud; either a short summary sentence or the honest line is correct. A longer clean sentence is fine now — does she speak it instead of the honest line?
- [ ] When you do hear the honest line, is it a plain statement (no question, no "ask me again")?
- [ ] Report: `ROW: search-no-recital DEVICE: <model>` + chrome / cut clause / summary / honest line / ok

## Priority now — the r2026-11-29.313 landing (#619 + #621 + #620)

Landed 2026-11-29, on `main` at `r2026-11-29.313` and confirmed live by `verify:live`
(`revision.txt` = `r2026-11-29.313`). **First cast member that is not a 3D model.**
None of this is phone-confirmed yet — tick it on the live Pages build, never from CI green.

What changed, in one paragraph: **Pixel** (id `pixel-face`, badge **47**, male voice
`WanLung`/`Sam`) is a new selectable character rendered as the **2D robot face** from
`packages/robot-face` instead of a VRM. It is the only entry with `render: 'face2d'`;
every existing 3D character is unchanged, and `a01-shino` is still the default. The face
is driven by the same signals the VRM gets (emotion engine, speech level, chat status,
move overlay) and its colours now come from one retunable record, `FACE_COLOR_PALETTE`.
Pixel has **no body**, so dance/sing/moves become a face expression + bob, and poke is a
face reaction. `zh-HK-WanLungNeural` ships **no** express-as styles, so Pixel gets the
prosody contour but not the emotional-style layer — that is a property of the only
Cantonese male voice, not a bug.

### 0. Refresh first (stale shell hides all of this)

- [ ] Hard refresh, or tap **Refresh** on the “Update ready” chip, or remove + re-add the home-screen icon. Splash footer must read **`r2026-11-29.313`**.

### 1. Pixel appears as a real cast member (#621)

- [ ] Open the select page: is **Pixel** a card at the **end** of the list, with a visible portrait (glowing eyes + smile) — not an empty box or a broken image?
- [ ] Is its badge **47**?
- [ ] Tap Pixel: does the chat stage show the **2D robot face** and **no 3D body / no VRM load spinner**?
- [ ] Tap away to a 3D character and back to Pixel: does each one render correctly, still with no 3D body under Pixel?
- [ ] Reload the page while Pixel is selected: does the selection **survive** (not snap back to Shino)?
- [ ] Report: `ROW: pixel-card DEVICE: <model>` + missing / empty-thumb / 3D-body / not-saved / ok

### 2. Pixel speaks as a male voice (#621)

- [ ] Send a chat line in **Cantonese**: is the voice clearly **male** (WanLung), not female?
- [ ] Switch language to **English** and send again: still male (`Sam`), not `Guy`/female?
- [ ] Does it ever fall back to a **female** voice or go **silent**? (It must not; failure is supposed to fall through to the device voice without changing gender.)
- [ ] Judge the expression: knowing it has prosody but **no emotional style layer**, is the delivery acceptable, or does it sound flat next to the female cast?
- [ ] Report: `ROW: pixel-voice DEVICE: <model>` + female / silent / flat / ok

### 3. The face actually reacts (#619 + #621)

- [ ] Does it **blink** on its own, with a slow idle gaze drift and a gentle bob?
- [ ] Send something happy, then sad, then something that makes her angry: do the three faces differ **at a glance**, and does the **colour** shift with them (not just the mouth)?
- [ ] While she speaks: does the mouth follow the **voice**, not a fixed metronome?
- [ ] Tap **dance** and **sing**: does the face perform (bright expression + bob) instead of doing nothing, and does the mouth follow the singing?
- [ ] **Poke** the face (left / centre / right): does it react each time with an expression, and does the reaction differ by zone?
- [ ] Watch idle for a minute: does any colour or motion look **stuck**, too dim, or like the screen froze?
- [ ] Judge the palette: `boredom` (`#6E8CA0`) is deliberately low-saturation — does it read as “bored”, or as “machine is off”? Is `surprise` (warm orange) distinguishable from `excitement`?
- [ ] Report: `ROW: pixel-face DEVICE: <model>` + no-blink / no-colour / static-mouth / dance-nothing / poke-dead / bored-looks-off / ok

### 4. Nothing else regressed (spot check, 2 minutes)

- [ ] Pick any **3D** character: does it still dance, sing, poke and speak as before?
- [ ] Does the chat history scrim, settings sheet, and voice buttons still look and work normal?
- [ ] Report: `ROW: cast-regression DEVICE: <model>` + ok / what broke

## Priority now — the r2026-11-24.311 landing (#607 + #608 + #609 + #610)

Landed 2026-11-26/27 (the poke fix cut last), on `main` at `r2026-11-24.311`. None of these are phone-confirmed yet — tick them on the live Pages build, never from CI green.

### 0. Change Character renders, and the gate returns to it (#608)

Owner: entering Change Character dropped back to the title screen. `RequireEntryGate` never passed `onDone`, so the in-place audio gate in `QuickSetup` fell through to the standalone funnel's `/` and threw away the guarded route. `audioGateNextPath()` now returns the guarded pathname (`/change`, `/select`, `/chat`) when the gate runs in place; `/setup` and `/gate` keep their documented `/` funnel.

- [ ] Open **`/change`** directly by URL (not by navigating from the home screen): does the character grid render, or do you land on the title / splash screen?
- [ ] If an entry or audio gate appears first, finish it: do you come back to **Change Character** (not `/`)?
- [ ] Tap a **different character**: does the selection apply, and is the page still usable afterwards (grid tappable, no bounce to `/`)?
- [ ] Open **`/select`** and **`/chat`** directly the same way: do they also return in place? (the fix is shared, not `/change`-only)
- [ ] Report: `ROW: change-page DEVICE: <model>` + renders / title-bounce / gate-returns-to-root / selection-dead / ok

### 1. Time question: local time only, with an in-app location ask (#607)

Owner: a time question toured the world (“Hong Kong … Tokyo … London … New York”), and the browser location popup fired with no warning. The Time chip now answers through `spokenWorldClock()` → `spokenLocalClock()`: part of day + time rounded to five minutes, never a city name and never an `HH:MM` colon string. Before any `navigator.geolocation`, chat shows an in-app consent card (`time-geo-ask`) with **Allow** / **Skip**. `timeLocationGate()` asks only on a fresh tab (permission `prompt` / `unknown`, no cached browser fix, not already answered or denied this tab); Skip answers from the device zone, Allow fires one coarse fix with a 1.5 s ceiling and the answer never waits longer than that.

- [ ] Tap the **Time** chip (「而家幾點？」): does an in-app card with **Allow** / **Skip** appear **before** any browser location popup?
- [ ] Ask it in **English** (“what time is it right now?”): same card, same order (card first, browser popup only after Allow)?
- [ ] Tap **Allow**: does she speak **only the local time** — no Hong Kong / Tokyo / London / New York list?
- [ ] Tap **Skip**: does she still answer from the device time zone, with no error and no second ask?
- [ ] Does the browser's own geolocation popup appear **at most once** — not again on the next Time tap in the same tab, or after Skip?
- [ ] Does the spoken time sound natural (「你而家大約夜晚十一點半。」 / “Where you are it's about half past eleven at night.”), not raw digits like “00 31”?
- [ ] Report: `ROW: time-local DEVICE: <model>` + city-tour / digits / no-card / popup-twice / silent-on-skip / ok

### 2. Face reads emotional, mouth follows the real voice (r2026-11-24.312)

Presentation-only on the existing rig — no paid voice, no new vendor. **(a)** An `AnalyserNode` on the `<audio>` that is actually playing (Edge/proxy/OpenAI blob, premade clips) now drives the jaw and vowel through `lib/vocal-envelope.ts`, with attack/release smoothing. It is only tapped when the source is same-origin or a `blob:` URL: a cross-origin element (gTTS's `translate.google.com` URL) would go SILENT under a MediaElementSource, so it deliberately keeps the old text clock, exactly like `speechSynthesis` (OS voice). **(b)** A strong emotion punches to ~1.22× for ~120 ms then settles and holds (`lib/emotion-presentation.ts`), and surprise holds the lids open. **(c)** The frame-mapper can drive ARKit brow/lip/cheek morphs independently — but every shipped cast rig only carries the six emotion presets, so on the live roster this part is inert by design (sad/angry/surprised still differ through the presets).

- [ ] Send a chat line: does the mouth follow the **voice** (speech peaks, lip shapes), or keep a fixed metronome rhythm regardless of what she says?
- [ ] Pick a line with a natural pause mid-sentence: does the jaw **close** in the pause, then reopen, instead of flapping through it?
- [ ] Ask something sad, then something that makes her angry, then a surprised reaction: do the three faces look **different from each other** at a glance?
- [ ] Does the expression **read immediately** (a beat of emphasis when it lands), without looking twitchy or buggy?
- [ ] Switch to the **OS voice** (device speech) and speak: does the mouth still move (the text-clock fallback), not freeze shut?
- [ ] On a line that falls back (OS voice or the cross-origin gTTS tier): is the voice still **audible** (the analyser must never silence a line)?
- [ ] Report: `ROW: face-voice DEVICE: <model>` + metronome / pause-open / same-face / twitchy / os-voice-frozen / silent-line / ok

## Priority now — the r305–r310 landing (owner reports of 2026-11-25/26)

Verified on the local build (`http://127.0.0.1:4173` → `revision.txt` = `r2026-11-24.310`) with the rig readout at `/chat?bones=1`. None of these are phone-confirmed yet.

### 0. Left arm no longer blends into the body (r2026-11-24.310)

Owner: “the left hand of the character always blended into the body … left arm always blended”. The every-frame adduction guard floored **both** upper arms against the `right − left` shoulder line, which is outward only for the **right** arm. The left arm's outward is the mirrored vector, so its outward component read negative and the guard never engaged — the right arm held a clean hang while the left folded into the torso. The guard is now side-aware, and the load-time natural hang abducts each arm toward its own side.

Desktop proof (idle, `/chat?bones=1`): left upper arm `x=+0.256`, hand `x=+0.229`; right `x=−0.269`, hand `x=−0.236` — mirror-symmetric, both hands clear of the torso.

- [ ] Idle 30 s: is the **left hand outside the hip/thigh**, mirroring the right, or still inside the body?
- [ ] Walk her through an idle A→B transition — does the left arm **stay out** the whole way, or sink in mid-blend?
- [ ] Poke the left arm and the torso: does she still read as natural (no collapsed shoulder), and is the left arm still open afterwards?
- [ ] Song + dance: does the left arm behave like the right (no sleeve/forearm through the ribs)?
- [ ] Report: `ROW: left-arm DEVICE: <model>` + still-blended / sinks-mid-blend / ok

### 1. Song and dance are smooth, not stop-motion (r306 + dance driver)

Owner: “the song move is like stop motion, not smooth” / same for dance. Three separate causes were removed: `playPerf()` used to `action.reset()` a loop that was already running (teleporting the playhead to frame 0 mid-song), the dance playback rate was teleported to a wobbling live-BPM estimate every frame, and every eye material was re-initialised 60×/s.

- [ ] Play a song: does the body move **continuously** for the whole track, or restart/jerk partway through?
- [ ] Dance bed: does the tempo look steady (no speed-up/slow-down lurch)?
- [ ] Is it smooth on the **phone** specifically (this was a frame-rate-sensitive complaint)?
- [ ] Report: `ROW: perf-smooth DEVICE: <model>` + restarts / lurch / steppy / smooth

### 2. She does not talk over her own song (r307 + r308)

Owner: “please dont talk while singing or music time” then “stop the music or song if need to talk”. A line that must be heard (a real reply, a poke reaction) now **ends the bed** first; background lines (idle chatter, fillers, replay taps) are dropped instead.

- [ ] Start a song, then poke her: does the music **stop** before she reacts (not both at once)?
- [ ] Start a song and wait: does she stay quiet over it (no idle chatter layered on top)?
- [ ] Send a chat message during a song: does the bed yield so the reply is audible?
- [ ] Report: `ROW: music-vs-voice DEVICE: <model>` + both-at-once / never-yields / ok

### 3. No lone 「呀」 opener, no split 「好！」 (r305 + r309)

Owner: “Please don't say ‘呀’ very strange to start with a single word like this”. Single-syllable CJK particles are stripped from both the bubble text and the spoken audio, and the song intro no longer splits into its own 「好！」 bubble.

- [ ] Ask for a song several times: does any reply open on a bare 呀 / 啊 / 嗯?
- [ ] Does the song intro arrive as **one** clause (“好，呢首叫…”) rather than a separate “好！” bubble first?
- [ ] Report: `ROW: lone-particle DEVICE: <model>` + still-seen / fixed

### 4. Male voice is audible, never a woman, never silence

Owner: “still no male voice. the button is here, but no voice out”. Male lines previously skipped the device voice under the chat mic latch, leaving only Google-Translate's single female speaker (Referer-blocked on desktop Chrome) — total silence. Male choices now reach a real male voice or report themselves unavailable, and gTTS is never used for male.

- [ ] Pick a **male** voice, send five messages: does every line speak in a male voice?
- [ ] Does any male line come out **female**, or go silent?
- [ ] If a male source is genuinely unavailable, does the button disable itself with a reason instead of doing nothing?
- [ ] Report: `ROW: voice-male-310 DEVICE: <model>` + silent / female / dead-button / ok

### 5. News reads the story, says the day, does not repeat

Owner: “the news now still too short … say the day of the news rather than say 最近 … read the detail”. The Google News `<description>` is a redirect anchor wrapping the title (no lede at all), so a thin row now pulls a real body from Bing News RSS with a same-story check; the day word comes from `publishedAt` in HK time; the duplicate headline beat and the UTF-16 1-character tail chunk are gone.

- [ ] Ask 「今日有咩新聞？」: is it **several sentences**, not just the headline?
- [ ] Does it say a **day** (今日 / 琴日 / 禮拜二 / a date) rather than 最近?
- [ ] Is anything said **twice**, or is there a lone 1-character fragment?
- [ ] Does unrelated chatter (the flower line) follow the news read?
- [ ] Report: `ROW: news-311 DEVICE: <model>` + title-only / 最近 / repeated / lone-char / chatter / ok

### 6. Music press plays a real track, and the gate sample can be stopped

Owner: “I pressed the music button, first the music won't play, it play some do do strange sound”. Mixkit previews return **403**, and the old fallback played a synthetic oscillator melody while the UI announced a real song. It now falls back to real audio only (curated Jamendo → bundled CC0 → honest stop). Separately the speaker test gained a **Stop** control: `testVoiceChain()` treats a cancel as “that tier didn't speak” and falls through to the next hop, so one `stopSpeaking()` let the browser-synth hop restart the same line.

- [ ] Press music: is a **real track** audible (not a beeping/tone melody)?
- [ ] On the `/gate/audio` speaker test, does the button become **Stop** while it plays, and does Stop actually silence it (nothing restarts a second later)?
- [ ] After pressing Stop, does the yes/no pair stay disabled (a cut sample must not count as “heard”)?
- [ ] Report: `ROW: music-real DEVICE: <model>` + tones / silent / no-stop / restarts / ok

## Priority now — the r294 combined landing (#579 + #581 + #580)

Three separately-claimed branches landed together as one stamp, **`r2026-11-19.294`**. Do not tick these from CI; only a real phone decides.

### 0. Chat history stays legible over the animated backdrop (#579)

Owner: the words “seem stick to the background”. One continuous bottom-strong grey plate now sits behind the whole log (24% at the newest line → 12% at the top, inside the owner's 10–25% band) with a 6 px blur. It feathers to nothing toward the top, so the boxless history never turns into a card, and the plate lives on a wrapper above the scroll box's own word-fade mask.

- [ ] On a **pale** backdrop (cloudsea / sunset / meadow), scroll an old line down into the bright bottom zone: are the **words crisp** against the backdrop?
- [ ] Is the grey **one continuous plate**, not a stripe behind each bubble?
- [ ] Does the **top** of the log still fade out — no grey rectangle edge or hard seam against the backdrop?
- [ ] Does the Ken-Burns backdrop / scrolling still feel **smooth** (no jank from the blur)?
- [ ] Report: `ROW: chat-scrim DEVICE: <model>` + readable / striped / hard-edge / jank

### 1. One reply spoken exactly once — no question read-back (#581)

Three owner voice bugs on .290: the same answer spoken twice, her reading the question back before answering, and the voice hopping speakers mid-reply. The fixes: `speak()` refuses a line that is still queued (the tap-to-replay can no longer stack a second copy), the diverged-lead branch now cuts the lead and speaks only the unheard tail (`speechTailAfterLead`), prompts answer first and `stripQuestionReadBack` scrubs any leading read-back, and the browser-synth tail is skipped while the chat mic holds play-and-record (one line, one sink).

- [ ] Send **five** chat messages that each ask a question: does every reply speak the answer **exactly once** (no repeat of the same answer)?
- [ ] Does she **answer first**, without reading your question back (“你問我…？” / “So you're asking…”)? An ordinary warm ack is fine; a verbatim echo is not.
- [ ] During a **long** reply, does the voice stay on **one speaker** end to end (no mid-line hop to a headset / communications device)?
- [ ] Tap the **same line twice** in quick succession (the silent-line replay tap): does it play **once**, not twice?
- [ ] Report: `ROW: voice-once DEVICE: <model>` + repeated-twice / read-back / speaker-hop / replay-double

### 2. Background sound mutes, her voice does not (#580)

New **Settings → 🔊 Background sound** switch (`amoji.bgm-mute.v1`). It hard-mutes the procedural band + piano, the song-bed / stream loops and the ambient scene beds (rain, fire, wind, crickets…). Her spoken voice is a different audio system and is deliberately untouched — that is what **Mute all** is for. One-shot foley (poke, giggle, UI tick) and the volume steps stay.

- [ ] Turn **Background sound** on while music is playing: does the music **stop inside the same tap** (not on the next track)?
- [ ] With it on, send a chat message: does **her voice still speak** normally?
- [ ] Play a **song / dance bed**, then toggle it: does the bed go silent and come back **without restarting** or re-buffering?
- [ ] Enter a **scene with ambience** (rain / fire / crickets) and toggle it: does the ambience duck and return?
- [ ] Turn **Mute all** on and off while Background sound is on: does the song bed stay **muted** (not resurrected by the blanket unmute)?
- [ ] Reload the page: does the switch come back **on**?
- [ ] Report: `ROW: bg-sound DEVICE: <model>` + music-not-muted / voice-muted-too / bed-restarts / forgotten-on-reload

### Every line actually speaks — the dB volume fix (#585 #586)

The owner-reported "sometimes has voice, but mostly has no voice" was one SSML attribute. `edge-tts.ts` rendered prosody volume as `volume='±N.NdB'`, and the readaloud endpoint **refuses** that unit (`1007 SSML parsing error: 0x80045003`), dropping the whole utterance. Every spoken clause carried it, so every line was silent; two refusals then trip the client's `EDGE_FAILURE_LIMIT = 2` breaker, which parks the Edge tier for five minutes — the "mostly no voice" pattern. Two independent fixes now ship: the app emits a percentage (`.296`), and the `amoji-voice` worker repairs dB server-side if an old client sends it. The relay is also **on by default** now, so no Settings setup is needed.

- [ ] Fresh install, **no Settings changes**: send five chat messages in 粵語 — does **every** line speak, with **no silent messages** between them?
- [ ] Set the character to a **male** voice in Settings: is it a **real male voice** (雲龍 / 雲健 / Keita / Guy), not a female voice pitched down?
- [ ] Wait **five minutes** after a silent line, then send another message: does audio come back (the old bug parked the tier for 5 min)?
- [ ] Does volume still **rise and fall** with emotion (angry louder, shy quieter) rather than sitting flat? This is the check that the dB→% conversion preserved the contour, not just the unit.
- [ ] Report: `ROW: voice-male DEVICE: <model>` + silent-lines / female-pitched-down / 5min-recovery / flat-volume

### Admin search control — inert on Pages by design (#583)

The owner-requested admin control shipped as an **optional** lane. The server half (`server/backend`) owns the breaker, the per-window cap and the soft-delay; the client half (`lib/search-gate.ts`) is gated on `NEXT_PUBLIC_AMOJI_API`, which the Pages build never sets.

**Proven inert, three ways** (2026-11-24, `.297`): `beginSearch` returns an `off` verdict before any budget read, `fetch` or timer when the API base is empty; `pages.yml` sets no `NEXT_PUBLIC_AMOJI_API`, and it is build-time inlined; and all 18 shipped bundles contain **zero** occurrences of `/api/search` or `/api/search/quota` — the module was dead-code-eliminated, not merely disabled. The gate also sits only in the music/song/dance branch, never on an ordinary chat reply.

So: **music requests on Pages never touch a search API, never wait, and never show a search error.** If music does not play, that is the library, not this lane.

- [ ] Ask 「播首歌」 / 「跳舞」 three times: does the clip start **immediately** (no ~2.5 s stall before it begins)?
- [ ] Does any music reply show a **search error**, a spinner, or go silent where it used to play?
- [ ] Send a normal chat message: does the reply start exactly as before (this lane must not touch chat at all)?
- [ ] Report: `ROW: search-gate DEVICE: <model>` + stall / search-error / silent-music / chat-affected

## Priority now — the two r290 owner regressions

Both were reported on live **r289** on 2026-11-23 and are **not** phone-verified yet.

### 0. Poke SIDE zone + same-side lean (r291)

Owner on live r290, 2026-11-23: "the side poke also blended to the opposite side" and "the poke area of side is too small and always result in poke front and back even I poke on the side". The front/back fix above was **correct and stays**. r291 changes only the lateral half: the side boundary is now taken from the shipped torso width/depth (roughly the outer 60% of her half-width, up from the outer 43%), and a flank hit whose camera ray is depth-dominated is promoted to `frontLeft`/`frontRight`/`backLeft`/`backRight` instead of falling back to `front`. The lateral lean component is mirrored onto the finger's screen side; the camera-forward component is untouched, so a front poke still produces the same backward lean.

- [ ] Poke her **screen-left** on the visible side of her torso (not dead centre): does her upper body **lean screen-left**, the same side as your finger?
- [ ] Poke **screen-right** the same way: does it **mirror** (lean screen-right)?
- [ ] Poke **dead centre** of her chest: is it still a **front** poke (axial, not a sideways twitch)?
- [ ] Poke the **side of an arm / hand / leg / foot**, and her **butt** from behind: does the correct part react (not `front`)?
- [ ] Poke her **mid-reply**: speech still **cuts** instantly, and after the reaction she **continues** the interrupted reply (r289/r290 must not regress)
- [ ] Report: `ROW: poke-side DEVICE: <model>` + wrong-side / still-front-or-back / dead-centre-flipped / part-wrong

### 1. Poke front/back lean (r290)

The axial lean was inverted: a poke from the **front** made her recoil **backwards**, away from the finger, and the same held for a poke from behind. Lateral (screen-left/right) pokes were already correct. The lean now tips **toward the poked side** on all four directions.

- [ ] Poke her from the **front** (finger toward her chest/face): does her upper body tip **toward you / toward the finger**, not away?
- [ ] Poke her from **behind** (finger on the far side of her back): does she lean **backward, into that side**?
- [ ] Poke **screen-left**, then **screen-right** — those must be unchanged (she still leans to that same side)
- [ ] Does the **impact sound** still land the same instant as the recoil?
- [ ] Report: `ROW: poke-frontback DEVICE: <model>` + toward / away, and which of the four directions is wrong

#### Poke front/back mirror + reaction always audible (r2026-11-24.311)

The r290 rows above still hold (which way she tips). Two things changed on top of them. **(a)** Front and back used to be two different recipes — separate `fromBack` gains (chest spine 0.64 vs 0.6, chest 0.34 vs 0.68, arm 0.34 vs 0.42) and its own spring kind for `back` — so the same tap from behind was quieter and stiffer. They now share one recipe (`back` is the `chest` twin) and differ only in the sign decided once in `axialRecoilFall()`, which is what makes them true mirrors. **(b)** The performance-bed gate in `speak()` dropped any line that was not `resumable` — the reason poke reactions carry `mustBeHeard`. *(Superseded 2026-11-29: a poke no longer tries to speak while she is busy. The impact always plays, on the parallel overlay channel when she is talking or a bed is audible; `mustBeHeard` only covers the idle path.)*

- [ ] Poke her **front** on the chest, then the **same band from behind**: is the lean the **same size in opposite directions** (mirror), rather than one much stronger or stiffer than the other?
- [ ] Does the back poke flinch the **arms and hips** like the front one (same recipe, mirrored sign), not a smaller, differently-shaped move?
- [ ] Is the poke reaction **audible on every poke** — the impact sound plays even while she is mid-sentence or a song is playing, without cutting her?
- [ ] Poke her **while she is answering a topic**: does she **finish the reply** untouched (no restart, no new reaction line)?
- [ ] Poke her **while idle**: does she give one **short, natural** line (no bare body-part noun, no "where was I")?
- [ ] Start a **song**, then poke: is the impact heard **without stopping the song**?
- [ ] Poke **repeatedly**: one impact at a time, no stacked reactions or double sound over the bed?
- [ ] Report: `ROW: poke-mirror-sound DEVICE: <model>` + front-stronger / back-stiffer / silent-poke / filler-character-silent / swallowed-by-bed / ok

### 2. Chat voice — intermittent silence (r290)

Owner: “sometimes has voice, but mostly has no voice.” The speaker is a serial queue, and a reply whose TTS tier neither started audio nor failed left the queue latched **forever**, so every later reply queued behind a dead line and only a reload brought her voice back. A line with no audio-START of its own is now cut after 12 s and released to the next one; a backgrounded `<audio>` also resumes on tab show instead of staying paused.

- [ ] Send **five** chat messages in a row, waiting for each reply to finish: does **every** reply speak, not just the first one or two?
- [ ] Lock the phone (or switch apps) **mid-reply**, wait 5 s, come back: does she **resume / finish** the reply rather than staying silent?
- [ ] Poke her, then immediately **send a new message** while her reaction/continuation is pending: does the new reply **speak**?
- [ ] After one silent reply, send another: does voice **come back on its own** (no reload)?
- [ ] Report: `ROW: chat-voice-serial DEVICE: <model>` + which reply went silent (1st / 2nd / after background / after poke)

## Priority now — the four long-standing bugs (r285–r288)

These four were reported repeatedly and survived several attempts. Each one had a wrong diagnosis in the repo history. They are on `main` and live; **none is phone-verified.**

### 1. Voice buttons — every language, not just Cantonese (r285, #564)

The chain used to end by refusing device voice, so a language whose network tier failed was silent. It now ends gTTS → Edge → device `speechSynthesis`, and the fallback pool can no longer hand Japanese text an English voice.

- [ ] Tap the **▶** on a `yue` card, then `zh`, then `ja`, then `en`. Does each one speak **audibly**?
- [ ] Does each speak in **its own language**? (Cantonese for yue, Mandarin for zh, Japanese for ja, English for en)
- [ ] Pick a **male** card in each language — does it sound male, not a female voice?
- [ ] Does any button come back as a **robot** on the first tap? (Device synth is now the last resort, so a robot means both network tiers failed — that is a real finding, not expected)
- [ ] Report: `ROW: voice-lang DEVICE: <model>` + which language(s) failed and how (silent / wrong language / robot)

### 2. Cards speak a greeting on tap (r285 + r286, #564 + #562)

Google `translate_tts` answers **404** to any request carrying a `Referer`, and browsers attach one to cross-origin `<audio>`. The fix strips it document-wide; per-element `referrerPolicy` is not reliable on media.

- [ ] Tap a **character** card (not the ▶) — does it greet audibly?
- [ ] Tap a **voice** card — does it greet audibly?
- [ ] Do it on the **first** tap after a fresh load, iPhone Safari (the strictest autoplay stance)
- [ ] Report: `ROW: card-greet DEVICE: <model>` + which card type was silent

### 3. Poke — direction, sound, and interruption (r286, #562)

Three separate fixes:

- [ ] Poke **screen-left**: does the body lean/fall **screen-left** (same side as your finger)? Then poke screen-right.
- [ ] Is the **impact sound immediate** — same instant as the recoil, not after she finishes talking?
- [ ] Poke her **mid-sentence**: does the speech **cut** so you hear the impact at once? `POKE INTERRUPTS SPEECH` was the owner's explicit decision on 2026-11-23 — **she stopping mid-word is correct, not a bug.** Do not report that as a defect.
- [ ] Poke front and back — those use a punch impulse, they are not meant to lean sideways
- [ ] Report: `ROW: poke DEVICE: <model>` + wrong-side / late-sound / no-interrupt

Poke speech (r2026-11-29, supersedes the r289 resume rows below): the impact always plays; she only talks when idle.

- [ ] Poke her **mid-reply**: she keeps talking, finishes the reply, and the impact is heard underneath — no restart, no new line.
- [ ] Poke her **while idle**: one short spoken reaction from the zone bank (yue / zh / ja / en), no bare body-part noun.
- [ ] Poke her during a **song**: impact only, the song keeps playing.
- [ ] Report: `ROW: poke-sfx-only DEVICE: <model>` + kept-talking / idle-line / bed-stopped

Poke resume (r289, **removed** 2026-11-29): a poke no longer cuts the reply, so there is nothing to resume. The rows below are history only.

- [~] Poke her **mid-reply**, then wait through the reaction: she **continues her own sentence** — the cut-and-resume is gone by owner decision.
- [~] Poke her mid-reply, then **send a new message**: unchanged (a user turn still takes the speaker via `stopSpeakingForInterrupt`).

### 4. Singing and dancing follow the audio (r285, #563)

Visemes now come from the real audio envelope (RMS for jaw, spectral balance for vowels), and dance timeScale comes from detected beat onsets, not a wall clock.

- [ ] Play a **song**: does her mouth move **with the vocal** (open on loud, close on quiet), not a fixed loop?
- [ ] Play **music**: does the dance **hit the beat** rather than drifting?
- [ ] Does the motion stay smooth, or does it stutter/jump as the tempo estimate settles?
- [ ] Say「淨係聽」/ "just listen" — does she **stay still**? Then「聽歌」— does she perform again?
- [ ] Report: `ROW: sing-dance DEVICE: <model>` + mouth-detached / off-beat / stutter / still-moves-on-listen

### 5. Dance bounce — the sinking clips (r288, #571)

Seven freed dance clips carried a **negative** rest-hips Y, so the loader's scale went negative and their hips travel played inverted: hips rose as the knees bent, which lifted both soles off the floor. Dance bobbed 26.5 cm instead of 9.1 cm; lib_C62 slid ~1 m sideways.

- [ ] Play **Dance** and **lib_C61** (the default dance path): does she **bounce up** on the beat instead of sinking?
- [ ] Play **salsa / samba / rumba** (lib_C62/C110/C127) and **twist / breakdance** (lib_C125/C126): does she stay in one place instead of sliding sideways?
- [ ] Compare against **lib_C112 / lib_C03 / Jump** — those were already healthy and must be **unchanged**
- [ ] Report: `ROW: dance-bounce DEVICE: <model>` + clip id + better / worse / same
- [ ] This does **not** address the R11 floating-idle question below — the idle clips are pinned before playback, so this never reached them

## Priority now — r280 idle · card · news · R10–R13 · nonsense · captions

### Idle picker + C164/C165 feet (r282, merged — live on r284)

- [ ] On a Pixel/iPhone, is the small idle button beside her easy to reach with a thumb, and does it stay clear of the chat controls?
- [ ] Open it: do the C-code rows (`C14`, `C15`, `C16`, `C18`, `C156`…) fit without horizontal scroll or clipped labels?
- [ ] Tap down the list — does the avatar switch immediately each time, with the selected row clearly marked?
- [ ] Pin one idle, reload the page: does the same idle come back? Tap **Auto rotation**: does normal rotation resume?
- [ ] Judge **C164 / C165** feet: are they planted where Mixamo **C16 / C18** floated? Report `ROW: idle-c164-c165 DEVICE: <model>` planted / floating.

### Idle planted vs floating (r280 — blocking question)

- [ ] After a **first-screen** hard refresh on r280, do **C14 / C15 / C16 / C18** (IdleMixamoIdle · IdleMixamoStanding · IdleMixamoBreathing · IdleMixamoHappy) look **planted** (feet on floor) or **floating**?
- [ ] Report literally: `ROW: idle-r280 DEVICE: <model>` + planted / floating, so a future stamp can switch to the Rocketbox fallback if needed
- [ ] 採用 rails stay `[4, 5, 10]` — clip 採用 must **not** promote curated rails (C16 must not steal calm, C18 must not steal sing)

### Card greet (select) — owner: no sound / robot double (fix after #420/#431)

- [ ] Character / voice card tap speaks **audibly** on first tap (all langs)
- [ ] One primary neural voice only — **no** robot+female double, **no** robot-only forever
- [ ] Sound comes from the same speakers as gate sample

### News chip — owner: same-old / repeat (fix after #421/#428)

- [ ] News chip speaks a headline when feeds work (or honest tell when feeds fail)
- [ ] Tapping news again rotates / does **not** loop the same old line forever
- [ ] Longer tell feels fresh (widen on exhaust)

### R11 idle (#415 v4 / #419 wipe / #422 v5 / #430 v6 / #432 honor picks + owner-picks-win)

- [ ] Fresh install / cleared site data → idle is **`IdleQuaterniusHuman`** (near-still)
- [ ] If you previously Want-enabled / pinned RPM F/M (or other honorable stands), those **still play** after refresh — Quaternius must not remap them away
- [ ] Prefs stay on `amoji.idle*.v6` (no wipe churn to a new version)
- [ ] Poke SFX Want list from `docs/SFX_WANT_LIST.md` still drives reactions
- [ ] After a chat turn ends, idle returns upright (no stuck lean / weird blend)

### R10 voice (#406 + #410 + #413 + #424 unmute + #425 real-male + #437 huge-gap + #429 chat-mic)

- [ ] deep / mid / bright buttons are **VERY** different (same lang — not subtle)
- [ ] Male button sounds male (not female pitched down slightly)
- [ ] Non-Yue (en / zh / ja) plays on **same speakers** as gate sample
- [ ] Female Cantonese still works after male / other-lang tries
- [ ] **Every** lang × gender × pitch button is audible (not Yue-F-only)
- [ ] Chat: mic default-on → off → **on again** works (Yue and other langs)
- [ ] Chat speak: en / zh / ja / male audible on default speakers (not Yue-F-only)
- [ ] After mic on (play-and-record), **card/preview** greet still routes to default speakers (P1 sink latch — not communications headset)

### R14 voice dedupe (#627 + #640 · r2026-11-30.327)

- [ ] Settings voice picker: tap **every** remaining button in one language — no two are audibly the same speaker
- [ ] Settings keep/delete list (`TTS-…`): a row that says "already offered above — same voice" has **no** Preview button
- [ ] Keep/Delete on those rows still works (verdict saves and survives reload)
- [ ] Each language (yue / zh / ja / en) still has **at least one male and one female** button that speaks
- [ ] A previously saved button that no longer exists falls back to that language's **default voice** — never silence
- [ ] Report: `ROW: voice-dedupe DEVICE: <model>` + any pair that still sounds identical


### R15 voice trim 3 + 3 (r2026-11-30.328)

- [ ] Settings voice picker, **en**: exactly 3 female + 3 male buttons (US / UK / AU on both sides) — six distinct speakers, no repeat
- [ ] Settings voice picker, **zh**: exactly 3 female + 3 male; Yunxia is gone and nothing else moved
- [ ] Settings voice picker, **yue**: one female (HiuMaan) + one male (WanLung) — superseded by `voice-canto-one`, r2026-11-30.330
- [ ] Settings voice picker, **ja**: one female (Nanami) + one male (Keita), same free-tier note
- [ ] No "Add" button anywhere in the voice rows (the pool is empty at the ceiling)
- [ ] A saved English/Chinese voice that was removed falls back to that language's default — never silence
- [ ] Report: `ROW: voice-trim DEVICE: <model>` + any language that still shows a repeat

### R13 poke lean (#409 + #434) — do not ask agents to flip ± again

- [ ] Poke **left** side of body → character tips **screen-left** (same side)
- [ ] Poke **right** → tips screen-right
- [ ] Head / torso / arm feel consistent with poke side (finger vs hips)

### R12 lighting (#408)

- [ ] All cast members look like the **same lighting / shader style** (no one much darker / flatter)

### Nonsense (#360 + #412 + #416 + #426 delete-UM)

- [ ] Companion does **not** ask to continue / resume last-time talk
- [ ] Spoken replies are not filler / surreal / opaque nonsense
- [ ] No spoken loading **UM** / thinking filler voice
- [ ] No double-speak of the same line

### Captions (#393 + #414 + #427 scroll-follow)

- [ ] Caption seals after speech idle — **no partial** line locked into history
- [ ] Full phase does **not** replay into chat history as a second caption dump
- [ ] Chat scrolls to live caption / newest talk

---

## Gate (`/gate/audio`)

- [ ] Sound test is loud and long
- [ ] Mic Allow works (or denied still continues)
- [ ] **Location Allow** appears on this same page
- [ ] Browser geo popup appears at most **once** here (not again at Start / chat enter)

## Select → chat

- [ ] Character / voice card tap speaks **one** voice (no dual overlap)
- [ ] Demo-phase chips include AI news / personal / secret / joke / poem / tip
- [ ] Tapping the **same** phase chip twice rotates content

## Dance / music / story (quick)

- [ ] Dance / music starts only **after** music is audible (#435)
- [ ] Sing/dance moves gated on audible bed (#435)
- [ ] “Play music” without picking → random bed; ask to choose → chips
- [ ] Story Mode feels distinct from chat; fairy tale chip works; longer/slower emotional tell (#436)

## Eyes (#433)

- [ ] Cast eye size looks stable (no huge/tiny flip across expressions)

## SFX (R1/R2 — no new deletes)

- [ ] Poke zone SFX match Want list ([`SFX_WANT_LIST.md`](./SFX_WANT_LIST.md))
- [ ] Want / Skip in `/sfx-gallery` still works

## Post–r254 Pixel train (historical — all merged, r263–r280)

Hard-refresh until live **`revision.txt`** ≥ **r2026-11-19.280**. Every PR in this section is already on `main`; tick these rows as phone verification of landed code, not as a merge queue. Old ladder: [`AGENT_FINISH_PIXEL_HANDOFF_2026-11-18.md`](./AGENT_FINISH_PIXEL_HANDOFF_2026-11-18.md) (historical).

### After voice stack (#528 + #529)

- [ ] Card grid **▶** speaks on **yue / zh / ja / en**; male row sounds male on **default speakers**
- [ ] No robot+female double on first card tap

### After chat + music (#523 + #522)

- [ ] Interrupt mid-reply → TTS stops; **new topic** does not false-wipe unrelated memory
- [ ] End a sing/dance/listen session → ask for generic 「播音樂」→ bed plays (mixer not dead)

### After music allowlist + catalog (#540 + #541)

- [ ] Owner-resources **Music** tab: **MV069+** rows preview/play (Mixkit CDN or shipped mp3)
- [ ] Performance listen uses **allowlisted MV** only — ad-hoc Mixkit genre rows do not hijack 「播爵士」
- [ ] Hash routes work: `#performance` · `#mixkit-streams` · `#voice-catalog` · `#idle`
- [ ] CC0 / bed mp3 rows under `amoji-public-serve/audio/` audibly scrub in picker

### After idle/poke 採用 (#543)

- [ ] Export **採用** on idle rail #5 / #10 in picker → same rails enabled in chat idle rotation
- [ ] Poke CMA **Want** rows still match `SFX_WANT_LIST.md` on device
- [ ] `ownerCalmIdleClip` honors pin without Quaternius remap on refresh

### Streamed music bed (#574 · `.298` — merged 2026-11-24 and live since; rows still un-ticked)

The curated Jamendo catalog is now wired into playback instead of shipping dark.
It is local data, so the bed needs no key and no pre-downloaded file — but it is
still **streamed**, which is exactly where mobile autoplay policy differs from desktop.

- [ ] `ROW: music-stream DEVICE: <model>` — ask 「播音樂」 on the phone. A catalog track starts
      and keeps playing; it does **not** silently fail or fall back to a dead mixer
- [ ] If the browser blocks autoplay, the **first tap** on the page is enough to start the bed;
      a second request must not require a *third* tap
- [ ] Settings → background-sound mute (`amoji.bgm-mute.v1`) silences the streamed bed, and the
      character's spoken lines stay audible (music off, voice on)
- [ ] Ask for a specific style (e.g. 「播爵士」) — the curated track for that style plays, and the
      artist credit is visible rather than blank
- [ ] Background the tab mid-track, return after ~30s → bed resumes instead of dying silently
- [ ] Airplane mode → request music: it fails visibly/degrades, it does not hang the chat

### Optional docs tail (#531)

- [ ] [`OWNER_RESOURCE_LIBRARY.md`](./OWNER_RESOURCE_LIBRARY.md) claims match live Pages URLs (no 404 stub)

### J-090 model prefetch (startup, `r2026-12-10.410`)

Cold-start of `/chat/` spends most of its wait downloading one VRM (11–25 MB).
The selection board now warms **only the character he is about to open**. No
agent has a phone, so nothing here is device-verified.

- [ ] **Cold default:** clear site data, open `/select/`, stay ~2 s, press START — does the
      chat room's character appear faster than before? Report
      `ROW: prefetch-default DEVICE: <model>` + faster / same / slower, and roughly how long
- [ ] **Tap:** tap a character card, then press START quickly — does that character come up
      faster than a card he did **not** tap? `ROW: prefetch-tap DEVICE: <model>`
- [ ] **Dwell:** rest a finger / pointer on a card for ~1 s **without** tapping, then watch the
      phone's network or a devtools Network tab — its `.vrm` starts downloading.
      `ROW: prefetch-dwell DEVICE: <model>` + started / not started
- [ ] **Mobile data respect:** with Save-Data on, or on 2G, no model is prefetched; only the
      character he actually opens still loads. `ROW: prefetch-gate DEVICE: <model>`
- [ ] **No regression:** with the prefetch cancelled (leave the card) or offline, chat still
      opens through the normal loader, with the same failure message as before

---

## Agent pre-checks (2026-11-22 HKT — corrected 2026-12-09 HKT)

| Check | Result |
| --- | --- |
| `main` tip | **r2026-12-08.391** (`verify:live` must match). This row said **r2026-11-24.297** until 2026-12-08, then **r2026-12-08.390** until 2026-12-09; those values are historical, not a check — the first was stale by more than two weeks. |
| Live revision | **r2026-12-08.391** — `revision.txt` fetched 2026-12-09 13:36 HKT; must match the splash footer and the chat-room stamp |
| Verified by | **The owner's phone, and nothing else.** No agent on this machine has an iPhone or Safari; CI green and `verify:live` prove only that the build is live, never that a row passes. |
| Newest round | r2026-12-08.391: #745 #746 — rows **R20–R23** above (the `.390` round, #736 #731 #737 #738 #739 #740 #741, is rows **R16–R19**, still awaiting a phone) |
| Landed train | r281 #557 · r282 #560 · r283 #558 · r284 #561 · r285 #564 #563 #565 · r286 #562 · r287 #568 #569 #570 #566 #567 · r288 #571 · r291 #582 · r294 #579 #581 #580 |
| Closed in r285–r288 | all-language voice buttons · card greet on tap · poke lean/sound/interrupt · singing mouth + dancing beat · dance bounce sign |
| Outstanding (owner) | **R20–R23 (r2026-12-08.391)** · **R16–R19 (r2026-12-08.390)** · the five rows dated 2026-11-30 · r280 idle planted-vs-float · news · **R10–R13 not Done** |
| Open PRs | **#571 merged** · **#20 CosyVoice on Hold** (do not merge) |
| Superseded PRs | **#536 #537 #533** → #541 · **#524** → #543 · **#531** → #568 · **#539** → #569 · **#527** → #566 · **#526** → #567 |

---

## J-097 illustrated cards for 47-87 (`r2026-12-11.417`)

Owner 2026-12-11: *"Install the illustrated Amoji select cards for characters 47 through 87."* 41 portraits are now in `apps/web/public/thumbs/bighead/`. Cards 1–46 were not touched. Three cards (59, 62, 87) were redone and the new art is what shipped.

- [ ] Open the character select board on the phone. Do characters **47–87 show illustrated portraits** — not the old placeholder/release stills?
- [ ] Scroll the whole grid: do all 41 new cards appear, with **no blank, broken, or duplicated** tile anywhere in 47–87?
- [ ] Check **1–46 are unchanged** — the old cards must still look exactly as before.
- [ ] Tap into a few of the new ones (especially **59, 62, 87**): does the bighead in the room match the illustrated card, and is it the **new** art rather than the previous version?
- [ ] Hard-refresh once if the old stills persist — a stale service-worker cache shows the previous bundle.

`ROW: cards-47-87 DEVICE: <model>` + one of:
`all-41-illustrated` / `some-blank` / `old-art` / `changed-1-46`

---

## J-096 subtitles lead the voice, and nothing is said twice (`r2026-12-11.416`)

Owner 2026-12-11: *"The character sometimes will repeat the news or repeat the talk."* and *"Sometimes there are no chat history showing while talking or after talking … the speech should sync with the chat history. Like a caption of movie."*

Now the clause she is on is painted **before** the audio arrives, the subtitle is not wiped between sentences, and a line that already sounded cannot be re-woken a beat later.

- [ ] Ask for a **long** answer (news or a story) and watch while she talks. Is the text on screen **while** she is speaking, line by line, like movie subtitles — not blank, and not arriving all at once at the end?
- [ ] Does the text stay up between her sentences (no blink/blank gap), and does the **full** reply appear in the chat history after she finishes — beginning included, not just the last part?
- [ ] Listen for a **repeat**: is any sentence spoken twice from the start, especially right after a poke / a mic turn / a tap near the end of a line?
- [ ] Tap somewhere during her speech (the gesture-replay rescue): if the line had really gone silent it must still replay; if it was audible it must **not** play a second copy.

`ROW: caption-sync-repeat DEVICE: <model>` + one of:
`subtitles-in-sync` / `text-missing` / `text-late` / `repeats`

---

## J-092 sound notice tells the truth (`r2026-12-10.412`)

The in-room 「sound not confirmed」 banner used to claim the browser was muting her
even when her voice and the speakers worked. The copy no longer names a cause, and a
real audible line now retires the banner by itself.

- [ ] **Enter the room without the sound check** (answer the door with "I cannot hear
      it" / skip the test), then let her say **one line**. Does the banner clear itself
      once you hear her?

      `ROW: sound-notice-honest DEVICE: <model>` + one of:
      `clears-itself` / `still-stuck` / `never-shown` / `wrong-cause-claim`
- [ ] If it stays: quote the exact banner text you still see. It must **not** say the
      browser is muting her / 「瀏覽器會鎖住佢把聲」 in any language.

---

## J-095 rail 10 is the idle default (`r2026-12-11.415`)

Owner 2026-12-10: *"Please use the idle pose 10 for now. The existing idle pose move too much and very annoying."* The normal idle default is now rail **10** (`IdleRpmFStanding001`, the calm relaxed stand) instead of rail 26, and a **returning** device's stored pin to the old default is moved once so he actually sees the change.

- [ ] Open the room and let her idle for ~30 seconds **without touching anything**. Does she mostly stand calmly — clearly less busy than before?
- [ ] Does she still breathe / sway a little (not frozen stiff)? `too-static` is a valid answer.
- [ ] If she still moves too much: say so — the remaining motion would then come from the separate procedural offset layer, not the clip, and that has to be calmed next.

`ROW: idle-10-calm DEVICE: <model>` + one of:
`calmer` / `same-as-before` / `too-static` / `still-annoying`

---

## J-093 one audio notice, and it clears (`r2026-12-11.413`)

The room could show **several** "voice not on" notices at once — the iPhone speaker
gate sat outside the one-notice arbitration — and the speaker gate could stay up
while her voice was actually working, because nothing retired it on a real playback
start. Both are fixed; this row is the phone verdict.

- [ ] **Enter the room without the sound check** and watch the bottom of the room:
      how many audio notices are visible at once? Then let her say **one line** through
      the speaker: does the "voice not on" notice disappear once she actually speaks?
      It must not come back while she keeps talking.

      `ROW: one-audio-notice DEVICE: <model>` + one of:
      `one-then-clears` / `still-several` / `stuck` / `none-shown`
- [ ] If several remain: quote each notice's text (or screenshot the dock). If the
      "voice not on" one stays after you hear her, note whether tapping it clears it.



---

## J-094 breast bounce is quick, settles at once, never swings backward (`r2026-12-11.414`)

The poke used to be a **signed** spring: it pushed outward for half of every cycle and
swung **backward past rest** for the other half, and J-046's bigger peaks and lighter
damping left a long visible tail. It is now a **forward-only** decaying envelope — it
can only push outward and return to rest, and it is imperceptible after about 0.8 s
(normal tap) / 1.2 s (soft breast poke).

- [ ] **Poke her chest once** (single tap, female model). Does it bounce **quickly and
      settle almost at once** — and does it ever swing **backward** past rest?

      `ROW: chest-bounce-quick DEVICE: <model>` + one of:
      `faster-no-backward` / `still-slow` / `still-backward` / `too-dead`
- [ ] If it still swings back: say whether it happens **on the poke** or while she is
      **just idling / breathing**. The authored bust spring still supplies idle sway;
      this row only owns the poke.

---

## J-135 right poke rail: his numbers `2, 4, 5, 7, 9, 11, 12` and no `VXX` column (`r2026-12-13.449`)

> **J-137 note (J-139):** the `.446` build this row first shipped compacted the survivors to `1…11`.
> J-137 **reverted that renumbering at his request**, so `1…11` is history and not something to
> check — the renumber was reverted, and **only the numbering** moved back; every deletion this row
> describes still stands. His two rulings, verbatim, the second one settling the first:
> 「keep the voice number I selected, delete the one I say delete, and no need gap. add new ones
> follow the biggest number」 — then, asked whether the survivors should compress or keep their
> numbers, 「Stable: #2 stays #2, deleted slots left empty」. The number check is the **J-137** row
> above (`ROW: poke-rail-numbers`).

The right poke rail on `/chat` now shows exactly the voices he kept **on the numbers he kept** —
`2, 4, 5, 7, 9, 11, 12` — with the library voices appended right after the highest one
(`13, 14, 15`, and `16` on a male character). Old `3` / `6` / `8` / `10` (`huh` / `argh` / `ouch` /
`ha`) and the duplicate `V1…V16` strip are gone. The deletion had never shipped before this row —
it was not a stale bundle. `.448` also removed those deleted takes from the **start-board reaction
row** (`/select`, and `/change`) and from `/sfx-gallery`, where they could still be auditioned
after the rail was pruned. An earlier `.446` build shrank the survivors to `1…11`; `.449` restores
his own numbers, so **the numbers on his screen are the numbers he named**.

- [ ] **Open `/chat` and look at the right poke rail.** Count the chips. Does it show
      **`2, 4, 5, 7, 9, 11, 12` then the new ones after 12** (no `3`, `6`, `8`, `10`, no `V`
      column anywhere on the right), and does one tap still play the voice?

      `ROW: poke-rail-prune DEVICE: <model>` + one of:
      `numbers-2-4-5-7-9-11-12-and-plays` / `still-shows-deleted` / `V-column-still-there` / `nothing-plays`
- [ ] If his saved voice was one of the deleted ones, is the rail showing **no selection**
      (or the default `oh`), never a dead chip? Say which chip looks selected.
- [ ] **Open `/select` (the startup board) and scroll the reaction row.** Is there any card
      for `huh` / `argh` / `ouch` / `ha` that he deleted, or can any of those still be tapped
      and heard? Then open `/sfx-gallery` and search the same four families.

      `ROW: poke-rail-prune` + `select-board-clean` / `select-board-still-has-deleted` / `gallery-still-has-deleted`

**Read this before judging:** a phone that has been open since an older build still holds that
bundle, and the app shows an amber **Refresh** (`live r2026-12-13.449 (yours r2026-12-13.448)`)
until it is tapped. A report of "still not deleted" from a stale bundle is not a code report.

## J-126 her mouth moves only while she is actually talking (`r2026-12-13.450`)

Owner 2026-12-13: *"the mouth move should sync with the caption and voice talking. never
mouth open if no voice talking. can mouth open for poke voice."*

Her jaw used to follow the **reply text** (the line was known, so the mouth ran for a
guessed length) instead of the **sound**. Now it opens from the same "this audio is
playing now" callback that paints the caption, and it snaps fully shut the frame that
audio ends, is cut, pauses, or the tab hides. A poke clip that really plays moves it;
a mute/absent poke clip does not.

- [ ] Say nothing and just watch her for **20 seconds**. Is her mouth **completely shut**
      the whole time — no drifting, no half-open rest, no slow yawn?
- [ ] Ask for a long answer. Does the mouth **move only while you hear her voice**, and
      stop the instant the voice stops — including the little pause between sentences?
- [ ] Watch the **caption** and the mouth together: do they agree on **when** she is
      talking (the mouth must never move while the caption is idle/empty)?
- [ ] Turn the phone's **silent switch on** / mute it, then send a message. The text
      appears and no sound plays — is the mouth **shut** the whole time?
- [ ] **Poke** her where a poke voice is configured: does the mouth move for that short
      poke voice? Then poke with **poke SFX muted** in settings: mouth stays shut.
- [ ] Poke her **while she is in the middle of a sentence**, then switch to another
      character mid-line. Does the mouth ever stay parked open after the cut?

      `ROW: mouth-sync DEVICE: <model>` + one of:
      `mouth-only-with-voice` / `still-flaps-silent` / `parks-open` / `poke-no-mouth`

## J-117 the cast rail keeps scrolling, slows down and stops (r2026-12-13.451)

Owner 2026-12-13: *"for the character selection page, for all the cards, it stop right away
when I scrolling, please make it keep scrolling and slow down and stop ... and you can
scrool again."* The rail now coasts after the finger lifts, eases out and snaps to one card;
touching it mid-glide catches it without a jump; a tap still selects and greets.

- [ ] On `/select`, flick the character rail hard. Does it **keep moving after your finger
      lifts**, slow down and stop on one card?
- [ ] While it is coasting, put your finger down again. Does it **catch** (no jump, no
      double-speed scoot), and can you flick it again from there?
- [ ] Tap a card without dragging. Does it select and greet as before?

      `ROW: cast-scroll DEVICE: <model>` + one of:
      `glides-and-stops` / `still-stops-dead` / `jumps-on-grab` / `tap-broken`

## J-114 / J-115 / J-116 — chat chrome (`r2026-12-13.455`)

Owner 2026-12-13, verbatim:

> J-114: 「the speaker icon on the top right is already a mute button, why add a extra one on the bottom right? I prefer use the one on the top right is good enough」
>
> J-115: 「the top left corner of chat room, there is a thumnail of the character, please update teh thumnail using the character card, crop the big face area of each character card image. exisiting is 3D model which looks bad.」
>
> J-116: 「the character selection page, the back on top and confirm button on bottom, both are very important buttons, please unify the style of these important button, use a more detail graphic designed button and in colored button with shading and proper icon. and add press down effect when press on it. so do all important confirm button, exist button , close pop up button. etc.」

### ROW: one-mute-button

- [ ] Open `/chat`. There is **one** audio-off control: the speaker/Mute button at the **top right**. The old bottom-right speaker beside the composer is gone.
- [ ] Tap the top-right Mute. Her voice stops (captions/text stay), and SFX/music/ambient are silent.
- [ ] Tap it again. Her next line is audible again.
- [ ] Settings → **Voice replies** still turns only her voice off/on, independent of Mute.
- [ ] Report: `ROW: one-mute-button DEVICE: <model>` + one of `all-good` / `bottom-control-still-there` / `top-right-does-not-mute` / `voice-still-audible`

### ROW: card-face-thumbnail

- [ ] Open `/chat` with your current character. The **top-left name plate** shows a cropped **card-art face** — not a 3D head, not just hair, not a black box.
- [ ] Pick a tall card (e.g. Mob Student Glasses) and a square/older card. Both read as a face crop, not a stretched or empty circle.
- [ ] If an image fails to load, the plate shows the character's initial, never a broken-image box.
- [ ] Report: `ROW: card-face-thumbnail DEVICE: <model>` + one of `all-good` / `still-3d-looking` / `face-cropped` / `no-image-box`

### ROW: important-buttons

- [ ] `Back` (top-left of the select board), `START` / `Change` (bottom), and every popup Close (Settings, Report, Mini-game picker, crisis popup, Wardrobe) look like the **same** coloured button: icon + shading.
- [ ] Press and hold Back, START and a popup Close. Each visibly **presses down** (sinks, inset shadow) — not only a colour change.
- [ ] Keyboard focus shows a visible ring on those buttons.
- [ ] With reduced motion enabled on the phone, the press is still visible but does not animate.
- [ ] Report: `ROW: important-buttons DEVICE: <model>` + one of `all-good` / `back-not-styled` / `confirm-not-styled` / `popup-close-not-styled` / `no-press-effect`

---

## J-123 eyes open by default — narrow only for a genuine big laugh (`r2026-12-13.456`)

Every VRoid rig's `Joy` / `Fun` preset is one morph that carries the smile **and the
eyelid squint**, and the resting face sat on `Fun` ~0.2, so the whole cast read as
half-lidded. Smiles now drive the rig's own mouth + brow morphs; the eyelid channels stay
at 0. The authored squint returns only while a real poke-laugh envelope is above 0.55.
Blinking is unchanged and still fires on its own timer.

- [ ] **Let her idle with no message, then send a happy line.** Are her eyes **fully
      open** at rest and while she smiles (no permanent half-lids)? Then **poke/tickle her
      into a real laugh** — do the eyes narrow only during that laugh, and open again?

      `ROW: eyes-open-smile DEVICE: <model>` + one of:
      `open-at-rest-and-smiling` / `still-half-at-rest` / `squints-on-every-smile` / `no-laugh-squint`
- [ ] **Watch her for ~30 seconds without touching anything.** Does she still **blink
      normally** (full close → open) while smiling/idle?

      `ROW: eyes-open-smile` + `blinks-yes` / `blinks-no`
- [ ] While she is smiling, is the **mouth still smiling** and the brows moving (the fix
      must not have flattened the face to neutral)?

      `ROW: eyes-open-smile` + `face-still-expressive` / `smile-gone`

---

## J-129 badge 124 glasses lenses fully clear (`r2026-12-13.456`)

Character **124** (`a289-mobstudentglasses`) shipped a translucent lens film over his eyes.
The lens material is now opacity 0 + no depth write; the frames keep their shading.

- [ ] **Select character 124 and look at his face straight on, then from a slight angle.**
      Are his **eyes fully visible** through the lenses, with the **frames still visible**
      (he still looks like he is wearing glasses)?

      `ROW: glasses-124-clear DEVICE: <model>` + one of:
      `eyes-clear-frames-visible` / `still-filmed` / `frames-gone` / `z-fight-or-dark-patch`
- [ ] If any dark/black patch remains over the eyes, say whether it appears **only when
      the head turns** (z-fight) or **all the time** (texture/material), and include a
      screenshot if possible.

---

## J-127 Cantonese female voice 1 only, and J-133 a song ask plays a different song (`r2026-12-13.458`)

He ruled Cantonese female voice 2 out of default use — 「cantonese female voice 2 is sound too
old, better not use it. keep it in library. we only use cantonese female voice 1 for now.」 —
and he asked a character for 「第二首歌」 and was told she cannot sing. Both are fixed:
Cantonese women now speak **voice 1** (voice 2 stays in Settings if he ever wants her), and a
song ask in Cantonese / Mandarin / English / Japanese goes to the player, with a **different**
song on the second ask.

- [ ] **Open a Cantonese female character and let her talk.** Does she sound the **calmer** of the
      two Cantonese women (voice 1, HiuMaan) — never the brighter/older-sounding one? Then open
      Settings → voices → Cantonese: is **voice 2 still listed** there (kept in the library, not
      deleted)?

      `ROW: canto-female-one DEVICE: <model>` + one of:
      `voice1-and-voice2-still-listed` / `still-hear-voice2` / `voice2-missing-from-settings` / `broken`
- [ ] **Ask for a song, then ask for a second one.** Say 「唱首歌」 and then 「首歌可唔可以唱第二首歌」.
      Did the second request play **something different** (a different song / a different number),
      and was she **never** told she cannot sing or can only chat?

      `ROW: sing-request DEVICE: <model>` + one of:
      `second-was-different` / `same-song-again` / `still-refused` / `nothing-played`
- [ ] Same test in Mandarin / English / Japanese if that is the language he is using
      (`唱多首歌`, `sing another song`, `もう一曲`). Any refusal wording, copy it exactly.

      `ROW: sing-request` + `yue-ok` / `zh-ok` / `en-ok` / `ja-ok` / `refused:<the words>`

---

## J-138 iPhone mic stays open: five sentences in a row, no tap (`r2026-12-13.459`)

The held iPhone microphone now has **one owner** and only arms when its level graph is really
running. A platform hiccup (`track-ended` — a route change, an interruption, the screen locking)
restarts the session **by itself, twice**, instead of latching always-on off for the whole load;
every off path gives the capture slot back, so the next attempt is not refused `busy`; and the
level meter no longer creates its own iOS-suspended `AudioContext` (a lit orb that heard
nothing). What is left to prove is WebKit's behaviour on his handset.

- [ ] **Open `/chat` on the iPhone without pressing the mic** (accept the amber **Refresh**
      first if it appears). Say one sentence — do the words appear? Then say **five sentences
      in a row**, pausing naturally between them, and let her answer each one. **Do not press
      the mic** between sentences.

      `ROW: iphone-mic-stable DEVICE: <model> / iOS <version>` + one of:
      `all-good` / `stops-after-one` / `stops-while-she-talks` / `needs-tap-each-time` / `silent`
- [ ] Does it survive **her replies** — i.e. after she finishes talking, can he speak again
      without a press?

      `ROW: iphone-mic-stable` + `survives-her-replies` / `stops-when-she-speaks`
- [ ] If it does stop, does the orb go **dark** (never a lit orb over a mic that cannot hear),
      and does the next tap bring the mic back **without reloading the page**?

      `ROW: iphone-mic-stable` + `dark-then-tap-recovers` / `stays-lit-and-deaf` / `needs-reload`
- [ ] If it still fails, send the room's mic trace line (`always-on:track-ended`,
      `always-on:restart`, `always-on:closed`, `graph-suspended`) so the cause is named
      rather than guessed.

### ROW: whisper-silence-honest
**Job:** J-145 · Whisper silence / live captions (`r2026-12-13.462`)
- [ ] Sit quiet for 3 s with the mic live — does a fabricated 「字幕志愿者 / 感谢观看 / 有說話嗎?」 line appear? It must not; a calm "I didn't catch that" (or nothing) is fine.
- [ ] Speak one clear sentence — do the words appear, and does the mic trace show a non-zero `peak:`?
- [ ] Long-press / screenshot the mic trace after a quiet turn — does it carry `peak:` (and preferably `voiced:`) so you can tell silent vs hallucinated without guessing?
- [ ] Report: `ROW: whisper-silence-honest DEVICE: <model>` + one of `all-good` / `fake-credits-shown` / `miss-missing` / `peak-zero-when-spoke` / `peak-missing` / `still-word-by-word-impossible`

### ROW: live-caption

**Job:** J-145 · what live words are actually possible on his handset (`r2026-12-13.462`)

The honest limit, said before he tests it: **iOS cannot run a continuous speech recogniser for a chat session** — Safari will not grant interim `SpeechRecognition` to this room. What ships is the J-101 provisional **clause-level** cut (words arrive in pieces while he speaks), which is the maximum that survives on iOS. PC Chrome still gets true interim recognition. This row finds out whether pieces are enough for him, or whether he is still expecting the PC behaviour on the phone.

- [ ] On the iPhone, speak a sentence of about 8–10 words **without pressing the mic**. Do words appear **while you are still speaking**, or only after you stop?
- [ ] Is the arrival fast enough to read, or does it lag far enough behind that it feels broken?
- [ ] Does a provisional line ever get **replaced** by a different sentence once it settles — and does that matter to him?
- [ ] On PC Chrome (same build), do the words stream continuously while speaking?
- [ ] Report: `ROW: live-caption DEVICE: <model>` + one of `pieces-are-enough` / `pieces-too-late` / `only-after-i-stop` / `wrong-then-corrected` / `pc-streams-phone-does-not` / `need-word-by-word-anyway`

## J-110 every character has one ordinary Japanese name (`r2026-12-13.454`)

Owner 2026-12-13, verbatim:

> 「please give each character a new name, keep the existing name in the backend system for future reference only, for front end, please make each person a new japanese name. each person one new japanese name. typical general japanese name. no famous artist or singer or celebrites names, no political sensitive names.」

190 characters have a name now (124 female, 66 male), from a table keyed by character **id**, so the roster's own `name` field is untouched and still there for reference. **He has approved neither the table nor the display format**, so this row is a sign-off as much as a smoke check. The full list he can read is `docs/CAST_JAPANESE_NAMES.md` (badge · id · gender · old name · kanji · kana · romaji).

- [ ] Open `/select` and scroll the cards. Does every card show a **Japanese name** — no `AmamiV05` / `ShinOjisan` / `a107-…` asset names anywhere?
- [ ] Open one character in `/chat`. Do the top-left plate, the spoken self-introduction and the `/cast` gallery use **the same name** for that character?
- [ ] Two different cards must never share a name (no surname appears more than twice in the whole cast; no given name is reused).
- [ ] Any name he does **not** want: report the badge number — a name is a one-line table edit.
- [ ] Format: does he want the full name (佐藤 春香), given only (春香), or romaji (Haruka Sato)? One line changes all of them.
- [ ] Report: `ROW: cast-japanese-names DEVICE: <model>` + one of `names-read-right` / `still-asset-name` / `two-same-name` / `not-japanese` / `change-badge-<n>-to-<name>` / `want-given-only` / `want-romaji`

## J-118 every rig opens with the face and head in the same standard spot (`r2026-12-13.460`)

Owner 2026-12-13, verbatim:

> 「characters update: 1. 88 is a male, not female. 2. delete 89. 3. some characters are too tall, and their head always out of the screen. please make all character start up at the chart room, face and head center and middle in the standard location, make a head face location standard location in the chat room and every character face start at this location spot. 4. change the poke voice of male characters.」

Items 1 and 2 shipped before this row (badge 88 was already male in the roster; **J-119** retired badge 89 on `main` with the same mechanism, so this lane dropped its copy of that hunk). Items **3** (framing) and **4** (the male poke voice) are what this row owns.

The room now measures each rig on load (crown, head bone, height) and solves the camera so the **face centre lands at the same screen fraction for every character** — `HOME_FACE_ANCHOR_NDC_Y = 0.3`. Measured head share: 20.6 %–26.0 % of frame height, from the shortest rig (1.14 m) to the giant (3.21 m).

- [ ] Open `/chat` with the **default character** and note where her face sits. Then **Change** to the **shortest** card, then the **tallest**, then the **giant** (a396 SwagRazor, 3.21 m). Does the face sit in the **same place** every time — never above the top edge, never a distant speck?
- [ ] Is there air above the crown (no clipping at the top of the screen)?
- [ ] Drag to look up. Does the camera still reach its ceiling — did the new home position break the pan limit (J-105)?
- [ ] Report: `ROW: character-head-anchor DEVICE: <model>` + one of `same-spot-every-rig` / `giant-still-off-screen` / `short-too-low` / `head-clipped` / `pan-capped-early`

### ROW: male-poke-voice

- [ ] Open a **male** character (e.g. **88 AmanoEririn** or **98 Ethan**) and poke him. Does he answer in a **male** line — never 「嘻嘻，好痕呀」 / 「ふふ、くすぐったい」 / "Hehe, that tickles."?
- [ ] Poke a **female** character. Is her line unchanged (the fix must not have swapped the banks)?
- [ ] Are the **recorded** poke clips still the ones for that character's gender (not just the words)?
- [ ] Report: `ROW: male-poke-voice DEVICE: <model>` + one of `male-line-and-clip` / `still-giggles` / `female-changed` / `wrong-clip` / `no-poke-line`

### ROW: male-poke-voice-v2

`r2026-12-13.463` — J-125 recovered. The words were fixed at J-118; this row is about **how the man sounds**. Two asks in his own words: 「the male poke voice is now super ugly, please find me new ones and let me select」.

What changed: a man's poke is now spoken with **no pitch lift at all** (it used to be +0.2126, ~3.4 semitones up, which is what `edge-cast.ts` says "reads as female" on WanLung). The fix also covers the line's **own** words — "Whoa, that tickles. Hold on." previously lifted itself +0.2025 even with no emotion hint, because `speak()` reads the words; that is now suppressed for a male poke line.

- [ ] Poke a **male** character several times (badge **88 AmanoEririn**, **98 Ethan**, or any male) and listen. Does he sound like a **man speaking naturally** — no strained, bright, "pinched" register, no chipmunk lift?
- [ ] Poke him **enough times to hear every line** (there are 7 per language, so ~8 pokes). **One specific bad one to listen for:** the English line starting **"Whoa, that tickles."** — that line used to lift itself +0.20 pitch even after the first fix. Does it now sound level with the others?
- [ ] Poke a **female** character. Is she **unchanged** (she keeps the surprised reaction on purpose)?
- [ ] **To pick a different man:** open **Settings → her voice** and tap the **male** chips — each one pins *and* speaks that speaker in one tap. On Cantonese that is **#3 WanLung** (the only free male Cantonese speaker there is). Mandarin #4–#6, Japanese #2, English #4–#6 are also available and are real men, but they will **mispronounce a Cantonese line**, so only judge them in their own language.
- [ ] Do you want a different number kept? Name it (`keep #3`, `use MP6`) — the change is one line.
- [ ] Report: `ROW: male-poke-voice-v2 DEVICE: <model>` + one of `natural-now` / `still-pinched` / `one-line-still-bright` / `female-changed` / `keep-<number>` / `want-paid-canto-male`


### J-147 / J-152 — Interrupt her, then say 「繼續」 (voice only — no continue button)

Owner correction 2026-12-15: continue must fire when **you speak** 「繼續」 / keep going / resume the song to her — **not** by a continue chip/button. The chip shipped in J-147 was removed in J-152.

- [ ] Let her answer something long. While she is **talking**, start speaking — she should stop **at once**, not finish her sentence.
- [ ] Ask her something else entirely. Answer it. Nothing odd should happen.
- [ ] Now say **「繼續」** / 「繼續講」 / 「講返落去」 (or `continue` / `keep going`). She should carry on with the **stopped** answer, starting a moment **before** where she was cut — you should hear the beginning of the sentence she was in the middle of, not a fragment.
- [ ] Confirm it resumes **once only** — say 「繼續」 a second time and nothing should replay.
- [ ] Start a song, interrupt it partway, then say **「繼續播」** / 「唱返落去」 / `resume the music`. It must resume at roughly the **same point** (a couple of seconds earlier at most), **not** from the top.
- [ ] Confirm there is **no continue chip/button** above the mic or on the interrupted message — voice is the only continue path.
- [ ] Report: `ROW: interrupt-resume DEVICE: <model>` + one of: `stops-instantly` / `keeps-talking-too-long` / `resumes-before-cut` / `resumes-too-early` / `resumes-from-start` / `song-resumes-in-place` / `song-restarts` / `continues-twice` / `chip-still-visible` / `voice-continue-ok` / `resumes-wrong-character`
- [ ] Tell me if **2.5 seconds** of music rewind is right, or if the phrase needs longer (`rewind-1s` / `rewind-5s`). It is one constant.

## J-197 repeated transcript collapse, miss-hint scope, PCM clip fix (`r2026-12-21.517`)

Owner Pixel, 2026-12-21 21:00 HKT (iPhone, live `.512`):
`stt:rejected-degenerate-repetition · unit:你身高是多少你身高是多少你身高是多少 · ms:13570 · peak:1.000 · voiced:40/133 · pcm:script`
then the app kept showing 「聽唔到你講咩 — 再講一次？」.

- [ ] Amber Refresh to `r2026-12-21.517` on iPhone Safari/Chrome.
- [ ] Ask in Cantonese 「你身高是多少」 once. The caption must show the raw Cantonese line once (e.g. 「你身高是多少」), never Mandarin, never rejected, and she must answer from the character profile (fictional height), not with the retry hint.
- [ ] If a transcription genuinely fails / is empty, the hint 「聽唔到你講咩 — 再講一次？」 may show briefly for that turn only. It must clear by itself within ~6 s, and must clear immediately on the next mic tap, the next successful caption/submit, a character switch, or a history wipe.
- [ ] Check the mic diag line after the question: `peak:` should be below 1.000 (no clipping) on `pcm:script` or `pcm:worklet`; `ms:` should be a normal utterance length, not a 13 s mostly-silent tail.
- [ ] Report: `ROW: stt-repeat-misshint DEVICE: <iPhone Safari/Chrome>` + one of `repeat-collapsed-answered` / `still-rejected` / `mandarin-twist` / `hint-stuck` / `peak-still-1` / `wrong-answer`.

## J-220 numbered listen tracks play their own Mixkit audio (`r2026-12-25.536`)

Owner 2026-12-25, verbatim:

> `Mixkit 封鎖咗原本嗰段 preview（403），改播內置嘅「Jay」。`

Mixkit's old `/music/preview/mixkit-<slug>-<id>.mp3` URLs answer 403; its current CDN path `/music/<id>/<id>.mp3` answers 200 `audio/mpeg`. All catalog/vault URLs now use the current path, and numbered listen rows **4–7** play the owner's picked track again instead of substituting the bundled "Jay" bed or showing the 403 note.

- [ ] Amber Refresh to `r2026-12-25.536` on iPhone Safari (and PC Chrome).
- [ ] Open the music rail (≡) and tap **4 (Pop Track 01)**, then **5 (Synth Pop)**, **6 (Happy Home)**, **7 (I Can Hear Your Heartbeat)**.
- [ ] Each tap must start **that row's own Mixkit track**, clearly audible; rows 4–7 must carry **no** ⚑, no 「Mixkit 封鎖咗…改播內置嘅「Jay」」 notice, and no aria suffix about a substituted bed.
- [ ] Check the chip/picker title still matches the track you hear; dance rows **8–18** still say dance only with no music.
- [ ] Report: `ROW: mixkit-listen-urls DEVICE: <model>` + `original-plays` / `still-jay` / `no-sound` / `still-403`.


## J-221 songs and music play audibly and rotate every button press (`r2026-12-26.537`)

Owner 2026-12-26, verbatim:

> `Actually all music and song cannot play now. No sound at all. And seems every time I press song button or music button    , ot always play the same song or music. Actually I want it play different music or song every time press it`

J-195's ambient background-sound switch (default OFF) was gating all library playback; explicit songs/music/piano/duet are now foreground and always audible, while ambient scene beds stay OFF by default. Song/music button taps rotate to a different track each press; a voice with one recording sings a fresh live ditty on the next tap.

- [ ] Amber Refresh to `r2026-12-26.537` on iPhone Safari (and PC Chrome); leave Settings → Background sound at its default OFF.
- [ ] Tap 「音樂」 / 「聽音樂」 / 「聽歌」 once: music must be clearly audible (not silent, not 0 volume).
- [ ] Tap 「唱首歌」 once: she must sing an audible song; tap it again (and again): each press must give a **different** song (male companion alternates recordings; female companion sings a fresh ditty after her single recording).
- [ ] Press 「音樂」 / 「聽音樂」 / 「聽歌」 repeatedly: each press must play a **different** music track, never the same track twice in a row; the now-playing title must change too.
- [ ] Confirm Settings → Background sound still keeps ambient scene sound / automatic background band quiet, and her spoken voice still works; confirm Mute All still silences songs/music.
- [ ] Report: `ROW: music-play-rotate DEVICE: <model>` + `sound-ok` / `still-silent` / `rotates` / `repeats-same` / `music-silent-only` / `song-silent-only`.

## J-223 every phase button rotates its question + answer and music/songs (`r2026-12-26.539`)

Owner 2026-12-26, verbatim:

> `For all the phase button. As I said before. Always Change the question and answer every time press it. It can loop ten to twenty type of questions and answer or music or song.`

Each phase chip now cycles 10–20 paired question + answer variants and loops cleanly; music/song chips cycle 10–20 asks/tracks/ditties.

- [ ] Amber Refresh to `r2026-12-26.539` on iPhone Safari (and PC Chrome).
- [ ] On the 「試吓佢識做咩」 rail, tap one library chip (e.g. 小貼士 / 冷知識 / 食譜 / 笑話 / 傾偈) 10+ times: each tap must show a **different user bubble question** and a **different answer that matches that question**; tap beyond 10 to confirm it loops instead of freezing.
- [ ] Tap a guided chip (伸展 / 瑜伽 / 功夫 / 太極 / 捉人 / 睇星星 / 小詩 / 故事) 10+ times: each tap must show a new ask and a new matching opening/answer, never two identical in a row.
- [ ] Tap 天氣 / 時間 10+ times: each ask changes (today / rain / outfit / forecast / local-time phrasing) and the answer changes accordingly.
- [ ] Tap music/song chips (聽歌 / 聽音樂 / 音樂 / 唱首歌 / 清唱 / 合唱 / 鋼琴 / 小提琴 / 跳舞) 10+ times: each ask changes and the audible track/song/ditty/piece rotates (no consecutive repeat; if her voice has one recording she sings fresh ditties after it).
- [ ] Record any chip + tap count that repeats or mismatches: `ROW: phase-rotation DEVICE: <model>` + `chip=<label> tap=<n> result=ok|repeat-question|repeat-answer|mismatch|stuck`.

## J-224 weather / location lookup with browser location granted (`r2026-12-26.540`, rule-16 rewrite)

Owner 2026-12-26, verbatim:

> 「未來幾日天氣預報點呀？」
> 岡本 麻由
> 「我仲未知你喺邊，請喺瀏覽器批准定位，或者去設定 齒輪 寫城市，再問天氣。」
> "Same old problem. It cannot detect the location even I have open the location."

Rule-16 seam rewrite: forecast horizons (「未來幾日」) are never treated as a city; the Permissions API `granted` state overrides a stale deny flag; cached place, Settings city and the /select gate's pre-warmed fix are reused in chat without re-asking; failed city geocode falls back to device/IP; the refusal only appears when no place genuinely exists.

- [ ] Amber Refresh to `r2026-12-26.540` on iPhone Safari (and PC Chrome).
- [ ] First grant browser location (either on the /select gate 「允許用位置」 or in browser settings), then enter chat as 岡本 麻由.
- [ ] Type (and/or voice) exactly `未來幾日天氣預報點呀？`: she must answer with the real multi-day forecast for the resolved place (city name first + upcoming days with temperatures/rain chance) — **never** 「我仲未知你喺邊 / 請喺瀏覽器批准定位」.
- [ ] Reload / re-enter chat (still granted): same question must answer immediately from the cached place / saved fix without another location prompt.
- [ ] Path A (gate): clear site data, tap 「允許用位置」 on /select (Allow), enter chat, ask the same question — the pre-warmed position must be reused without a second prompt.
- [ ] Path B (settings after deny): deny location once, then enable location for the site in browser settings, return to chat and ask the same question — it must answer instead of staying locked out.
- [ ] Path C (Settings city): Settings (gear) → set city e.g. `東京` / `Osaka`, save, ask the same question — answer must be for that city and persist across reloads.
- [ ] Path D (truly denied): block location for the site (and no Settings city) — she may say 「我仲未知你喺邊…」 with the actionable allow-location / Settings-city instructions; saving a city in Settings then fixes the next weather ask.
- [ ] PC Chrome + iPhone Safari: confirm forecast days match a real 7-day forecast (not today's temperature repeated).
- [ ] Report: `ROW: weather-location DEVICE: <model>` + `result=forecast-ok|still-unknown|wrong-city|no-forecast-days|settings-city-fail`.

## J-225 iPhone mic close latency — one explicit close model (`r2026-12-26.541`, rule-16 rewrite)

Owner 2026-12-27, verbatim (live iPhone diagnostic line, route `iPhone咪高風`):

> `mic#2 · tap→close 6994ms · rule:segment:spoke · ms:3369 · peak:1.000 · voiced:15/31 · pcm:worklet · sttWait:1056ms · route:iPhone咪高風`

The close cut now starts at the first confirmed quiet VAD frame (100 ms = two quiet ticks; was 500 ms), provisional `/stt` partials stop the moment the utterance enters closing (so the final upload no longer races them through the tail), and the always-on capture arms at chat entry instead of waiting for the 3D model (removing the invisible ~2.5 s `lead`). Tap-to-finish still commits immediately. The trace note now prints `lead` / `talk` / `tail` / `sttRtt` alongside `sttWait` so `tap→close` adds up.

- [ ] Amber Refresh to `r2026-12-26.541` on iPhone Safari (route `iPhone咪高風`).
- [ ] Enter the chat room and wait a moment (capture arms in parallel with the model), tap the mic once, speak one ordinary Cantonese sentence naturally, then stop speaking — do NOT tap again.
- [ ] The word caption must appear immediately while speaking; after you finish, the final caption and her spoken answer must start promptly (well under 2 s of post-speech silence, not the old ~2.3 s and not ~7 s tap→close).
- [ ] Read the new `mic#N` diagnostic line: it must contain `sttWait:…ms · lead:…ms · talk:…ms · tail:…ms · sttRtt:…ms`; verify `lead` is small (capture armed before the tap) and `tail` is not cut mid-word.
- [ ] Mid-sentence pause test: say a sentence with a short pause, then continue — it must stay ONE utterance (no split transcript, no missing first/last syllable).
- [ ] Tap-to-finish test: start speaking and tap the mic button while still talking — the sentence must cut immediately (no waiting the rest of the 1.2 s tail) and transcribe correctly, while always-on stays on.
- [ ] Quiet/no-speech test: stay silent after tapping — no invented transcript; echo of her own voice must not become a turn.
- [ ] Report: `ROW: mic-close DEVICE: <model>` + the new `mic#N` trace line + `result=fast-close|still-slow|cut-word|split-sentence|tap-finish-delayed`. **Merged ≠ Done.**

## J-226 Japanese reply in a Cantonese chat room is voiced in Japanese (`r2026-12-26.542`)

Owner 2026-12-27, verbatim:

> `I asked Japanese in Cantonese chat room: はじめましてよろしくお願いします。`
> `It reply my in Japanese but no voice out at all:`
> `岡本 麻由`
> `はじめまして`
> `よろしくお願いします！`

A reply's spoken language now follows the reply's own script: a reply containing Japanese kana is voiced in Japanese with the character's Japanese identity (`gtts tl=ja` → Edge `ja-JP-NanamiNeural` → OS `ja` synth), independent of the Cantonese room pin/tier; Japanese text is no longer run through Cantonese script/word shaping. English and Cantonese replies in the same room are unchanged.

- [ ] Amber Refresh to `r2026-12-26.542` on iPhone Safari (and PC Chrome).
- [ ] Open the **Cantonese** chat room as 岡本 麻由 and type exactly `はじめましてよろしくお願いします。` — the Japanese reply (「はじめまして よろしくお願いします！」) must appear in the bubble **and be spoken aloud in Japanese**; there must be no silent line and no failure plate.
- [ ] Preview/loading phase and captions: the wait bar/loading clip may play in Cantonese, then the Japanese reply caption and lip-sync must still run normally; at no point should the reply be dropped silently.
- [ ] Ask a second Japanese line in the same Cantonese room (e.g. `きょうはいい天気ですね`) — the reply must be spoken again in the same Japanese voice (one voice across turns; no random voice switch).
- [ ] Then send a normal Cantonese line in the same room (e.g. `我今日好開心呀`) — the reply must be spoken in Cantonese (no regression); an English reply (e.g. `Hello, how are you?`) still follows the room language.
- [ ] Report: `ROW: jp-voice DEVICE: <model>` + `spoken-ja` / `still-silent` / `wrong-voice` / `cut` / `same-voice-turns`. **Merged ≠ Done.**

## J-227 Music-rail notice never lingers or blocks the chat box (`r2026-12-26.543`)

Owner 2026-12-27, verbatim:

> `Mixkit 封鎖咗原本嗰段 preview（403），改播內置嘅「Jay」。`
> `This pop up won’t disappear and continue Blocking the chat box and cannot see the words.`

The rail notice is now an in-flow row below the music rail (never floating over the chat history), with a `pointer-events-none` container and an accessible × dismiss button; it auto-dismisses after 4 s, clears when a bed plays/stops or a new tap lands, and a runtime 403 fallback still names the stand-in bed briefly once it actually plays. Listen rows 4–7 still use their own Mixkit CDN URLs (`/music/<id>/<id>.mp3`, HTTP 200).

- [ ] Amber Refresh to `r2026-12-26.543` on iPhone Safari (and PC Chrome) — first confirm the tiny revision badge shows `.543` (a stale tab from an older bundle would still show the old permanent popup).
- [ ] Open the music rail and tap a **dance** row (8–18): the dance-only note appears **below** the rail, never over the chat history words; chat text stays visible and tappable; the note disappears on its own within ~4 s (or immediately on ×).
- [ ] Tap listen rows **4–7** (Pop Track 01 / Synth Pop / Happy Home / I Can Hear Your Heartbeat): each plays its own track; **no** permanent 「Mixkit 封鎖咗…改播內置「Jay」」 popup appears over the chat box.
- [ ] If a fallback does occur (e.g., offline/CDN block): the fallback note appears in flow below the rail, names the bed actually playing, auto-dismisses in ~4 s, and can be closed by tapping ×; it must not return by itself or block scrolling/tapping the chat history or composer.
- [ ] Send a normal chat message after any notice: chat history stays readable and the composer/mic remain usable; the notice never covers the words.
- [ ] Report: `ROW: music-notice DEVICE: <model>` + `result=in-flow-auto-dismiss|still-overlay|still-permanent|blocks-chat|fallback-note-ok`. **Merged ≠ Done.**

## J-228 No reply / stays still / mic deaf after a few replies / slow reply (`r2026-12-26.544`)

Owner 2026-12-28, verbatim:

> `It always has not reply at all. Just stay still or cannot detect my voice after around few reply. And the reply very slow.`

Two fixes in one: (1) the always-on VAD noise floor no longer learns from her own speaker bleed (frozen while she speaks / echo guard), and the echo guard restarts at the real audio start; (2) turn state resets per turn: only an in-flight duplicate is dropped, every busy turn is superseded, empty replies speak the not-working line instead of staying silent, and the close ledger starts a fresh timeline per utterance. Reply slowness from duplicate stale lanes / per-token re-renders is reduced.

- [ ] Amber Refresh to `r2026-12-26.544` on iPhone Safari (confirm the tiny revision badge shows `.544`).
- [ ] Auto/always-on voice mode: do **8–10 consecutive reply turns** with your normal speaking volume. After every reply (especially the 5th onward), speak again WITHOUT tapping the mic: the mic must detect your voice and she must reply every time (not "stay still", not "cannot detect my voice").
- [ ] After each reply, watch that she does not cut herself off / self-barge on her own speaker echo; if you talk over her, she still stops and answers.
- [ ] Let one turn time out (or simulate a failed reply / cut her mid-reply), then send the **same sentence again**: it must be accepted and answered (never silently dropped).
- [ ] Check reply speed: typical short question should start speaking noticeably sooner and stay smooth while streaming; no stale-turn double answer or old loading bar stuck.
- [ ] Check a silent/empty model reply still says the localized "not working — ask again or ask a new question" line aloud and on screen (never stays still).
- [ ] Report: `ROW: stall-after-few DEVICE: <model>` + turn count + `mic-deaf|stays-still|still-slow|self-barge|duplicate-stale|empty-silent|ok` + the `mic#N` trace line when available. **Merged ≠ Done.**

## J-229 All music and song not working (`r2026-12-28.545`)

Owner 2026-12-28, verbatim:

> `All music and song not working. Buy it works before. Long time ago.`

Rule-16 tap-to-sound model. Root causes: demo chips / pick chips / typed asks / offered sing-dance
called `beginShow` without `immediate: true`, so the bed started only via `whenSpeechIdle(startBed)`
6–10 s after the tap (outside the iOS gesture); on Apple touch `playClip` awaited `ac.resume()` +
`fetch`/`decodeAudioData` before play and `armClipFromElement` routed same-origin elements into a
suspended WebAudio graph (currentTime advances, silence); a failed Mixkit stream fell back to
another external CDN (Jamendo) before a bundled clip; `haltClip` assigned `src=''` (fetched the HTML
shell). Current Mixkit URLs (727/772/897/97) and all bundled `public/audio/**` files verified live /
non-silent — they were not the cause.

- [ ] Amber Refresh to `r2026-12-28.545` on iPhone Safari (PC Chrome too); confirm the tiny revision badge shows `.545`.
- [ ] Fresh load, tap each music/song demo phase chip: 「聽歌」/「播歌」/「唱歌」/「唱首歌」(and the English/ZH/JA equivalents) — each must play audible sound **immediately** (no long silent wait); the track intro appears as a text row, not a spoken pre-roll.
- [ ] From a fresh load open the music rail and tap sing rows 1–3, then listen rows 4–7 — every tap plays at once; tapping the same chip/row again plays a different track (rotation, never consecutive replay).
- [ ] Do one voice/mic turn or let her speak a reply, then immediately tap a music chip and a song chip — both must still sound (always-on mic must not silence music).
- [ ] While music is playing, let her speak one line: music dips under her voice and returns after she finishes; it must not stay muted/paused.
- [ ] With Settings → Background sound OFF (default), tap a music/song button — still audible.
- [ ] If offline / Mixkit blocked: music still plays from the bundled local clip; a fallback note may appear once below the rail, names the track, auto-dismisses in ~4 s (or ×), and never blocks the chat box.
- [ ] Report: `ROW: music-dead DEVICE: <model>` + `fresh-chip-ok|rail-ok|after-voice-ok|rotation-ok|fallback-ok|still-silent` (say which button + language if still silent). **Merged ≠ Done.**

## J-230 Dance when listening to music, sing when singing (`r2026-12-29.546`)

Owner 2026-12-29, verbatim:

> `I’m please let the character dance when listen music and sing when singing. I have selected moment poses for you accordingly long time ago.`
>
> `Different song or music use different dance poses movements.`
>
> `Slow song use slow move. Fast song use fast moves.`

Listening to music used to disarm the body (`listenOnly = entry.kind === 'listen'` set
`pendingBody = null`) and mapped `listen` to the static `lib_C41` listening idle, so music played
over a frozen character. Now listen playback DANCES with the owner-selected dance clips
(per-character dance pin → enabled dance rails/採用 → J-004/J-031 picks), and singing performs the
singing/owner sing motion with lip-sync for the whole song (including live ditties) then returns
to idle. Every distinct track/song id maps deterministically to a distinct owner clip (same track
→ same move; different track → different move: owner listen rows 4–7 use Hip-hop / Dance party /
Club dancer 01 / Club dancer 02; songs use Happy Birthday `IdleMixamoHappy`, Shenandoah `Sing`,
Soave `lib_C120` — only one dedicated `Sing.vrma` exists, documented honestly). Tempo comes from
measured BPM for bundled clips or the catalogue style prior for Mixkit streams (jpop 128 / uspop
112, style-prior heuristic, no measured BPM): slow/ballad tracks (≤95 BPM, e.g. Shenandoah 72,
Soave 80) use calm owner poses (Gentle sway / Tai chi / `Sing` / `lib_C120`) at timeScale
0.65–0.90; fast/upbeat tracks (Happy Birthday 100, jpop 128, uspop 112) use lively poses at
timeScale 1.05–1.45.

- [ ] Amber Refresh to `r2026-12-29.546` on iPhone Safari (PC Chrome too); confirm the tiny revision badge shows `.546`.
- [ ] Fresh load the chat room: tap music rail listen rows 4–7 (or demo phase chip 「聽歌」/「播歌」) — music plays immediately and the character visibly DANCES for the whole track using your selected dances, not a static standing idle.
- [ ] Tap each listen row 4–7 in turn: each distinct track shows a DIFFERENT owner dance (Hip-hop / Dance party / Club dancer 01 / Club dancer 02); tapping the SAME row again keeps the SAME move (stable per track).
- [ ] Tap a music rail sing row 1–3 or demo 「唱歌」/「唱首歌」 — she performs the singing/owner sing motion with mouth moving while the song plays, then returns to idle when it stops. Each song (Happy Birthday / Shenandoah / Soave) shows a different motion, not one fixed pose.
- [ ] Slow vs fast: Shenandoah (soft ballad) and Soave (opera) move calmly/slowly (lower tempo, calm pose); Happy Birthday / fast jpop-uspop listen tracks move faster with energetic poses (higher tempo, lively clip).
- [ ] Trigger a live sung ditty (「唱首歌」 with no library bed / singing activity) — singing motion holds for the ditty, then returns to idle.
- [ ] Say/type 「只想聽歌，唔好跳」 (or "just listen, no dancing") — music plays but the body stays still (explicit listen-only is not forced to dance).
- [ ] Music rail dance-only rows 8–18 still dance; J-227 notice stays in-flow and auto-dismisses; J-229 tap-to-sound still sounds immediately; switching/stopping tracks cleanly ends the dance back to idle.
- [ ] Report `ROW: dance-sing-music DEVICE: <model>` + `rail-listen-dances|distinct-per-track|same-track-stable|slow-vs-fast|sing-ok|ditty-ok|listen-only-still|still-idle|still-standing` (say which button + language). **Merged ≠ Done.**

## J-231 Mic stops working after a few talking (`r2026-12-29.548`)

Owner 2026-12-29, verbatim:

> `The mic not working after few talking`

Mid-session mic deafness could happen three ways after a few turns: (1) the echo guard latched the
level of the first frame during/just after TTS and kept that high bar for the whole reply, ignoring
normal speech; (2) iOS Safari could suspend or interrupt the shared `AudioContext` after TTS/route
switches while the armed engine kept reading zero RMS with no error; (3) an armed `analyser-suspended`
or `track-muted` loss was treated as un-recoverable and turned the mic off. Now the armed engine
checks the analyser every tick (resumes a suspended/interrupted graph, reports `analyser-suspended`
after ~1 s so recovery restarts it), reports a muted track (`track-muted`) after ~1 s so recovery
restarts it, and releases a stale echo bar after 700 ms of room tone while `speaking` is true.

- [ ] Amber Refresh to `r2026-12-29.548` on iPhone Safari (PC Chrome too); confirm the tiny revision badge shows `.548`.
- [ ] Talk for 6+ turns in a row (normal pause between replies): every turn still shows your caption and gets a reply — no silent orb.
- [ ] Interrupt her with your voice right as she starts speaking on a turn, then finish 2 more turns — your next turn still hears you (echo bar releases instead of staying latched).
- [ ] Play a song/music bed, let it play, stop it, then talk 2 turns — the mic still hears you.
- [ ] Lock the phone / switch apps while the mic is armed, come back to Safari, talk — the mic restarts/re-arms automatically (or with one tap if iOS suspends audio) and hears you; it must not sit deaf.
- [ ] Report `ROW: mic-after-few DEVICE: <model>` + `turns-6-ok|after-music-ok|barge-ok|auto-restart-ok|still-deaf`. **Merged ≠ Done.**

## J-232 Staged multi-LLM wait — superseded by J-233 (`.549`)

**2026-12-30 note:** J-232's staged loading/funny/comforting LLM wait lines and its `ROW: waiting-llm` check (shipped `r2026-12-29.547`) were superseded by J-233 (`.549`): the loading/waiting phase calls no LLM and uses pre-recorded clips / direct fixed TTS. Do not run `ROW: waiting-llm`; treat `ROW: prewait-utterance` below as the current loading check. **Merged ≠ Done.**

## J-233 Pre-reply "Let's stop in here." and "ha"/"he" loading sound; loading is pre-recorded clips / direct fixed TTS with NO LLM (`r2026-12-30.549`)
Owner (Pixel, Designer, 2026-12-30): "before reply my words , it will reply "lets stop in here." ... during loading or before loading , it will reply a "ha" "he" sound ... Please no need that "lets stop here" and the loading voice "ha" is weird, as I said, you can use, "let me think..." "let me search the web...."" · Clarification: "As I said before. The loading phase should use pre record or use TTS direct read without llm"

Check on iPhone Safari and PC Chrome after refresh to `r2026-12-30.554` (shipped `.549`; live `.554` — amber Refresh if stale):
- [ ] Ask a quick question (yue/zh/ja/en): no "Let's stop in here." / "Let's stop here." or any stop/ending line is spoken or shown before the reply or before the wait/loading phase.
- [ ] Watch/listen during loading (including a slow search/live question): no "ha" / "he" / "hehe" / "hmm" / laugh/sigh filler; waiting audio is a meaningful line such as "Let me think..." or "Let me search the web..." from the pre-recorded waiting clip or direct fixed TTS in the character's normal locked voice. The wait fires NO extra loading/funny/comforting LLM requests — only the real answer request.
- [ ] The owner's words stay in the chat (do not disappear before loading), the loading/waiting phase and bar still work, and the final answer arrives and is voiced normally.
- [ ] J-231 mic liveness still holds (6+ turns, after music); no waiting line enters chat history.
- [ ] Report `ROW: prewait-utterance DEVICE: <model>` + `no-lets-stop-no-ha|loading-meaningful|reply-normal|still-good`. **Merged ≠ Done.**

## J-234 Full-duplex barge-in: stop her while she talks (`r2026-12-30.550`)

Owner Pixel, Designer (2026-12-30, verbatim):

> "and once it talks, I cannot stop her talking even I said anything, may be mic disable or something.  as I said, normally I can stop her when I talk, and she will continue her words or reply for my new topic.   you can learn the process from CHAT GPT or GROK CHAT. etc."

While she spoke, the echo guard latched the owner's own voice (J-228 re-armed it on every TTS sentence) and raised the live speech bar to 1.9× that latch, so normal speech could not open a segment until she finished. Now one explicit barge gate (`lib/barge-gate.ts`) uses a sensitive 1.35× barge bar capped at a normal speaking level (0.07 RMS) while keeping the conservative 1.9× bar only for pre-upload echo attribution. Her own steady speaker bleed below the cap still never self-interrupts. A short backchannel now stops her and continues her remaining words instead of only saying continue-later.

- [ ] Amber Refresh to `r2026-12-30.554` (shipped `.550`; live `.554` — Refresh to `.554`) on iPhone Safari (PC Chrome too); confirm the tiny revision badge shows `.554`. Selected language 廣東話.
- [ ] Let her start a full spoken reply at normal speaker volume (not earpiece). While she is still talking, say a short greeting loudly — she must **stop immediately** (`stop-on-voice`).
- [ ] Interrupt her mid-reply and ask a **new** question (e.g. 「而家幾點？」) — she must stop, then answer the new topic (`new-topic-ok`).
- [ ] Interrupt her with a short backchannel (「嗯」 / "ok") — she must stop, then continue her remaining words from just before the cut (`continue-ok`).
- [ ] Let her talk to the end without you speaking — she must never cut herself off or restart on her own speaker echo (`no-self-interrupt`).
- [ ] After any barge-in, stay silent for the echo tail, then speak again — the mic must still hear you and she must reply (`mic-still-live`).
- [ ] Report `ROW: barge-in DEVICE: <model>` + `stop-on-voice|new-topic-ok|continue-ok|no-self-interrupt|mic-still-live`. **Merged ≠ Done.**

## J-005 No two voice buttons may play the same speaker (`r2026-12-30.553`)

Owner (Pixel, Designer), 2026-12-05, verbatim: "Delete the duplicate buttons."

Where the device reports fewer voices than buttons, the duplicate overflow button is now
removed instead of annotated; `≈ same system voice` survives only for a transient
mid-session shrink. The Edge cast also gives every character its own pitch/pace slot, so the
119 Japanese females (Nanami) and 56 Japanese males (Keita) no longer wrap.

- [ ] Amber Refresh to `r2026-12-30.554` (shipped `.553`; live `.554` — Refresh to `.554`) on iPhone Safari (PC Chrome too); confirm the tiny revision badge shows `.554`. Selected language 廣東話.
- [ ] Settings → voice picker and the select-board voice rail: every visible button in one language plays a DIFFERENT speaker; no two buttons sound like the same person.
- [ ] On a phone with only one installed voice for a language (e.g. iOS English female = Samantha): the duplicate overflow buttons are GONE — there is no second/third button carrying an `≈ same system voice` label.
- [ ] Every remaining language still has at least one working male and one working female button, and tapping each one speaks in its own voice.
- [ ] Listen to a few Japanese female and male characters: they still sound like distinct companions (no warning / no shared-sound collapse).
- [ ] Report `ROW: voice-dedupe DEVICE: <model>` + `no-duplicate-buttons|each-button-different|still-has-voices`. **Merged ≠ Done.**

## J-176 slim: decorative 30 fps + phone status tick, poke immediacy kept (`r2026-12-30.554`)

Owner Pixel, Designer (2026-12-19, verbatim):
> 「I feel the app is getting slow and always jammed, and the character and background will suddenly freezed for few seconds, also the poke response should be immediately but now take few seconds to response the poke, the app may have too much program is running and jammed everything. please slim up and speed up everything.」

The `.491` J-176 WIP was mostly superseded by J-187/J-194 (tap-turn poke SFX, warmed overlay impact, memo stage, iPhone fast poke) and J-157 (phone decor off). This ship carries the remaining slim delta: decorative canvases (`EmotionOrb`, `SceneFX`) paint near 30 fps instead of every display frame, and `StatusPlate` shares the iPhone status tick (1 s instead of 250 ms).

- [ ] Amber **Refresh** to **`r2026-12-30.554`** after `verify:live` on iPhone Safari (PC Chrome too); confirm the revision badge shows `.554`.
- [ ] Poke the character body repeatedly: recoil and poke SFX still answer in the tap with no multi-second lag; rail poke voices start immediately (`poke-immediate`).
- [ ] Chat for several turns, trigger a loading wait, and play a song/dance: character and background must not freeze for a few seconds; entry/startup stays responsive (`no-stage-freeze`, `startup-fast`).
- [ ] PC Chrome: background petals/particles still drift smoothly, the voice orb still breathes while listening/speaking, and the status plate mood still updates; voice/chat replies still behave as before (`still-good`).
- [ ] Report `ROW: slim-speed DEVICE: <model>` + `poke-immediate|no-stage-freeze|startup-fast|still-good`. **Merged ≠ Done.**
