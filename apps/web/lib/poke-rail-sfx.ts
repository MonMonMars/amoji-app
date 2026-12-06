'use client';
// Right-rail poke voices: one-shot reaction SFX, not TTS sentences.
//
// Owner 2026-12-01: "the right buttons are the poke voice, but 1 to 7 are the
// same, any others?" All seven chips used to be the same TTS voice reading
// seven different sentences, so they were seven readings of one voice. The rail
// now plays DIFFERENT recorded reaction families (see POKE_REACTION_SFX in
// cma-reaction-gallery.ts).
//
// Owner 2026-12-05: "keep 2 , 6, 7 … and delete others, and move in new poke
// voice for me to select." The rail keeps those three chips and adds four new
// families; each family carries a recorded take per character gender.
//
// Rules:
//  - one-shot only: never route these through speak() / the speech queue and
//    never speak them as sentences;
//  - a tap REPLACES the previous rail clip (`playVoiceClipOverlay` is a single
//    overlay slot that stops the old audio first), so rapid taps cannot stack;
//  - a gender with no recorded take is NOT RENDERED on the rail (owner
//    2026-12-06: "10,11 have no sound. Please …"), and if a stale caller asks
//    for it anyway it plays NOTHING. Never fall back to the other gender's clip
//    (owner 2026-12-05: "Skip that sound for male characters entirely");
//  - body-hit pokes keep their existing spoken behaviour (playPokeBurst).

import {
  POKE_VOICE_CHIPS,
  POKE_VOICE_DEFAULT_VARIANT,
} from './poke-speech';
import {
  cmaReactionPath,
  pokeReactionSfxForGender,
  pokeReactionTake,
  type PokeReactionGender,
  type PokeReactionTake,
} from './cma-reaction-gallery';
import { playVoiceClipOverlay, warmVoiceClipOverlays } from './play-voice-clip';

/**
 * Resolve a rail chip's SFX path, or `null` when that chip has no recording for
 * this character's gender. The rail does not render such a chip (see
 * `pokeVoiceChipsFor`); `null` here is the stale-caller safety net.
 *
 * `gender` is the character ON STAGE — pass `rosterGender(character.id)` from
 * lib/cast-adjust.ts. Defaults to female so a caller with no character id keeps
 * the shipped sound.
 */
export function pokeRailSfxPath(
  variant: number,
  gender: PokeReactionGender = 'female',
): string | null {
  const chip =
    POKE_VOICE_CHIPS.find((c) => c.variant === variant) ??
    POKE_VOICE_CHIPS[POKE_VOICE_DEFAULT_VARIANT];
  if (!chip) return null;
  const take = pokeReactionTake(chip.family, gender);
  return take ? cmaReactionPath(take.file) : null;
}

/** Play the tapped chip's one-shot, replacing any rail clip already sounding. */
export function playPokeRailSfx(
  variant: number,
  gender: PokeReactionGender = 'female',
): void {
  const path = pokeRailSfxPath(variant, gender);
  if (path) playVoiceClipOverlay(path);
}

/**
 * Every rail clip path this character gender can play, in rail order.
 *
 * `pokeReactionSfxForGender` already drops families with no take for the
 * gender, so this list is exactly what the on-stage character's chips can
 * sound — no silent-path prefetch, no other gender's recording.
 */
export function pokeRailSfxPaths(gender: PokeReactionGender = 'female'): string[] {
  return pokeReactionSfxForGender(gender)
    .map((sfx) => sfx.takes[gender])
    .filter((take): take is PokeReactionTake => take != null)
    .map((take) => cmaReactionPath(take.file));
}

/**
 * Preload the rail's takes ahead of the first tap (owner 2026-12-06: "poke
 * voice 2 … a bit delayed according to the poke move").
 *
 * The delay was not the recording's beginning (chip 2 female has 10 ms of
 * lead-in); it was the tap-time fetch of an unloaded MP3. Warming is silent —
 * it never calls `play()` — so it is safe on mount and needs no gesture.
 * Call on chat mount and whenever the on-stage character/gender changes.
 */
export function warmPokeRailSfx(gender: PokeReactionGender = 'female'): void {
  warmVoiceClipOverlays(pokeRailSfxPaths(gender));
}
