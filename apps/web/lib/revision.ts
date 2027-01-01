// Amoji revision stamp — bump on every shipped change so the splash,
// status plate and selftest all agree on what's live.
// r2026-10-05.101: upright+ready gate on model load — rotated-root (Z-up)
// VRM exports are un-tilted at calibration time (no more lying-flat
// startups, generic VRM 0.x rigs included), and the avatar stays hidden
// until textures decode + the first pose/clip frame is applied + two lit
// frames present (no more black first frames on iPhone Safari).
// r2026-10-05.102: honest loading UI (byte progress, then an indeterminate
// "preparing…" while the reveal gate waits — no more frozen 99%), compact
// opaque status pill that stays clear of her face, avatar on-screen clamp
// (hips X/Z clip clamp + per-frame root clamp), and voice/SFX disentangle
// (movement foley + ambient ticks hold during speak attempts; the
// "bell/typing" sounds were taichi chimes / twinkle pings / cricket ticks
// firing from lib/sfx.ts while every TTS tier stayed silent).
// r2026-10-05.103: relaxed hands + shoulder ROM clamp — the library idles
// animate body bones only (standard_idle.vrma maps zero finger bones;
// weightShift.vrma only thumb/index chains), so a gently curled finger
// baseline is calibrated once and re-applied every frame (fingers a clip
// actually animates stay the mixer's), and the upper arm's outward swing
// is floored at ~8.6° past plumb, gated at/below horizontal so dance
// crosses and overhead waves stay free.
// r2026-10-05.104: selection-card busts are now runtime-rendered one-frame
// thumbnails (each model loads once, renders ONE frame offscreen, caches
// the dataURL in memory + sessionStorage, lazy via IntersectionObserver, serial
// queue, full GL disposal — no more 29 live WebGL streams); ModelPreview keeps
// only the big preview chip with the base-path URL bug fixed (modelUrl in
// asset.ts). Cast grows to 33 with four genuinely free direct-URL VRMs from
// test157t/VRM-Assets-Pack-For-Silly-Tavern (Aera #30, Dhahlia #31, Onyx #32,
// Velara #33), each with poses, poke style, look, voice matrix, laugh/ouch
// archetype and full idle/poke banks.
// r2026-10-05.105: selection rows remember their scroll offset in
// sessionStorage (select ⇄ change reopens exactly where you left off) and
// open centered on the currently selected tile on a fresh entry; a new pick
// re-centers smoothly and becomes the next entry's anchor. Tile buttons now
// carry data-row-item ids so HScrollRow can find the selected one.
// r2026-10-05.106: the eat / dine move kinds get REAL one-shot clips — the
// closest hand-to-mouth performances in the verified-live 3dchat library
// (eat → smoking.vrma, repetitive pinched-finger hand-to-mouth ≈ steady
// bites; dine → blowAKiss.vrma, one graceful hand raise to lips ≈ a toast /
// sip — no literal eating clip exists in any reachable free VRMA source), and
// the idle pool grows three finger-rich 3dchat idles (plotting /
// searchingPockets / happyIdle — verified live to key every finger chain),
// placed early in the rotation. CompanionCanvas IDLE_SOURCES / PERF_SOURCES /
// MOVE_CLIP + scripts/fetch-anims.mjs mirror list.
// r2026-10-05.107: no 360° head spins — the clip-mode additive head life
// (r97) was a raw euler += that accumulated into full turns whenever the
// playing clip(s) carried no head track; it now rebuilds from an explicit
// base each frame (refreshed only when the mixer rewrote the bone) and the
// added offset is ROM-clamped to a human neck (±45° pitch / ±80° yaw /
// ±25° roll). Library clips keep full head freedom.
// r2026-10-05.108: neutral daylight lighting — the indoor rig's warm cream
// key ('#fff6ec') read as an orange cast against the warm ember/neon
// backdrops; ONE neutral rig (cool-sky hemisphere + white sun key + cool
// fill) now lights every backdrop regardless of setting, and ACES filmic
// tone mapping at exposure 1.0 pins the color pipeline. Lights are built
// once in the single canvas effect — no rig is ever stacked or duplicated.
// r2026-10-05.109: intermittent "character renders all black" hardening —
// the texture gate now sweeps every texture-typed property (MToon
// shade/rim/matcap included), a texture that errored (iPhone network
// hiccup) is neutralized after 4s (null map + lifted base color + floored
// shade color) instead of holding the gate hostage until the 25s watchdog
// revealed a black model; MToon shadeColor is floored at mount; a whisper
// of flat ambient guarantees no material state can render pure black; a
// 60-frame NaN sweep resets any corrupt quaternion/scale; and the reveal
// gate re-compiles shaders on its first passing frame.
// r2026-10-05.110: agent-zip recovery — the four other agents' handoff zips
// were extracted and inventoried (kimi/workbuddy share one project; cursor
// is code-only; spark is a 2D dating app with no 3D assets). Recovered and
// shipped: (1) the Marin Kitagawa VRM as new character "Marin K." #34
// (cast/kitagawa.vrm — stored under the kitagawa name per the marin
// copyright ban; learning-only per Master Simon, swapped before release),
// (2) 31 VRMA clips incl. five finger-rich idles (IdleNeutral / IdleChinHand
// / IdleHug / IdleSassy / Impatient — 300–800KB, every finger chain
// keyframed) now early in the idle rotation, (3) five EMOTION PERFORMANCE
// moves — cheer / clap / idea / goodbye / blush fire real keyframed clips
// (Cheer / Clapping / Idea / Goodbye / Blush) on encouraging words, praise,
// farewells and bright ideas, so her cheer-ups are body language, not just
// smile blendshapes. Cast 33 → 34.
// r2026-10-05.111: voice gesture-gate auto-replay. Live PC diagnosis (the
// voice-debug page + the amoji:voice-status bus on the real app) proved the
// chain itself is healthy — the edge socket is simply dead on this network
// (instant WS ERROR, fast-fails to tier 2) and both audible tiers speak
// through browser autoplay gates: desktop Chrome (130+) gates
// speechSynthesis and media playback on user activation, and the transient
// half expires ~5s after a click — exactly when a slow LLM reply lands, so
// every tier returns 'not-allowed' and the line is lost unheard. Now any
// gesture-gate failure (gtts NotAllowedError, synth 'not-allowed') stashes
// the line and re-speaks it on the NEXT real pointerdown (45s freshness,
// one replay, newer lines win by natural overwrite).
// r2026-10-05.113: "she still falls to a very low position when the first
// talk starts" — ROOT CAUSE FOUND in the library source: three-vrm-animation
// 3.5.5 names its humanoid tracks `J_Bip_C_Hips.position` (bare node name,
// NO leading dot), but rebaseClipHips (r79/r94/r98) looked for a dot-wrapped
// `.J_Bip_C_Hips.` tag — which matched NOTHING, so every hips rebase since
// r79 was a silent no-op and foreign-rig performance clips kept their raw
// baked hips-Y: she sank the moment a MOVE_CLIP performance (hello/sing/
// dance/cheer) fired at the first reply, then popped back when the idle
// returned. The matcher now reduces every binding path (bare / dot /
// .bones[Name] forms) to its bare node name before comparing — the r103
// bone-scan logic — so all three forms match and future clip sources are
// covered too. Hips quaternion rebasing (facing fix) now actually applies
// as well.
// r2026-10-05.115: SKELETON POKE POINTS + HAND DRAG (Master Simon). A poke
// no longer lands as one generic flinch: the raycast hit point is compared
// against the humanoid probe bones (head/neck, chest/spine, shoulders+arm
// chains, hips+upper legs) and the NEAREST one decides the zone — head pokes
// snap the head back with a barely-moving torso, arm pokes flinch only that
// arm with a lean-away twist, belly pokes double her forward with folded
// elbows, body pokes keep the classic r83 full flinch. All zones still route
// through the human joint limits. The zone also drives the voice: five new
// ouch banks (head/body/armL/armR/belly × yue/zh/ja/en, 5 lines each,
// playful and positive) are spoken as the lead cry, falling back to the
// personality cry for chibi/deform pokes. AND: either hand is grabbable —
// land a pointer within 64px of a projected hand bone and you hold that
// hand; it follows your finger on a camera-facing plane (camera rotation is
// suppressed while holding) through a two-bone reach (upper arm then
// forearm, world-space delta re-expressed per bone, influence-eased), and
// springs home over ~0.4s on release. New Avatar.getBoneNode() exposes raw
// bones for both avatar kinds; upper legs join the resolved bone table.
// r2026-10-05.116: BAKED MODEL THUMBNAILS (Master Simon: "update the images
// of the character using the screenshot of the 3D models"). The selection
// tiles no longer show raw-load-pose one-frame renders (T-pose, blank face):
// a dev-only thumb-bake studio (app/thumb-bake, localhost-only) renders every
// cast member through the real avatar pipeline — IdleNeutral mid-frame from
// the motion library, relaxed calibrated fingers, a gentle smile, neutral
// daylight — and a local save server writes 512px JPEGs to
// public/cast-thumbs/<id>.jpg (34/34 baked, zero failures). ModelThumb
// prefers the baked JPG and falls back to the runtime render → painted art →
// monogram chain on 404, so tiles now show her ACTUAL posed smiling face.
// The studio also self-heals two rig classes: T-pose detection (upper-arm
// world direction) falls back to the calibrated procedural arms-down pose
// when a clip fails to bind (alan/nova/ember), and head/hips-anchored framing
// with hat/hair margin replaced the whole-body Box3 guess that cropped
// robbie's head and zoomed through mochi's chibi face.
// r2026-10-05.117: SETTINGS SHEET IDENTITY + THEMING (r112). The gear sheet
// now opens with a companion identity card — her baked r116 portrait, name,
// gender, tagline and current scene, one tap straight to the selection board
// (closes the sheet, routes to /change) — so the page answers "who am I
// talking to" before any toggle. The whole sheet is themed by the ACTIVE
// companion's accent (toggles, active brain chip, active gender chip, test-
// voice button, card ring + glow) instead of the old hardcoded pink, and
// every section header carries an icon (mode/language/voice/brain/data/help).
// r2026-10-05.118 (Master Simon, 22:35) — roster trim to 10. Deleted old
// #5–18 (mei…cloud), #21–29 (ayane…alan) and #33 (velara); kitagawa (old
// #34) promoted to #1 and the default character. Survivors renumbered
// 1–10: kitagawa, nova, kizuna, alicia, ember, kasumi, marin, aera,
// dhahlia, onyx — all kid-safe now (Kid Mode fallback mochi → dhahlia).
// Persona/voice/laugh banks keep the deleted ids for the face-lab page;
// orphaned saved picks fall back to the roster default.
// r2026-10-05.120 (Master Simon) — two chat-room physics changes:
// · touch zoning: the chat history is display-only (pointer-events-none);
//   an invisible scroll pad over the LOWER THIRD of the screen is the only
//   place that scrolls it (touch drag + momentum + wheel). The top 2/3 of
//   the screen now belongs entirely to the character — rotate, poke and
//   hand-drag work over her whole body.
// · directional poke: at pointer-up the hit is compared against the hips
//   along the camera's right axis, so poking her screen-left side shoves
//   and tips her toward screen-left (mirror on the right) at any camera
//   angle — root slide + quaternion tip-over, human models only.
// r2026-10-05.122 (Master Simon: "AI girlfriend data-base filing standard —
// save the chat history and settings to a file… plug and go to another app or
// robot or avatar") — the COMPANION CARD (.aigf): settings → Memory & data
// gains an Export/Import pair. Export builds one JSON card (format
// "amoji-companion", version 1) carrying her identity (id/name/gender/persona),
// appearance (accent, background), voice engine config + language, your
// profile, the full chat history, the memory-v2 store and kid-mode — and
// downloads it as <characterId>.aigf.json. Import validates strictly (not
// JSON / wrong format / unsupported version / missing history), restores every
// store, falls back to the current character if the importing app doesn't
// have her body (the soul survives the body swap), then reloads so all pages
// re-hydrate. Malformed files alert with a readable reason in all 4 langs.
// r2026-10-05.123 (Master Simon: "no need to show the real 3D model — an
// image is good enough; put it on the background selected") — the selection
// board's row-0 preview now composites a baked ALPHA-PNG CUTOUT of her posed
// full body over the picked scene (she stands IN the scene, accent-tinted
// shadow), replacing the live ModelPreview stream — zero WebGL on this page.
// The thumb-bake studio gained a cutout pass: same posed frame re-rendered
// with a transparent background, full-body framing, auto-cropped to the
// character, saved to public/cast-cutout/<id>.png (10/10 baked, 0 fail). The
// save server accepts ?kind=cutout; the gateway driver now speaks `code` +
// tabId (the old expression/session protocol silently returned errors), and
// the dev server runs --webpack because Turbopack can't spawn its node pool
// in this shell ("program not found"). Falls back to the painted portrait
// chip when a cutout is missing.
// r2026-10-05.124 (Master Simon: "the character has been rotated to the
// right by around 10 degrees… all characters not standing straight") —
// RESIDUAL FACING FIX. Root cause: calibrateFacing ran ONCE at avatar
// construction against the RAW rest pose (bind/T-pose), and several rigs
// carry a shoulder line that is systematically ~10° off true forward in
// that pose. New Avatar.recalibrateFacing() re-measures the shoulder line
// and yaws the residual away; CompanionCanvas calls it once ~0.9s after the
// entry crossfade (the idle stance has settled, the correction is small and
// invisible mid-motion), and the thumb-bake studio calls it after applying
// the idle mid-frame, then re-bakes every thumb + cutout (10/10, 0 fail).
// r2026-10-05.119 (Master Simon: "no voice again" — final systematic
// fallback for every silent-TTS browser) — UNIVERSAL NO-AUDIO WATCHDOG +
// TAP-TO-REPLAY HINT. speak() now arms an 8-second watchdog after every
// speech attempt; if no audio actually started by then (browser denied the
// SpeechSynthesis engine, a slow TTS fetch stalls, a remote voice 403s),
// the watchdog re-arms the gesture-replay path AND raises a floating chip
// above the mic: "Her line went silent — tap anywhere to replay" (4 langs).
// The chip is pointer-events-none so the tap falls through to the window
// pointerdown that performs the replay; any new speak line, a voice that
// eventually starts, or a replay tap dismisses the chip. Slow fetches are
// protected by the voiceStartedSince guard — the tap can never duplicate a
// line that is merely late.
// r2026-10-06.125 (Master Simon: "long-term memory" — his chosen next feature
// from the 2/10 decisions) — RELATIONSHIP TIMELINE + TOPIC-RELEVANT RECALL.
// She now knows how long you two have been together: firstMet is stamped on
// the first visit, and the daily check-in celebrates each relationship
// milestone exactly once (day 1/3/7/14/30/60/100/200/365/500/730/1000/…,
// consumed via lastMilestone, milestone line outranks the plain visit streak).
// And the memory block no longer shows only the newest facts — ChatPanel
// passes the user's current message into buildMemoryBlock, and
// recallRelevant() token-overlap-scores every old fact/entry/diary line
// (CJK particles + latin stopwords stripped; ≥2 distinct hits = a real
// connection, one shared character is coincidence), surfacing the best ≤2
// older memories about what the user JUST said — she connects today's words
// to things told to her weeks ago. Deduped against the standard bits and
// capped short so the free-lane prompt stays lean (r97 discipline).
// r2026-10-06.126 (Master Simon: "the LLM seems loading very slow… make
// conversations reply much faster" — the LLM speed tier, last of his 2/10
// backlog decisions) — three first-token latency wins on top of the r46/r97
// race architecture: (1) the layout PRECONNECTS text.pollinations.ai and
// warmLane() pings its /models list once at chat-room mount, so DNS+TLS and
// a live connection are hot BEFORE the first message — the first turn no
// longer eats the ~1s handshake stall; (2) the static-host /api/chat probe
// is remembered in sessionStorage (in-memory fallback) after its first 404,
// so every later message goes straight to the browser lane instead of
// wasting a dead round-trip — the browser lane itself was hoisted into one
// shared browserLane() closure both paths call; (3) max_tokens 240 on every
// request caps the generation tail (her replies are 1-3 cozy sentences by
// design) without ever biting real text.
// r2026-10-06.128: single source of truth for the robot face — the v2 face
// engine (gaze, lipsync, hint blending, blinks, Http/Unitree drivers) moved
// out of the app and into @amoji/robot-face (packages/robot-face v0.2.0);
// apps/web/lib/robot-face.ts is now a re-export shim, so the B2C app and the
// B2B SDK literally cannot drift. No user-facing behavior change — same face,
// same demos (/face, /robot-demo), same exports, now with one owner.
// r2026-10-06.130: long-term memory v6 — IMPORTANT ANNUAL DATES + HER PROMISES.
// Birthday-type dates (en month names, 生日/月/日, 誕生日) extract into a
// recurring annual memory: she celebrates in the daily check-in exactly once
// per year (outranks the streak line), instead of scrolling out of the capped
// entry list. Commitments SHE makes ("I'll remind you" / 我會提醒我 /
// 明日ね、覚えておく) are remembered from her own replies and ride into her
// prompt as "promises you made" so she keeps her word. Settings shows both,
// delete-only; the .aigf card already round-trips them (full Memory object).
// r2026-10-06.131: EMOTIONAL VOICE — the free edge-tts socket accepts
// mstts:express-as styles (we only ever sent prosody). Every style-capable
// cast voice now gets a curated style whitelist; the dominant emotion picks
// the best supported style (cheerful/excited/sad/angry/tender/terrified/
// worried/shy/calm/confused/hopeful/sorry) with styledegree riding
// expressiveness (zh voices). Ja voices stay prosody-only (they ship no
// styles). Also: optional HTTP TTS proxy (setTtsProxy) — a ready-to-deploy
// free Cloudflare Worker in server/edge-proxy/ — for wss-blocked networks.
// r2026-10-06.132: the TTS proxy is now user-settable in Settings → Voice —
// a URL field with Save / Clear (4 languages). Blank = direct socket;
// filled = every neural-voice request routes through the worker in
// server/edge-proxy/README.md. Nothing else changes.
// r2026-10-06.133: the proxy block grows a ▶ Test button — it saves the
// draft, then speaks one short line through the edge tier exactly as a live
// reply would (new voice.ts testProxyVoice: bypasses the OpenAI tier, the
// neural-enabled gate and the lower fallbacks, so the verdict isolates the
// proxy/URL instead of stopping at the first tier that speaks). ✓/✗ shows
// inline under the field and on the voice-status bus.
// r2026-10-06.134: the ChatGPT-voice (OpenAI tier 0) finally gets its
// Settings UI — the r112 strings were never consumed until now. Settings →
// Voice gains: on/off toggle, API-key field, optional endpoint-proxy URL
// (blank = api.openai.com, which browsers CORS-block), cost hint, and a
// ▶ Test button (voice.ts testOpenAiVoice) that saves the drafts and speaks
// one line through gpt-4o-mini-tts — a bad key / blocked endpoint now names
// itself in one tap instead of silently falling through to the free voices.
// r2026-10-06.135: ONE WORKER FOR BOTH BRIDGES — server/amoji-proxy/ replaces
// server/edge-proxy/ and server/openai-proxy/ (deleted): a single free
// Cloudflare worker serves the neural-voice SSML route AND the OpenAI
// /v1/audio/speech relay, so one `wrangler deploy` covers both voices and
// the Settings hints point at one place.
// r2026-10-06.136 (Master Simon: "still can't click the text box and the mic
// button… still no voice at all") — FOUR fixes: (1) ROOT CAUSE of the dead
// mic/textbox: the r120 lower-third scroll pad is `absolute inset-x-0
// bottom-0 z-0` INSIDE the chat panel and renders AFTER the input row — at
// the same stacking level, later DOM wins, so the pad was painting over and
// hit-testing AHEAD of the hero mic and the text field: the input row now
// carries z-10. (2) the model spinner moved OUT of the top-left status pill
// into its own chip below it (a long "preparing…" used to widen/deform the
// pill and cover the character thumbnail). (3) the selection board's row-0
// preview is taller and crops her cutout to the WHOLE body, and the
// character tiles zoom their baked portraits to the face. (4) the 🧠 Brain
// section leaves Settings — Amoji picks the brain for the user (free keyless
// lane, now racing a keyless Puter runner too); no keys, no provider chips.
// Plus the service-worker cache stamp jumps r117 → r136 so stale shells that
// referenced dead JS chunks are force-replaced (the "page renders but
// nothing responds" shape).
// r2026-10-17.137: the selection stage is the chat room — same SceneBackdrop
// and the same live CompanionCanvas. A face-thumb tap swaps that VRM at
// once (no flat portrait or cutout). Thumbs use the free-library release
// face PNGs. Scene thumbs are lettered A… in daytime → nighttime order.
// r2026-10-17.139: premade sing + dance library from the Free Music Maker
// short pack (CC0 only). Asking her to sing plays sing-female or sing-male
// for her gender and her mouth follows it; asking her to dance plays a
// dance/ or song-bed/ preset, names it above the text box, and runs the
// dance clip or a small sway. Dialogue and BGM steps still scale the gain.
// The thinking hum stays off while that clip is the wait audio. Poke and
// chat stay live — a new message or a mic barge-in ends the show, and a
// spoken line ducks the bed.
// r2026-10-17.140: poke laughs and the line after them stay a normal voice.
// The cheer is no longer a high-pitched "Haha!" (excited style + bang + a
// rising poke squeak) stacked on the sentence, and speechSynthesis no longer
// keeps that rate or a flooded queue so the next chat line sounds broken.
// The poke line itself is a short question. Lip sync follows the real audio
// duration through the last word, then stops. Chat text is unchanged.
// r2026-10-28.141: pupils stay readable (iris drawn in front of the eye
// white, eyelid morphs stop short of a full seal).
// r2026-11-11.144: VRM look-at disabled and lookLeft/Right morphs pinned so
// pupils stay centered; eye meshes no longer frustum-cull or lose to ribbons.
// r2026-11-15.145: eye size stable — one dominant face preset for eye-atlas
// UV / widen morphs (shared cast caps), blink lids without resizing eye
// meshes, surprise no longer rides jawDrop.
// Idle hang opens a
// straight-down arm so shoulders are not slumped, finger curl no longer
// splays ring/little into the palm, and idle talk is a short tutor tip
// plus a calm personality line. Standing idle is IdleBreathCalm and
// StandardIdle.
// r2026-11-08.142: the free lane races INDEPENDENT HOSTS instead of two
// aliases of one Pollinations model. `GET text.pollinations.ai/models` lists
// only openai-fast (aliases openai / gpt-oss / gpt-oss-20b / ovh-reasoning),
// so the old race spent two slots of one anonymous IP budget for zero
// diversity. Now one Pollinations request, one OVHcloud keyless request and
// one Puter call race each other; a per-host cooldown (Pollinations 35s,
// OVHcloud 30s) keeps rapid messages from draining a shared budget, and the
// local lane is still the last resort when every host fails.
// r2026-11-08.143: the free lane's capacity went up roughly 3x, and the
// story about where it comes from got honest. OVHcloud meters its anonymous
// quota per IP PER MODEL (measured: 2 calls to one model then HTTP 429, while
// the same calls to a sibling model succeed immediately, and the window is
// ~25s not 60s), so OVH is no longer one model on a 30s host gate — it
// rotates Meta-Llama-3.3-70B-Instruct (best Cantonese, asked first),
// Qwen2.5-VL-72B-Instruct and gpt-oss-120b, each on its own 25s window. A
// second message inside 30s now reaches OVH on a different model instead of
// waiting. The framing is also corrected: Pollinations' only anonymous model
// is "GPT-OSS 20B Reasoning LLM (OVH)", so it is a second QUOTA on OVH's
// upstream, not a second company — Puter is the only independent third.
// Reasoning-only OVH models that emit no delta.content are never asked, and
// OVH still gets no Authorization header (a placeholder 403s) and no
// reasoning_effort (400). The last-resort local lane is unchanged.
// r2026-11-09.144: VRoid ref #1–3 lighting — matcapFactor is a Color (PR #299 treated it as a float = no-op); shade floors use shadeColorFactor;
// frontal face fill for Sendagaya/#13; thumb cache bust.
// r2026-11-10.145: systems pack (settings/payment/email/security/legal) + Settings a11y leftovers.
// r2026-11-10.146: payment + charging rules (data-driven), checkout client_reference_id, demo mode, return handler.
// r2026-11-10.147: support contact UI + anonymous /api/support, report contact email, wipe product data.
// r2026-11-10.148: finish security/legal/storage rules — export/wipe, LEGAL_ACCEPT v4, rate-limit contracts.
// r2026-11-15.149: poke move refresh — owner same-side lean (finger vs hips;
// off-center chest/head blend +leanSide; stronger tip/arm flinch). Keep CMA
// Want/Skip picks v1 (do not wipe owner SFX). Feet stay voice-only.
// r2026-11-15.150: owner picks win — Quaternius default must not remap/override
// migrated idle pins/enables; freeze idle prefs at v6 (no wipe scrub); calm
// chat/content idle honors pin + non-default enables; poke Want seed stays.
// r2026-11-15.151: poke opposite-of-push recoil (push left → tip right) + layout-
// local pointer/hips after orientation; supersedes same-side tip. Feet voice-
// only; arm flinch character-side; reset fall after poke window; CMA picks intact.
// r2026-11-15.153: news told ring → localStorage (survive tab close) + always
// wiki-enrich thin title-only headlines so every ask gets a longer fresh tell.
// r2026-11-15.154: eye size — fold surprise→surprised in dominate; mood orb
// no longer hitch-widens "surprised" from jawDrop while talking.
// r2026-11-15.155: R10 — keep gTTS male band < 1.0 and female band > 1.0 so
// bright male is never pitched into female territory (#437 overlap fix).
// r2026-11-15.156: hard-delete shy personality Um/嗯……/あの…… wraps that
// prepended spoken loading filler onto poke / renderPool lines.
// r2026-11-15.157: R10 within-gender — stop Edge pitchDelta ±0.30 crush of
// deep (−0.36); widen gTTS deep≪mid≪bright inside male<1<female bands; raise
// ja male base so deep does not floor into mid.
// r2026-11-15.158: R12 — unifyCastMToon + matcap dampen on preview/thumbs/bake
// (was chat-only); never gate shared shader path on characterId/seedKey.
// r2026-11-15.159: stop ja soft mood tics (はい / ふぅ / ふう / ふん) mis-firing
// ha/smile burst clips — lead classifiers were /^は/ and /^ふ/ catch-alls.
// r2026-11-16.160: new-chat open cheer — lexicon 開心 on persona intro must not
// push joy interjection (呀！) ahead of the welcome line; tics follow hints only.
// r2026-11-16.161: R12 follow-up — applyCastShaderLook on all surfaces incl.
// texture fallback; snap all MToon gradients to ref; CAST_UNITY_TINT (no per-id
// palette multiply); preview/thumbs/bake get wardrobe patchCastTextures too.
// r2026-11-16.162: poke near-arm flinch from finger push (leanSide), not mesh-hit
// cls.sideSign — pairs with #443 opposite-of-push fall.
// r2026-11-16.163: offline CACHE = APP_REVISION (stale SW hid all recent fixes);
// card/preview gTTS+Edge pin default sink before play (not only chat/mic latch).
// r2026-11-16.164: SW update banner — Refresh when new cache ships (no silent stale shell).
// r2026-11-16.165: public/revision.txt network-only canary vs baked APP_REVISION.
// r2026-11-16.166: splash shows live vs baked revision + shared fetchLiveRevision().
// r2026-11-16.167: LiveRevisionBadge on splash/settings/setup + verify-pages-live.mjs.
// r2026-11-16.168: card greet + voice preview prime default speaker before gTTS/Edge.
// r2026-11-16.169: chat + gate probe prime default speaker in duckExternalAudioForCompanion.
// r2026-11-16.170: companionPlaybackSession + mic-off leave prime default speakers.
// r2026-11-16.171: showcase news yes → clientLiveContext + sayLocal (no LLM double-speak).
// r2026-11-16.172: news TTS drops RSS dates/sections; live tells no longer scrubbed silent; chat follow-live scroll.
// r2026-11-16.173: remove Cantate Domino; fix idle “完美謎題日”; raise mood-tic gate (less 呀/好 spam).
// r2026-11-16.174: idle = one upright stand (orderPassiveIdleClips); no A→B rotate; default rail #10 Sam.
// r2026-11-16.175: drop dreamy “信能量嘅星…” idle sludge; gate leftover metaphor lines.
// r2026-11-16.176: news TTS strips 有片丨/橙新聞; dreamy idle drops “袖珍地圖飄過” sludge.
// r2026-11-16.177: light news drops SARS/outbreak wiki on-this-day; no duplicate historical blurbs.
// r2026-11-16.178: light news from Yahoo/MSN + HK01 (Google site); wiki lookup-only for tells.
// r2026-11-16.179: card greet gesture-safe gTTS; hand-hold SFX+shy; female=shy; Sam stand on open.
// r2026-11-16.180: mic voice queue; dance short-circuit; story frame; search-weather route.
// r2026-11-16.181: poke pinned TTS voice; dance body survives bed swap; weather place ask copy.
// r2026-11-17.182: topical news (AI etc.) — honest miss when feeds are junk-only; no recent/wiki substitute.
// r2026-11-17.183: mic queue flush uses busyRef; dance body catch-up when bed audible event missed.
// r2026-11-17.184: IP location prime after GPS deny; settings denied hint; news told TTL 24h + wider widen.
// r2026-11-17.185: caption history dedupe — punct-only lead re-dispatch (。！？) not duplicated in sealed lines.
// r2026-11-17.186: calm idle torso pitch clamp after poke/chat — upright without arm-soften smear.
// r2026-11-17.187: select voice row “All” view — each locale highlights its own pin (en/zh/ja male, not only Yue).
// r2026-11-17.188: React Compiler eslint slice — mute/legal/soft-land useSyncExternalStore; scroll-unlock + portrait still reset without setState-in-effect.
// r2026-11-17.189: RequireEntryGate uses subscribeEntryGate + useSyncExternalStore (no setStatus in effect); docs tip post-#482.
// r2026-11-17.190: PreChatAudioGate lang/mic from useState initializers; stash mute in effect only; status docs #483 on tip.
// r2026-11-17.191: SettingsSheet master mute useSyncExternalStore + openSnap refresh (React Compiler eslint).
// r2026-11-17.192: gate/settings sound test = full GATE_TEST_LINES TTS (gestureTap); no early gTTS onPlaying break.
// r2026-11-17.195: clean-joke asks — no double ack echoing 乾淨/「你想聽笑話」 before punchline.
// r2026-11-17.196: joke chip/prompts + reply-mode — say「笑話/joke」only (SFW stays default; no spoken「乾淨」).
// r2026-11-17.197: demo-phase chip row — visible scrollbar + edge chevrons; reshuffle order each chat entry.
// r2026-11-17.199: news/story long read — RSS+wiki body beats on tool-only tells; yue 今日有咩新聞; worldSpoken cap 1200.
// r2026-11-17.200: card greet audible — EarlyAudioUnlock on click; stopSpeakingForCardAudition; no synth prime on card.
// r2026-11-17.201: poke/chat skip yue 我鍾意信 motif TTS loop (speech-queue + pokeLineForSpeech).
// r2026-11-17.202: dance loop VRMA (LoopRepeat); owner dance rail picks lead perf motion.
// r2026-11-17.203: docs/owner-resources.html unified owner picker (music + poke + idle tabs).
// r2026-11-17.204: Pages postbuild copies docs/*.html to out/docs/ (owner-resources + legacy redirects).
// r2026-11-17.205: Pages docs copy rewrites amoji-public-serve/ → ../ (no artifact symlink bloat).
// r2026-11-17.206: owner-resources Pages asset verify + play URL resolver (../audio + voice-clips from out/).
// r2026-11-17.207: MV039–MV068 J-pop Mixkit vault beds (owner-resources Music tab).
// r2026-11-18.208: ST001–ST038 PD fairy-tale vault + owner-resources Stories tab.
// r2026-11-18.209: news long body + boilerplate scrub; wiki relevance; min body target for 今日有咩新聞.
// r2026-11-18.210: MV069–MV098 JP + US pop Mixkit vault expansion (owner-resources Music tab).
// r2026-11-18.211: honor owner dance/listen MV + sing body/audio picks (idle rails + ownerPerfPicks).
// r2026-11-18.212: listen-only BGM phase — generic music asks keep calm idle (no dance VRMA).
// r2026-11-18.213: beat-aligned VRMA start from library bed playback clock (library-clip playing).
// r2026-11-18.214: unified PerformanceSession gate (listen/sing/dance/end) + coordinated BGM fade-out.
// r2026-11-18.215: owner-catalog CD### + MV099–118 world vault; owner-resources demo/news tabs.
// r2026-11-18.217: visible calm VRMA idle motion (v6 amp + IDLE_CALM_TORSO_PITCH_MAX).
// r2026-11-18.218: yue news RSS channel scrub + headline dedupe; stream lead remainder TTS.
// r2026-11-18.218: yue hip-hop music ask (有冇/餵) + listen BGM style; no wrong pop MV fallback.
// r2026-11-18.220: song/dance/music beds — instant start/stop (no master/clip fade in or out).
// r2026-11-18.222: VRM pupil z-order each frame; idle-only lean blend glide (no poke snap).
// r2026-11-18.223: unfreeze tai chi lib_C121 martial flow (plant-feet + CompanionCanvas).
// r2026-11-18.224: chat history — remove per-bubble ⚑ report chip (ReportDialog/lib stay).
// r2026-11-18.226: yue hip-hop music ask short-circuit + hiphop stream bed (#514).
// r2026-11-18.227: Idle v2 visible default — curated-rail rotation, IDLE_VISIBLE_MIN_PLAYBACK.
// r2026-11-18.228: card audition haltBrowserSynth only — no same-gesture stopGtts (all lang/gender).
// r2026-11-18.230: demo-phase weather+news pinned left; chip taps → live facts + sayLocal.
// r2026-11-18.231: owner-resources row audio scrub + Mixkit CDN preview playback (#517).
// r2026-11-18.232: owner-resources motion column — sidecar GIF previews + poke section (#517).
// r2026-11-18.233: owner-resources tri-state 採用/保留/刪除 + owner-picker-notes-v2 export (#517).
// r2026-11-18.237: revision renumber — serial r237 after #522 r236 (was r235 clash) (#517).
// r2026-11-18.238: all-lang TTS on main loudspeaker under mic latch — gesture pin + male→gTTS skip (#528).
// r2026-11-19.264: card greet phrase bank + speaker prime on stacked #528 (#547).
// r2026-11-19.262: voice catalog parity — every locale exposes female+male for picker + card gTTS.
// r2026-11-19.263: all-lang main speaker + male gTTS pin (#528).
// r2026-11-19.264: card voice hotfix — gesture gTTS defer teardown; audition audible (#529).
// r2026-11-19.265: card greet phrase bank + speaker prime on stacked #528 (#547).
// r2026-11-19.266: voice catalog parity — every locale exposes female+male for picker + card gTTS (#546; routing stays #528).
// r2026-11-19.267: chat interrupt cuts TTS+motion; new-topic clears stale thread (#523).
// r2026-11-19.268: music playback — keep performance-session through bed swap + BGM unlock after intro (#522).
// r2026-11-19.269: performance-library music allowlist + CC0 pop/J-pop beds (#540).
// r2026-11-19.270: owner-resources full catalog — voice tab, hash nav, manifest v3 (#541).
// r2026-11-19.271: iPhone chat voice + mic — no play-and-record/pin-before-play
// on Apple touch; mic button primes audio and getUserMedia in the same tap;
// don't auto-open after a refresh with no this-session gesture.
// r2026-11-19.272: full-body 8-way poke recoil (away from finger) + gendered poke voice.
// r2026-11-19.273: honor owner 採用/刪除 at runtime — idle v2, poke CMA, perf pools (#543).
// r2026-11-19.274: idle v2 — no calm-stand A→B rotation; skip bone blend on same-clip refresh (#545).
// r2026-11-19.275: verify human ROM clamps wired on idle/poke blend path (#548 / #351).
// r2026-11-19.276: demo 聽音樂 / 聽歌 / 唱歌 phase chips with fast beginShow paths (#534).
// r2026-11-19.277: demo 睇星星 stargaze chip with Observing the Star BGM (#535).
// r2026-11-19.278: Settings TTS-001-218 keep/delete catalog.
// r2026-11-19.279: demo 時間 chip — local + world cities via Intl, sayLocal only (#530).
// r2026-11-19.280: plant Mixamo C14/C15/C16/C18 idle VRMAs (toe-ground, owner 採用).
// r2026-11-19.285: voice, beat-sync and asset cleanup train. The audition
// chain now ends in the device voice for every locale - gTTS, then Edge,
// then speechSynthesis is the terminal order - so a locale pack that fails
// to load can no longer hand Japanese text an English voice, and card
// greet/preview is never silent when the last hop refuses device synth.
// Singing and dancing follow the audio: RMS amplitude drives the jaw and
// vowel visemes and spectral-flux onsets steer the VRM dance timeScale and
// root accents instead of a wall clock, while listen-only stays still. Six
// VRMA clips drop leftover FBX image/material blocks that 404-spammed the
// console, and the docs carry the corrected r284 merge state.
// r2026-11-19.284: Cantonese Edge pool limited to WanLung / HiuMaan / HiuGaai
// (owner 2026-11-22); every yue matrix names its Edge voice first and Sin-ji /
// Sin-ju + generic Female/Male as the OS fallback, so male companions keep a
// male Cantonese voice. Windows Danny/Tracy added to the OS gender table.
// r2026-11-19.283: TTS-013 GLM-TTS yue tag removed (no Cantonese) + yue allowlist guard.
// r2026-11-19.282: in-chat idle picker (C-coded rows, tap = pin, auto rotation to
// unpin) + 7 Shapeweld VRMAs (C156–C160/C164/C165, picker-only, NOT on curated
// rails) + 11 universal CMA reaction SFX (haha/hmm aliases).
// r2026-11-19.281: idle rail honesty — curated rail OFF is authoritative (C16/C18
// are no longer re-added by the owner 採用 list), C14/C15 get switchable off-rail
// toggle rows, manifest dedupes IdleMixamoHappy + emits off-rail clips with owner
// inUse, and ID### ↔ C## ↔ clipId bridges owner-picker notes.
// r2026-11-19.286: poke stops being late — the zone impact clip and the
// reaction line now land inside POKE_REACTION_MS instead of queueing behind a
// spoken sentence, and a poke cuts speech in progress (owner decision): the
// existing stopSpeaking() path drops the active and queued lines, so recoil
// and impact are felt at once. Same-side lateral lean restored (R13) after
// #554 mirrored it and rewrote the tests to defend the mirror; card
// greet/preview reach the network again by stripping the cross-origin
// Referer that made Google answer 404 to translate_tts.
// r2026-11-19.287: four held PRs revived on current main plus a guard for the
// damage they were orphaned by. Live-Pages verification now runs in CI and
// fails on a repo/live mismatch instead of a human noticing a stale bundle;
// docs/RESOURCE_LIBRARY_INDEX.md indexes the owner's source material; general
// questions reach open web search again; kung-fu demo speech waits for the
// motion instead of talking over it; and scripts/check-repo-hygiene.mjs fails
// loudly on a junctioned node_modules or a missing tracked package file, which
// is how one pnpm install emptied the primary checkout earlier today.
// r2026-11-19.288: dance bounce — seven of the fifteen VRMA clips that trip the
// loader's rest-hips warning free the feet, so a negative restHipsPosition.y
// gave the clip factory a negative scale: hips X/Z mirrored and hips Y
// inverted, hips rising as the knees bent, both soles off the floor. Dance
// bobbed 26.5 cm instead of 9.1 cm and lib_C62 slid about a metre sideways.
// Those clips now load at scale 1; an A/B over all 153 clips leaves the other
// 146 byte-identical. The eight pinned idles look the same either way, which
// is why this does not touch the R11 floating-feet question.
// r2026-11-19.289: poke resume — the cut itself is unchanged (owner decision,
// r286), but a cut conversation reply is no longer lost. Before the poke
// interrupt, playPokeBurst snapshots the active resumable line via a narrow
// LineQueue accessor; after POKE_REACTION_MS and the reaction line it re-speaks
// that line (line-level, from its start) prefixed with a short same-language
// resume phrase. Only jobs tagged resumable arm, so reactions, card greets,
// voice previews, fillers and announcements stay a hard cut. A new user turn,
// mute, card audition, dance/sing show or martial clip cancels the pending
// continuation, and a second poke replaces it instead of stacking.
// r2026-11-19.290: two owner regressions. (1) Poke front/back was inverted:
// a front poke recoiled her backwards. The axial lean now tips TOWARD the poked
// side (AXIAL_TOWARD_POKE in lib/poke-hit.ts), pinned by numeric tests so it
// cannot silently flip back. (2) Chat voice was intermittent ("sometimes has
// voice, but mostly has no voice"). A line whose tier neither started audio nor
// rejected held the strictly serial speaker forever, so every later reply queued
// behind a dead line; a 12s no-start watchdog now cuts and releases it (proven
// by an audio-START counter, not a timestamp). Backgrounded <audio> also
// resumes on tab show instead of staying paused, and the shared AudioContext is
// resumed before companion playback.
// r2026-11-19.291: the lateral half of r290. The side zone was too small — a
// camera-facing contact is depth-dominated, so `|s| > 0.9|f|` only counted the
// outer 43% of her half-width as side and flank taps resolved as front/back.
// The ratio now comes from the shipped torso (a≈0.17, b≈0.13): 0.55·b/a puts
// the side boundary at ~23° / 0.40a, and a side-zone hit promotes a
// depth-dominated ray to the matching diagonal. The lateral lean is anchored
// to the finger's screen side by reflecting ONLY the camera-right component
// (flipPokeFallToFingerSide), so front/back keeps the exact r290 numbers.
// r2026-11-19.292: three owner regressions on .290. (1) A repeated answer: the
// 12s silent-line release armed a tap-to-replay, and a tap while the original
// line was still queued/playing enqueued the SAME text again — speak() now
// refuses a line that is still queued; the diverged-lead branch in ChatPanel no
// longer re-speaks a reshaped reply (it was unreachable and fell through to a
// second full answer) and speaks only the unheard tail (speechTailAfterLead).
// (2) She read the user's question back: the prompts said LISTEN FIRST /
// "reflect or acknowledge one concrete detail", which free models rendered as
// a verbatim echo; prompts now answer first, and stripQuestionReadBack scrubs
// any leading read-back before it is spoken. (3) The voice hopped speakers: a
// mid-line MP3 failure handed the tail to speechSynthesis (no setSinkId) while
// the mic held play-and-record, so it landed on the communications device; the
// synth fallback is now skipped while the mic routing latch is active.
// r2026-11-19.294: the combined landing of #579 + #581 + #580. One coherent
// stamp for three separately-claimed branches (.292 voice, .293 background
// sound, plus the .291 poke work already on main); .291/.292/.293 each belong
// to a single PR and would collide if reused. Behaviour added on top of .292:
// (a) Settings → Background sound — one persisted switch (`amoji.bgm-mute.v1`)
// that hard-mutes the procedural band + piano, the song-bed/stream loops and
// the ambient scene beds, while her spoken voice (a different audio system, in
// lib/voice.ts) keeps playing; (b) a translucent bottom-strong scrim behind
// the chat history so the words stay legible over the animated backdrop.
// r2026-11-24.295: voice — the Edge TTS relay now defaults to the live
// amoji-voice Cloudflare Worker, so the verified male/female neural voices
// (zh-HK-WanLung, zh-CN-Yunjian, ja-JP-Keita, en-US-Guy, …) work with no
// Settings setup. A saved or session-level empty value still forces the
// direct socket, and env/saved URLs still outrank the default.
// r2026-11-24.296: voice — prosody volume is emitted as a percentage instead
// of decibels. The readaloud endpoint refuses `volume='…dB'` with
// `1007 SSML parsing error: 0x80045003` and drops the whole utterance, and
// every spoken clause carried that unit, so every line was silent.
// r2026-11-24.297: optional API-search lane (one breaker end to end) — the
// runnable Node backend in server/backend/ adds the admin breaker, quota and
// warning endpoints, and apps/web/lib/search-gate.ts is the client gate that
// ChatPanel calls only inside `if (searchGateConfigured())`. The published
// GitHub Pages build has no NEXT_PUBLIC_AMOJI_API, so the gate is false there
// and no /api/ request, budget write, timer or delay is made.
// r2026-11-24.298: keyless music is live — the curated Jamendo catalog (PR #574)
// is wired into the existing dance/music bed player. Genre asks the owner-pinned
// Mixkit pool cannot answer (jazz, lofi, hiphop, electronic, chill…) now stream
// an analysable CC track instead of dropping to a local clip; the owner's own
// pins still win, attribution is shown/spoken, and the Background-sound mute
// switch silences streams exactly like local beds. No env, no key, no fetch.
// r2026-11-24.300: four independently-developed owner fixes land together.
// .299 is claimed by the TTS clause-limit branch, so this integration takes .300
// to keep the numbers from colliding.
// (a) chat history scrim — no backdrop blur, one clear-grey plate fading 0.50→0;
// (b) chat user bubble — one bubble per turn (`chat-turn-log.ts` dedupe against
// the Web Speech re-delivered final, `lib/speech-finals.ts`);
// (c) character-card greet — tap-only (`onConfirm`), single-flight gate, so
// scroll/drag/wheel/focus can never fire or overlap a greeting;
// (d) side poke — reclassified as butt/arm so the lateral lean never appears.
// r2026-11-24.301: facial expressiveness lands on top of .300. The roster eye
// profile lifts the squint cap to 1.0 (wide 0.9, blink 0.9) so she can actually
// squeeze her eyes and open them; a BlinkClock (`lib/vrm/blink.ts`) owns the
// lids instead of the per-frame face writer zeroing them; VRM 0.x expression
// names resolve case-insensitively (`lib/vrm/expression-names.ts`, e.g.
// `blink_l` / `Blink_L` / `blinkLeft`); idle expression halving is gone from
// `packages/emotion-core`; speech ducking drops 0.4 → 0.1 so she keeps 90% of
// the expression while talking; a secondary emotion blends in `lib/vrm/eyes.ts`
// on the roster profile; and character `a94-rita` retires from the live roster
// (44 → 43) with a prefs migration to `a93-edokko`.
// r2026-11-24.302 (this branch ships at .302 — .299/.300/.301 were taken while
// it was being verified): Edge SSML is capped at TWO element children inside
// <voice>. The readaloud endpoint closes the socket with `1007: SSML is
// invalid` on three or more, and `buildEdgeSsml` emitted one <prosody> per
// clause plus a <break> between them — so every reply with three clauses was
// silent, two failures tripped EDGE_FAILURE_LIMIT=2 and parked the Edge tier
// for 5 minutes. This is the owner's long-running "mostly no voice" report:
// the mouth keeps animating off the text clock while the audio 502s.
// Clauses are now merged into at most two contiguous prosody spans (1 → 1,
// 2 → 2, 3+ → first half / second half, first clause's contour opening and the
// final clause's closing), <break> is gone in favour of punctuation pauses,
// and a lead tic is folded into the first span. `mstts:express-as` is gated
// OFF (EDGE_EXPRESS_AS_ENABLED = false): any styled body makes upstream end
// the turn with zero audio frames, so the relay repaired it on every styled
// line (Attempts: 2) and the repaired mp3 was byte-identical in length to the
// plain body — the style never reached the audio. Live: 1–6 clause lines in
// yue/zh/ja/en all answer 200 with X-Amoji-Attempts: 1.
// r2026-11-24.303: the male voices come back. Commit 5989fce0 deleted every
// relay male seed from `lib/voice-capability.ts` and nothing restored them when
// the Cloudflare relay itself landed, so the picker had no male rows at all and
// every remaining row fell through to the same female default (`WanLung` was
// the owner's priority: `WanLung 男 / HiuMaan 女 / HiuGaai 女`). The seeds are
// back — yue `zh-HK-WanLungNeural`, zh `zh-CN-YunjianNeural`, ja
// `ja-JP-KeitaNeural`, en `en-US-GuyNeural` — each with real per-locale labels
// in `prefs.ts` so the hygiene test cannot pass on copied English. They are
// gated on relay reachability, so a static export with no relay renders no
// silent male button. Voice auditions are single-flight (`lib/audition-claim.ts`)
// and the previous <audio> element is torn down before a new one starts, so a
// preview plus a card greeting can no longer overlap as two voices at once.
// r2026-11-24.304: poke FRONT/BACK lean reversed — and now written down.
// Owner: "the side poke move is now in the correct blend direction, but at the
// same time you have flipped the front and back poke move direction, please
// reverse only the front and back direction." The axial lean was leaning her
// TOWARD an axial punch; it now recoils AWAY from it (a front poke leans her
// back, away from the camera; a back poke leans her forward, toward it). The
// lateral blend is untouched and zone `side` keeps its r291 recipe verbatim.
//
// THE CONVENTION (also the header of `lib/poke-hit.ts`; do not re-derive it):
//   · home camera is on +Z looking −Z (`applyCamera`, theta 0);
//   · `calibrateFacing` in `lib/vrm/avatar.ts` forces the model forward to +Z,
//     so character-forward points TOWARD the camera (she faces us), and
//     character-right is −X;
//   · `classifyPoke().impulse` is the PUNCH TRAVEL vector (front hit travels
//     −Z, back hit +Z) and it owns the front/back label + voice slot;
//   · positive spinePitch moves the chest +Z (toward camera), negative moves it
//     −Z (away) — measured on seed-san, not assumed;
//   · `axialRecoilFall()` in `lib/poke-hit.ts` is the single sign decision
//     (mirror Z only) and `CompanionCanvas` is its only call site.
// r2026-11-24.305: a reply must not open on a lone 呀.
// Owner, after asking to hear a song: "呀 / 好！ / 呢首叫 Soave long / 我而家唱俾你聽"
// and then "please don't say 呀, very strange to start with a single word like
// this". The opener was not the model — `fillers.ts` joy tic was literally
// `呀！` for yue/zh, prepended by `speak()` above `INTERJECTION_AT`. 呀 is a
// sentence-final particle (係呀), so spoken alone it is a stray syllable; the
// joy tic is now 好嘢！/太好了！ and the love sigh is 哎呀……. `interjectionSpeakable()`
// rejects any tic that is one bare particle, so the same complaint cannot
// return with a different particle.
// r2026-11-24.306: the song performance no longer restarts mid-song.
// Owner: "same to the song, the song move is like stop motion, not smooth".
// The sing body already ran on the same continuous rAF clock as dance, and
// `Sing.vrma` is 24 fps LINEAR — so the stepping was a RESTART, not a clock.
// `playPerf()` reset() the action on every re-entry (armed retry, a second
// `library-clip` playing event, a re-triggered move), snapping the 14 s loop
// back to frame 0 mid-song. A loop already on stage now keeps its clock, and
// the sing/dance retry resumes in place instead of re-entering playPerf.
// r2026-11-24.307: no talking while the music is playing.
// Owner: "please don't talk while singing or music time." There was no speech
// gate during a performance — a poke reaction, a poke resume, idle chatter or a
// replay tap could all be spoken over her own song. speak() (the single choke
// point for every audible line) is now silent while `isLibraryClipAudible()`,
// which is true only once a bed is actually sounding. The show's announcement
// happens BEFORE the bed (beginShow retires any old bed first, and
// whenSpeechIdle holds the new one until speech is idle), a real user turn ends
// the bed via stopSpeakingForInterrupt, and a poke during a show still plays
// its impact + body reaction but says nothing and arms no resume.
// r2026-11-24.308: the music YIELDS when she needs to talk.
// Owner: "stop the music or song if need to talk." Instead of muting her, a line
// that must be heard now ends the bed first: a poke during a show stops the
// bed before the impact clip and the spoken reaction (so the reaction is never
// layered over her song, and no resume is armed over it), and any `resumable`
// line reaching speak() while a bed is audible does the same. Non-essential
// lines (fillers, idle chatter, replay taps) are still dropped rather than
// interrupting the music.
// r2026-11-24.309: no reply opens on a lone particle — text level, not just tics.
// Owner re-reported the same 呀 opener after .305 (the tic fix was correct but
// not the source): the reply TEXT itself began with a bare 呀, which the
// clause splitter spoke and displayed as its own bubble. `stripLoneLeadParticle()`
// now runs in cleanForDisplay (bubbles) and cleanForSpeech (every spoken path),
// and prepareSpokenLead refuses a one-particle lead. `performanceIntroLine` no
// longer starts "好！" either — it splits into its own bubble — so it opens
// "好，呢首叫…" as one clause.
// r2026-11-24.310: left arm stops folding into the torso. `clampUpperArmAdduction`
// floored BOTH upper arms against the right−left shoulder line, which is outward
// only for the RIGHT arm; the left arm's outward is the mirrored vector, so its
// outward component read negative and it was never opened — the left hand stayed
// buried while the right hung at idle. The clamp is now side-aware, and the
// calibrated natural hang abducts each arm toward its own side (+X left, −X right
// per the poke-hit.ts frame). Regression: tests/arm-outward-symmetry.test.ts.
// r2026-11-24.311: front and back pokes mirror, and a poke is always audible.
// (1) `gainsFor()` carried separate `fromBack` rows (chest 0.34 vs 0.68, arm
// 0.34 vs 0.42 …) plus its own `case 'back'` spring, so a back poke was a
// quieter, differently-shaped movement, not the front one reflected through her
// XY plane. Direction now only picks the LATERAL recipe; front/back share one
// recipe and differ only in the sign decided once in axialRecoilFall().
// Regression: tests/poke-front-back-convention.test.ts (mirror invariant).
// (2) `speak()` drops any line that is not `resumable` while a song/dance bed
// is audible. Since 2026-11-29 a poke does not talk over a show at all: the
// impact plays on the overlay channel and no line is queued while she is busy.
// The idle path still carries `mustBeHeard` (a stale bed flag may not swallow a
// direct user action), and the spoken line comes from the hand-written bank in
// lib/poke-speech.ts — the old `pokeBurstSpokenLine()` template cut read as a
// bare body-part noun. Regression: tests/poke-speech-idle-gate.test.ts.
// r2026-11-24.312: the face is driven by the real voice, and a strong emotion
// lands with weight. (1) TTS mouth — an AnalyserNode on the audio element that
// is actually playing now feeds `feedSpeechLevel` (amplitude → jaw, spectrum →
// vowel) through the existing `vocal-envelope` helpers, with attack/release
// smoothing so the jaw does not jitter. Only same-origin/blob sources are
// tapped (a MediaElementSource on cross-origin audio outputs silence); gTTS's
// translate.google.com URL, speechSynthesis (OS voice) and any suspended or
// dead tap keep the old syllable clock. (2) The frame-mapper can emit ARKit
// brow/lip/cheek params as their OWN expression targets and removes that
// weight from the sorrow/angry fold — dormant on every shipped VRoid rig (six
// presets only), ready for a rig that ships the morphs. (3) Presentation, not
// data: a strong emotion punches to ~1.22× for ~120 ms then settles and holds
// (`lib/emotion-presentation.ts`), and surprise holds the lids open so the
// wide-eye read is not cut by an idle blink.
// r2026-11-29.313: Pixel, the 2D robot face, joins the cast as one pickable
// character next to the 3D VRMs. `CharacterDef.render` ('vrm' default |
// 'face2d') is checked BEFORE any model fallback: a face2d card resolves to an
// empty VRM chain (no seed-san, no models/undefined) and the chat stage mounts
// <FaceCompanion> instead of <CompanionCanvas>, so no WebGL context is made.
// The face consumes the same tickEngine()/sampleSpeech()/activeMove() signals
// as the VRM (lib/face-emotion.ts maps the engine's face channels to the SDK's
// expression states). Body-only chrome is hidden for it; dance/sing/move become
// a face expression + drawn bob, and poke becomes a blink/bounce reaction.
// Card art is local public/portraits/pixel-face.svg — no hotlink, no thumb bake.
// r2026-11-29.317: poke motion rebuilt as an explicit model. NEW lib/poke-motion.ts
// owns POKE_MOTION_SPEC (all 8 directions, stated in the viewer's frame) and is
// the only place a poke direction becomes motion; lib/vrm/frame-axes.ts measures
// her right/up/forward from the skeleton and conjugates the additive rotation
// into the bone's parent frame, so the same number leans the same way on
// seed-san and on the 180°-yawed default cast. A pure side poke drives ONLY the
// lateral channel (numerically zero pitch), front/back drive only pitch, and
// the 45° blend the owner called good is frozen as a golden test.
// Verification: tests/poke-motion-screen-space.test.ts projects the torso
// displacement into the viewer's frame across 8 directions × 5 camera yaws ×
// 4 rigs, instead of pinning internal signs.
//
// r2026-11-29.316: dragging a hand is SFX only, in every language. The old
// "shy after 3 grabs" TTS line (female-only wording, fired for male characters
// too) and its grab counter are deleted, not gated; a quick tap that lands on
// the hand zone is SFX only as well. Motion/arm-follow is unchanged.
// Regression: tests/poke-sfx-no-tts.test.ts, tests/poke-speech-idle-gate.test.ts.
//
// r2026-11-29.315: ONE BUTTON, ONE VOICE. Owner: "there are many voice button
// in each language, but they all sound like the same voice." Every hosted
// button resolved its neural speaker with edgeVoiceIdForTier(locale, gender,
// tier), and only the mid tier ships — so all five English female buttons were
// en-US-JennyNeural and both Mandarin female buttons were zh-CN-XiaoxiaoNeural.
// The pick was stored correctly and then discarded at the neural-id step. Each
// shipping gTTS button now carries its own edgeVoiceId (voice-capability.ts),
// voice.ts resolves it before any tier default, and the male roster grows from
// one per language to every usable male in the free read-aloud pool (zh 4,
// en 5). Voices the pool refuses (ja Mayu/Aoi/Daichi/Naoki, zh-TW YunJhe) are
// no longer shipping, and the Add pool only lists a second voice where one
// actually exists (ja has none). (.314 was taken by #626 while this branch was
// in review, so the serial renumbers.)
// r2026-11-29.319: one news tell is one fresh, summarised story.
// · Page chrome never spoken: a publisher's series standfirst (HK01's Bing
//   description for `AI搶飯碗1｜…`) is rejected whole, so the owner no longer
//   hears 「香港01 AI搶飯碗 系列 / 系列1 / 先由IT行業說起」. Site-feed homepage
//   rows, outlet-as-content headlines, kickers, and nav labels are junk.
// · Freshness is enforced, not assumed: a story older than 14 days is never a
//   candidate, and a `今日` ask only accepts the last 3 days *after* saying that
//   nothing is dated today. A 247-day-old IR wire can no longer be called
//   "today's news", and an undated row with an old explicit body date is out.
// · One story once: near-duplicate wire copies are merged, and the told ring is
//   written on the choose path, so five taps give five stories then an honest
//   exhaustion line.
// · Clauses follow sentences, not feed line breaks: `在 澳門`, `08400.HK` and
//   `MIECF` are never split into their own pause, and `08400.HK` is one token
//   for the splitter too.
// · Summarise, never recite: a structural guard rejects newline fragments,
//   entity lists, and article-length copies in favour of a re-tell or an
//   honest no-story line. Corporate announcements / IR / listing wires are not
//   news at source-URL or content level.
// · Light news is per-intent (funny / science / AI / entertainment / health):
//   a funny ask never gets straight news, and says so when nothing is funny.
// (.317 went to #629 the poke rebuild and .318 to #631 the volume sliders while
// this branch was in review, so the serial renumbers again.)
//
// r2026-11-29.318: Settings volume STEPS became SLIDERS. Owner: "add background
// sound volumn and character voice volumn scrolling bar at the setting page" —
// the three level rows (voice / background sound / effects) already existed as
// five 20/40/60/80/100 buttons, so this is a UI conversion of one control
// family, not a new volume system. lib/audio-levels.ts now accepts any integer
// 20…100, keeps DEFAULT_VOLUME (80) for anything corrupt (never 0 — a bad
// parse must not mute her), and a legacy stored 20/40/60/80/100 reads back
// unchanged. Same prefs keys (bgmVol / voiceVol / sfxVol), same single
// application points (applyBgmLevel / applyDialogueLevel / applySfxLevel), and
// the −12 dB speech duck from #624 still composes on top of the user's gain.
// Regression: tests/audio-levels.test.ts, tests/settings-volume-slider-a11y.test.ts,
// tests/bgm-duck-balance.test.ts ("the continuous Settings slider…").
// (.317 was taken by #629, the poke motion rebuild, while this branch was in
// review, so the serial renumbers again.)
// r2026-11-29.321: the spoken search fallback never recites the page. When the
// model returns nothing on a `Web:`/`Learn:` turn, lib/live-tools.ts used to
// speak `我查過喇 —` plus the first 160 chars of the fetched snippet, so page
// chrome, a series tagline, bullet runs or a half-finished clause were read
// aloud (owner, three times: "the news should be a summary, no directlly
// read"). saySearch now accepts only ONE finished prose sentence (real
// predicate, no nav/domain/ticker/series chrome, no bullet or entity run, no
// mid-clause cut) capped at SEARCH_TELL_MAX_CHARS = 72 code points; longer or
// messier snippets are refused, never clipped, and the fallback is the honest
// "found it, couldn't put it into my own words" line already shipped by #633
// (web-summary.ts recapFailedLine). The chrome predicate is shared via the new
// web-summary.ts export isPageChromeText, which reuses the LLM guard's nav /
// domain / markup constants without changing explainPageRecitation. Fact-turn
// quiet is still marked on every search turn. Regression:
// tests/live-tools.test.ts.
// r2026-11-29.322: the spoken search fallback is tuned to the owner's three
// answers. (1) SEARCH_TELL_MAX_CHARS 72 → 120 — 72 refused many ordinary
// sentences (a typical English news sentence is 100–150 chars) so the honest
// line fired almost every time; 120 is ~20–22 s of Cantonese (two breaths) /
// ~7–9 s of English, and over-long text is still refused, never clipped.
// (2) sentence selection happens FIRST: the first finished sentence that
// passes every guard is spoken, and a trailing truncated fragment is never
// considered — `clean prose。系列1 先由IT行業說起` now speaks the clean sentence,
// while chrome-only text, an outlet/series label glued to a sentence, an entity
// run, a ticker or a domain is still refused (new hasChromeSegment check
// catches feed labels joined without punctuation). (3) the honest line
// (web-summary.ts recapFailedLine, shared with the LLM recitation guard because
// it is the same failure mode) is a short statement now — no question mark, no
// "ask me again". Fact-turn quiet is still marked on every search turn.
// Regression: tests/live-tools.test.ts, tests/web-summary.test.ts.
//
// r2026-11-30.326: idle mode talks far less and moves on its own clock. Owner:
// "the character talk too frequent during idle mode… can use more idle move,
// but less idle talk" and then "no need count down."
// · ONE unprompted-speech scheduler (`lib/idle-cadence.ts`): every idle line is
//   a full-jitter draw inside 180–300 s (uniform, not a fixed 4:00), backoff
//   +90 s for each ignored line, hard cap 540 s; any poke / hand drag / chat
//   turn / mic speech restarts the clock and clears backoff (45 s grace, well
//   under the floor). Her own line restarts it too, so lines never stack.
// · No earlier path survives: the 12 s open-phase ability brief and the 40 s
//   chatter throttle are gone. The first quiet moment (≥180 s) now carries the
//   once-per-character ability reminder; "still there" moved to 6 min and the
//   soft closer to 12 min, so nothing unprompted can beat the floor.
// · Suppression: a due moment is deferred (fresh interval) while a music/song
//   bed is audible, a `role="dialog" aria-modal` sheet is open, the tab is
//   hidden, a mini-game/performance owns the body, or a fact read is fresh.
// · Body motion has its own cadence (`lib/idle-motion-cadence.ts`): a
//   jittered 18–34 s dwell that rotates to a different calm stand from the
//   same author family (never dance/banned/retired, never cross-family), plus
//   the existing 28 s joint re-blend. Quiet stretches therefore move MORE
//   while speaking less.
// · No countdown UI exists anywhere (owner cancelled it): only the pure
//   cadence/gates and their fake-timer tests ship.
//
// r2026-11-29.323: a second face — Mira. Owner: "keep existing robot face, make
// another new one look totally like Tenmin". Tenmin (iOS language app) was
// praised for talk tone, emotional voice and facial expression; this ships a
// warm 2D human face in that CLASS of design, drawn entirely from Canvas 2D
// geometry (no image assets, no web fonts, no new dependency, nothing taken
// from the Tenmin app). It is its own cast entry (`mira-face`, badge 48) and
// NOT the default — the robot face stays selectable, byte-identical, and the
// stored pick survives reload through the same `character` pref (`a01-shino`
// remains the fresh-install default).
// · One input contract: `faceHintsFromEmotion` + `sampleSpeech()` +
//   `lastLaughAt()` + snapshot status, the same values FaceCompanion already
//   feeds the LED face; only one rAF loop per face, cancelled on unmount.
// · Performing eyes: sclera, circular iris + pupil glints, upper/lower lids,
//   blink (fast close, hold, slower open, 240 ms refractory), idle saccades at
//   0.5–1.9 s, and brows that carry emotion.
// · Lipsync with viseme shaping: corner lift/pull/tighten, round "oh" for
//   surprise, teeth/tongue only when the mouth is actually open; silence closes
//   on the first quiet frame.
// · Aspect-ratio rule baked in: every radius comes from min(w, h) and the
//   backing store matches the canvas CSS box (DPR capped at 3), so circles stay
//   circular at 1:1, 3:4, 4:3 and 9:16 — measured in tests, not eyeballed.
// · `prefers-reduced-motion`: no saccades or idle bob, blink is an instant lid
//   change. Picker thumbnail is the renderer itself (one calm frame), so the
//   card art is local by construction.
// (.320 went to #633 web search, .321 to #635 the spoken-search fallback and
// .322 to #638 the search-tell tuning while this branch was in review, so the
// serial renumbers again.)
// r2026-11-30.324: the in-chat idle picker no longer covers her. `IdlePickerSheet`
// (a full-width bottom sheet behind a dimmed scrim, up to 78dvh tall, plus the
// round trigger button it opened from) is gone; in its place
// `components/ChatIdlePokeRails.tsx` renders two narrow columns in the chat
// room's own side margin — left = the same idle rows as `1 2 3 …` chips, one per
// row, `↺` on top to clear the pin and resume Auto rotation; right = every
// shipped poke line as `1…9` (head 1–3, side 4–6, front 7–9) through the existing
// `playPokeBurst()` voice path (no motion, no speech-pipeline change). Chips are
// a 22 px dial inside a 44 px tap box, so the interactive target is still honest
// while the chrome stays tiny. No scrim, no entrance animation, and the rails
// never take pointer events outside their own buttons, so pokes / drags / camera
// on the stage are untouched.
// · The clearance is measured, not eyeballed: `lib/chat-rails-geometry.ts`
//   projects her standing width from the camera (35° FOV, 2.15 m home distance,
//   0.48 m arm span) and `tests/chat-rails.test.tsx` asserts at 375×667, 390×844
//   and 430×932 that the chip rects, the tap rects and the character column are
//   pairwise disjoint; at 375 px the taps are 40 px wide and still clear her by
//   25 px, at 390 px by 1.6 px — so 375 is the binding width, not the largest
//   phone.
// · A11y / i18n: each chip carries `aria-label` + `title` from `STRINGS`
//   (`chatRailsIdleAria`, `chatRailsPokeAria`, zone nouns) in en / yue / zh / ja,
//   the two columns are labelled groups, focus order is idle → poke, and focus
//   rings use a negative offset so overflow never clips them.
// · Safe areas: rails are inset by `env(safe-area-inset-*)` with a 72/136 px
//   top/bottom clearance band. `prefers-reduced-motion` removes hover scale.
//
// r2026-11-30.327: voice dedupe. Owner: "many different voice buttons, but they
// are the same voice … delete the duplicated voices." #627 made every PICKER
// button carry its own Edge id; it did not look at the Settings keep/delete
// catalogue rendered directly below, whose 20 Edge rows auditioned a voice the
// picker already offers (grid `gtts:en-US:f:mid` and TTS-117 both resolve to
// en-US-JennyNeural). Those rows keep Keep/Delete but lose the duplicate
// audition button and say "already offered above — same voice". New invariant:
// tests/voice-no-duplicate-buttons.test.ts resolves EVERY enabled button per
// language and fails with the colliding ids. Removed-pin fallback (stored id no
// longer exists -> language default, never silence) is pinned there too.
// r2026-11-30.328: voice trim, 3 + 3. Owner: "still have so many useless or
// repeated voice button" → "trim: A, but no repeat the same voice please."
// English drops to US/UK/AU on both genders (Jenny/Sonia/Natasha,
// Guy/Ryan/William) and Mandarin to three by dropping Yunxia, the closest twin
// of Yunxi. Cantonese and Japanese cannot reach three — the free read-aloud
// pool holds 2F + 1M and 1F + 1M (probed 2026-12-01) — so those pickers state
// the real counts (`voiceFreeTierLimit`, all four UI languages) instead of
// padding the row with a duplicate. The Add control is gone: every language is
// at its ceiling, so it could only re-add near-duplicates. A saved pin naming
// a deleted id still degrades to the language default, and
// tests/voice-picker-3x3.test.ts pins the exact per-gender counts plus
// pairwise-distinct resolved neural ids.
// r2026-11-30.329: illustrated select cards for 17, 18, 25, 26, and 39-46
// (Mizuka v3 smaller-head / longer-body) plus 32 sunny chat backgrounds in
// the picker, baked/wired on DESKTOP. Official meadow/sakura set unchanged.
// r2026-11-30.330: one Cantonese female. Owner: "one button, one real voice."
// `tl=yue` and `tl=yue-HK` return byte-identical MP3s on the Google tier, so
// HiuGaai was a second label on HiuMaan, not a second voice. Cantonese is now
// 1F (HiuMaan) + 1M (WanLung); English, Mandarin and Japanese are untouched.
// The derived note reads `Cantonese: 1 female + 1 male available on the free
// voice tier.` A saved pick on the removed HiuGaai id degrades to HiuMaan
// (tests/voice-no-duplicate-buttons.test.ts), never to silence. The Settings
// catalogue row for HiuGaai keeps its keep/delete verdict but no longer gets
// an audition button (the id is no longer a shipping Edge voice).
// r2026-11-30.331: the deployed /selftest page no longer runs the whole test
// suite. Owner-visible defect it fixes: a merged, fully-green `pages` run at
// fa1865b4 failed on /selftest because the suite had grown to 441 files /
// ~3191 tests / ~170 s and Next.js kills a static page at 60 s per attempt,
// three attempts, then fails the build — the site stayed on the previous
// revision until a manual rerun. The page now bakes a curated 24-file subset
// (lib/selftest-subset.ts: poke motion, voice wiring, reply hygiene, news,
// volume, revision stamp, i18n string hygiene) under a 25 s hard budget, and
// says ON the page that it is a subset, with what that proves and a link to
// the CI workflow that runs the full suite. Every failure mode — red tests,
// timeout, vitest missing, crash — renders text; none can fail the export.
// The full suite still runs in ci.yml (`pnpm -r test`), unchanged.
// A second owner-visible defect is fixed on the same page: failure text used to
// bake the export machine's checkout path (`file:///D:/…`, `D:\…\node_modules`),
// so the published page differed per machine and leaked the local path. Every
// free-text channel now passes through lib/selftest-scrub.ts before it is sliced.
// (.325/.326/.327 went to the voice-dedupe, idle-cadence and BGM branches,
// .328 to the voice trim, .329 to the illustrated select cards, .330 to the
// Cantonese trim and .331 to the bounded /selftest export while this fix was
// in review, so the serial renumbers again per the P2f ledger.)
// r2026-11-30.332: the hum and the "ding ding" are gone; button ticks are opt-in.
// Owner, twice in two minutes: "the background hummmmmmmm sound is very
// annoying" and "I don't know why there are always some ding ding sound at the
// app. please stop those all ding ding sound". Both were the ambient scene bed
// in `lib/sfx.ts`, and both were synthesised from pitched oscillators:
// · HUMMM — the `drone` element (default scene `void`, plus aurora / ember /
//   abyss / sunset / cloudsea / galaxy, and `AMBIENT_DEFAULT`) was two sine
//   OscillatorNodes at 110 Hz and 164.81 Hz, started and never stopped for as
//   long as the scene lived. It reads as mains hum, not as air.
// · The `hum` element (`neon`) was worse: 60 Hz + 120 Hz sines, i.e. literal
//   mains hum.
// · `thunder` added a 46 Hz sine under the noise roll — same band, same tell.
// · DING DING — `crickets` fired three 4300 Hz sine ticks every ~0.9 s, and
//   `twinkle` rang 1250–2150 Hz sine pings every 2.5–7.5 s. On the default
//   `void` scene both played at once, on a timer, with no user action — the
//   "always some ding ding" the owner could not attribute to anything.
// Fix: the low layers are now BROADBAND FILTERED NOISE with a slow gain gust
// and no pitch (`air` = open-air room tone, `street` = distant traffic), and
// the only OscillatorNodes left in any bed are < 1 Hz gain LFOs, which cannot
// be heard as a tone. `twinkle` is removed; `crickets` chirp as band-passed
// noise at a real cricket cadence; `thunder` is low-passed noise with a slow
// swell. Owner's explicit steer: "some outdoor wind sound or outdoor street
// background sound is fine" — wind / rain / fire / birds / street all stay on
// by default, so the product does not become silent.
// · The per-press UI tick (`playUiClick`, wired to every button by
//   `components/UiClickSound.tsx`) is now OPT-IN under `amoji.ui-sounds.v1`
//   (default off) with one switch in Settings → Voice, because it was the
//   second half of "stop those all ding ding sound".
// · Mute All and Background-sound-off now stop an ambient bed on the same tick
//   instead of fading it over 1 s, so a mute never leaves a second of hum.
// · `tests/ambient-no-hum.test.ts` drives the real graph and fails if ANY scene
//   creates an oscillator at ≥ 20 Hz; `tests/ui-sound-optin.test.ts` pins the
//   tick's default-off + persistence + Mute All behaviour.
// r2026-11-30.333: the chat rails are the owner's list, exactly as asked.
// · LEFT rail: 10 idle poses (9–12 allowed), each with a distinct SITUATION —
//   `lib/idle-rail-poses.ts` is now the single table the rail reads. C15, C164
//   and C165 were deleted because they duplicated another row's situation
//   (neutral stand / calm idle / happy idle), not because they looked wrong.
// · RIGHT rail: exactly 7 poke voices, zone-agnostic. Every body-location label
//   ("個頭", "側邊", "前面") is gone; the extra authored lines are parked in the
//   unconsumed `POKE_VOICE_POOL` instead of being deleted.
// · Both rails now render on the 2D companions (Pixel, Mira) too — the old
//   `!faceOnly` gate is removed. The face box leaves a 48 px gutter on each side
//   (`faceColumnRect`) so the chips cannot cover her, and a pinned pose drives
//   the 2D face expression so a chip is never dead there.
// · `tests/chat-rails.test.tsx` asserts both rails are disjoint from the tall
//   3D character column AND from the wide 2D face box at 375/390/430 px.
// r2026-12-01.339: the music / song body stops ghost-spinning and shaking.
// · WRIST CRAWL. `applyIdleClipSoftening` adds a local euler nudge on top of
//   the mixer every frame; HypeMan / DJ / DJ02 (`lib_C116/C117/C128`) key no
//   hand and no forearm track, so nothing reset the wrist and the nudge stacked
//   into a slow full turn. The nudge now only applies to a bone the mixer
//   rewrote this frame, and `clampHandNoSpinBones` caps any wrist at ~149°.
// · LEG / BODY SHAKE. Those three bodies were missing from DANCE_LEG_CLIP_IDS,
//   so their hip/leg tracks were pinned at load while plantFeet() copied the
//   rest hips back every frame. They now own hips + legs, and the canvas frees
//   the feet for the IDLE clip too (a dance body played as the idle has no
//   perfAction), and skips the standing-idle arm rewrites on it.
// · ONE WRITER. The quiet-body cadence defers while a music bed / performance
//   body is live (`bodyMotionSuppressed`) instead of swapping the body mid-song.
// · OWNER PICKS. His clip-level 採用 (IdleMixamoHappy, curated `sing` row) now
//   composes into the sing body list, so his chosen sing motion plays instead
//   of the hardcoded Rokoko shortlist.
// · `tests/music-motion-ghost.test.ts` fails a 360° crawl over 10 s of frames
//   and pins the guard, the ownership and the owner-pick precedence.
// r2026-12-01.341: the owner's committed song / listen selection is authoritative.
// · `data/owner-perf-selection.json` is now stamped (`stamp: 2026-11-18.1`);
//   `hydrate()` trusts a runtime blob only when its stamp matches, and the old
//   `amoji.ownerPerfPicks.v1` key is deleted on sight. Before this, a stale
//   blob won over the committed set and `mergeOwnerSongClipIds` UNIONED it back
//   in, so the four songs the owner 刪除 (twinkle / silent-night / joy /
//   lullaby) kept replaying — and stale listen MVs widened the pool.
// · Song picks now REPLACE (never union); a committed-DC guard drops 刪除 ids
//   even if a stale picker-notes blob claims 採用, and the ship-set fallback is
//   the owner's three 採用 picks instead of the deleted demo rotation.
// · `tests/owner-perf-picks.test.ts` / `tests/owner-song-picks.test.ts` pin the
//   stale-blob, real-music-button-query and listen-MV cases.
// r2026-12-01.343: a PC mouse wheel now moves the cards (owner: "allow PC
//   scrolling on mouse to scroll the cards in character selection and
//   background and voice. the middle scrolling on mouse to scroll the cards").
// · `lib/wheel-nav.ts` is the one policy for both card surfaces: a plain
//   vertical notch = one card, 260 ms apart (a spun wheel cannot skip the
//   cast), line/page deltaModes normalised, ctrl+wheel (pinch zoom) untouched,
//   and the old sideways trackpad / shift+wheel path keeps its exact direction.
// · ArcFan — character, background and language fans — no longer hands EVERY
//   vertical notch to the page (that is why a mouse could never move a card).
//   It steps the ring and hands the notch back at the first/last card, so the
//   board's single scroller still works and nothing is scroll-trapped.
// · HScrollRow — the wardrobe strips — had no wheel listener at all; a vertical
//   notch now moves `scrollLeft`, and is released at either end. A sideways
//   trackpad swipe stays native, so its momentum feels exactly as before.
// · The voice row is a wrapping grid with no horizontal overflow, so its cards
//   are reached by the page wheel, which is left alone.
// r2026-12-01.345: closer startup framing + the watch-the-stars close-up.
// · STARTUP TOO FAR (owner: "please make the start up chat room character
//   closer. now too far"). `lib/camera-frame.ts` `chatHome` / the exported
//   `defaultChatFraming` replace `upperBodyHome` as the SHIPPED resting shot:
//   the vendored default cast (seed-san, measured in bind pose) goes 2.15 m →
//   1.518 m at the same 35° lens and the same upper-chest aim (1.208 m, still
//   under the pan clamp), i.e. 1.42× bigger linearly, 2.01× the screen area,
//   head 17.0 % → 24.0 % of the frame height with 0.10 m of air above the hair.
//   Distance stays cast-relative (span × 2.83, clamped 1.40–2.15) and a crop
//   guard — pinned to the MEASURED crown (0.23 m above the head bone, not the
//   earlier 0.155 guess) — pushes the lens back out for a rig that would crop.
//   That guard can never make a shot FURTHER than yesterday's. Double-tap
//   reset, leave and the star QUIT path all read the same `homeDist`.
// · STAR CLOSE-UP (owner: "big head side view watching upward, right next to
//   you, on your side"). `stargazing` is a SEPARATE absolute framing (lens on
//   her +X side, 1.2 m, aim 7 cm above the head bone), eased in/out over 1.7 s
//   and only while the watch-the-stars moment is live; at blend 0 the canvas
//   is byte-identical to the old orbit path. Her head centre is pinned into
//   the side third — 58 % of the frame width on a phone (edge-limited: the
//   skull is already ~75 % of the width) up to 81 % on a desktop window — with
//   the trailing edge held at 90 % of the half-width at every aspect.
// · HEAD FOLLOWS THE SKY. The neck pitch is a pure function of the published
//   view altitude (fallback 40° above the horizon while no sky module exists),
//   clamped to 0.55 rad, and the yaw follow wraps degrees and clamps to ±0.5
//   rad. It is ONE additive channel rebuilt from its own base every frame, so
//   the #649 ghost-spin class cannot return; `tests/starview-framing.test.ts`
//   replays 10,000 frames and fails any accumulation.
// · The watch-the-stars bed ending now ends the moment (ChatPanel), so the
//   close-up camera cannot outlive the 90 s timer. Poke hit zones needed no
//   change: `classifyPoke` works in world space off her bones and the mesh
//   raycast, so a closer lens moves the zones WITH her.
// r2026-12-01.346: the character stops talking when you leave the chat room.
// · Owner report: "the character keep talking when I enter the character
//   selection page, please make all sound and voice stop at character select
//   page and setting page." Nothing silenced speech on the way out: the panel's
//   unmount cleanup stopped only the mic + VAD, so the active TTS line (a
//   module-scoped <audio> in `lib/gtts.ts`), every queued line behind it, the
//   performance bed and reaction clips all outlived the route change.
// · `lib/audio-silence.ts` is the ONE "silence everything" routine
//   (`silenceAllAudio(reason)`): speech queue + every TTS tier + captions + lip
//   sync, reaction/gesture clips, band/piano/song beds, the ambient scene bed,
//   stray <audio>/<video> (paused AND rewound), and the browser speechSynthesis
//   queue with two later cancels so a queued utterance cannot re-fire.
// · Surfaces: `ChatPanel` unmount, `SelectionBoard` mount (`/select` AND
//   `/change` — covers deep links, history back and bfcache), and
//   `SettingsSheet` open (an overlay, not a route).
// · `lib/chat-speech-gate.ts` is the second half: `speak()`/`sing()` drop a
//   line while the gate is closed, so a reply fetch or idle timeout that
//   resolves AFTER the route changed cannot start talking on the select board.
//   Nothing auto-resumes a cut line; the chat room mount and a deliberate
//   Settings audition re-open it. The board's unmount re-opens it for the rest
//   of the app. Closing Settings re-arms ONLY the continuous ambient bed.
// · Tests: `audio-silence.test.ts`, `audio-silence-wiring.test.ts`,
//   `chat-speech-gate.test.ts`.
// r2026-12-01.347: stargazing is a game SCREEN, and its quit really quits.
// · The star moment was a passive backdrop (`WatchingStarsBackdrop`, 19 lines,
//   `pointer-events-none fixed inset-0 z-[4]`): nothing owned it, so nothing
//   closed it and the chat chrome drew over the sky — the owner's "mixed" look
//   and "it will not jump back to normal chat room".
// · It is now `components/StarStage.tsx`: a fullscreen z-50 stage in the
//   MiniGameOverlay family (same layer, same `aria-label={uiCopy(lang).back}`
//   back control) with its own viewfinder frame, vignette, HUD type and footer
//   line. The night sky stays a CHILD (`WatchingStarsBackdrop active`), so the
//   sky agent's star map keeps its props contract.
// · `lib/star-scene.ts` owns one flag and one exit handshake. `quitStarScene()`
//   clears the flag, drops the shared `MiniGameView` camera override and fires
//   `amoji:star-scene-exit`. ChatPanel answers by stopping the
//   `bed-observing-star` bed (`endPerformanceMusic`), cutting her intro line,
//   dropping the now-playing chip and handing the body back to normal idle.
//   Escape (capture phase) is the same call site.
// · Chat chrome is suppressed through ONE flag: the page's existing
//   `gameChromeHidden` switch becomes `chromeHidden = gameChromeHidden || starScene`,
//   and ChatPanel renders no history / mic orb / composer while the stage owns
//   the room (it stays mounted so the quit teardown still runs).
// · Star framing is NOT written here — another agent owns `lib/camera-frame.ts`
//   + `CompanionCanvas`. The r345 stargazing close-up is prop-driven
//   (`stargazing={watchingStars}`), so the same state this quit clears eases her
//   back to `chatHome`; `STAR_CAMERA_HANDOFF` in `lib/star-scene.ts` stays the
//   one marked call site for any future imperative framing mode.
// · `tests/starwatch-stage.test.tsx` proves the quit control runs the exit path,
//   the camera hand-back, the chrome flags and repeat enter/quit; the existing
//   `tests/watching-stars.test.ts` keeps its demo-bank assertions and pins the
//   stage mount.
// r2026-12-01.349: Mandarin's female voices are genuinely different now.
// · Picker: removed the third Mandarin female (`tl=zh-HK`), which was the SAME
//   MP3 as `tl=zh-CN` (19008 B, md5 5E7BAF4BA011…) and is a Cantonese tag.
//   Mandarin honestly ships TWO distinct females: zh-CN and zh-TW.
// · Characters: an unpinned Mandarin female line now uses her cast region
//   (`effectiveVoiceChoiceId` → the character's `zh-TW` bucket), so two female
//   characters are not one woman on either the Google MP3 tier or the Edge
//   relay. A saved voice pin still wins.
// · `lib/edge-tts.ts` CAST no longer collapses its female zh column onto the
//   two Mainland ids. No non-zh column changed.
// · `tests/voice-zh-female-distinct.test.ts` pins the md5 finding, the two
//   distinct buttons, the cast spread and the removed-pin fallback.
// r2026-12-01.350: the stargazing scene is the REAL sky, and you can drag it.
// · `lib/sky/stars.json` is a pruned Hipparcos subset (1 627 stars, mag ≤ 5,
//   45 799 bytes) that replaces the old random `SceneFX fx="stars"` dots —
//   invented sparkle is gone. Provenance + licence: docs/SKY_CATALOGUE.md.
// · `lib/sky-projection.ts` does JD → GMST → LST → first-order precession →
//   alt/az → stereographic screen in-house (no dependency): adding
//   `astronomy-engine` would have churned pnpm-lock.yaml and broken the
//   `--frozen-lockfile` CI gate. Stars below the horizon are never drawn.
// · Observer comes from the place already cached for weather (no new network
//   call, no new permission prompt); with no cached place it is Hong Kong and
//   the scene says so in a faint corner note.
// · Drag pans, wheel/pinch zooms (fov 25..120, alt 0..90 clamped). The wheel
//   only preventDefaults when the zoom actually moved, so it never scroll-traps
//   at a limit; the overlay mounts only while the scene is active and only the
//   primary button pans, so the camera gestures are untouched.
// · `lib/sky-orientation.ts` is the shared contract the 3D owner reads to aim
//   the character at the same sky: get/set/subscribe over {az, alt, fov},
//   default looking up 40° south. (Serial .350 — .342 and .344–.349 are held
//   by sibling branches / already on main.)
// r2026-12-01.351: the two rails honour the owner's own selection again.
// · LEFT rail: `resolveIdleRail()` rebuilds the chips from `ownerIdleClipIds()`
//   plus the enabled `ownerIdleRailNums()` (both via
//   `committedOwnerPickerSelection()`), so the fixed 10-pose table shipped in
//   .333 can no longer bypass his pick. It renders 9 chips: five of his owner
//   ids directly (IdleInnersceneSam, IdleRpmFStanding001, IdleMixamoIdle,
//   IdleMixamoBreathing, IdleMixamoHappy), his two extra neutral stands
//   (IdleMixamoStanding, IdleNeutral) resolve into the IdleMixamoIdle situation
//   instead of becoming a duplicate chip, and C156–C159 top the rail up to the
//   owner's 9-chip minimum. One chip per SITUATION, never two of the same pose.
// · RIGHT rail: the 7 poke chips are 7 DIFFERENT recorded reaction families —
//   ouch / oh / what / yelp / arrr / huh / gasp — played as one-shot SFX via
//   `lib/poke-rail-sfx.ts`. They used to be 7 sentences read by the one active
//   TTS voice, which is why every button sounded the same. Body-hit pokes keep
//   the spoken `POKE_LINES` bank and the Want/zone clip table untouched.
// · The owner's 108 "New poke" clips (CMA00448–CMA00555) join the CMA catalog;
//   the rail uses seven of them and none of them enter body-poke rotation until
//   the owner taps Want.
// · `tests/chat-rails.test.tsx` now asserts the recorded layer differs per chip
//   (family + code + file), that each file exists on disk, and that the right
//   rail is a non-scrolling 7-chip grid; `tests/idle-picker-c-numbers.test.ts`
//   asserts the rail comes from the owner pick, not from a static table.
// r2026-12-01.352: the star screen stops burying her close-up.
// · r347 wrapped the whole stage in ONE `z-50` layer while r345's stargazing
//   close-up relies on `CompanionCanvas` raising itself to `z-[5]` — above the
//   night wash (`z-[4]`), below the HUD. So the opaque star wash inside that
//   z-50 wrapper painted OVER her: the owner's "big head side view watching
//   upward, right next to you" became a star gradient with a HUD on it.
// · `components/StarStage.tsx` is now two layers: sky wash + vignette + scrims
//   at `z-[4]` (UNDER her), HUD + quit + title + footer at `z-50` (OVER her).
//   The frame moved down with the sky so it can never darken her either. The
//   sky root itself carries no z-index (r350), so the wash can never lift above
//   the HUD and bury the quit control.
// · Nothing else changes — same quit control, same one chrome flag, same
//   strings. `tests/starwatch-stage.test.tsx` pins the two-layer contract and
//   `tests/watching-stars.test.ts` pins the camera hand-back to the same
//   `stargazing` prop the quit clears.
// r2026-12-01.353: the second Cantonese female is REACHABLE again.
// · Audit found Cantonese at 1 reachable female (HiuMaan) even though
//   `zh-HK-HiuGaaiNeural` was already in the catalogue. It was not a
//   `shipping` Edge id, so `resolveEdgeVoice` ignored it and every yue female
//   tap fell back to HiuMaan — the owner's "all female voices sound the same".
// · Cantonese ships HiuMaan + HiuGaai (2F/1M), and the proxy probe shows two
//   genuinely different MP3s (28 944 vs 34 272 bytes, different hashes).
//   Japanese stays at one female (Nanami): `ja-JP-AoiNeural` / `ja-JP-MayuNeural`
//   answer `upstream closed 1007: Unsupported voice` (502) while Nanami and
//   Keita answer 200 in the same run, so shipping them would be two labels
//   over one sound. One button still = one Edge id, and a pick still applies
//   to the NEXT reply through the existing utterance pin. The gTTS fallback
//   caveat is unchanged: `yue`/`yue-HK` are one Google MP3, so the distinct
//   Cantonese voices are heard on the Edge/relay tier.
// · `tts-app-picks` duplicates stay de-duplicated at the button surface:
//   TTS-002/003, 027/028/030/031/036, 058/059 and 115/117/118/120/140/144 have
//   no audition control because the picker already offers that speaker.
// · `tests/voice-distinct-females-per-locale.test.ts` is permanent: >= 2
//   resolved female voices where the pool serves two, no duplicate resolved
//   voice among tap-able buttons, and the refused Japanese ids stay out of the
//   picker so the short row can never become two labels on one sound.
// r2026-12-01.354: Shapeweld Catwalk_Idle imported as #134 / C196
//   (`lib_C196.vrma`) — the official in-place catwalk clip from the same folder
//   as C160/C164/C165. It does NOT reuse the C161 in its own source filename:
//   the free-library gallery and this repo already assign C161 (repo: retired
//   IdleUAL2Phone), and C166–C169 / C194 / C195 are other gallery cards, so it
//   takes the next free code from notes/ANIMATION-IDS.json (`next: 196`).
//   Planted feet are WRONG for this one: it is an in-place catwalk *walk* loop
//   (10.0 s, full thigh/shin/foot/toe keys), so it is the first idle-library
//   row listed in `clipFreesFeet` (LOCOMOTION_CLIP_IDS). Pinned to the rest
//   pose it would render as a statue with static legs and both ankles solved
//   onto one spot. Shapeweld_Idle / Shapeweld_HappyIdle were already shipped
//   byte-identically as C164/C165, so they were not re-imported. Picker-only,
//   NOT on the curated rail, no song mapping.
// r2026-12-02.355: the five Shapeweld clips that shipped as catalogue rows but
//   had NO routing reference (C156 Samba / C157 WaveDance / C158 Uprock /
//   C159 Breakdance / C160 Bashful) are now reachable. performance-motion gains
//   four genre tags (samba/latin ~120, mid-tempo wave ~104, breakbeat ~112,
//   breakdance ~132), chat-auto-idle asks for those styles explicitly (its
//   generic 'cheerful pop' hint used to answer lib_C61 and make every genre
//   branch dead code), and the shy/embarrassed mood resolves the bashful C160
//   stand instead of dancing. The older first choices (soft ballad → C112,
//   disco → C116, generic dance → C61) are untouched; the four dance bodies
//   free the hips/legs in plant-feet (uprock/breakdance leave the ground),
//   while C160 stays planted. Curated rail untouched — it is owner-pick driven.
// r2026-12-02.356: 16 free-library motion clips converted to VRMA and wired
//   into the idle library (#135–150): KayKit kungfu / pose / locomotion / jump
//   retargeted onto the Mixamo humanoid (no legs in the source puppet) and two
//   Quaternius UAL1 poke reactions exported direct. Jump/hop/run/walk/dash are
//   freed from plant-feet so the take-off arc survives; kungfu/pose stay
//   planted. Library-only rows, no curated-rail promotion.
// r2026-12-02.357: the 81 owner-selected anime cards get an honest home.// · `/cast` is a NON-PLAYABLE cast library gallery: 81 cards from the free
//   VRoid Hub character library, 384x512 each (9,759,570 bytes total),
//   lazy-loaded, with per-card creator, source URL and the per-model VRoid Hub
//   grant. No `.vrm` was imported (81 models ~1.27 GB, `public/models/*.vrm`
//   is gitignored), so no tile is selectable, no tile greets, and no tile
//   routes to /chat — the "81 characters that render nothing" bug is
//   impossible by construction (`tests/cast-library.test.ts`).
// · All 17 swimwear/bikini entries are kept, per the owner. The gallery shows
//   the card art exactly as supplied; no new surface is more revealing.
// · `/credits` links to the gallery and `sitemap.xml` lists `/cast`.
// r2026-12-02.358: 24 Microsoft Rocketbox standing idles (MIT © 2020 Microsoft,
//   NOT CC0 — sidecar licence beside the clips) converted from the 3ds Max Biped
//   rigs and wired at #151–174. The six breathe clips opt out of the idle
//   amplitude dampener (their authored motion is 0.2–1.0°, so the 0.38 body
//   scale flattened them into statues). Foot planting was decided by measuring
//   the SHIPPED VRMA through the production hips rebase + clip factory against
//   seed-san: 22 clips keep the ankle within 0.0–7.3 cm (a weight shift that one
//   shared ground contact should pin instead of letting it slide), while only
//   C188 (25.4 cm) and C191 (15.3 cm) really step and are allowlisted in
//   clipFreesFeet. Library-only rows, no curated-rail promotion.
// r2026-12-02.359: a pose-rail pin on C156 Samba / C157 WaveDance / C158
//   Uprock / C159 Breakdance is honoured for DANCE too, not only while she is
//   standing. `ownerDanceClipPrefs` accepted a pin only when its curated rail
//   row had `category: 'dance'`, and those four Shapeweld dances are
//   deliberately NOT on CHAT_IDLE_CURATED (anti-promotion rule) — so the
//   moment music played the pin vanished and the hip-hop default took over:
//   she stood as Samba, then danced hip-hop. A pin whose library source lives
//   under `animations/dance/` is now a dance body. `lib_C160` Bashful ships
//   under `animations/idle/`, so the planted STAND can never be selected as a
//   dance. Regression: `tests/pinned-dance-body.test.ts`.
// r2026-12-02.360: 7 more cards join `/cast`, plus per-card creator credit.
// · 88 cards now (was 81). The 7 new ones are owner-picked at 384x512,
//   ~0.84 MB total (10,637,821 bytes overall). Still NO `.vrm`: the gallery is
//   artwork only and nothing on it is selectable.
// · Four cards do not carry the blanket "Attribution NOT required" grant.
//   Their own licence file requires a visible credit, so `/cast` prints
//   "Credit: <creator>" as real translated text on the tile and in the detail
//   sheet: A156 Hatsumi, A154 SlyBlue, A152 Mug, A64 Animeit/Neural4D. The
//   other 84 cards show no credit line at all.
// · `creditRequired`/`creditName` are per-card fields in
//   `data/cast-library.json`; `tests/cast-credit-render.test.tsx` proves the
//   four credits render and the others do not.
// r2026-12-02.361: the last four Rokoko club dances ship as local VRMA.
// · C115 DancingWithDrink, C129 Bouncer02, C144 ClubDancer03Sitting and
//   C145 DrinkLeftHand convert with the #51 pipeline (Blender 5.2 + VRM Addon
//   `bl_ext.user_default.vrm`), via `fbx_to_vrma_dance_r360.py`, which loads
//   `fbx_to_vrma.py` and overrides only the clip table.
// · C115 is the 52-bone `mixamorig:Reference` rig; the addon's auto-assign is
//   correct there. C129/C144/C145 are the 62-bone `Sam` rig, where auto-assign
//   is off by ONE level (head<-Neck, upperArm<-Shoulder, lowerArm<-Arm,
//   hand<-ForeArm, spine<-Spine4) and leaves neck/chest/upperChest/shoulders/
//   toes empty — the map the already-shipped C118/C119/C124 files carry. The
//   wrapper applies the measured chain instead (Hips -> Spine1..Spine3 ->
//   Neck -> Head, Shoulder -> Arm -> ForeArm -> Hand, Thigh -> Shin -> Foot ->
//   Toe). Spine4 is 0.00 deg on all three Sam clips, so it is dropped lossless.
// · Catalogue rows #175–#178 (`IDLE_LIBRARY`), `DANCE_CLIP_SOURCES` status
//   `local`, and the numbered maps. They are NOT mapped in
//   `performance-motion.ts` and take no curated rail row: a drink-in-hand or
//   sitting pose is look-specific, so it must not hijack soft-ballad/party.
// · All four join `DANCE_LEG_CLIP_IDS`. C144 matters most: it is a SITTING
//   dance, so `pinPlantedClipTracks` would otherwise snap her hips/legs back
//   onto the standing rest pose and destroy the pose.
// · rest hips Y is 0.9399694 for every file (scale 0.8464, positive), so
//   `sanitizeClipHipsScale` is a no-op and `rebaseClipHips` keeps authored
//   hip travel. `tests/vrma-rest-hips-scale.test.ts` now covers all four.
// r2026-12-02.362: 12 bighead stills re-packed 58% smaller (2.36 MB saved, same
//   382x512). Assets are cache-first into a revision-named cache, so without
//   this bump a returning client would keep serving the old heavy PNGs for the
//   life of its cache. Image-only: no code path changed.
// r2026-12-02.363: restore the 12 illustrated select cards (cast 17/18/25/26/39-46).
//   The .362 "re-pack" commit wrongly replaced them with the older 3D captures;
//   bytes here now match bigheads_illustrated/png_382x512 exactly.
// r2026-12-02.364: the verified 2026-12-05 tree ships together.
// · Voice capacity: HiuGaai restored beside HiuMaan (100 Cantonese female slots
//   for 77 characters); a short pool now degrades with one warning instead of
//   throwing at module load and making the app unbootable. Japanese still has
//   one female neural and repeats slots (owner accepted).
// · Camera gestures: one pointer orbits, two pan/pinch, mutually exclusive; the
//   PC hold-to-pan only arms for a mouse.
// · Mic recovery: the failure reason is state, cleared on every tap, so a denial
//   cannot latch the mic off. The recognizer also ends an unrecoverable attach
//   after four failed starts instead of spinning under a "listening" button.
// · Distinct voice buttons: button identity reaches the device voice; collisions
//   are labelled "≈ same system voice" instead of pretending to be speakers.
// · Nine owner poses/dances wired (lib_C118/C119/C197/C198 plus catalogue rows).
// · Playable cast: 41 roster models stream from amoji-cast-cdn (CORS, real
//   glTF); the 77 female + 7 male want characters are reachable on `/select`.
// · `89 cast cards on `/cast` (adds A148 iinchou-jk) and `/credits` art.
// · News: the spoken tell is now an extractive summary with a character budget,
//   not the feed body read aloud (owner 2026-12-05).
// · Owner job ledger + operating rules recorded in docs, with a parity test.
// · Poke right rail round 2 (owner 2026-12-06): chip 9 deleted; 10 `argh` and
//   11 `ow` got genuine female takes so they stop being silent on a female
//   character; new chips 12 `ouch`, 13 `smile`, 14 `giggle`, 15 `ha`. A chip
//   with no take for the character's gender is no longer rendered, so a silent
//   chip is structurally impossible; the rail scrolls the ten female chips.
//   No service-worker logic change; CACHE moves so returning clients re-fetch.
// · Poke voice felt late (owner 2026-12-06: "a bit delayed according to the poke
//   move"). The recordings were not the cause — chip 2 female answers 10 ms
//   after its first byte — so the rail now silently preloads the on-stage
//   gender's takes on chat mount / character change, and a tap reuses that
//   element instead of fetching and decoding at tap time. Nine takes that did
//   have >30 ms of inaudible lead-in were trimmed (see ledger J-039).
// · Left idle rail (owner 2026-12-06: "Please give me back the previous 9 and
//   10"). His old Relaxed standing / Settled return at 10/11; Street stays 8 and
//   ShowOff stays 9, and the J-031 chips 10-25 shift to 12-27 with none dropped.
//   No service-worker logic change; CACHE moves so returning clients re-fetch.
// · Mic rewrite (owner 2026-12-06: "The mic still not working." / "It works
//   before but not working now. It must be your programming problem"). One
//   state machine (`lib/mic-machine.ts`) replaces the competing `listening`,
//   `micDismissed`, `micIssue` and `micModeRef` booleans, so the orb can never
//   glow while inert and a failure can never latch the button off.
//   `getUserMedia` runs synchronously inside the tap, after
//   `releaseMicCaptureNow()` so a lingering Silero stream cannot cause
//   DeviceInUse. A hard desktop-Chrome block now names
//   chrome://settings/content/microphone and the Windows privacy toggle, and
//   the door renders in place instead of marking audio ready with no gesture.
// · A poke no longer overlaps the talking (owner 2026-12-07: "the poke voice now
//   overlap with the talking, please show the poke first and continue the
//   talking after the poke voice. never over lap"). A poke (rail chip or body
//   touch) now CUTS the line she is on first, plays the impact alone, and then
//   continues the same reply in order — the interrupted sentence restarts from
//   its own start, queued sentences follow, nothing is duplicated or dropped,
//   and a second tap still resumes exactly once after the last clip. Mute or
//   leaving the room drops the resume instead of talking into the wrong
//   context, and a clip that never reports its end cannot wedge the queue
//   (ledger J-043). No service-worker logic change; CACHE moves so returning
//   clients re-fetch.
// · A spoken poke response is throttled (owner 2026-12-06: "around 5 pokes
//   result one poke response phase … count again after 20 seconds"). Pokes 1–4
//   of a run stay silent, poke 5 speaks once, and the run restarts after 20 s
//   without a poke. The right-rail SFX and the body recoil stay unthrottled
//   (ledger J-045).
// · Start-up gate (owner 2026-12-07: both "I can hear" buttons grey and dead;
//   "the top of the page got trimmed"; "the bottom button, Enter the room to
//   chat, sound like very dirty talk ... simply use ENTER or NEXT or OK").
//   The two hear answers were gated on the WHOLE TTS fallback chain settling,
//   so a tier that played audibly but never fired `ended` after Chrome switched
//   the output for the mic left both disabled for a minute or more (a blocked
//   mic never gated them, but it made the page look broken). They now arm in
//   the sample tap, and a confirmed "I can hear it" also clears the false
//   sound-failed hint. The page safe-centers a tall child instead of clipping
//   the title and half the language row above the scroll origin, with
//   safe-area padding for the notch. The final button is `OK` in en / yue / zh
//   / ja (ledger J-044). No service-worker logic change; CACHE moves so
//   returning clients re-fetch.
// · News today-only (owner 2026-12-07: "The news button response very weird, I
//   prefer today news only.  no old news."). One HK clock
//   (`lib/news-freshness.ts`) now feeds both the spoken date and the window;
//   a 今日 ask keeps only rows dated today in Asia/Hong_Kong, drops undated
//   rows, and answers with one clean "今日暫時未有新聞。" instead of the old
//   "no news today / today is 12月6號 / newest is 禮拜四" contradiction (J-044).
// · Owner batch 2026-12-07 (one merge, `.379`): numbered music/song/dance rail
//   (18 entries); poke rail 2…12 with chip 13 deleted and body poke always chip
//   2; weather names the resolved place first; Cantonese second female voice
//   routed to her own neural speaker (no voices deleted); chest bounce larger,
//   symmetric clamp, returns to rest; phrase rail scrolls with the PC wheel.
// · A spoken poke response is throttled (owner 2026-12-06: "around 5 pokes
//   result one poke response phase … count again after 20 seconds"). Pokes 1–4
//   of a run stay silent, poke 5 speaks once, and the run restarts after 20 s
//   without a poke. The right-rail SFX and the body recoil stay unthrottled
//   (ledger J-051).
// · No-stale-cache structural pass (owner 2026-12-08: "I suggest you write the
//   program again or use new website to clear the cache problem"): the
//   offline-first service worker is removed. `public/sw.js` is now a
//   self-destructing worker that wipes every cache and unregisters itself;
//   `ServiceWorkerRegistrar` unregisters any surviving worker on load and
//   registers nothing; the root layout asks the browser not to reuse a stored
//   document; a tappable revision chip copies the build string; and a
//   chunk-load failure shows one visible reload banner. Offline mode is
//   deliberately deferred (ledger J-052).
// · iPhone Safari audio (owner 2026-12-07: "both voice and mic not working in
//   my iphone safari, but both working in my PC chrome" — PC Chrome confirmed
//   fine two minutes earlier). Two separate platform rules, one fix each:
//   the mic path was Web Speech, which Safari cannot run as a continuous chat
//   session, so the phone now records with MediaRecorder (mp4) and posts it to
//   the same free worker on /stt (Workers AI Whisper); and a TTS line started
//   after a fetch is refused by WebKit, so one warm `playsinline` element is
//   primed inside the gate/Start/mic gesture and every later line reuses it,
//   with a visible "sound needs one tap" notice when a line is really refused.
//   `lib/audio-capability.ts` answers can-speak/can-hear from real feature
//   detection so a button is never rendered alive when its path is absent.
//   PC Chrome keeps `new Audio()` + SpeechRecognition byte-for-byte.
// · Owner ship round 2026-12-08 (ONE merge of the eight unmerged branches,
//   one stamp `.380`): stored prefs can no longer latch silence (schema v2
//   whitelist migration + boot repair + "Reset sound settings"); a numbered
//   music-rail tap starts its own audio inside the gesture instead of a dead
//   Mixkit preview or an 8–12 s intro wait; idle roles follow the owner's
//   left-rail numbers (7 happy, 10/17 normal 2nd/3rd, 12 under-sea, 19
//   relaxed) and both chat rails are always-visible scroll columns; the TTS
//   voice buttons became a permanent numbered right rail whose chain refuses
//   to give two buttons one speaker, with one Mandarin female (Xiaoyi) on her
//   own relay speaker; dragging her hand now earns an escalating shy line
//   instead of nothing; and `/doctor/` is a static self-diagnosis page for
//   iPhone audio + mic. The voice worker was redeployed so `POST /stt`
//   (Workers AI Whisper) is live next to the existing TTS route.
// · Owner 2026-12-08, "380 still mic not working" (voice-session rewrite,
//   Bible rule 16): EVERY microphone capture in the app now goes through one
//   owner, `lib/voice-session.ts` — one lease, one `getUserMedia` call site,
//   one `SpeechRecognition` constructor, and a guard that refuses (throws in
//   dev/test, logs + degrades to "busy" in production) a second capture while
//   one is live. Why a rewrite: the gate's mic button released a probe track
//   and started the recognizer in the same tap; the chat room ran the
//   recognizer AND a Silero VAD as two capture clients. iOS Safari shares one
//   audio session, so that interleaving left it in `playAndRecord` — mic dead
//   AND `<audio>` muted — while PC Chrome multiplexes and never reproduced.
//   The "Test my sound" tap no longer touches the microphone at all; Apple
//   speech self-tests record 1.5 s and post to `/stt` instead of using the
//   recognizer; the chat room's recognizer is the single capture client (the
//   concurrent VAD and its 2 MB CDN preload are gone; barge-in/endpointing use
//   the recognizer's own signals); and the recognizer's `audio-capture` now
//   reads as BUSY ("something else holds the mic"), not "no microphone found".
// · Owner 2026-12-08, "I suggest to write the mic program again if you cannot
//   fix it within 24 hour" (mic ENGINE, Bible rule 16): the whole input path is
//   one ordered CAPTURE-STRATEGY LADDER in `lib/mic-engine.ts` instead of
//   another branch inside the old probe. Rung one asks `getUserMedia` for
//   `{ audio: true }` ONLY — the tuned `echoCancellation` / `noiseSuppression`
//   / `autoGainControl` toggles are the prime `OverconstrainedError` suspect on
//   iOS (`playAndRecord`, Bluetooth), and `.382` asked for all three first,
//   then reported the rejection as the gate's catch-all 「今次係一時失誤」.
//   Then `recorder-tuned` (tuned + the platform mime), `recorder-basic-mime`
//   (`{ audio: true }` + an empty options object, for "isTypeSupported lied"),
//   and on the recognizer family `recognizer-direct` →
//   `recognizer-direct-unsupported-guard` (1.5 s attach watchdog). The family
//   never changes mid-run (constructing a recognizer right after a released
//   track is the iOS interleaving that wedged the session). The winner is
//   remembered under `amoji.micStrategy.v1` (older keys purged), tried first
//   next time, and a failure always re-descends. One capture client still
//   owns the phone: each rung releases its lease before the next one starts in
//   a fresh task. And nothing is thrown away any more — both the gate and the
//   chat notice render the RAW detail (`recorder-plain · NotReadableError`,
//   `data-mic-detail` + 10 px dim text) whenever the engine fails, absent on
//   success, so the next report names the layer instead of guessing.
// · Owner 2026-12-08, "Mute All gives the scene back silent / Background music
//   never moved it" (J-067, background-sound restore): unmute now rebuilds the
//   ambient bed mute tore down, with the CURRENT backdrop id, and resumes only
//   the media elements that were actually playing when mute hit. The bed reads
//   `bgmVol` (it read `sfxVol`), so "Background music & scene sound" moves the
//   scene and "Sound effects (taps & actions)" only owns the dings — defaults
//   unchanged at 0.8 linear. The 2.5 s fade can no longer survive a duck, and
//   the Settings sheet holds the bed so a backdrop tapped inside it stays
//   silent until the sheet closes.
// · Owner 2026-12-08, "個咪開唔到" on iPhone Safari, gate printed
//   `recorder-basic-mime · InvalidStateError` (J-068): the ladder was honest —
//   `getUserMedia` itself was refused, three times, before any recorder
//   existed. The page had declared `navigator.audioSession.type = 'playback'`
//   (to stop TTS routing to the earpiece), and WebKit answers capture in that
//   category with exactly `InvalidStateError` (w3c/audio-session#46).
//   `lib/audio-session.ts` is now the ONE owner of that type: every capture
//   holds `play-and-record` from before `getUserMedia` until its last track is
//   stopped, a playback request that arrives mid-capture is deferred to the
//   release, and the type the page had is restored on every exit path. The
//   stream is checked for liveness before a `MediaRecorder` is attached (iOS
//   hands back a ghost `ended` track right after a release; it is stopped,
//   given 200 ms, and re-requested ONCE), the gate cuts its own sound-test
//   sample synchronously before the microphone opens, and rung 3 stopped
//   passing `{}` — an options object with no mimeType was never load-bearing.
//   Failure lines now carry the track state and session type
//   (`DeadStream · track:ended,muted=true · session:play-and-record`).
// · Owner 2026-12-08, "Add to 50 and never repeat" (J-069, jokes): the local
//   fallback joke bank is now 50 kid-safe jokes in each of yue / zh / ja / en
//   (zero duplicate strings inside a language) and they are served from a
//   persistent shuffled deck instead of a length hash. One pass is a
//   Fisher-Yates permutation of all 50 indices; when it empties it reshuffles,
//   and if the new first pick equals the previous pass's last it is swapped, so
//   a pass boundary never repeats. The deck lives in
//   `amoji.jokeDeck.v1.<lang>` with its PRNG state, and a missing, old-version,
//   wrong-size, duplicate-index or non-JSON value is discarded and rebuilt,
//   never thrown. The Japanese homophone riddles (はし = 橋／箸／端) stay in
//   beside the setup-to-punchline ones by the owner's explicit decision, so
//   nothing in the bank was rewritten.
// · Owner 2026-12-08, 「連按那個mic 的按鈕也按不到，microphone的按鈕完全是死的，
//   完全沒有反應，按鈕完全是死，那不是microphone的問題吧」 — the chat room's mic
//   button had NO response at all on iPhone Safari while the pre-chat gate's mic
//   worked on the same phone. He was right that it was not the microphone: the
//   button was wedged by its own bookkeeping. On the recorder path `mic()` held
//   a handle and, for any phase that was not `recording`, called
//   `handle.cancel()` and returned — while the ONLY code that cleared that ref
//   was the turn's `onResult`, which a cancelled turn never fires. So one tap
//   that arrived while the capture was still opening (a repeated press, which
//   is exactly what a silent first tap invites) left a dead handle in the ref,
//   and every later tap cancelled an already-cancelled handle and returned
//   before any audio code ran. That is why three audio-internals rewrites never
//   changed the report. The tap is now ONE decision table (`lib/mic-tap.ts`):
//   a stale handle is cancelled AND cleared, and the same tap starts the turn
//   the user asked for; `requesting` is a visible state (ring + spinner +
//   `aria-busy` + `data-mic-state`), so a tap can never look like nothing; and
//   each turn is bounded (12 s open, 45 s whole) so a capture that never
//   settles reports its timeout and releases the handle instead of leaving the
//   orb silently "asking" for ever. Measured before changing anything, on the
//   live build at 402/390/375/320 px: `document.elementFromPoint` over the whole
//   orb returns the orb itself, so no rail, strip or dialog sits on top of it.
// · Owner 2026-12-08, iPhone Safari gate: permission GRANTED, rung 1 used, and
//   `recorder-plain · watchdog` after ~22 s (J-069). The session handover had
//   worked; the RECORDER was the lie. WebKit accepted the stream, passed the
//   liveness gate and accepted `start()` — then settled at `state: inactive`
//   without ever entering `recording`. `stopAndTranscribe` saw an inactive
//   recorder, returned WITHOUT settling, and only the engine watchdog could
//   end the turn (`captured` had already been set from the phase string, so
//   the ladder never descended). Now: `stop()` always settles
//   (`inactive-no-data`, never a silent hang); a settle window (~400 ms)
//   requires the recorder to be OBSERVED in `recording` with a live, unmuted
//   track, and `onCaptured` — not the phase — is what "we have audio" means;
//   a track that ends (or stays muted past 600 ms) settles at once
//   (`track-ended` / `track-muted`); `start(1000)` flushes data every second;
//   and the watchdog detail carries the observed state
//   (`recorder-plain · watchdog:inactive`) instead of a bare `watchdog`.
// · Owner 2026-12-08, "Seems the LLM super dumb and super slow too" (J-073):
//   three different failed turns came back as the SAME three words —
//   「我喺度㗎 / 慢慢嚟 / 唔使急」 — because every model timeout was caught and
//   rewritten into a comfort line, so he heard the fallback as her opinion.
//   `lib/reply-failure.ts` names WHAT failed (`timeout` / `unreachable` /
//   `empty`), `localFallbackReply` returns that reason as `failed` instead of
//   borrowing warmth, and `noteBrainFailure` dispatches one de-duplicated
//   `amoji:brain-degraded` note per reason per 45 s so a failure is never
//   silent. `expectsConcreteAnswer` was the other half: it returned `none` for
//   an imperative ask (「講你叫咩名呀」, 「你識得做啲咩嘢呀」), and `none` was
//   the ONLY kind warmth may answer — so a direct question was structurally
//   routed to a comfort line. `none` now means a bare feeling or greeting and
//   nothing else; every other line is `question`. `web-summary.ts` additionally
//   strips page furniture (promo blocks, store-closure boilerplate) before a
//   scraped page can reach speech, per the 2026-12-05 "summarize, never read"
//   rule. `J-069` (2026-12-07) is untouched: warmth still answers 「我好唔開心」
//   and 「hello」, and `fallback-intent.test.ts` still pins that.
// r2026-12-08.391 (J-075): THE MICROPHONE IS ONE EXPLICIT MACHINE. The owner
//   said it twice — 「Mic Still not working」 / 「I suggest rewrite the mic
//   program」 — after his standing 2026-12-07 rule 「rewrite only takes few
//   hours. fixing takes few weeks」. So the seam was REWRITTEN, not patched.
//   `lib/mic-state.ts` is now the only truth: a pure reducer
//   (state + event → state) with phases off → requesting → opening → live →
//   stopping → transcribing → off and an explicit `failed{code, issue,
//   detail}`. Every waiting phase owns its own deadline (requesting 12 s,
//   opening 2.5 s, stopping 2 s, transcribing 15 s, live 25 s), scheduled on
//   entry and cleared on exit — no callback may hold the turn hostage.
//   `lib/mic-session.ts` is the one capture owner: one `getUserMedia`, one
//   `MediaRecorder`, one release; a 200 ms heartbeat plus track `ended`/`mute`
//   listeners replace the one-shot 400 ms sample that let a stream die at
//   1.2 s unnoticed. `lib/mic-recorder.ts` is a thin adapter over it, and the
//   engine's `watchdog:<state>` detail is GONE — the defect that made the
//   worse reason win the race (it called `done()` immediately after
//   `handle.stop()`). Every failure is still named in the owner's vocabulary
//   (`inactive-no-data`, `track-ended`, `track-muted`, `open-timeout`, …), so
//   `recorder-plain · <reason>` keeps meaning something. Gate and chat drive
//   the SAME machine. Not verified on a phone.
// · Follow-up (2026-12-09, same rewrite, after the owner's iPhone-Chrome chat-room
//   report 「I have a very short period of time to speak on mic」): PROBE and TURN
//   are now two named budgets that cannot be confused. The gate keeps
//   `MIC_PROBE_MS` 1.5 s, deliberately unchanged. A chat utterance is
//   `MIC_TURN_MS` 25 s, and `micCeilingFor(intent, requested)` is the only
//   resolver: a turn below 3.4 s is clamped up, and `maxMs` is a required
//   argument on the turn entry points, so a forgotten argument is a compile
//   error instead of a truncated sentence. Silence now ends a turn as a NAMED
//   event (`cause:silence`, 2.4 s after speech, armed only by ~240 ms of real
//   speech) and never while the track is muted or the analyser graph is
//   suspended — a muted iOS track is `track-muted`, not "he finished talking".
//   `scripts/verify-recorder-real.mjs` runs the real sequence in Chrome with a
//   fake microphone and prints the `MediaRecorder.state` timeline; on this
//   machine it reached `recording` in 103 ms and produced a non-empty blob.
//   Still NOT verified on a phone.
//
// r2026-12-09.393 (J-077): THE CHAT ROOM'S UNCONDITIONAL CLOSE. Owner:
//   「感覺上在聊天室中那個咪很快便自己關掉，我再開他又自己關掉」
//   「在電腦PC沒有問題，這問題只出現在iPhone的瀏覽器上面」
//   A close that reproduces on EVERY re-open with the same short life is a rule
//   firing unconditionally, not a silence endpointer finishing an utterance.
//   The room had one iPhone-only rule of that shape: `document.hidden` ended
//   the live session on the spot. On iOS Safari that flag flips for a single
//   frame (permission sheet, app-switcher preview, call banner), so the turn
//   died on every tap. `lib/mic-lifecycle.ts` now owns the decision: a hide
//   must PERSIST for 1.2 s, `visible` cancels it, a late timer re-reads the
//   document instead of trusting its lateness, and `pagehide` alone ends
//   immediately. `lib/mic-diag.ts` records one selectable line per turn —
//   `mic#3 · tap→close 1180ms · rule:lifecycle-hidden · hidden:1240ms` — shown
//   on an Apple touch device and published on `window.__amojiMicDiag`, so the
//   next report names the rule and the milliseconds instead of guessing.
//   Every ending is tagged (`tap-toggle`, `lifecycle-*`, `result:<cause>`,
//   `fail:<cause>`), and the recorder now carries `cause` on success too.
//   Also, demoted: a real turn prefers the built-in input when exactly one is
//   identifiable (`lib/mic-route.ts`, OverconstrainedError falls back), and a
//   turn with no frame above the speech threshold ends early and named
//   (`silent-route`, 4 s, with the device label) instead of at the 25 s
//   ceiling. Real Chrome with a fake mic: concurrent playback (before and
//   during capture) did NOT kill the track — that is desktop, not iOS.
//   Not verified on a phone.
//
//   SAME BATCH, THE HOLD THAT MAKES THE ROOM ONE SESSION: ChatPanel takes
//   `holdCaptureAudioSession('chat-room')` for as long as it is mounted on
//   Apple touch, so every companion-speech and visibility path's request for
//   `playback` is remembered and applied only after the room releases — the
//   type cannot flip to `playback` under a live capture any more. On that seat
//   the room runs ONE held capture (`lib/mic-always-on.ts`, one
//   `getUserMedia` under one lease, local VAD segments from
//   `lib/voice-activity.ts`) and applies the owner's interruption table
//   (`lib/mic-interruption.ts`): conversation yields, music keeps playing
//   unless he says a whole-utterance stop word, news/story finishes first and
//   queues his line. Echo is guarded by tuned constraints first, a bar from
//   the echo the mic measures, a VAD ignore window after playback onset and
//   `devicechange`, and the existing `isCompanionEcho` filter on segments. The
//   "two mic popups" are one slot (`lib/audio-attention.ts`, mic > sound).
//   Capture now waits for the model to leave `lib/load-progress.ts` (8 s cap)
//   before opening, so a tap during the load no longer competes with it.
//   Not verified on a phone: the phone is the verdict.
//
// r2026-12-09.394 — J-079: THE ROW IS WHAT IS AUDIBLE, AND HER ECHO STOPS
//   BEFORE THE UPLOAD. Two limits that J-078 recorded honestly are retired.
//   (1) `playingClassNow()` classified `story` from `loadStorySession()`, i.e.
//   from a story being LOADED — so after one visit to story mode every later
//   ordinary reply was `story` and his new question was queued behind it
//   instead of answered (owner rule 29). The row now comes from live playback
//   in `playingClassOf`: music audible, story only while her TTS owns the
//   speaker, news only while the long read is still in the speech queue
//   (`speechStillQueued`, not a wall-clock estimate), else conversation. The
//   row is snapshotted BEFORE the barge-in cut, because the cut itself creates
//   a hold that would make a silent story look spoken one tick later.
//   (2) A segment that only tipped over her echo bar was still POSTed to
//   `/stt`; now the engine measures the segment's loudest frame against the
//   bar it cleared and marks it `fromPlayback`, and the room never uploads
//   that — `isCompanionEcho` stays the second line of defence. Still deferred
//   (stated, not hidden): her echo that clears the bar by MORE than 15 % while
//   she speaks cannot be told apart locally without an output-graph level for
//   the TTS, which the cross-origin MP3 tier does not allow us to tap.
//   Not verified on a phone: the phone is the verdict.
//
// r2026-12-09.395 — J-080: A TRANSCRIPT WITH NO LOCAL SPEECH IS NEVER A TURN.
//   The owner spoke once ("testing testing 1234") and the room answered seven
//   lines, five of them Whisper silence artifacts (「请不吝点赞 订阅 转发 打赏支持
//   明镜与点点栏目」, 「中文字幕 李宗盛」, 「字幕志愿者 杨茜茜」). Those strings
//   were documented in this repo as comments and rejected nowhere, so each one
//   became his utterance and she answered a ghost. `lib/stt-guard.ts` is the
//   pure gate now: local evidence first (`voiced:0/N` cannot be turned into a
//   turn by any transcript), then a maintained whole-utterance artifact set
//   (equality, never substring — 「我想睇下訂閱人數」 survives), then degenerate
//   repetition (same line twice in a row, one token N times), then too-short
//   (one CJK character such as 「嗯」 still passes, rule 29 needs backchannels).
//   The always-on engine now counts voiced frames per segment and carries them
//   out, and both `/stt` paths gate before the turn is applied. A rejection is
//   traced as `stt:rejected-<reason>`, her held reply resumes, and nothing is
//   answered or added to history. Not verified on a phone: the phone is the
//   verdict, and the language finding (yue → Mandarin output) is reported, not
//   changed.
//
// r2026-12-09.399 — J-081: THE CHAT ROOM'S CONTROLS WERE STACKED ON EACH OTHER
//   ON A PHONE. Owner: 「And all the buttons are over lapping each other.」
//   Measured at 428×781: the bottom dock is content-sized (229 px at rest,
//   373 px with the mic notice) and grows UP, while the side rails used a fixed
//   136 px bottom clearance — they overlapped by up to 237 px. The room now
//   measures its own dock rect (ResizeObserver) and publishes
//   `--amoji-chat-clear-bottom`; every rail surface takes `max(shipped
//   clearance, that number)`, and desktop keeps the shipped constant because
//   its dock never reaches a rail column. The poke column also reserves its
//   voice-trigger slot (the trigger used to sit exactly on the last chip), the
//   demo chips' chevrons moved into a gutter beside the scroller, and the
//   "sound is off" banner moved from `fixed inset-x-3 top-14` into the room's
//   one in-flow attention slot.
//
// r2026-12-09.400 — J-082: ONE STANCE PER REPLY WHILE SHE SPEAKS.
//   Owner, his phone, first test of the always-on rewrite: 「And the Chinese
//   keep jumping its idle pose.」 The canvas re-seated the body at reply
//   pipeline boundaries, and every one of them lands while TTS is still
//   voiced, because a Chinese reply is split into several sentence jobs:
//   the content-idle prop (`pushAutoIdle`), the Thinking cue clearing in
//   `finally` (generation finishes seconds before the last sentence), and a
//   performance ending (`nextIdle` handed her a DIFFERENT stand, and never
//   returned to the pinned stance it replaced). New seam
//   `lib/idle-pose-hold.ts`: while her line owns the speaker
//   (`isSpeaking() || speechPending()`) an AUTOMATIC stance request parks and
//   lands once when the queue drains; an owner rail pick and a gesture
//   reaction still land immediately. A performance that ends now returns to
//   the held stance with a soft fade instead of advancing the rotation, and
//   the 28 s joint refresh no longer runs inside a crossfade (it stopped the
//   fade and snapped the idle to full weight). Pose ids, rail numbers and the
//   owner's picks are untouched (`idle-owner-roles.test.ts` unchanged).
//   `window.__amojiPoseTrace` records every real stance change with its
//   trigger, so the next phone report can quote a count.
//   Not verified on a phone: the phone is the verdict.
//
// r2026-12-09.401 — J-083: SHE KNOWS SHE SPEAKS ALOUD AND HEARS HIM (Bible 34),

