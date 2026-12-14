// J-125 — the male poke voice: what was ugly, what is now shipped, and how the
// owner picks a different one.
//
// Owner, verbatim (2026-12-13):
//   「the male poke voice is now super ugly, please find me new ones and let me select」
//
// ── MEASURED CAUSE (not a guess) ───────────────────────────────────────────
// The live male poke was NOT a female neural pitched down. Male Cantonese is
// `zh-HK-WanLungNeural` — a real male neural — and `male-voice-route.ts` drops
// the line rather than borrow a woman's speaker. The "ugly" is the POKE'S OWN
// CONTOUR:
//
//   `playPokeBurst` spoke every line with `{ surprise: 0.62 }` at intensity
//   1.05, the female reaction colour. On the Edge tier that becomes:
//     emotionProsody('surprise', 0.62).pitch = 0.30 × 0.69125 = +0.2074
//     amp = 1 + 0.5 × (1.05 − 1)                = 1.025
//     exprScale = 0.8 + 0.2 × expr (new cast 1) = 1.0
//     pitchDelta = 0.2074 × 1.0 × 1.025         = +0.2126  (~+21%, +3.4 st)
//     rateDelta  = 0.0968 × 1.0 × 1.025         = +0.0992  (~+10% faster)
//   That lift is added on top of the character's pitch tier. A relay male
//   choice is always `pitchTier: 'mid'` (`allRelayMaleChoices`), so the tier
//   term is 0 — the +0.2126 is the whole lift. `edge-cast.ts` says plainly: "A
//   positive lift on a male neural (WanLung especially) reads as female."
//
// So the rejected configuration is **`{ surprise: 0.62 }` at intensity 1.05 on
// a male line** — a +0.21 pitch lift and ~10% more pace on the one male
// Cantonese voice, which push him into a bright, strained register. The fix is
// not a new number on the same knob: a man's poke is spoken with NEUTRAL pitch
// and a small pace lift.
//
// ── CORRECTION (2026-12-14 recovery): an empty hint bag was not enough
// The first version of this module shipped `MALE_POKE_PROSODY` with no
// `emotionHints` and recorded that "the lexicon was checked: none of the 7
// lines in any of the 4 languages matches an analyzeText mood". That check was
// wrong, and `speak()` does not take its emotion from these hints alone — it
// merges `analyzeText()` of the line into them first (`voice.ts`, the
// `mergedHints` block), then derives the dominant emotion from the merged bag.
// Measured on the shipped banks:
//
//   en 「Whoa, that tickles. Hold on.」 → surprise 0.6 → pitchDelta +0.2025
//   ja 「急にやられると驚くんだ。」        → fear 0.7     → pitchDelta +0.1210
//
// +0.2025 is the rejected +0.2126 lift, almost exactly, on the one line an
// English male would hear most often. So `MALE_POKE_PROSODY.neutralPitch` now
// states the decision explicitly and `speak()` honours it for the whole line,
// whatever the words imply. `pokeLineLexiconPitch()` exists so a test proves
// the words would have lifted him and the shipped plan does not.
//
// ── WHAT CAN BE PICKED ─────────────────────────────────────────────────────
// There is exactly ONE free male Cantonese neural (WanLung); the relay pool
// serves no other zh-HK male. The genuinely different male speakers are
// Mandarin (3 seeds), Japanese (1) and English (3 seeds). They are real free
// Edge voices and can be auditioned in their own language, but a Mandarin/
// Japanese/English man reading a Cantonese poke line mispronounces it — hence
// `weak`.
//
// IMPORTANT, and stated so nobody ships a second picker: **the list below is
// not a new selection surface.** It is exactly `RELAY_MALE_SEEDS`, which the
// TTS voice rail already renders as numbered, tap-to-audition chips (a test
// pins the two lists together). `railNumber` is the number he already sees
// there. This module's job is the PROSODY DECISION and the drift guard; the
// picker was shipped before it. A separate male-poke picker would be the
// "two competing mechanisms" mistake.

import { analyzeText } from '@amoji/emotion-core';
import { isMaleNeuralVoice, type VoiceLocale } from './voice-catalog';
import { emotionProsody } from './emotion-prosody';

export type MalePokeGender = 'female' | 'male';

