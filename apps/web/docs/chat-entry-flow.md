# Chat room entry talking order (Pixel)

## Enter chat

1. Short delay (`OPEN_CHEER_MS`) then one TTS line: optional name hello + **statement-only persona self-intro** (`voiceOpening`) — no stacked topic ask.
2. If the user stays silent, nothing else is scheduled by the open phase. The next unprompted line comes from the idle cadence (`lib/idle-cadence.ts`, owner 2026-11-30): a full-jitter draw inside **3–5 minutes**, widened while the user keeps ignoring her (cap 9 min). The first such quiet moment is the newcomer ability brief (`pickShowcaseOffer`) once per character; later moments are companion chatter / topic suggestions. No second timer may speak sooner than the 3-minute floor.

## Normal chat

- User-driven. Weather/news/story/fun facts run only when the user asks or picks a suggestion (live-tools on demand).
- Story, science/fun facts, and simple how-to / problem-help unlock longer reply budgets; idle chitchat stays short.
- If the user says they do not know what to talk about, she offers the same style of **2–3 topic menu** (no LLM required).

## Privacy (#296 / #301)

- `buildMemoryBlock` + `privacy-recall.ts`: no proactive memory; full recall only after an explicit request.

## Sing / dance

- Moves and procedural / library clips today (`music.ts`, `performance-clips`).
- **Follow-up:** legal streaming or embed URLs via `resolveStreamPlaylist()` — prefer over bundling audio in the app.
