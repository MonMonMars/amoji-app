import type { Lang } from './prefs';

/**
 * Short spoken reactions for a poke, keyed by the body zone that was hit.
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
 */
export type PokeSpeechZone = 'head' | 'side' | 'front';

export const POKE_SPEECH_ZONES: readonly PokeSpeechZone[] = ['head', 'side', 'front'] as const;

export const POKE_LINES: Record<PokeSpeechZone, Record<Lang, readonly string[]>> = {
  head: {
    yue: ['哎吔，拮親我個頭。', '喂，唔好拮頭啦。', '哎呀，好痕呀。'],
    zh: ['哎哟，戳到我头了。', '喂，别戳头啦。', '哎呀，好痒呀。'],
    ja: ['あっ、頭つついた。', 'ちょっと、頭はやめて。', 'いてっ、くすぐったい。'],
    en: ["Hey, that's my head.", 'Easy on the head.', 'Oof, that tickles.'],
  },
  side: {
    yue: ['喂，側邊好痕呀。', '哎吔，拮到我條腰。', '唔好拮側邊啦。'],
    zh: ['喂，侧边好痒呀。', '哎哟，戳到我腰了。', '别戳侧边啦。'],
    ja: ['わっ、横はくすぐったい。', 'あっ、腰つついた。', '横はやさしくね。'],
    en: ["Hey, that's my side.", "Careful, that's my waist.", 'Easy on my side.'],
  },
  front: {
    yue: ['喂，你做咩拮我？', '哎吔，細力啲啦。', '哎呀，唔好拮啦。'],
    zh: ['喂，你干嘛戳我？', '哎哟，轻一点啦。', '哎呀，别戳啦。'],
    ja: ['あっ、つついたね。', 'ちょっと、くすぐったい。', 'やさしくしてね。'],
    en: ['Hey, you poked me.', 'Oof, gentle please.', 'That tickles.'],
  },
};

/**
 * Map any poke zone id to one of the three spoken buckets.
 *
 * `lib/poke-zones.ts` has a much finer grid (armL, thighR, …) and the torso /
 * back ids differ per rig. Speech only needs the three places a person talks
 * about, so everything that is not a head hit or a limb side reads as "front".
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
 * Deterministic pick: same zone + lang + index always yields the same line, so
 * a test can assert the exact string (no Math.random, no time seed).
 */
export function pokeSpeechLine(zone: string | undefined, lang: Lang, n = 0): string {
  const bucket = pokeSpeechZone(zone);
  const bank = POKE_LINES[bucket][lang] ?? POKE_LINES[bucket].en;
  const i = Math.abs(Math.trunc(n)) % bank.length;
  return bank[i]!;
}

/**
 * The right-hand "poke voice" rail (owner 2026-11-30) needs a stable, numbered
 * list of every shipped poke line. Purely additive: appended after the speech
 * helpers, no rename, no bank edit. Numbering is head 1–3, side 4–6, front 7–9
 * in `POKE_SPEECH_ZONES` order, variant within the zone. `variant` is the same
 * index `playPokeBurst(..., pokeN)` already accepts, so tapping a rail chip
 * speaks exactly one deterministic line.
 */
export interface PokeVoiceChip {
  /** Stable 1-based rail number. */
  n: number;
  zone: PokeSpeechZone;
  /** Index into that zone's bank — the existing `pokeN` argument. */
  variant: number;
}

export const POKE_VOICE_CHIPS: readonly PokeVoiceChip[] = POKE_SPEECH_ZONES.flatMap((zone, zi) => {
  const count = POKE_LINES[zone].en.length;
  return Array.from({ length: count }, (_, variant) => ({
    n: zi * count + variant + 1,
    zone,
    variant,
  }));
});
