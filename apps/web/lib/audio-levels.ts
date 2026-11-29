// Three independent levels, continuous 20…100 (r2026-11-29.317).
//
// History: this started as five discrete Settings steps (20/40/60/80/100).
// The owner asked for "scrolling bar" controls, so the steps became sliders.
// The storage contract did NOT change: the same three keys on the same prefs
// blob (`amoji.prefs.v1`), and the same single validator for every reader.
// Mic open/close never reads or writes these.
//
// Why the floor is 20 and not 0 — every dialogue path below already floors at
// 0.2, so a 0 position would be a control that cannot do what it shows:
//   • lib/playback-volume.ts `getPlaybackVolume()` treats a stored 0 as corrupt
//     and returns the default (a silently muted app is worse than a wrong one);
//   • lib/voice.ts applies `Math.max(0.2, getPlaybackVolume())` on the synth
//     tiers (prime / OS-voice preview / engine restore) and clamps a spoken
//     line to 0.05…1.
// Silence is the job of Mute All and Settings → Background sound, both of
// which already exist and both of which stay exact 0 regardless of the level.
//
// Backward compatible by construction: a legacy stored 80 (or 20/40/60/80/100)
// still reads back as that same number, so nobody's saved level moves. Anything
// corrupt — 0, 19, 101, 73.5, NaN, "loud", null, broken JSON — falls back to
// DEFAULT_VOLUME (80) and never to 0.

export const VOLUME_MIN = 20;
export const VOLUME_MAX = 100;

/** The pre-slider presets. Kept so legacy values are provably unchanged. */
export const VOLUME_STEPS = [20, 40, 60, 80, 100] as const;

/**
 * Any integer in {@link VOLUME_MIN}…{@link VOLUME_MAX}. Deliberately not a
 * union of literal steps any more: the slider produces every value in the
 * range. Always validate with {@link isVolumeStep} / {@link clampVolume}
 * before storing or applying one.
 */
export type VolumeStep = number;
export type VolumeKey = 'sfxVol' | 'bgmVol' | 'voiceVol';

const PREFS_KEY = 'amoji.prefs.v1';
export const DEFAULT_VOLUME: VolumeStep = 80;

/** True only for an integer inside the range — the one storage validator. */
export function isVolumeStep(n: unknown): n is VolumeStep {
  return typeof n === 'number' && Number.isInteger(n) && n >= VOLUME_MIN && n <= VOLUME_MAX;
}

/**
 * Slider / engine input → a storable level. Rounds to the nearest integer and
 * clamps into the range. Non-finite or unparseable input becomes
 * {@link DEFAULT_VOLUME} — never 0, which would mute the app.
 */
export function clampVolume(n: unknown): VolumeStep {
  // A range input hands us a numeric string; anything else non-numeric is
  // treated as corrupt rather than as 0 (which would clamp to the floor).
  const v = typeof n === 'string' ? (n.trim() === '' ? NaN : Number(n)) : n;
  if (typeof v !== 'number' || !Number.isFinite(v)) return DEFAULT_VOLUME;
  return Math.max(VOLUME_MIN, Math.min(VOLUME_MAX, Math.round(v)));
}

export function readVolume(key: VolumeKey): VolumeStep {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_VOLUME;
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_VOLUME;
    const n = Number((JSON.parse(raw) as Record<string, unknown>)[key]);
    return isVolumeStep(n) ? n : DEFAULT_VOLUME;
  } catch {
    return DEFAULT_VOLUME;
  }
}

/** 0.2 … 1 */
export function volumeLinear(key: VolumeKey): number {
  return readVolume(key) / 100;
}
