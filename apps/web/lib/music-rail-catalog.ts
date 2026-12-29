// Owner-curated music rail — ONE catalogue, HIS order, HIS numbers.
//
// Owner 2026-12-07: "please show a list of song buttons, music button at the
// chat room like poke voice, give each of the song or music a number, we
// decide which one to use or delete. Put all of them in the chat room."
//
// Sources (never invented here):
//   • songs she sings   → data/owner-perf-selection.json `songClipIds`
//                         (the 3 採用 rows of the 2026-11-18 owner export)
//   • music (listen)    → data/owner-perf-selection.json `listenMvCodes`
//                         (the 4 owner Mixkit codes)
//   • dance moves       → the owner's J-004 nine picks and the J-031 rail
//                         keepers, deduped in the order he named them
//
// Numbers are assigned in exactly that order: 1–3 sing, 4–7 listen, 8–18
// dance. `OWNER_DANCE_CLIP_IDS` is the only hand-written list, and every id
// in it is cited in docs/OWNER_JOB_LEDGER.md (J-004 / J-031). No auto-
// generation, no popularity rotation, no extra songs.
//
// Native audio never reads a title from this file's *spoken* form: the chat
// intro asks `musicRailTitleForId()` so the words match a catalogue row.

import { idleByClipId } from './idle-library';
import { ALL_MV_VAULT_STREAM_TRACKS, streamTrackByOwnerCode } from './music-mv-registry';
import { ownerDancePinFor } from './owner-dance-picks';
import { ownerDanceBodyPrefs, ownerSingBodyPrefs } from './owner-perf-body';
import { ownerListenMvCodes, ownerSongClipIds } from './owner-perf-picks';
import { PERFORMANCE_CLIPS } from './performance-clips';
import { STYLE_BPM, trackBpmFor } from './performance-motion';

export type MusicRailKind = 'sing' | 'listen' | 'dance';
export type MusicMotion = 'sing' | 'listen' | 'dance';

export interface MusicRailEntry {
  /** Visible, stable number — starts at 1, contiguous. */
  n: number;
  kind: MusicRailKind;
  /** Clip id (sing/dance) or owner MV code (listen). */
  id: string;
  /** Truthful display title. Never a filename or a voice suffix. */
  title: string;
  /** Secondary line in the picker (style / group). */
  subtitle?: string;
  /** Body motion this entry must trigger. */
  motion: MusicMotion;
  source: 'clip' | 'stream';
  clipId?: string;
  streamId?: string;
  ownerCode?: string;
}

/**
 * The owner's dance picks, in the order he gave them.
 *
 * J-004 (2026-12-02, nine paths pasted one per message):
 *   C112 GentleSway, C113 DancingMedium, C114 DancingParty,
 *   C118 ClubDancer01, C119 ClubDancer02, C121 ThaiChiTake,
 *   C125→C197 ClubDancer04Back, Dance_Loop→C198.
 * J-031 (2026-12-05, his committed left-rail order) also keeps
 *   C111 DoTheRobot (#3), C158 Street (#8), C159 ShowOff (#9).
 *
 * C112 is first because it is the softest of the set; the default dance for
 * an unqualified 跳隻舞 is `lib_C113` (his rail chip #1, Hip-hop).
 */
export const OWNER_DANCE_CLIP_IDS: readonly string[] = [
  'lib_C112',
  'lib_C113',
  'lib_C114',
  'lib_C118',
  'lib_C119',
  'lib_C121',
  'lib_C197',
  'lib_C198',
  'lib_C111',
  'lib_C158',
  'lib_C159',
];

/** Display labels for the dance rows (UI only — never spoken as a song). */
const DANCE_LABELS: Readonly<Record<string, string>> = {
  lib_C111: 'Robot dance',
  lib_C112: 'Gentle sway',
  lib_C113: 'Hip-hop',
  lib_C114: 'Dance party',
  lib_C118: 'Club dancer 01',
  lib_C119: 'Club dancer 02',
  lib_C121: 'Tai chi',
  lib_C158: 'Street',
  lib_C159: 'Show off',
  lib_C197: 'Club dancer 04 (back)',
  lib_C198: 'Dance loop',
};