//   and a direct question is no longer answered by a comfort bank.
//   Owner: "Seems the LLM super dumb and super slow too" — four different
//   questions, one answer (我喺度㗎 慢慢嚟 唔使急 ×3, 唔使急 我有的是時間陪你 ×1).
//   That bank was `FALLBACK_BANKS` in client-chat.ts picked by
//   `(msg.length % 3)`: three of the four lines hash to index 0 and the fourth
//   to index 2, which is exactly the pattern he heard. The intent gate
//   (2026-12-08) already refuses to let presence answer a question; this
//   release adds the missing half — SHE now knows her own channels. Nothing in
//   the prompt said her replies are voiced by TTS or that his speech arrives
//   transcribed, so she inferred "text input ⇒ text-only chatbot" and denied a
//   capability the product was demonstrating: 「我收唔到聲音」「亦唔可以直接
//   出聲講」「只係我收到嘅仍然係文字」 while she was audibly speaking.
//   `lib/self-modality.ts` owns the one true statement (rule 8 in BASE_SYSTEM:
//   you speak aloud / his words are transcribed / you have no eyes) and the
//   pure predicate `deniesOwnVoice`. A reply that contradicts a real channel
//   gets the same single corrective retry the junk gate already uses.
//   Measured on the production lane (browser-direct Pollinations, same model,
//   temperature, max_tokens) — 「你聽唔聽到我講嘢？」 before: 「你而家打嘅說話
//   我睇到」 (she reads typing); after: 「你講嘅說話已經傳到我呢度喇」.
//   Prompt grew 8323 → 9157 chars; `max_tokens` 280 is unchanged because
//   measurement shows no truncation (`finish_reason: stop`, 0 reasoning
//   chars). TTS first byte measured 97–330 ms, so the remaining seconds are
//   the free queue, not the voice path.
//
// r2026-12-09.405 — J-085: A NEW WAITING PHASE, and it names the action she is
//   actually taking. Owner: 「since the loading now is very very long … please
//   try to add back the loading phase, but will not overlap with all other
//   phase. say the phase one by one and line up, on queue.」 and then
//   「please totally make a new waiting phase, the previous one is suck」.
//   `lib/waiting-phase.ts` is new (the deleted implementation is not
//   resurrected): a short spoken stall enqueued on the SAME serial LineQueue
//   every reply sentence uses, tagged `waitingLine`, so two fillers — or a
//   filler and the answer — cannot both be audible. Silence under 2 s, at most
//   two lines per request, and `speak()` ends the phase before it enqueues, so
//   the answer cuts a mid-word stall and starts immediately. A song bed or a
//   news/story read holds the floor and the phase says nothing (Bible 30/31).
//   TWO BANKS: `search` when the turn fetches (`planTools().searchQuery ||
//   .news`), `think` for pure generation, defaulting to `think` — she never
//   claims a lookup she is not doing (Bible 34). Cantonese search:
//   「等我搵下網上嘅資料。」「好，我去查一查。」「我去搜一搜先。」
//
// r2026-12-09.406 — J-086: A CORRECT NEWS SUMMARY WAS THROWN AWAY FOR ITS
//   WORDING, AND ONE UPSTREAM HICCUP ENDED THE READ. Owner, 2026-12-09: asked
//   「今日有咩新聞呀」, she answered 「我搵到今日嘅新聞 / 但係而家整理唔到摘要 /
//   我唔照讀喇」. That line is `newsSummaryFailedLine`: the fetch succeeded, the
//   model's summary was missing or rejected. Two gates were measured. (1) The
//   identity check accepted only the headline's distinctive word or its first
//   four CJK characters, so a correct Cantonese summary that names the subject
//   in other words was replaced by the failure line — 「宏福苑大火」 answered
//   with 「宏福苑昨晚發生大火」 and the acronym 「NASA」 answered with
//   「美國太空總署」 both failed. It now accepts any shared run of three or more
//   CJK characters from the headline (headline furniture such as 今日 / 新聞 /
//   報道 excluded); a shrug and a reply about another story are still rejected.
//   (2) On the live Pages lane the news budget is 640 tokens (`reply-mode`
//   news → HELP_MAX_TOKENS), so a truncated summary was not the cause there;
//   the reproduced cause was an empty/refused model reply — the same keyless
//   host answering a no-`choices` 200, and a 5/5 run of 「unreachable」 turns
//   printed the failure line with no second attempt. A news turn now gets ONE
//   bounded retry while ≥5 s of the 20 s turn budget remains. The feed is still
//   never read aloud, today-only freshness is untouched, and a pageless
//   candidate still falls through to the next story (pinned).
//
// r2026-12-09.407 — J-087: THE WAIT-CUE GATE SILENCED REAL REPLIES, NOT JUST
//   UMBRELLA STUBS. `loadingFillerKind()` classified a line as 'think' /
//   'search' when the compacted text was merely ≤24 / ≤32 characters and
//   CONTAINED 諗下 / 想想 / 上網 / 調べ / letmethink, so a real reply that
//   mentioned one of those words was dropped whole in `performSpeak` — no TTS,
//   no caption, nothing (「我諗下先。」「好，我上網搵下。」「我諗下先，你想食咩？」
//   「等我調べるね。」 all silent). The predicate is now anchored to the whole
//   utterance: an optional leading filler vocalisation plus the shipped cue
//   itself and nothing else. Bare `um` / `hmm` / `嗯` / `えっと` (and laugh
//   stubs remapped to um) and the bare think / search cues are still silent;
//   a sentence that contains the words is spoken. Because the constraint is
//   gone, the Cantonese search bank says the natural 「等我上網搵下先。」 again
//   instead of the 「網上」 workaround (`.405`).
//
// r2026-12-09.408 — J-088: 42 CAST MODELS MOVED OFF PAGES TO THE CDN, SO THE
//   DEPLOY CAN LAND. The `github-pages` artifact was 674.1 MB, 728 of it the
//   same-origin `models/want` VRMs, and `deploy-pages` kept timing out in
//   `syncing_files` — merged fixes sat unreachable on his phone. 42 roster
//   entries now keep an absolute `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/
//   <file>.vrm` `modelUrl`; `scripts/fetch-want-vrms.mjs` already skips remote
//   entries, so the build no longer downloads them. Nothing was renamed,
//   reordered or removed: ids/order/metadata are byte-identical and only
//   `modelUrl` changed. Two stay local on purpose — `a01-shino` is the default
//   character and stays same-origin so first paint does not need a cross-origin
//   range request, and `a64-lily-lily-animeit.vrm` is 42.3 MiB, over the 25 MiB
//   Workers asset ceiling, so `wrangler deploy` rejects it. Every moved URL was
//   probed after deploy (200, exact Content-Length, CORS *, Accept-Ranges,
//   206 range) and recorded in `server/amoji-cast-cdn/vrm-manifest.json`.
//
// r2026-12-10.409 — J-089: THE DEAD-LANE LINE IS HONEST, AND THE FREE RACE IS
//   WIDER AND HAS ITS OWN PROXY. When every model lane died, `FALLBACK_BANKS`
//   still spoke 「我喺度㗎，慢慢嚟——唔使急。」 as her answer; the bank is now one
//   short honest line per locale ("I can't reach my brain — ask me again in a
//   bit."), with the `failed: '<reason>'` metadata and the bank/modulo
//   mechanism unchanged. The free lane gains our own Worker proxy
//   (`amoji-cast-cdn.monmonmars.workers.dev/llm/chat/completions`, keyless,
//   CORS *, SSE passed through unbuffered, server-side 429/402/5xx rotation,
//   a different egress IP from the phone) and llm7.io's keyless `gemma4:31b` /
//   `gpt-oss:20b`. The race now carries one slot per host — Puter, proxy,
//   llm7, Pollinations, one OVH model — so the new lanes cannot starve the old
//   ones; first token still wins and losers are still aborted. Preconnect +
//   warmLane cover the two new hosts.
//
// r2026-12-10.410 — J-090: THE CHAT ROOM'S FIRST LOAD IS WARMED FROM THE
//   SELECTION BOARD. The owner asked twice for a faster chat-room start. The
//   wait is one 11–25 MB VRM download; `lib/model-prefetch.ts` now `fetch()`es
//   only the character about to be opened so CompanionCanvas's own GLTFLoader
//   finds the bytes in the HTTP cache (CDN `max-age=31536000, immutable`, so a
//   plain default-mode fetch is the cache the loader reads — no Cache API, no
//   second store, no revision key that could serve a stale file). Nothing is
//   parsed. Three triggers, one 64 MiB session budget, one download at a time,
//   hard skips on `saveData` / `2g` / `slow-2g`: (a) the initial selection on
//   the first idle after paint, (b) a tapped card immediately (and again on
//   START from the flushed prefs), (c) a 500 ms dwell via pointer/focus or the
//   selected card on touch, cancelled on leave. A superseded card's download is
//   cancelled so a swipe cannot queue one per card. The loader, its loadToken,
//   watchdog, fallback chain and `onNotice` asset path are untouched.
//
// r2026-12-11.415 — J-095: THE NORMAL IDLE IS THE OWNER'S RAIL 10, AND A
//   RETURNING DEVICE ACTUALLY LANDS ON IT. He said "Please use the idle pose 10
//   for now. The existing idle pose move too much and very annoying", so
//   `NORMAL_IDLE_RANKED_RAIL_NUMBERS` is now `[10, 26, 17]`: rail 10 first,
//   the previous default rail 26 still ranked second (reversible, nothing
//   unreachable), rail 17 third. Changing the ranking alone is not enough: a
//   stored pin (`amoji.idlePick.v6`) or pose preview at the OLD default
//   (`IdleQuaterniusHuman`, rail 26) outranks it, so `lib/idle-normal-default.ts`
//   drops ONLY that old default once per device, then writes a marker so a
//   later deliberate re-pin at 26 is preserved. Happy 7 / under-sea 12 /
//   relaxed 19 are untouched.
//
// r2026-12-11.416 — J-096: THE SUBTITLE LEADS THE VOICE, AND ONE LINE IS SAID
//   ONCE. He said "The character sometimes will repeat the news or repeat the
//   talk" and "Sometimes there are no chat history showing while talking or
//   after talking … the speech should sync with the chat history. Like a
//   caption of movie." Three causes, all real: (1) gTTS cleared the caption per
//   sentence, so the room went blank BETWEEN sentences while she kept talking;
//   (2) nothing painted the first clause until an MP3 returned, so a slow tier
//   left the room empty for the whole network round-trip; (3) a line that had
//   already finished could be re-dispatched a beat later (a late retry / a
//   resume callback / a tap racing the end) and spoken again from the start.
//   `voice.ts` now owns the caption lifecycle: it dispatches the opening clause
//   the instant a job begins and clears only when the reply's last sentence
//   settles; clause identity ignores trailing punctuation/spacing so a chunked
//   re-dispatch cannot paint the same words twice; and a line that actually
//   SOUNDED is refused for `REPEAT_GUARD_MS` if the same text returns, while a
//   line that never started is NOT remembered (the rescue tap keeps working).
//
// r2026-12-11.417 — J-097: CARDS 47-87 ARE THE ILLUSTRATED ART. The owner packed
//   41 app-ready 382x512 RGBA portraits ("Install the illustrated Amoji select
//   cards for characters 47 through 87") and they are now in
//   `public/thumbs/bighead/`, each named for its id, byte-identical to the pack.
//   Cards 59, 62 and 87 were REDONE and the pack versions are authoritative —
//   proven by hash, not assumed, and their newer mtimes distinguish them from the
//   38 that carry the previous day's stamp. `lib/bighead.ts` `BIGHEAD_IDS` grew
//   43 -> 84 because `bigheadPath()` returns undefined for an unlisted id: without
//   it the 41 files would have shipped invisible, and `selection-layout.test.ts`
//   asserts the on-disk count equals the allowlist length. `castNo.ts` and the
//   `characters-want.ts` select list already covered 47-87, so neither was
//   touched and no cast number was renumbered. Cards 1-46 are unchanged.

