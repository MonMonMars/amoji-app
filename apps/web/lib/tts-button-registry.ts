// The voice buttons the UI is allowed to render.
//
// This registry used to be built from a list of 58 Edge neural short names.
// Every one of them produced the SAME audio, because the Edge read-aloud
// endpoint refuses this app's client token and each tap fell through to the
// Google Translate MP3 tier, which selects a speaker with `tl` and has no
// voice-id parameter at all. Fifty-eight buttons, one sound.
//
// So the registry is now built from the voices that actually differ, and it is
// gated on the engine audit in voice-capability.ts: an engine whose status is
// not 'works' cannot become a button at all. That gate, not a comment, is what
// keeps a dead engine from reappearing here.

import type { GttsPitchTier } from './gtts-timbre';
import { type VoiceLocale } from './voice-catalog';
import { maleChoiceUnavailableReason } from './male-voice-route';
import {
  VOICE_CHOICES,
  allRelayFemaleChoices,
  allRelayLibraryChoices,
  allRelayMaleChoices,
  distinctSpeakerCount,
  distinctVoiceCount,
  edgeRelayAvailable,
  engineIsOffered,
  relayFemaleChoicesFor,
  relayLibraryChoicesFor,
  voiceChoiceById,
  voiceChoicesFor,
  type VoiceChoice,
} from './voice-capability';

export type TtsEngineId = 'gtts';

export interface TtsButtonVoice {
  /** Choice id, e.g. 'gtts:en-GB:f:mid'. */
  id: string;
  engine: TtsEngineId;
  locale: VoiceLocale;
  /** Google Translate `tl` — the actual speaker selector. */
  tl: string;
  /** Source speaker gender (female for every gTTS code this app ships). */
  deliveryGender: 'female' | 'male';
  /** Persona; only `mid` (natural) ships now that pitch reshaping is gone. */
  pitchTier: GttsPitchTier;
  /** Localized region label key, e.g. voiceRegionUk. */
  labelKey: VoiceChoice['labelKey'];
  /** Speaker name when the region label cannot tell two buttons apart. */
  label?: string;
  /** Per-language index, 1-based. */
  n: number;
  shipping: true;
  /**
   * The Edge neural voice this button is spoken by on the hosted tier.
   *
   * Every button carries one (see VoiceChoice.edgeVoiceId). It is REQUIRED
   * here so no caller can render a button whose neural id is unknown: an
   * unknown id falls back to one voice per (locale, gender), which is the
   * "many buttons, one sound" bug.
   */
  edgeVoiceId: string;
}

function toButton(choice: VoiceChoice): TtsButtonVoice {
  return {
    id: choice.id,
    engine: 'gtts' as const,
    locale: choice.locale,
    tl: choice.tl,
    deliveryGender: choice.deliveryGender,
    pitchTier: choice.pitchTier,
    labelKey: choice.labelKey,
    n: choice.n,
    shipping: true as const,
    edgeVoiceId: choice.edgeVoiceId ?? choice.tl,
  };
}

/** Shipping buttons only (no user-added extras). */
export const TTS_BUTTON_REGISTRY: readonly TtsButtonVoice[] = VOICE_CHOICES.filter((choice) =>
  engineIsOffered(choice.engine),
).map(toButton);

/** How many shipping free voices each language offers. */
export const TIER_A_COUNTS: Record<VoiceLocale, number> = {
  yue: distinctVoiceCount('yue'),
  zh: distinctVoiceCount('zh'),
  ja: distinctVoiceCount('ja'),
  en: distinctVoiceCount('en'),
};

/**
 * Buttons for a language (or every language when omitted).
 *
 * One button per real Google `tl` speaker. Every one is female; no pitch
 * variants and no male labels, because the MP3 is played unprocessed and the
 * endpoint has no male speaker. User-added extras from the Add pool are
 * included after shipping voices.
 */
export function selectTtsButtons(locale?: VoiceLocale): readonly TtsButtonVoice[] {
  const choices = locale ? voiceChoicesFor(locale) : [
    ...voiceChoicesFor('yue'),
    ...voiceChoicesFor('zh'),
    ...voiceChoicesFor('ja'),
    ...voiceChoicesFor('en'),
  ];
  return choices.filter((choice) => engineIsOffered(choice.engine)).map(toButton);
}

