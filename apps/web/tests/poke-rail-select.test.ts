/**
 * Owner 2026-12-05 (verbatim): "the poke sound on the right, keep 2 , 6, 7, and
 * use either 2 or 7 for the poke voice. and delete others, and move in new poke
 * voice for me to select."
 *
 * This file pins that contract on its own, so a future rail change cannot pass
 * by only updating the broader chat-rails suite:
 *   1. the rail keeps `oh` / `huh` / `gasp` and drops `ouch` / `what` / `yelp` /
 *      `arrr`;
 *   2. every chip's recorded audio exists in public/voice-clips/cma-reaction/;
 *   3. the default "poke voice" is `oh` (chip 2), one line to flip to `gasp`;
 *   4. no two chips share a family label or a recorded performance;
 *   5. a gender with no take is silent — never the other gender's clip.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CMA_REACTION_NEW_POKE_CLIPS,
  POKE_REACTION_SFX,
  cmaReactionByCode,
  pokeReactionTake,
} from '../lib/cma-reaction-gallery';
import {
  POKE_VOICE_CHIPS,
  POKE_VOICE_DEFAULT_FAMILY,
  POKE_VOICE_DEFAULT_VARIANT,
} from '../lib/poke-speech';

const web = join(__dirname, '..');
const clipDir = join(web, 'public', 'voice-clips', 'cma-reaction');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

const REMOVED_FAMILIES = ['ouch', 'what', 'yelp', 'arrr'] as const;

describe('poke rail selection (J-034)', () => {
  it('keeps exactly the owner-selected families plus the new voices', () => {
    const families = POKE_VOICE_CHIPS.map((c) => c.family);
    expect(families).toContain('oh');
    expect(families).toContain('huh');
    expect(families).toContain('gasp');
    for (const gone of REMOVED_FAMILIES) expect(families, gone).not.toContain(gone);
    expect(families).toEqual(['oh', 'huh', 'gasp', 'ah', 'grunt', 'argh', 'ow']);
  });

  it('keeps the owner numbers 2 / 6 / 7 and continues at 8–11', () => {
    expect(POKE_VOICE_CHIPS.map((c) => c.n)).toEqual([2, 6, 7, 8, 9, 10, 11]);
    const byFamily = new Map(POKE_VOICE_CHIPS.map((c) => [c.family, c.n]));
    expect(byFamily.get('oh')).toBe(2);
    expect(byFamily.get('huh')).toBe(6);
    expect(byFamily.get('gasp')).toBe(7);
  });

  it('every chip family label is unique', () => {
    const families = POKE_VOICE_CHIPS.map((c) => c.family);
    expect(new Set(families).size).toBe(families.length);
  });

  it('every recorded take exists on disk and is catalogued', () => {
    const files: string[] = [];
    for (const sfx of POKE_REACTION_SFX) {
      const takes = [sfx.takes.female, sfx.takes.male].filter(Boolean);
      expect(takes.length, `${sfx.family} has no take`).toBeGreaterThan(0);
      for (const take of takes) {
        const file = take!.file;
        files.push(file);
        expect(existsSync(join(clipDir, file)), `${sfx.family} → ${file}`).toBe(true);
        expect(cmaReactionByCode(take!.code)?.file, take!.code).toBe(file);
      }
    }
    // No performance may appear twice on the rail (Bible rule 3).
    expect(new Set(files).size).toBe(files.length);
  });

  it('the default poke voice is oh (chip 2), the owner-reported choice', () => {
    expect(POKE_VOICE_DEFAULT_FAMILY).toBe('oh');
    expect(POKE_VOICE_CHIPS[POKE_VOICE_DEFAULT_VARIANT]?.family).toBe('oh');
    expect(POKE_VOICE_CHIPS[POKE_VOICE_DEFAULT_VARIANT]?.n).toBe(2);
  });

  it('each new clip is catalogued with a truthful gender', () => {
    for (const clip of CMA_REACTION_NEW_POKE_CLIPS) {
      expect(cmaReactionByCode(clip.code)?.file, clip.code).toBe(clip.file);
      expect(existsSync(join(clipDir, clip.file)), clip.code).toBe(true);
      expect(clip.gender).toBe(clip.file.includes('_male_') ? 'male' : 'female');
    }
    expect(CMA_REACTION_NEW_POKE_CLIPS.map((c) => c.code).sort()).toEqual(
      ['CMA00557', 'CMA00560', 'CMA00561', 'CMA00565', 'CMA00566',
        'CMA00621', 'CMA00623', 'CMA00624', 'CMA00642', 'CMA00645'].sort(),
    );
  });

  it('never borrows the other gender — a missing take is silence', () => {
    // Male takes that exist.
    expect(pokeReactionTake('oh', 'male')?.code).toBe('CMA00560');
    expect(pokeReactionTake('huh', 'male')?.code).toBe('CMA00498');
    expect(pokeReactionTake('argh', 'male')?.code).toBe('CMA00645');
    expect(pokeReactionTake('ow', 'male')?.code).toBe('CMA00561');
    // No male gasp / ah / grunt recording exists → nothing, not the female clip.
    expect(pokeReactionTake('gasp', 'male')).toBeNull();
    expect(pokeReactionTake('ah', 'male')).toBeNull();
    expect(pokeReactionTake('grunt', 'male')).toBeNull();
    // No female argh / ow recording exists → nothing, not the male clip.
    expect(pokeReactionTake('argh', 'female')).toBeNull();
    expect(pokeReactionTake('ow', 'female')).toBeNull();
    // Female takes stay the shipped ones.
    expect(pokeReactionTake('oh', 'female')?.code).toBe('CMA00480');
  });

  it('the player returns silence instead of falling through to a clip', () => {
    const player = read('lib/poke-rail-sfx.ts');
    expect(player).toContain('const take = pokeReactionTake(chip.family, gender)');
    expect(player).toContain('return take ? cmaReactionPath(take.file) : null');
    expect(player).not.toMatch(/POKE_REACTION_SFX\s*\[/);
  });

  it('does not resurrect a deleted family as a new chip', () => {
    // CMA00565/566/642/623 are catalogued but deliberately NOT chips: their
    // families are the ones the owner deleted.
    const railCodes = POKE_VOICE_CHIPS.flatMap((c) =>
      [c.takes.female?.code, c.takes.male?.code].filter(Boolean),
    );
    for (const code of ['CMA00565', 'CMA00566', 'CMA00642', 'CMA00623']) {
      expect(railCodes, code).not.toContain(code);
    }
  });
});