// r2026-12-12.418 — J-098: her fingers are relaxed in every idle, and the bust
//   bounce no longer sleeps. Two owner reports, two SEAM bugs rather than values.
//   (1) Rail 10 (`IdleRpmFStanding001`) is the NORMAL default since J-095, but
//   it is in the owner-honorable set that is banned from the AUTO banks, so
//   `isPixelCalmIdleClip()` is FALSE for it. The chat room gated the relaxed
//   finger curl on that predicate, so the DEFAULT idle got only the 8 % clip
//   bend — "the idle pose 10 fingers are too straight". The gate is now "she is
//   just idling" (`!perfAction && boost === 0 && !gameView && !handDrag`), the
//   curl eases in over 0.2 s instead of snapping, and the calm set keeps its
//   real job (torso upright). The banned/calm sets were NOT widened.
//   (2) "The breast bouncing too slow and last too long time" was not tunable:
//   `collectBust()` multiplied the rig's live spring settings in place, and
//   `resetChestBounce()` runs on EVERY idle/clip change, so stiffness and drag
//   compounded (0.75^n / 0.7^n) until the bust chain was nearly undamped and
//   never settled. Scaling is now idempotent from the authored values, pushed
//   the other way (1.25 stiffness / 1.45 drag), and the poke is faster: omega
//   17/16 rad/s, damping 8/6.5 1/s, whole event 0.74 s normal / 0.98 s soft.

