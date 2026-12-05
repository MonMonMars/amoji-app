// Which DEVICE voice speaks a picker button when the hosted tiers are gone?
//
// Owner report (repeated): "many voice buttons, but many voices are the same.
// Please don't use the same voice in different voice buttons."
//
// `voice-capability.ts` already guarantees one Edge id per button on the
// hosted tier. The last hop is speechSynthesis, and it used to be asked the
// wrong question: `synthSpeak()` passed only a character id and a gender, so
// every button in a language/gender resolved through the SAME matrix list and
// `selectBrowserVoice()` returned the FIRST matching installed voice. Three
// English female buttons → one Zira. Two Cantonese female buttons → one Tracy.
// The hosted id was still stored correctly; the terminal hop discarded it.
//
// This module answers the question the terminal hop actually needs:
//
//   button id + this device's installed voices → WHICH voice, and is it
//   exclusive to this button?
//
// The answer is deterministic and pure so it can be tested with a fake
// `speechSynthesis` list instead of a phone. Rules:
//
//   1. Candidates are native, USABLE voices of the button's gender. On iOS a
//      language exposes one usable voice (the platform substitutes the rest);
//      Android exposes the system voice. `buildInventory()` already models
//      that, so this module never pretends a listed-but-unreachable voice is a
//      choice.
//   2. Buttons are assigned candidates in registry order: #1 → first voice,
//      #2 → second, … That is one-to-one while the device has enough voices.
//   3. When the device has fewer voices than buttons, the overflow buttons are
//      NOT silently given the same voice and called distinct. They carry
//      `distinct: false` plus the id of the button that owns that voice, so
//      the picker can mark them ("≈ same device voice") and a test can fail if
//      an unmarked collision ever appears.
//
// This does not conjure voices the platform does not have. It stops the app
// from claiming a difference the device cannot produce.

import {
  buildInventory,
  platformFromUA,
  type DevicePlatform,
  type RawVoice,
} from './browser-voices';
import type { VoiceLocale } from './voice-catalog';
import { selectRelayVoiceButtons, selectTtsButtons } from './tts-button-registry';

export type SynthGender = 'female' | 'male';

export interface SynthFallbackAssignment {
  choiceId: string;
  /** Installed voice this button gets, or null when the device lists none. */
  voiceName: string | null;
  /**
   * True when no other button in the same language+gender maps to this voice.
   * False means the device has fewer distinct voices than the picker has
   * buttons; `sharedWith` names the owner instead of hiding the collision.
   */
  distinct: boolean;
  /** The earlier button that owns the same voice when `distinct` is false. */
  sharedWith?: string;
}

export interface SynthFallbackOptions {
  /** Raw `speechSynthesis.getVoices()` output. */
  voices: readonly RawVoice[];
  /** Pass explicitly in tests. Defaults to the live UA. */
  platform?: DevicePlatform;
}

/**
 * The buttons a user can tap for one language+gender, in the order the picker
 * renders them (hosted female grid first, then the relay male row).
 */
export function visibleChoiceIds(locale: VoiceLocale, gender: SynthGender): string[] {
  return [...selectTtsButtons(locale), ...selectRelayVoiceButtons(locale)]
    .filter((button) => button.deliveryGender === gender)
    .map((button) => button.id);
}

/** The platform this session is running on, or 'unknown' outside a browser. */
export function currentPlatform(): DevicePlatform {
  try {
    if (typeof navigator === 'undefined') return 'unknown';
    return platformFromUA(navigator.userAgent, navigator.maxTouchPoints ?? 0);
  } catch {
    return 'unknown';
  }
}

/**
 * Native, usable installed voices for a language+gender, in a stable order.
 *
 * A male button only accepts a voice the name identifies as male: an unlabeled
 * voice could be a woman, and that is the "male button, female voice" report.
 * A female button accepts unlabeled voices as a last resort because the UI
 * already allows an unlabeled OS voice to play (iPhone "Nicky"), but labelled
 * female voices always rank first.
 */
export function deviceCandidates(
  locale: VoiceLocale,
  gender: SynthGender,
  options: SynthFallbackOptions,
): { name: string; lang: string; gender: 'female' | 'male' | 'unknown' }[] {
  const platform = options.platform ?? currentPlatform();
  const inventory = buildInventory(options.voices, locale, platform);
  const native = inventory.voices.filter((voice) => voice.fit === 'native' && voice.usable);
  const exact = native.filter((voice) => voice.gender === gender);
  if (gender === 'male') return exact;
  return [...exact, ...native.filter((voice) => voice.gender === 'unknown')];
}

/**
 * Assign a device voice to every button of one language+gender.
 *
 * `choiceIds` must be in picker order (see {@link visibleChoiceIds}). When the
 * device has no voices at all the assignment names nothing and the caller
 * keeps its old behaviour (set `lang` and let the platform choose).
 */
export function planSynthFallback(
  locale: VoiceLocale,
  gender: SynthGender,
  choiceIds: readonly string[],
  options: SynthFallbackOptions,
): SynthFallbackAssignment[] {
  const candidates = deviceCandidates(locale, gender, options);
  return choiceIds.map((choiceId, index) => {
    if (!candidates.length) return { choiceId, voiceName: null, distinct: false };
    const ownerIndex = index % candidates.length;
    const ownerId = choiceIds[ownerIndex] ?? choiceId;
    return {
      choiceId,
      voiceName: candidates[ownerIndex]!.name,
      distinct: index < candidates.length,
      sharedWith: index < candidates.length ? undefined : ownerId,
    };
  });
}

/**
 * One button's assignment. A choice id that is not in the visible list (a
 * stale pin, a new language) is planned alone rather than silently sharing the
 * first voice with a button the user can see.
 */
export function planSynthFallbackForChoice(
  choiceId: string,
  locale: VoiceLocale,
  gender: SynthGender,
  options: SynthFallbackOptions,
): SynthFallbackAssignment {
  const visible = visibleChoiceIds(locale, gender);
  const index = visible.indexOf(choiceId);
  if (index === -1) {
    return planSynthFallback(locale, gender, [choiceId], options)[0]!;
  }
  return planSynthFallback(locale, gender, visible, options)[index]!;
}

/** Map choice id → assignment, for a picker render. */
export function synthFallbackMap(
  locale: VoiceLocale,
  gender: SynthGender,
  options: SynthFallbackOptions,
): Map<string, SynthFallbackAssignment> {
  const ids = visibleChoiceIds(locale, gender);
  return new Map(planSynthFallback(locale, gender, ids, options).map((row) => [row.choiceId, row]));
}

/**
 * True when every visible button of this language+gender has its own device
 * voice. False is the honest "this device cannot give all of these buttons a
 * different speaker" answer the picker states instead of hiding.
 */
export function deviceVoicesAreDistinct(
  locale: VoiceLocale,
  gender: SynthGender,
  options: SynthFallbackOptions,
): boolean {
  const ids = visibleChoiceIds(locale, gender);
  return planSynthFallback(locale, gender, ids, options).every((row) => row.distinct);
}
