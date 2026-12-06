/**
 * Owner 2026-12-06 round 2 (verbatim):
 *   "Poke voice button on the right. 2, 6,7,8 sound good. Keep them. 9 sound
 *    bad. Delete 9. 10,11 have no sound. Please add another round"
 *
 * This file pins the rail contract on its own, so a future rail change cannot
 * pass by only updating the broader suite:
 *   1. chips 2/6/7/8 keep their exact family, code and file; chip 9 is gone;
 *   2. 10 (`argh`) and 11 (`ow`) have genuine female takes, so a female
 *      character hears them (they were male-only and therefore silent);
 *   3. 12–15 are a new round of distinct families with real files;
 *   4. a chip with no take for the character's gender is NOT RENDERED —
 *      `pokeVoiceChipsFor(gender)` is the list the rail maps, so a silent chip
 *      cannot exist. The clip is still never borrowed from the other gender;
 *   5. no two chips share a family, a code or a file on the same gender, and no
 *      deleted chip's exact performance is reused.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mp3DurationSec } from '../lib/clip-duration';
import { POKE_REACTION_MS } from '../lib/poke-hit';
import {
  CMA_REACTION_NEW_POKE_CLIPS,
  POKE_REACTION_SFX,
  cmaReactionByCode,
  cmaReactionPath,
  pokeReactionSfxForGender,
  pokeReactionTake,
} from '../lib/cma-reaction-gallery';
import {
  POKE_VOICE_CHIPS,
  POKE_VOICE_DEFAULT_FAMILY,
  POKE_VOICE_DEFAULT_VARIANT,
  pokeVoiceChipsFor,
} from '../lib/poke-speech';
import { pokeRailSfxPath } from '../lib/poke-rail-sfx';

const web = join(__dirname, '..');
const clipDir = join(web, 'public', 'voice-clips', 'cma-reaction');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

/** The four the owner explicitly approved, byte-for-byte. */
const KEPT = [
  { n: 2, family: 'oh', code: 'CMA00480', file: 'CMA00480_universal_female_oh.mp3' },
  { n: 6, family: 'huh', code: 'CMA00496', file: 'CMA00496_universal_female_huh.mp3' },
  { n: 7, family: 'gasp', code: 'CMA00483', file: 'CMA00483_universal_female_gasp.mp3' },
  { n: 8, family: 'ah', code: 'CMA00557', file: 'CMA00557_universal_female_ah.mp3' },
] as const;

/** The new round added on 2026-12-06. */
const NEW_ROUND = [
  { n: 12, family: 'ouch', female: 'CMA00623', male: 'CMA00566' },
  { n: 13, family: 'smile', female: 'CMA00354' },
  { n: 14, family: 'giggle', female: 'CMA00364' },
  { n: 15, family: 'ha', female: 'CMA00350' },
] as const;

/** Exact performances the owner deleted; none may reappear as a rail take. */
const DELETED_FILES = [
  'CMA00449_universal_female_ouch.mp3', // old chip 1
  'CMA00489_universal_female_what.mp3', // old chip 3
  'CMA00541_universal_female_yelp.mp3', // old chip 4
  'CMA00536_universal_female_arrr.mp3', // old chip 5
  'CMA00624_universal_female_grunt.mp3', // old chip 9, deleted 2026-12-06
] as const;

function take(sfx: (typeof POKE_REACTION_SFX)[number], gender: 'female' | 'male') {
  return sfx.takes[gender];
}

