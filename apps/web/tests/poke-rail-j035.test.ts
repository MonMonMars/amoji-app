/**
 * Owner 2026-12-05 (J-035) — the right-rail poke voices, pinned.
 *
 *   "the poke sound on the right, keep 2 , 6, 7, and use either 2 or 7 for the
 *    poke voice. and delete others, and move in new poke voice for me to select."
 *
 * What this file proves, because a green build alone cannot:
 *   1. the rail is still SEVEN chips and the owner's numbering is untouched;
 *   2. chips 2 / 6 / 7 are byte-for-byte the same families, codes and files he
 *      already had (`oh` CMA00480, `huh` CMA00496, `gasp` CMA00483);
 *   3. the four freed slots carry NEW voices, four distinct reaction families,
 *      none of them a reprise of 2 / 6 / 7;
 *   4. every wired clip exists, is a real MP3 and fits one poke recoil;
 *   5. a body poke answers family `oh` (chip 2), for both genders;
 *   6. a family with no take for the character's gender is SILENT — never the
 *      other gender's recording (the J-024 `abort_family` rule);
 *   7. the in-room picker is enabled so the owner can select those voices.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  POKE_REACTION_SFX,
  pokeReactionTake,
} from '../lib/cma-reaction-gallery';
import { mp3DurationSec } from '../lib/clip-duration';
import { POKE_REACTION_MS } from '../lib/poke-hit';
import { POKE_VOICE_CHIPS, POKE_VOICE_DEFAULT_FAMILY } from '../lib/poke-speech';
import { pokeRailSfxPath } from '../lib/poke-rail-sfx';
import { POKE_VOICE_IN_CHAT_ENABLED } from '../lib/poke-voice-picker';
import { recordedPokeClip } from '../lib/voice-clips';

const web = join(__dirname, '..');
const CLIP_DIR = join(web, 'public', 'voice-clips', 'cma-reaction');

/** The three the owner said to KEEP, with the exact clips that were live. */
const KEPT = [
  { n: 2, family: 'oh', code: 'CMA00480', file: 'CMA00480_universal_female_oh.mp3' },
  { n: 6, family: 'huh', code: 'CMA00496', file: 'CMA00496_universal_female_huh.mp3' },
  { n: 7, family: 'gasp', code: 'CMA00483', file: 'CMA00483_universal_female_gasp.mp3' },
] as const;

/** The four the owner replaced — their old clips must be gone from the rail. */
const DELETED = [
  'CMA00449_universal_female_ouch.mp3',
  'CMA00489_universal_female_what.mp3',
  'CMA00541_universal_female_yelp.mp3',
  'CMA00536_universal_female_arrr.mp3',
] as const;

function assertPlayableMp3(file: string) {
  const path = join(CLIP_DIR, file);
  expect(existsSync(path), `${file} is not on disk`).toBe(true);
  const buf = readFileSync(path);
  expect(buf.length, `${file} is empty`).toBeGreaterThan(1024);
  expect(buf.subarray(0, 3).toString('latin1'), `${file} is not an MP3`).toBe('ID3');
  const sec = mp3DurationSec(buf);
  expect(sec, `${file} duration unreadable`).not.toBeNull();
  expect(sec! * 1000, `${file} outlives the recoil`).toBeLessThanOrEqual(POKE_REACTION_MS);
}