export function ttsButtonById(id: string): TtsButtonVoice | undefined {
  return selectTtsButtons().find((voice) => voice.id === id);
}

/**
 * The Google Translate speaker behind a `tl`, as an identity key.
 *
 * `yue` and `yue-HK` are the SAME speaker on the MP3 endpoint (measured: same
 * bytes), so two buttons carrying them are one voice whenever the neural
 * relay is unavailable. Every other shipped code is its own speaker.
 */
export function gttsSpeakerKey(tl: string): string {
  return tl === 'yue-HK' ? 'yue' : tl;
}

/**
 * True when another button in the same language names the same Google `tl`
 * speaker, so the MP3 tier cannot tell this button apart from it.
 *
 * Cantonese is the only language where this happens: `tl=yue` and `tl=yue-HK`
 * return one byte-identical MP3 (measured 2026-12-07, md5
 * C2E4522BB0B8E96C0E5D4F492174383B for both). The female free chain starts on
 * gTTS, so without this check the two Cantonese female buttons both play that
 * one Google woman — the owner's 2026-12-07 "two female cantonese voice still
 * sound the same" report.
 */
export function gttsSpeakerIsShared(locale: VoiceLocale, tl: string): boolean {
  const key = gttsSpeakerKey(tl);
  return selectTtsButtons(locale).filter((button) => gttsSpeakerKey(button.tl) === key).length > 1;
}

/**
 * The button that OWNS a Google speaker in a language — the first one that
 * names it. Everyone else whose `tl` collapses onto that same speaker is a
 * second label for one woman and must not be served by the MP3 tier at all.
 *
 * Ownership, not "who is pinned", is what makes the rule enforceable: it does
 * not depend on what the user tapped, so two buttons can never take turns
 * being the same voice.
 */
export function gttsSpeakerOwnerId(locale: VoiceLocale, tl: string): string | null {
  const key = gttsSpeakerKey(tl);
  return selectTtsButtons(locale).find((button) => gttsSpeakerKey(button.tl) === key)?.id ?? null;
}

/**
 * RULE 3, ENFORCED: this button may not be spoken by the Google MP3 tier,
 * because its `tl` resolves to a speaker another enabled button already owns.
 *
 * Cantonese is the only language where this happens (`tl=yue` and `tl=yue-HK`
 * return one byte-identical MP3, measured 2026-12-07). HiuGaai is a real,
 * different neural woman on the relay — 17 136 B / 2.86 s / F0 213 Hz vs
 * 19 152 B / 3.19 s / F0 222 Hz, spectral distance 0.389 — but on the MP3 tier
 * she would be HiuMaan's Google stand-in, which is exactly what the owner kept
 * hearing. So the gTTS tier is not a fallback for her: it is forbidden.
 *
 * This replaces `buttonNeedsNeuralFirst`, which still let gTTS speak when the
 * relay failed (a fail-open duplicate).
 */
export function buttonCannotUseGtts(
  locale: VoiceLocale,
  choiceId: string | null | undefined,
): boolean {
  const choice = voiceChoiceById(choiceId);
  if (!choice || choice.locale !== locale) return false;
  // A MALE Edge choice is never spoken by the MP3 tier either, but it has its
  // own route (Edge → installed male device voice) and that is decided in
  // male-voice-route. A FEMALE Edge choice (Xiaoyi) has NO honest fallback:
  // every gTTS `tl` this app ships is already owned by a female grid button in
  // the same language (zh-CN by Xiaoxiao), so the MP3 tier would be that other
  // woman under this label. Edge is her only tier — rule 3, fail closed.
  if (choice.engine === 'edge') return choice.deliveryGender === 'female';
  if (!choice.edgeVoiceId) return false;
  if (!gttsSpeakerIsShared(locale, choice.tl)) return false;
  return gttsSpeakerOwnerId(locale, choice.tl) !== choice.id;
}

/** @deprecated Use {@link buttonCannotUseGtts}. Kept for older callers/tests. */
export function buttonNeedsNeuralFirst(
  locale: VoiceLocale,
  choiceId: string | null | undefined,
): boolean {
  return buttonCannotUseGtts(locale, choiceId);
}

