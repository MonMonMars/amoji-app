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
//   3. A button whose device voice is already owned by an EARLIER button is
//      REMOVED from the rendered row (owner decision 2026-12-05: "Delete the
//      duplicate buttons."). It is not a second label over one speaker. See
//      `trimSynthPlan()` below: an annotated duplicate is still a duplicate.
//   4. The one exception is transient. When the device reports FEWER voices
//      than the row was built for (a mid-session `voiceschanged` shrink), the
//      surplus button stays and carries the honest shared note, because
//      yanking a control the user can already see is worse than explaining
//      the limit. It never applies on a first build: that build simply omits.
//   5. The device decides the row only when the neural relay is unavailable.
//      With the relay up, every hosted button is its own Edge id, so the two
//      Cantonese neurals (HiuGaai, HiuMaan) both stay even on a device that
//      lists one Cantonese system voice.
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
   * True when no earlier button in the same language+gender maps to this
   * voice. False means the device has fewer distinct voices than the row has
   * buttons; `sharedWith` names the earlier owner. Such a button is OMITTED
   * from the rendered row — the only case it is kept and annotated is the
   * transient mid-session shrink in `trimSynthPlan()`.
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
 * One row, trimmed to one button per device speaker.
 *
 * Omission is the policy (owner 2026-12-05). A button whose `voiceName` was
 * already claimed by an earlier button is DROPPED, never rendered as a second
 * label over the same speaker. A button with no known voice is kept: an empty
 * or unpopulated `speechSynthesis` list proves nothing, and hiding a hosted
 * button on no evidence is worse than showing it.
 *
 * `builtFor` is the number of distinct voices this row was BUILT for. When the
 * device later reports fewer (a transient `voiceschanged` shrink), the first
 * `builtFor` buttons stay and are returned in `labelled` so the picker can
 * explain the temporary sharing instead of making a visible button vanish.
 * Leave it out for a first build: that is a plain omission.
 */
export interface TrimmedSynthPlan {
  /** Buttons that stay on the row, in input order. */
  keep: string[];
  /** Duplicate buttons removed from the row. */
  omitted: string[];
  /** Kept buttons that share a voice with an earlier one (transient only). */
  labelled: string[];
}

export function trimSynthPlan(
  assignments: readonly SynthFallbackAssignment[],
  options: { builtFor?: number } = {},
): TrimmedSynthPlan {
  const keep: string[] = [];
  const omitted: string[] = [];
  const labelled: string[] = [];
  const owners = new Set<string>();
  const limit = Math.max(0, options.builtFor ?? 0);
  let claimed = 0;
  for (const row of assignments) {
    if (!row.voiceName) {
      // No voice known for this device: nothing is claimed, so nothing is a
      // proven duplicate. Keep the hosted button rather than hide it blind.
      keep.push(row.choiceId);
      continue;
    }
    if (!owners.has(row.voiceName)) {
      owners.add(row.voiceName);
      claimed += 1;
      keep.push(row.choiceId);
      continue;
    }
    if (claimed < limit) {
      // TRANSIENT: this row was built for more speakers than the device
      // reports right now. Keep the button and label it.
      claimed += 1;
      keep.push(row.choiceId);
      labelled.push(row.choiceId);
      continue;
    }
    omitted.push(row.choiceId);
  }
  return { keep, omitted, labelled };
}

/** The minimal shape `planRenderedRow` needs from a registry button. */
export interface RowButtonLike {
  id: string;
  deliveryGender: SynthGender;
}