describe('poke rail round 2 (2026-12-06)', () => {
  it('keeps chips 2 / 6 / 7 / 8 exactly and continues at 10–15', () => {
    expect(POKE_VOICE_CHIPS.map((c) => c.n)).toEqual([2, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17]);
    const byN = new Map(POKE_VOICE_CHIPS.map((c) => [c.n, c]));
    for (const kept of KEPT) {
      const chip = byN.get(kept.n)!;
      expect(chip, `chip ${kept.n}`).toBeTruthy();
      expect(chip.family, `chip ${kept.n} family`).toBe(kept.family);
      expect(chip.takes.female?.code, `chip ${kept.n} code`).toBe(kept.code);
      expect(chip.takes.female?.file, `chip ${kept.n} file`).toBe(kept.file);
    }
  });

  it('deletes chip 9 (`grunt`) entirely', () => {
    expect(POKE_VOICE_CHIPS.some((c) => c.n === 9)).toBe(false);
    expect(POKE_VOICE_CHIPS.some((c) => c.family === ('grunt' as never))).toBe(false);
    expect(POKE_REACTION_SFX.some((s) => s.family === ('grunt' as never))).toBe(false);
    expect(cmaReactionByCode('CMA00624')).toBeNull();
    expect(CMA_REACTION_NEW_POKE_CLIPS.some((c) => c.code === 'CMA00624')).toBe(false);
    // The binary is deliberately left on disk (no binary deletions).
    expect(existsSync(join(clipDir, 'CMA00624_universal_female_grunt.mp3'))).toBe(true);
  });

  it('fixes 10/11 with genuine female takes, so neither is silent on a female character', () => {
    expect(pokeReactionTake('argh', 'female')?.code).toBe('CMA00469');
    expect(pokeReactionTake('argh', 'male')?.code).toBe('CMA00645');
    expect(pokeReactionTake('ow', 'female')?.code).toBe('CMA00500');
    expect(pokeReactionTake('ow', 'male')?.code).toBe('CMA00561');
    for (const family of ['argh', 'ow'] as const) {
      for (const gender of ['female', 'male'] as const) {
        expect(pokeReactionTake(family, gender), `${family}/${gender}`).toBeTruthy();
      }
    }
    // The female files are female recordings, not the male take reused.
    expect(pokeReactionTake('argh', 'female')!.file).toContain('_female_');
    expect(pokeReactionTake('ow', 'female')!.file).toContain('_female_');
  });

  it('adds a new round 12–15 of distinct families with real files', () => {
    const byN = new Map(POKE_VOICE_CHIPS.map((c) => [c.n, c]));
    for (const row of NEW_ROUND) {
      const chip = byN.get(row.n)!;
      expect(chip, `chip ${row.n}`).toBeTruthy();
      expect(chip.family).toBe(row.family);
      expect(chip.takes.female?.code).toBe(row.female);
      if ('male' in row) expect(chip.takes.male?.code).toBe(row.male);
      else expect(chip.takes.male).toBeUndefined();
    }
    // Every new family is distinct from every existing chip.
    const families = POKE_VOICE_CHIPS.map((c) => c.family);
    expect(new Set(families).size).toBe(families.length);
  });

  it('every shipped take is a real MP3, catalogued, and fits the recoil window', () => {
    for (const sfx of POKE_REACTION_SFX) {
      for (const gender of ['female', 'male'] as const) {
        const t = take(sfx, gender);
        if (!t) continue;
        const path = join(clipDir, t.file);
        expect(existsSync(path), `${sfx.family}/${gender} → ${t.file}`).toBe(true);
        expect(cmaReactionByCode(t.code)?.file, t.code).toBe(t.file);
        const buf = readFileSync(path);
        expect(buf.length, `${t.file} is empty`).toBeGreaterThan(1024);
        expect(buf.subarray(0, 3).toString('latin1'), `${t.file} is not an MP3`).toBe('ID3');
        const sec = mp3DurationSec(buf);
        expect(sec, `${t.file} duration unreadable`).not.toBeNull();
        expect(sec! * 1000, `${t.file} outlives the recoil`).toBeLessThanOrEqual(POKE_REACTION_MS);
      }
    }
  });

  it('never reuses a deleted chip’s exact performance', () => {
    const files = POKE_VOICE_CHIPS.flatMap((c) =>
      [c.takes.female, c.takes.male].filter((x): x is NonNullable<typeof x> => Boolean(x)),
    ).map((t) => t.file);
    for (const gone of DELETED_FILES) expect(files, gone).not.toContain(gone);
  });

  it('has no duplicate family / code / file on the same gender', () => {
    for (const gender of ['female', 'male'] as const) {
      const chips = pokeVoiceChipsFor(gender);
      expect(new Set(chips.map((c) => c.family)).size).toBe(chips.length);
      const takes = chips.map((c) => c.takes[gender]!);
      expect(new Set(takes.map((t) => t.code)).size).toBe(takes.length);
      expect(new Set(takes.map((t) => t.file)).size).toBe(takes.length);
    }
  });

  it('structurally cannot render a silent chip', () => {
    // The rail maps the gender-filtered list, not the full chip list.
    const src = read('components/ChatIdlePokeRails.tsx');
    expect(src).toContain('pokeVoiceChipsFor(gender)');
    expect(src).not.toContain('POKE_VOICE_CHIPS.map');
    expect(src).toContain('data-poke-rail-gender={gender}');

    for (const gender of ['female', 'male'] as const) {
      const rendered = pokeVoiceChipsFor(gender);
      expect(rendered, gender).toEqual(pokeReactionSfxForGender(gender).map((s) => ({
        n: s.n,
        variant: POKE_REACTION_SFX.indexOf(s),
        family: s.family,
        takes: s.takes,
      })));
      for (const chip of rendered) {
        expect(chip.takes[gender], `${chip.n}/${gender} has a take`).toBeTruthy();
        expect(pokeRailSfxPath(chip.variant, gender), `${chip.n}/${gender} plays`).toBeTruthy();
      }
      // Every chip that lacks a take for this gender is absent from the rail.
      for (const chip of POKE_VOICE_CHIPS) {
        if (!chip.takes[gender]) expect(rendered, `${chip.n} must not render`).not.toContain(chip);
      }
    }
    // Female sees the owner's test surface: 10 chips, including 2/6/7/8 and 10–15.
    expect(pokeVoiceChipsFor('female').map((c) => c.n)).toEqual([2, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17]);
    // Male sees only chips with a male recording — 7/8/13/14/15 are not rendered.
    expect(pokeVoiceChipsFor('male').map((c) => c.n)).toEqual([2, 6, 10, 11, 12]);
  });

  it('still returns silence for a stale caller asking for a missing take', () => {
    expect(pokeRailSfxPath(0, 'male')).toBeTruthy(); // chip 2 oh
    // Chip 7 (gasp) has no male take: the player returns null, never the female clip.
    const gaspVariant = POKE_VOICE_CHIPS.find((c) => c.family === 'gasp')!.variant;
    expect(pokeRailSfxPath(gaspVariant, 'male')).toBeNull();
    expect(pokeRailSfxPath(gaspVariant, 'female')).toContain('_female_');
  });

  it('keeps the default poke voice on chip 2 (`oh`)', () => {
    expect(POKE_VOICE_DEFAULT_FAMILY).toBe('oh');
    expect(POKE_VOICE_CHIPS[POKE_VOICE_DEFAULT_VARIANT]?.family).toBe('oh');
    expect(POKE_VOICE_CHIPS[POKE_VOICE_DEFAULT_VARIANT]?.n).toBe(2);
    expect(pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'female')?.file).toBe(
      'CMA00480_universal_female_oh.mp3',
    );
    expect(cmaReactionPath(pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'female')!.file)).toContain(
      '/voice-clips/cma-reaction/',
    );
  });
});
