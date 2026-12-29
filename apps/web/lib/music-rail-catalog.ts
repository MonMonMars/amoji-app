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
import { ownerDancePinFor } from './owner-dance-picks';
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
 * `Sing` is deliberately ahead of `ownerSingBodyPrefs` — those are the calm
 * sing-rail idles (IdleMixamoHappy), not the singing animation the owner
 * means by "the singing move". They stay in the fallback chain.
 *
 * J-230 (owner 2026-12-29: "let the character dance when listen music and sing
 * when singing"): `listen` now uses the SAME owner-selected dance pool as
 * `dance` — his per-character dance pin wins, then his enabled dance rails /
 * 採用 ticks, then the J-004/J-031 ordered dance picks, with the default
 * `lib_C113`. `rotation` advances the starting pick on each new playback so
 * repeated music/listen taps rotate through his selected dances instead of
 * freezing on one. `lib_C41` survives only at the tail as a last-resort
 * static listening fallback.
 */
export function musicMotionClipIds(
  motion: MusicMotion,
  characterId?: string | null,
  overrideClipId?: string | null,
  rotation = 0,
): { preferred: string[]; fallback: string[] } {
  const explicit = overrideClipId?.trim() || '';
  const dedupe = (ids: readonly (string | null | undefined)[]): string[] => {
    const out: string[] = [];
    for (const id of ids) {
      if (!id || out.includes(id)) continue;
      out.push(id);
    }
    return out;
  };
  if (motion === 'sing') {
    // Owner-preferred sing bodies stay behind the dedicated Sing motion.
    const owner = ownerSingBodyPrefs(characterId);
    const primary = explicit || MUSIC_MOTION_CLIPS.sing;
    return {
      preferred: dedupe([primary, ...owner]),
      fallback: dedupe([...owner, ...MUSIC_MOTION_FALLBACKS.sing]),
    };
  }
  const owner = ownerDanceBodyPrefs(characterId);
  const pin = ownerDancePinFor(characterId);
  // A per-character dance pin always leads; otherwise rotate the owner pool.
  const rotationPool = dedupe([
    ...owner.filter((id) => id !== pin),
    MUSIC_MOTION_CLIPS.dance,
    ...OWNER_DANCE_CLIP_IDS,
  ]);
  const rotated = rotateClipIds(rotationPool, rotation);
  const primary = explicit || pin || rotated[0] || MUSIC_MOTION_CLIPS[motion];
  return {
    preferred: dedupe([primary, ...(pin ? [pin] : []), ...rotated]),
    fallback: dedupe([
      ...OWNER_DANCE_CLIP_IDS,
      ...MUSIC_MOTION_FALLBACKS[motion],
      ...MUSIC_MOTION_FALLBACKS.dance,
      ...(motion === 'listen' ? ['lib_C41'] : []),
    ]),
  };
}

export { danceIntroLine, danceReplyLine, isIdleWaitReply } from './dance-reply';
