import type { Lang } from './prefs';
import {
  POKE_RAIL_FAMILIES,
  pokeReactionSfx,
  type PokeReactionFamily,
} from './cma-reaction-gallery';

/**
 * Short spoken reactions for a poke.
 *
 * WHY THIS FILE EXISTS (owner report 2026-11-29: "the poke talk is very weird,
 * not make sense"). The old spoken line was built by
 * `pokeBurstSpokenLine()` in lib/voice.ts:
 *
 *   profilePokeLine(id, lang, n, zone)   // motif lead + personality wrap + zone noun
 *     -> pokeLineForSpeech(raw, lang)    // strips ONLY the motif lead
 *     -> reaction.split(/[.!?。！？\n]/)[0]  // first clause
 *
 * A real yue string from that path was
 *   「我鍾意茶。 哦……我個頭。我有少少驚喜。係咪打招呼呀？」
 * which became the spoken line 「哦……我個頭」 — the character blurted out a
 * bare body-part label ("oh… my head", "肩", "my badge") with no sentence
 * around it. That is the nonsense the owner heard.
 *
 * These lines are HAND-WRITTEN, one short sentence each, with no lead motif, no
 * template slots, no "where was I" continuity and no reaction to a question
 * nobody asked. They are deliberately lossless for the "is it a real
 * utterance" check (`loadingFillerKind`): every entry is more than an
 * interjection.
 *
 * Cantonese is the owner's first language, so the `yue` bank is written the way
 * a Hong Kong speaker actually reacts out loud, not a translation of the zh
 * line. Keep that property when editing.
 *
 * 2026-12-01 owner decision: "only the 7 poke voice can use, delete all others,
 * and use 7 for all body locations poke voice". So the live bank is exactly
 * SEVEN zone-agnostic lines. A poke on the head, the side, the hand or the front
 * all draw from this one bank; `pokeSpeechZone()` is kept only because the
 * impact SFX still picks a recorded clip per body zone, and because the
 * body-location concept is likely to return when more voices exist.
 *
 * Extra candidates the owner asked to have ready ("fine more poke voice for me
 * to select") live in `POKE_VOICE_POOL` below. NOTHING consumes that pool: it is
 * not on the rail, not spoken, not selectable yet.
 */
export type PokeSpeechZone = 'head' | 'side' | 'front';

export const POKE_SPEECH_ZONES: readonly PokeSpeechZone[] = ['head', 'side', 'front'] as const;

/**
 * The 7 live poke voices. Every line must work for ANY body location, so none
 * may name a body part (no head, side, waist, "my badge").
 */
export const POKE_LINES: Record<Lang, readonly string[]> = {
  yue: [
    '哎呀，你掂到我喇。',
    '喂，做咩偷襲我呀？',
    '嘻嘻，好痕呀。',
    '你唔好成日拮我啦。',
    '下次講聲先啦。',
    '我知你喺度。',
    '咁樣好易嚇親我。',
  ],
  zh: [
    '哎哟，你碰到我了。',
    '喂，干嘛偷袭我呀？',
    '嘻嘻，好痒呀。',
    '你别老戳我啦。',
    '下次先说一声啦。',
    '我知道你在。',
    '这样很容易吓到我。',
  ],
  ja: [
    'あっ、触ったね。',
    'ちょっと、急に驚かさないで。',
    'ふふ、くすぐったい。',
    '何度もつつかないでよ。',
    '次は先に言ってね。',
    'そこにいるのは分かってるよ。',
    'そういうの、びっくりするから。',
  ],
  en: [
    'Ooh, you got me.',
    'Hey, sneaking up on me?',
    'Hehe, that tickles.',
    'Stop poking me all the time.',
    'Say something first next time.',
    "I know you're there.",
    'That startles me, you know.',
  ],
};

/**
 * Extra authored candidates for a future owner picker. Deliberately NOT wired:
 * `POKE_VOICE_CHIPS` (and therefore the right rail) never reads this pool.
 * Same quality bar as `POKE_LINES`: complete utterances, no body-part nouns,
 * no continuity filler, distinct from the live seven.
 */
