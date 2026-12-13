import type { Lang } from './prefs';
import {
  POKE_REACTION_SFX,
  type PokeReactionFamily,
  type PokeReactionGender,
  type PokeReactionTake,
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
 * The 7 live poke voices for MALE cast (J-118: owner 2026-12-13 「change the
 * poke voice of male characters」).
 *
 * Before this bank existed, male and female companions spoke the SAME seven
 * lines, and three of the seven read as a girl ("Hehe, that tickles",
 * 「嘻嘻，好痕呀」, 「ふふ、くすぐったい」) — the male characters were voiced by a
 * man and written as a girl, which is exactly the kind of thing the owner
 * hears as "88 is female". The female bank stays byte-identical (it is the
 * owner-approved set); this one is the male counterpart, same seven slots,
 * same rules: complete utterances, no body-part nouns, no continuity filler,
 * kid-safe, and Cantonese written the way a Hong Kong speaker actually reacts
 * out loud. A language missing here is a bug — every `Lang` must be present and
 * non-empty.
 */
export const POKE_LINES_MALE: Record<Lang, readonly string[]> = {
  yue: [
    '啊，俾你捉到。',
    '喂，偷襲唔係咁好喎。',
    '喂，好痕呀，停手先。',
    '你成日拮我，想點呀？',
    '下次叫我一聲先。',
    '我知你喺度，唔使咁大力。',
    '突然出手，真係會嚇到我。',
  ],
  zh: [
    '啊，被你发现了。',
    '喂，偷袭不太好吧。',
    '喂，好痒，先停手。',
    '你老戳我，想干嘛？',
    '下次先叫我一声。',
    '我知道你在，不用那么用力。',
    '突然来一下，真会吓到人。',
  ],
  ja: [
    'あ、やられた。',
    'おい、不意打ちはよくないよ。',
    'くすぐったい、ちょっと待って。',
    '何度もつつかないでくれ。',
    '次は先に声をかけてくれ。',
    'そこにいるのは分かってる。',
    '急にやられると驚くんだ。',
  ],
  en: [
    'Ah, you got me.',
    'Hey, no sneak attacks.',
    'Whoa, that tickles. Hold on.',
    'What are you poking me for?',
    'Just say my name next time.',
    "I know you're there. Easy.",
    'A hit like that really gets me.',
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

/** Which bank a poke speaks from. Matches the TTS gender of the character. */
export type PokeSpeechGender = 'female' | 'male';

/**
 * Deterministic pick: same lang + index always yields the same line, so a test
 * can assert the exact string (no Math.random, no time seed). The zone is
 * accepted for call-site compatibility but does NOT select a different bank.
 *
 * `gender` selects the bank: `male` companions speak `POKE_LINES_MALE`, so the
 * words match the voice the owner hears (J-118). Default `female` keeps every
 * pre-J-118 caller byte-identical.
 */
export function pokeSpeechLine(
  zone: string | undefined,
  lang: Lang,
  n = 0,
  gender: PokeSpeechGender = 'female',
): string {
  // `zone` is intentionally unused for the bank: the owner asked for the same
  // 7 voices at every body location. Keep the parameter so playPokeBurst's
  // existing signature (and its recorded SFX zone) stays unchanged.
  void zone;
  const table = gender === 'male' ? POKE_LINES_MALE : POKE_LINES;
  const bank = table[lang] ?? table.en;
  const i = Math.abs(Math.trunc(n)) % bank.length;
  return bank[i]!;
}

/**
 * The right-hand "poke voice" rail. Owner 2026-12-01: "the right buttons are
 * the poke voice, but 1 to 7 are the same, any others?" — seven TTS readings
 * of seven sentences are one voice, so they were heard as the same button.
 *
 * Owner 2026-12-05: "the poke sound on the right, keep 2 , 6, 7, and use either
 * 2 or 7 for the poke voice. and delete others, and move in new poke voice for
 * me to select." The rail keeps the chips numbered 2 (`oh`), 6 (`huh`) and 7
 * (`gasp`), drops 1/3/4/5, and carries four new voices (8–11) from the
 * 2026-12-02 pm batch.
 *
 * Owner 2026-12-06 round 2: 9 (`grunt`) is deleted, 10/11 gain genuine female
 * takes, and a new round follows. The rail renders only the chips that have a
 * take for the character's gender (see `pokeVoiceChipsFor`), so a silent chip
 * can no longer appear at all.
 *
 * Owner 2026-12-07: "for the poke voice on the right, delete 13, keep all
 * others. please add number to the voices in side the Poke voice button on the
 * right, so I can tell you which one to keep". Chip 13 (`smile`) is gone.
 *
 * Owner 2026-12-13 (J-137, re-confirmed): 「keep 2, delete 3, keep 4, keep 5,
 * delete 6, keep 7, delete 8, keep 9, delete 10, keep 11, keep 12」and 「add new
 * ones follow the biggest number」. The kept IDENTITIES are
 * `POKE_RAIL_KEEP_TAKES` in cma-reaction-gallery.ts and each seed carries the
 * number he spoke, so the rail keeps 2 / 4 / 5 / 7 / 9 / 11 / 12 with the
 * deleted slots empty, then appends the four library voices at 13–16. J-135 had
 * briefly renumbered the survivors to 1…11; that renumber is undone — the owner
 * confirmed his original numbers are still the ones he means. The body-poke
 * default is still `oh`; it is keyed by FAMILY, not by the number.
 *
 * They are one-shot SFX, not sentences: the rail plays the clip directly and
 * never routes it through `speak()`. `n` is the owner-facing number and
 * `variant` is the 0-based list index the rail callbacks pass around. The
 * `variant` index stays the index into the FULL `POKE_REACTION_SFX` list, even
 * when a gender filtered some chips out, so `n` and the callback never drift.
 *
 * `POKE_LINES` still answers a body-hit poke; it is deliberately not deleted.
 */
export interface PokeVoiceChip {
  /** Owner-facing rail number (2…12 with retired slots, then 13… — not the index). */
  n: number;
  /** Index into the rail's SFX list — the existing `pokeN`-style argument. */
  variant: number;
  /**
   * Reaction family. Two chips may share a family only when their recordings
   * differ and the second one carries a `take` name (`Gasp` / `Gasp · Woven`).
   */
  family: PokeReactionFamily;
  /** Short take name when the family repeats on the rail. */
  take?: string;
  /** Recorded takes; a missing gender means silence for that character. */
  takes: { female?: PokeReactionTake; male?: PokeReactionTake };
}

export const POKE_VOICE_CHIPS: readonly PokeVoiceChip[] = POKE_REACTION_SFX.map((sfx, variant) => ({
  n: sfx.n,
  variant,
  family: sfx.family,
  ...(sfx.take ? { take: sfx.take } : {}),
  takes: sfx.takes,
}));

/**
 * The chips the rail may render for a character gender.
 *
 * A chip with no take for that gender is not returned, so the UI cannot draw a
 * button that would play nothing. `variant` still indexes the full chip list,
 * which is why the rail passes `chip.variant` (not the filtered position) to
 * `playPokeRailSfx`.
 */
export function pokeVoiceChipsFor(gender: PokeReactionGender): readonly PokeVoiceChip[] {
  return POKE_VOICE_CHIPS.filter((chip) => chip.takes[gender] != null);
}

/**
 * The single "poke voice" — the reaction family a poke uses when no chip has
 * been picked.
 *
 * Owner 2026-12-05: "use either 2 or 7 for the poke voice." Chip 2 was `oh`.
 * `oh` was chosen because it is the most neutral reaction and the least jarring
 * when a poke fires repeatedly. Owner 2026-12-07: "all poke voice use number 2
 * for now" — this is the one family every character inherits, including cast
 * added later; no per-character mapping exists or should be added.
 *
 * J-137 (2026-12-13) restored the owner's original numbers: `oh` is chip #2
 * again, and the default is resolved by FAMILY here, never by number, so a
 * future renumber cannot move it.
 */
export const POKE_VOICE_DEFAULT_FAMILY: PokeReactionFamily = 'oh';

/** The default family's rail chip (variant index into `POKE_VOICE_CHIPS`). */
export const POKE_VOICE_DEFAULT_VARIANT: number =
  POKE_VOICE_CHIPS.find((c) => c.family === POKE_VOICE_DEFAULT_FAMILY)?.variant ?? 0;

/** The chip object the owner means by "the body-poke voice" — `oh`, now #1. */
export const POKE_VOICE_DEFAULT_CHIP: PokeVoiceChip | undefined =
  POKE_VOICE_CHIPS[POKE_VOICE_DEFAULT_VARIANT];

/** Owner-facing number of the body-poke default (2 — the number he named). */
export const POKE_VOICE_DEFAULT_NUMBER: number = POKE_VOICE_DEFAULT_CHIP?.n ?? 0;
