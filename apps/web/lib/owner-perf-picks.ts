// Owner dance / listen (MV stream) / sing body + song clip prefs (#432, r211).

import { curatedRailByClipId } from './idle-curated-rail';
import { isHonorableIdleClip } from './idle-owner-migrate';
import { listEnabledDanceClipIds, listEnabledSingClipIds } from './idle-enabled';
import { idlePickFor } from './idle-pick';
import { streamTrackById, tracksForStyle, type MusicStyleId, type StreamTrack } from './music-catalog';
import {
  committedOwnerSongDeleted,
  ownerIdleClipDeleted,
  ownerMvDeleted,
  ownerSongClipDeleted,
} from './owner-picker-decisions';
import { PERFORMANCE_CLIPS, type ClipQuery } from './performance-clips';
import {
  committedOwnerPerfSelection,
  OWNER_PERF_PICKS_KEY,
  OWNER_PERF_PICKS_LEGACY_KEYS,
  OWNER_PERF_SELECTION_STAMP,
  OWNER_SHIP_LISTEN_MV_CODES,
  OWNER_SHIP_SONG_CLIP_IDS,
  type OwnerPerfPicksBlob,
} from './owner-perf-ship-set';

export { ownerDanceClipPrefs } from './owner-dance-picks';
export { OWNER_PERF_PICKS_KEY };

let memory: OwnerPerfPicksBlob | null = null;
let loaded = false;

function normMv(code: string): string {
  const t = code.trim().toUpperCase();
  if (/^MV\d+$/.test(t)) return t;
  const digits = t.replace(/\D/g, '');
  return digits ? `MV${digits.padStart(3, '0')}` : t;
}

function validMvCodes(codes: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of codes) {
    const c = normMv(raw);
    if (seen.has(c)) continue;
    if (ownerMvDeleted(c)) continue;
    if (!streamTrackById(c)) continue;
    seen.add(c);
    out.push(c);
  }
  return out;
}

