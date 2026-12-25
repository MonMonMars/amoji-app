/**
 * Pre-recorded waiting-phase MP3s (J-189).
 *
 * Loading lines are baked clips, preloaded in the chat room. The wait never
 * asks the LLM, and never waits on a live TTS hop, for these stalls.
 */

import { assetUrl } from './asset';
import { isAppleTouchDevice } from './apple-touch';
import { warmFiles } from './voice-clip-warm';
import { characterVoiceGender } from './voice-gender';
import {
  WAITING_BANKS,
  waitingLineFor,
  waitingLocale,
  type WaitingAction,
} from './waiting-phase';

export type WaitClipLength = 'short' | 'medium' | 'long';

export function waitClipLengthForStage(stage: number): WaitClipLength {
  if (stage <= 0) return 'short';
  if (stage === 1) return 'medium';
  return 'long';
}

export function waitingClipPath(
  lang: string,
  gender: 'female' | 'male',
  action: WaitingAction,
  stage: number,
  variant: number,
): string {
  const locale = waitingLocale(lang);
  const length = waitClipLengthForStage(stage);
  return `/voice-clips/${locale}/${gender}/wait/${action}-${length}-${variant}.mp3`;
}

export function waitingClipForSpokenLine(
  lang: string,
  characterId: string,
  text: string,
  /** J-213: delivery gender of the captured voice pin (defaults to companion gender). */
  genderOverride?: 'female' | 'male',
): { file: string; text: string } | null {
  const locale = waitingLocale(lang);
  const want = text.trim();
  for (const action of ['think', 'search'] as const) {
    const stages = WAITING_BANKS[action][locale];
    for (let stage = 0; stage < stages.length; stage += 1) {
      const variant = stages[stage]!.indexOf(want);
      if (variant < 0) continue;
      const gender = genderOverride ?? characterVoiceGender(characterId);
      return { file: waitingClipPath(locale, gender, action, stage, variant), text: want };
    }
  }
  return null;
}

export function waitingClipForLine(
  lang: string,
  characterId: string,
  action: WaitingAction,
  stage: number,
  requestSeq: number,
): { file: string; text: string } | null {
  const text = waitingLineFor(lang, stage, requestSeq, action);
  if (!text) return null;
  const locale = waitingLocale(lang);
  const variants = WAITING_BANKS[action][locale][stage] ?? [];
  const variant = variants.length ? Math.abs(Math.floor(requestSeq)) % variants.length : 0;
  const gender = characterVoiceGender(characterId);
  return { file: waitingClipPath(lang, gender, action, stage, variant), text };
}

export function listWaitingClipPaths(lang: string, gender: 'female' | 'male'): string[] {
  const locale = waitingLocale(lang);
  const out: string[] = [];
  for (const action of ['think', 'search'] as const) {
    WAITING_BANKS[action][locale].forEach((variants, stage) => {
      variants.forEach((_, variant) => {
        out.push(waitingClipPath(locale, gender, action, stage, variant));
      });
    });
  }
  return out;
}

const warmed = new Set<string>();

/**
 * Which waiting clips to warm on mount. Desktop warms the whole bank (real
 * audio elements are cheap there). iPhone rides one gesture-primed pooled
 * element, so preloading every variant into its HTTP cache would mean ~70
 * extra fetches before the first reply — J-211 limits the eager fetch to the
 * short stage, which is what the first 2 s / alternating lines play. Medium
 * and long clips are still baked and load on demand when the wait reaches them.
 */
export function preloadWaitingPaths(lang: string, gender: 'female' | 'male'): string[] {
  const paths = listWaitingClipPaths(lang, gender);
  if (!isAppleTouchDevice()) return paths;
  // iPhone: 4 short variants per action (8 total) is enough to cover the
  // first clips with variation; the rest of the baked pool loads on demand.
  const short = paths.filter((path) => path.includes('-short-'));
  const pick = (action: 'search' | 'think') =>
    short.filter((path) => path.includes(`/wait/${action}-`)).slice(0, 4);
  return [...pick('think'), ...pick('search')];
}

/**
 * Preload the waiting bank so the first stall can play at once: warm real
 * audio elements on desktop (J-191, no cold fetch/decode on the 2 s timer) and
 * fetch into the HTTP cache on every device (iPhone rides the pooled element).
 */
export function preloadWaitingClips(lang: string, characterId: string): void {
  const gender = characterVoiceGender(characterId);
  const paths = preloadWaitingPaths(lang, gender);
  // Desktop: warm real audio elements from preloaded bytes. iPhone: the clip
  // rides the gesture-primed pooled element, so only the HTTP cache is warmed.
  if (!isAppleTouchDevice()) warmFiles(paths);
  if (typeof fetch !== 'function') return;
  for (const path of paths) {
    const url = assetUrl(path);
    if (warmed.has(url)) continue;
    warmed.add(url);
    void fetch(url, { cache: 'force-cache' }).catch(() => {
      warmed.delete(url);
    });
  }
}