// r2026-12-12.419 — J-099: the wait is a bar, not a paragraph. Owner:
//   "The caption show many many words as loading. And these words then
//   disappear. Please don't display these loading words. You can replace it by
//   a loading bar or loading icon. And if the loading too long. Please use the
//   loading phases … Let me think. Um… let me think."
//   Two faults, one visible symptom. (1) Waiting lines are ordinary `speak`
//   jobs, so `voice.ts` painted their opening clause as a SUBTITLE and every
//   tier rolled the line clause by clause — wait words in the caption area,
//   promoted into the ladder, then wiped the instant the answer arrived. They
//   are now muted for the whole life of the job, one owner in
//   `speech-caption.ts` (`muteSpeechCaption`), released in `release()` so the
//   normal end, a cut and the silent-line watchdog all unmute. (2) The
//   transient '…' bubble was rendered as a message and replaced by the answer
//   — same disappearing words — so it is no longer painted at all (it stays in
//   state; `commitReply` swaps it in place). In their place: a pulsing dot plus
//   the existing indeterminate bar, and ONE short phase line only when the wait
//   runs long — 2 s, replaced at 8 s, from the SAME banks the spoken phases use
//   (`waitingPhaseLabel`), so screen and voice cannot disagree and no line is
//   ever appended.

// r2026-12-12.420 — J-100: the "sound not confirmed" alarm has to be earned.
//   Owner: "🔇 仲未確認到聲 … These two pop up still pop up at the beginning and
//   disappear itself soon." Exactly that: entering the room without the door's
//   sound test sets 'off' ("we could not confirm sound at the door"), and the
//   amber banner painted on the first frame — a beat later her greeting really
//   sounded, `markVoiceStarted()` → `noteSoundObserved()` promoted 'off' →
//   'ready', and the alarm retired itself under his eyes. A note about the door
//   was being rendered as a verdict about the room.
//
//   The banner now waits for EVIDENCE: `noteSilenceProven()` in
//   `pre-chat-audio.ts` is raised only where a line was really attempted and
//   no tier's audio-START callback fired — the same 8 s proof that already arms
//   the tap-to-replay chip (`armNoAudioWatchdog`), and only after
//   `voiceStartedSince` says nothing sounded. `chatSoundNoticeArmed()` gates
//   `ChatSoundOffNoticeSlot`, so a room that works never shows the notice at
//   all, and a genuinely silent room still gets it (then it retires the moment
//   audio starts, unchanged). No new timer, no new copy, no second notice.