export interface MalePokeVoiceOption {
  /** Spoken number (`MP1`…), stable across releases. */
  n: number;
  /** `mp1` … `mpN` — the id the owner names. */
  id: string;
  locale: VoiceLocale;
  /** Real Edge neural short name. */
  edgeVoiceId: string;
  /** Human label for the ledger / audit, never UI copy. */
  label: string;
  /** SSML pitch delta applied to the poke line (see the band below). */
  pitch: number;
  /** SSML rate delta applied to the poke line. */
  rate: number;
  /**
   * Number the same chip carries on that language's voice rail, 1-based.
   * `allRelayMaleChoices()` numbers males after the female buttons of the same
   * language (`yue` #1–#2 → WanLung #3; `zh` #1–#3 → #4–#6; `ja` #1 → Keita #2;
   * `en` #1–#3 → #4–#6). Two options can share a number in different languages.
   */
  railNumber: number;
  /**
   * True when this is a poor choice FOR A CANTONESE POKE: it is a real male
   * speaker, but he reads the Cantonese line in Mandarin/Japanese/English and
   * mispronounces it. Full strength only when the app language matches him.
   */
  weak?: boolean;
}

/**
 * The non-artifact pitch band a male poke voice may use.
 *
 *  · `max = +0.10` — a positive lift on WanLung/Keita reads female
 *    (`lib/edge-cast.ts`: "A positive lift on a male neural (WanLung
 *    especially) reads as female"). The rejected poke contour added **+0.2126**.
 *  · `min = −0.14` — the deepest male pitch that ever shipped (the J-108
 *    ladder); below it the formants move far enough to read as a monster.
 *
 * Every shipped option sits at 0. The band exists so a future option cannot
 * silently reintroduce the rejected lift.
 */
export const MALE_POKE_PITCH_BAND = { min: -0.14, max: 0.10 } as const;

/**
 * Free male Edge speakers the picker can actually audition, in a stable order.
 *
 * One real speaker per line. The first of each locale is that language's
 * shipped default (it is also the first `RELAY_MALE_SEEDS` entry — a test pins
 * the two lists together so this cannot drift).
 */
export const MALE_POKE_VOICE_OPTIONS: readonly MalePokeVoiceOption[] = [
  // Cantonese — the only free male zh-HK neural. This is the shipped default.
  { n: 1, id: 'mp1', locale: 'yue', edgeVoiceId: 'zh-HK-WanLungNeural', label: 'WanLung · Cantonese', pitch: 0, rate: 0, railNumber: 3 },
  // Mandarin — three really different men the relay serves (Yunxia is cute/
  // cartoon and is deliberately not a rail seed).
  { n: 2, id: 'mp2', locale: 'zh', edgeVoiceId: 'zh-CN-YunjianNeural', label: 'Yunjian · Mandarin', pitch: 0, rate: 0, railNumber: 4, weak: true },
  { n: 3, id: 'mp3', locale: 'zh', edgeVoiceId: 'zh-CN-YunxiNeural', label: 'Yunxi · Mandarin', pitch: 0, rate: 0, railNumber: 5, weak: true },
  { n: 4, id: 'mp4', locale: 'zh', edgeVoiceId: 'zh-CN-YunyangNeural', label: 'Yunyang · Mandarin', pitch: 0, rate: 0, railNumber: 6, weak: true },
  // Japanese — the only reachable male.
  { n: 5, id: 'mp5', locale: 'ja', edgeVoiceId: 'ja-JP-KeitaNeural', label: 'Keita · Japanese', pitch: 0, rate: 0, railNumber: 2, weak: true },
  // English — three regional men.
  { n: 6, id: 'mp6', locale: 'en', edgeVoiceId: 'en-US-GuyNeural', label: 'Guy · English (US)', pitch: 0, rate: 0, railNumber: 4, weak: true },
  { n: 7, id: 'mp7', locale: 'en', edgeVoiceId: 'en-GB-RyanNeural', label: 'Ryan · English (UK)', pitch: 0, rate: 0, railNumber: 5, weak: true },
  { n: 8, id: 'mp8', locale: 'en', edgeVoiceId: 'en-AU-WilliamMultilingualNeural', label: 'William · English (AU)', pitch: 0, rate: 0, railNumber: 6, weak: true },
];

/** The option shipped until the owner names a number. `MP1` = WanLung natural. */
// DEFAULT until the owner picks (J-125).
export const DEFAULT_MALE_POKE_VOICE_ID = 'mp1';

/** The per-locale default (the first seeded man for that language). */
export function defaultMalePokeVoice(locale: VoiceLocale): MalePokeVoiceOption {
  return MALE_POKE_VOICE_OPTIONS.find((option) => option.locale === locale)
    ?? MALE_POKE_VOICE_OPTIONS[0]!;
}

export function malePokeVoiceById(id: string | null | undefined): MalePokeVoiceOption | null {
  if (!id) return null;
  return MALE_POKE_VOICE_OPTIONS.find((option) => option.id === id) ?? null;
}

/** Edge choice id a rail tap / audition uses for this option. */
export function malePokeVoiceChoiceId(option: MalePokeVoiceOption): string {
  return `edge:${option.edgeVoiceId}`;
}

