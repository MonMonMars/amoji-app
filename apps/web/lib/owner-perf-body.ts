// Owner PERFORMANCE-BODY picks — read-only composition, no pref writes.
//
// Owner 2026-12-01: "when I pressed the music or song button … the character
// hands rotate 360 slowly, like ghost … I believe I have selected listen music
// and song singing movement for you long time ago."
//
// He HAD picked — but by ticking the clip row ("IdleMixamoHappy", curated rail
// #22/#23 category `sing`), not the rail code. `ownerSingClipPrefs()` only
// reads enabled sing RAILS (r281 keeps rail state authoritative), so it came
// back empty and the sing body silently fell through to the hardcoded
// performance shortlist (lib_C116 HypeMan / lib_C117 DJ / lib_C128 DJ02) —
// Rokoko clips that key 10 bones and carry no hand tracks at all.
//
// This module answers one question: "which body clips did the owner actually
// choose for sing / dance / listen?" It combines the existing read-only
// accessors with clip-level 採用 ticks from the matching curated category.
// `owner-perf-picks.ts` is owned by the audio agent — never edit it; compose
// around it.

import { CHAT_IDLE_CURATED } from './idle-curated-rail';
import { idleClipById } from './idle-clips';
import { ownerDanceClipPrefs, ownerSingClipPrefs } from './owner-perf-picks';
import { ownerIdleClipUse } from './owner-picker-decisions';
import { isBannedAutoIdleClip, isRetiredIdleClip } from './idle-retired';

function playable(id: string): boolean {
  const clip = idleClipById(id);
  if (!clip || clip.playable === false) return false;
  if (isRetiredIdleClip(id) || isBannedAutoIdleClip(id)) return false;
  return true;
}

/**
 * Clips the owner ticked 採用 whose curated row is `category`.
 * Only CLIP-level ticks count here: an enabled rail is a rotation decision,
 * not a performance-body decision (r281).
 */
function ownerUseClipsInCategory(category: 'sing' | 'dance'): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const row of CHAT_IDLE_CURATED) {
    if (row.category !== category) continue;
    if (seen.has(row.clipId)) continue;
    if (!ownerIdleClipUse(row.clipId)) continue;
    if (!playable(row.clipId)) continue;
    seen.add(row.clipId);
    out.push(row.clipId);
  }
  return out;
}

function merge(primary: readonly string[], extra: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of [...primary, ...extra]) {
    if (!id || seen.has(id) || !playable(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/** Body clips for a SONG: owner sing rails/pins first, then his clip-level 採用. */
export function ownerSingBodyPrefs(characterId?: string | null): string[] {
  return merge(ownerSingClipPrefs(characterId), ownerUseClipsInCategory('sing'));
}

/** Body clips for DANCE / listen-with-beat: owner dance rails, then clip 採用. */
export function ownerDanceBodyPrefs(characterId?: string | null): string[] {
  return merge(ownerDanceClipPrefs(characterId), ownerUseClipsInCategory('dance'));
}
