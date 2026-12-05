import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../lib/prefs';
import { characterVoiceGender } from '../lib/voice-gender';

describe('characterVoiceGender', () => {
  it('follows roster gender for the want-list cast', () => {
    const males = CHARACTERS.filter((c) => c.gender === 'male').map((c) => c.id).sort();
    expect(males).toEqual([
      'a03-fumiriya',
      'a105-serizawa-aoi',
      'a107-dm-office-casual',
      'a24-hairsample-male',
      'a77-sasha',
      'a93-edokko',
      'a98-ethan',
    ]);
    // 77 female + 7 male after the CDN roster merged (was 36 + 7).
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