export interface RowPlanInput {
  locale: VoiceLocale;
  /**
   * True when the neural relay can speak every hosted button. Then each
   * button resolves to its OWN Edge id, so the device voice is a fallback
   * that never decides the row: nothing is trimmed.
   */
  relayAvailable: boolean;
  /** Hosted buttons, already trimmed by `distinctHostedButtons()`. */
  hosted: readonly RowButtonLike[];
  /** Relay male buttons (empty when no relay is configured). */
  male: readonly RowButtonLike[];
  /**
   * J-128 library buttons — every remaining servable Edge speaker. Empty when
   * no relay is configured, so they never reach a device-voice fallback.
   */
  library?: readonly RowButtonLike[];
  /** Raw `speechSynthesis.getVoices()`. Empty means "not known", not "none". */
  voices: readonly RawVoice[];
  platform?: DevicePlatform;
  /** Previous high-water mark for this locale+gender row. */
  builtFor?: Partial<Record<SynthGender, number>>;
}

export interface RowPlan {
  /** Button ids that stay on the row, in registry order. */
  kept: string[];
  /** Duplicate buttons removed from the row. */
  omitted: string[];
  /** Kept buttons that share a voice (transient shrink only). */
  labelled: string[];
  /** Device assignment for every planned button (empty when nothing planned). */
  assignments: Map<string, SynthFallbackAssignment>;
  /**
   * Updated high-water mark. Feed it back on the next render so a mid-session
   * shrink keeps the row's buttons and labels them instead of hiding them.
   */
  builtFor: Partial<Record<SynthGender, number>>;
}

/**
 * Decide which buttons a language row may actually render.
 *
 * Without the relay, each hosted button is only guaranteed a distinct speaker
 * down to the Google `tl` (handled by `distinctHostedButtons`) and then the
 * device voice. So the device plan decides the row: a button whose speaker an
 * earlier button already owns is omitted. With the relay every hosted button
 * has its own neural id, so all of them stay — Cantonese keeps both HiuGaai
 * and HiuMaan on a device that only has one system Cantonese voice, because
 * the buttons really are two women on the tier that plays first.
 */
export function planRenderedRow(input: RowPlanInput): RowPlan {
  const buttons = [...input.hosted, ...input.male, ...(input.library ?? [])];
  const builtFor: Partial<Record<SynthGender, number>> = { ...input.builtFor };
  const assignments = new Map<string, SynthFallbackAssignment>();
  const result: RowPlan = {
    kept: buttons.map((button) => button.id),
    omitted: [],
    labelled: [],
    assignments,
    builtFor,
  };
  // The relay makes every hosted button its own neural speaker; a device
  // fallback cannot change that, so there is nothing to omit.
  if (input.relayAvailable || input.voices.length === 0) return result;

  const omitted: string[] = [];
  const labelled: string[] = [];
  for (const gender of ['female', 'male'] as const) {
    const ids = buttons.filter((button) => button.deliveryGender === gender).map((button) => button.id);
    if (!ids.length) continue;
    const plan = planSynthFallback(input.locale, gender, ids, {
      voices: input.voices,
      platform: input.platform,
    });
    for (const row of plan) assignments.set(row.choiceId, row);
    const distinctNow = new Set(
      plan.map((row) => row.voiceName).filter((name): name is string => !!name),
    ).size;
    // Max, not replacement: growth shows more buttons, a shrink keeps the
    // ones already on screen and labels them as transient.
    const highWater = Math.max(builtFor[gender] ?? 0, distinctNow);
    builtFor[gender] = highWater;
    const trimmed = trimSynthPlan(plan, { builtFor: highWater });
    omitted.push(...trimmed.omitted);
    labelled.push(...trimmed.labelled);
  }
  const omittedSet = new Set(omitted);
  const kept = buttons.map((button) => button.id).filter((id) => !omittedSet.has(id));
  return { kept, omitted, labelled, assignments, builtFor };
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

/**
 * True when every visible button of this language+gender has its own device
 * voice. False is the honest "the device cannot give all of these buttons a
 * different speaker" answer — the row then omits the surplus (see
 * {@link planRenderedRow}), not labels it.
 */
export function deviceVoicesAreDistinct(
  locale: VoiceLocale,
  gender: SynthGender,
  options: SynthFallbackOptions,
): boolean {
  const ids = visibleChoiceIds(locale, gender);
  return planSynthFallback(locale, gender, ids, options).every((row) => row.distinct);
}