// r2026-12-12.421 — J-101: the room listens by itself, and the words appear
//   while he is still talking. Owner: 「I need to press the mic button every
//   time I want to speak and I talk, and wait. And it will display my words
//   after a long time. If I don't press the mic button, it show nothing. It
//   should show my words immediately and no delay, and no need to press the mic
//   button since we have turned on the mic at the settings page before go to
//   chat room.」 Two separate ceilings, both policy not physics.
//   (1) TAP-PER-UTTERANCE. `alwaysOnSupported()` required the Audio Session API,
//   which only exists on iOS 16.4+, and the room's auto-open explicitly refused
//   the recorder path — so an older iPhone could only hear him after a press,
//   every time. The Audio Session API is no longer required (without it there is
//   no `playback` flip to lose the track to, and the capture hold is already a
//   null-hold no-op), the auto-open now starts the HELD capture on its own when
//   the door already granted the mic this session, and a failed AUTO attempt
//   stays quiet (no notice) so it cannot become another startup popup. A held
//   stream whose track ends is reported (`track-ended`), latched off for the
//   load, and the mic button falls back to the tap path that works.
//   (2) LATE WORDS. The words could only exist after the whole utterance, the
//   end-of-speech silence (700 ms) and a Whisper round trip — three to six
//   seconds of blank room. The engine now hands a PROVISIONAL cut of the open
//   segment to the same `/stt` while he is still speaking (from 700 ms, every
//   1.2 s, at most 3 per utterance, never for her own echo) and the room paints
//   it in the existing live slot (`liveText`, the italic dimmed line PC already
//   uses). The final segment transcript is still the only thing that becomes a
//   chat turn; a late partial is dropped by its generation.

