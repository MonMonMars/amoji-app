/**
 * Pre-recorded waiting-phase MP3s (J-189).
 *
 * Loading lines are baked clips, preloaded in the chat room. The wait never
 * asks the LLM, and never waits on a live TTS hop, for these stalls.
 */

import { assetUrl } from './asset';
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
): { file: string; text: string } | null {
  const locale = waitingLocale(lang);
  const want = text.trim();
  for (const action of ['think', 'search'] as const) {
    const stages = WAITING_BANKS[action][locale];
    for (let stage = 0; stage < stages.length; stage += 1) {
      const variant = stages[stage]!.indexOf(want);
      if (variant < 0) continue;
      const gender = characterVoiceGender(characterId);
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

/** Fetch waiting clips into the HTTP cache so the first stall can play at once. */
export function preloadWaitingClips(lang: string, characterId: string): void {
  if (typeof fetch !== 'function') return;
  const gender = characterVoiceGender(characterId);
  for (const path of listWaitingClipPaths(lang, gender)) {
    const url = assetUrl(path);
    if (warmed.has(url)) continue;
    warmed.add(url);
    void fetch(url, { cache: 'force-cache' }).catch(() => {
      warmed.delete(url);
    });
  }
}
