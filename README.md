# Amoji 🤖💜

**Emotion infrastructure between AI and humans.** One emotion engine, two products:

- **B2C — the companion app.** A cozy 3D AI companion (Juno, Nova, Blaze, Mochi, Kai, Luna) who chats in natural Cantonese (default), 中文, 日本語 or English — with emotional voice, lip-sync, facial & body expression, long-term memory, and daily check-ins. Made for iPhone first; runs in any browser today.
- **B2B — the robot face SDK** (`@amoji/robot-face`). The same emotion engine as a 3-line plug-in for humanoid robots (Unitree-style LED faces, Tesla-bot builds, DIY). Text/emotion in → animated face out.

**Live demo:** https://monmonmars.github.io/amoji-app/setup
**Robot-face demo:** https://monmonmars.github.io/amoji-app/robot-demo

---

## The companion app (B2C)

| Area | What it does |
|---|---|
| **Companions** | 6 characters × 8 scenes × 4 languages; each with its own personality in the LLM prompt |
| **Emotion** | 18 idle poses, VRMA clips, viseme lip-sync, facial + body expression — she feels what she says |
| **Voice** | **Free neural voices** (Edge TTS), one slot per companion per language — not one female voice and one male voice. English and 中文 spread across the live Edge list (Jenny, Sonia, Aria, Xiaoxiao, Xiaoyi, HsiaoChen, …). 廣東話 stays on `zh-HK` (HiuMaan / WanLung) because that is the whole free Cantonese catalog and `tl=yue` / `tl=yue-HK` are the same speaker; pitch and pace still differ per character. 日本語 is Nanami / Keita with the same per-character pitch and pace. If Edge is blocked, browser `speechSynthesis` keeps that pitch and pace. 🔊 toggle; tap-to-talk mic 🎙️ |
| **Memory** 🧠 | Device-private long-term memory — name, likes, job, pets, mood history; injected into her prompt; 🧠 button to forget |
| **Check-ins** ⏰ | Time-aware greeting, visit streak, follow-ups on yesterday's mood |
| **Brain** | Free keyless LLM by default (Pollinations), offline banter fallback, optional bring-your-own-key upgrade (Gemini / Groq / OpenRouter / Kimi) |
| **Live world** | Weather, local news, coarse or browser location, and web lookup — folded into her reply. No key required |
| **Interaction** | Poke her, drag to rotate, pinch to zoom |

Try it: *"my name is Simon, I like hiking"* — she remembers next session.

## The robot face SDK (B2B)

```ts
import { AmojiFace, UnitreeDriver } from '@amoji/robot-face';

const face = new AmojiFace({ driver: new UnitreeDriver('192.168.1.50') });
face.start();

face.say('你好！見到你真好！');  // text → emotion → face + speech hook
face.setEmotion('surprise', 1);  // or drive directly from your autonomy stack
```

- **Two display paths** — monitor/phone canvas, or LED-matrix face (size×size×3 RGB buffer per frame)
- **10 emotions** with blink, breathing idle, smooth easing
- **Drivers included** — `UnitreeDriver`, `HttpDriver` (any ESP32/Pi bridge), or bring-your-own (ROS / serial / WebSocket)
- Zero dependencies, MIT license — details in [`packages/robot-face/README.md`](packages/robot-face/README.md)

---

## Architecture

```
apps/web                     Next.js companion app (GitHub Pages static build)
  lib/emotion-core …         → packages/emotion-core: portable parametric emotion core
  lib/edge-tts.ts            free neural TTS client (Edge read-aloud, SSML prosody)
  lib/robot-face.ts          robot-face engine (web build of the SDK)
  app/api/chat/route.ts      LLM router for `pnpm dev` (free default, key upgrades, live facts)
  lib/live-tools.ts          weather, news, location, web search (browser + server)
server/backend               `@amoji/server` — production session API (not used by GitHub Pages)
server/amoji-proxy           optional Cloudflare worker for blocked Edge sockets / OpenAI speech
packages/emotion-core        emotion analysis + parametric expression mapping
packages/vrm-renderer        pure VRM frame mapper
packages/robot-face          @amoji/robot-face — the B2B SDK
```

All memory lives on the user's device (localStorage) — nothing is uploaded except the chat text sent to the LLM provider.

