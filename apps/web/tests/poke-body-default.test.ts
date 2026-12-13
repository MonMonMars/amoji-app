/**
 * J-036 — the body poke answers rail chip 2.
 *
 * Owner 2026-12-05: "the poke sound on the right, keep 2 , 6, 7, and **use
 * either 2 or 7 for the poke voice**. and delete others, and move in new poke
 * voice for me to select."
 *
 * J-035 shipped the rail and declared `POKE_VOICE_DEFAULT_FAMILY = 'oh'`, but
 * `recordedPokeClip()` still read the old per-zone table, so a poke on the body
 * never used it. This file pins the wiring, not the intention:
 *  - the default family is chip 2 (`oh`) — one of the two the owner named;
 *  - every body location answers the SAME family for a character, so the body
 *    is no longer a per-zone variety show;
 *  - the gender still decides which take plays, and a gender with no take is
 *    SILENT (J-024) — never the other gender's recording;
 *  - the take is warmed before the room opens, so the first poke is not late;
 *  - the zone table survives as the Skipped-take fallback.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { mp3DurationSec } from '../lib/clip-duration';
import { POKE_REACTION_MS } from '../lib/poke-hit';
import {
  POKE_VOICE_CHIPS,
  POKE_VOICE_DEFAULT_FAMILY,
  POKE_VOICE_DEFAULT_NUMBER,
  POKE_VOICE_DEFAULT_VARIANT,
} from '../lib/poke-speech';
import { cmaReactionPath, pokeReactionTake } from '../lib/cma-reaction-gallery';
import { criticalChatAudioPaths } from '../lib/early-audio-preload';
import { RECORDED_POKE_ZONE, recordedPokeClip } from '../lib/voice-clips';

const here = dirname(fileURLToPath(import.meta.url));
const publicFile = (rel: string) => join(here, '../public', rel.replace(/^\//, ''));

const BODY_ZONES = [
  'head', 'chest', 'breast', 'torso', 'belly', 'side', 'back',
  'butt', 'hand', 'hands', 'arm', 'armL', 'armR',
  'legs', 'legL', 'legR', 'foot', 'default',
] as const;

describe('body poke answers rail chip 2 (`oh`) — J-036', () => {
  it('uses the family the owner named: `oh`, not a stray default', () => {
    expect(POKE_VOICE_DEFAULT_FAMILY).toBe('oh');
    const chip = POKE_VOICE_CHIPS.find((c) => c.family === POKE_VOICE_DEFAULT_FAMILY);
    expect(chip, 'the default family must be a rail chip').toBeTruthy();
    // J-135: the prune compressed the column, so `oh` moved from #2 to #1. The
    // DEFAULT IS RESOLVED BY FAMILY, not by number, so the sound never moved.
    expect(chip!.n).toBe(1);
    expect(POKE_VOICE_DEFAULT_NUMBER).toBe(1);
    expect(POKE_VOICE_CHIPS[POKE_VOICE_DEFAULT_VARIANT]!.family).toBe('oh');
  });

  it('answers the same take at every body location, per gender', () => {
    const female = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'female');
    const male = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'male');
    expect(female, 'female `oh` must exist (CMA00480)').toBeTruthy();
    expect(male, 'male `oh` must exist (CMA00560)').toBeTruthy();

    for (const zone of BODY_ZONES) {
      expect(recordedPokeClip('female', zone), `female ${zone}`).toBe(cmaReactionPath(female!.file));
      expect(recordedPokeClip('male', zone), `male ${zone}`).toBe(cmaReactionPath(male!.file));
    }
    // The body is ONE voice now: no location may drift away from it.
    const femalePaths = new Set(BODY_ZONES.map((z) => recordedPokeClip('female', z)));
    const malePaths = new Set(BODY_ZONES.map((z) => recordedPokeClip('male', z)));
    expect(femalePaths.size).toBe(1);
    expect(malePaths.size).toBe(1);
  });

  it('never crosses gender — a missing take is silence, not the other take', () => {
    // `oh` has both takes, so prove the mechanism on families that do not:
    // `gasp` / `giggle` / `um` are female-only and must have NO male take at
    // all. `hey` is the mirror case since J-135 (male-only).
    expect(pokeReactionTake('gasp', 'male')).toBeNull();
    expect(pokeReactionTake('giggle', 'male')).toBeNull();
    expect(pokeReactionTake('um', 'male')).toBeNull();
    expect(pokeReactionTake('um', 'female')).toBeTruthy();
    expect(pokeReactionTake('hey', 'female')).toBeNull();
    expect(pokeReactionTake('hey', 'male')).toBeTruthy();
    expect(recordedPokeClip('female', 'head')).toContain('_female_');
    expect(recordedPokeClip('female', 'head')).not.toContain('_male_');
    expect(recordedPokeClip('male', 'head')).toContain('_male_');
    expect(recordedPokeClip('male', 'head')).not.toContain('_female_');
  });

  it('ships a playable clip that fits the reaction window', () => {
    for (const gender of ['female', 'male'] as const) {
      const take = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, gender)!;
      const rel = cmaReactionPath(take.file);
      const file = publicFile(rel);
      expect(existsSync(file), `${gender} → ${rel}`).toBe(true);
      const bytes = readFileSync(file);
      expect(bytes.length).toBeGreaterThan(0);
      expect(bytes.subarray(0, 3).toString('latin1'), `${rel} is not an MP3`).toBe('ID3');
      const sec = mp3DurationSec(bytes);
      expect(sec, `${gender} duration unreadable`).not.toBeNull();
      expect(sec! * 1000).toBeLessThanOrEqual(POKE_REACTION_MS);
    }
  });

  it('is warmed before the room opens, so the first poke is not a beat late', () => {
    for (const gender of ['female', 'male'] as const) {
      const take = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, gender)!;
      expect(criticalChatAudioPaths('yue', gender)).toContain(cmaReactionPath(take.file));
    }
  });

  it('keeps the zone table as a last-resort fallback — never the deleted chip 13', () => {
    // Owner 2026-12-07: the default is now unconditional (a gallery Skip must
    // not push a new character onto an old take), so this table only answers a
    // gender with no chip-2 recording. It must never carry the deleted chip 13
    // clip (CMA00354) again.
    expect(RECORDED_POKE_ZONE.female.chest).toMatch(/^\/voice-clips\//);
    expect(RECORDED_POKE_ZONE.male.chest).toMatch(/^\/voice-clips\//);
    const all = [...Object.values(RECORDED_POKE_ZONE.female), ...Object.values(RECORDED_POKE_ZONE.male)];
    expect(all).not.toContain('/voice-clips/cma-reaction/CMA00354_universal_female_ouch_smile.mp3');
  });
});
