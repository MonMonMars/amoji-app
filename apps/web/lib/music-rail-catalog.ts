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
import { streamTrackByOwnerCode } from './music-mv-registry';
import { ownerDanceBodyPrefs, ownerSingBodyPrefs } from './owner-perf-body';
import { ownerListenMvCodes, ownerSongClipIds } from './owner-perf-picks';
import { PERFORMANCE_CLIPS } from './performance-clips';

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
  /**
   * For a listen row: the bundled CC0 bed that actually plays.
   *
   * Owner report 2026-12-08: "the music button, I saw them, but no music or
   * song playing after pressed on these button". The four owner picks are
   * Mixkit preview URLs and Mixkit answers **403** to every one of them
   * (verified live 2026-12-08: `curl -I` 403, `<audio>` `NotSupportedError`,
   * three failed `play()` attempts, then a different bed at −26 dBFS).
   * A stream row must never resolve to a dead provider: it plays a real
   * bundled CC0 track instead, and the row says so on screen.
   */
  playbackClipId?: string;
  /** Catalogue label of {@link playbackClipId} — what she actually plays. */
  localTitle?: string;
  /** True when the row's own provider audio is known dead (Mixkit 403). */
  providerBlocked?: boolean;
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
 *   listen → `lib_C41` (Rokoko listening-to-music idle)
 *   dance  → `lib_C113` (owner rail chip #1, Hip-hop)
 */
export const MUSIC_MOTION_CLIPS: Readonly<Record<MusicMotion, string>> = {
  sing: 'Sing',
  listen: 'lib_C41',
  dance: 'lib_C113',
};

/** Ordered backups when the primary motion clip is not in the loaded library. */
export const MUSIC_MOTION_FALLBACKS: Readonly<Record<MusicMotion, readonly string[]>> = {
  sing: ['lib_C116', 'lib_C117', 'IdleMixamoHappy', 'Dance'],
  listen: ['lib_C112', 'lib_C113', 'Dance'],
  dance: ['lib_C114', 'lib_C61', 'lib_C03', 'Dance'],
};

/** `Soave (long)` → `Soave`; the owner heard "Soave long" as an invented name. */
export function cleanMusicTitle(raw: string): string {
  return raw
    .replace(/\s*\((?:long|short|extended|full)[^)]*\)\s*$/i, '')
    .replace(/\s*（[^）]*(?:長|长|完全)[^）]*）\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Bundled CC0 beds that stand in for the four dead Mixkit previews.
 *
 * Every id is already on the owner's own `danceClipIds` allowlist
 * (`data/owner-music-allowlist.json`) and every file exists under
 * `public/audio/song-bed/`. Nothing new is licensed, nothing owner-selected is
 * deleted: the row keeps his number and title, and the substitution is stated
 * on screen and spoken.
 *
 * Style match: Pop Track 01 → cheerful pop (Jay); Synth Pop → city pop;
 * Happy Home → cheerful pop (Forest); I Can Hear Your Heartbeat → kawaii pop.
 */
export const MUSIC_RAIL_LISTEN_LOCAL_BEDS: Readonly<Record<string, string>> = {
  MV069: 'bed-jay-pop',
  MV079: 'bed-synthwave-city',
  MV084: 'bed-forest-pop',
  MV096: 'bed-adventure-time',
};

/** Catalogue label for a bundled clip id ("Jay"), never a filename. */
export function performanceClipTitle(id: string): string {
  const clip = PERFORMANCE_CLIPS.find((c) => c.id === id);
  return clip ? cleanMusicTitle(clip.labels.en) : cleanMusicTitle(id);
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
  // A dead provider is not a play button. Bind the row to a bundled bed that
  // really plays, and keep `streamId` for the record (never for playback).
  const localClipId = MUSIC_RAIL_LISTEN_LOCAL_BEDS[track.ownerCode.trim().toUpperCase()];
  return {
    kind: 'listen',
    id: track.id,
    title: cleanMusicTitle(track.title),
    subtitle: track.style,
    motion: 'listen',
    source: 'clip',
    streamId: track.id,
    ownerCode: track.ownerCode,
    playbackClipId: localClipId,
    localTitle: localClipId ? performanceClipTitle(localClipId) : undefined,
    providerBlocked: !!localClipId,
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
 * `clip`  — play this bundled (same-origin) asset. A sing row plays the sung
 *           take the owner picked; a listen row plays its bundled bed because
 *           the Mixkit preview answers 403.
 * `dance` — body motion only. There is no audio in a dance move, and the chip
 *           says so (`silent: true`); it must never look like a dead song.
 */
export type MusicRailPlayback =
  | { mode: 'clip'; clipId: string; title: string; providerBlocked: boolean }
  | { mode: 'dance'; clipId: string; silent: true };

/** Pure: one tap → the audio (or deliberately silent dance) it must start. */
export function musicRailPlaybackFor(entry: MusicRailEntry): MusicRailPlayback {
  if (entry.kind === 'dance') {
    return { mode: 'dance', clipId: entry.clipId ?? entry.id, silent: true };
  }
  const clipId = entry.playbackClipId ?? entry.clipId ?? entry.id;
  return {
    mode: 'clip',
    clipId,
    title: entry.localTitle ?? entry.title,
    providerBlocked: !!entry.providerBlocked,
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

/**
 * Concrete body clip chain for a motion, owner preferences first.
 *
 * `Sing` is deliberately ahead of `ownerSingBodyPrefs` — those are the calm
 * sing-rail idles (IdleMixamoHappy), not the singing animation the owner
 * means by "the singing move". They stay in the fallback chain.
 */
export function musicMotionClipIds(
  motion: MusicMotion,
  characterId?: string | null,
  overrideClipId?: string | null,
): { preferred: string[]; fallback: string[] } {
  const primary = overrideClipId?.trim() || MUSIC_MOTION_CLIPS[motion];
  const dedupe = (ids: readonly (string | null | undefined)[]): string[] => {
    const out: string[] = [];
    for (const id of ids) {
      if (!id || out.includes(id)) continue;
      out.push(id);
    }
    return out;
  };
  if (motion === 'listen') {
    return {
      preferred: dedupe([primary, MUSIC_MOTION_CLIPS.listen]),
      fallback: dedupe([...MUSIC_MOTION_FALLBACKS.listen]),
    };
  }
  if (motion === 'sing') {
    // Owner-preferred sing bodies stay behind the dedicated Sing motion.
    const owner = ownerSingBodyPrefs(characterId);
    return {
      preferred: dedupe([primary, ...owner]),
      fallback: dedupe([...owner, ...MUSIC_MOTION_FALLBACKS.sing]),
    };
  }
  const owner = ownerDanceBodyPrefs(characterId);
  const primaryDance = overrideClipId?.trim() || owner[0] || MUSIC_MOTION_CLIPS.dance;
  return {
    preferred: dedupe([primaryDance, ...owner, ...OWNER_DANCE_CLIP_IDS]),
    fallback: dedupe([...OWNER_DANCE_CLIP_IDS, ...MUSIC_MOTION_FALLBACKS.dance]),
  };
}

export { danceIntroLine, danceReplyLine, isIdleWaitReply } from './dance-reply';