GitHub Pages stays that way. A Node host can also run the production API (`pnpm --filter @amoji/server start`, default `http://127.0.0.1:8787`). It stores an anonymous session, companion/wardrobe state, and chat turns in SQLite (`AMOJI_DB`, default `data/amoji.sqlite`) and speaks with Edge read-aloud (`POST /api/tts`). Chat uses the same keyed-provider then Pollinations then offline order as `/api/chat`. Set `NEXT_PUBLIC_AMOJI_API` to that origin only on a non-Pages build. Leave it unset for the static demo.

## Commands

```bash
npx pnpm@9 install     # pnpm only — npm heap-crashes on this dependency family
pnpm dev               # start the web app (http://localhost:3000/play)
pnpm test              # run all package tests
pnpm typecheck         # typecheck all packages
pnpm build             # production build of the web app
pnpm --filter @amoji/web build:app   # store bundle (no QA pages, no adult content)
```

### Store bundle vs. web build

`pnpm --filter @amoji/web build:app` sets `AMOJI_APP=1` and produces the payload
that goes inside the App Store / Play Store wrapper. It is the same static export
as GitHub Pages, minus the internal QA pages and with a hard content gate.

The QA pages (`catalog.html`, `decisions.html`, `gallery.html`, `voice-debug.html`)
live in `apps/web/dev-pages/`, **not** in `public/`. That is not cosmetic:
`next build` copies `public/` into `out/` verbatim and Next has no option to
exclude a file from that copy, so anything left in `public/` ships. `pnpm dev`
mirrors them into `public/` (`predev`) so `localhost:3000/catalog.html` still
works, and every build clears that mirror first (`prebuild`).

`scripts/check-store-bundle.mjs` then scans the whole `out/` tree and fails the
build on any adult-content token. CI builds and gates both modes on every push.
See [`docs/ASSETS.md`](docs/ASSETS.md) for the policy this enforces.

## Free voice (no key)

Default chain for English, 中文, 日本語, and 廣東話: **Edge TTS → browser `speechSynthesis`**. Yue stays on Edge `zh-HK` voices, then Web Speech. While a reply is still generating, chat shows an indeterminate thinking bar and Thinking pose (no spoken "um…" filler — it never matched reply TTS). `canto-tts-nano` is not in this repo, so that hop is skipped. Kokoro, MeloTTS, VoxCPM2, Chatterbox, CosyVoice, and Qwen3-TTS are not hosted here.

Chat text keeps its punctuation. The spoken string may drop mark-names (`hyphen`, `period`) and rewrite dashes. The bubble does not change.

**Local** (`pnpm dev`): leave `NEXT_PUBLIC_TTS_PROXY` empty. The browser opens the free Edge read-aloud socket. No API key. Edge playback is an audio element. On an iPhone, the hardware silent switch mutes Web Speech, so a working Edge socket or this HTTPS proxy is what stays audible when the switch is on.

**GitHub Pages** is a static export and has no voice server. The same socket is the default, so the workflow does not need a secret. If a network blocks `wss://speech.platform.bing.com`, deploy the free Cloudflare worker in [`server/amoji-proxy`](server/amoji-proxy/README.md) (Edge route has no key) and set the public URL:

1. Copy `apps/web/.env.example` to `apps/web/.env.local` and set `NEXT_PUBLIC_TTS_PROXY=https://<name>.workers.dev` for local builds, or
2. In the GitHub repo, add an Actions **variable** (not a secret) named `AMOJI_TTS_PROXY` with that URL. The Pages workflow bakes it in. Clearing the proxy field in Settings turns the socket back on for that browser.

`NEXT_PUBLIC_EDGE_TTS_TOKEN` is optional. The app and the worker already use the public read-aloud client token. Set it only if that published value changes. Do not commit OpenAI, Google, Azure, or Polly keys. Those paid clouds are optional later; OpenAI speech stays an opt-in key in Settings and is not the default voice.

### Manual check