// r2026-12-12.422 — J-102: no mic-not-working popups for things that are not
//   failures. Owner: 「Still have those mic not working pop up. Delete them if
//   they are useless. Keep them or modify them if useful.」
//   (1) THE 🎤 NOTICE IS EARNED. It used to paint for ANY `failed` state —
//   including transient ones (`busy`, `error`, `service-unreachable`,
//   `heard-nothing`, `silent-route`, `transcribe-unavailable`) that clear on
//   the next try, and including captures the room started by ITSELF. It is kept
//   (the only surface that names the real iPhone Settings path and offers
//   Retry) but `lib/mic-notice-policy.ts` now decides: sticky issues
//   (`denied`, `no-speech-api`, `insecure`, `no-device`, `no-recorder`,
//   `service-blocked`, `constraint`, `no-media-devices`) show after ONE real tap
//   failure; transient ones need TWO consecutive tap failures; an automatic
//   attempt never shows anything. A mount-time CAPABILITY fact (`micPath ===
//   'none'`) still shows on arrival — that browser genuinely cannot capture.
//   (2) THE SPEAKER BANNER IS DELETED. 「要撳一下先有聲」 was true but useless as
//   a panel: its fix (one tap anywhere) is exactly what `armGestureReplay`
//   already does, so a refused `play()` now arms the small tap-to-replay chip
//   above the mic IMMEDIATELY instead of a second amber paragraph claiming the
//   room's one audio-attention slot. One cause, one surface, no popup. The
//   three unused strings were removed, not left unreachable.

// r2026-12-13.423 — J-103: the poked hands rise together, the subtitle lands
//   WITH the voice, and a spoken sentence stops costing an audio-unit rebuild.
//   Four owner reports from one phone session, none of them a value to nudge.
//   (1) 「The right hand of the character rises higher than her left hand. I
//   prefer almost the same high.」 Every poke recipe carries an `armUpBias` /
//   `elbowBias` meant to read as "one arm answers first", applied as `left =
//   base + bias` vs `right = base − bias·0.55` — so a chest poke lifted the
//   right upper arm 0.245 and the left 0.17 while bending the LEFT elbow more,
//   and the right hand finished above the left. Both channels now carry the
//   bias at `ARM_RAISE_EVENNESS` (0.15), split evenly about the base: the pair
//   differs by about a tenth of what it did (a machine-mirrored flinch reads as
//   mechanical, so the residual is kept) and the poked-limb swing is untouched —
//   poking one arm must still move that arm more than the other.
//   (2) 「The Brest bounds too little now … Make it bound bigger.」 J-098's
//   fast-settling spring had pulled the visible travel down with it. Peak rad
//   0.4 → 0.5 (soft 0.62 → 1.0), omega/damping kept, durations recomputed from
//   the new omega so the outward-only envelope still never crosses zero.
//   (3) 「the voice come after the caption for one or two seconds」 + 「the poke
//   has delay … Seems too many programs」. The caption is not painted a round
//   trip ahead of the voice any more: the gTTS tier paints its clause on
//   AUDIO-START, and `drainSpeech()` only arms the opening clause on a grace
//   timer (400 → 1200 ms) as the fallback for a line that is still fetching.
//   The first clause is also cut to `FIRST_AUDIBLE_CHUNK_MAX` (56 chars) so the
//   head MP3 synthesises and arrives sooner, and the Google TTS origin is
//   preconnected from `app/layout.tsx` and `prepareTtsOrigin()`.
//   (4) 「the whole screen stopped and stay still … every single sentence voice
//   out」. `speak()` re-ran the FORCED unlock on every line — a fresh WebAudio
//   tick, `speechSynthesis.resume()` and a real silent `<audio>.play()`, i.e.
//   three audio-unit reconfigurations per sentence while the room's capture is
//   live. Both the unlock and the synth prime are now non-forced (the sticky
//   latches still open on the first gesture and every real stop clears them),
//   and `openingCaptionClause` is called inside a guard so a caption helper can
//   never abort the line before a tier is even asked.

// r2026-12-13.425 — J-105: the camera drag now reaches her head.
//   Owner: 「I can see you have cameras drag limits. Please allow me to drag the
//   character lower which means the camera higher to see more of her head.」
//   Two clamps were eating the gesture, not one. The polar stop sat 14° short of
//   straight overhead (0.25 rad), and — the one he actually hit, because a slow
//   drag on a phone IS a long press — the vertical PAN could only aim 7 cm above
//   the resting aim (1.28 m), so dragging the character down died almost
//   immediately. Measured through the real lens, aiming at 1.28 m moves her
//   crown from 0.75 to 0.59 NDC; aiming at her crown (1.62 m) reaches −0.12,
//   i.e. the whole head inside the frame with air above it and the body below.
//   Both clamps now live in `lib/orbit-limits.ts` and BOTH ends of the drag are
//   widened: PHI_MIN 0.25 → 0.10 (5.7° off the pole — still no roll, measured in
//   `orbit-limits.test.ts`) and LOOK_Y 1.28 → 1.62 (her crown + 6 cm of air).
//   The resting shot, the reset pose and the stargazing framing are untouched.

// r2026-12-13.426 — J-106: the owner's male cast — two deleted, eleven added.
//   Owner (verbatim): 「I did say delete character 37 and 31 and then add the new
//   male characters, may be you did not receive it?」 「Please add following, here
//   are part of them, actually I remember I send you these PNG links before,
//   pleaes check, these are the male character I would like to add to the app.」
//   A partial batch — he will send more. His first list never reached this
//   machine (no ledger row, no branch, no roster change), so this is the first
//   time any of it was done.
//   OUT: character 31 `a98-ethan` and character 37 `a107-dm-office-casual`. The
//   ids stay as `retired: true` catalog rows and `RETIRED_CAST_NO` holds their
//   numbers, exactly like a04 (4), a05 (5) and a94 (27) — so **no surviving card
//   is renumbered**, and a saved pick of either migrates to a still-shipping
//   male (`retiredReplacement`) instead of reading "unknown character".
//   IN: 11 male library characters as badges **88–98**, newest library id first
//   — A439 AmanoEririn, A438 ShinOjisan, A433 SokkuriSan, A432 ChillDark, A419
//   ManV2, A417 Iliya, A413 BasicBoy, A412 Ftest2, A407 SalzYouth, A401 RKunShirt,
//   A396 SwagRazor. VRM + portrait for each were uploaded to the cast CDN and
//   probed (HEAD 200 + Content-Length + Accept-Ranges, Range → 206) before the
//   roster pointed at them; `server/amoji-cast-cdn/vrm-manifest.json` records
//   the deployed byte sizes. AmanoEririn's own library README says
//   `Gender: female`; the owner placed it in his male set, it is recorded as
//   male on his instruction, and it gets a male voice (a later agent must not
//   "correct" it from the scraped README).
//   Cast after: **93 pickable** (was 84) — 77 female + **16 male** (was 7),
//   plus the two app-only 2D faces. Badges 31 and 37 are retired forever, 99 and
//   100 belong to the two 2D faces (they had to move off 88/89, which are now
//   real cast badges), so the owner's next batch continues at 101.
//   Also fixed, because the male cast grew: `lib/edge-cast.ts` no longer lists
//   `en-IN-PrabhatNeural`, a voice the server refuses — 7 males never reached it,
//   16 would have.

// r2026-12-13.427 — J-107: the breast bounce is big enough to see, and lasts
//   the one to two seconds he asked for.
//   Owner (verbatim): 「The breast bounce seems disappeared. Or too weak for me
//   to see it. Make it bounce more and bigger and fast and stop in one or two
//   seconds」 — the fifth report on this spring (J-046 → J-094 → J-098 → J-103).
//   MEASURED FIRST, because "seems disappeared" is a bug claim: the soft
//   envelope did fire and did reach the bone on a02-shibu (bust1 0.232 rad →
//   bust2 0.093 rad → 2.78 cm of surface travel), but 2.78 cm at 1.5 m through
//   the 35° chat lens is 24.8 px on a 390×844 frame — 2.9 % of frame height,
//   arriving at 0.104 s and finishing in 0.87 s. He was right and the spring was
//   not dead: it was too weak to see. So the cause is STENGTH, plus one real
//   selection bug (below) — not a clobbered write, not a missed zone.
//   Bigger, faster, longer: PEAK_RAD 0.5 → 1.008, SOFT_PEAK_RAD 1.0 → 1.629,
//   OMEGA 15 → 22, SOFT_OMEGA 13.5 → 18, DAMPING 7 → 4.422, SOFT_DAMPING 5.2 →
//   3.214, MAX_SWING_RAD 0.9 → 1.35, TIP_SCALE 0.4 → 0.7. Raising ω is half of
//   "bigger": at ω 13.5 the first lobe arrived after the envelope had lost 43 %,
//   at ω 18 it loses 23 %.
//   Visible soft peak 0.566 → 1.24 rad (71°), travel 2.78 → 7.62 cm
//   (24.8 → 68.0 px, 2.9 % → 8.05 % of a 390×844 frame measured on a02-shibu;
//   7.71 % on a01-shino); normal 0.253 → 0.743 rad, 44.8 px, 5.31 %.
//   Settle (ln(PEAK/EPS)/λ, EPS 0.005 rad) 0.57 → 1.20 s normal and 0.87 →
//   1.80 s soft — inside his one-to-two-second box and far from the 2.45 s J-046
//   tail. Still a positive decaying sin², so backwards remains structurally
//   impossible; both windows are whole lobes (10π/22, 12π/18) so the cutoff lands
//   on a zero and cannot snap the bust back.
//   Rotation alone could not reach his target — it saturates at 5.99 % of the
//   frame — so the bust bones now also LIFT (translate) on the same envelope by
//   `LIFT_PER_RAD_M`, which is how soft tissue actually rebounds; that is the
//   remaining third of the travel and it is restored exactly every frame.
//   THE BUG: which envelope a chest poke got was decided by the roster's
//   `gender` label, not by the body. a439-amanoeririn (badge 88) is rostered
//   male on the owner's instruction (J-106) but ships the same 4-bone bust chain
//   as a02-shibu, so a breast poke on her took the 0.5 normal envelope and moved
//   exactly half as far — the report reproduced on the body he had just been
//   handed. `chestBounceIsSoft()` now decides from the label OR a bust chain
//   actually present on the rig (`ChestBounce.hasBustBones()`); the roster gender
//   is untouched because J-106 makes it authoritative for voice.
//   Also bounded: the no-bust fallback (ribcage) share is now capped by
//   `bone-joint-limits.ts` (chest / upperChest x), because the bigger envelope
//   would otherwise tip that rig's chest ~21° and read as the torso lurching.

// r2026-12-13.429 — J-109: the shy self-introduction is 30 owner-selectable openings.
//   Owner (verbatim): 「sound very weird … can keep I am shy … after but is a
//   opposite … delete 你嚟咗就好，唔使趕 … please make 30 demo opening for me」
//   — three rules: keep the shyness; `不過` only with a real contrast (never the
//   hobby noun); no trailing filler. `SHY_OPENING_OPTIONS` in
//   `lib/personality-voice.ts` holds all 30 (en/yue/zh/ja); option 1 ships as a
//   flagged default only until he picks. No device run yet — his pick is open.

// r2026-12-13.430 — J-108: the owner's cast batch, both genders (88 cards).
//   Reserved as `.428` when J-107 held `.427`; J-109 landed `.429` while this
//   was in review, so the batch ships one stamp later. Nothing in `.428` ever
//   reached main — it is not a rollback, just a renumber.
//   Owner (verbatim): 「Please add all the following characters to the app , both
//   male and female here:」 + 122 pasted companion-PNG paths from the character
//   library. 117 of them were unique folders; 28 were already shipping, 89 were
//   new. One of the 89 — `Mef2` (A221, 46.4 MB) — is over the 25 MiB Workers
//   static-asset cap, and the owner has chosen to **skip it permanently**: no
//   upload, no roster row, no badge — nothing points at a missing URL. That is
//   88 shipped here, not 89.
//   IN: the remaining **88** — 44 male (badges **101–144**) then 44 female
//   (badges **145–188**), each group newest library id first, mirroring J-106.
//   Cast after: **181 pickable** (was 93) — 121 female + 60 male. VRM + companion
//   PNG for each were copied to the cast CDN and probed (HEAD 200 +
//   Content-Length + Accept-Ranges, Range → 206); `vrm-manifest.json` records the
//   exact deployed byte sizes. Two uploads require credit inside their own VRM
//   meta (`credit=necessary`): a142-salty-prototype (ステラー) and
//   a111-showa-yukiko (file author blank; Hub creator 鉄腕アマノ) — both are on
//   `/credits`.
//   Because the generated cast passed 100, the two app-only 2D faces had to move
//   again: ROBOT_FACE_BADGE 99 → **190**, SOFT_FACE_BADGE 100 → **191**, and
//   `tests/face-badges-above-cast.test.ts` now fails the moment any generated
//   badge reaches or passes them (the collision that bit 47/48 and 88/89 cannot
//   happen silently a third time). 189 is left free for the next batch.
//   Voices: the new entries are spread across the shipped neural pools instead of
//   one voice per gender — 20 English male / 21 English female, and both
//   Cantonese women (22/22) with WanLung for every male. That took the female
//   count past the old pitch×pace ladder (2 Cantonese voices × 10 × 5 = 100
//   signatures for 121 women), so `lib/edge-cast.ts` extends the ladders to
//   12 × 8 for females and 8 × 9 male Cantonese paces — no companion wraps onto
//   another's voice because the cast grew. All still gender-correct.
//   Taglines/personas in en/yue/zh/ja are stored per entry in want-roster.json
//   (seeded from 10 tagline archetypes × 12 personas, each carrying the
//   character's own name, so no two read the same); the generator uses the
//   stored copy, so regenerating does not rewrite them.
//   NOT proven: no device run. The select fan now holds 181 cards, so scroll
//   length is a real UX question for the owner; and the new portraits are the
//   library's companion PNGs, not the illustrated 47–87 card set.

// r2026-12-13.432 — J-112: pose 10 rests with relaxed hands and a head that only
//   breathes; the blinks stay.
//   Owner (verbatim, 2026-12-13): 「use idle pose 10, but change the finger to
//   relex fingers, and change the head movement where no sudden head move, only
//   breathing moves」 then 「keep the eys blinks」 — the second is the condition
//   on the first: do not buy a calm head by switching her face layer off.
//   Pose 10 resolved, not guessed: it is already the resting clip —
//   `OWNER_NORMAL_IDLE_DEFAULT_RAIL_NUMBER = 10` → `OWNER_IDLE_RAIL_CLIP_IDS[9]`
//   → `IdleRpmFStanding001`, and `NORMAL_IDLE_RANKED_CLIP_IDS[0]` is the same.
//   What was wrong was what happened ON it. The clip's own head track moves
//   7.8° over 16.2 s (0.42°/frame); the jarring motion was the emotion
//   saccade clock stepping gaze.x between −0.6 and +0.6 every 0.3–2.6 s, mapped
//   into `headYaw` (×0.3) and again by the clip additive (×0.3) = 0.108 rad =
//   6.19° in ONE frame — his "head moves like a bird".
//   `lib/idle-head-breath.ts`: for this idle only, the gaze/emotion channels into
//   the head are dropped, the clip's head/neck/eye quaternion tracks are pinned
//   to key 0 (`pinIdleHeadTracks`, so crossfades/swaps/the 28 s refresh can only
//   interpolate toward one constant), and all head rotation comes from one
//   breath clock: 8.8 s period (2× the 4.4 s torso breath), pitch 0.020 rad,
//   yaw 0.012, roll 0.008 with fixed phases → 0.02°/frame, never zero.
//   `headYawAdd` joined `AvatarPose`/`clampPoseHuman`/`applyClipHeadAdd` because
//   the additive path scaled yaw to 0.3 and the breath would have been 0.2°.
//   Fingers: the resting idle now uses the calibrated `RELAXED_CURL` at
//   `fullIdle`, bounded 0.10–0.45 rad (0.10 = stiff bind pose, 0.45 = claw).
//   Blinks: `BlinkClock` + the expression layer are untouched, and a test
//   advances the real clock for the same 60 s the head is calm in.
//
// r2026-12-13.438 — J-126, the mouth is gated on SOUND. `notifySpeaking()` (the
//   "reply text arrived" call) only shapes the syllable clock; the gate that
//   `sampleSpeech()` requires is `noteSpeechStarted()` / a live analyser frame /
//   a playing clip's own `play`. It closes on `finishLipSync`/`endLipSync`/
//   `silenceMouth`/element pause/end/error and while the tab is hidden, so no
//   path (failed TTS, queued line, poke cut, character switch) can park the jaw
//   open. Poke voice is audio, so it opens the same gate.

// r2026-12-13.433 — J-111: the finished reply keeps the caption's line shape.
//   Owner (verbatim): 「about the caption display. now it show the chat history
//   like caption, one by one sentence, but after the voice out, the caption will
//   combine into a huge paragraph, please simply show it as the same as the
//   caption , no need change, no combine afterward. show it as it was.」
//   Display only: the sealed/history bubble renders the same per-sentence lines
//   the caption roll used (one `<p>` each, paragraph gaps kept as gaps) instead
//   of falling back to one `whitespace-pre-wrap` paragraph. Stored text, voice
//   and the roll itself are unchanged. No device run yet.
//   Renumbered `.431` → `.433`: `.431` was reserved for this job in J-112's
//   placeholder while this PR was in review, then `.432` landed with J-112, so
//   this row takes the next free stamp. Nothing in `.431` ever reached main.

// r2026-12-13.435 — J-120: shy opening default is #9, and the menu grows to 60.
//   Owner (verbatim): 「use 9 for shy personality girls characters. please show
//   more for me to select.」 `DEFAULT_SHY_OPENING_ID = 'shy-09'`; 30 new options
//   (31–60) add a physical habit, a confession, a small offer, dry stubbornness,
//   `{noun}` as a bridge, and a different shyness texture. Same three rules.

// r2026-12-13.437 — J-119: the owner is pruning the J-108 batch by number;
//   characters 89, 187, 188 and 184 are retired and every saved pick migrates
//   to a real, distinct, same-gender companion.
//   Owner (verbatim, 2026-12-13): 「delete 89」, 「delete character 187」,
//   「delete character 188」, 「delete character 184」 — one ongoing
//   delete-by-number pass over the 101–188 batch.
//   OUT — retired, not deleted and not renumbered: a438-shinojisan (ShinOjisan,
//   badge 89, male), a134-fuyutsuki-casual-dress (Fuyutsuki Casual Dress, 187,
//   female), a111-showa-yukiko (Showa Yukiko, 188, female) and a141-azusa-komiko
//   (Azusa Ko Miko, 184, female). All four stay as catalog rows flagged
//   `retired: true` with their numbers in the generator's `RETIRED_CAST_NO`
//   (the append-only column) and in the regenerated `castNo.ts` (`CAST_NO` keeps
//   all four; `RETIRED_CAST_IDS` gains all four). Their `.vrm` files and bighead
//   cards stay on the CDN. No replacement card was added — he did not ask.
//   prefs: `retiredReplacement()` maps each to a SURVIVING same-gender card and
//   no two pruning targets may collapse onto one survivor:
//     89  → a93-edokko (26, male)
//     187 → a137-koede-sumire-chef (186)
//     188 → a142-salty-prototype (183) — walks past retired 187 and taken 186/185
//     184 → a140-shoujoa (185)
//   `tests/prefs-migration.test.ts` pins each mapping by badge and asserts the
//   four targets are distinct and none is retired.
//   Counts, before → after (pickable, excluding the two 2D faces): total
//   181 → 177; female 121 → 118; male 60 → 59. `want-roster.json` `count`
//   181 → 177 (186 catalog rows, 7 retired). Highest live badge is now 186.
//   The hand-maintained 2D faces stay at 190/191, still above the cast, so
//   `tests/face-badges-above-cast.test.ts` passes untouched and unweakened.
//   NOT proven: no device run; the phone verdict is the owner's.

// r2026-12-13.438 — J-119 (same pruning session): characters 127 and 132 join
//   the retirement list, which is now SIX badges.
//   Owner (verbatim, 2026-12-13): 「delete character 132 and 127」 — the fifth
//   deletion request in a row on the J-108 batch. The full retired list is
//   89, 127, 132, 184, 187, 188; none renumbered, no replacement card added.
//   OUT — a281-boy-piyachato (Boy Piyachato, badge 127, male) and
//   a265-rein41-salopette (Rein41 Salopette, 132, male). Both stay as catalog
//   rows flagged `retired: true`; `RETIRED_CAST_NO` gains two one-line rows and
//   `castNo.ts` is regenerated from it.
//   prefs: 127 → a277-casualmale (128) and 132 → a269-hoodieboy (131) — two
//   DIFFERENT surviving males, so the two neighbouring deletions do not collapse
//   onto one card and neither reuses 89's a93-edokko (26). All six J-119 targets
//   (26, 128, 131, 185, 186, 183) are distinct; `prefs-migration.test.ts` pins
//   each by badge and asserts six distinct survivors.
//   Counts, before → after: total 177 → 175; female 118 → 118; male 59 → 57.
//   `want-roster.json` `count` 177 → 175 (184 catalog rows, 9 retired). Highest
//   live badge is still 186; badge 189 remains free for the next batch.
//   `tests/face-badges-above-cast.test.ts` still passes: the faces stay at
//   190/191 and the max live cast badge is 186 (127/132 are well below it).
//   NOT proven: no device run; the phone verdict is the owner's.

// r2026-12-13.439 — J-121: the male gate. Owner rule (verbatim, 2026-12-13):
//   「no breast bounce for the male characters」— and it collides head-on with
//   J-107, which chose the envelope from the BODY (`bustChain === true`) to fix
//   badge 88 moving half as far as a02-shibu. A rig scan on 2026-12-13 found
//   **42 of the 62 male-badged rows** in `want-roster.json` ship a bust chain
//   (badge 88's 4-bone chain is one), so J-107's rule was necessary but NOT
//   sufficient: 38 pickable male bodies were still bouncing.
//   The rule is now a CONJUNCTION, stated once in `bustBounceAllowed()`:
//     bust bounce  ⟺  hasBustBones() === true  AND  the roster is NOT male
//   It is consulted INSIDE `ChestBounce.apply()`, not only at the call site, so
//   the first frame — where `hasBustBones()` is still `null` — cannot leak a male
//   bounce; the roster label is latched next to the skeleton and dropped by
//   `reset()`, so it cannot survive onto the next character either. On a male
//   stage the three bust-chain channels are written at REST (pitch, side shake,
//   rigid lift) rather than skipped, because the VRM spring has already run this
//   frame and would otherwise swing the chest from the poke's body recoil.
//   NOT gated: the ribcage fallback for a rig with no bust bones, the body recoil
//   / chest lift in CompanionCanvas, the hip lean, and the poke audio — a male
//   poke is still a full poke, it simply has no breast bounce on the end of it.
//   Measured: male badge 88 **0.00 cm / 0.000 µm residual**; female badge 2
//   unchanged from .427 at **7.62 cm / 67.2 px / 7.96 %**; badge 166 **11.51 cm /
//   101.5 px / 12.02 %** (1.51× badge 2); a no-bust rig identical either way;
//   edges clean (166's max stretch 2.178 vs badge 2's 2.501).
//   NOT proven: no device run; the phone verdict is the owner's.

// r2026-12-13.440 — J-134: the chat history box shows the wait BAR, then her
//   reply — no "loading words" ever. He had already reported this once (J-099)
//   and reported it again the same day:
//   「a problem I mention before, seems not fix yet, when ask a question, it
//    will loading and has some loading words showing and the loading words
//    disappear, please don't show those loading words in chat history box.」
//   J-099 had removed the caption roll of a waiting line and the '…' bubble,
//   but ONE word source was left inside the log: the long-wait PHASE line
//   (`data-testid="wait-phase"`), painted at 2 s from `waitingPhaseLabel()`,
//   replaced at 8 s, cleared when the answer landed — words that appear and
//   then disappear, exactly his sentence. It is no longer painted. The dot +
//   indeterminate bar (`.ui-wait-dot`, `.ui-thinking-bar`) are unchanged, and
//   the phase line survives only as the status region's aria-label. Caption and
//   voice timing are untouched (J-132 owns captions).
//   The wait markup moved from `ChatPanel` into `components/ChatWaitStatus.tsx`
//   and the message list into `components/ChatHistoryRows.tsx`, so both can be
//   rendered directly in tests; `visibleChatTurns()` in `lib/chat-turn-log.ts`
//   is the one authority that keeps the provisional '…' row out of the log.
// r2026-12-13.443 — J-131: the left idle rail is his five keeps, the surviving
//   C/L pose library is exposed in the same one long scrollable list, the 22
//   poses he deleted are absent from every pose surface, and the two swimming
//   poses get a procedural underwater scene.
//   Owner (verbatim, 2026-12-13): 「1. idle 1 and 2 is floating under water idle
//   pose. Please make few underwater background and add water bubble and fishes
//   swimming around and use these swimming idle pose. 2. keep idle 7, use this
//   one when the character talking happily. 3. use idle 10 … 4. keep idle 19 as
//   a super relax, hands down pose. 5. 1 to 27 in the left, only keep the above
//   selected idle pose, and please delete all other.」 plus, on the hidden
//   drawer: 「… those are CXX and LXX number and poses. please explose them out
//   and list at the left, allow me to scroll them up and down and select like
//   the existing idle pose button」 and 「all buttons at the chat room, all use
//   one long scrollable list, one list for pose, one list for voice.」
//   After the first commit was written but never pushed, he looked at the live
//   rail and said: 「the C and L poses didn't deploy yet in the chat room left
//   side, please show in one scrollable roll.」 and 「those pose I asked to
//   delete still here, please delete the one i asked to delete」 — so the
//   earlier "hide, do not destroy" reading was SUPERSEDED BY THE OWNER on
//   2026-12-13, and the C/L rows must be in ONE roll. Also on the contents:
//   「The five, plus the full C/L library in the same scroll」.
//   His 1…27 is the committed 27-chip rail: 1 lib_C113, 2 lib_C114, 7 TaDa,
//   10 IdleRpmFStanding001, 19 Bow are the ONLY chips. The other 22 numbers —
//   including J-031's pinned 8 lib_C158 and 9 lib_C159 — are DELETED from every
//   pose UI (no chip, no library row, no 姿 row, no stored preview). Their
//   clips stay in `IDLE_LIBRARY` as playable data with their VRMAs, no number is
//   reused, and the `P` numbers keep gaps. The column is the five chips then the
//   119 surviving C/L rows, one scroll.
//   `lib/idle-rail-prune.ts` (the keeps, the deletions), `lib/chat-pose-column.ts`
//   (the one list) and `lib/column-momentum.ts` (notch + glide, drag ≠ tap) are
//   new; the rail renders both row kinds.
//   Water: `lib/underwater.ts` + `components/UnderwaterScene.tsx`, procedural
//   2D canvas only — 22 bubbles, 6 fish, 26 motes, 3 light shafts = 57 shapes a
//   frame, arrays allocated once, gradients cached, rAF stopped when the pose is
//   not 1/2 or the tab is hidden, one static frame under reduced motion, 900 ms
//   fade. Visual only: it never touches the rig, pose or camera.
//   NOT proven: no device run; the phone verdict is the owner's.

