import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  FLAGSHIP_PROFILE_IDS,
  hasFlagshipProfile,
  profileBoardLine,
  profileFor,
} from '../lib/character-profiles';
import { introText } from '../lib/character-intro';
import { SOFT_FACE_ID } from '../lib/soft-character';
import { ROBOT_FACE_ID } from '../lib/robot-character';

describe('flagship character profiles (J-166)', () => {
  it('covers exactly the five first-wave ids', () => {
    expect([...FLAGSHIP_PROFILE_IDS]).toEqual([
      SOFT_FACE_ID,
      ROBOT_FACE_ID,
      'a01-shino',
      'a02-shibu',
      'a03-fumiriya',
    ]);
  });

  it('returns localized lines for every flagship and language', () => {
    for (const id of FLAGSHIP_PROFILE_IDS) {
      expect(hasFlagshipProfile(id)).toBe(true);
      for (const lang of ['en', 'yue', 'zh', 'ja'] as const) {
        const p = profileFor(id, lang);
        expect(p).not.toBeNull();
        expect(p!.intro.length).toBeGreaterThan(12);
        expect(p!.idealDate.length).toBeGreaterThan(8);
        expect(p!.redFlag.length).toBeGreaterThan(8);
      }
    }
  });

  it('leaves non-flagship cast on the archetype intro path', () => {
    expect(hasFlagshipProfile('a10-nobody')).toBe(false);
    expect(profileBoardLine('a10-nobody', 'en')).toBeNull();
    const archetypal = introText('Nova', 'warm friend, always listening', 'en', 'a10-nobody');
    expect(archetypal).toContain('Nova');
    expect(archetypal.toLowerCase()).toMatch(/listener|tell me/);
  });

  it('introText prefers the flagship profile intro when id is known', () => {
    const profile = profileFor('a01-shino', 'en')!;
    const spoken = introText('Shino', 'gentle heart, steady cheer', 'en', 'a01-shino');
    expect(spoken).toBe(profile.intro);
    expect(spoken).not.toMatch(/I'll cheer you on/i);
  });

  it('SelectionBoard renders the flagship intro line', () => {
    const board = readFileSync(join(__dirname, '../components/SelectionBoard.tsx'), 'utf8');
    expect(board).toContain('profileBoardLine');
    expect(board).toContain('flagship-profile-intro');
  });
});