1. **English**: Shino speaks as Jenny (`en-US-JennyNeural`). Switch to Shibu and test again: Sonia (`en-GB-SoniaNeural`), a different voice. Ethan is Ryan (`en-GB-RyanNeural`); the other male is Guy. Neural off: a browser English voice still speaks, higher or lower with the character.
2. **中文**: Shino is Xiaoxiao, Shibu is Xiaoyi. The two males are Yunjian and Yunxi. Offline, a Chinese browser voice still speaks when one is installed.
3. **廣東話**: Shino and Shibu both speak HiuMaan `zh-HK` at different pitches; the two males share WanLung the same way (`tl=yue` and `tl=yue-HK` are one speaker, so there is no second female button). Offline, a `zh-HK` browser voice speaks when installed. No canto-tts-nano download.
4. **日本語**: Nanami or Keita. The free list has one female and one male voice, so companions differ by pitch and pace. Then a `ja-JP` browser voice if Edge is blocked.
5. Send a line with punctuation (`你好。再講` or `Wait — really.`). The bubble still shows the marks. She does not say the words "period" or "hyphen".

## LLM keys (optional — the app works free out of the box)

Drop any of these into `apps/web/.env.local` to auto-upgrade reply quality:
`GEMINI_API_KEY` · `GROQ_API_KEY` · `OPENROUTER_API_KEY` · `GITHUB_TOKEN` (Models API) · `MOONSHOT_API_KEY`

No key → free keyless Pollinations with built-in offline banter fallback. Secret files are gitignored — never commit them.

## Live world (weather, news, location, search)

On by default. Before she answers a question like “what’s the weather here?”, “news near me”, or “who is Marie Curie?”, the chat runs a short lookup and gives her the facts. She still replies in her own voice and language — the raw feed never shows up in the bubble.