// r2026-12-13.442 (J-122) — the J-119 correction that the squash merge dropped:
// badge 111 (a369-kireinaabon) is female by the owner's word, with a female
// voice hint, tagline and persona. Her badge, name, card and .vrm are untouched.
// r2026-12-13.443 — J-131: main took .442 with J-122, so this rebase claimed the
// next free stamp; both revision notes are kept.
// r2026-12-13.445 — J-136 follow-up: main holds .443 (J-131) and .444 is
// assigned to J-135, so this branch takes the next free number rather than
// merging a duplicate stamp. Never a stale number: ask the same question twice
// and the second answer is not the first.

// r2026-12-13.446 — J-135: the RIGHT poke-voice rail finally carries the prune
//   he asked for, and the `V…` library strip is gone.
//   Owner (verbatim, 2026-12-13): 「the poke voice in the right, you still
//   didn't delet yet」 — referring to his earlier 「keep 2, delete 3, keep 4,
//   keep 5, delete 6, keep 7, delete 8, keep 9, delete 10, keep 11, keep 12」
//   plus 「all the VXX are the same voices, please delete all VXX」 and 「no need
//   gap. add new ones follow the biggest number」. The deletion had NEVER
//   shipped: `main` still carried the 2…12 table, so no cache fix could have
//   shown it.
//   Rail (identity → number): old #2 `oh` CMA00480/CMA00560 → #1 (body-poke
//   default, same recordings); old #4 `gasp` CMA00483 → #2; old #5 `ah`
//   CMA00557 → #3; old #7 `ow` CMA00500/CMA00561 → #4; old #9 `giggle`
//   CMA00364 → #5; old #11 `um` CMA00363 → #6; old #12 `wow` CMA00366 → #7.
//   Appended from the library we already ship: #8 `gasp · Woven` CMA00360,
//   #9 `giggle · Light` CMA00353, #10 `what` CMA00490/CMA00550, #11 `hey`
//   CMA00495 (male only). Deleted, never re-seeded: #3 `huh`
//   CMA00496/CMA00498, #6 `argh` CMA00469/CMA00645, #8 `ouch`
//   CMA00623/CMA00566, #10 `ha` CMA00350. Numbers are DERIVED from the two seed
//   lists (`POKE_RAIL_KEEP_TAKES` / `POKE_RAIL_ADDED_TAKES`), so a future
//   deletion cannot silently promote a different voice into the number he said.
//   `ChatRailDenseColumns` no longer mounts the right `V…` strip at all
//   (`chat-dense-voice` is gone); the pose library `P1…P146` is untouched.
//   Stale pin: `amoji.pokeVoice.v3` is the live key and `v2` joined `v1` in the
//   delete-on-sight list — a v2 value can name a just-deleted take — so the
//   body falls back to #1 (`oh`), the same recording as the old #2 default.
//   Tests: `tests/j135-poke-voice-rail.test.tsx` asserts the PAINTED rail
//   (exact codes, 1…11 contiguous, no deleted family, no `V` row), identity
//   reordering, and stale-pin handling. `poke-rail-chip2-guard` and
//   `rail-numbers` were updated for the new numbering (named in the ledger).
//   Rebased over J-131's rail prune: the pose library keeps
//   `visiblePoseLibraryNumbering()` (gaps, never renumbered) and the left rail
//   keeps its five numbers 1, 2, 7, 10, 19 — this row owns only the right rail.
//   NOT proven: no device run; the phone verdict is the owner's.
//
// 2026-12-13 (J-135 second pass) — r2026-12-13.448. `.446` pruned the rail but
//   two OTHER surfaces still painted the whole catalogue and could audition a
//   deleted take: `EmotionClipRow` on the `/select` start board and
//   `/sfx-gallery`. Both now list `auditionableCmaReactionClips()` (the
//   catalogue minus `POKE_RAIL_DELETED_TAKES`), so the seven deleted voices are
//   not tappable anywhere. Reaction numbers stay with each clip's original
//   position (deleted slots are gaps, never renumbered). Painted proof:
//   `tests/j135-no-deleted-voice-surface.test.tsx`.

// r2026-12-13.449 — J-137: the owner re-confirmed his numbers, so the rail
//   keeps 2 / 4 / 5 / 7 / 9 / 11 / 12 and J-135's 1…11 renumber is undone.
//   Owner (verbatim, after being shown the keep/delete list): 「As sent —
//   delete 3, 6, 8, 10 and all VXX, keep 2, 4, 5, 7, 9, 11, 12」, and again
//   today: 「the poke voice in the right, you still didn't delet yet」.
//   `PokeRailSeed` now carries the number he spoke; `buildPokeRail()` sorts by
//   it and never renumbers, so #1/#3/#6/#8/#10 stay retired and the survivors
//   cannot slide. The four library voices are appended after the biggest kept
//   number: #13 `gasp · Woven` CMA00360, #14 `giggle · Light` CMA00353,
//   #15 `what` CMA00490/CMA00550, #16 `hey` CMA00495 (male only).
//   Deleted and unreachable from every voice surface: #3 `huh`
//   CMA00496/CMA00498, #6 `argh` CMA00469/CMA00645, #8 `ouch`
//   CMA00623/CMA00566, #10 `ha` CMA00350. The rail and the `声` picker derive
//   from the seeds; `EmotionClipRow` and `/sfx-gallery` filter all deleted
//   takes via `auditionableCmaReactionClips()` (J-135 second pass, rebased
//   here), and the body-poke fallback table no longer names CMA00350.
//   Catalogue rows and MP3s stay on disk (no binary deletions).
//   `ChatRailDenseColumns` still paints no `V…` strip (J-135) and its doc is
//   regenerated. Tests: `tests/j135-poke-voice-rail.test.tsx` asserts the
//   PAINTED numbers 2/4/5/7/9/11/12 + 13…16, the retired slots, and the
//   absence of every deleted code from the rail and the picker.
//   Version note: `.448` was taken by the J-135 second-pass squash merge while
//   this PR was in CI, so this row re-stamped `.449` rather than duplicate it.
//   NOT proven: no device run; the phone verdict is the owner's.
//
// r2026-12-13.453 (J-130) — pressing the top-left name plate no longer blends
//   her body aside. Owner, verbatim: 「something funny, when I press the top left
//   button, enter the character selection page. the character will suddenly
//   blended to her left side, a sudden big body blend」.
//   The leave path (`app/chat/page.tsx`, the `leaving` effect) requested the
//   farewell wave AS AN IDLE: `resolveChatAutoIdle({ sessionFarewell: true })`
//   → `HelloWave`. That clip is farewell-only, so `resolveIdleClipId()` remapped
//   it to `IdleQuaterniusHuman` — a different author rig from the stance she was
//   holding (rail 10 `IdleRpmFStanding001`, family `rpm` vs `quaternius`). The
//   mixer may not crossfade across families, so it used
//   `IDLE_INCOMPAT_CROSSFADE_S` (0.32 s) instead of the 0.85 s pin glide: a
//   rig-sized whole-body swing on the same frame as the route fade. Layout and
//   camera were both ruled out (the geometry module is pure and centre-anchored;
//   the leave path changes no camera state). The fix removes the request
//   entirely — the board is 2D only, the room routes at 340 ms, and a real
//   goodbye LINE still waves through `MOVE_CLIP.goodbye` (`playPerf`). No
//   transition was added: there is no longer a stance change to animate.
//   Guard: `tests/select-no-blend.test.ts`. NOT proven: no device run.
//   Version note: written when main was `.449`; main then took `.450` (J-126,
//   block below) and `.451` (J-117, block below), and `.452` is held by a
//   parallel job, so this row takes `.453` rather than reuse a number.

// r2026-12-13.450 — J-126: the mouth is gated on SOUND, not on reply text.
//   Owner (verbatim): 「the mouth move should sync with the caption and voice
//   talking. never mouth open if no voice talking. can mouth open for poke
//   voice.」 `sampleSpeech()` returns `null` unless `isMouthAudible()`, and the
//   gate opens only on a real playback callback (the same `audio.onplay` /
//   synth `onstart` that paints the caption) or an analyser frame; it closes
//   hard on `finishLipSync`/`endLipSync`/`silenceMouth`/element
//   pause-end-error/tab hide. Poke voice is audio, so its own `play` opens it.
//   Version note: the branch was written at `.438`, rebased when main reached
//   `.448`, and `.449` was then taken by J-137's squash merge while this PR was
//   in CI — so this row takes `.450`, one past main, rather than merge a
//   duplicate. Both sides kept; `.438` never reached main.

// r2026-12-13.436 — J-117: the cast rail keeps scrolling after the finger lifts.
//   Owner (verbatim): 「for the character selection page, for all the cards, it
//   stop right away when I scrolling, please make it keep scrolling and slow
//   down and stop the charater selection scrollling scince it is too long and
//   too many character cards, better make it slow down and stop and you can
//   scrool again.」
//   Cause: the rail is a transform pager (`components/ArcFan.tsx`), not a native
//   scroll container. A drag stepped one card per 42 px and simply stopped on
//   pointerup, and every step called onSelect → setPrefs → a synchronous
//   localStorage write and a whole-board re-render. There was no inertia at
//   all, and the per-step commit made the gesture feel stickier still.
//   Route: hand-rolled momentum (`lib/fan-momentum.ts`) because the container
//   cannot be native — fractional centre index, exponential decay (τ 320 ms),
//   rest below ~0.8 card/s, 1.6 s backstop, 140 ms eased snap, hard clamp at
//   both ends. A touch mid-glide freezes the position and drops the carried
//   velocity; selection commits once at rest, never per frame. Tap still
//   selects (≤10 px), drag never does. The board stays one native vertical
//   scroller (`touch-pan-y` untouched, no preventDefault).
//   NOT proven: no device run. Phone check in `docs/OWNER_JOB_LEDGER.md` J-117.

// r2026-12-13.436 — J-110: every cast member shows one ordinary Japanese name.
//   Owner (verbatim): 「please give each character a new name, keep the existing
//   name in the backend system for future reference only, for front end, please
//   make each person a new japanese name … no famous artist or singer or
//   celebrites names, no political sensitive names.」 190 characters named in
//   `lib/cast-japanese-names.ts` (id-keyed, libraryId + numeric-stem fallbacks
//   so the parallel J-108 roster merge cannot drop a name); one accessor
//   `displayNameFor()`, `NAME_FORMAT` defaults to 'kanji-full'; speech uses the
//   exact kana. The roster's asset names stay verbatim as the archived source.

// r2026-12-13.455 — J-114 / J-115 / J-116 chat chrome.
//   Re-stamped a third time: `.452` was written, J-130's squash took `.453`,
//   and J-110's squash took `.454` while this PR was in CI, so this row moves
//   one past main again rather than merge a duplicate. Branch rebased onto
//   `6ff364e0`.
//   J-114: the room keeps exactly ONE audio-off control — the top-right master
//   MuteButton. J-103's bottom-right `her-voice-toggle` is removed; it was the
//   same persisted switch as Settings → Voice replies and Mute All already
//   silences her voice.
//   J-115: the top-left thumbnail is the character CARD art cropped to the
//   face (`lib/card-face-crop.ts`) instead of a top-of-card 3D-looking sliver.
//   J-116: select Back / START and every popup Close share one designed,
//   coloured, shaded `ImportantButton` with an SVG icon and a real press state.

// r2026-12-13.456 — J-123 + J-129 (one PR, two owner rows).
//   J-123 (eyes): the owner has now asked twice for normal, open eyes —
//   「seems most of the time you have make all the character eyes half open,
//   please try to make their eyes open normally. half open only when big big
//   laughing … smile can open eye wide.」 Root cause: a VRoid `Joy`/`Fun`
//   preset is ONE `Fcl_ALL_*` morph carrying the mouth smile and the lid
//   squint together, and the live face sat on `Fun` ~0.2 even at rest
//   (mapFrameToVrm's relaxed channel → the `relaxed`→`Fun` alias), so every
//   lid was permanently half down. `lib/vrm/smile-eyes.ts` stops applying the
//   preset and rebuilds the smile from the rig's own `Fcl_MTH_*`/`Fcl_BRW_*`
//   component morphs; the authored squint returns only for a big laugh (the
//   canvas' poke-laugh envelope above 0.55). Blink keeps its own
//   `BlinkClock`/`Fcl_EYE_Close` path untouched.
//   Record correction: an earlier report that J-123 shipped in `e63aad20` was
//   wrong — that commit is J-112, and `smile-eyes.ts` was never on `main`.
//   J-129 (badge 124, a289-mobstudentglasses): the glasses LENS material
//   `Accessory_GlassesHiLens_01_MATCAP` is forced to opacity 0 / depthWrite
//   off, keyed by character id; the frame material keeps its shading.
//   NOT proven: no device run; phone rows `eyes-open-smile` and
//   `glasses-124-clear` are in docs/PHONE_SMOKE.md.
//   Version note: written at `.451`; `.452`/`.453`/`.454`/`.455` were taken by
//   J-117, J-130, J-110 and J-114/115/116 squash merges while this PR was in
//   CI, so this row takes `.456`, one past main, rather than merge a duplicate.
//   Every side is kept.

// r2026-12-13.458 — J-127 + J-133: two audio reports, one branch.
//   J-127: the owner ruled Cantonese female 2 (zh-HK-HiuGaaiNeural) out of
//   DEFAULT use — 「cantonese female voice 2 is sound too old, better not use
//   it. keep it in library. we only use cantonese female voice 1 for now.」
//   She stays in the library (catalogue row, settings choice, picker id) and a
//   NEW Settings tap on her is honoured, but she is never the chat speaker:
//   `HELD_BACK_EDGE_VOICE_IDS` + `voiceChoiceIsHeldBack` keep her out of every
//   default, and a STALE stored pin on her is dropped so chat, opening lines,
//   pokes and the rail all fall back to HiuMaan together. Mandarin untouched.
//   J-133: a song ask is never refused. 「唱第二首歌」 / 唱多首歌 / 再唱一首 /
//   唱另一首 / 換首歌 / "sing a second song" / もう一曲 now route to the existing
//   player in all four languages, consecutive asks rotate, and when her voice
//   has only ONE recording in the ship-set she sings a different original ditty
//   live over the house band instead of repeating it or borrowing a man's vocal.
//   Prompt: COMPANION_MODALITY_RULES now states she sings and plays music, and
//   `deniesOwnVoice` catches 「只能夠用文字…冇能力唱歌」.
//   Tests: `tests/canto-female-one.test.ts`, `tests/sing-request.test.ts`.
//   Version note: `.449` was live when this branch was cut and other workers held
//   `.450`/`.451`, so it stamped `.452`. While this PR sat in CI `main` took J-126
//   (`.450`), J-117 (`.451`), J-130 (`.453`), J-110 (`.454`), J-114/115/116
//   (`.455`) and J-123/J-129 (`.456`), so the stamps were re-applied each time —
//   never a duplicate. Rebased onto `7cef7e70` (`.456`). The owner then assigned
//   fixed slots for four merges in one night (mic `.456`, eyes `.457`, this PR
//   `.458`, face anchor `.459`), so this row takes `.458` rather than "one past
//   main" — read `origin/main` once more immediately before squash-merging.

// r2026-12-13.459 — J-138: the iPhone held-mic session has ONE owner and can
//   only be armed when it can actually hear. Owner (verbatim): 「the mic in
//   iphone still not stable, sometimes can work, but most of the time not
//   working, and it stoppes very soon even it works」; asked when it stops he
//   answered 「no pattern」 — so not a timer. Four seams were wrong:
//   1. DOUBLE START: `startAlwaysOn()` bumped `alwaysOnGenRef` BEFORE asking for
//      the capture lease, so the loser of a race (auto-open vs his tap)
//      cancelled the winner's pending start and then failed itself. The lease is
//      taken first, and one engine IS the session.
//   2. NO SESSION IDENTITY: `stop()` could only clear what already existed; a
//      `getUserMedia` that answered after a tap-off ARMED the capture with no
//      owner, holding the one iOS audio session until reload. Every start now
//      has an id, a late grant is stopped and released (`AlwaysOnCloseCause`),
//      and exactly one `onClosed` reports the ending.
//   3. THE LEASE LEAKED: `track-ended` and `endVoiceMode()` dropped the engine
//      handle without releasing the capture lease, so every later attempt was
//      `busy` — "sometimes works" was whether the hiccup had happened yet. One
//      `dropHeldCapture()` gives the device back on every off path, and the
//      engine closes its own session (tracks stopped, analyser disconnected).
//   4. THE METER WAS DEAF: the always-on level graph created its own
//      AudioContext inside a promise continuation, which iOS leaves
//      `suspended` — zeroes for ever, a lit orb, no segment, no error. It now
//      runs on the app's shared gesture-primed context and REFUSES to arm a
//      graph that is not `running` (`graph-suspended` → tap-per-turn fallback).
//      Closing that context is never the mic's business any more.
//   Policy is now a table, not an `if` (`lib/mic-capture-recovery.ts`): a
//   `track-ended` hiccup restarts itself with no tap, twice; a permission
//   verdict / suspended graph / busy slot falls back to the recorder path; a
//   spent budget turns the orb OFF instead of leaving it lit over a dead mic.
//   Every tap clears the budget. Tests: `mic-j138-iphone-mic-stable.test.ts`,
//   `mic-always-on-race.test.ts`, `mic-capture-recovery.test.ts` (behaviour +
//   the four source contracts + a dedicated guard for the recovery table).
//   NOT proven: no iPhone in CI — the device verdict is the owner's.
//   Version note: stamped `.450` on main at `.449`; J-126 took `.450`, J-117
//   `.451`, J-130 `.453`, J-110 `.454`, J-114/115/116 `.455` (#841) and
//   J-123/J-129 `.456` (#846) while this PR was in CI (`.452` was reserved for
//   this row by J-130's own note), so this row re-stamps `.457`, one past main,
//   instead of merging a duplicate stamp. Both sides kept in every conflict:
//   J-110's names table, #841's chat chrome, #846's eyes/glasses and this mic
//   rewrite coexist.

// r2026-12-13.460 — J-118: ONE standard face location in the chat room, and a
//   male poke voice. (The badge-89 retirement this PR also carried is NOT in
//   this diff: J-119 had already landed the same retirement on main — the a438
//   catalog row, `castNo` 89, and the 89 → a93-edokko migration — so replaying
//   it at the rebase would have double-retired the badge. Counts below are
//   main's, regenerated from `want-roster.json`, not the stale 92/15/77 this
//   PR was written against.)
//   Owner (verbatim, 2026-12-13): 「characters update: 1. 88 is a male, not
//   female. 2. delete 89. 3. some characters are too tall, and their head
//   always out of the screen. please make all character start up at the chart
//   room, face and head center and middle in the standard location, make a
//   head face location standard location in the chat room and every character
//   face start at this location spot. 4. change the poke voice of male
//   characters.」
//   THE FRAMING BUG, measured first. The resting shot used two ABSOLUTE
//   numbers: the aim was `min(torso aim, CHAT_HOME_LOOK_Y_MAX = 1.28 m)` and
//   the lens was capped at 2.15 m. A rig's head is not at 1.28 m — on the
//   shipped CDN it is 0.961 m (a70, the 1.14 m chibi) to 2.731 m (a396-
//   swagrazor, the 3.21 m giant) — so a 2.03 m rig's crown projected to NDC y
//   1.124 and the giant's to 1.910: face and hair above the top edge. That is
//   exactly 「their head always out of the screen」, and it was two constants,
//   not a per-model bug.
//   THE FIX: `HOME_FACE_ANCHOR_NDC_Y = 0.3` (face centre 35 % down the frame),
//   `dist = headHeight / (0.26 · 2·tan(17.5°))` from the model's measured
//   crown, and `lookY = faceCentreY − anchorAimFraction(0.3) · dist`, the exact
//   inverse of the orbit projection, so the face lands on 0.30 at any height,
//   aspect or FOV. `lookCeilingFor(crownY)` keeps J-105's pan window on the
//   default cast while letting a tall rig aim at its own face.
//   RE-MEASURED against the rebased main roster (all six rigs still live;
//   a439-amanoeririn still male), face-centre NDC y old → new: 1.14 m 0.443 →
//   0.300; 1.61 m 0.536 → 0.300; 1.65 m 0.539 → 0.300; 1.97 m 0.864 → 0.300;
//   2.03 m 0.945 → 0.300; 3.21 m 1.668 → 0.300. Crown now 0.508–0.563 on all
//   of them, where the 2.03 m rig's crown was 1.124 and the 3.21 m rig's 1.910
//   — off the top edge. One head stays 20.6–26.0 % of the frame height; the
//   giant's lens is 2.915 m, the chibi still sits on the 1.4 m floor.
//   0.3 STILL HOLDS with post-PR furniture: J-115's card-face thumbnail changes
//   the top-left tile, not the 3D room; J-130's select-board camera work is a
//   different call site; J-121's male breast-bounce gate was not touched. A
//   measurement, not a taste call: a 0.3 anchor leaves 0.44–0.49 NDC of air
//   above the crown on every measured rig.
//   ITEM 4: `POKE_LINES_MALE` (yue / zh / ja / en, the same seven slots) and
//   `pokeSpeechLine(zone, lang, n, gender)` called with the same
//   `characterVoiceGender()` the recorded poke clip already used. The female
//   bank is byte-identical. ITEM 1's visible symptom was this: badge 88 was
//   already male in the roster, `MALE_CAST_IDS` and the TTS gender, but a poke
//   spoke the shared bank, three of whose lines read as a girl.
//   Evidence on the rebased tree: `tsc` clean; the framing suite and the
//   cast/prefs/poke/orbit/ledger suites green. NOT proven: no device run — the
//   phone verdict on the anchor and the male lines is the owner's.

// r2026-12-13.461 — J-144: finish the two gaps #841 left behind.
//   J-116 (buttons): the owner said 「so do all important confirm button, exist
//   button, close pop up button. etc.」 Seven consequential controls were still
//   hand-rolled after #841 — Legal Gate Accept, the pre-chat back and enter,
//   the setup back and START, Story Mode's ENTER STORY and the splash START.
//   All now render `components/ImportantButton.tsx` (role back/confirm) with
//   the shared coloured face, SVG icon and real press-down state; every
//   data-testid and accessible name is unchanged. The hero STARTs drop the
//   infinite `splash-start-pulse` transform animation, which would have
//   overridden `:active` and silently deleted the press effect.
//   J-115 (chip source): the chat chip now resolves its art with the same rule
//   as the selection board — `bigheadPath(id) ?? character.image` — so tapping
//   a card can no longer show a different face in the corner. The crop is the
//   per-id table measured on both shipped packs (183 ids, including all 84
//   local bigheads at 382x512), with the measured aspect boxes as the fallback
//   for any id the table misses.
//   Version note: written at `.460`, but #811 (J-118, the face anchor) landed
//   `r2026-12-13.460` on main while this PR was in git, so this row re-stamps
//   `.461` — one past main — rather than merge a duplicate stamp.
//   NOT proven: no device run; new rows are in docs/PHONE_SMOKE.md.