/**
 * One clip per activity. These are the ids the chat body actually requests:
 *   sing   → `Sing.vrma` (the dedicated singing motion)
 *   listen → his dance clip (J-230: listening to music makes her DANCE with
 *            the owner's selected dance moves; `lib_C41` is only a last-resort
 *            static listening fallback after the dance chain)
 *   dance  → `lib_C113` (owner rail chip #1, Hip-hop)
 */
export const MUSIC_MOTION_CLIPS: Readonly<Record<MusicMotion, string>> = {
  sing: 'Sing',
  listen: 'lib_C113',
  dance: 'lib_C113',
};

/** Ordered backups when the primary motion clip is not in the loaded library. */
export const MUSIC_MOTION_FALLBACKS: Readonly<Record<MusicMotion, readonly string[]>> = {
  sing: ['lib_C116', 'lib_C117', 'IdleMixamoHappy', 'Dance'],
  listen: ['lib_C113', 'lib_C112', 'Dance', 'lib_C41'],
  dance: ['lib_C114', 'lib_C61', 'lib_C03', 'Dance'],
};

/**
 * J-230 (owner 2026-12-29, verbatim):
 *   "Different song or music use different dance poses movements."
 *   "Slow song use slow move. Fast song use fast moves."
 *
 * Tempo model — honest about its inputs:
 *   - Bundled clips with a confidence-checked onset measurement use the real
 *     `MEASURED_BPM` value (`tempoSource: 'measured'`).
 *   - Owner Mixkit stream beds have NO measured BPM (remote audio never
 *     reaches WebAudio analysis). They use their catalogue `style` prior
 *     (`jpop` 128, `uspop` 112, `world` 100 → `'style-prior'`), the same
 *     `STYLE_BPM` table `performance-motion` already ships. This is a
 *     heuristic, never claimed as a measured tempo (documented in ledger).
 *   - Unknown/unlisted tracks fall back to 100 BPM (`'default'`).
 *
 * At or below 95 BPM is slow/calm (ballads, arias, lullabies, chill/lofi);
 * above 95 BPM is fast/upbeat. Slow tracks select ONLY calm owner-selected
 * dance bodies (Gentle Sway ~72 BPM, Tai Chi) and get a slowed mixer
 * `timeScale` (0.65–0.90); fast tracks select ONLY lively owner-selected
 * dance bodies and get a sped-up mixer `timeScale` (1.05–1.45). Within each
 * tempo bucket the clip is chosen deterministically from the track id, so
 * the same track always gets the same move and distinct catalog tracks get
 * distinct moves while the bucket has room.
 */
export type MotionTempo = 'slow' | 'fast';

/** Tracks at or below this BPM are slow/calm. */
export const SLOW_TEMPO_MAX_BPM = 95;

export function motionTempoForBpm(bpm: number): MotionTempo {
  return Number.isFinite(bpm) && bpm > 0 && bpm <= SLOW_TEMPO_MAX_BPM ? 'slow' : 'fast';
}

/**
 * Owner J-004/J-031 dance picks partitioned by authored energy. Together
 * these cover every id in `OWNER_DANCE_CLIP_IDS` exactly once. Slow is only
 * the calm poses (C112 GentleSway authored ~72, C121 TaiChiTake); every other
 * selected dance is the upbeat/energetic bucket (~100–132 BPM authored).
 */
export const OWNER_DANCE_SLOW_CLIP_IDS: readonly string[] = [
  'lib_C112', // Gentle sway — authored ~72 BPM
  'lib_C121', // Tai chi — calm martial flow
];