describe('J-035 — the seven right-rail poke chips', () => {
  it('is still exactly seven chips with the owner numbering 2, 6, 7 then 8..11', () => {
    expect(POKE_VOICE_CHIPS).toHaveLength(7);
    // 2 / 6 / 7 keep the numbers the owner already uses ("keep 2, 6, 7"); the
    // four replacement voices continue the sequence at 8–11.
    expect(POKE_VOICE_CHIPS.map((c) => c.n)).toEqual([2, 6, 7, 8, 9, 10, 11]);
    expect(POKE_VOICE_CHIPS.map((c) => c.variant)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    const families = POKE_REACTION_SFX.map((sfx) => sfx.family);
    expect(families).toHaveLength(7);
    // Seven chips, seven different reaction families — never two buttons that
    // sound like the same reaction (bible rule 3).
    expect(new Set(families).size).toBe(7);
  });

  it('keeps chips 2, 6 and 7 at their exact original family, code and file', () => {
    for (const kept of KEPT) {
      // Chips are keyed by the owner's number, not list index: 2 / 6 / 7 are
      // now at positions 0 / 1 / 2.
      const chip = POKE_VOICE_CHIPS.find((c) => c.n === kept.n)!;
      expect(chip.n, `chip ${kept.n}`).toBe(kept.n);
      expect(chip.family, `chip ${kept.n} family`).toBe(kept.family);
      const resolved = pokeReactionTake(kept.family, 'female');
      expect(resolved?.code, `chip ${kept.n} resolves`).toBe(kept.code);
      expect(resolved?.file).toBe(kept.file);
      // The chip and the resolver must agree — one source of truth, not two.
      expect(chip.takes.female?.code, `chip ${kept.n} code`).toBe(kept.code);
      expect(chip.takes.female?.file, `chip ${kept.n} file`).toBe(kept.file);
      assertPlayableMp3(kept.file);
    }
  });

  it('deletes the four old families from the rail (no what / yelp / arrr / old ouch)', () => {
    const files = POKE_VOICE_CHIPS.flatMap((c) =>
      [c.takes.female?.file, c.takes.male?.file].filter((f): f is string => f != null),
    );
    for (const gone of DELETED) expect(files, gone).not.toContain(gone);
    const families = new Set(POKE_VOICE_CHIPS.map((c) => c.family));
    expect(families.has('what')).toBe(false);
    expect(families.has('yelp')).toBe(false);
    expect(families.has('arrr')).toBe(false);
    expect(families.has('ouch')).toBe(false);
  });

  it('fills the four freed slots with distinct NEW families and real clips', () => {
    const keptFamilies = new Set(KEPT.map((k) => k.family as string));
    // The four voices added in J-035 are numbered 8–11, not 1/3/4/5 (2/6/7
    // keep their old numbers even though they now sit at indices 0–2).
    const newSlots = POKE_VOICE_CHIPS.filter((c) => c.n >= 8);
    expect(newSlots).toHaveLength(4);
    expect(new Set(newSlots.map((c) => c.family)).size).toBe(4);
    for (const chip of newSlots) {
      // Distinct from the three the owner kept — a fourth "oh" is not a voice.
      expect(keptFamilies.has(chip.family), `chip ${chip.n} reprises a kept family`).toBe(false);
      // Every freed slot has a take for at least one gender and that file ships.
      const female = pokeReactionTake(chip.family, 'female');
      const male = pokeReactionTake(chip.family, 'male');
      expect(Boolean(female || male), `chip ${chip.n} has no recording`).toBe(true);
      if (female) assertPlayableMp3(female.file);
      if (male) {
        assertPlayableMp3(male.file);
        expect(male.file, `chip ${chip.n} male take`).toContain('_male_');
      }
      // The old four families are not re-used by name.
      expect(DELETED.some((d) => d.includes(`_${chip.family}_`)), chip.family).toBe(false);
    }
    // At least one freed slot is a MALE take: the three kept families are
    // female-only except `oh`, and the owner has objected to an all-female rail.
    expect(newSlots.some((c) => pokeReactionTake(c.family, 'male') !== null)).toBe(true);
  });

  it('wires every recorded take the owner was given, and ships its file', () => {
    for (const sfx of POKE_REACTION_SFX) {
      const takes = [sfx.takes.female, sfx.takes.male].filter((t) => t != null);
      // Every chip now records at least one gender; a chip with no take at all
      // would be a silent button and must not be on the rail.
      expect(takes.length, `${sfx.family} has no recording`).toBeGreaterThan(0);
      for (const take of takes) assertPlayableMp3(take.file);
      if (sfx.takes.male) {
        expect(sfx.takes.male.file, `${sfx.family} male take`).toContain('_male_');
      }
    }
    // Four male takes: oh / huh were kept, argh / ow are male-only additions.
    expect(POKE_REACTION_SFX.filter((sfx) => sfx.takes.male != null)).toHaveLength(4);
  });

  it('answers a BODY poke with chip 2 (`oh`), for both genders', () => {
    expect(POKE_VOICE_DEFAULT_FAMILY).toBe('oh');
    expect(POKE_VOICE_CHIPS.find((c) => c.n === 2)!.family).toBe(POKE_VOICE_DEFAULT_FAMILY);
    // Every body location resolves the same family, so a tap never depends on
    // where it landed.
    for (const zone of ['head', 'torso', 'chest', 'belly', 'side', 'back', 'hand', 'legL']) {
      expect(recordedPokeClip('female', zone), zone).toBe(
        '/voice-clips/cma-reaction/CMA00480_universal_female_oh.mp3',
      );
      expect(recordedPokeClip('male', zone), zone).toBe(
        '/voice-clips/cma-reaction/CMA00560_universal_male_oh.mp3',
      );
    }
  });

  it('never crosses gender: a missing take is silence, not the other voice', () => {
    for (const chip of POKE_VOICE_CHIPS) {
      const female = pokeReactionTake(chip.family, 'female');
      const male = pokeReactionTake(chip.family, 'male');
      const femalePath = pokeRailSfxPath(chip.variant, 'female');
      const malePath = pokeRailSfxPath(chip.variant, 'male');
      if (!female) {
        expect(femalePath, `chip ${chip.n} female`).toBeNull();
      } else {
        expect(femalePath, `chip ${chip.n} female`).toContain('_female_');
        expect(femalePath).not.toContain('_male_');
      }
      if (!male) {
        expect(malePath, `chip ${chip.n} male`).toBeNull();
      } else {
        expect(malePath, `chip ${chip.n} male`).toContain('_male_');
        expect(malePath).not.toContain('_female_');
      }
    }
    // The two honest holes, pinned so a later "fix" cannot quietly fill them
    // with the other gender's clip.
    expect(pokeReactionTake('ah', 'male')).toBeNull();
    expect(pokeReactionTake('grunt', 'male')).toBeNull();
    expect(pokeReactionTake('argh', 'female')).toBeNull();
    // `ow` and `gasp` are the other one-gender chips; keep those holes too.
    expect(pokeReactionTake('ow', 'female')).toBeNull();
    expect(pokeReactionTake('gasp', 'male')).toBeNull();
  });

  it('enables the in-room picker the owner is now asked to select from', () => {
    expect(POKE_VOICE_IN_CHAT_ENABLED).toBe(true);
  });
});
