/**
 * J-035 legacy guard, kept after the 2026-12-06 round 2 (which superseded the
 * seven-chip rail described in that row).
 *
 * J-035's owner decision — "keep 2 , 6, 7 … and delete others" — still governs
 * what may NOT come back:
 *   • the four old deleted families' exact performances are not rail takes;
 *   • chips 2 / 6 / 7 keep their original recorded takes;
 *   • a body poke still answers chip 2 (`oh`) for both genders;
 *   • the in-room picker stays enabled.
 *
 * The current rail (chip 9 deleted, 10/11 fixed, 12–15 added) is pinned in
 * `poke-rail-select.test.ts`; this file deliberately does not duplicate that
 * table, it only proves J-035 was not undone.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  pokeReactionTake,
} from '../lib/cma-reaction-gallery';
import { POKE_VOICE_CHIPS, POKE_VOICE_DEFAULT_FAMILY } from '../lib/poke-speech';
import { POKE_VOICE_IN_CHAT_ENABLED } from '../lib/poke-voice-picker';
import { recordedPokeClip } from '../lib/voice-clips';

const web = join(__dirname, '..');
const CLIP_DIR = join(web, 'public', 'voice-clips', 'cma-reaction');

// Numbers were re-confirmed on 2026-12-13 (J-137): the approved families keep
// 2 / 4 / 5, and 1/3/6/8/10 stay retired. J-135 had briefly renumbered them
// 1…7; that renumber is undone. Only the numbers changed here, not the takes.
const KEPT = [
  { n: 2, family: 'oh', code: 'CMA00480', file: 'CMA00480_universal_female_oh.mp3' },
  { n: 4, family: 'gasp', code: 'CMA00483', file: 'CMA00483_universal_female_gasp.mp3' },
  { n: 5, family: 'ah', code: 'CMA00557', file: 'CMA00557_universal_female_ah.mp3' },
] as const;

const DELETED_FILES = [
  'CMA00449_universal_female_ouch.mp3',
  'CMA00489_universal_female_what.mp3',
  'CMA00541_universal_female_yelp.mp3',
  'CMA00536_universal_female_arrr.mp3',
] as const;

describe('J-035 legacy guard', () => {
  it('keeps the approved chips (2 / 4 / 5) at their original family, code and file', () => {
    const byN = new Map(POKE_VOICE_CHIPS.map((c) => [c.n, c]));
    for (const kept of KEPT) {
      const chip = byN.get(kept.n)!;
      expect(chip, `chip ${kept.n}`).toBeTruthy();
      expect(chip.family).toBe(kept.family);
      expect(chip.takes.female?.code).toBe(kept.code);
      expect(chip.takes.female?.file).toBe(kept.file);
      expect(existsSync(join(CLIP_DIR, kept.file))).toBe(true);
    }
  });

  it('does not resurrect the four families J-035 deleted', () => {
    const files = POKE_VOICE_CHIPS.flatMap((c) =>
      [c.takes.female, c.takes.male].filter((x): x is NonNullable<typeof x> => Boolean(x)),
    ).map((t) => t.file);
    for (const gone of DELETED_FILES) expect(files, gone).not.toContain(gone);
  });

  it('keeps a body poke on chip 2 (`oh`) for both genders', () => {
    expect(POKE_VOICE_DEFAULT_FAMILY).toBe('oh');
    const female = pokeReactionTake('oh', 'female')!;
    const male = pokeReactionTake('oh', 'male')!;
    for (const zone of ['head', 'torso', 'chest', 'belly', 'side', 'back', 'hand', 'legL']) {
      expect(recordedPokeClip('female', zone), zone).toBe(`/voice-clips/cma-reaction/${female.file}`);
      expect(recordedPokeClip('male', zone), zone).toBe(`/voice-clips/cma-reaction/${male.file}`);
    }
  });

  it('leaves the in-room picker enabled', () => {
    expect(POKE_VOICE_IN_CHAT_ENABLED).toBe(true);
  });
});
