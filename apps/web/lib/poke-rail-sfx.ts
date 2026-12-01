'use client';
// Right-rail poke voices: one-shot reaction SFX, not TTS sentences.
//
// Owner 2026-12-01: "the right buttons are the poke voice, but 1 to 7 are the
// same, any others?" All seven chips used to be the same TTS voice reading
// seven different sentences, so they were seven readings of one voice. The rail
// now plays seven DIFFERENT recorded reaction families (see POKE_REACTION_SFX
// in cma-reaction-gallery.ts: ouch / oh / what / yelp / arrr / huh / gasp).
//
// Rules:
//  - one-shot only: never route these through speak() / the speech queue and
//    never speak them as sentences;
//  - a tap REPLACES the previous rail clip (`playVoiceClipOverlay` is a single
//    overlay slot that stops the old audio first), so rapid taps cannot stack;
//  - body-hit pokes keep their existing spoken behaviour (playPokeBurst).

import { POKE_VOICE_CHIPS } from './poke-speech';
import { cmaReactionPath } from './cma-reaction-gallery';
import { playVoiceClipOverlay } from './play-voice-clip';

/** Resolve a rail chip's SFX path; null when the variant has no clip. */
export function pokeRailSfxPath(variant: number): string | null {
  const chip = POKE_VOICE_CHIPS.find((c) => c.variant === variant) ?? POKE_VOICE_CHIPS[variant];
  return chip?.file ? cmaReactionPath(chip.file) : null;
}

/** Play the tapped chip's one-shot, replacing any rail clip already sounding. */
export function playPokeRailSfx(variant: number): void {
  const path = pokeRailSfxPath(variant);
  if (path) playVoiceClipOverlay(path);
}