function validSongClipIds(ids: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    const clip = PERFORMANCE_CLIPS.find((c) => c.id === id && c.kind === 'song');
    // `committedOwnerSongDeleted` is the localStorage-proof half: it drops the
    // four songs the owner 刪除 even if a stale picker-notes blob says 採用.
    if (!clip || seen.has(id) || ownerSongClipDeleted(id) || committedOwnerSongDeleted(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function shipDefaults(): OwnerPerfPicksBlob {
  return committedOwnerPerfSelection();
}

function parseBlob(raw: string): OwnerPerfPicksBlob {
  try {
    const v = JSON.parse(raw) as unknown;
    if (!v || typeof v !== 'object') return {};
    const o = v as Record<string, unknown>;
    const listenMvCodes = Array.isArray(o.listenMvCodes)
      ? o.listenMvCodes.filter((x): x is string => typeof x === 'string')
      : undefined;
    const songClipIds = Array.isArray(o.songClipIds)
      ? o.songClipIds.filter((x): x is string => typeof x === 'string')
      : undefined;
    const singBodyClipIds = Array.isArray(o.singBodyClipIds)
      ? o.singBodyClipIds.filter((x): x is string => typeof x === 'string')
      : undefined;
    return {
      listenMvCodes,
      songClipIds,
      singBodyClipIds,
      stamp: typeof o.stamp === 'string' ? o.stamp : undefined,
      savedAt: typeof o.savedAt === 'string' ? o.savedAt : undefined,
    };
  } catch {
    return {};
  }
}

/**
 * Precedence rule (owner 2026-12-01: "I already selected the songs"):
 *
 *   1. The committed `owner-perf-selection.json` is authoritative.
 *   2. A stored blob REPLACES it — never unions with it — and only when the
 *      blob's `stamp` equals the committed stamp. A blob from an older
 *      selection (or the legacy v1 key, which has no stamp) is discarded.
 *   3. Every surviving id is re-validated: 刪除 ids (committed tri-state) and
 *      unknown clips are dropped. If nothing survives, the committed set is
 *      used.
 *
 * Why this over "intersect with the ship set": an intersection makes the
 * owner picker unable to change the selection at all (every newly checked
 * song would be silently dropped). The stamp gives the same guarantee —
 * a stale blob cannot add anything — while a deliberate save against the
 * current selection still wins.
 */
function mergePrefs(local: OwnerPerfPicksBlob): OwnerPerfPicksBlob {
  const ship = shipDefaults();
  const listenRaw = local.listenMvCodes?.length ? local.listenMvCodes : ship.listenMvCodes ?? OWNER_SHIP_LISTEN_MV_CODES;
  const songRaw = local.songClipIds?.length ? local.songClipIds : ship.songClipIds ?? OWNER_SHIP_SONG_CLIP_IDS;
  const listen = validMvCodes(listenRaw);
  const songs = validSongClipIds(songRaw);
  const singBody = (local.singBodyClipIds ?? []).filter(
    (id) =>
      isHonorableIdleClip(id) &&
      curatedRailByClipId(id)?.category === 'sing' &&
      !ownerIdleClipDeleted(id),
  );
  return {
    listenMvCodes: listen.length ? listen : validMvCodes(OWNER_SHIP_LISTEN_MV_CODES),
    songClipIds: songs.length ? songs : validSongClipIds(OWNER_SHIP_SONG_CLIP_IDS),
    singBodyClipIds: singBody.length ? singBody : undefined,
    stamp: OWNER_PERF_SELECTION_STAMP,
  };
}

/** Read the stored blob only if it was saved against the committed selection. */
function readStoredBlob(): OwnerPerfPicksBlob {
  if (typeof localStorage === 'undefined') return {};
  let raw: string | null = null;
  try {
    // The owner's stale v1 blob is what replayed deleted songs. Drop it on
    // sight: it predates the stamp, so it can never be trusted again.
    for (const legacy of OWNER_PERF_PICKS_LEGACY_KEYS) localStorage.removeItem(legacy);
    raw = localStorage.getItem(OWNER_PERF_PICKS_KEY);
  } catch { /* private mode */ }
  if (raw == null) return {};
  const blob = parseBlob(raw);
  if (blob.stamp !== OWNER_PERF_SELECTION_STAMP) {
    try { localStorage.removeItem(OWNER_PERF_PICKS_KEY); } catch { /* ignore */ }
    return {};
  }
  return blob;
}

function hydrate(): OwnerPerfPicksBlob {
  if (loaded && memory) return memory;
  loaded = true;
  memory = mergePrefs(readStoredBlob());
  return memory;
}

export function forgetOwnerPerfPicksCache(): void {
  memory = null;
  loaded = false;
}

export function resetOwnerPerfPicks(): void {
  memory = mergePrefs({});
  loaded = true;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(OWNER_PERF_PICKS_KEY);
      for (const legacy of OWNER_PERF_PICKS_LEGACY_KEYS) localStorage.removeItem(legacy);
    }
  } catch { /* ignore */ }
}

/**
 * Persist an owner pick from the Settings / owner picker. A save is stamped
 * with the committed selection, so it REPLACES the ship-set until the next
 * ship changes the stamp — it is never unioned back in.
 */
export function saveOwnerPerfPicks(next: OwnerPerfPicksBlob): OwnerPerfPicksBlob {
  const merged = mergePrefs(next);
  memory = merged;
  loaded = true;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        OWNER_PERF_PICKS_KEY,
        JSON.stringify({
          ...next,
          stamp: OWNER_PERF_SELECTION_STAMP,
          savedAt: new Date().toISOString(),
        }),
      );
    }
  } catch { /* private mode */ }
  return merged;
}

export function ownerListenMvCodes(): readonly string[] {
  return hydrate().listenMvCodes ?? [];
}

export function ownerSongClipIds(): readonly string[] {
  return hydrate().songClipIds ?? [];
}