export const POKE_VOICE_POOL: Record<Lang, readonly string[]> = {
  yue: [
    '喂，你搵我有事呀？',
    '哈哈，你估我唔到呀？',
    '咦，你想玩呀？',
    '咁突然，我未準備好。',
    '你好似好悶咁喎。',
    '講啦，我聽住。',
    '唔好意思，我啱啱發緊夢。',
    '你再拮，我就走啦。',
  ],
  zh: [
    '喂，你找我有事吗？',
    '哈哈，没想到吧？',
    '咦，你想玩呀？',
    '这么突然，我还没准备好。',
    '你好像很闷哦。',
    '说吧，我听着。',
    '不好意思，我刚在发呆。',
    '你再戳，我就走啦。',
  ],
  ja: [
    'ねえ、何か用？',
    'ふふ、驚いた？',
    'あれ、遊びたいの？',
    '急すぎて、まだ心の準備が。',
    '退屈そうだね。',
    'どうぞ、聞いてるよ。',
    'ごめん、ぼんやりしてた。',
    'またつついたら、行っちゃうよ。',
  ],
  en: [
    'Hey, did you need me?',
    "Ha, didn't see that coming.",
    'Oh, you want to play?',
    "That was sudden, I wasn't ready.",
    'You seem bored.',
    "Go on, I'm listening.",
    'Sorry, I was daydreaming.',
    "Poke me again and I'll go.",
  ],
};

/**
 * Map any poke zone id to one of the three recorded-impact buckets.
 *
 * `lib/poke-zones.ts` has a much finer grid (armL, thighR, …) and the torso /
 * back ids differ per rig. The SPOKEN bank is zone-agnostic now, but the impact
 * SFX still needs a coarse place to land, so this mapping stays.
 */
export function pokeSpeechZone(zone: string | undefined): PokeSpeechZone {
  switch (zone) {
    case 'head':
      return 'head';
    case 'side':
    case 'armL':
    case 'armR':
    case 'hand':
    case 'legL':
    case 'legR':
    case 'foot':
      return 'side';
    default:
      return 'front';
  }
}

/**
 * Deterministic pick: same lang + index always yields the same line, so a test
 * can assert the exact string (no Math.random, no time seed). The zone is
 * accepted for call-site compatibility but does NOT select a different bank.
 */
export function pokeSpeechLine(zone: string | undefined, lang: Lang, n = 0): string {
  // `zone` is intentionally unused for the bank: the owner asked for the same
  // 7 voices at every body location. Keep the parameter so playPokeBurst's
  // existing signature (and its recorded SFX zone) stays unchanged.
  void zone;
  const bank = POKE_LINES[lang] ?? POKE_LINES.en;
  const i = Math.abs(Math.trunc(n)) % bank.length;
  return bank[i]!;
}

/**
 * The right-hand "poke voice" rail. Owner 2026-12-01: "the right buttons are
 * the poke voice, but 1 to 7 are the same, any others?" — seven TTS readings
 * of seven sentences are one voice, so they were heard as the same button.
 *
 * The seven chips are now seven DISTINCT recorded reaction families
 * (`POKE_RAIL_FAMILIES`: ouch / oh / ah / grunt / argh / huh / gasp). They are
 * one-shot SFX, not sentences: the rail plays the clip directly and never
 * routes it through `speak()`. `n` and `variant` keep their old 1..7 / 0..6
 * meaning, so the rail markup and callbacks stay stable.
 *
 * `POKE_LINES` still answers a body-hit poke; it is deliberately not deleted.
 */
export interface PokeVoiceChip {
  /** Stable 1-based rail number. */
  n: number;
  /** Index into the rail's SFX list — the existing `pokeN`-style argument. */
  variant: number;
  /** Distinct reaction family, so two chips can never share one sound. */
  family: PokeReactionFamily;
  /**
   * Default (female) take, or `null` when the family has no female recording
   * (chip 5, `argh`). The sound a male character hears is resolved per gender
   * at tap time by `poke-rail-sfx.ts`, never from this field.
   */
  code: string | null;
  /** Filename of the default take under /voice-clips/cma-reaction/. */
  file: string | null;
}

/**
 * Seven chips, seven families, owner numbering preserved (J-035).
 *
 * Built from `POKE_RAIL_FAMILIES` rather than from a per-gender table so the
 * rail is always seven slots even when a family has no recording for one
 * gender. A slot with no take for the character on stage is silent — the
 * accepted behaviour, not a hole to fill with the other gender's voice.
 */
export const POKE_VOICE_CHIPS: readonly PokeVoiceChip[] = POKE_RAIL_FAMILIES.map(
  (family, variant) => {
    const female = pokeReactionSfx(family, 'female');
    return {
      n: variant + 1,
      variant,
      family,
      code: female?.code ?? null,
      file: female?.file ?? null,
    };
  },
);
