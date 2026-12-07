// Music / song ask routing — random autoplay by default; selection UI only
// when the user explicitly asks to choose / list / pick.
// Catalog: Mixkit stream beds (music-catalog) + local performance clips.

import {
  detectMusicStyle,
  STREAM_TRACKS,
  tracksForStyle,
  type MusicStyleId,
  type StreamTrack,
} from './music-catalog';
import {
  PERFORMANCE_CLIPS,
  type PerformanceClip,
  type PerformanceKind,
  type SingVoice,
} from './performance-clips';
import { ownerListenStreamPool, ownerSongClipIds } from './owner-perf-picks';
import { isPlayablePerformanceClip } from './music-allowlist-config';
import { curatedTracksForStyle } from './music-stream-bed';
import type { MusicTrack } from './music-stream-providers';

export type MusicAskMode = 'random' | 'select' | 'none';
export type MusicAskKind = 'music' | 'song' | 'dance';

export interface MusicAskIntent {
  mode: MusicAskMode;
  kind: MusicAskKind;
  /** Named genre when the user asked for one (jazz / lofi / chill…). */
  style?: MusicStyleId;
  matched: boolean;
  /** Vocal clip under calm idle — no sing VRMA (demo「聽歌」path). */
  listenOnly?: boolean;
}

export interface MusicPickOption {
  id: string;
  title: string;
  /** Genre label for speech / chips (style id or clip.style). */
  genre: string;
  kind: PerformanceKind;
  source: 'stream' | 'clip';
  /** Stream track id when source is stream. */
  streamId?: string;
  /** Local performance clip id when source is clip. */
  clipId?: string;
  styleHint?: MusicStyleId | string;
  /** BGM only — calm idle, no dance VRMA until the user asks to dance. */
  listenOnly?: boolean;
}

const SELECT_RE =
  /\b(?:let\s+me\s+(?:choose|pick|select)|(?:i\s+)?want\s+to\s+(?:choose|pick|select)|(?:you\s+)?(?:choose|pick|select)\s+(?:a\s+)?(?:song|track|tune|genre)|what\s+(?:\w+\s+){0,3}(?:songs?|tracks?|tunes?|music|genres?)\s+(?:do\s+you\s+have|have\s+you|can\s+you)|(?:list|show(?:\s+me)?)\s+(?:the\s+)?(?:songs?|tracks?|tunes?|playlist|genres?|music)|pick\s+(?:one|a\s+song|a\s+track)|which\s+(?:song|track|tune))\b|選歌|选歌|揀歌|拣歌|選曲|选曲|選一首|选一首|讓我選|让我选|俾我揀|给我选|有咩歌|有什么歌|有哪些歌|列(?:一列|出)?(?:歌|曲)|曲を選|曲をえら|どれにする|なにがある|何がある|ジャンルを選|プレイリスト/i;

const SING_RE =
  /(唱歌|唱首歌|唱首歌仔|唱隻歌|唱只歌|唱支歌|唱一首|唱番首|唱番隻|唱k|一齊唱|一齐唱|唱吓|唱吓歌|唱啊|唱啦|唱個|唱个|\bsing(?:ing)?\b|\bkaraoke\b|カラオケ|歌を歌|うたって)/i;

/**
 * Owner 2026-12-07: 聽歌 / 播歌 is LISTENING, not singing. It used to fall
 * through to `kind: 'song'` (lip-sync to the vocal bed). The listen-music
 * motion (lib_C41) and a real catalogue track are the new contract.
 */
const LISTEN_SONG_RE =
  /\b(?:listen\s+to\s+(?:a\s+)?song|hear\s+(?:a\s+)?song)\b|聽歌|听歌|聽首歌|听首歌|聽首曲|听首曲|播歌|播隻歌|播只歌|播首歌俾我聽|放首歌俾我聽|歌を聴|曲を聴/i;

const DANCE_RE =
  /(跳舞|舞蹈|跳隻舞|跳只舞|跳個舞|跳个舞|跳支舞|跳番隻舞|跳返隻舞|跳番支舞|跳下舞|跳吓舞|跳陣舞|跳阵舞|舞一段|\bdanc(?:e|ing)\b|ダンス|踊って|踊ろう)/i;