/** True when every option names a male neural and sits inside the band. */
export function malePokeVoiceIsValid(option: MalePokeVoiceOption): boolean {
  return isMaleNeuralVoice(option.edgeVoiceId)
    && option.pitch >= MALE_POKE_PITCH_BAND.min
    && option.pitch <= MALE_POKE_PITCH_BAND.max;
}

// ── poke prosody, male vs female ───────────────────────────────────────────

/**
 * How `playPokeBurst` speaks the line. Female keeps the owner-approved
 * `surprise` reaction exactly; male deliberately drops the pitch contour.
 */
export interface PokeProsodyPlan {
  /** Emotion hints for `speak()`; undefined = neutral, i.e. zero pitch delta. */
  emotionHints?: Record<string, number>;
  intensity: number;
  rateBias: number;
  /**
   * True → `speak()` must speak this line with a pitch contour of exactly
   * zero, whatever emotion it derives from the WORDS.
   *
   * This is not the same lever as `emotionHints: undefined`. `speak()` merges
   * its own `analyzeText()` lexicon into the hints before it computes pitch, so
   * a line whose own words read as surprise still lifts a man: measured, the
   * shipped English male line "Whoa, that tickles. Hold on." derives
   * `surprise 0.6` from the lexicon alone and produced **+0.2025** pitch — the
   * rejected lift (+0.2126) almost exactly, on the one line he would hear most.
   * The Japanese line 「急にやられると驚くんだ。」 derived `fear 0.7` →
   * **+0.1210**. A per-line word check cannot fix that (the words are the
   * owner's own reaction), so the decision has to travel as an explicit
   * "no pitch contour" instruction instead of as an empty hint bag.
   */
  neutralPitch?: boolean;
}

/** The owner-approved female reaction (unchanged by J-125). */
export const FEMALE_POKE_PROSODY: PokeProsodyPlan = {
  emotionHints: { surprise: 0.62 },
  intensity: 1.05,
  rateBias: 0,
};

/**
 * @deprecated The rejected configuration: the female `surprise` contour applied
 * to a man. It adds +0.2126 pitch to WanLung and is why the owner called the
 * male poke "super ugly". Kept ONLY so a test can assert it is above the band;
 * no shipping path may use it.
 */
export const REJECTED_MALE_SURPRISE_WEIGHT = 0.62;

/**
 * Male poke: neutral pitch (no contour), plus a 6% pace lift so the line still
 * reads as a reaction rather than a flat narration.
 *
 * `neutralPitch` is what makes this true. An empty `emotionHints` bag is NOT
 * enough: `speak()` merges the line's own lexicon in, and two of the seven
 * authored male lines read as an emotion on their own words (measured above).
 */
export const MALE_POKE_PROSODY: PokeProsodyPlan = {
  intensity: 1,
  rateBias: 0.06,
  neutralPitch: true,
};

export function pokeProsodyFor(gender: MalePokeGender): PokeProsodyPlan {
  return gender === 'male' ? MALE_POKE_PROSODY : FEMALE_POKE_PROSODY;
}

/**
 * The Edge pitch delta a plan produces for a NEW-CAST character (exprScale 1).
 * Mirrors the `speak()` maths so the band assertion is about the real number,
 * not a copy of a constant. Expressive presets only scale it further.
 *
 * A `neutralPitch` plan is exactly 0 by construction: `speak()` suppresses the
 * contour for the whole line, including any emotion the WORDS imply.
 */
export function pokePlanPitch(plan: PokeProsodyPlan): number {
  if (plan.neutralPitch) return 0;
  const hints = Object.entries(plan.emotionHints ?? {});
  if (!hints.length) return 0;
  const [emotion, weight] = hints.sort((a, b) => b[1] - a[1])[0]!;
  const amp = 1 + 0.5 * Math.max(0, plan.intensity - 1);
  return emotionProsody(emotion, weight).pitch * amp;
}

/**
 * The pitch delta a NON-neutral plan would produce if it were asked to speak
 * `text`, i.e. the number `speak()` computes after merging the line's own
 * lexicon. Exported so a test can prove that the words alone would have lifted
 * a man, and that the shipped plan does not.
 */
export function pokeLineLexiconPitch(text: string, intensity = 1): number {
  const lex = analyzeText(text) as Record<string, number>;
  const entries = Object.entries(lex);
  if (!entries.length) return 0;
  const [emotion, weight] = entries.sort((a, b) => b[1] - a[1])[0]!;
  const amp = 1 + 0.5 * Math.max(0, intensity - 1);
  return emotionProsody(emotion, weight).pitch * amp;
}