export const OWNER_DANCE_FAST_CLIP_IDS: readonly string[] = [
  'lib_C113', // Hip-hop
  'lib_C114', // Dance party
  'lib_C118', // Club dancer 01
  'lib_C119', // Club dancer 02
  'lib_C197', // Club dancer 04 (back)
  'lib_C198', // Dance loop
  'lib_C111', // Robot dance
  'lib_C158', // Street
  'lib_C159', // Show off
];

/**
 * Singing body buckets. HONEST LIMIT: the repo ships only ONE dedicated
 * singing VRMA (`Sing.vrma`). The owner's `sing` category also holds
 * `lib_C120` (curated rail #24 slow-arm dance, calm) and `IdleMixamoHappy`
 * (his committed 採用 sing body, cheerful). Slow songs rotate across the
 * calm pair (`Sing`, `lib_C120`); fast songs lead with his cheerful 採用
 * pose and keep `Sing` as the next clip. Lip-sync is driven by the song
 * audio independently of which body clip loops.
 */
export const OWNER_SING_SLOW_CLIP_IDS: readonly string[] = ['Sing', 'lib_C120'];
export const OWNER_SING_FAST_CLIP_IDS: readonly string[] = ['IdleMixamoHappy', 'Sing'];

/** Authored loop tempo of the owner body clips used for tempo-locked timeScale. */
const OWNER_CLIP_AUTHORED_BPM: Readonly<Record<string, number>> = {
  lib_C112: 72,
  lib_C121: 80,
  lib_C113: 100,
  lib_C114: 120,
  lib_C118: 124,
  lib_C119: 118,
  lib_C197: 118,
  lib_C198: 100,
  lib_C111: 100,
  lib_C158: 112,
  lib_C159: 132,
  lib_C120: 80,
  IdleMixamoHappy: 96,
  Sing: 90,
};

export interface MusicMotionOptions {
  /** Track or song id (`stream:MV069`, `sing-f-soave-long`, …). */
  trackId?: string | null;
  /** Catalogue style when the id alone does not carry one. */
  style?: string | null;
  /** Explicit BPM override when the caller already resolved tempo. */
  bpm?: number | null;
}

export interface MusicMotionMapping {
  preferred: string[];
  fallback: string[];
  /** Slow/calm vs fast/upbeat bucket actually used. */
  tempo: MotionTempo;
  bpm: number;
  bpmMeasured: boolean;
  tempoSource: 'measured' | 'style-prior' | 'override' | 'default';
  primaryClipId: string;
  /** Preferred-clip BPM yielding the tempo-locked `timeScale` at runtime. */
  preferredClipBpm: number;
  /** Mixer rate: slow tracks < 1, fast tracks > 1. */
  timeScale: number;
}

function resolveTrackStyle(trackId?: string | null, explicitStyle?: string | null): string {
  const given = explicitStyle?.trim();
  if (given) return given;
  const raw = (trackId ?? '').trim();
  if (!raw) return '';
  const clean = raw.replace(/^stream:/i, '');
  const clip = PERFORMANCE_CLIPS.find((c) => c.id === raw || c.id === clean);
  if (clip) return clip.style;
  const stream = streamTrackByOwnerCode(clean) ?? streamTrackByOwnerCode(raw);
  if (stream) return stream.style;
  return '';
}

function styleHasBpmPrior(style: string): boolean {
  const s = style.trim().toLowerCase();
  if (!s) return false;
  if (STYLE_BPM[s] != null) return true;
  return Object.keys(STYLE_BPM).some((k) => s.includes(k));
}