| Need | Source | Key |
|---|---|---|
| Weather | [Open-Meteo](https://open-meteo.com/) | none |
| “Here” | Browser location prompt, then a coarse IP estimate ([geojs.io](https://www.geojs.io/)) if you deny it or it times out | none |
| A named place (“weather in Osaka”) | Open-Meteo geocoding | none |
| Light local news | Google News RSS, kept to funny / odd / warm stories that mention her area. Grim headlines are dropped. Node (`/api/chat` and `server/backend`) reads the feed directly. The browser cannot: Google sends no CORS header | none |
| Latest / recent news, and the Pages fallback | [Wikipedia “In the news”](https://en.wikipedia.org/api/rest_v1/feed/featured/) (`/{lang}.wikipedia.org/api/rest_v1/feed/featured/YYYY/MM/DD`), plus Google’s top-stories RSS when the host can read it. Grim items are dropped | none |
| Browser bridge for News RSS | [rss2json](https://rss2json.com/) proxies Bing News / Google News RSS for the browser (the feeds send no CORS header). It is rate-limited and sometimes answers with a Cloudflare challenge; the lookup then degrades to Wikipedia + DuckDuckGo | none. Optional `RSS2JSON_API_KEY` raises the quota |
| Latest / recent news, and the Pages fallback | [Wikipedia “In the news”](https://en.wikipedia.org/api/rest_v1/feed/featured/) (`/{lang}.wikipedia.org/api/rest_v1/feed/featured/YYYY/MM/DD`), plus Google’s top-stories RSS when the host can read it. Grim items are dropped | none |
| Browser bridge for Google RSS | [rss2json](https://rss2json.com/) is still attempted. It currently answers many networks with a Cloudflare challenge, so the demo does not depend on it | none. Optional `RSS2JSON_API_KEY` does not bypass that challenge |
| Web lookup | Real web/news search in the browser: Bing News + Google News RSS via rss2json, Wikipedia, DuckDuckGo — keyless and CORS-open, with a query cache and a burst cap. She summarises the result in her own words instead of reading the page aloud. The optional `server/amoji-search-proxy` Worker (Cloudflare, free) runs the same search plus article extraction server-side and can hold a Brave key | none. No search key is ever copied into the bundle |
| Restaurants, cafes, parks, things to do | [Photon](https://photon.komoot.io/) (OpenStreetMap). Near you when location is allowed, otherwise the city you name, with a cuisine when you say one | none |
| Recipes | [TheMealDB](https://www.themealdb.com/api.php) search. The `1` in the URL is their published test key, not a secret. If a dish is missing, a short Wikipedia intro is the fallback | none |
| Hobbies, facts, light tutoring | Same Wikipedia + DuckDuckGo lane, planned only for teach / how-to / hobby asks | none |

Copy `apps/web/.env.example` to `apps/web/.env.local` only if you want to change this:

- `AMOJI_TOOLS=0` turns the lookup off on the Node server (`/api/chat`).
- `NEXT_PUBLIC_AMOJI_TOOLS=0` turns it off in the browser. Static GitHub Pages builds (`AMOJI_EXPORT=1`) only see `NEXT_PUBLIC_` values, and only the ones present at build time.
- `BRAVE_SEARCH_API_KEY` is server-only. It upgrades search for `pnpm dev` and any Node host. It is **not** inside the GitHub Pages bundle.
- `NEXT_PUBLIC_SEARCH_PROXY` points the static build at the optional `server/amoji-search-proxy` Worker (see its README). It is a URL, not a key. Leave it unset and the browser uses the keyless lane.
- `RSS2JSON_API_KEY` / `NEXT_PUBLIC_RSS2JSON_API_KEY` — same split. Optional, and not required for the demo. The public rss2json host often returns a Cloudflare challenge even with a key; Wikipedia in-the-news is what GitHub Pages actually uses.

Nothing in this table is a required secret. Weather and recent news work on the static demo with no key. Momoto / Mon only set a key to upgrade something optional:

- A model key (`GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `GITHUB_TOKEN`, or `MOONSHOT_API_KEY`) upgrades reply quality. With none, chat stays on keyless Pollinations.
- `BRAVE_SEARCH_API_KEY` (server only) upgrades “who is …?” style lookups on Node. It is not in the GitHub Pages bundle; the Pages build uses the keyless lane (or the optional search Worker).
- `RSS2JSON_API_KEY` does not restore Google headlines in the browser while rss2json is behind Cloudflare.
- `AMOJI_TOOLS=0` or `NEXT_PUBLIC_AMOJI_TOOLS=0` turns the lookup off. Leave both unset.
- `NEXT_PUBLIC_AMOJI_API` points a non-Pages build at `server/backend`. Pages leaves it unset. That API fills weather and headlines itself when the client did not send them (`AMOJI_TOOLS=0` turns that off too).

The browser asks for location only when the message needs “here” (weather, local news, “where am I”). “Latest news” does not ask. A precise fix is remembered for 30 minutes. If you deny it, she says the network estimate is rough and does not pretend it is GPS. Coordinates are used to call the weather service; the model only sees the place name and the short fact sheet.

GitHub Pages has no `/api/chat`. The same lookup runs in the browser there: Open-Meteo for weather, Wikipedia in-the-news for headlines, and the keyless Bing/Google News + Wikipedia + DuckDuckGo lane for web lookups. A server-only Brave key does nothing on Pages; point `NEXT_PUBLIC_SEARCH_PROXY` at the optional Worker if you want a server-side key and article extraction.

### Manual check

1. `pnpm dev`, open the companion, ask “what’s the weather here?”, and allow location. The reply should mention a temperature and the area, in her language, with no JSON.
2. Deny location and ask again. She should still answer from a coarse network place and say it is approximate.
3. Ask “news near me”. A light or funny local story when the host can read Google News; otherwise a recent Wikipedia headline. Spoken, not a crime bulletin, not a JSON dump.
4. Ask “what’s the latest news?”. A current headline, no location prompt. Ask “who is Marie Curie?”. A short live fact.
5. Ask “how are you?”. No location prompt; normal chat.
6. Ask “best ramen in Osaka” or “restaurants near me”. She names real places in a sentence, not a raw list.
7. Ask “how do I make tomato soup?”. A short cook-along with numbered steps.
8. Ask “teach me basic guitar”. A plain explanation from a live source, still in her voice.
9. Optional: set `BRAVE_SEARCH_API_KEY` and ask something current that Wikipedia may not rank first.

## Asset policy

Only assets with an entry in `apps/web/public/models/ASSET_MANIFEST.md` may ship; CI enforces this.

Modular head/body swap (female demo wardrobe) loads `apps/web/public/models/modular/<ID>/<ID>_head.glb` and `_body.glb` when those files are present. When they are not, a cloth change reloads the outfit's full want-list VRM so the visible body still updates. Head is identity (name and voice); the head mesh is not rescaled. Copy the existing GLBs from `D:\Blender\projects\mon-character\free-library\modular\` — see `apps/web/public/models/modular/README.md`. Do not re-split them.

---

*Built with 🤖 for Master Simon · Amoji — connection between AI and human.*
