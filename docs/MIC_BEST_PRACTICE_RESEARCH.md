# Voice-conversation UX: what ChatGPT and Grok do, and what this app should copy

**Written:** 2026-12-15 · **Scope:** read-only research. No code or config was changed by this document.
**Question it answers:** our iOS Safari voice path is slow, quiet, and dies after one or two turns. What do the best-in-class implementations do differently, what can a *web app on iOS* actually do, and what should we change?

**Evidence labels used throughout.** These matter more than the conclusions:

| Label | Meaning |
|---|---|
| **[DOC]** | Stated by the vendor's own documentation, API reference, changelog or bug tracker. Quoted or linked. |
| **[MEAS]** | Independently measured by a third party (published teardown, benchmark, study). Gives a number, with its method. |
| **[CLAIM]** | Vendor marketing claim. Directionally interesting, not verifiable. |
| **[INFER]** | My reading of documented facts or of this repo's own code. Could be wrong. Never the only basis for a change. |

---

## 0. Executive summary

1. **They are not doing what we are doing.** Both ship a **long-lived streaming connection to a speech-to-speech model** — ChatGPT over WebRTC (LiveKit), Grok over a realtime WebSocket — with no record → encode → upload → transcribe round trip per turn. Our path is `MediaRecorder` → blob → HTTP POST → Whisper → text. That difference explains most of symptom (d), and a good part of (a). **[DOC]**
2. **Turn-taking is server-side and semantic, not a local energy threshold.** OpenAI's default is 500 ms of silence (`server_vad`), with a `semantic_vad` mode that scores whether the sentence sounds finished and waits up to 2/4/8 s when it doesn't. Grok is energy-only server VAD, with **200 ms** as the shipped `silence_duration_ms` in LiveKit's official Grok plugin (xAI's own reference lists no timing knob). Gemini defaults to roughly 800 ms of silence. Ours is a fixed 2 400 ms of silence against an absolute RMS floor. **[DOC]**
3. **Barge-in is a documented, first-class protocol feature.** Both stacks stop the assistant's audio *and* truncate the unplayed part of the turn so the model knows where it was cut off. We drop the audio and rely on a threshold hack to notice the user at all. **[DOC]**
4. **"Feels instant" is a published number: ~200 ms of natural turn gap by human standards, and the stacks land at 0.7–1.8 s end-to-end.** We should be honest that we will never beat ~1.5 s on a cascade without streaming. **[MEAS]**
5. **Cantonese is a documented Whisper failure, not a tuning problem.** Stock `whisper-large-v3` scores ~36 % CER on Cantonese, forcing `language: "yue"` causes decoder collapse, and dedicated Cantonese fine-tunes reach 4–6 % CER — a 6–9× difference. Our relay asks for `yue` first. That is the documented wrong choice. **[MEAS]/[DOC]**
6. **Our quiet-capture threshold is sitting exactly on top of the reported capture level.** `MIC_SILENCE_RMS = 0.012` is **−38.4 dBFS**. The owner's reported capture is "~−38 dBFS". If that number is RMS, the endpointer's floor *is* the signal, and `voiced:0/N` → `silent-route` → mic closes. That is a mechanism for symptom (a) that no amount of getUserMedia work will fix. **[INFER — see [§6.3](#63-why-audio-can-arrive-at-38-dbfs) and read it before touching anything]**
7. **Several things we might want are genuinely impossible in iOS Safari.** No `AVAudioSession` mode control (`voiceChat` vs `measurement`), no reliable way to disable system AEC, no continuous background capture, no continuous on-device recogniser in a home-screen web app. These must not be promised. §7 lists them with citations.

---

## 1. Architecture: how the two stacks actually pipeline audio

### 1.1 ChatGPT (Advanced Voice / Live)

**[DOC]** OpenAI describes Advanced Voice as a LiveKit client SDK inside the ChatGPT app streaming to OpenAI's voice agent over LiveKit Cloud (WebRTC), with the agent talking to GPT-4o over a WebSocket:

> 1. A user's speech is captured by a LiveKit client SDK in the ChatGPT app.
> 2. Their speech is streamed over LiveKit Cloud to OpenAI's voice agent.
> 3. The agent relays the speech prompt to GPT-4o.
> 4. GPT-4o runs inference and streams speech packets back to the agent.
> 5. The agent relays generated speech over LiveKit Cloud back to the user's device.
>
> — [LiveKit, "OpenAI and LiveKit partner to turn Advanced Voice into an API"](https://livekit.com/blog/openai-livekit-partnership-advanced-voice-realtime-api)

**[DOC]** A former LiveKit engineer, now at OpenAI, confirms the stack is still LiveKit and that `chatgpt.com`/the app and the Realtime API are "different front doors to the same backend":

> Chad: The ChatGPT advanced voice is LiveKit – it still is? / Sean: Yes.
>
> — [webrtcHacks, "OpenAI & WebRTC Q&A with Sean DuBois"](https://webrtchacks.com/openai-webrtc-qa-with-sean-dubois/)

**[DOC]** The public equivalent, which we can read and copy from, is the Realtime API. Two transports, and the vendor is explicit about which one is for a client device:

> To send and receive audio from the end user's device, OpenAI integrates a LiveKit client SDK... WebSocket isn't the best choice for this because of how it handles packet loss.
>
> — LiveKit, above. And in the API guide: *"To play output audio back on a client device like a web browser, we recommend using WebRTC rather than WebSockets. WebRTC will be more robust sending media to client devices over uncertain network conditions."*
> — [Realtime conversations](https://platform.openai.com/docs/guides/realtime-conversations)

**Key structural facts [DOC]:**

| Fact | Detail | Source |
|---|---|---|
| Input format | PCM16, 24 kHz, mono, base64 chunks over WS; a raw media track over WebRTC | [Realtime conversations](https://platform.openai.com/docs/guides/realtime-conversations) |
| Output format | `response.output_audio.delta` chunks, server-side playout buffer managed by the server on WebRTC/SIP | [Realtime server events](https://developers.openai.com/api/reference/resources/realtime/server-events) |
| Turn detection | Server-side, `server_vad` by default, `semantic_vad` optional | [VAD guide](https://platform.openai.com/docs/guides/realtime-vad) |
| Noise reduction | Optional server-side `near_field` / `far_field` filter applied **before** VAD and the model | [Client events reference](https://developers.openai.com/api/reference/resources/realtime/client-events/) |
| Model | Single end-to-end speech-to-speech model; text transcription of the input is explicitly *not* part of it | see below |

**[DOC]** The single most important architectural sentence in OpenAI's docs, for us:

> Input audio transcription is not native to the model, since the model consumes audio directly. Transcription runs asynchronously through the /audio/transcriptions endpoint and should be treated as guidance of input audio content rather than precisely what the model heard.
>
> — [Realtime client events](https://developers.openai.com/api/reference/resources/realtime/client-events/)

That is: **the transcript ChatGPT shows you is a side-channel. The conversation does not depend on it.** Compare with our stack, where the transcript *is* the conversation — a bad transcript is a bad turn, and a failed transcript is a dead turn.

**[DOC]** OpenAI's own samples — the closest public equivalent of their client — do not ask `getUserMedia` for anything beyond `{ audio: true }`. Both WebRTC samples do exactly this, and the realtime conversations guide repeats it:

```js
const ms = await navigator.mediaDevices.getUserMedia({ audio: true });
pc.addTrack(ms.getTracks()[0]);
```
— [Realtime with WebRTC](https://platform.openai.com/docs/guides/realtime-webrtc)

No `echoCancellation`, no `noiseSuppression`, no `autoGainControl`, no `sampleRate`, no `channelCount`. They take the platform default and do noise/echo work **server-side or in the OS audio unit**, not by over-constraining the capture. **[INFER]** — but the absence of constraints in every official sample is a strong hint, and it matches our own finding in `lib/mic-engine.ts` that the tuned toggles are the prime `OverconstrainedError` suspect on iOS.

### 1.2 Grok (Voice Agent API / Voice mode in app)

**[DOC]** xAI built the stack in-house, including the VAD:

> We built the entire voice stack in-house, training our own voice activity detection (VAD), tokenizer, and audio models from scratch.
>
> — [Grok Voice Agent API announcement](https://grok.com/news/grok-voice-agent-api)

**[DOC]** The API is OpenAI-Realtime-compatible over **WebSocket only** (`wss://api.x.ai/v1/realtime`), with ephemeral client secrets for browser clients:

> The connection begins with an HTTP GET that is upgraded to WebSocket (status 101)... For browser clients, pass the ephemeral token with prefix `xai-client-secret.`
>
> — [Voice | Inference API](https://docs.grok.com/developers/rest-api-reference/inference/voice)

**[DOC]** Audio formats and chunking:

| Fact | Detail |
|---|---|
| Input codec | `audio/pcm` (8/16/22.05/24/32/44.1/48 kHz), `audio/pcmu`, `audio/pcma`, `audio/opus` |
| Output transport | JSON base64 (`response.output_audio.delta`) **or** raw binary frames (`audio.output.transport: "binary"`) |
| Recommended chunking | 100 ms of 24 kHz PCM16 LE, one message each |
| Latency advice | Open the socket *and* start capturing **in parallel**; do not wait for `open` before collecting samples |

— [Speech to Speech](https://docs.grok.com/developers/model-capabilities/audio/speech-to-speech)

**[DOC]** The public cookbook example does the capture with an **AudioWorklet at 24 kHz** and sends 100 ms base64 PCM chunks — i.e. raw uncompressed frames, not an encoded file:

> An AudioWorklet captures the microphone at 24 kHz, and the page sends it in 100 ms chunks of base64 PCM with `input_audio_buffer.append`.
>
> — [Real-Time Voice Translation cookbook](https://docs.grok.com/cookbook/examples/live-interpreter)

**The difference that matters for us [INFER]:** neither stack ever produces an *encoded file per turn*. Their unit of transport is a 100 ms frame. Ours is a complete `MediaRecorder` blob, POSTed, and only then decoded. Every millisecond of our `MediaRecorder` stop → blob assembly → upload → Whisper → JSON is latency that neither of them pays, and every failure of that chain is a dead turn where theirs is a dropped frame.

### 1.3 Server-side vs on-device: what is actually local

| Stage | ChatGPT | Grok | Us |
|---|---|---|---|
| Capture / encode | OS (WebRTC client, native AEC) | OS (WebRTC client) | `getUserMedia` + `MediaRecorder` (AAC/mp4) |
| VAD | **Server** (`server_vad` / `semantic_vad`) | **Server** (`server_vad`) | **Local** energy VAD + 2.4 s silence timer |
| ASR | Not a pipeline stage — model consumes audio | Not a pipeline stage — model consumes audio | **Remote HTTP** Whisper per turn |
| Turn decision | Server | Server | Local timer |
| Barge-in detect | Server (`speech_started`) | Server (`speech_started`) | Local RMS vs threshold |
| TTS | Model output, server-synthesised | Model output | Local/edge TTS on a separate path |

**Answer to the question as asked:** turn-taking is **server VAD with a semantic option** for ChatGPT, **server VAD only (no documented semantic mode)** for Grok, and **local energy VAD** for us. There is no evidence that either ships a purely on-device VAD in the product path; the only local model involved is the OS/WebRTC audio front-end (AEC/NS/AGC). **[DOC for server-side; INFER that the client adds nothing more]**

---

## 2. Endpointing and turn detection

### 2.1 Published values

| Stack | Mechanism | Silence window | Adaptive? | Semantic? |
|---|---|---|---|---|
| **OpenAI `server_vad`** | Server energy VAD | **`silence_duration_ms` = 500 ms default** (threshold 0.5, `prefix_padding_ms` 300) | Per-session configurable | **No** |
| **OpenAI `semantic_vad`** | Classifier scores "is the user done" | No fixed window; **max timeout 8 s / 4 s / 2 s** for `eagerness` low / medium / high | **Yes, dynamically** — low probability ⇒ waits longer | **Yes** |
| **Gemini Live** | Server VAD | **internal default ≈ 800 ms**; docs recommend **500–800 ms** | Sensitivity enums (`START/END_SENSITIVITY_LOW/HIGH`) | **No** |
| **Grok** | Server VAD | **200 ms** — see the note below: xAI's own reference does not list the knob, but LiveKit's official SpaceXAI plugin and LiveKit Inference both enable `server_vad` with **`silence_duration_ms = 200`, `prefix_padding_ms = 300`, `threshold = 0.5`** by default | No documented semantic/adaptive mode; `idle_timeout_ms` only re-engages *after* a finished response | **No documented semantic mode** |
| **LiveKit turn detector** | Multimodal model on audio + agent's last message | 300 ms min / 2 500 ms max when the detector is on (vs 500/3 000 fixed) | **Yes** (dynamic endpointing, EMA over pauses) | **Yes** |
| **Deepgram streaming** | Server VAD | `endpointing` default **10 ms** (!), docs recommend **300–500 ms** for conversation | Configurable | `turn_prediction` on Scribe v3 (>0.9 `turn_probability`) |
| **ElevenLabs Agents** | Server turn model | `turn_timeout` 7 s default (re-engage if silent); `vad_silence_threshold_secs` 0.192–3.0 | `turn_eagerness` patient/normal/eager | `turn_v3` model |
| **Us** | Local RMS floor + fixed timer | **`MIC_SILENCE_MS` = 2 400 ms** after speech stops | No | No |

Sources: [OpenAI VAD guide](https://platform.openai.com/docs/guides/realtime-vad) and [server events reference](https://developers.openai.com/api/reference/resources/realtime/server-events) (defaults: threshold 0.5, prefix 300 ms, silence 500 ms; eagerness max timeouts 8/4/2 s) · [Gemini Live capabilities](https://aistudio.google.com/docs/live-api/capabilities) (≈800 ms internal default, 500–800 recommended, consequences of too-low/too-high) · [Gemini AutomaticActivityDetection](https://googleapis.github.io/js-genai/release_docs/interfaces/types.AutomaticActivityDetection.html) · [Grok Speech to Speech](https://docs.grok.com/developers/model-capabilities/audio/speech-to-speech) (only `turn_detection.type` and `idle_timeout_ms`) · [LiveKit turn detector](https://docs.livekit.io/agents/logic/turns/turn-detector/) and [turn-handling options](https://docs.livekit.io/reference/agents/turn-handling-options/) · [Deepgram endpointing](https://developers.deepgram.com/docs/endpointing) · [ElevenLabs transcript strategies](https://elevenlabs.io/docs/eleven-api/guides/how-to/speech-to-text/realtime/transcripts-and-commit-strategies).

### 2.2 Is the endpointing adaptive or semantic?

**ChatGPT: both, and it is the whole point of `semantic_vad` [DOC]:**

> Semantic VAD is a new mode that uses a semantic classifier to detect when the user has finished speaking, based on the words they have uttered. This classifier scores the input audio based on the probability that the user is done speaking. When the probability is low, the model will wait for a timeout, whereas when it is high, there is no need to wait. For example, user audio that trails off would result in a longer timeout than a definitive statement.
>
> — [VAD guide](https://platform.openai.com/docs/guides/realtime-vad)

The trade is documented honestly: *"This can be useful for more natural conversations, but may have a higher latency."* And the default is still `server_vad` — the energy one — because most sessions want the shorter tail.

**Grok: energy-based, and the timing is only visible from the SDK side.** xAI's own API reference documents exactly two turn-detection fields — `turn_detection.type` (`"server_vad"` or `null`) and `idle_timeout_ms` — with no threshold, no silence duration and no eagerness. But LiveKit's **official SpaceXAI plugin**, which connects directly to the same endpoint, enables server VAD by default with concrete numbers:

> Server VAD is enabled by default with the following settings: `threshold=0.5`, `prefix_padding_ms=300`, **`silence_duration_ms=200`**.
>
> — [LiveKit: SpaceXAI Grok Voice Agent API](https://docs.livekit.io/agents/models/realtime/spacexai/)

and repeats it in the "Turn detection" snippet (`silence_duration_ms=200`, `create_response=True`, `interrupt_response=True`). Since that client *sends* `session.update`, **200 ms is a value xAI's server accepts and LiveKit ships as the default for Grok** — which is the best published figure for Grok's endpointing that exists. **[DOC, from the SDK rather than the vendor API reference — labelled because the two docs disagree on whether the knob is public.]**

The 200 ms figure is worth pausing on, because it cuts *below* every other published default and would be reckless for a cascade: at 200 ms a natural mid-sentence breath ends the turn. It only makes sense for a speech-to-speech model that can decide turn-taking from context once it has the audio — which is the structural advantage the cascade does not have. **[INFER]**

A third-party course summarising the raw API says the gap plainly:

> The documentation doesn't offer any sensitivity or silence-duration setting, though: splitting turns is the server's business.
>
> — [Corsen Academy, Grok Voice Agent API §VAD](https://academy.corsen.ai/courses/grok-xai/grok-voice-agent-api/6/) **[analysis of DOC, now superseded by the LiveKit plugin's defaults]**

Grok's counter-claim is a benchmark, not a mechanism: *"97% on Full Duplex Bench, a measure of how naturally it handles pauses, turn-taking, and interruptions"* — [Grok Voice 3.0](https://grok.com/news/grok-voice-3). **[CLAIM]** The model may well decide turn-taking internally inside the speech-to-speech model (xAI say they trained their own VAD and audio model from scratch); the *API surface* exposes no semantic knob either way. Label that: **[INFER — the API is silent on it; do not claim either way to the owner].**

**A worked example of the cost of getting this wrong [DOC]** — Gemini's own guidance, which is the clearest statement anywhere of the tradeoff we are currently on the wrong side of:

> **Too low (e.g., 100ms–200ms):** The system ends speech turns during natural pauses, splitting a single utterance into multiple small audio fragments. The model receives these fragments individually, losing cross-fragment context and resulting in lower transcription and response quality.
> **Too high (e.g., 2000ms+):** The system waits a long time after the user stops speaking, increasing perceived latency before the model responds.
>
> — [Gemini Live API capabilities](https://aistudio.google.com/docs/live-api/capabilities)

We are at 2 400 ms — in Gemini's "too high" bucket, and more than 4× OpenAI's default.

### 2.3 What happens if you keep talking?

* **OpenAI `server_vad` [DOC]:** the silence timer only starts when energy drops below the threshold. Keep talking and it never fires. `prefix_padding_ms` (300 ms) is prepended so the onset is not clipped.
* **OpenAI `semantic_vad` [DOC]:** a low "done" probability keeps extending up to the eagerness cap.
* **Gemini [DOC]:** `prefixPaddingMs` is an explicit look-back "so the model captures the full onset of speech, including the first syllable, which may start before voice activity detection triggers."
* **Grok [DOC]:** xAI's own reference documents only that the server detects speech start and stop; the concrete timing is visible in LiveKit's official plugin, which ships `silence_duration_ms = 200`, `prefix_padding_ms = 300` for the same endpoint. LiveKit's notes on those three fields apply: *"`prefix_padding_ms` — amount of audio to include before detected speech. `silence_duration_ms` — duration of silence to detect speech stop (shorter = faster turn detection)."* — [LiveKit SpaceXAI plugin](https://docs.livekit.io/agents/models/realtime/spacexai/)
* **Us:** `MIC_SPEECH_FRAMES = 2` (~240 ms of voiced frames) arms the endpointer; then **any** 2 400 ms of quiet ends the turn. One breath, one "um", one pause while thinking — and if the capture is quiet enough to sit near the floor, one dropped syllable — ends the turn.

### 2.4 Published latency figures for turn detection

The only place a *turn-detection* latency number is published as such is LiveKit's turn-detector benchmark, and it is worth quoting because it is the only honest statement of the tradeoff:

> At a 300 ms latency budget, it reaches a 9.9% false-cutoff rate, compared with 12.9% for Deepgram Flux and 27.7% for ultraVAD. At 600 ms, it reaches 4.5%… at a 5% false-cutoff target it reaches 543 ms mean latency, and at 10% it reaches 295 ms.
>
> — [Solving end-of-turn detection: LiveKit Turn Detector v1.0](https://livekit.com/blog/solving-end-of-turn-detection)

Read that as a design curve: **any endpointing decision is a budget between "cuts you off" and "feels slow".** Our 2 400 ms buys a very low cutoff rate at a very high latency cost, and then spends the latency anyway on the upload. **[INFER]**

---

## 3. Interruption and barge-in

### 3.1 How fast do they cut their own speech?

Nobody publishes a barge-in *latency* in milliseconds. What is published is the *mechanism*, and the mechanism is a protocol event rather than a local threshold:

**OpenAI [DOC]:**

> Realtime API handles interruptions when VAD is enabled, in that it detects user speech, cancels the ongoing response, and starts a new one.
>
> In WebRTC and SIP connections the server manages a buffer of output audio, and thus knows how much audio has been played at a given moment. The server will automatically truncate unplayed audio when there's a user interruption.

And the client-side contract for WebSocket, which is what we would have to implement ourselves:

> 1. On `input_audio_buffer.speech_started`, immediately stop playback of the model's audio and discard any queued audio for that item. Record how many milliseconds of that item's audio the user actually heard.
> 2. Send a `conversation.item.truncate` event with the interrupted item's ID, the audio content index, and that played duration as `audio_end_ms`.
> 3. When VAD interrupts an in-progress response, the server cancels it and sends `response.done` with `response.status` set to `cancelled`.

Server emits `output_audio_buffer.cleared` — *"This happens either in VAD mode when the user has interrupted (`input_audio_buffer.speech_started`), or when the client has emitted the `output_audio_buffer.clear` event."*
— [Realtime conversations §Interruption and Truncation](https://platform.openai.com/docs/guides/realtime-conversations), [server events](https://developers.openai.com/api/reference/resources/realtime/server-events)

**Gemini [DOC]** — same shape, and it names the discard policy explicitly:

> When VAD detects an interruption, the ongoing generation is canceled and discarded. Only the information already sent to the client is retained in the session history. The server then sends a `BidiGenerateContentServerContent` message to report the interruption. The server then discards any pending function calls…

— [Gemini Live API capabilities](https://aistudio.google.com/docs/live-api/capabilities)

**Grok [DOC]** — OpenAI-compatible, same events, plus a `response.cancel` for manual mode:

> `response.cancel` — Cancel the in-progress response. With server-side VAD, interruptions are automatic; use this to cancel manually without VAD.
>
> — [Voice | Inference API](https://docs.grok.com/developers/rest-api-reference/inference/voice)

There is also a documented escape hatch for uninterruptible audio, which is a nice piece of UX we have independently needed for music/song:

> `item.interruptible` — When `false`, caller audio is dropped until playback completes.
>
> — [Speech to Speech §force_message](https://docs.grok.com/developers/model-capabilities/audio/speech-to-speech)

**LiveKit (the framework ChatGPT's stack is built on) [DOC]** exposes the same idea as two knobs, and its `min_duration` is the closest thing anywhere to a *published* barge-in duration:

> `interruption.min_duration` default **0.5 s** — Minimum duration of speech to be considered as an interruption. Helps filter out brief sounds or noise that shouldn't trigger interruptions.
> `false_interruption_timeout` default **2.0 s** — …if the user is silent and no user transcript is detected.
> `resume_false_interruption` — whether to resume after a false interruption.
>
> — [LiveKit turn-handling options](https://docs.livekit.io/reference/agents/turn-handling-options/)

ElevenLabs ships the transcript-side equivalent — `interruption_ignore_terms` (`"okay"`, `"got it"`, with per-language preset categories) so a bare acknowledgement does not cut the agent off ([Create agent](https://elevenlabs.io/docs/api-reference/agents/create/), [Conversation flow](https://elevenlabs.io/docs/eleven-agents/customization/conversation-flow)).

LiveKit also ships an *adaptive* barge-in classifier precisely because a threshold is not enough:

> Instead of relying on fixed timing or volume thresholds, the model analyzes the acoustic signals to identify intentional interruptions (barge-ins) from conversational backchanneling. Backchanneling includes short listener cues such as "uh-huh," "okay," or "right"…
>
> — [Adaptive interruption handling](https://docs.livekit.io/agents/logic/turns/adaptive-interruption-handling/)

This is directly relevant to us: 「嗯」「係呀」「okay」 are exactly the Cantonese backchannels our `lib/mic-interruption.ts` already tries to classify by word. LiveKit does it from *acoustics*, before any transcript exists.

### 3.2 Resume or discard?

| Stack | On barge-in |
|---|---|
| OpenAI | **Cancel + truncate.** The unplayed remainder is removed from the conversation so the model knows it was cut off mid-sentence and can answer "what was that last thing?". It does **not** resume the cancelled response. **[DOC]** |
| Gemini | **Cancel + discard.** Only what was already sent to the client survives. Pending function calls are discarded. **[DOC]** |
| Grok | `response.cancel` / automatic on VAD; `conversation.item.truncate` exists with the same semantics as OpenAI. **[DOC]** |
| LiveKit (framework) | **Resumes on a *false* interruption** (`resume_false_interruption: true`, 2 s timeout) — a different case: nothing was really said. **[DOC]** |
| ElevenLabs | `transcribe_on_disabled_interruptions` — when interruptions are off, still transcribe so the speech carries into the next turn. **[DOC]** |
| Us | `lib/mic-interruption.ts` splits backchannel (resume at next unplayed TTS segment) from new question (switch). Music/song never interrupted except by an explicit stop word. **[repo]** |

Our policy is closer to best practice than our capture path is. The gap is that we detect the barge-in from an RMS threshold against our own playback level (`ECHO_RATIO = 1.9`, `VOICE_OVER_BAR_RATIO = 1.15` in `lib/voice-activity.ts`) — a proxy for the thing the others get for free from the OS echo canceller and the server VAD.

### 3.3 How do they stop the mic hearing their own audio?

**This is the question with the most uncomfortable answer for a web app.**

* **ChatGPT / Grok [INFER from DOC]:** both are native apps. A native app can ask iOS for a `playAndRecord` session **in `voiceChat` mode with the voice-processing IO unit** — Apple's own AEC, AGC and noise suppression — and ChatGPT additionally runs WebRTC, whose own AEC sits on top. The web client simply does not have to solve any of it in JavaScript. (Grok's *public API* is WebSocket-only; that says nothing about what the Grok app itself does internally, which xAI do not document.) Apple documents what that mode gives you:

  > This mode is appropriate for VoIP apps that use the playAndRecord category… VoIP apps should also use the Audio Unit Voice I/O as it provides useful voice features, including **automatic gain correction**, adjustment of voice processing, and muting.
  > For apps that use one or more chat modes… but don't use Audio Unit Voice I/O or `AVAudioEngine` with `setVoiceProcessingEnabled(_:)`, the system reduces the processing it applies to audio signals. Specifically, it doesn't apply voice-specific processing, **like echo cancellation and automatic gain correction**, and disables dynamic processing on input and output, which results in a **lower playback level**.
  >
  > — [Apple: `AVAudioSession.Mode.voiceChat`](https://developer.apple.com/documentation/avfaudio/avaudiosession/mode-swift.struct/voicechat)

  That last sentence is a documented mechanism for "the audio got quieter", and a web app cannot ask for `voiceChat` directly (§7).

* **[DOC]** In Safari, echo cancellation is **on by default and is the only audio constraint WebKit actually honours**:

  > My understanding is that echo cancellation is currently the only constraint used by Safari.
  >
  > — [WebKit bug 311451](https://bugs.webkit.org/show_bug.cgi?id=311451)

  So we do get OS AEC — but we cannot tune it, cannot turn it off cleanly (see [§6.1](#61-the-constraints-what-safari-honours-and-what-it-does-with-them)), and cannot see whether it is active.

* **[DOC]** Our own `lib/voice-activity.ts` documents the consequence: because we hold the mic open while she speaks, "the microphone hears her playback", so the VAD bar is raised to a multiple of her output level. That is a correct workaround for a problem the native apps do not have to solve in userland.

---

## 4. The latency budget

### 4.1 What the numbers actually are

**[DOC] OpenAI's own figure for GPT-4o (end-to-end, speech in → speech out):**

> GPT-4o can respond to audio inputs in as little as **232 milliseconds**, with an average of **320 milliseconds**, which is similar to human response time in a conversation.
>
> — [GPT-4o system card](https://cdn.openai.com/gpt-4o-system-card.pdf), [Hello GPT-4o](https://openai.com/index/hello-gpt-4o/)

**[CLAIM]** LiveKit's restatement for Advanced Voice: *"can respond in ~300ms (the latency threshold for human speech)"* — [LiveKit](https://livekit.com/blog/openai-livekit-partnership-advanced-voice-realtime-api).

**[MEAS] But the *measured* Realtime API figure is 5–6× that.** Philipp Hancke extracted the RTP, aligned caller and bot audio, and ran Silero VAD over both:

> three speaker switches showed gaps of **1.764 s, 1.86 s and 1.796 s**… STUN round trip time is typically around **60–70 ms** here.
>
> — [Measuring the response latency of OpenAI's WebRTC-based Realtime API](https://webrtchacks.com/measuring-the-response-latency-of-openais-webrtc-based-realtime-api/), measured 2025-01-04

Note the honest caveat in that post: *"the results shown here were obtained on January 4th, 2025. Results have improved since then"*, and the measurement ignores a constant playout offset. And this was the Realtime **API**, not the production app.

**[CLAIM] Grok:**

> class-leading latency at under one second
> — [Introducing Grok Voice 3.0](https://grok.com/news/grok-voice-3)

> By processing speech input and output within a single model, Grok is able to reliably respond in **less than 700 milliseconds**.
> — [LiveKit, Grok Voice Agent API](https://livekit.com/blog/xai-livekit-partnership-grok-voice-agent-api)

**[MEAS] Grok, independently timed by Artificial Analysis:**

> averaged **0.81 seconds** to first audio on Big Bench Audio, slower than Voice 2.0's **0.70 seconds**
>
> — [Magica, reporting Artificial Analysis release-day numbers](https://magica.com/news/grok-voice-3-0-speech-to-speech-model)

**[MEAS] A field benchmark, which is the most sobering of all** — four stacks, three public events, telephone-booth conditions:

> The median was **2.68 s** with a Qwen 3.5 cascade, **3.92 s** with a Gemini 3.7 Flash cascade, **0.96 s** with Eleven Realtime v1 Max and **0.81 s** with v1 Mini… The breakdown attributes almost all of the difference to **the language model's first token and to the configured end-of-turn wait**.
>
> — [Field latency of voice agents](https://doi.org/10.5281/zenodo.24689609), 2026-10-30

**The single most useful sentence in all of this research, for us:**

> **Recognition was never the bottleneck.** The model's first token went from 1,515 ms with Qwen to 220 ms within Realtime Max. The end-of-turn wait is not a random variable but a configuration parameter.
>
> — same paper

### 4.2 The component budget, honestly

| Component | Realistic budget | Primary lever | Source |
|---|---|---|---|
| Mic capture + framing | 20–60 ms | small aligned buffer, native 16 kHz | [Softcery](https://softcery.com/lab/voice-agent-latency-budget-microphone-to-speaker) |
| VAD + endpointing | **150–400+ ms** | *semantic turn detection over fixed silence* | ibid. |
| Jitter buffer (in) | 30–80 ms | adaptive buffer | ibid. |
| STT first partial | 100–250 ms | ≤50 ms chunks, integrated end-of-turn | ibid. |
| LLM TTFT | 300–600 ms | fast model, short prompt | ibid. |
| TTS time-to-first-audio | 80–200 ms | flash-class model, persistent socket | ibid. |
| Jitter buffer (out) | 40–150 ms | sized to network | ibid. |
| Network RTT | 50–150 ms | co-location, persistent connection | ibid. |
| **End-to-end turn gap** | **≈750–1,400 ms** | components overlap; not a column sum | ibid. |

And the perceptual thresholds, which are the only ones worth quoting to the owner:

> **Under about 0.8 s feels like talking to a person; past about 1.5 s feels like a walkie-talkie.**
> — [Softcery](https://softcery.com/lab/voice-agent-latency-budget-microphone-to-speaker)

Corroborated by measured production traces on a real cascade: EOU delay P50 554 ms, LLM TTFT P50 566 ms, TTS TTFB P50 243 ms → **perceived latency P50 1,392 ms, P95 3,384 ms** ([Voice Agent Latency Playbook](https://huggingface.co/blog/dvalle08/voice-agent-latency-playbook), n=36 turns).

**Human baseline, which sets the target [MEAS]:** in 10 languages, the modal gap between a question ending and the answer starting is **0–200 ms**, with an overall cross-linguistic median of **+100 ms** and mean +208 ms. — [Stivers et al., PNAS 2009](https://www.pnas.org/doi/10.1073/pnas.0903616106)

**What "feels instant" measures in ms:** the time from *the end of the user's speech* to *the first audible onset of the reply*. Not the model's TTFT, not the upload time. Which means every millisecond we spend between "he stopped talking" and "we started uploading" is paid at the same rate as every millisecond of Whisper. **[INFER, but it is the number every source above measures.]**

### 4.3 Where our own budget is spent

Reading our own code (`lib/mic-state.ts`, `lib/mic-session.ts`, `lib/speech-to-text.ts`, `server/amoji-proxy/worker.js`):

| Stage | Ours | vs the 750–1400 ms budget |
|---|---|---|
| `MIC_SILENCE_MS` after speech | **2 400 ms** | already over budget on its own |
| `MediaRecorder` stop → `onstop` → blob | undocumented, likely 100–400 ms for AAC finalisation | extra |
| POST to Cloudflare Worker | ~1 RTT + worker cold-ish start | extra |
| Worker → Workers AI Whisper (`whisper-large-v3-turbo`, fallback `whisper`) | the model call itself | extra |
| JSON back → `ChatPanel` → LLM → TTS | our normal LLM path | same as everyone |
| **Total, best case** | **≥3.5 s** | "walkie-talkie" ×2 |

**That is the honest arithmetic for symptom (d).** We are, on paper, roughly 2–4× past the walkie-talkie line before the LLM has been asked anything. **[INFER — derived from repo constants + the published budgets; needs a real measurement to confirm, and `window.__amojiMicDiag` already has the tap→close field to do it.]**

---

## 5. Non-English, and Cantonese specifically

### 5.1 What the frontier stacks do

**[DOC] Grok:** language is auto-detected with no configuration; a `language_hint` (BCP-47) can bias transcription, updatable mid-session, plus `keyterms` (≤100 terms) for proper nouns:

> The model automatically detects the input language and responds naturally in the same language — no configuration required… The model is also capable of conversing in additional languages beyond those listed above, with varying degrees of accuracy.
> …seamless code-switching between languages in the same conversation.

The listed 20+ languages include **Chinese (Simplified) `zh`** — **Cantonese is not in the table**; it falls into "additional languages… with varying degrees of accuracy".
— [Speech to Speech §Supported languages, Language hint, Keyterms](https://docs.grok.com/developers/model-capabilities/audio/speech-to-speech)

**[DOC] Gemini:** `inputAudioTranscription` aligns "with the input audio language, if configured", plus a `custom_vocabulary` list (best results ≤100 terms).
— [Live API capabilities](https://aistudio.google.com/docs/live-api/capabilities)

**[DOC] OpenAI, on the *transcription* side (which is what we use):**

> Supported language-code formats include: ISO 639-1 codes, such as `en`, `es`, and `fr`. Selected **ISO 639-3 codes, such as `eng`, `spa`, `yue`, and `cmn`**. Regional `zh` locale codes, such as `zh-cn`, `zh-tw`, and **`zh-hk`**.
>
> — [File transcription](https://developers.openai.com/api/docs/guides/speech-to-text)

So: **`yue` is a legal code for `gpt-transcribe`, and `zh-hk` is a legal code too.** That is a documented path we are not on. Note also that `whisper-1`, `gpt-4o-transcribe` and `gpt-4o-mini-transcribe` are **deprecated with a shutdown date of 2027-02-26** — our relay's OpenAI fallback uses `whisper-1`. **[DOC]**

### 5.2 Whisper's Cantonese failure modes (documented, measured)

| Claim | Number | Source |
|---|---|---|
| `whisper-large-v3` zero-shot Cantonese CER, FLEURS | **58.02 %** | [BuzzASR/cantonese model card](https://huggingface.co/BuzzASR/cantonese) |
| `whisper-large-v3` zero-shot Cantonese CER, Common Voice 25 | **44.11 %** | ibid. |
| `whisper-large-v3` combined CER | **36.44 %** | ibid. |
| Cantonese fine-tune of the *same* base model, combined CER | **13.01 %** | ibid. (2.8× reduction) |
| `whisper-large-v3` on FLEURS `yue_hant_hk` | **20.97 %** | [Qwen3-ASR-Cantonese-HK card](https://huggingface.co/koelony/Qwen3-ASR-1.7B-Cantonese-HK) |
| `whisper-large-v3` on **MCE (Cantonese-English code-switching)** | **24.00 %** | ibid. |
| Qwen3-ASR-1.7B fine-tune, MCE code-switching CER | **5.52 %** | ibid. |
| Qwen3-ASR-1.7B fine-tune, Common Voice `yue` CER | **3.94 %** | ibid. |

**"Cantonese comes back as Mandarin or phonetic English" is precisely the documented failure.** Whisper cannot reliably even *detect* Cantonese:

> whisper large-v3 … whisper detected the language as "zh" (Chinese), instead of "yue", and the transcription becomes written-language format, instead of spoken-language format… it seems what whisper cannot distinguish these two languages
>
> — [openai/whisper discussion #2419](https://github.com/openai/whisper/discussions/2419)

And **forcing `language="yue"` makes it worse, not better** — this is the finding that should change our relay:

> Whichever you pick, forcing `yue` collapses the decoder. Force `zh` instead… Medium + forced yue opens with immediate garbage: `；﹫﹖﹐﹑﹙淪﹐﹖﹑﹍﹏紐﹎…` … Base + forced yue starts coherently but progressively degrades … `In the past, it was only said in the book of Ecclesiastes…` … `而, 而, 而, 而, 而, 而, 而,`
>
> Three failure signatures: language lock backfires; token repetition loops; random language switching.
> — [Augustin Chan, "Whisper Cantonese Transcription: Force zh, Not yue"](https://augustinchan.dev/posts/2026-01-13-whisper-cantonese-transcription-zh-not-yue) **[MEAS — n=1 video, 4 configurations]**

**Our worker does exactly the wrong thing first** (`server/amoji-proxy/worker.js`, `sttAttempts`):

```js
if (lang === 'yue') {
  return [
    { input: { audio, language: 'yue' }, mode: 'yue' },   // ← documented decoder-collapse path
    { input: { audio }, mode: 'auto' },
  ];
}
```

Note the code comment above it already knows: *"`yue` is asked for by name first. If the runtime rejects that language token, the SAME model is retried on bare auto-detect."* — it retries on a *rejection*, but a decoder collapse is not a rejection; it comes back as **successful garbage**, which is then accepted as the user's line. **[INFER — reading the code path; the collapse is documented above.]**

### 5.3 Whisper on quiet audio, and on silence

**On silence — this is not a tuning issue, it is the model: [DOC/MEAS]**

> Out of 301 317 inferences, hallucinations appeared 121 378 times (**40.3 %**), with 11 049 (9.1 %) of them involving looping… Hallucinations for speech augmented with **silence**: Det. Hall. 17.1 %, Bag-of-Hallucinations 67.5 %, Looping 34.1 %.
>
> — [Investigation of Whisper ASR Hallucinations Induced by Non-Speech Audio (arXiv 2501.11378)](https://arxiv.org/abs/2501.11378)

> On average, we found that **1.4 %** of transcriptions in our dataset yielded hallucinations… among the 312 hallucinated transcriptions, 19 % include harms perpetuating violence… **38 %** contain at least one of these types of harms.
> — [Careless Whisper: Speech-to-Text Hallucination Harms (arXiv 2402.08021)](https://arxiv.org/html/2402.08021)

This is exactly the owner's report (`docs/OWNER_JOB_LEDGER.md` J-145: 「有說話嗎? 字幕志愿者 杨茜茜 感谢观看」). Our current mitigation — refuse below `STT_SILENCE_PEAK = 0.006` and deny-list the credit strings — is correct and matches the literature's own advice (VAD before Whisper, silence skipping).

**On quiet-but-real audio — the evidence says gain is NOT the accuracy fix:**

> A file 30 dB quieter returned the same transcript… every one of the four quieter files returned 739 characters and 138 words — the same words, in the same order, from audio a thousand times lower in power.
> — [Normalize Audio Before Transcribing?](https://transcriptreel.com/blog/normalize-audio-before-transcribing-what-30-db-does-to-the-words) **[MEAS, n=1]**

> The likely reason is that the model normalises internally before it starts decoding… **it cannot separate a voice from the noise around it. Both scale by the same factor.** If a recording has a fan at −35 dBFS and a voice at −20 dBFS, normalising raises the fan and the voice together and the gap stays 15 dB.
> — ibid.

Counter-evidence, also real: a 29 s French note with speech RMS **−42.8 dBFS** returned `. . . . . . . .` with normalisation off and a full sentence with it on ([hermes-agent PR #160377](https://github.com/NousResearch/hermes-agent/pull/160377)) **[MEAS, n=1]**. The two results differ because the second case is a *level* problem with acceptable SNR and the first is an *SNR* problem. Practical reading: **peak-normalise before upload because our own silence gate is absolute and our own endpointer is absolute — not because Whisper needs it.** **[INFER]**

Also relevant, and a warning against clever preprocessing:

> DeepFilterNet significantly worsens WER at 0 and −5 dB… the main finding is that preprocessing applied before the model does not improve its robustness… The factor with the greatest impact on robustness is not any processing technique, but **model size**.
> — [Evaluation of the impact of audio signal perturbations on ASR using Whisper](https://hdl.handle.net/10317/25637)

---

## 6. Audio capture on iOS Safari

### 6.1 The constraints: what Safari honours, and what it does with them

| Constraint | Reality on iOS Safari | Source |
|---|---|---|
| `echoCancellation` | **On by default. The only audio constraint WebKit actually uses.** Setting it `false` does **not** reliably turn it off. | [WebKit 311451](https://bugs.webkit.org/show_bug.cgi?id=311451) |
| `echoCancellation: false` | Returns a **stereo track with audio in the left channel only** on a mono device; `channelCount` is ignored; omitting `channelCount` gives no audio at all | [WebKit 281978](https://bugs.webkit.org/show_bug.cgi?id=281978) |
| `noiseSuppression`, `autoGainControl` | Listed as constrainable, but effectively part of the voice-processing chain you cannot selectively disable | [getCapabilities()](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/getCapabilities) — reports `[true,false]` per capability, which is a *claim*, not behaviour |
| Any tuned combination | `OverconstrainedError` on `playAndRecord` sessions and Bluetooth routes — **our own `.382` post-mortem**, `lib/mic-engine.ts` | repo |
| `sampleRate` | Ignored for capture. VPIO requires mic and speaker rates to match, so Safari uses the *rendering* rate and reports it back through `getSettings()` — the docs say so plainly | [WebKit changeset 293664 / bug 239956](https://trac.webkit.org/changeset/293664/webkit) |
| `audioBitsPerSecond` | Honoured within 128–256 kbps for AAC; default **192 kbps** when sample rate ≥ 44.1 kHz | [WebKit changeset 267822](https://trac.webkit.org/changeset/267822/webkit) |
| MediaRecorder container | **MP4 / AAC audio only**; no Opus, no WebM | [WebKit: MediaRecorder API](https://webkit.org/blog/11353/mediarecorder-api/) |

**Practical constraint set for us [INFER, grounded in the above]:** ask for `{ audio: true }` (the OpenAI sample's exact request), read back `track.getSettings()` and log it, and set the bitrate explicitly when the recorder is constructed rather than relying on the default. Do not send `echoCancellation: false` — it is a documented way to get a half-empty stereo track.

### 6.2 `AVAudioSession` modes: VoiceChat vs Measurement — and why web cannot choose

**[DOC] Apple's two modes, and what they do:**

| Mode | Effect | Source |
|---|---|---|
| `voiceChat` | "optimizes the device's tonal equalization for voice and **reduces the set of allowed audio routes** to only those suitable for voice chat… automatically apply `allowBluetoothHFP`". Requires Audio Unit Voice I/O or `setVoiceProcessingEnabled` to get AEC/AGC, otherwise "**it doesn't apply voice-specific processing, like echo cancellation and automatic gain correction**, and disables dynamic processing on input and output, which results in a lower playback level." | [voiceChat](https://developer.apple.com/documentation/avfaudio/avaudiosession/mode-swift.struct/voicechat) |
| `measurement` | "minimize the amount of system-supplied signal processing… uses the primary microphone… **This mode disables some dynamics processing on input and output signals, resulting in a lower-output playback level.**" | [measurement](https://developer.apple.com/documentation/avfaudio/avaudiosession/mode-swift.struct/measurement) |

**The web equivalent is only the *category*, never the *mode* [DOC].** The W3C Audio Session API exposes exactly six types:

> `playback` · `transient` · `transient-solo` · `ambient` · **`play-and-record`** · `auto`
> — [W3C Audio Session WD](https://www.w3.org/TR/audio-session/)

There is no `voiceChat`, no `measurement`, no `defaultToSpeaker`, no `overrideOutputAudioPort`, no `inputGain`. Safari 16.4+ on iOS supports the type property ([caniuse](https://caniuse.com/mdn-api_navigator_audiosession)).

**[DOC] And the type is load-bearing in a way that produces exactly our class of bug:**

> descript sets its AudioSession type to `playback`, and as a result WebKit throws an `InvalidStateError` exception with message "AudioSession category is not compatible with audio capture" when descript calls `getUserMedia`.
> …spec: "If audioSession.[[type]] is not play-and-record or auto, end track."
>
> — [w3c/audio-session#46, filed by a WebKit engineer](https://github.com/w3c/audio-session/issues/46)

Our `lib/mic-engine.ts` already records this as the cause of `.383`'s `InvalidStateError`, and `lib/audio-session.ts` now hands the session to `play-and-record` for every capture. That is correct and matches the WebKit engineer's own advice:

> calling getUserMedia will change the audio session category to "play-and-record" which will switch to the VC level. To make sure "play-and-record" is consistently being used, you can set `navigator.audioSession.type`.
> — [WebKit 236219, comment 6](https://bugs.webkit.org/show_bug.cgi?id=236219)

### 6.3 Why audio can arrive at −38 dBFS

Five candidate mechanisms, ranked by how well each is supported by evidence. **Do not pick one without measuring** — the `X-Amoji-Audio-Peak` / `X-Amoji-Audio-Rms` headers and the `peak:`/`rms:`/`voiced:` fields on the mic trace already exist to answer this.

1. **[DOC] The `playAndRecord` / VC-level duck, and the failure to restore.** The best-documented iOS behaviour in this whole area is that `getUserMedia` switches the audio session to `play-and-record`, which runs audio at the "VC level", and that the level persists after capture ends unless you reset the type:

   > Setting `audioSession.type = 'play-and-record'` BEFORE mic capture and then resetting it to `'playback'` AFTER mic capture ends does fix the 1/2 volume audio issue that was persisting AFTER mic capture.
   > — [WebKit 236219, comment 10](https://bugs.webkit.org/show_bug.cgi?id=236219)

   That comment is about *output* volume, but it documents the same VC-level gain structure that governs input. **[INFER]** if the capture is running through the VC processing chain with the speaker active, an input gain reduction of 20–35 dB is entirely plausible.

2. **[DOC] Voice processing not fully engaged ⇒ no AGC.** Apple, quoted in §6.2: without the voice-processing IO unit or `setVoiceProcessingEnabled`, the system "doesn't apply voice-specific processing, like echo cancellation and **automatic gain correction**, and disables dynamic processing on input and output, which results in a **lower playback level**." If Safari's capture lands in a state where AGC is not applied, a quiet talker stays quiet. **[INFER applied to capture]**

3. **[DOC] Routing to the receiver.** A filed, still-open report describes exactly our shape:

   > Setting `navigator.audioSession.type = "play-and-record"` routes audio playback to the phone receiver. Audio playback is not routed to the default speaker until microphone capture actually begins via getUserMedia()… This behavior affects web applications that implement voice interaction workflows, such as voice chat, speech assistants, voice input + TTS playback.
   > — [WebKit 218012, comment 49 (iOS 18.6, filed 2026-03-16)](https://bugs.webkit.org/show_bug.cgi?id=218012)

   If the route is the receiver rather than the speaker, the *capture* can also be the reduced-gain voice-call path. **[INFER]**

4. **[DOC] The bitrate/format is not the cause.** AAC at 128–256 kbps does not attenuate by 30 dB. Rule this out with evidence, not intuition.

5. **[DOC] `echoCancellation: false` is actively harmful.** Left-channel-only audio on a mono device ([WebKit 281978](https://bugs.webkit.org/show_bug.cgi?id=281978)). If any path in our ladder sends it, one channel is digital silence and any peak/RMS measured over a downmix halves the level — 6 dB, not 30, but free to rule out.

**And the finding that matters most — our own threshold [INFER, high confidence]:**

```
lib/mic-state.ts:121   export const MIC_SILENCE_RMS = 0.012;   // 20·log10(0.012) = −38.4 dBFS
lib/voice-activity.ts:39  export const VAD_FLOOR_MIN = 0.006; // −44.4 dBFS
lib/voice-activity.ts:42  export const VAD_FLOOR_RATIO = 2.2; // → 0.0132 = −37.6 dBFS
lib/speech-to-text.ts:46  export const STT_SILENCE_PEAK = 0.006; // −44.4 dBFS (peak, not RMS)
```

**If the capture really arrives at −38 dBFS RMS, then `MIC_SILENCE_RMS` is not a gate — it is the signal.** Every frame lands at or just under the threshold, `voicedFrames` stays 0, `sawSpeech` never arms, and after `MIC_SILENT_ROUTE_MS` (4 s) the runtime calls `fail('silent-route', 'route:… · voiced:0/N …')` and closes. That is a mechanism for "mic dies after one or two turns" that is completely independent of getUserMedia, permissions, and the audio session — and it would fire **every single time**, which is exactly the shape the owner described (「我再開他又自己關掉」, same short life on every re-open). It also explains Cantonese coming back as Mandarin: a signal at the noise floor is what Whisper hallucinates over.

**Before changing any constant: measure.** Log RMS **and** peak separately, per frame and per turn, on the phone. "−38 dBFS" is ambiguous until we know which one it is. `docs/OWNER_JOB_LEDGER.md` already contains the explicit standing instruction *"Do not raise `MIC_SILENCE_RMS` on a guess (M-1)"* — this report does not override that. It says: **measure, then decide, and prefer a relative floor over an absolute one** (`voice-activity.ts` already does this correctly for the always-on path; the turn path does not).

### 6.4 One held stream per session, or a fresh capture per turn?

This is the question the owner's symptom (a) turns on, and the answer from the bug tracker is unambiguous and slightly awkward.

**[DOC] Repeated `getUserMedia` on iOS is a known failure mode, with a blunt workaround:**

> Calling `getUserMedia` multiple times on the same page (**after stopping the tracks** of the original getUserMedia stream) can cause getUserMedia to fail with `NotReadableError`. After this the tab is broken for further usages of getUserMedia and Safari must be restarted.
> …
> **Workaround: Don't kill the stream, keep it around forever. It's yours now.**
>
> — [WebKit bug 204106](https://bugs.webkit.org/show_bug.cgi?id=204106) (reported iOS 13.2; **RESOLVED CONFIGURATION CHANGED**, 2020-03-23)

That bug is closed, but the shape keeps recurring:

* **[DOC]** `track.stop()` releases the OS handle **asynchronously**, so an immediate re-acquire throws `NotReadableError` "Device in use" for a beat. The field-tested fix is retry with a ~200 ms backoff:

  > Release-before-acquire made switching reliable, but `MediaStreamTrack.stop()` frees the OS device handle asynchronously — so an immediate re-acquire can still throw NotReadableError "Device in use" for a beat.
  > — [rtmp-hub-spot commit 3a0ba8d](https://github.com/NooRotic/rtmp-hub-spot/commit/3a0ba8d76903ca1565dd10f22a84eab3d2f18c2d), and the same proposal in [Mozilla bug 1624053](https://bugzilla.mozilla.org/show_bug.cgi?id=1624053) (~200 ms retry)

  Our `lib/vad.ts` already waits 80 ms after `destroy()` before the next `getUserMedia` — the same instinct, a shorter wait.

* **[DOC] A phone call mutes the track and can leave the recorder reporting `recording` with 0-byte chunks.** Measured systematically:

  > receiving a call during the recording: while the phone is ringing, the `MediaRecorder` state is still `recording`, but the audio track has `muted:true`… accepting a call during the recording, but minimised… we see blobs are now 0 bytes during the phone call.
  > **Workaround:** detect the interruption (`track.onmute`/`onunmute` or consecutive zero-byte chunks), stop the recorder, release the old MediaStream, reacquire getUserMedia, create a new MediaRecorder.
  > — [Call Me Maybe: Debugging MediaStream Interruptions](https://calebchiam.com/writing/2025-04-20-audio-recording)

  And pause/resume is not a substitute: Safari emits empty `dataavailable` on the first pause/resume cycle ([StackOverflow 79448026](https://stackoverflow.com/questions/79448026/safari-mediarecorder-api-empty-dataavailable-events-on-first-pause-resume-cycle)).

* **[DOC] The `audioSession` type flip makes the loudness and routing jump between turns.** If the session drifts back to `playback` between captures, the next capture re-enters `play-and-record` and the level jumps — a documented cause of "the first audio after mic starts is 100 %, then it drops to 50 %" ([WebKit 236219, comment 10](https://bugs.webkit.org/show_bug.cgi?id=236219)).

**Verdict, and it is the consensus of every source above:**

| Approach | Evidence |
|---|---|
| **One stream held for the session** | The original WebKit workaround ("keep it around forever"). It is also the shape the native products must be using, because a native app holds one audio session and one media track for the call **[INFER — neither vendor documents the client]**. It removes the release/re-acquire race entirely. |
| **Fresh capture per turn** | Pays the `NotReadableError`/async-release race, the session-type flip, and the per-turn setup latency, **every turn**, forever. Has to be defended with a retry ladder and a settle delay. |

We already have both: `lib/mic-always-on.ts` (one stream, one lease, Apple-touch only) and `lib/mic-engine.ts` (per-turn ladder). The research says **the always-on shape is the right one, and the per-turn ladder should be the fallback for platforms where the hold fails — not the other way round.** **[INFER, from the four sources above.]**

### 6.5 What production web apps actually do about all this

No first-party production voice app publishes its web capture code, so this section is deliberately thin and mostly **[INFER]** from the API designs:

* They request `{ audio: true }` and nothing else (OpenAI's WebRTC samples, §1.1).
* They stream 100 ms frames rather than uploading a file (xAI's cookbook, §1.2).
* They hold the session type for the whole conversation and do not flip it per turn — an SDK that documents this is doing exactly what we need:

  > the echo cancellation the SDK asks for puts the phone in call mode… Left on `auto`, `navigator.audioSession` switches back to plain playback, louder, whenever the capture pauses… then back again: the agent's voice goes loud, then quiet. **Hold the call route for the whole session**, and lift the voice behind a limiter.
  > — [Alkove docs, "Phones and Safari"](https://alkove.ai/docs/guides/mobile/)

  That is the single most useful third-party production note in this report: **hold `play-and-record` for the whole room, and compensate the *output* with a limiter**, which is precisely what our `lib/audio-session.ts` + audio-attention work already does.

---

## 7. What is genuinely impossible in an iOS Safari web app

Separated deliberately, because these must not be promised to the owner.

| # | Impossible | Why / evidence |
|---|---|---|
| 1 | **Choose `AVAudioSession` mode** (`voiceChat` vs `measurement` vs `videoChat`) | The web API exposes only the 6 AudioSession *types*; `mode` is native-only. [W3C Audio Session](https://www.w3.org/TR/audio-session/) vs [Apple voiceChat](https://developer.apple.com/documentation/avfaudio/avaudiosession/mode-swift.struct/voicechat) **[DOC]** |
| 2 | **Guarantee echo cancellation is on, tunable, or off** | It is on by default and is the only constraint Safari honours; `false` yields left-channel-only audio. No AEC node in Web Audio. [WebKit 311451](https://bugs.webkit.org/show_bug.cgi?id=311451), [281978](https://bugs.webkit.org/show_bug.cgi?id=281978) **[DOC]** |
| 3 | **Read or set input gain / hardware level** | No `AVAudioSession.inputGain` equivalent, no `gain` constraint, no `getCapabilities().volume`. [getCapabilities()](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/getCapabilities) **[DOC]** |
| 4 | **Choose the capture sample rate** | VPIO forces mic rate = speaker rate; Safari reports the realised rate through `getSettings()`. [WebKit 239956](https://trac.webkit.org/changeset/293664/webkit) **[DOC]** |
| 5 | **A continuous recogniser in a home-screen web app** | "SpeechRecognition API is not available in SafariViewController and web apps added to Home Screen for now." — WebKit engineer, [bug 225298 comment 3](https://bugs.webkit.org/show_bug.cgi?id=225298) **[DOC]** |
| 6 | **Unlimited recogniser sessions** | Apple's own framework: "Plan for a one-minute limit on audio duration… the framework stops speech recognition tasks that last longer than one minute." [SFSpeechRecognizer](https://developer.apple.com/documentation/speech/sfspeechrecognizer.md) **[DOC]** — and the recogniser is network-based, so on-device is not guaranteed. |
| 7 | **`continuous = true` behaving reliably on older iOS** | Partial support Safari 14.5–16.7; honoured from 17.0. [caniuse](https://caniuse.com/mdn-api_speechrecognition_continuous), [bcd#19084](https://github.com/mdn/browser-compat-data/issues/19084) **[DOC]** |
| 8 | **Keep capturing while the page is hidden or the screen locks** | Safari suspends the page; the OS takes the mic for higher-priority audio and the UA is *supposed* to mute the track (Media Capture spec, quoted in [Call Me Maybe](https://calebchiam.com/writing/2025-04-20-audio-recording)). Our own `lib/mic-lifecycle.ts` encodes the 1.2 s grace because a hidden page ends the session. **[DOC for the mute; INFER for the general case]** |
| 9 | **True full-duplex with our own AEC** | No AEC in Web Audio; our only lever is a level threshold against our own playback (`ECHO_RATIO`). The native stacks get OS AEC in the voice-processing IO unit. **[DOC/INFER]** |
| 10 | **Raw, unprocessed microphone audio** | Voice processing is applied in the capture path and cannot be bypassed from the page. **[INFER — follows from #2 and Apple's mode model]** |

**Near-misses worth naming as "not impossible, but not free"** — these are the ones most likely to be over-promised:

| Near-miss | The honest boundary |
|---|---|
| A speech-to-speech session with a sub-second turn gap | **Possible**, but it requires streaming frames out and audio in over a realtime socket. `MediaRecorder` → blob → POST → JSON cannot stream: the file does not exist until the turn ends. It is a new transport, not a setting. **[INFER from the transport]** |
| On-device recognition | `SpeechRecognition.processLocally` exists in the spec, but MDN's own note is that "on some browsers, speech recognition uses a server-based recognition engine by default" and it "won't work offline unless you require on-device recognition using `processLocally`" — Safari's support for that flag is not documented as available to this room. **[DOC + INFER]** |
| "Just use a native WKWebView shell" | It does not help: the same WebKit rules apply, the recogniser is still unavailable in a home-screen app, and `AVAudioSession` mode is still not exposed to the page. It changes the icon, not the platform. **[INFER]** |

**What IS possible and worth stating plainly:**

* WebRTC from Safari to a realtime endpoint (OpenAI and xAI both support browser clients; xAI documents `xai-client-secret.` for exactly this). Safari's WebRTC is good enough for ChatGPT-class audio; OpenAI's own sample runs `getUserMedia` → `addTrack` → `<audio>` in Safari.
* `AudioWorklet` on iOS 14.5+ for raw-frame capture at a chosen context rate ([caniuse](https://caniuse.com/mdn-api_audioworklet)).
* Holding one `playAndRecord` session for the whole room ([Alkove](https://alkove.ai/docs/guides/mobile/)).
* Local VAD (Silero via `@ricky0123/vad-web`) — our `lib/vad.ts` already proves this runs.
* Peak normalisation of the recorded blob before upload, entirely locally.

---

## 8. Failure UX: what to do when it cannot hear you

**What the stacks do [DOC, but thin — nobody documents their *failure* copy]:**

* **ChatGPT:** the assistant's replies appear as text while spoken; `cc` shows captions; the transcript lands in the chat afterwards, and OpenAI is careful to disclaim it: *"Voice transcripts are not verbatim records and may not exactly match what was said… especially when speech overlaps, there is background noise, or the conversation moves quickly."* — [ChatGPT Voice help](https://help.openai.com/en/articles/20001274-chatgpt-voice)
* **Claude:** no error state at all for a barge-in — *"If Claude does interrupt you, simply start speaking again—Claude will stop and listen."* And it ships a manual escape hatch for the exact case we are in: *"If you're in a noisy environment or Claude is having trouble distinguishing your voice from background sounds, switch to push-to-talk mode."* — [Use voice mode](https://support.claude.com/en/articles/11101966-use-voice-mode)
* **OpenAI's own advice on when VAD is the wrong tool [DOC]:**

  > For some apps this works surprisingly well – it gives the users control over interactions, **avoids VAD failures**, and it feels snappy because we're not waiting for a VAD timeout.
  > — [Realtime conversations §Push-to-talk](https://platform.openai.com/docs/guides/realtime-conversations)

**The accepted best practice for a failed/unmatched turn is a documented design pattern, not a vibe.** Google's conversation-design guidance is the canonical statement:

> Errors occur when your Action can't move forward because it 1) didn't understand the user's input, or 2) didn't get input… **No Input** — the Action hasn't heard the user's response. **No Match** — the Action can't understand or interpret the user's response in context.
>
> **1st level No Match (rapid reprompt):** Quickly and concisely collect the information again or in another way… **Do not repeat the original prompt verbatim since it will sound robotic.** Rapid reprompts typically combine an apology with a condensed repetition of the original question. **Don't** dwell on or over-explain the error.
>
> **2nd level No Match (escalating detail):** include additional support in the form of options, examples, or visual information… **Don't** repeat the same thing over and over.
>
> — [Google Conversation Design: Errors](https://developers.google.com/assistant/conversation-design/errors)

And the enforcement rule, which is worth copying verbatim as a state machine:

> Dialogflow enforces a combined maximum of **three** no-match and no-input inputs. Once a conversation reaches three collection attempts, your agent will end the conversation with a default response… In all intents that are not fallbacks, **reset the fallback count to 0**.
> — [Dialogflow implementation tips](https://developers.google.com/assistant/df-asdk/dialogflow/tips)

**Mapping to us:** we already have the right *ingredients* — `MicIssue` has 14 named causes, the UI renders `data-mic-detail`, and `mic-miss-hint` ("I didn't catch that") exists. What is missing is (i) a **per-turn escalation counter** with a 3-attempt ceiling and a reset on success, and (ii) an **escalating** second attempt rather than the same hint again. The research says the second attempt must *add information* (e.g. "try again, closer to the phone" or "hold the button while you speak"), not repeat.

**Anti-pattern, named by the sources:** silent failure. Our `heard-nothing` → `error` mapping currently tells the user something; the previous behaviour (a silent close) is the one the ledger records the owner complaining about, twice.

---

## 9. Comparison table

| | **ChatGPT (Live / Advanced)** | **Grok Voice** | **Gemini Live** | **Claude voice mode** | **Us (amoji)** |
|---|---|---|---|---|---|
| **Transport** | WebRTC (LiveKit) client ↔ agent; agent ↔ model over WS **[DOC]** | WebSocket `wss://api.x.ai/v1/realtime`, JSON or binary frames; ephemeral secret for browsers **[DOC]** | WebSocket `BidiGenerateContent` **[DOC]** | Not published. Anthropic document the *feature*, not the pipeline; a third-party report states there is "no native end-to-end real-time audio model" and no public realtime audio API **[report, not vendor]** | `getUserMedia` + `MediaRecorder` → HTTP POST → Worker → Whisper **[repo]** |
| **Audio format in** | PCM16 24 kHz (WS); raw track (WebRTC) **[DOC]** | PCM/µ-law/A-law/Opus, 8–48 kHz; 100 ms chunks recommended **[DOC]** | 16-bit PCM 16 kHz LE **[DOC]** | unknown | AAC in MP4, ~192 kbps default **[DOC WebKit] / [repo]** |
| **Turn detection** | Server. `server_vad` default, `semantic_vad` optional **[DOC]** | Server `server_vad` only, or `null` (manual). **No semantic mode documented** **[DOC]** | Server automatic VAD + sensitivity enums **[DOC]** | undocumented; hands-free "responds to natural pauses" + push-to-talk **[DOC]** | **Local** RMS floor + fixed timer **[repo]** |
| **Endpointing window** | **500 ms** silence default (300 ms prefix padding) **[DOC]** | **200 ms** (`silence_duration_ms` default in LiveKit's official Grok plugin; xAI's own reference omits the knob) **[DOC, SDK-side]** | **≈800 ms** internal default; 500–800 recommended **[DOC]** | unknown | **2 400 ms** **[repo]** |
| **Adaptive / semantic** | `semantic_vad` with `eagerness` low/med/high = 8/4/2 s caps **[DOC]** | Energy VAD only; no semantic mode documented. Vendor claims 97 % on Full Duplex Bench (which measures turn-taking) without describing the mechanism **[CLAIM]** | Sensitivity + silence configurable, not semantic **[DOC]** | unknown | No **[repo]** |
| **Barge-in latency** | Not published. Server cancels + truncates on `speech_started` **[DOC]** | Not published. Automatic on VAD; `response.cancel` manual **[DOC]** | Not published. "Ongoing generation is canceled and discarded" **[DOC]** | "simply start speaking again — Claude will stop and listen" **[DOC]** | threshold `ECHO_RATIO 1.9` / `VOICE_OVER_BAR_RATIO 1.15` **[repo]** |
| **Interruption handling** | Cancel response; **truncate unplayed audio** at `audio_end_ms` so the model knows where it stopped **[DOC]** | Same event set (`conversation.item.truncate`) **[DOC]** | Cancel + **discard**; pending tool calls discarded **[DOC]** | stop and listen; no documented resume | Backchannel → resume at next unplayed segment; new question → switch; music never interrupted **[repo]** |
| **Own-voice suppression** | OS AEC in the voice-processing chain + server-side `noise_reduction: near_field/far_field` **[DOC]** | OS AEC **[INFER]** + in-house VAD **[DOC]** | OS AEC + server VAD **[INFER]** | unknown | Level threshold against own playback + echo-attribution guard **[repo]** |
| **Caption strategy** | Replies as text in the chat while spoken; `cc` captions; transcript after the session, explicitly **not verbatim** **[DOC]** | Live captions only if `input_audio_transcription` with `grok-transcribe`: `input_audio_transcription.updated` = whole-so-far text, "useful for live captions" **[DOC]** | `inputTranscription` + `interimInputTranscription` (low-latency, frequent updates) + `outputTranscription` **[DOC]** | Speech auto-populates the chat input; transcript in history **[DOC]** | Mic trace line only (`__amojiMicDiag`), no live caption **[repo/ledger: "true word-by-word live captions on iOS remain impossible"]** |
| **Failure UX** | No published failure copy; transcript disclaimer covers mishearings | No published failure copy (the API does emit `input_audio_buffer.timeout_triggered` for a silent user, which is the closest documented hook) | No published failure copy | Push-to-talk offered as the fallback for noise **[DOC]** | 14 named `MicIssue`s, inline hint, `data-mic-detail`; **no escalation counter** **[repo]** |
| **Published latency** | **232 ms min / 320 ms avg** (GPT-4o, vendor) **[DOC]**; **1.68–1.86 s measured** on Realtime-API WebRTC, Jan 2025 **[MEAS]** | **<1 s** **[CLAIM]**; **0.81 s** avg TTFA (AA Big Bench Audio), 0.70 s for v2 **[MEAS]**; **<700 ms** **[CLAIM]** | Not published as a turn gap; field median **3.92 s** for a Gemini 3.7 Flash cascade **[MEAS]** | Not published | **≥3.5 s** estimated from our own constants **[INFER]** |

---

## 10. What we should copy — ranked by impact on *our* symptoms

Ranked by (expected effect on a real phone report) ÷ (risk of making it worse). **Nothing here is a licence to skip a measurement**; the ledger's M-1 rule stands.

### Rank 1 — Find out what "−38 dBFS" is, then move the endpointer off the absolute floor. *(fixes (b), and probably (a) and (c))*

**Copy:** the others never gate on an absolute level. They gate on *silence duration* (a time), or on a *semantic* score, or on a *relative* floor. Our turn path gates on `RMS ≥ 0.012` — **−38.4 dBFS** — which is the reported capture level.

**Do:**
1. Log RMS **and** peak per frame, and the max/median per turn, on the phone. We already send `X-Amoji-Audio-Peak`/`X-Amoji-Audio-Rms` and write `peak:`/`rms:`/`voiced:` on the trace.
2. Only then: move the turn path to the **relative floor** the always-on path already uses — `max(VAD_FLOOR_MIN, floor × VAD_FLOOR_RATIO)` with a slow-tracking floor `VAD_FLOOR_EASE = 0.06` (`lib/voice-activity.ts:39–47`). That code is the model to copy *inside our own repo*.
3. Keep `STT_SILENCE_PEAK` as a **peak** gate (it is one: 0.006 peak = −44 dBFS peak, which is genuinely nothing). Do not conflate the two units again.

**Evidence:** [Gemini's own warning about absolute windows](https://aistudio.google.com/docs/live-api/capabilities); our `voice-activity.ts` header, which already records that *"An absolute `MIC_SILENCE_RMS = 0.012` armed on room tone and closed turns mid-sentence."*

### Rank 2 — Cut the 2 400 ms endpointing window to ~500–700 ms, and let the transcript grow instead of waiting for certainty. *(fixes (d))*

**Copy:** OpenAI ships **500 ms** as the default and calls it the fast path; Grok's official LiveKit plugin ships **200 ms**; Gemini recommends **500–800 ms** (its internal default ≈800 ms); LiveKit's own default is 500 ms (300 ms with the turn detector); Deepgram recommends 300–500 ms for conversation. We are at **2 400 ms** — 5–12× every one of those — and we then *also* pay the upload.

**Do:** `MIC_SILENCE_MS` 2 400 → **600 ms**, with the existing `MIC_SPEECH_FRAMES` arming kept. If that cuts him off mid-sentence, the correct next move is the **semantic** option (Rank 3), not back to 2 400.

**Evidence:** [OpenAI server VAD defaults](https://developers.openai.com/api/reference/resources/realtime/server-events) · [Gemini 500–800 recommendation](https://aistudio.google.com/docs/live-api/capabilities) · [LiveKit min_delay 0.5 s](https://docs.livekit.io/reference/agents/turn-handling-options/) · [Deepgram 300–500](https://developers.deepgram.com/docs/understand-endpointing-interim-results.mdx).

### Rank 3 — Cheap semantic endpointing: don't end the turn on a trailing connector. *(fixes (d) without re-breaking (a))*

**Copy the idea, not the infrastructure.** We cannot call `semantic_vad`. But the *behaviour* is a 40-line classifier over the interim transcript + a longer timeout: OpenAI's is literally "low probability ⇒ wait for a timeout; high ⇒ don't wait", with caps at 2/4/8 s.

**Do:** if the (cheap, local) partial text ends in a trailing connective — 「同埋」「跟住」「but」「and」「因為」, a bare 「咁」 — extend the window once, to at most ~1.5 s. Otherwise close at 600 ms. The always-on path already has `lib/mic-interruption.ts` as a pure decision table; this belongs in the same shape.

**Evidence:** [semantic_vad description and eagerness caps](https://platform.openai.com/docs/guides/realtime-vad); [ElevenLabs `turn_probability` ≥ 0.9 commits, VAD still active as a floor](https://elevenlabs.io/docs/eleven-api/guides/how-to/speech-to-text/realtime/transcripts-and-commit-strategies) — that two-signal design is the cheap version of the same thing.

### Rank 4 — Stop asking Whisper for `yue`. Ask for `zh`, or stop using Whisper for Cantonese. *(fixes (c))*

**Copy:** none of the frontier voice stacks runs a per-turn Whisper call for the conversation at all. If we must keep Whisper, the documented best configuration for Cantonese is **`language: "zh"`**, *not* `yue` — forcing `yue` causes decoder collapse at every model size tested. And Whisper cannot reliably distinguish Cantonese from Mandarin even for detection, so the *output* may still come back in written Chinese; that is the model, not a bug in our prompt.

**Do, in order of certainty:**
1. Change the relay's `yue` attempt to `zh` (keep `auto` as the fallback). This is a documented improvement over a documented failure mode, and it is a one-line change.
2. Add `keyterms`/prompt biasing per the vendor's own advice for names (`keywords` for `gpt-transcribe`, up to ~100 terms) — but **never on silence**, which is the hallucination trigger the worker's comments already warn about.
3. Set a **quality gate**: if the returned text is <2 characters or contains only the hallucination family, treat it as `no-speech` rather than the user's line. (Worker already does most of this.)
4. The real fix, if (c) survives 1–3: a Cantonese-capable ASR. Documented gap: **36 % CER → 4–13 % CER**. Options with published numbers: Qwen3-ASR-Cantonese-HK (3.89 % FLEURS, 5.52 % code-switching) or a Whisper Cantonese fine-tune (9.62 % CV). Note these are model-card numbers from the authors, not neutral benchmarks — treat as **[MEAS, vendor-adjacent]**.

**Evidence:** [Whisper `yue` decoder collapse](https://augustinchan.dev/posts/2026-01-13-whisper-cantonese-transcription-zh-not-yue) · [Whisper can't detect `yue`](https://github.com/openai/whisper/discussions/2419) · [BuzzASR CER table](https://huggingface.co/BuzzASR/cantonese) · [Qwen3-ASR-Cantonese-HK CER table](https://huggingface.co/koelony/Qwen3-ASR-1.7B-Cantonese-HK) · [OpenAI `languages`/`keywords`/`prompt`](https://developers.openai.com/api/docs/guides/speech-to-text).

### Rank 5 — Peak-normalise the recorded blob before upload. *(fixes (b)'s downstream effects, cheap and reversible)*

**Copy:** none of the frontier stacks normalise, because none of them uploads a file. But *our* pipeline has an absolute silence gate and an absolute endpointer downstream, so a quiet capture is penalised twice — once by the gate and once by the model's tendency to hallucinate on near-noise.

**Do:** after `onstop`, decode the blob locally (we already do, for the peak), compute **true peak**, and if `peak < −12 dBFS`, re-render through a gain that lands the peak at **−3 dBFS** (−1 dBFS per the SoX practice, −3 for safety against AAC rounding), then upload that. Linear gain only — **no compression, no denoise**: the literature reports preprocessing before Whisper does not improve robustness and DeepFilterNet *worsens* WER at 0 and −5 dB.

**Evidence:** [SoX `norm -1` practice and why not compression](https://boostn.ai/en/app/blog/arbeiten-mit-ki/speech-voice-modelle/better-speech-recognition-boostn-cli-normalization-whisper-model/) · [30 dB attenuation returns the same transcript ⇒ gain is not the accuracy fix by itself](https://transcriptreel.com/blog/normalize-audio-before-transcribing-what-30-db-does-to-the-words) · [preprocessing does not improve robustness; model size does](https://hdl.handle.net/10317/25637) · [one real case where normalisation recovered an unintelligible −42.8 dBFS note](https://github.com/NousResearch/hermes-agent/pull/160377).

### Rank 6 — Hold one capture for the room; make the per-turn ladder the fallback. *(fixes (a))*

**Copy:** a native voice app holds one media track and one audio session for the entire conversation — that is what a `playAndRecord` session *is*, and it is the shape WebKit's own bug report recommends for repeated capture **[DOC for the workaround, INFER for the native stacks]**. The documented iOS workaround for repeated-`getUserMedia` breakage is literally *"Don't kill the stream, keep it around forever."*

**Do:** on Apple touch, route turns through the **held stream** (`lib/mic-always-on.ts` already does this) and cut segments locally with the relative-floor VAD. Keep `lib/mic-engine.ts`'s ladder for the case where the hold cannot open. When a turn *must* open a fresh stream: `play-and-record` **before** the call, `getUserMedia` in the tap's task, and **~200 ms + retry** on `NotReadableError` rather than a single 80 ms settle.

**Evidence:** [WebKit 204106 workaround](https://bugs.webkit.org/show_bug.cgi?id=204106) · [async device release ⇒ 200 ms retry](https://github.com/NooRotic/rtmp-hub-spot/commit/3a0ba8d76903ca1565dd10f22a84eab3d2f18c2d) · [call interruption ⇒ reinit, never pause/resume](https://calebchiam.com/writing/2025-04-20-audio-recording) · [hold the call route for the session](https://alkove.ai/docs/guides/mobile/).

### Rank 7 — Escalating failure copy with a 3-attempt ceiling. *(fixes the experience of all four symptoms)*

**Copy:** Google's two-level reprompt + three-attempt ceiling + reset-on-success. Never repeat the same hint verbatim. Second attempt adds *information*, not volume.

**Do:** a per-turn counter in the mic state machine (`mic-machine.ts` already models `failed(reason, issue)` — add `attempt: 1|2|3`). Attempt 1: 「我聽唔到，再講一次？」 Attempt 2: adds a cause-specific hint from `MicIssue` (e.g. `heard-nothing` → 「近啲個咪講」; `silent-route` → 「試下唔好用耳機」). Attempt 3: offer the **push-to-talk** path explicitly — which is Claude's documented answer to exactly this, and OpenAI's documented answer to "avoids VAD failures".

**Evidence:** [Google Conversation Design: Errors](https://developers.google.com/assistant/conversation-design/errors) · [Dialogflow 3-attempt ceiling](https://developers.google.com/assistant/df-asdk/dialogflow/tips) · [Claude push-to-talk fallback](https://support.claude.com/en/articles/11101966-use-voice-mode) · [OpenAI push-to-talk guidance](https://platform.openai.com/docs/guides/realtime-conversations).

### Rank 8 — Caption the assistant's reply as text while it speaks. *(does not fix a symptom; removes the cost of a misheard turn)*

**Copy:** ChatGPT shows the reply as text *while* it is spoken, with `cc`; Gemini streams `outputTranscription`; Grok streams `output_audio_transcription.updated`. We already have the reply text — it is the input to TTS. Showing it is nearly free, and it makes a Cantonese mis-transcription survivable because the user can see what she actually said and correct it.

**Explicitly do not promise:** live word-by-word **user** captions on iOS. That needs a continuous recogniser, which iOS Safari will not grant this room (see [§7](#7-what-is-genuinely-impossible-in-an-ios-safari-web-app)), and the ledger already records this as impossible.

### Rank 9 — Do the transport change, later, on purpose. *(the only real fix for (d), and it is a rewrite)*

**Copy:** both stream **short audio frames in, and audio back out**, over one long-lived connection, with the turn decision made where the audio already is (xAI recommend 100 ms PCM chunks; OpenAI use PCM16 24 kHz over the realtime socket). That removes *by construction*: the 2 400 ms wait, the `MediaRecorder` finalisation, the upload, the Whisper call, and the "turn died in transit" failure class. It is what makes them 0.8–1.8 s while we are ≥3.5 s.

**Do not do this as a fix.** It is a new architecture: a realtime endpoint, an audio worklet, a playout buffer, and a barge-in path. It belongs in its own branch, its own PR, and its own ledger row, and it is gated on Ranks 1–7 landing first — because if the capture is at −38 dBFS, streaming it faithfully will not help.

**Evidence:** [LiveKit/OpenAI architecture](https://livekit.com/blog/openai-livekit-partnership-advanced-voice-realtime-api) · [xAI 100 ms frames + parallel init](https://docs.grok.com/developers/model-capabilities/audio/speech-to-speech) · [field benchmark: S2S 0.81 s vs cascade 2.68–3.92 s](https://doi.org/10.5281/zenodo.24689609).

### Things the research says **not** to copy

| Tempting | Why not |
|---|---|
| Turn `echoCancellation: false` on to "get raw audio" | Documented left-channel-only stereo on a mono device ([281978](https://bugs.webkit.org/show_bug.cgi?id=281978)), and it does not restore the level ([311451](https://bugs.webkit.org/show_bug.cgi?id=311451)). |
| Add AGC/denoise/compression before upload | Preprocessing before Whisper does not improve robustness; DeepFilterNet worsens WER at 0/−5 dB ([study](https://hdl.handle.net/10317/25637)). Linear peak gain only. |
| Put a Cantonese **prompt** on Whisper | The worker's own comment records that it made silence come back as invented Cantonese/Mandarin; the literature agrees prompts are hallucination triggers. |
| Raise `MIC_SILENCE_RMS` | Ledger M-1: *"Do not raise `MIC_SILENCE_RMS` on a guess."* The direction of travel is a **relative** floor, not a higher absolute one. |
| Shorten the window *and* keep a fixed absolute floor | That converts a slow mic into a mic that cuts off — the documented "too low (100–200 ms)" failure in [Gemini's guidance](https://aistudio.google.com/docs/live-api/capabilities). |
| Promise Measurement-mode capture | Not reachable from the web (§7 #1). |

---

## 11. Open questions this research could not close

1. **Grok's silence window is not published in xAI's own reference.** It is only visible as the default in LiveKit's official SpaceXAI plugin (`silence_duration_ms = 200`), which is a client default the server accepts rather than a vendor statement. No semantic mode is documented for Grok at all, so anything stronger than "server VAD, 200 ms default via the official SDK" would be invented.
2. **No vendor publishes a barge-in latency in milliseconds.** LiveKit publishes a 500 ms `min_duration` floor and a false-interruption timeout; that is the closest published number and it is a *filter*, not a latency.
3. **No first-party production web voice app publishes its capture code.** §6.5 is therefore thin, and is mostly inference from API design plus one SDK's documented production note (Alkove).
4. **Whether Safari's `playAndRecord` capture applies AGC at all** is not documented anywhere I could find. It is the single most important unknown for symptom (b), and it is measurable on the phone in one afternoon with a known-loud source.
5. **`STT_SILENCE_PEAK` is a peak and `MIC_SILENCE_RMS` is an RMS.** Every comparison between them that treats them as one scale is wrong by the crest factor of speech (typically 12–18 dB). This deserves a one-line unit note in both files.

---

## Appendix A — Citation index

Vendor documentation and API references
- OpenAI: [VAD guide](https://platform.openai.com/docs/guides/realtime-vad) · [Realtime conversations](https://platform.openai.com/docs/guides/realtime-conversations) · [server events](https://developers.openai.com/api/reference/resources/realtime/server-events) · [client events](https://developers.openai.com/api/reference/resources/realtime/client-events/) · [WebRTC guide](https://platform.openai.com/docs/guides/realtime-webrtc) · [file transcription](https://developers.openai.com/api/docs/guides/speech-to-text) · [transcription API](https://developers.openai.com/api/reference/resources/audio/subresources/transcriptions/methods/create/) · [GPT-4o system card](https://cdn.openai.com/gpt-4o-system-card.pdf) · [Hello GPT-4o](https://openai.com/index/hello-gpt-4o/) · [ChatGPT Voice help](https://help.openai.com/en/articles/20001274-chatgpt-voice)
- xAI/Grok: [Speech to Speech](https://docs.grok.com/developers/model-capabilities/audio/speech-to-speech) · [Voice API reference](https://docs.grok.com/developers/rest-api-reference/inference/voice) · [Voice overview](https://docs.grok.com/developers/model-capabilities/audio/voice) · [Live Interpreter cookbook](https://docs.grok.com/cookbook/examples/live-interpreter) · [Voice Agent API](https://grok.com/news/grok-voice-agent-api) · [Voice 3.0](https://grok.com/news/grok-voice-3)
- Google: [Live API capabilities](https://aistudio.google.com/docs/live-api/capabilities) · [Live WebSocket API](https://aistudio.google.com/api-reference/live) · [AutomaticActivityDetection](https://googleapis.github.io/js-genai/release_docs/interfaces/types.AutomaticActivityDetection.html) · [Configure language and voice](https://docs.cloud.google.com/gemini/platform/models/live-api/configure-language-voice) · [Conversation Design: Errors](https://developers.google.com/assistant/conversation-design/errors) · [Dialogflow tips](https://developers.google.com/assistant/df-asdk/dialogflow/tips)
- Anthropic: [Use voice mode](https://support.claude.com/en/articles/11101966-use-voice-mode) · [Claude Academy](https://academy.claude.com/tutorials/how-to-choose-between-voice-mode-and-dictation) · [low-latency STT→Claude→TTS cookbook](https://github.com/anthropics/claude-cookbooks/blob/main/third_party/ElevenLabs/low_latency_stt_claude_tts.ipynb) — note this is a *cascade*, not a realtime audio API · third-party report on Anthropic's voice plans: [TestingCatalog](https://www.testingcatalog.com/anthropic-might-be-developing-its-own-voice-models/) **[not vendor]**
- Frameworks: [LiveKit turn detector](https://docs.livekit.io/agents/logic/turns/turn-detector/) · [turn-handling options](https://docs.livekit.io/reference/agents/turn-handling-options/) · [turn-taking tuning](https://docs.livekit.io/agents/logic/turns/tuning/) · [adaptive interruption](https://docs.livekit.io/agents/logic/turns/adaptive-interruption-handling/) · [LiveKit SpaceXAI/Grok plugin (documents Grok's `silence_duration_ms=200` default)](https://docs.livekit.io/agents/models/realtime/spacexai/) · [Turn Detector v1.0](https://livekit.com/blog/solving-end-of-turn-detection) · [Deepgram endpointing](https://developers.deepgram.com/docs/endpointing) · [Deepgram utterance end](https://developers.deepgram.com/docs/utterance-end) · [ElevenLabs commit strategies](https://elevenlabs.io/docs/eleven-api/guides/how-to/speech-to-text/realtime/transcripts-and-commit-strategies) · [ElevenLabs conversation flow](https://elevenlabs.io/docs/eleven-agents/customization/conversation-flow) · [vad-web API](https://docs.vad.ricky0123.com/user-guide/api/)

Apple / WebKit / standards
- [AVAudioSession.Mode.voiceChat](https://developer.apple.com/documentation/avfaudio/avaudiosession/mode-swift.struct/voicechat) · [Mode.measurement](https://developer.apple.com/documentation/avfaudio/avaudiosession/mode-swift.struct/measurement) · [SFSpeechRecognizer](https://developer.apple.com/documentation/speech/sfspeechrecognizer.md)
- WebKit bugs: [311451 degraded quality with mic](https://bugs.webkit.org/show_bug.cgi?id=311451) · [281978 echoCancellation:false ⇒ left channel](https://bugs.webkit.org/show_bug.cgi?id=281978) · [218012 volume drop on mic grant](https://bugs.webkit.org/show_bug.cgi?id=218012) · [236219 volume drop while capturing](https://bugs.webkit.org/show_bug.cgi?id=236219) · [230902 WebRTC audio too low](https://bugs.webkit.org/show_bug.cgi?id=230902) · [204106 repeated getUserMedia ⇒ NotReadableError](https://bugs.webkit.org/show_bug.cgi?id=204106) · [225298 recogniser unavailable](https://bugs.webkit.org/show_bug.cgi?id=225298) · [changeset 293664 VPIO sample rate](https://trac.webkit.org/changeset/293664/webkit) · [changeset 267822 AAC bitrate](https://trac.webkit.org/changeset/267822/webkit) · [MediaRecorder API blog](https://webkit.org/blog/11353/mediarecorder-api/)
- Standards / MDN: [W3C Audio Session WD](https://www.w3.org/TR/audio-session/) · [w3c/audio-session#46](https://github.com/w3c/audio-session/issues/46) · [getCapabilities()](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/getCapabilities) · [getSettings()](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/getSettings) · [SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) · [caniuse: audioSession](https://caniuse.com/mdn-api_navigator_audiosession) · [caniuse: AudioWorklet](https://caniuse.com/mdn-api_audioworklet) · [caniuse: continuous](https://caniuse.com/mdn-api_speechrecognition_continuous) · [bcd#19084](https://github.com/mdn/browser-compat-data/issues/19084)

Independent measurement, teardown, production notes
- [webrtcHacks: OpenAI & WebRTC Q&A](https://webrtchacks.com/openai-webrtc-qa-with-sean-dubois/) · [webrtcHacks: measuring Realtime API latency](https://webrtchacks.com/measuring-the-response-latency-of-openais-webrtc-based-real-time-api/) · [LiveKit/OpenAI partnership](https://livekit.com/blog/openai-livekit-partnership-advanced-voice-realtime-api) · [LiveKit/xAI partnership](https://livekit.com/blog/xai-livekit-partnership-grok-voice-agent-api) · [Magica / Artificial Analysis numbers](https://magica.com/news/grok-voice-3-0-speech-to-speech-model) · [Corsen Academy on Grok VAD](https://academy.corsen.ai/courses/grok-xai/grok-voice-agent-api/6/)
- [Voice Agent Latency Budget](https://softcery.com/lab/voice-agent-latency-budget-microphone-to-speaker) · [Voice Agent Latency Playbook](https://huggingface.co/blog/dvalle08/voice-agent-latency-playbook) · [Field latency of voice agents (Zenodo)](https://doi.org/10.5281/zenodo.24689609) · [Stivers et al., PNAS 2009](https://www.pnas.org/doi/10.1073/pnas.0903616106)
- [Call Me Maybe: MediaStream interruptions](https://calebchiam.com/writing/2025-04-20-audio-recording) · [Alkove: Phones and Safari](https://alkove.ai/docs/guides/mobile/) · [rtmp-hub-spot NotReadableError retry](https://github.com/NooRotic/rtmp-hub-spot/commit/3a0ba8d76903ca1565dd10f22a84eab3d2f18c2d) · [Mozilla bug 1624053](https://bugzilla.mozilla.org/show_bug.cgi?id=1624053) · [Safari pause/resume empty dataavailable](https://stackoverflow.com/questions/79448026/safari-mediarecorder-api-empty-dataavailable-events-on-first-pause-resume-cycle)

ASR quality
- [Whisper hallucinations on non-speech (arXiv 2501.11378)](https://arxiv.org/abs/2501.11378) · [Careless Whisper (arXiv 2402.08021)](https://arxiv.org/html/2402.08021) · [Whisper `yue` decoder collapse](https://augustinchan.dev/posts/2026-01-13-whisper-cantonese-transcription-zh-not-yue) · [Whisper can't detect `yue`](https://github.com/openai/whisper/discussions/2419) · [BuzzASR/cantonese](https://huggingface.co/BuzzASR/cantonese) · [Qwen3-ASR-Cantonese-HK](https://huggingface.co/koelony/Qwen3-ASR-1.7B-Cantonese-HK) · [Whisper preprocessing study](https://hdl.handle.net/10317/25637) · [normalisation practice](https://boostn.ai/en/app/blog/arbeiten-mit-ki/speech-voice-modelle/better-speech-recognition-boostn-cli-normalization-whisper-model/) · [30 dB attenuation test](https://transcriptreel.com/blog/normalize-audio-before-transcribing-what-30-db-does-to-the-words) · [hermes-agent gain normalisation PR](https://github.com/NousResearch/hermes-agent/pull/160377)

## Appendix B — Repo files this report reasons about (read, not modified)

| File | Why it matters here |
|---|---|
| `apps/web/lib/mic-state.ts` | `MIC_SILENCE_MS = 2400`, `MIC_SILENCE_RMS = 0.012` (−38.4 dBFS), `MIC_SPEECH_FRAMES = 2`, `MIC_TURN_MS = 25000`, `MIC_SILENT_ROUTE_MS = 4000` |
| `apps/web/lib/voice-activity.ts` | the **relative** floor model that should be copied into the turn path: `VAD_FLOOR_MIN 0.006`, `VAD_FLOOR_RATIO 2.2`, `VAD_FLOOR_EASE 0.06`, `VAD_FLOOR_MAX 0.09`, `ECHO_RATIO 1.9`, `VOICE_OVER_BAR_RATIO 1.15` |
| `apps/web/lib/mic-session.ts` | per-frame RMS measurement, `sawSpeech` arming, `silent-route` verdict, 120 ms poll |
| `apps/web/lib/mic-engine.ts` | the 5-rung capture ladder and why `{ echoCancellation, noiseSuppression, autoGainControl }` is the `OverconstrainedError` suspect |
| `apps/web/lib/vad.ts` | Silero/`vad-web` in the browser: 0.5 / 0.35 / 250 ms / 300 ms, and the 80 ms release settle |
| `apps/web/lib/mic-always-on.ts` | the held-stream shape the research endorses |
| `apps/web/lib/speech-to-text.ts` | `STT_SILENCE_PEAK = 0.006` (**peak**), `X-Amoji-Audio-Peak`/`Rms`, `languageHint('yue')` |
| `apps/web/lib/mic-lifecycle.ts` | 1.2 s hidden grace — the page-lifecycle constraint, made explicit |
| `server/amoji-proxy/worker.js` | `STT_MODELS` (Whisper turbo → base), `sttAttempts()` (`yue`-first), the credit deny-list, the "no prompt" rule |
