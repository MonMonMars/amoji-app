/**
 * J-022 — one explicit model for the two music routes the owner asked to
 * compare.
 *
 * Owner decision (Pixel, Designer, 2026-12-31, verbatim):
 *   "use both A and B, give me a phase button in the chat room and let me
 *    select which one is better"
 *
 * Phase A — `stream` (cross-origin streaming platforms: YouTube / YouTube
 * Music / Spotify). A static GitHub Pages app has no server and no API key,
 * and cross-origin players cannot be routed through
 * `createMediaElementSource` → `AnalyserNode` (the J-022 analysis recorded in
 * `docs/MUSIC_STREAMING.md`). The honest best available route is therefore a
 * search-and-open handoff: the app builds the platform search URL, opens it on
 * a tap, and keeps the character still — no dance, no lip-sync, no singing,
 * and no local/CORS bed pretending to be the stream.
 *
 * Phase B — `cors` (the existing J-229/J-230 route): bundled CC0 files and
 * CORS-clear royalty-free streams play inside the app, so the character can
 * dance, lip-sync and sing. This is the default so existing behaviour is safe.
 *
 * Pure module: no DOM, no pref storage, no imports — safe in tests and in the
 * static export.
 */

export type MusicPhase = 'stream' | 'cors';

export const MUSIC_PHASES: readonly MusicPhase[] = ['cors', 'stream'];

/** Safe existing behaviour stays the default until the owner chooses A or B. */
export const DEFAULT_MUSIC_PHASE: MusicPhase = 'cors';

export type MusicRequestKind = 'music' | 'song' | 'dance';

export interface MusicPhaseSpec {
  id: MusicPhase;
  /** The owner's label: Option A = streaming, Option B = CORS files. */
  letter: 'A' | 'B';
  route: 'stream' | 'cors';
  /** Whether the character may dance / lip-sync / sing to this route's audio. */
  allowMotion: boolean;
  /** Whether bundled / CORS-readable audio may play inside the app. */
  allowLocalAudio: boolean;
  /** Cross-origin platform players cannot feed the WebAudio analyser. */
  analyserReadable: boolean;
  /** This route hands playback to an external streaming player. */
  streaming: boolean;
}

export const MUSIC_PHASE_SPECS: Record<MusicPhase, MusicPhaseSpec> = {
  stream: {
    id: 'stream',
    letter: 'A',
    route: 'stream',
    allowMotion: false,
    allowLocalAudio: false,
    analyserReadable: false,
    streaming: true,
  },
  cors: {
    id: 'cors',
    letter: 'B',
    route: 'cors',
    allowMotion: true,
    allowLocalAudio: true,
    analyserReadable: true,
    streaming: false,
  },
};

export function normalizeMusicPhase(value: unknown): MusicPhase {
  return value === 'stream' || value === 'cors' ? value : DEFAULT_MUSIC_PHASE;
}

export function otherMusicPhase(phase: unknown): MusicPhase {
  return normalizeMusicPhase(phase) === 'cors' ? 'stream' : 'cors';
}

export function musicPhaseSpec(phase: unknown): MusicPhaseSpec {
  return MUSIC_PHASE_SPECS[normalizeMusicPhase(phase)];
}

export interface MusicPhasePlan {
  phase: MusicPhase;
  kind: MusicRequestKind;
  route: 'stream' | 'cors';
  allowMotion: boolean;
  allowLocalAudio: boolean;
  /** A streaming search query should be prepared/opened for this request. */
  openExternal: boolean;
  /** A direct tap may open the primary streaming search tab synchronously. */
  openOnTap: boolean;
}

/**
 * Deterministic route decision for a music request under the selected phase.
 * Phase B keeps the existing in-app CORS path (motion allowed); Phase A never
 * starts local/CORS audio and never arms dance / lip-sync / sing.
 */
export function planMusicPhase(phase: unknown, kind: MusicRequestKind = 'music'): MusicPhasePlan {
  const id = normalizeMusicPhase(phase);
  const spec = MUSIC_PHASE_SPECS[id];
  if (spec.route === 'cors') {
    return {
      phase: id,
      kind,
      route: 'cors',
      allowMotion: true,
      allowLocalAudio: true,
      openExternal: false,
      openOnTap: false,
    };
  }
  // An explicit dance ask in Phase A has no playable stream to dance to, and
  // a cross-origin player can never be analysed — say so instead of opening a
  // generic YouTube search for "dance for me".
  const openExternal = kind !== 'dance';
  return {
    phase: id,
    kind,
    route: 'stream',
    allowMotion: false,
    allowLocalAudio: false,
    openExternal,
    openOnTap: openExternal,
  };
}