/**
 * Which tier a button is DELIVERED by, given whether the relay is usable now.
 *
 * `withheld` is the honest answer for a gTTS-prohibited button on a device
 * with no relay: it has no speaker of its own, so the row must not offer it
 * rather than let it borrow the other button's woman. Every caller that
 * renders a button or starts a chain should agree with this one function.
 */
export type ButtonDeliveryTier = 'gtts' | 'edge' | 'withheld';

export function deliveredButtonTier(
  locale: VoiceLocale,
  choiceId: string | null | undefined,
  relayHealthy: boolean,
): ButtonDeliveryTier {
  const choice = voiceChoiceById(choiceId);
  if (!choice) return 'withheld';
  if (choice.engine === 'edge' || (choice.id ?? '').startsWith('edge:')) {
    // A male Edge button falls back to an installed male device voice (see
    // male-voice-route). A FEMALE Edge button has no honest fallback: the
    // device voice is shared with the buttons it would duplicate, so without a
    // relay she is withheld rather than borrowed from another woman's row.
    if (choice.engine === 'edge' && choice.deliveryGender === 'female') {
      return relayHealthy ? 'edge' : 'withheld';
    }
    return 'edge';
  }
  if (!buttonCannotUseGtts(locale, choice.id)) return 'gtts';
  return relayHealthy ? 'edge' : 'withheld';
}

/**
 * Hosted buttons that can actually produce DIFFERENT audio on the tiers
 * available right now.
 *
 * With the Edge relay up, each button has its own neural id and all ship.
 * Without it, two buttons with the same Google `tl` speaker would be one
 * woman behind two labels — the owner's report. Keep the first and withhold
 * the duplicate instead of rendering it.
 *
 * The registry itself stays complete: canonic pins, the catalogue and the
 * tests still resolve every shipping id. Only the RENDERED row is trimmed.
 */
