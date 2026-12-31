/**
 * Persistence bridge for the J-022 music phase — uses the same `Prefs`
 * localStorage record (`amoji.prefs.v1`) as every other chat setting.
 * Kept apart from `music-phase.ts` so the pure model stays importable without
 * `prefs.ts` (no import cycle).
 */
import { otherMusicPhase, normalizeMusicPhase, type MusicPhase } from './music-phase';
import { loadPrefs, savePrefs } from './prefs';

export function loadMusicPhasePref(): MusicPhase {
  try {
    return normalizeMusicPhase(loadPrefs().musicPhase);
  } catch {
    return normalizeMusicPhase(undefined);
  }
}

export function saveMusicPhasePref(phase: MusicPhase): MusicPhase {
  const next = normalizeMusicPhase(phase);
  try {
    savePrefs({ ...loadPrefs(), musicPhase: next });
  } catch {
    /* ignore quota / private-mode failures — UI state still follows next */
  }
  return next;
}

export function toggleMusicPhasePref(current: MusicPhase): MusicPhase {
  return saveMusicPhasePref(otherMusicPhase(current));
}