export function musicMotionTempoFor(
  trackId?: string | null,
  style?: string | null,
  bpmOverride?: number | null,
): {
  tempo: MotionTempo;
  bpm: number;
  bpmMeasured: boolean;
  tempoSource: 'measured' | 'style-prior' | 'override' | 'default';
  style: string;
} {
  const resolvedStyle = resolveTrackStyle(trackId, style);
  if (typeof bpmOverride === 'number' && Number.isFinite(bpmOverride) && bpmOverride > 0) {
    return {
      tempo: motionTempoForBpm(bpmOverride),
      bpm: bpmOverride,
      bpmMeasured: false,
      tempoSource: 'override',
      style: resolvedStyle,
    };
  }
  const cleanId = (trackId ?? '').trim().replace(/^stream:/i, '');
  const { bpm, measured } = trackBpmFor(resolvedStyle, cleanId || undefined);
  const tempoSource = measured
    ? 'measured'
    : styleHasBpmPrior(resolvedStyle)
      ? 'style-prior'
      : 'default';
  return {
    tempo: motionTempoForBpm(bpm),
    bpm,
    bpmMeasured: measured,
    tempoSource,
    style: resolvedStyle,
  };
}

function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/**
 * Stable per-track slot in the tempo bucket. Owner rail rows use their
 * catalogue ordinal (so the 4 owner listen rows and the owner songs are
 * guaranteed distinct while the bucket has room); any other catalog track
 * uses its catalog ordinal, then a stable hash.
 */
function trackMotionIndex(
  trackId: string | null | undefined,
  motion: MusicMotion,
  tempo: MotionTempo,
  poolLen: number,
): number | null {
  if (poolLen <= 0) return null;
  const raw = (trackId ?? '').trim();
  if (!raw) return null;
  const clean = raw.replace(/^stream:/i, '');
  const upper = clean.toUpperCase();
  if (motion === 'sing') {
    const owner = ownerSongClipIds();
    if (owner.includes(clean) || owner.includes(raw)) {
      const sameTempo = owner.filter((id) => musicMotionTempoFor(id).tempo === tempo);
      const idx = sameTempo.indexOf(clean);
      if (idx >= 0) return idx % poolLen;
    }
    const songs = PERFORMANCE_CLIPS.filter((c) => c.kind === 'song').map((c) => c.id);
    if (songs.includes(clean) || songs.includes(raw)) {
      const sameTempo = songs.filter((id) => musicMotionTempoFor(id).tempo === tempo);
      const idx = sameTempo.indexOf(clean);
      if (idx >= 0) return idx % poolLen;
    }
    return fnv1a(clean) % poolLen;
  }
  const ownerListen = ownerListenMvCodes();
  const ownerIdx = ownerListen.indexOf(upper);
  if (ownerIdx >= 0) return ownerIdx % poolLen;
  const streamIdx = ALL_MV_VAULT_STREAM_TRACKS.findIndex(
    (t) => t.ownerCode === upper || t.id === upper || t.id === clean,
  );
  if (streamIdx >= 0) return streamIdx % poolLen;
  if (/^lib_C\d+$/i.test(clean)) {
    const danceIdx = OWNER_DANCE_CLIP_IDS.indexOf(clean);
    return danceIdx >= 0 ? danceIdx % poolLen : fnv1a(clean) % poolLen;
  }
  const clipIdx = PERFORMANCE_CLIPS.findIndex((c) => c.id === clean || c.id === raw);
  if (clipIdx >= 0) return clipIdx % poolLen;
  return fnv1a(clean) % poolLen;
}

/** Slow tracks are slowed (<=0.90); fast tracks are sped up (>=1.05). */
function tempoLockedTimeScale(bpm: number, tempo: MotionTempo, primaryClipId: string, motion: MusicMotion): number {
  const authored = OWNER_CLIP_AUTHORED_BPM[primaryClipId] ?? (motion === 'sing' ? 90 : 100);
  const beatMatch = bpm / authored;
  const biased = tempo === 'slow' ? beatMatch * 0.85 : beatMatch * 1.15;
  const lo = tempo === 'slow' ? 0.65 : 1.05;
  const hi = tempo === 'slow' ? 0.9 : 1.45;
  return Math.round(Math.min(hi, Math.max(lo, biased)) * 1000) / 1000;
}

