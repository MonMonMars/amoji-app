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
import { edgeVoiceIdForTier, type VoiceLocale } from './voice-catalog';
import { maleChoiceUnavailableReason } from './male-voice-route';
import {
  VOICE_CHOICES,
  allRelayMaleChoices,
  distinctSpeakerCount,
  distinctVoiceCount,
  engineIsOffered,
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
 * True when this button's named speaker is only reachable on the neural tier:
 * its Google `tl` is shared with another button AND it is not the language's
 * default neural id.
 *
 * The Cantonese pair is HiuMaan (the tier default, so its gTTS-first line is
 * honest) and HiuGaai (the second woman, which only Edge can produce). HiuGaai
 * must be tried on Edge before gTTS, or the shared Google speaker wins the race
 * and both buttons sound identical — even though the relay returns different
 * audio for the two neural ids (14 112 vs 15 408 bytes, 2.352 s vs 2.568 s on
 * 2026-12-07).
 */
export function buttonNeedsNeuralFirst(
  locale: VoiceLocale,
  choiceId: string | null | undefined,
): boolean {
  const choice = voiceChoiceById(choiceId);
  if (!choice || choice.locale !== locale) return false;
  const edgeId = choice.edgeVoiceId;
  if (!edgeId) return false;
  if (!gttsSpeakerIsShared(locale, choice.tl)) return false;
  return edgeId !== edgeVoiceIdForTier(locale, choice.deliveryGender, choice.pitchTier);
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
    [...selectTtsButtons(locale), ...selectRelayVoiceButtons(locale)].map((button) => button.edgeVoiceId),
  );
}

/**
 * Relay male buttons (Edge neural, gated on the TTS relay).
 *
 * Kept OUT of {@link selectTtsButtons} on purpose. That list is the honest
 * gTTS catalogue — every row is a Google `tl` speaker — and the audit tests
 * pin it to exactly those speakers. A male Edge voice is a different engine
 * with its own gate, so it gets its own selector instead of quietly widening
 * the gTTS contract. Empty whenever the relay is not CONFIGURED, which is what
 * keeps a static export with no relay from showing a silent male button. Each
 * button carries `unavailableReason` when neither the relay nor an installed
 * male device voice can speak it right now (breaker open on a PC with no
 * male OS voice) — the row disables it instead of offering a dead option.
 */
export interface RelayVoiceButton extends Omit<TtsButtonVoice, 'engine' | 'tl' | 'edgeVoiceId'> {
  engine: 'edge';
  /** Edge neural short name; the actual speaker selector on the relay. */
  edgeVoiceId: string;
  /** Non-null when this button cannot produce a MALE sound right now. */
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
    n: choice.n,
    shipping: true as const,
    unavailableReason: maleChoiceUnavailableReason(choice.locale),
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