// r2026-12-13.462 (J-145): Whisper silence refusal — Worker returns no-speech for
//   near-silent clips and known YouTube-credit hallucinations; the app sends
//   X-Amoji-Audio-Peak/Rms and records them on the mic trace; calm inline miss
//   instead of a fabricated line. iPhone stays on clause-level provisional /stt
//   cuts (Safari will not run continuous SpeechRecognition interim captions).
// r2026-12-13.463 (J-125 recovered): the male poke voice stops being pitched up.
//   `playPokeBurst` spoke BOTH genders with the female `{ surprise: 0.62 }` at
//   intensity 1.05, which on a man's neural computes +0.2126 pitch (~3.4
//   semitones) and +0.0992 rate — the strained register the owner rejected as
//   "super ugly". `lib/male-poke-voice.ts` now owns that decision:
//   `pokeProsodyFor(gender)` keeps the female reaction byte-identical and gives
//   a man neutral pitch plus a 6% pace lift. A second, subtler hole is closed
//   too — `speak()` merges the LINE'S OWN words into the prosody hints, so the
//   English male line "Whoa, that tickles. Hold on." still lifted itself
//   +0.2025 and the Japanese line +0.1210; the new `neutralPitch` option forces
//   a zero contour for the whole line whatever it says. J-118's `POKE_LINES_MALE`
//   words are kept (that is what is SAID; this is how it SOUNDS). The eight
//   auditionable men are exactly `RELAY_MALE_SEEDS`, already numbered chips on
//   the voice rail — no second picker was added.
// r2026-12-13.465 (J-128): the voice picker stops being a 3+3 trim and becomes the
//   library the owner already owned. Owner, 2026-12-13 (verbatim):
//     "yes, I would Like more choices, please try to use the voices in our library
//      first, we found alot in our library"
//   `lib/voice-library.ts` names the 40 real Edge speakers that were in
//   `VOICE_CATALOG` with a committed relay render and no button — every one is
//   pairwise-distinct from every other render at the audit's 0.12 threshold, so
//   an appended button can never be "another name for the same woman".
//   `relayLibrarySeeds()` / `selectRelayLibraryButtons()` append them after each
//   language's EXISTING numbers (no shipped `#n` moved: zh #7..#10, en #7..#42,
//   yue and ja none), the rail and the Settings picker both render them with the
//   speaker's own name, a pin on one survives a relay cooldown, and the whole
//   block is absent — not disabled — when no relay is configured.
//   NOT a relaxation of the duplicate rule: every de-duplication guard now
//   SWEEPS the library too (`pickerEdgeVoiceIds` includes it, so the 40 voices
//   also stop being duplicate audition buttons in the Settings catalogue).
//   J-127 HOLDS: Cantonese has no library row at all, `voice-library.ts` declares
//   no `yue` default, HiuGaai stays held back (never a default, stale pins still
//   dropped), and `tests/canto-female-one.test.ts` passes unmodified. She is
//   reachable as a picker chip exactly as she was on `.463` — J-128 neither adds
//   nor hides a Cantonese button.
//   NOT proven: no device run. The phone row is `voice-library` in
//   docs/PHONE_SMOKE.md — he must browse and pick on a handset.
// r2026-12-13.466 (J-150): tap-path STT rejection is no longer silent. Owner on
//   live `.464` (verbatim): "no response at all most of the time" with trace
//   `rule:stt:rejected-degenerate-repetition · unit:lalala · peak:0.012`. The
//   always-on path already called `setMissHint(micMissHint(lang))` on reject;
//   the tap `onResult` path traced + `turn-off` and returned with no UI. One
//   line closes Bible defect (c) only — peak/gain and language hint are separate.
// r2026-12-13.467 (J-151): peak-normalise quiet STT uploads (Bible defect a,
//   capture level). Owner on live `.465`: "the mic still not working" — `.465`
//   was voice-library only. Trace peak:0.012 ≈ MIC_SILENCE_RMS; Whisper gets
//   near-silence → lalala. Linear gain to −3 dBFS when peak is above silence
//   and below −12 dBFS (`speech-to-text.ts`). Does NOT raise MIC_SILENCE_RMS.
//   NOT proven on phone — Merged ≠ Done.
// r2026-12-13.468 (J-152 / #867): remove resume/continue chip — continue is
//   spoken only (「繼續」 / keep going / resume the song). InterruptedTurn
//   rewind unchanged. Does NOT touch mic gain.
// r2026-12-13.469 (J-153): mic UX from MIC_BEST_PRACTICE_RESEARCH — (1) Whisper
//   Cantonese asks `zh` not `yue` (decoder-collapse path), (2) turn endpointer
//   uses relative VAD floor + 800 ms silence (was absolute 0.012 / 2400 ms),
//   (3) escalating miss hints (3-attempt). Does NOT raise MIC_SILENCE_RMS.
//   Mic NOT phone-proven.
// r2026-12-13.470 (J-154): live GainNode → MediaStreamDestination feeds
//   MediaRecorder so quiet iPhone capture (peak≈0.012) is boosted BEFORE encode.
//   J-151 post-hoc peakNormalize often fail-opens on Safari AAC decode, so gain
//   never reached the bytes Whisper saw → lalala. Does NOT raise MIC_SILENCE_RMS.
//   Mic NOT phone-proven — Merged ≠ Done until PHONE_SMOKE peak.
// r2026-12-13.472 (J-158): restore the pre-J-117 character-card fan. The
// fractional glide made `arcPose(offset===0)` almost never true, so every
// card lost the centre scale mid-drag ("zoom out of control") and each rAF
// `setPos` janked the board. Discrete 42px steps + fanDragIntent are back;
// lib/fan-momentum.ts is gone. Phone: amber Refresh after deploy.
// r2026-12-13.473 (J-155): .470 failed on iPhone — inflated peak×gain disabled
//   J-151 skip-guard; MediaStreamDestination→MediaRecorder is not a reliable
//   STT seam on Safari. STT now prefers gained PCM→WAV (ScriptProcessor) with
//   measured peak; MediaRecorder stays on RAW for proof only. Honest peak:.
//   Does NOT raise MIC_SILENCE_RMS. Mic NOT phone-proven.
// r2026-12-13.474 (J-157): chat-room slim on phone-class — sakura/SceneFX off,
//   Ken-Burns off, underwater still; SceneFX cancels rAF while hidden. iPhone
//   chat TTS awaits AudioContext resume + canplay (head-word crop). Startup
//   talk shortened to one short beat (no name-hello stack). Mic untouched.
// r2026-12-13.475 (J-156): .473 PCM tap holes — WebKit mute=0 skipped
//   ScriptProcessor; tap path void-resume then refused non-running context.
//   Keep-alive gain + JS multiply + awaitSharedAudioRunning before tap.
//   Does NOT raise MIC_SILENCE_RMS. Mic NOT phone-proven.
// r2026-12-13.476 (J-159): .475 still peak:0.012 — ScriptProcessor never wrote
//   outputBuffer so keep-alive GainNode multiplied silence; WebKit skipped
//   callbacks → empty WAV → quiet AAC. Rule-16 rewrite: AudioWorklet-first
//   PCM model, silent MediaStreamDestination sink, ScriptProcessor writes
//   outputBuffer. Does NOT raise MIC_SILENCE_RMS. Mic NOT phone-proven.
// r2026-12-13.477 (J-160): .476 worklet could arm without PCM callbacks (never
//   fell back to ScriptProcessor). Prove frames before returning a tap; no
//   transferable worklet postMessage; pcm-dead refuses quiet AAC; trace pcm:.
//   Does NOT raise MIC_SILENCE_RMS. Mic NOT phone-proven.
// r2026-12-13.478 (J-161): talking worse — sticky TTS hop + edge-before-synth;
//   false barge resumes with rewind; miss hint gated on voiced frames; gTTS
//   follow-up canplay budget shortened. Mic untouched. Awaiting phone.
// r2026-12-13.479 (J-162): news summarize-first then read with audible
//   pauses between summary gist and body beats. Mic untouched.
// r2026-12-13.480 (J-164): .479 iPhone Safari — slow/partial STT, English or
//   Simplified while Traditional selected. Longer VAD end, Traditional S2T,
//   wrong-language reject, zh languageBlock 繁體, keep liveText during Whisper.
//   Does NOT raise MIC_SILENCE_RMS. Mic NOT phone-proven.
// r2026-12-13.481 (J-165): top Back too large — icon-only ImportantButton sm
//   (2.5rem) on select / setup / pre-chat gate. Mic untouched.
// r2026-12-13.482 (J-166): flagship profile density on select board (Animates research)
// r2026-12-13.483 (J-167): per-character session bridge statement on re-enter
// r2026-12-13.484 (J-168): stronger content-motion face floor + joy idle nudge
// r2026-12-13.485 (J-169): companion diary cards cadence in chat chrome
// r2026-12-13.486 (J-170): raw STT + caption↔voice sync + same-voice wait pin
// r2026-12-18.487: J-007 — one-finger orbit again on the WebGL canvas
// (`touch-action: none` on the hit target; pointer handlers on canvas).
// r2026-12-18.488 (J-173, LAST patch): lib/mic-utterance.ts unifies endpointer
// trails (1.8 s recorder / 1.5 s turn / 1.6 s PC). If phone still fails → 獨立重寫.
// J-174: voice I/O session rewrite (mic-stt-queue + voice-io-session + VAD utteranceStep).
// J-175: chat history = voice-in/out only (hide diary); clear on re-enter;
// selected-locale STT hint (yue→Worker zh); ChatGPT/Grok caption UX;
// barge = hard stop + continue-later (no duck / no auto-resume).
// r2026-12-19.492 (J-177): quiet-room STT is a normal turn (not barge
// continue-later); live caption stays until the user row is in history;
// reject iPhone /stt latin mash such as messitsxzaxs.
// r2026-12-19.493 (J-178): iPhone /stt asks Whisper `yue` (not `zh`); caption
// stays the returned words; abort overlapping partial uploads; weather uses IP
// if Safari GPS hangs; short rotating wait lines; unrelated chips leave yoga.
// r2026-12-19.494 (J-178): iPhone final /stt skips AAC decode/gain (record →
// transcribe → paint); ChatGPT/Grok: selected language, raw caption, one hop.
// r2026-12-20.495 (J-179): Joke / Chat / Learn / Recipe / Trip chips + local
// libraries with short/medium/long; canned chips answer from local banks;
// library.html lists every item in full.
// r2026-12-20.496 (J-180): one selected STT language. 廣東話 asks `yue` once
// with task transcribe; no auto/zh/en hop. Caption stays the raw transcript.
// r2026-12-20.497 (J-181): always-on session stays open across taps; a tap
// never closes iPhone capture. History stays voice-in/out; loading fillers
// stay off the log. Truncated `stop` clips are not uploaded.
// r2026-12-20.498 (J-182): keep PCM preroll so the first syllable is not wiped;
// gain from measured PCM peak (not analyser RMS); `partial:spoke` marks the
// trace instead of closing it; caption stays the raw STT string; yue replies
// that slip into Mandarin / text-only hearing are retried.
// r2026-12-20.499 (J-185): after mic / location / voice, character selection
// (not the chat room). Same character keeps chat history; a different
// character starts a fresh history box. Replaces J-175 wipe-on-every-enter.
// r2026-12-20.500 (J-184): talking-phase chip replies stay on the tapped
// button, in the selected language; weather no longer wears a news disclaimer;
// a new exercise chip starts its own lesson; AI fund/index headlines are junk.
// r2026-12-20.501 (J-186): the 25s model watchdog may paint the asset banner
// while a slow VRM is still revealing; once she is on stage the banner clears.
// A real load failure still keeps the banner.
// r2026-12-20.502 (J-187): iPhone poke SFX fires in the tap turn on the
// warmed overlay; diary writes, orb RAF and 250 ms status ticks slim on
// iPhone only. First Whisper partial, final caption, and STT language stay.
// r2026-12-20.503 (J-183): every current character is an adult 21+; chat
// answers fictional height/weight from the profile card, declines body-part
// sizes, and some companions keep a light secret. Book library uses titles
// plus original blurbs only.
// r2026-12-20.504 (J-188): chat send button shows an SVG send arrow again,
// not a literal question mark.
// r2026-12-20.505 (J-189): heard Cantonese captions restore the two owner
// Whisper Mandarin twists named in Bible rule 40; Mayu eye colour answers
// blue; favourite and commercial-song asks answer locally; waiting lines
// play preloaded MP3s; ambient holds off for the whole load instead of
// flickering.
// r2026-12-20.506 (J-184): talking-phase chips keep the tapped reply; Cantonese
// news is spoken as Cantonese; AI fund charts and hotel ads are not news;
// a late weather/news fetch cannot land on yoga; typed hello names the
// selected character. Japanese news reads the current NHK feed.
// r2026-12-20.507 (J-184): AI news searches real news verbs and excludes fund
// charts; topical filtering ignores `-exclude` terms; weather retries a failed
// fetch once; Traditional Chinese keeps measure-word 隻; Chinese names for
// commercial artists are refused locally with a library song offer.
// r2026-12-20.508 (J-191): heard Cantonese restore covers Whisper's paraphrase
// family for the two owner asks; eye colour, favourite star, and transliterated
// commercial-song asks answer locally even when the play verb is dropped;
// waiting MP3s warm real audio elements on desktop and ride the gesture-primed
// pooled element on iPhone, with session-scoped cuts and poke priority.
// r2026-12-20.509 (J-192): Cantonese news converts possessive 「原有的 / 所有的」
// to 嘅 while keeping 「有的」 (some) intact, so no written-Chinese 的 is left
// in the spoken body on live .507.
// r2026-12-21.510 (J-195): owner 2026-12-21 「Disable the background sound.
// Since it always lagged when the program lag.」 Background bed audio (ambient
// scene beds, backing band, piano, library/song-bed/stream loops) is OFF by
// default via `amoji.bgm-mute.v2`; while off no AudioContext, noise buffer,
// <audio> element or timer/RAF is created on load / chat / loading / character
// select, loading no longer holds/releases ambient, and Settings → Background
// sound is the explicit opt-in. Voice-out, poke SFX and loading MP3s untouched.
// r2026-12-21.511 (J-194): iPhone poke has one explicit fast-path model:
// pointerdown bounds-probe + VRM recoil + compositor CSS flinch (no skinned
// mesh raycast), pointerup commits via pre-decoded WebAudio buffer without
// four room-wide React state updates; PC keeps the legacy raycast path.
// r2026-12-21.512 (J-196): companion library complete in 廣東話 / 繁體中文 /
// 日本語 / English with short, medium and long content for every spoken
// category; library.html lists full text and the language coverage matrix.
// r2026-12-21.513 (J-198): iPhone mic two-stage close — speculative final STT
// at 500 ms quiet reused as the final upload, commit trail 1 800 → 1 200 ms,
// tap-to-close the open utterance, manual tap skips the 3D-model wait, trace
// reports `sttWait`; PC Web Speech untouched.
// r2026-12-21.514 (J-198 merge): Bible rule 49 commercial-song hard guard
// (shared policy module, prompt negative constraint, local/server intercept,
// stream and reply scrubbing) so no reply/TTS can offer a copyrighted
// commercial song or artist; heard Cantonese captions restore Whisper's
// Mandarin weather twist and general Mandarin wording to spoken Cantonese
// (rules 39/40).
// r2026-12-21.515 (J-199): iPhone STT/LLM seam — 16 kHz whisper upload,
// heard-transcript recovery (身高 / 量子力學 / duplicate clause), story
// continuation only inside a live story, weather place-question rejection +
// cached GPS fix across Safari permission lapses, stale-turn supersede.
// r2026-12-21.517 (J-197): Whisper repeating one real short CJK phrase 2–4
// times is collapsed to one copy and accepted (raw words kept, no Mandarin
// twist); true garbage loops still rejected. Miss hint is scoped to one
// failed turn (auto-clear + clear on capture/transcript/submit, character
// switch, history wipe, fresh mic tap). PCM gain is applied once at encode
// from the whole segment's raw peak instead of live from a quiet preroll,
// so speech no longer clips to peak:1.000 on the ScriptProcessor fallback.
// r2026-12-21.518 (J-201): owner selected 繁體中文 (or 廣東話) but captions,
// LLM replies, library/phase/loading/error UI copy still rendered Simplified.
// All zh UI STRINGS now pass through t() -> fitUiScript (OpenCC ST + HK usage);
// STT captions pass through preferSelectedScript (script only, never
// translating Cantonese); LLM prompts require Traditional and replies/streams
// pass through fitAssistantReply; local/library/failure/mic/phase labels are
// normalized at their public seams. en/ja untouched.
// r2026-12-21.519 (J-200): profile refusals are one plain line per language
// (「我唔想答呢個問題。」 / 「我不想回答這個問題。」 / 「この質問には答えたくありません。」 /
// 「I don’t want to answer that.」) — no twisted questions, no no-body excuses;
// eye colour and allowed fictional height/weight still answer directly.
// r2026-12-21.520 (J-203): 27 new painted backdrops (10 underwater, 4 pool,
// 13 Japanese school) registered in BACKGROUNDS with 4-language names and
// SCENE_LINES ambient banks; JPEGs live in public/backgrounds/.
// r2026-12-21.521 (J-204): phase chips audited across all 33 buttons × 4 languages
// (488 prompts). Local companion libraries rewritten warm, concrete and lively,
// robotic title-card leads and meta-disclaimers removed, topic banks wired for
// self-care/productivity tips, water/sky/animal science, dessert, bright piano,
// lively violin and friendship poems; sing/duet/jog/stretch/Jazz prompts route
// locally; Traditional Chinese and prompt assembly budget preserved.
// r2026-12-21.522 (J-205): PC middle-button mouse drag pans the chat camera
// immediately (translation at two-finger pan scale, no hold delay, no blank
// area required, middle-drag on the character mesh pans instead of poking);
// middle-click autoscroll/auxclick defaults are suppressed. Touch/pen gestures
// (one-finger orbit, two-finger pan+pinch) are unchanged.
// r2026-12-25.535 (J-214): smile / laugh / think MP3 emotion-express leads plus
// more recorded vocal expressions (chuckle, gasp, aww, sigh) per locale/gender,
// mood-to-expression policy with per-character cooldown + anti-repeat variety,
// and early preload of smile/laugh/think; no unvoiced text enters captions or
// history (J-211) and loading filler stays silent.
// r2026-12-25.535 (J-212): dual-lane LLM reply engine — FAST lane starts
// immediately with a lean prompt, 4-turn history, 160-token tail and 8s
// budget (first complete usable sentence streams/speaks); DEEP lane uses the
// full prompt/history/900-token tail and races in parallel on complex asks or
// as a 1.1s hedge on simple chat. First usable lane wins; once FAST has
// voiced/committed anything DEEP is aborted and can never overwrite. Keyed
// failure falls back once to the keyless race with full prompt. Static hosts
// with no production API skip the dead /api/chat probe on first send; plain
// chat skips live-context fetching. Prompt-size budget + safety guardrails
// (rule 49 commercial song, profile refusal, modality, Traditional script)
// preserved.
// r2026-12-25.536 (J-220): Mixkit moved its previews to /music/<id>/<id>.mp3;
// the old /music/preview/mixkit-<slug>-<id>.mp3 paths answer HTTP 403 (owner:
// 「Mixkit 封鎖咗原本嗰段 preview（403），改播內置嘅「Jay」。」). Catalog and
// vault URLs now use the current CDN path, and numbered listen rail rows play
// their own Mixkit track again instead of substituting the bundled "Jay" bed.
// r2026-12-26.537 (J-221): explicit songs/music were silent because the J-195
// ambient background-sound switch (default OFF) gated all library playback and
// zeroed clip gain; library songs/music, piano/duet/ditty performances are now
// foreground and always audible, while ambient scene beds stay OFF by default.
// Song/music button taps rotate through different tracks (never replay the
// previous song/music bed; one-recording voices sing a fresh live ditty).
// r2026-12-26.538 (J-222): reply wait gets a hard 12 s ceiling: the wait bar
// and pre-recorded loading-phase MP3s (which already cover 5-10 s) stop, the
// turn's in-flight lane/server requests are aborted, and the character speaks
// a localized "not working — ask again or ask a new question" line instead of
// loading forever. FAST/DEEP lane budgets and the simple-turn hedge are
// tightened inside the ceiling (7 s / 11 s / 0.7 s).
// r2026-12-26.539 (J-223): every demo phase chip rotates 10–20 paired
// question + answer variants and music/song chips rotate 10–20 tracks/ditties,
// never repeating consecutively and looping cleanly.
// r2026-12-26.540 (J-224): rule-16 location seam rewrite. Forecast horizons
// (「未來幾日」/「未來幾天」/「next few days」 etc.) are never extracted as a city;
// the Permissions API `granted` state overrides a stale tab deny flag and is
// read without a tap; cached places, Settings cities and a pre-warmed /select
// gate fix (amoji.place.fix.v1) are reused immediately in chat; a failed city
// geocode falls back to device/IP location; multi-day forecast asks answer from
// the 7-day Open-Meteo data instead of the 「我仲未知你喺邊」 refusal.
// r2026-12-26.541 (J-225): rule-16 iPhone mic close seam rewrite. The close cut
// now starts at the first confirmed quiet VAD frame (RECORDER_SETTLE_MS 500 →
// 100 = two quiet ticks) and provisional `/stt` partials stop the moment the
// utterance enters closing (no more partial racing the final upload through the
// tail); the always-on capture arms at chat entry without waiting for the 3D
// model (removing the invisible ~2.5 s `lead` from tap→close); the trace note
// now prints lead/talk/tail/sttRtt alongside sttWait so tap→close adds up.
// r2026-12-26.542 (J-226): a reply's spoken language follows its own script. A
// Japanese reply (kana present) in a Cantonese room is now spoken in Japanese
// with that character's Japanese identity (gTTS tl=ja / Edge ja-JP-NanamiNeural)
// instead of the Cantonese identity whose Edge voice 502s on kana and settles
// silently behind the J-213 voice lock; reply shaping keeps Japanese script
// intact. English/Cantonese replies in the same room are unchanged.
// r2026-12-26.543 (J-227): music-rail notice never lingers over the chat box —
// in-flow row below the rail (pointer-events-none container, dismiss × button
// only), 4s auto-dismiss timer cleaned up on change/unmount, cleared on bed
// play/stop/new tap; a 403 fallback still names the stand-in bed briefly when
// it actually plays.
// r2026-12-26.544 (J-228): "no reply / stays still / cannot detect my voice
// after around few reply / slow". VAD noise floor is frozen during her output
// and the echo guard (her speaker bleed no longer ratchets the speech bar to
// deafness after a few replies); echo guard restarts at the real audio start
// (`speechAudioStartSeq`); the idempotency guard only drops an IN-FLIGHT
// duplicate (a leftover unanswered row never swallows the next ask); every
// busy turn is superseded (no stale watchdog/free-lane leak while TTS plays);
// empty cleaned replies speak the honest failure line instead of silently
// retiring; close timeline resets per utterance; streamDraft repaint coalesced.
// r2026-12-28.545 (J-229): "All music and song not working. Buy it works before.
// Long time ago." Rule-16 tap-to-sound model: every music/song button (rail,
// demo phase chip, pick chip, typed/spoken ask, offered show) starts audio in
// the tap call stack (`beginShow` immediate + text-only intro row), never after
// `whenSpeechIdle(startBed)` 6–10 s later. On Apple touch local clips play via
// the native HTMLAudioElement synchronously (no await ac.resume/fetch/decode
// before play()); a same-origin element is never tapped into a suspended
// WebAudio graph; a failed external stream falls back to a bundled local clip
// on the next rung; halt drops the `src` attribute instead of `src=''`.
// r2026-12-29.546 (J-230): "let the character dance when listen music and sing
// when singing" + "Different song or music use different dance poses movements"
// + "Slow song use slow move. Fast song use fast moves." A music/listen rail
// row or demo "listen music" show no longer passes listenOnly=true (which armed
// `pendingBody = null`, leaving her static); listening now DANCES with the
// owner-selected dance clips (per-character dance pin → enabled dance rails/
// 採用 → J-004/J-031 picks) instead of the static `lib_C41` listen idle, which
// survives only as a last-resort fallback. Each distinct track/song id maps
// deterministically to a distinct owner clip inside its tempo bucket (same
// track → same move): slow/ballad tracks (<=95 BPM, e.g. Shenandoah 72 / Soave
// 80) use calm owner poses (Gentle sway/Tai chi/Sing/lib_C120) at timeScale
// 0.65–0.90; fast/upbeat tracks (Happy Birthday 100, jpop 128, uspop 112) use
// lively owner poses (Hip-hop/Party/Club dancers/IdleMixamoHappy) at timeScale
// 1.05–1.45. Owner Mixkit streams have no measured BPM: their style prior is
// used honestly (jpop 128, uspop 112). Singing plays the singing/owner sing
// motion with lip-sync for the whole song, including a live ditty; stopping
// the bed clears the move back to idle.
// r2026-12-29.547 (J-232): "Try to use two or three LLM to fix the loading slow
// problem" + "other LLM can help to think the loading phase and some for funny
// waiting phase and one for comforting phase and finally LLM give the answer".
// Staged multi-LLM waiting: while the main answer LLM runs its slower
// search/summarize/reply chain, three tiny role-specific calls (loading /
// funny / comforting, 28-token cap, 2.4 s deadline, staggered 0/250/500 ms)
// run in parallel and feed the active waiting phase via lib/waiting-llm.ts;
// missing or late roles seamlessly fall back to the pre-recorded waiting MP3
// clips. LLM lines speak live in the character's locked TTS voice on the
// serial queue and are cut the instant the real answer arrives; the in-flight
// filler calls abort on answer/turn end.
// r2026-12-29.548 (J-231): "The mic not working after few talking" —
// rule-16 liveness model for the always-on capture seam: each tick checks the
// AudioContext/analyser state (resumes an iOS suspended/interrupted graph, fails
// honestly after ~1 s so recovery restarts it), detects a muted MediaStreamTrack,
// and releases a latched echo bar after 700 ms of room tone while speaking is
// stale or silent; `analyser-suspended` is now a restartable `graph-interrupted`.
// r2026-12-30.549 (J-233): "seems every reply now, before reply my words, it
// will reply \"lets stop in here.\" ... during loading or before loading, it
// will reply a \"ha\" \"he\" sound ... Please no need that \"lets stop here\"
// and the loading voice \"ha\" is weird, as I said, you can use, \"let me
// think...\" \"let me search the web....\"" + owner clarification 2026-12-30:
// "As I said before. The loading phase should use pre record or use TTS direct
// read without llm" — this SUPERSEDES J-232's staged role-LLM waiting lines.
// Fix: the three role-LLM calls are removed from the reply wait (ChatPanel,
// waiting-phase, voice); loading speech is the fixed localized bank, played
// as the pre-recorded waiting MP3 clip when its baked Edge speaker matches
// the character's locked voice (J-213), otherwise directly TTS-read with the
// character's locked voicePin (same serial queue, captions muted, cut the
// instant the answer arrives). No filler LLM request fires during the wait.
// Waiting jobs can never take a reply interjection/laugh lead, every waiting
// line still passes sanitizeWaitingLlmLine (rejects stop/meta and bare
// "Ha"/"He"/"Hehe"/"Hmm"/"はあ" fillers), the Japanese "はあ……" short stub is
// a natural pause, and the main reply shape/sanity paths drop/reject leading
// stop/meta sentences and bare vocal fillers before they can be shown/spoken.
// r2026-12-30.550 (J-234): "and once it talks, I cannot stop her talking even I
// said anything, may be mic disable or something. as I said, normally I can
// stop her when I talk, and she will continue her words or reply for my new
// topic. you can learn the process from CHAT GPT or GROK CHAT. etc."
// Rule-16 full-duplex barge gate (`lib/barge-gate.ts`): the live barge bar is
// 1.35x her measured speaker bleed and CAPPED at 0.07 RMS (normal speech), so
// a J-228 per-sentence guard beat that sampled the owner's own voice can no
// longer latch 1.9x his voice and keep the mic deaf while she talks; the
// conservative 1.9x bar stays only for pre-upload echo attribution. On the
// backchannel/back-off row she hard-stops and continues her remaining words
// from interrupted-turn storage instead of only saying continue-later.
// r2026-12-30.551 (J-016): "1. girls voices too flat. 2. BGM too loud, make it
// less loud." + "the voice now sound like robot, any method to make it more
// emotion". Flat/robotic female delivery fix: Edge SSML contour amplitudes no
// longer shrink with female base pitch (`pitchRoom` starvation) — the contour
// window shifts instead of collapsing to flat, female voices get a modest 12%
// pitch / 1.4x rate swing lift, long comma-less clauses split on a real
// Intl.Segmenter word boundary (no mid-word cut), and device speechSynthesis
// gets a real two-half pitch/rate arc inside a widened 1.24 pitch window
// (female floors 1.16–1.18 had zero upward room under the old 1.18 ceiling).
// Speaker ids, voice lock (J-213) and script language (J-226) are untouched.
// r2026-12-30.553 (J-005): "No two voice buttons may play the same speaker" —
// owner (Pixel, Designer) 2026-12-05: "Delete the duplicate buttons." The
// picker/rail already omit a duplicate device speaker instead of annotating it;
// this build closes the remaining character-level collision: every Edge cast
// character owns a unique pitch/pace slot independent of timbre rotation (13×11
// = 143 female / 8×9 = 72 male), so 119 Japanese females (Nanami) and 56
// Japanese males (Keita) no longer wrap, and two characters can never collapse
// onto one signature after a held-back timbre substitution (HiuGaai → HiuMaan).
// r2026-12-30.554 (J-176): "I feel the app is getting slow and always jammed,
// and the character and background will suddenly freezed for few seconds,
// also the poke response should be immediately but now take few seconds to
// response the poke, the app may have too much program is running and jammed
// everything. please slim up and speed up everything."
// The old J-176 WIP was cut at .491; its poke/stage seams already shipped via
// J-187/J-194 (tap-turn poke SFX, warmed overlay impact, memo stage, iPhone
// fast path) and J-157 (phone decor off). Remaining slim delta: decorative
// canvases (EmotionOrb + SceneFX) paint near 30 fps instead of every display
// frame, and StatusPlate shares the J-187 iPhone status tick (1 s vs 250 ms).
// r2026-12-31.555 (J-022): owner (Pixel, Designer) answered the long-blocked
// streaming-music decision on 2026-12-31, verbatim: "use both A and B, give me
// a phase button in the chat room and let me select which one is better".
// Phase A (`stream`) opens a YouTube / YouTube Music / Spotify search in a new
// tab and honestly keeps the character still — cross-origin audio cannot feed
// createMediaElementSource/AnalyserNode. Phase B (`cors`, safe default) keeps
// the J-229/J-230 CORS-clear files with dance / lip-sync / sing. The choice is
// a persisted phase button above the chat music rail (`amoji.prefs.v1`).
// r2026-12-31.556 (J-235): owner (Pixel, Designer) asked on 2026-12-31 ~19:25
// HKT, verbatim: "make the reply faster using few LLM , one for long analysis
// final answer, one for fast tempory response, one for mid reply." Three
// explicit reply roles in `lib/reply-roles.ts`: FAST temporary (lean prompt,
// 4-turn history, 160-token cap, 4.5s budget — emits and speaks an early
// substantive interim reply), MID (mid prompt, 6-turn history, 300-token cap,
// 8s budget — useful everyday answer or interim update), DEEP final (rich
// prompt, 8-turn history, 900-token cap, 10s budget — long analysis that
// cleanly replaces the interim row/audio). The loading/waiting phase stays
// LLM-free (J-233 fixed clips/direct TTS); interim audio is cut before the
// final answer speaks and barge-in aborts all in-flight role requests (J-234);
// every role shares the character's locked voice (J-213/J-016) and script
// language (J-226).
// r2027-01-01.557 (J-236): owner (Pixel, Designer) asked on 2027-01-01,
// verbatim: "give each character a story setting, personality, characteristic,
// age, all from japan, all over age 19, city born , etc.  all kind of setting
// and make the LLM answer based on these settings.  make all of them positive
// thought and encouraging.  bring happeness to the user and caring".
// Every playable character now has a canonical Japanese, city-born, adult
// (20–32) story dossier in lib/character-settings.ts, injected with a positive
// caring tone directive into every LLM prompt lane (FAST/MID/DEEP/full and
// /api/chat). Ids, display names, J-213 voice locks and J-226 script language
// stay frozen; the J-183 adult card birthplaces are Japanese cities too.
export const APP_REVISION = 'r2027-01-01.557';

/** app identity, rendered on the splash screen and status plate */
export const APP_NAME = 'Amoji';
export const APP_TAGLINE = 'An emotional AI companion who laughs, sulks, and stays with you.';