/** `Soave (long)` → `Soave`; the owner heard "Soave long" as an invented name. */
export function cleanMusicTitle(raw: string): string {
  return raw
    .replace(/\s*\((?:long|short|extended|full)[^)]*\)\s*$/i, '')
    .replace(/\s*（[^）]*(?:長|长|完全)[^）]*）\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function singEntry(id: string): Omit<MusicRailEntry, 'n'> | null {
  const clip = PERFORMANCE_CLIPS.find((c) => c.id === id && c.kind === 'song');
  if (!clip) return null;
  return {
    kind: 'sing',
    id,
    title: cleanMusicTitle(clip.labels.en),
    subtitle: clip.style,
    motion: 'sing',
    source: 'clip',
    clipId: id,
  };
}

function listenEntry(code: string): Omit<MusicRailEntry, 'n'> | null {
  const track = streamTrackByOwnerCode(code);
  if (!track) return null;
  // Owner 2026-12-25: Mixkit blocked the old /music/preview/... URLs (403) and
  // the rail was substituting a bundled bed ("Jay"). Mixkit's current CDN
  // paths (/music/<id>/<id>.mp3) answer 200, so listen rows play their own
  // track again (see mixPreview in music-vault-util.ts).
  return {
    kind: 'listen',
    id: track.id,
    title: cleanMusicTitle(track.title),
    subtitle: track.style,
    motion: 'listen',
    source: 'stream',
    streamId: track.id,
    ownerCode: track.ownerCode,
  };
}

function danceEntry(id: string): Omit<MusicRailEntry, 'n'> | null {
  const clip = idleByClipId(id);
  if (!clip) return null;
  return {
    kind: 'dance',
    id,
    title: DANCE_LABELS[id] ?? cleanMusicTitle(clip.name),
    subtitle: 'dance',
    motion: 'dance',
    source: 'clip',
    clipId: id,
  };
}

/** The full rail, numbered 1..N in owner order. Pure, no DOM. */
export function musicRailEntries(): MusicRailEntry[] {
  const rows: Array<Omit<MusicRailEntry, 'n'>> = [];
  for (const id of ownerSongClipIds()) {
    const row = singEntry(id);
    if (row) rows.push(row);
  }
  for (const code of ownerListenMvCodes()) {
    const row = listenEntry(code);
    if (row) rows.push(row);
  }
  for (const id of OWNER_DANCE_CLIP_IDS) {
    const row = danceEntry(id);
    if (row) rows.push(row);
  }
  return rows.map((row, i) => ({ ...row, n: i + 1 }));
}

/**
 * What one tap on a rail row must make audible.
 *
 * `clip`   — play this bundled (same-origin) asset (a sing row's sung take).
 * `stream` — play the listen row's own Mixkit track from its current CDN URL.
 * `dance`  — body motion only. There is no audio in a dance move, and the chip
 *            says so (`silent: true`); it must never look like a dead song.
 */
export type MusicRailPlayback =
  | { mode: 'clip'; clipId: string; title: string }
  | { mode: 'stream'; streamId: string; url: string; title: string }
  | { mode: 'dance'; clipId: string; silent: true };

/** Pure: one tap → the audio (or deliberately silent dance) it must start. */
export function musicRailPlaybackFor(entry: MusicRailEntry): MusicRailPlayback {
  if (entry.kind === 'dance') {
    return { mode: 'dance', clipId: entry.clipId ?? entry.id, silent: true };
  }
  if (entry.kind === 'listen' && entry.streamId) {
    const track = streamTrackByOwnerCode(entry.streamId) ?? streamTrackByOwnerCode(entry.ownerCode ?? '');
    if (track) {
      return { mode: 'stream', streamId: track.id, url: track.url, title: entry.title };
    }
  }
  return {
    mode: 'clip',
    clipId: entry.clipId ?? entry.id,
    title: entry.title,
  };
}

/** True when a row is a dance move with no audio by design. */
export function musicRailEntryIsSilent(entry: MusicRailEntry): boolean {
  return entry.kind === 'dance';
}

export function musicRailEntryByNumber(n: number): MusicRailEntry | null {
  return musicRailEntries().find((e) => e.n === n) ?? null;
}

export function musicRailEntryForId(id: string | null | undefined): MusicRailEntry | null {
  if (!id) return null;
  return musicRailEntries().find((e) => e.id === id) ?? null;
}

/** Spoken title for a performance clip id, or null when it is not in the rail. */
export function musicRailTitleForId(id: string | null | undefined): string | null {
  return musicRailEntryForId(id)?.title ?? null;
}

function rotateClipIds(ids: readonly string[], rotation: number): string[] {
  if (!ids.length) return [];
  const start = ((Math.trunc(rotation) % ids.length) + ids.length) % ids.length;
  if (start === 0) return [...ids];
  return [...ids.slice(start), ...ids.slice(0, start)];
}

/**
 * Concrete body clip chain for a motion, owner preferences first.
 *
 * J-230 (owner 2026-12-29):
 *   - "let the character dance when listen music and sing when singing":
 *     `listen`/`dance` use the owner-selected dance pool and `sing` uses
 *     `Sing` + owner sing-category picks.
 *   - "Different song or music use different dance poses movements":
 *     when `opts.trackId`/`opts.style` is supplied, the primary clip is
 *     chosen deterministically from the track id inside its tempo bucket —
 *     stable for a repeated track, distinct for distinct catalog tracks.
 *   - "Slow song use slow move. Fast song use fast moves": slow tracks
 *     (<=95 BPM) pick only calm owner clips with timeScale 0.65–0.90; fast
 *     tracks pick energetic clips with timeScale 1.05–1.45.
 *
 * Calls without `opts` keep the original default/rotation behaviour for
 * callers that have no track context (e.g. an unqualified 「跳隻舞」).
 * `lib_C41` survives only at the tail as a last-resort listening fallback.
 */
export function musicMotionClipIds(
  motion: MusicMotion,
  characterId?: string | null,
  overrideClipId?: string | null,
  rotation = 0,
  opts?: MusicMotionOptions,
): MusicMotionMapping {
  const explicit = overrideClipId?.trim() || '';
  const dedupe = (ids: readonly (string | null | undefined)[]): string[] => {
    const out: string[] = [];
    for (const id of ids) {
      if (!id || out.includes(id)) continue;
      out.push(id);
    }
    return out;
  };
  const tempoOpts = !!opts && (
    !!opts.trackId?.trim()
    || !!opts.style?.trim()
    || (typeof opts.bpm === 'number' && Number.isFinite(opts.bpm) && opts.bpm > 0)
  );
  const tempoInfo = musicMotionTempoFor(opts?.trackId, opts?.style, opts?.bpm);
  const tempo: MotionTempo = tempoOpts ? tempoInfo.tempo : 'fast';
  const bpm = tempoOpts ? tempoInfo.bpm : 100;
  const finish = (
    primary: string,
    preferred: readonly string[],
    fallback: readonly string[],
  ): MusicMotionMapping => {
    const timeScale = tempoLockedTimeScale(bpm, tempo, primary, motion);
    return {
      preferred: dedupe([primary, ...preferred]),
      fallback: dedupe(fallback),
      tempo,
      bpm,
      bpmMeasured: tempoOpts ? tempoInfo.bpmMeasured : false,
      tempoSource: tempoOpts ? tempoInfo.tempoSource : 'default',
      primaryClipId: primary,
      preferredClipBpm: Math.round((bpm / timeScale) * 1000) / 1000,
      timeScale,
    };
  };

  if (motion === 'sing') {
    const owner = ownerSingBodyPrefs(characterId);
    if (!tempoOpts) {
      // Default/legacy: dedicated Sing first, then owner sing picks.
      const primary = explicit || MUSIC_MOTION_CLIPS.sing;
      return finish(primary, [primary, ...owner], [...owner, ...MUSIC_MOTION_FALLBACKS.sing]);
    }
    const bucket = tempo === 'slow' ? OWNER_SING_SLOW_CLIP_IDS : OWNER_SING_FAST_CLIP_IDS;
    const pool = dedupe([
      ...owner.filter((id) => bucket.includes(id)),
      ...bucket,
    ]);
    let primary: string;
    if (explicit) {
      primary = explicit;
    } else {
      const idx = trackMotionIndex(opts?.trackId, 'sing', tempo, pool.length) ?? 0;
      primary = pool[idx] ?? MUSIC_MOTION_CLIPS.sing;
    }
    const preferred = dedupe([
      primary,
      ...pool.filter((id) => id !== primary),
      ...owner,
      MUSIC_MOTION_CLIPS.sing,
    ]);
    const fallback = dedupe([
      'Sing',
      ...owner,
      ...pool,
      ...OWNER_SING_SLOW_CLIP_IDS,
      ...OWNER_SING_FAST_CLIP_IDS,
      ...MUSIC_MOTION_FALLBACKS.sing,
    ]);
    return finish(primary, preferred, fallback);
  }

  const owner = ownerDanceBodyPrefs(characterId);
  const pin = ownerDancePinFor(characterId);
  if (!tempoOpts) {
    // Default/legacy: rotate through the whole owner pool per playback.
    const rotationPool = dedupe([
      ...owner.filter((id) => id !== pin),
      MUSIC_MOTION_CLIPS.dance,
      ...OWNER_DANCE_CLIP_IDS,
    ]);
    const rotated = rotateClipIds(rotationPool, rotation);
    const primary = explicit || pin || rotated[0] || MUSIC_MOTION_CLIPS[motion];
    const fallback = dedupe([
      ...OWNER_DANCE_CLIP_IDS,
      ...MUSIC_MOTION_FALLBACKS[motion],
      ...MUSIC_MOTION_FALLBACKS.dance,
    ]).filter((id) => id !== 'lib_C41');
    // J-230: the static listening idle is the very last resort for `listen`,
    // after every dance clip and the classic Dance fallback.
    if (motion === 'listen') fallback.push('lib_C41');
    return finish(primary, [primary, ...(pin ? [pin] : []), ...rotated], fallback);
  }
  const bucketIds = tempo === 'slow' ? OWNER_DANCE_SLOW_CLIP_IDS : OWNER_DANCE_FAST_CLIP_IDS;
  const pool = dedupe([
    ...owner.filter((id) => bucketIds.includes(id)),
    ...bucketIds,
  ]);
  let primary: string;
  if (explicit) {
    primary = explicit;
  } else if (pin) {
    // Explicit per-character dance pin still leads (documented precedence).
    primary = pin;
  } else {
    const idx = trackMotionIndex(opts?.trackId, motion, tempo, pool.length) ?? 0;
    primary = pool[idx] ?? MUSIC_MOTION_CLIPS[motion];
  }
  const otherBucket = OWNER_DANCE_CLIP_IDS.filter((id) => !pool.includes(id));
  const preferred = dedupe([
    primary,
    ...(pin ? [pin] : []),
    ...pool.filter((id) => id !== primary),
    ...owner,
    ...otherBucket,
  ]);
  const fallback = dedupe([
    ...OWNER_DANCE_CLIP_IDS,
    ...owner,
    ...MUSIC_MOTION_FALLBACKS[motion],
    ...MUSIC_MOTION_FALLBACKS.dance,
  ]).filter((id) => id !== 'lib_C41');
  if (motion === 'listen') fallback.push('lib_C41');
  return finish(primary, preferred, fallback);
}

export { danceIntroLine, danceReplyLine, isIdleWaitReply } from './dance-reply';