/** Ordered owner sing VRMA: character pin (sing) → enabled sing rails → ship sing body list. */
export function ownerSingClipPrefs(characterId?: string | null): string[] {
  const prefs = hydrate();
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (id: string) => {
    if (!isHonorableIdleClip(id) || seen.has(id) || ownerIdleClipDeleted(id)) return;
    seen.add(id);
    out.push(id);
  };
  if (characterId) {
    const pin = idlePickFor(characterId);
    if (pin && curatedRailByClipId(pin)?.category === 'sing') push(pin);
  }
  for (const id of listEnabledSingClipIds()) push(id);
  for (const id of prefs.singBodyClipIds ?? []) push(id);
  return out;
}

function styleMatchesTrack(style: MusicStyleId | undefined, track: StreamTrack): boolean {
  if (!style || style === 'default') return true;
  return track.style === style;
}

/**
 * Prefer owner-pinned MV stream beds over weighted random rotation.
 * Returns null when no owner pin matches (caller uses pickStreamTrack).
 */
export function pickOwnerStreamTrack(
  style: MusicStyleId | undefined,
  n = 0,
): StreamTrack | null {
  const codes = ownerListenMvCodes();
  if (!codes.length) return null;
  const tracks: StreamTrack[] = [];
  const seen = new Set<string>();
  for (const code of codes) {
    const t = streamTrackById(code);
    if (!t || seen.has(t.id)) continue;
    if (!styleMatchesTrack(style, t)) continue;
    seen.add(t.id);
    tracks.push(t);
  }
  if (!tracks.length) return null;
  const idx = Math.abs(n) % tracks.length;
  return tracks[idx] ?? null;
}

/** All owner listen tracks (for select UI ordering). */
export function ownerListenStreamPool(style?: MusicStyleId): StreamTrack[] {
  const codes = ownerListenMvCodes();
  const out: StreamTrack[] = [];
  const seen = new Set<string>();
  for (const code of codes) {
    const t = streamTrackById(code);
    if (!t || seen.has(t.id)) continue;
    if (style && !styleMatchesTrack(style, t)) continue;
    seen.add(t.id);
    out.push(t);
  }
  if (!out.length && style) {
    const styled = tracksForStyle(style).filter((t) =>
      codes.some((c) => streamTrackById(c)?.id === t.id),
    );
    if (styled.length) return styled;
  }
  return out;
}

function songMatchesQuery(clipId: string, q: ClipQuery): boolean {
  const clip = PERFORMANCE_CLIPS.find((c) => c.id === clipId);
  if (!clip || clip.kind !== 'song') return false;
  if (q.bed && !clip.file.includes('/song-bed/')) return false;
  if (q.bed === false && clip.file.includes('/song-bed/')) return false;
  if (q.gender === 'female' || q.gender === 'male') {
    if (clip.voice && clip.voice !== q.gender) return false;
  }
  const styleNeedle = (q.style ?? '').toLowerCase().trim();
  if (styleNeedle && !clip.style.toLowerCase().includes(styleNeedle)) {
    const soft =
      (styleNeedle === 'chill' && /chill|soft|ballad|lofi/i.test(clip.style)) ||
      (styleNeedle === 'ballad' && /ballad|soft|chill/i.test(clip.style)) ||
      (styleNeedle === 'pop' && /pop|cheer|cute/i.test(clip.style));
    if (!soft) return false;
  }
  return true;
}

/** First owner-pinned song clip matching the query, or pinned rotation by n. */
export function pickOwnerSongClipId(q: ClipQuery): string | null {
  if (q.kind !== 'song') return null;
  if (q.clipId) return q.clipId;
  const ids = ownerSongClipIds();
  if (!ids.length) return null;
  const matches = ids.filter((id) => songMatchesQuery(id, q));
  const pool = matches.length ? matches : ids.filter((id) => songMatchesQuery(id, { ...q, style: undefined }));
  if (!pool.length) return null;
  const n = Math.abs(q.n ?? 0);
  return pool[n % pool.length] ?? null;
}