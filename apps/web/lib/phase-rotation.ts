// J-223 — one explicit rotation model for every demo phase chip.
//
// Owner 2026-12-26: "For all the phase button. As I said before. Always Change
// the question and answer every time press it. It can loop ten to twenty type
// of questions and answer or music or song."
//
// Each chip owns 10–20 prompt facets in `demoPhase.ts` (+
// `phase-extra-prompts.ts`). Pressing the chip advances its facet index
// (DemoPhaseRail `tapCountRef`); the facet index selects BOTH the user bubble
// text and the matching answer slot. Library chips use an explicit
// `{ length, index }` slot so each of the 10 facets lands on a different line,
// even when the facet names a length or a topic. No facet repeats until the
// whole loop has played, and the loop never repeats back-to-back.

import {
  DEMO_PHASE_BUTTONS,
  demoPhaseFacetIndex,
  demoPhasePrompt,
  demoPhasePromptCount,
  type DemoPhaseId,
} from './demo-phase';
import { detectLibraryLength, type LibraryLength } from './library-length';
import type { Lang } from './prefs';
import type { ClassicFairyTale } from './classic-fairy-tales';
import { pickClassicFairyTaleForIntent } from './story-catalog';

export const PHASE_VARIANTS_MIN = 10;
export const PHASE_VARIANTS_MAX = 20;

export const PHASE_ALL_CHIP_IDS: readonly DemoPhaseId[] = DEMO_PHASE_BUTTONS.map((b) => b.id);

/** Chips whose answers are live (weather / news / AI news / time). */
export const PHASE_LIVE_CHIP_IDS: readonly DemoPhaseId[] = ['weather', 'news', 'aiNews', 'time'];

/** Chips answered from local companion libraries (plus joke deck). */
export const PHASE_LIBRARY_CHIP_IDS: readonly DemoPhaseId[] = [
  'personalTalk',
  'secretTalk',
  'joke',
  'chat',
  'learn',
  'recipe',
  'trip',
  'poem',
  'tip',
  'funFact',
  'eat',
  'jog',
  'piano',
  'violin',
  'funScience',
];

/** Chips that run a guided exercise lesson. */
export const PHASE_EXERCISE_CHIP_IDS: readonly DemoPhaseId[] = ['yoga', 'stretch'];
export const PHASE_MARTIAL_CHIP_IDS: readonly DemoPhaseId[] = ['kungfu', 'taichi'];

/** Every music / song / performance chip rotates tracks, songs or pieces. */
export const PHASE_MUSIC_CHIP_IDS: readonly DemoPhaseId[] = [
  'music',
  'listenMusic',
  'listenSong',
  'singSong',
  'dance',
  'sing',
  'piano',
  'violin',
  'duet',
];

export const PHASE_STORY_CHIP_IDS: readonly DemoPhaseId[] = ['story'];
export const PHASE_STARS_CHIP_IDS: readonly DemoPhaseId[] = ['watchingStars'];
export const PHASE_TAG_CHIP_IDS: readonly DemoPhaseId[] = ['tag'];

const LIBRARY_ID_BY_CHIP: Partial<Record<DemoPhaseId, Exclude<string, ''>>> = {
  personalTalk: 'personalTalk',
  secretTalk: 'secretTalk',
  joke: 'joke',
  chat: 'chat',
  learn: 'learn',
  recipe: 'recipe',
  trip: 'trip',
  poem: 'poem',
  tip: 'tip',
  funFact: 'funFact',
  eat: 'eat',
  jog: 'jog',
  piano: 'piano',
  violin: 'violin',
  funScience: 'funScience',
};

export function phaseLibraryIdForChip(id: DemoPhaseId): string | null {
  return LIBRARY_ID_BY_CHIP[id] ?? null;
}

/** Number of distinct variants a chip has in a language (10–20). */
export function phaseVariantCount(id: DemoPhaseId, lang?: string): number {
  return demoPhasePromptCount(id, lang);
}

/** The facet index for a tapped prompt line. */
export function phaseVariantIndex(id: DemoPhaseId, lang: string | undefined, prompt: string): number {
  return demoPhaseFacetIndex(id, lang, prompt);
}

/**
 * Library chips: map a variant index to a concrete length + index slot.
 * Named length asks keep their length; unspecified facets cycle
 * medium → short → long. Within each length, facets take successive indices so
 * ten facets land on ten distinct lines (never collapsing into one modulo
 * bucket).
 */
export function phaseLibraryVariantSlot(
  id: DemoPhaseId,
  lang: Lang,
  variantIndex: number,
  promptBank?: readonly string[],
): { length: LibraryLength; index: number; localIndex: number } {
  const count = promptBank?.length ?? phaseVariantCount(id, lang);
  const bank = promptBank ?? Array.from({ length: count }, (_, k) => demoPhasePrompt(id, lang, k));
  const target = ((Math.trunc(variantIndex) % Math.max(1, count)) + Math.max(1, count)) % Math.max(1, count);
  const cycle: LibraryLength[] = ['medium', 'short', 'long'];
  const resolved: LibraryLength[] = [];
  let unspecifiedOrdinal = 0;
  const localCount: Record<LibraryLength, number> = { short: 0, medium: 0, long: 0 };
  for (let k = 0; k < bank.length; k += 1) {
    const named = detectLibraryLength(bank[k]);
    const length = named ?? cycle[unspecifiedOrdinal % cycle.length]!;
    if (!named) unspecifiedOrdinal += 1;
    resolved.push(length);
    if (k === target) {
      return {
        length,
        index: localCount[length],
        localIndex: localCount[length],
      };
    }
    localCount[length] += 1;
  }
  // Unreachable for a non-empty bank; keep a safe medium fallback.
  return { length: 'medium', index: 0, localIndex: 0 };
}

/**
 * Story chip: each facet index picks a distinct classic fairy tale. The prompt
 * is passed through so an explicit ST### code or named length still wins.
 */
export function phaseStoryPick(
  lang: string | undefined,
  variantIndex: number,
  prompt: string,
  catalog?: readonly ClassicFairyTale[],
): ClassicFairyTale {
  // Keep the tale rotation aligned with the chip's own prompt loop, so the
  // same question returns its paired story again after one full cycle.
  const count = Math.max(1, phaseVariantCount('story', lang));
  const slot = ((Math.trunc(variantIndex) % count) + count) % count;
  return pickClassicFairyTaleForIntent(lang, slot, prompt, catalog);
}

export function phaseChipKind(id: DemoPhaseId): string {
  if (PHASE_LIVE_CHIP_IDS.includes(id)) return 'live';
  if (id === 'story') return 'story';
  if (id === 'watchingStars') return 'stars';
  if (id === 'tag') return 'tag';
  if (PHASE_MARTIAL_CHIP_IDS.includes(id)) return 'martial';
  if (PHASE_EXERCISE_CHIP_IDS.includes(id)) return 'exercise';
  if (id === 'duet') return 'duet';
  if (PHASE_MUSIC_CHIP_IDS.includes(id)) return 'music';
  if (PHASE_LIBRARY_CHIP_IDS.includes(id)) return 'library';
  return 'other';
}
