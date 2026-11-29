'use client';
// Dialogue / TTS level (0.2–1) from the Settings voice slider (20…100).
// Stored on prefs as voiceVol. Mic state does not touch this.

import { DEFAULT_VOLUME, volumeLinear } from './audio-levels';
import { MASTER_OUTPUT_CAP } from './audio-output';

/** Gate / self-test override — full loudness, bypasses prefs + master cap. */
let forcedPlaybackVolume: number | null = null;

/** Pass `null` to clear. Values are clamped to 0…1. */
export function forcePlaybackVolume(level: number | null): void {
  if (level == null || !Number.isFinite(level)) {
    forcedPlaybackVolume = null;
    return;
  }
  forcedPlaybackVolume = Math.min(1, Math.max(0, level));
}

export function getPlaybackVolume(): number {
  if (forcedPlaybackVolume != null) return forcedPlaybackVolume;
  const v = volumeLinear('voiceVol');
  // Belt and braces for a corrupt blob: lib/audio-levels.ts already validates
  // into 20…100 and defaults to 80, so `v` can never be 0 from storage. This
  // stays because a stored 0 (or a bad parse) used to mute Edge and every clip;
  // a silent app is worse than a wrong level. Never return 0 here.
  if (!Number.isFinite(v) || v <= 0) return Math.min(DEFAULT_VOLUME / 100, MASTER_OUTPUT_CAP);
  return Math.min(v, MASTER_OUTPUT_CAP);
}

/** @deprecated levels are saved on prefs.voiceVol. Kept so old callers compile. */
export function setPlaybackVolume(_v: number): void {
  /* prefs own the level */
}

/** Scale an HTMLMediaElement's volume by the user's master slider. */
export function applyPlaybackVolume(audio: HTMLMediaElement): void {
  // Song-bed / streamed music elements own their gain contract
  // (lib/bgm-mix.ts: base × BGM step × idle trim × speech duck × mute).
  // Writing the dialogue level here used to slam a bed back up to full voice
  // volume on every tab return / master unmute — the "BGM too loud" symptom.
  try {
    if (audio.dataset?.amojiBgm === '1') return;
  } catch { /* non-DOM Audio stub */ }
  const level = getPlaybackVolume();
  try {
    audio.volume = level;
  } catch {
    // Some iOS builds expose volume as read-only. Playback must still start.
  }
}