/**
 * Explicit "I only want the audio" request. This is the ONE remaining way to
 * keep the calm listen-only idle (no dance / no sing VRMA). Ordinary
 * 「聽音樂」/「聽歌」 asks now perform, per the owner's 2026-11-23 report.
 */
const LISTEN_ONLY_RE =
  /(?:\b(?:just|only)\s+listen\b|\blisten\s+only\b|\bno\s+dancing\b|\bdo\s*n[o']?t\s+dance\b|\bdon'?t\s+move\b|\bno\s+moves?\b|唔好跳|唔使跳|唔好郁|唔好动|淨係聽|净係听|只想聽|只想听|不要跳|不用跳|不用动|踊らないで|動かないで)/i;

const MUSIC_RE =
  /\b(?:play\s+(?:(?:some|a)\s+)?(?:music|song|track|tune)|put\s+on\s+(?:(?:some|a)\s+)?(?:music|song|track|tune)|play\s+(?:something|a\s+(?:song|track|tune))|listen\s+to\s+(?:(?:some|a)\s+)?(?:music|song)|(?:some\s+)?music\s+please)\b|播歌|播隻歌|播只歌|播首歌|播啲音樂|播啲歌|播點音樂|播点音乐|播音樂|播音乐|放音樂|放音乐|放首歌|播首|放首|來首|来首|播点|放点|音楽をかけ|音楽かけて|曲をかけ|聴かせて/i;

const YUE_GENRE_MUSIC_ASK_RE =
  /(?:有冇|有无|有咩|喂|餵)(?:.{0,16})?(?:音樂|音乐|歌|曲)|(?:有冇|有无).{0,12}(?:hip\s*[- ]?hop|hiphop|嘻哈|黑泡)/i;

const MUSIC_PLAY_CHALLENGE_RE =
  /你唔係可以播音樂|你不是可以播音乐|可以播音樂㗎|可以播音乐吗|你不是能放音乐|唔係話可以播歌/i;

function askKind(text: string): MusicAskKind {
  if (SING_RE.test(text)) return 'song';
  if (DANCE_RE.test(text)) return 'dance';
  // "choose a song" / "what songs" without the verb "sing"
  if (/\bsongs?\b|唱歌|首歌|の曲|歌を/i.test(text) && !/\bmusic\b|音樂|音乐|音楽/i.test(text)) {
    return 'song';
  }
  return 'music';
}

/**
 * Classify a user line for music/sing/dance.
 * - random: generic play / sing / genre play → autoplay a pick
 * - select: explicit choose / list / what songs → offer names (no forced picker otherwise)
 * - none: not a music ask
 */
export function resolveMusicAsk(text: string): MusicAskIntent {
  const t = text.trim();
  if (!t) return { mode: 'none', kind: 'music', matched: false };

  const style = detectMusicStyle(t);
  const wantsSelect = SELECT_RE.test(t);
  const wantsListenSong = LISTEN_SONG_RE.test(t) && !SING_RE.test(t);
  const wantsSing = SING_RE.test(t);
  const wantsDance = DANCE_RE.test(t);
  const wantsMusic = MUSIC_RE.test(t);
  // "play jazz" / "put on lofi" — play verb + named genre, even when the
  // noun is the style word rather than "music/song".
  const playVerb =
    /\b(?:play|put\s+on|listen\s+to)\b|播|放|來首|来首|かけ|聴かせ/i.test(t);
  const yueGenreMusic = YUE_GENRE_MUSIC_ASK_RE.test(t);
  const musicChallenge = MUSIC_PLAY_CHALLENGE_RE.test(t);
  const genrePlay = !!(style && (playVerb || yueGenreMusic));

  // Explicit select/list — SELECT_RE is already music/song oriented
  // (choose a song, 選一首, playlist, what tracks…).
  if (wantsSelect) {
    return { mode: 'select', kind: askKind(t), style, matched: true };
  }

  // Explicit "audio only" ask keeps the calm listen-only idle reachable; it is
  // simply no longer the DEFAULT for music asks. Decided BEFORE the motion
  // verbs because negations ("no dancing", 唔好跳) contain the motion word.
  if (LISTEN_ONLY_RE.test(t) && (wantsListenSong || wantsMusic || wantsDance || genrePlay || yueGenreMusic)) {
    return {
      mode: 'random',
      kind: wantsListenSong ? 'song' : 'music',
      style,
      matched: true,
      listenOnly: true,
    };
  }

  if (wantsListenSong) {
    // Owner 2026-12-07: 聽歌 / 播歌 is listening, NOT singing. Play a real
    // catalogue track with the listen-music motion (lib_C41); never request
    // the Sing clip. This supersedes the 2026-11-23 lip-sync default.
    return { mode: 'random', kind: 'music', style, matched: true };
  }

  if (wantsSing || wantsDance || wantsMusic || genrePlay || yueGenreMusic) {
    return {
      mode: 'random',
      kind: wantsSing ? 'song' : wantsDance ? 'dance' : 'music',
      style,
      matched: true,
    };
  }

  if (musicChallenge && (wantsMusic || style)) {
    return {
      mode: 'random',
      kind: 'music',
      style,
      matched: true,
    };
  }

  return { mode: 'none', kind: 'music', style, matched: false };
}

export function musicAskStyleWithContext(text: string, priorUser?: string): MusicStyleId | undefined {
  return detectMusicStyle(text) ?? (priorUser?.trim() ? detectMusicStyle(priorUser) : undefined);
}

export function musicAskHandledByApp(text: string): boolean {
  return resolveMusicAsk(text).matched;
}

function styleLabel(style: string): string {
  return style.replace(/[-_]/g, ' ').trim() || 'music';
}

function streamOption(track: StreamTrack, listenOnly = false): MusicPickOption {
  return {
    id: `stream:${track.id}`,
    title: track.title,
    genre: styleLabel(track.style),
    kind: 'dance',
    source: 'stream',
    streamId: track.id,
    styleHint: track.style,
    listenOnly,
  };
}

/**
 * A keyless curated Jamendo row as a chip. `streamId` is the track's own
 * `jamendo:<id>` so `resolveStreamBed()` can find it again on tap.
 */
function curatedOption(track: MusicTrack): MusicPickOption {
  return {
    id: `stream:${track.id}`,
    title: track.title ?? track.artist ?? 'Jamendo track',
    genre: styleLabel(track.mood ?? 'music'),
    kind: 'dance',
    source: 'stream',
    streamId: track.id,
  };
}

function clipOption(clip: PerformanceClip): MusicPickOption {
  return {
    id: clip.id,
    title: clip.labels.en,
    genre: styleLabel(clip.style),
    kind: clip.kind,
    source: 'clip',
    clipId: clip.id,
    styleHint: clip.style,
  };
}

function rotate<T>(items: readonly T[], seed: number): T[] {
  if (!items.length) return [];
  const start = Math.abs(seed) % items.length;
  return [...items.slice(start), ...items.slice(0, start)];
}

/**
 * Named options for the selection sheet / spoken list.
 * Music/dance → royalty-free stream catalog (short free beds).
 * Song → gendered local CC0 vocal clips.
 * Genre filter when `style` is set; otherwise a mixed handful.
 */
export function listMusicPickOptions(opts: {
  kind: MusicAskKind;
  style?: MusicStyleId;
  count?: number;
  gender?: SingVoice;
  seed?: number;
}): MusicPickOption[] {
  const count = Math.max(2, Math.min(opts.count ?? 3, 5));
  const seed = opts.seed ?? 0;

  if (opts.kind === 'song') {
    const pinned = ownerSongClipIds();
    let pool = PERFORMANCE_CLIPS.filter(
      (c) => c.kind === 'song' && c.durationMs >= 8_000 && isPlayablePerformanceClip(c.id, 'song'),
    );
    if (pinned.length) {
      const order = pinned
        .map((id) => pool.find((c) => c.id === id))
        .filter((c): c is PerformanceClip => !!c);
      if (order.length) pool = [...order, ...pool.filter((c) => !pinned.includes(c.id))];
    }
    if (opts.gender === 'female' || opts.gender === 'male') {
      const voiced = pool.filter((c) => c.voice === opts.gender);
      if (voiced.length) pool = voiced;
    }
    if (opts.style) {
      const needle = opts.style.toLowerCase();
      const styled = pool.filter(
        (c) =>
          c.style.toLowerCase().includes(needle) ||
          (needle === 'chill' && /chill|soft|ballad|lofi/i.test(c.style)) ||
          (needle === 'ballad' && /ballad|soft|chill/i.test(c.style)) ||
          (needle === 'pop' && /pop|cheer|cute/i.test(c.style)) ||
          (needle === 'cute' && /cute|cheer/i.test(c.style)),
      );
      if (styled.length) pool = styled;
    }
    return rotate(pool, seed).slice(0, count).map(clipOption);
  }

  const ownerPool = ownerListenStreamPool(opts.style);
  const pool =
    ownerPool.length > 0
      ? ownerPool
      : opts.style
        ? tracksForStyle(opts.style)
        : tracksForStyle('default');
  // The owner-pinned Mixkit pool cannot answer most genres (jazz, lofi,
  // hiphop, chill…). Offer the keyless curated catalog instead of telling the
  // user there is no list — it needs no key, no account and no network.
  if (!pool.length) {
    const curated = curatedTracksForStyle(opts.style, count).map(curatedOption);
    if (curated.length) return curated;
  }
  if (!opts.style) {
    const seen = new Set<string>();
    const diverse: StreamTrack[] = [];
    for (const t of rotate(pool, seed)) {
      if (seen.has(t.style)) continue;
      seen.add(t.style);
      diverse.push(t);
      if (diverse.length >= count) break;
    }
    if (diverse.length < count) {
      for (const t of rotate(pool, seed + 7)) {
        if (diverse.some((d) => d.id === t.id)) continue;
        diverse.push(t);
        if (diverse.length >= count) break;
      }
    }
    return diverse.map((t) => streamOption(t));
  }
  return rotate(pool, seed).slice(0, count).map((t) => streamOption(t));
}

/** Spoken menu of song names / genres — chips optional alongside. */
export function musicSelectOfferLine(lang: string, options: MusicPickOption[]): string {
  const parts = options.map((o) => `${o.title} (${o.genre})`);
  const L =
    lang === 'yue' || lang === 'zh' || lang === 'ja' || lang === 'en' ? lang : 'en';
  if (!parts.length) {
    if (L === 'yue') return '我而家未諗到歌——你講個風格我再播？';
    if (L === 'zh') return '我暂时没想到歌——你说个风格我再放？';
    if (L === 'ja') return 'いま思い浮かばないな——ジャンルを教えて？';
    return 'I do not have a list handy — tell me a genre?';
  }
  if (parts.length === 1) {
    if (L === 'yue') return `得！不如聽「${parts[0]}」？`;
    if (L === 'zh') return `好！要不要听「${parts[0]}」？`;
    if (L === 'ja') return `じゃあ「${parts[0]}」どう？`;
    return `How about "${parts[0]}"?`;
  }
  const head = parts.slice(0, -1).join('、');
  const last = parts[parts.length - 1]!;
  if (L === 'yue') return `得！你揀啦——${head}，定「${last}」？`;
  if (L === 'zh') return `好！你来选——${head}，还是「${last}」？`;
  if (L === 'ja') return `うん、選んでね——${head}、それとも「${last}」？`;
  const enHead = parts.slice(0, -1).join(', ');
  return `Sure — pick one: ${enHead}, or ${last}.`;
}

/** Fresh rotation seed for random autoplay (not laugh-counter lockstep). */
export function randomMusicSeed(): number {
  return Math.floor(Math.random() * 10_000) + Date.now();
}

/** Map ask kind → beginShow performance kind. */
export function musicAskShowKind(kind: MusicAskKind): PerformanceKind {
  return kind === 'song' ? 'song' : 'dance';
}

/**
 * Historically every generic music ask played under a calm listen-only idle,
 * which is why 「聽音樂」/「聽歌」 never moved the body (owner report
 * 2026-11-23). The default is now "perform": an audible bed dances or
 * lip-syncs. The calm idle stays available, but only for an EXPLICIT request
 * ("just listen", "no dancing", 唔好跳, 只想聽), which `resolveMusicAsk` marks
 * with `listenOnly: true`. Call sites are unchanged.
 */
export function musicAskListenOnly(
  _kind: MusicAskKind,
  intent?: Pick<MusicAskIntent, 'listenOnly'>,
): boolean {
  return intent?.listenOnly === true;
}