export function distinctHostedButtons(
  locale: VoiceLocale,
  relayAvailable: boolean,
): readonly TtsButtonVoice[] {
  const buttons = selectTtsButtons(locale);
  if (relayAvailable) return buttons;
  const seen = new Set<string>();
  return buttons.filter((button) => {
    const key = gttsSpeakerKey(button.tl);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Every neural voice the picker already offers for a language: the gTTS grid
 * (shipping seeds + user-added extras) plus the relay male row.
 *
 * The Settings page also renders the TTS keep/delete catalogue, and each of its
 * Edge rows has an audition button. A catalogue row whose voice is already in
 * this set would be a SECOND button for one resolved speaker — the owner's
 * "many voice buttons, but they are the same voice" report. The catalogue uses
 * this set to withhold that duplicate control; the keep/delete verdict and the
 * voice itself are untouched.
 */
export function pickerEdgeVoiceIds(locale: VoiceLocale): ReadonlySet<string> {
  return new Set(
    [
      ...selectTtsButtons(locale),
      ...selectRelayFemaleButtons(locale),
      ...selectRelayVoiceButtons(locale),
      ...selectRelayLibraryButtons(locale),
    ].map((button) => button.edgeVoiceId),
  );
}

/**
 * Edge neural buttons carried by the TTS relay: the male rows plus the one
 * female seed (Xiaoyi). Kept OUT of {@link selectTtsButtons} on purpose — that
 * list is the honest gTTS catalogue, every row a Google `tl` speaker. An Edge
 * speaker is a different engine with its own gate, so it gets its own selector
 * instead of quietly widening the gTTS contract. Empty whenever the relay is not
 * CONFIGURED, which is what keeps a static export with no relay from showing a
 * silent button. Each button carries `unavailableReason` when neither the relay
 * nor an installed device voice can speak it right now.
 */
export interface RelayVoiceButton extends Omit<TtsButtonVoice, 'engine' | 'tl' | 'edgeVoiceId'> {
  engine: 'edge';
  /** Edge neural short name; the actual speaker selector on the relay. */
  edgeVoiceId: string;
  /** Non-null when this button cannot produce its own speaker's sound right now. */
  unavailableReason?: string | null;
}

export function selectRelayVoiceButtons(locale?: VoiceLocale): readonly RelayVoiceButton[] {
  const choices = locale ? allRelayMaleChoices().filter((c) => c.locale === locale) : allRelayMaleChoices();
  return choices.map((choice) => ({
    id: choice.id,
    engine: 'edge' as const,
    locale: choice.locale,
    edgeVoiceId: choice.edgeVoiceId!,
    deliveryGender: choice.deliveryGender,
    pitchTier: choice.pitchTier,
    labelKey: choice.labelKey,
    label: choice.label,
    n: choice.n,
    shipping: true as const,
    unavailableReason: maleChoiceUnavailableReason(choice.locale),
  }));
}

/**
 * Relay FEMALE buttons (Edge neural, gated on the TTS relay) — currently the one
 * Mandarin seed, Xiaoyi.
 *
 * She must reach her own relay speaker and nothing else: her gTTS handle is
 * `zh-CN`, which Xiaoxiao's button already owns, so `buttonCannotUseGtts` marks
 * her neural-only and the chain fails closed instead of playing Xiaoxiao.
 * `unavailableReason` is set when the relay is configured but not usable right
 * now (breaker open), because unlike a male button she has no device-voice
 * fallback that would not duplicate another button.
 */
export function relayFemaleUnavailableReason(): string | null {
  return edgeRelayAvailable() ? null : 'needs the neural relay';
}

export function selectRelayFemaleButtons(locale?: VoiceLocale): readonly RelayVoiceButton[] {
  const choices = locale ? relayFemaleChoicesFor(locale) : allRelayFemaleChoices();
  return choices.map((choice) => ({
    id: choice.id,
    engine: 'edge' as const,
    locale: choice.locale,
    edgeVoiceId: choice.edgeVoiceId!,
    deliveryGender: choice.deliveryGender,
    pitchTier: choice.pitchTier,
    labelKey: choice.labelKey,
    label: choice.label,
    n: choice.n,
    shipping: true as const,
    unavailableReason: relayFemaleUnavailableReason(),
  }));
}

/**
 * LIBRARY buttons (J-128, owner 2026-12-13): every remaining servable Edge
 * speaker in the catalog that the grid and the two relay seed lists do not
 * already name.
 *
 * They are the same contract as Xiaoyi, because that is what they are: a
 * neural id with no honest Google stand-in. `unavailableReason` is set when the
 * relay is configured but not usable, and without a relay they do not exist at
 * all — `allRelayLibraryChoices()` is empty, so a static export with no relay
 * renders no dead chip. Nothing new is downloaded and no new dependency is
 * added: the ids were already in `VOICE_CATALOG`.
 */
export function selectRelayLibraryButtons(locale?: VoiceLocale): readonly RelayVoiceButton[] {
  const choices = locale ? relayLibraryChoicesFor(locale) : allRelayLibraryChoices();
  return choices.map((choice) => ({
    id: choice.id,
    engine: 'edge' as const,
    locale: choice.locale,
    edgeVoiceId: choice.edgeVoiceId!,
    deliveryGender: choice.deliveryGender,
    pitchTier: choice.pitchTier,
    labelKey: choice.labelKey,
    label: choice.label,
    n: choice.n,
    shipping: true as const,
    unavailableReason: relayFemaleUnavailableReason(),
  }));
}

/** Speaker label for a button: Google `tl`, or the Edge short name. */
export function ttsButtonSpeaker(voice: TtsButtonVoice | RelayVoiceButton): string {
  return voice.engine === 'edge' ? voice.edgeVoiceId : voice.tl;
}

/** Stable React key. Ids are already unique. */
export function ttsButtonKey(voice: { engine: string; id: string }): string {
  return `${voice.engine}:${voice.id}`;
}

/**
 * True when this language ships only one Google `tl` speaker (currently ja).
 * The picker no longer uses it to explain a row: a short FREE-TIER row is
 * explained by `showsFreeTierLimitNote()` in voice-capability, which counts
 * both genders. Kept because it is still the honest answer to "does this
 * language have more than one Google speaker?".
 */
export function isSingleVoiceLocale(locale: VoiceLocale): boolean {
  return distinctSpeakerCount(locale) <= 1;
}
