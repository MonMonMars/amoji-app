'use client';
// Right-rail poke voices: one-shot reaction SFX, not TTS sentences.
//
// Owner 2026-12-01: "the right buttons are the poke voice, but 1 to 7 are the
// same, any others?" All seven chips used to be the same TTS voice reading
// seven different sentences, so they were seven readings of one voice. The rail
// now plays seven DIFFERENT recorded reaction families (see POKE_RAIL_FAMILIES
// in cma-reaction-gallery.ts: ouch / oh / ah / grunt / argh / huh / gasp).
//
// Rules:
//  - one-shot only: never route these through speak() / the speech queue and
//    never speak them as sentences;
//  - a tap REPLACES the previous rail clip (`playVoiceClipOverlay` is a single
//    overlay slot that stops the old audio first), so rapid taps cannot stack;
//  - body-hit pokes keep their existing spoken behaviour (playPokeBurst).

import { POKE_VOICE_CHIPS } from './poke-speech';
import {
  cmaReactionPath,
  pokeReactionSfx,
  type PokeReactionGender,
} from './cma-reaction-gallery';
import { playVoiceClipOverlay } from './play-voice-clip';

/**
 * Resolve a rail chip's SFX path; null when the variant has no clip.
 *
 * `gender` is the character ON STAGE — pass `rosterGender(character.id)`
 * (lib/cast-adjust.ts). Default stays female so a caller with no character id
 * keeps the shipped sound.
 */
export function pokeRailSfxPath(
  variant: number,
  gender: PokeReactionGender = 'female',
): string | null {
  const chip = POKE_VOICE_CHIPS.find((c) => c.variant === variant) ?? POKE_VOICE_CHIPS[variant];
  if (!chip) return null;
  // `null` when this gender has no recording for the family: the chip is
  // silent. Never borrow the other gender's take (owner 2026-12-05).
  const sfx = pokeReactionSfx(chip.family, gender);
  return sfx ? cmaReactionPath(sfx.file) : null;
}

/** Play the tapped chip's one-shot, replacing any rail clip already sounding. */
export function playPokeRailSfx(
  variant: number,
  gender: PokeReactionGender = 'female',
): void {
  const path = pokeRailSfxPath(variant, gender);
  if (path) playVoiceClipOverlay(path);
}
