// Length bands for the existing local music / song clip library.
// Clips stay CC0 / public-domain as recorded in public/audio/LIBRARY.md.
// Mixkit streams remain the existing owner catalog; this helper only labels
// duration so a short / medium / long ask can pick a matching local piece.

import type { LibraryLength } from './library-length';
import { detectLibraryLength } from './library-length';
import { PERFORMANCE_CLIPS, type PerformanceClip } from './performance-clips';

export function musicClipLength(durationMs: number): LibraryLength {
  if (durationMs < 16_000) return 'short';
  if (durationMs < 22_000) return 'medium';
  return 'long';
}

export function clipsForMusicLength(
  length: LibraryLength,
  clips: readonly PerformanceClip[] = PERFORMANCE_CLIPS,
  kind?: PerformanceClip['kind'],
): PerformanceClip[] {
  return clips.filter(
    (clip) => musicClipLength(clip.durationMs) === length && (!kind || clip.kind === kind),
  );
}

export function pickClipForLengthAsk(
  userText: string,
  clips: readonly PerformanceClip[] = PERFORMANCE_CLIPS,
  rotationIndex = 0,
  kind?: PerformanceClip['kind'],
): PerformanceClip | null {
  const named = detectLibraryLength(userText);
  if (!named) return null;
  const pool = clipsForMusicLength(named, clips, kind);
  if (!pool.length) return null;
  return pool[Math.abs(rotationIndex) % pool.length] ?? null;
}

export function musicLibraryCounts(): Record<LibraryLength, number> {
  return {
    short: clipsForMusicLength('short').length,
    medium: clipsForMusicLength('medium').length,
    long: clipsForMusicLength('long').length,
  };
}

export function musicLibraryLicenseNote(): string {
  return 'CC0-1.0 / public domain local clips; see public/audio/LIBRARY.md';
}