export type StreamingTargetId = 'youtube' | 'youtube-music' | 'spotify';

export interface StreamingTarget {
  id: StreamingTargetId;
  label: string;
  url: string;
}

export const STREAMING_QUERY_MAX = 120;

/** Trim / collapse whitespace and bound a streaming search query. */
export function normalizeStreamQuery(raw: string | null | undefined): string {
  return String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, STREAMING_QUERY_MAX);
}

export function youtubeSearchUrl(query: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(normalizeStreamQuery(query))}`;
}

export function youtubeMusicSearchUrl(query: string): string {
  return `https://music.youtube.com/search?q=${encodeURIComponent(normalizeStreamQuery(query))}`;
}

export function spotifySearchUrl(query: string): string {
  return `https://open.spotify.com/search/${encodeURIComponent(normalizeStreamQuery(query))}`;
}

/**
 * Honest streaming handoff targets — public search pages only, no scraping,
 * no private manifests, no fake in-app playback. Empty query → no targets.
 */
export function streamingTargetsFor(query: string): StreamingTarget[] {
  const q = normalizeStreamQuery(query);
  if (!q) return [];
  return [
    { id: 'youtube', label: 'YouTube', url: youtubeSearchUrl(q) },
    { id: 'youtube-music', label: 'YouTube Music', url: youtubeMusicSearchUrl(q) },
    { id: 'spotify', label: 'Spotify', url: spotifySearchUrl(q) },
  ];
}

export function primaryStreamingTarget(query: string): StreamingTarget | null {
  return streamingTargetsFor(query)[0] ?? null;
}

const LEADING_COMMAND =
  /^(?:(?:please|pls|can you|could you|would you)\s+)*(?:play|put\s+on|listen\s+to|hear|sing|turn\s+on)\s+/i;
const LEADING_CJK_COMMAND =
  /^(?:請|请|唔該|帮我|幫我|我想|想)?\s*(?:播|放|聽|听|唱|來|来)(?:一)?(?:首|隻|只|支|段|啲|点|點|些)?\s*/u;
const TRAILING_POLITE = /(?:\s+(?:for me|for us|please|pls|now|to listen|to hear))+\s*$/i;
const TRAILING_CJK_POLITE = /(?:俾我聽|俾我听|聽吓|听吓|聽下|听下|啦|呀|吧|呢|嘛|好嗎|好吗|お願いします|おねがいします)[\s。.!！?？]*$/u;
const LEADING_MEASURE = /^(?:首|隻|只|支|段|啲|點|点|些)\s*/u;

const GENERIC_LATIN = new Set([
  'a', 'an', 'the', 'some', 'music', 'song', 'songs', 'tune', 'tunes', 'track', 'tracks',
  'for', 'me', 'us', 'to', 'listen', 'hear', 'now', 'please', 'pls', 'play', 'playing', 'sing',
]);
const GENERIC_CJK = new Set(
  '音樂音乐歌歌曲首隻只支段啲點点些慢快輕轻流行純纯聽听播放唱俾我吓嚇下啦呀吧呢嘛好嗎吗一個个的來来',
);

function isGenericMusicAsk(query: string): boolean {
  if (!query) return true;
  const latin = query.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  if (latin.some((w) => !GENERIC_LATIN.has(w))) return false;
  for (const ch of query) {
    if (/[a-z0-9\s\p{P}\p{S}]/iu.test(ch)) continue;
    if (GENERIC_CJK.has(ch)) continue;
    return false;
  }
  return true;
}

/**
 * Turn an owner ask ("play Michael Jackson", 「唱首慢歌俾我聽」, a rail row
 * title) into a stable streaming search query. Generic asks fall back to the
 * detected style (if any), then to `music`.
 */
export function streamQueryFromAsk(raw: string, fallbackStyle?: string | null): string {
  let q = normalizeStreamQuery(raw);
  q = q.replace(LEADING_COMMAND, '').trim();
  q = q.replace(LEADING_CJK_COMMAND, '').trim();
  q = q.replace(TRAILING_POLITE, '').trim();
  q = q.replace(TRAILING_CJK_POLITE, '').trim();
  q = q.replace(/^(?:some|a|an|the)\s+/i, '').trim();
  q = q.replace(LEADING_MEASURE, '').trim();
  q = q.replace(/^[「『"'（(]+|[」』"'）)]+$/g, '').trim();
  q = normalizeStreamQuery(q);
  const fallback = normalizeStreamQuery(fallbackStyle ?? '');
  if (!q || isGenericMusicAsk(q)) return fallback || 'music';
  return q;
}
