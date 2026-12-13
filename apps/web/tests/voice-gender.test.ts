import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../lib/prefs';
import { characterVoiceGender } from '../lib/voice-gender';

describe('characterVoiceGender', () => {
  it('follows roster gender for the want-list cast', () => {
    const males = CHARACTERS.filter((c) => c.gender === 'male').map((c) => c.id).sort();
    expect(males).toEqual([
      'a03-fumiriya',
      'a105-serizawa-aoi',
      'a224-boy-gratiaxjuan',
      'a229-rikuya',
      'a230-hayato-vest',
      'a235-isekaisummonboy',
      'a236-oratsukiotsukao',
      'a24-hairsample-male',
      'a241-saegusa-maleidol',
      'a242-shinya-malemono',
      'a246-malemodel-sajiro',
      'a247-centerpart-male',
      'a248-houraikun',
      'a253-terao',
      'a259-ryutoku',
      'a269-hoodieboy',
      'a272-vrc02male',
      'a275-kurachiyosuke',
      'a277-casualmale',
      'a287-originalavatar0006uniform',
      'a288-inamorikeisuke',
      'a289-mobstudentglasses',
      'a290-draymale',
      'a295-roauniform',
      'a302-suitver',
      'a303-brown',
      'a314-oujiboy',
      'a323-shorthair',
      'a339-yuiboy',
      'a347-mobumale01',
      'a350-casualrockperson',
      'a358-coolboyken',
      'a361-m58',
      'a367-joushi',
      'a376-actor3casual',
      'a377-pinkoniisan',
      'a383-shunin',
      'a385-kengosakamoto',
      'a386-keikatsuragi',
      'a387-tokurahiromasa',
      'a391-ayrcomm',
      'a394-hypeventure',
      'a396-swagrazor',
      'a401-rkunshirt',
      'a407-salzyouth',
      'a412-ftest2',
      'a413-basicboy',
      'a415-natsumikun',
      'a416-tatsuoparka',
      'a417-iliya',
      'a419-manv2',
      'a432-chilldark',
      'a433-sokkurisan',
      'a439-amanoeririn',
      'a77-sasha',
      'a93-edokko',
    ]);
    // 119 female + 56 male after J-108 (2026-12-13) added 44 males and 44
    // females on top of J-106's 77 + 16, minus the six J-119 retirements
    // (89, 127, 132 male; 184, 187, 188 female), plus the owner's correction of
    // character 111 (a369-kireinaabon) from male to female — 「character 111 is
    // female」. Her TTS gender follows the roster, so the flip is what makes her
    // speak with a female Cantonese voice.
    expect(CHARACTERS.filter((c) => c.gender === 'female').length).toBe(119);
    expect(CHARACTERS.filter((c) => c.gender === 'male').length).toBe(56);
    for (const c of CHARACTERS) {
      expect(characterVoiceGender(c.id)).toBe(c.gender);
    }
  });

  it('unknown ids inherit default companion gender (a01-shino → female)', () => {
    expect(characterVoiceGender('kitagawa')).toBe('female');
    expect(characterVoiceGender('kizuna')).toBe('female');
  });
});
