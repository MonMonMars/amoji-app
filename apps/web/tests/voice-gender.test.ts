import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../lib/prefs';
import { characterVoiceGender } from '../lib/voice-gender';

describe('characterVoiceGender', () => {
  it('follows roster gender for the want-list cast', () => {
    const males = CHARACTERS.filter((c) => c.gender === 'male').map((c) => c.id).sort();
    expect(males).toEqual([
      'a03-fumiriya',
      'a105-serizawa-aoi',
      'a24-hairsample-male',
      // J-106 (2026-12-13): the 11 males the owner added, badges 88–98.
      'a396-swagrazor',
      'a401-rkunshirt',
      'a407-salzyouth',
      'a412-ftest2',
      'a413-basicboy',
      'a417-iliya',
      'a419-manv2',
      'a432-chilldark',
      'a433-sokkurisan',
      'a438-shinojisan',
      'a439-amanoeririn',
      'a77-sasha',
      'a93-edokko',
    ]);
    // 77 female + 16 male after J-106 retired a98/a107 and added 11 males
    // (was 77 + 7).
    expect(CHARACTERS.filter((c) => c.gender === 'female').length).toBe(77);
    for (const c of CHARACTERS) {
      expect(characterVoiceGender(c.id)).toBe(c.gender);
    }
  });

  it('unknown ids inherit default companion gender (a01-shino → female)', () => {
    expect(characterVoiceGender('kitagawa')).toBe('female');
    expect(characterVoiceGender('kizuna')).toBe('female');
  });
});
