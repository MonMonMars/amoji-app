import { describe, expect, it } from 'vitest';
import {
  BACKGROUNDS, CHARACTERS, characterById, backgroundById, backgroundLetter, DEFAULT_PREFS, KID_CHARACTER, WANT_CAST_RELEASE, type Lang,
} from '../lib/prefs';
import { CAST_NO, RETIRED_CAST_IDS, castNo } from '../lib/castNo';
import { isFemaleNeuralVoice, isMaleNeuralVoice } from '../lib/voice-catalog';

const WANT_RELEASE =
  'https://github.com/MonMonMars/amoji-app/releases/download/free-library-want-2026-10-12/';
const DROPPED_REALISTIC_IDS = [
  'a459-chinesewarriormonk',
  'a460-freerealisticfemale',
  'a461-fashionruffle',
  'a463-sophia',
  'a468-eric',
];

/** Removed 2026-11-08 — VRoidPreset originals, not redistributable for a fee. */
const REMOVED_LICENSING_IDS = ['a04-avatarsample-a', 'a05-avatarsample-c'];

describe('cast roster', () => {
  it('has 175 want-list characters with taglines in every language', () => {
    // 46 from the original release minus a04-avatarsample-a and
    // a05-avatarsample-c (removed 2026-11-08: VRoidPreset originals whose pixiv
    // terms forbid redistributing the sample VRM file in exchange for a fee)
    // minus a94-rita (removed 2026-11-25: blendShapeGroups: [], i.e. mute), plus
    // 41 owner-selected female characters added 2026-12-05 and streamed from
    // the CDN in want-roster.json.
    // J-106 (2026-12-13): the owner deleted ETHAN (31) and DM Office Casual (37)
    // and added 11 male library characters as badges 88–98 → 84 − 2 + 11 = 93.
    // J-108 (2026-12-13): the owner pasted 117 library folders; 28 were already
    // in the roster and one (Mef2, 46.4 MB) is skipped for size, so 88 new
    // characters were added (44 male / 45 female reduced to 44 female by that
    // skip) at badges 101–188 → 93 + 88 = 181.
    // J-119 (2026-12-13): the owner is pruning the J-108 batch by number; he
    // deleted characters 89, 127, 132, 184, 187 and 188 → 181 − 6 = 175.
    expect(CHARACTERS.length).toBe(175);
    expect(WANT_CAST_RELEASE).toBe('free-library-want-2026-10-12');
    expect(CHARACTERS.map((c) => c.id)).not.toEqual(expect.arrayContaining(DROPPED_REALISTIC_IDS));
    expect(CHARACTERS.map((c) => c.id)).not.toEqual(expect.arrayContaining(REMOVED_LICENSING_IDS));
    for (const c of CHARACTERS) {
      expect(c.image, c.id).toMatch(/^https:\/\/.+\/[a-z0-9-]+\.png$/);
      expect(c.image!.endsWith(`/${c.id}.png`), c.id).toBe(true);
      for (const l of ['en', 'yue', 'zh', 'ja'] as Lang[]) expect(c.tagline[l].length).toBeGreaterThan(0);
      expect(c.persona.length).toBeGreaterThan(20);
      expect(['female', 'male']).toContain(c.gender);
      expect(c.kidSafe).toBe(true);
    }
  });

  it('every character maps to a distinct model URL — local want/ path or CDN', () => {
    for (const c of CHARACTERS) {
      expect(c.model, c.id).toMatch(/^(want\/[a-z0-9-]+\.vrm|https:\/\/[^\s]+\.vrm)$/);
    }
    expect(new Set(CHARACTERS.map((c) => c.model)).size).toBe(CHARACTERS.length);
  });

  it('renamed sample-asset characters keep their ids and change only the display name', () => {
    // The ids are localStorage pick keys and must never move; the display names
    // were the problem ("HairSample", "Vtuber ... Sample" read like an
    // un-swapped dev asset to anyone reviewing the store listing).
    const RENAMED: [string, string][] = [
      ['a23-hairsample-female', 'Nagi'],
      ['a24-hairsample-male', 'Ren'],
      ['a70-vtuber-aihina-sample', 'Aihina'],
    ];
    for (const [id, name] of RENAMED) {
      const c = CHARACTERS.find((x) => x.id === id);
      expect(c, id).toBeTruthy();
      expect(c!.name).toBe(name);
      // the model URL still names the unchanged id (a local release path, or
      // the CDN after J-088 moved the original cast off Pages)
      expect(c!.model).toMatch(new RegExp(`(^|/)${id}\\.vrm$`));
      expect(c!.image).toBe(`${WANT_RELEASE}${id}.png`);
    }
    // and no shipped display name still advertises itself as a sample asset
    for (const c of CHARACTERS) {
      expect(c.name, c.id).not.toMatch(/hairsample|^vtuber\b|\bsample\b/i);
    }
  });

  it('gives every male a male voice hint and every female a female one — never borrowed', () => {
    // J-108 (2026-12-13): the owner's batch took the cast to 60 males / 121
    // females. The new entries no longer all point at one pair of voices — they
    // are spread across the shipped pools — so the pin is no longer a single id
    // per gender. It is the rule that actually matters (Bible rule 3): a male
    // hint is a male neural and a female hint a female neural, never the
    // reverse, plus a real spread rather than two labels over two voices.
    const male = CHARACTERS.filter((c) => c.gender === 'male');
    expect(male.map((c) => c.id).sort()).toEqual([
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
    ].sort());
    // J-119 (2026-12-13): the owner corrected character 111 (a369-kireinaabon)
    // to female — 「character 111 is female」 — so the male count is 56, not 57.
    expect(male).toHaveLength(56);
    for (const c of male) {
      expect(isMaleNeuralVoice(c.voiceHint!.en!), `${c.id} ${c.voiceHint?.en}`).toBe(true);
      expect(isFemaleNeuralVoice(c.voiceHint!.en!), `${c.id} ${c.voiceHint?.en}`).toBe(false);
      // Cantonese has exactly ONE male neural: WanLung.
      expect(c.voiceHint?.yue).toBe('zh-HK-WanLungNeural');
    }
    const female = CHARACTERS.filter((c) => c.gender === 'female');
    expect(female).toHaveLength(119);
    for (const c of female) {
      expect(isFemaleNeuralVoice(c.voiceHint!.en!), `${c.id} ${c.voiceHint?.en}`).toBe(true);
      expect(isMaleNeuralVoice(c.voiceHint!.en!), `${c.id} ${c.voiceHint?.en}`).toBe(false);
      expect(c.voiceHint?.yue, c.id).toMatch(/^zh-HK-/);
    }
    // Spread, not two labels over two voices: the J-108 batch alone uses at
    // least ten English voices per gender and both Cantonese women.
    const batch = CHARACTERS.filter((c) => castNo(c.id) >= 101);
    // J-119 retired 127, 132, 184, 187 and 188 out of the J-108 batch, so 83 of
    // its 88 cards remain.
    expect(batch).toHaveLength(83);
    const newMales = batch.filter((c) => c.gender === 'male');
    const newFemales = batch.filter((c) => c.gender === 'female');
    expect(new Set(newMales.map((c) => c.voiceHint!.en)).size).toBeGreaterThanOrEqual(10);
    expect(new Set(newFemales.map((c) => c.voiceHint!.en)).size).toBeGreaterThanOrEqual(10);
    expect(new Set(newFemales.map((c) => c.voiceHint!.yue))).toEqual(
      new Set(['zh-HK-HiuGaaiNeural', 'zh-HK-HiuMaanNeural']),
    );
    expect(CHARACTERS.find((c) => c.id === 'a75-sorano')?.gender).toBe('female');
    expect(CHARACTERS.find((c) => c.id === 'a77-sasha')?.gender).toBe('male');
    // J-106: AmanoEririn reads `Gender: female` in its own library README but the
    // owner placed it in his male set (2026-12-13) and it is recorded as male on
    // his instruction. A female voice must never be assigned to it.
    expect(CHARACTERS.find((c) => c.id === 'a439-amanoeririn')?.gender).toBe('male');
    // J-119 (2026-12-13): the reverse case, and the owner's correction. Kireina
    // Abon (badge 111) reads `Gender: male` in her own library README; the owner
    // said 「character 111 is female」, so the roster, her voice hint and her
    // tagline/persona all follow HIM, not the scraped README. She must also
    // resolve female in `MALE_CAST_IDS` (see tests/cast-adjust.test.ts) — that
    // hand list drives the poke-rail voice family, so a label-only flip would
    // leave her poking with a male clip.
    const kireina = CHARACTERS.find((c) => c.id === 'a369-kireinaabon');
    expect(kireina?.gender).toBe('female');
    expect(isFemaleNeuralVoice(kireina!.voiceHint!.en!)).toBe(true);
  });

  it('every character has a stable number — unique, 1..188, with 4, 5, 27, 31, 37, 89, 127, 132, 184, 187 and 188 retired', () => {
    const numbers = CHARACTERS.map((c) => castNo(c.id));
    for (const n of numbers) {
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(188);
    }
    expect(castNo('a122-shiratori-hikari-shifuku')).toBe(46);
    // 47+ are the owner-selected female cast added 2026-12-05 (CDN-hosted).
    expect(castNo('a158-schooluniformgirl-summer-a')).toBe(47);
    expect(castNo('a284-largecompetitiveswimsuit')).toBe(87);
    expect(castNo('a75-sorano')).toBe(18);
    expect(castNo('a77-sasha')).toBe(19);
    expect(castNo('a94-rita')).toBe(27);
    // J-106 (2026-12-13): retired, not renumbered — the retired ids keep 31/37.
    expect(castNo('a98-ethan')).toBe(31);
    expect(castNo('a107-dm-office-casual')).toBe(37);
    // J-119 (2026-12-13): the owner's ongoing pruning; all six keep their numbers.
    expect(castNo('a438-shinojisan')).toBe(89);
    expect(castNo('a281-boy-piyachato')).toBe(127);
    expect(castNo('a265-rein41-salopette')).toBe(132);
    expect(castNo('a134-fuyutsuki-casual-dress')).toBe(187);
    expect(castNo('a111-showa-yukiko')).toBe(188);
    expect(castNo('a141-azusa-komiko')).toBe(184);
    // 88–98 are the 11 males J-106 added.
    expect(castNo('a439-amanoeririn')).toBe(88);
    expect(castNo('a396-swagrazor')).toBe(98);
    // J-108 (2026-12-13): 88 new library characters, males first (badges
    // 101–144) then females (145–188), each group newest library id first.
    // J-119 retired 184/187/188, so the highest surviving female badge is 186.
    expect(castNo('a416-tatsuoparka')).toBe(101);
    expect(castNo('a224-boy-gratiaxjuan')).toBe(144);
    expect(castNo('a420-maimommyshiranui')).toBe(145);
    expect(castNo('a137-koede-sumire-chef')).toBe(186);
    expect(numbers).toEqual(expect.arrayContaining([101, 144, 145, 186]));
    expect(castNo('a459-chinesewarriormonk')).toBe(0);
    expect(castNo('a468-eric')).toBe(0);
    expect(new Set(numbers).size).toBe(CHARACTERS.length);
    // 4 and 5 belonged to the two VRoidPreset characters removed for licensing.
    // 27 belonged to a94-rita, removed 2026-11-25 (no expressions/visemes).
    // 31 and 37 belonged to the two the owner deleted on 2026-12-13 (J-106),
    // and 89/127/132/184/187/188 to the six he deleted the same day (J-119).
    // They stay reserved so the rest of the fan is not renumbered.
    expect(numbers).not.toContain(4);
    expect(numbers).not.toContain(5);
    expect(numbers).not.toContain(27);
    expect(numbers).not.toContain(31);
    expect(numbers).not.toContain(37);
    expect(numbers).not.toContain(89);
    expect(numbers).not.toContain(127);
    expect(numbers).not.toContain(132);
    expect(numbers).not.toContain(184);
    expect(numbers).not.toContain(187);
    expect(numbers).not.toContain(188);
    // 99 and 100 are the two hand-maintained 2D faces (Pixel, Mira); the
    // generated cast must never take them, and 189 is left free for the next
    // batch so the faces at 190/191 stay the highest numbers on the fan.
    // tests/face-badges-above-cast.test.ts enforces the ordering.
    expect(numbers).not.toContain(99);
    expect(numbers).not.toContain(100);
    expect(numbers).not.toContain(189);
    expect(numbers).not.toContain(190);
    expect(numbers).not.toContain(191);
    expect(castNo('a04-avatarsample-a')).toBe(4);
    expect(castNo('a05-avatarsample-c')).toBe(5);
    expect(Object.keys(CAST_NO).sort()).toEqual(
      [...CHARACTERS.map((c) => c.id), ...RETIRED_CAST_IDS].sort(),
    );
  });

  it('a94-rita is retired: not offered, not loadable, still numbered', () => {
    expect(CHARACTERS.find((c) => c.id === 'a94-rita')).toBeUndefined();
    expect(RETIRED_CAST_IDS).toContain('a94-rita');
    expect(castNo('a94-rita')).toBe(27);
    // A saved pick must not resolve to a phantom character id.
    expect(characterById('a94-rita').id).not.toBe('a94-rita');
  });

  it('default is a01-shino; roster resolves by id', () => {
    expect(DEFAULT_PREFS.character).toBe('a01-shino');
    expect(CHARACTERS[0]!.id).toBe('a01-shino');
    for (const c of CHARACTERS) {
      expect(characterById(c.id).id).toBe(c.id);
    }
    expect(characterById('kitagawa').id).toBe('a01-shino');
    expect(characterById('nobody').id).toBe('a01-shino');
  });
});

describe('scene roster', () => {
  it('every scene ships a painted image, gradient fallback, and an fx layer', () => {
    expect(BACKGROUNDS.length).toBe(71);
    for (const b of BACKGROUNDS) {
      expect(b.image).toBe(`/backgrounds/${b.id}.jpg`);
      expect(b.fx).toBeTruthy();
      expect(b.css.length).toBeGreaterThan(10);
      expect(b.scene).toMatch(/^#/);
    }
  });

  it('scene ids stay unique and the default pref resolves', () => {
    expect(new Set(BACKGROUNDS.map((b) => b.id)).size).toBe(BACKGROUNDS.length);
    expect(backgroundById(DEFAULT_PREFS.background).id).toBe(DEFAULT_PREFS.background);
  });

  it('orders scenes daytime to nighttime and letters them A-L, then new sunny scenes', () => {
    expect(BACKGROUNDS.map((b) => b.id)).toEqual([
      'meadow', 'sakura', 'sunset', 'cloudsea',
      'rain', 'ember', 'neon', 'aurora',
      'snowmoon', 'abyss', 'void', 'galaxy',
      'beach',
      'lakeside',
      'plaza',
      'sunflower',
      'resort',
      'hotel',
      'pool',
      'infinity',
      'lagoon',
      'forest',
      'yard',
      'ship',
      'cruise',
      'dock',
      'school',
      'playground',
      'japangarden',
      'fuji',
      'zengarden',
      'beachcove',
      'beachresort',
      'parkentrance',
      'coaster',
      'carousel',
      'parkcastle',
      'waterride',
      'sakuraschool',
      'sakurapark',
      'sakurabusstop',
      'sakurastreet',
      'sakurashrine',
      'sakurabridge',
      // 2026-12-21 batch: 10 underwater, 4 pool, 13 Japanese school
      'underwater_ocean', 'underwater_pool', 'underwater_beach', 'underwater_diving',
      'underwater_deepsea', 'underwater_shark', 'underwater_dolphin', 'underwater_coral',
      'underwater_islands', 'underwater_resort',
      'pool_outdoor', 'pool_indoor', 'pool_evening', 'pool_rooftop',
      'jpschool_classroom', 'jpschool_playground', 'jpschool_gym', 'jpschool_hallway',
      'jpschool_rooftop', 'jpschool_library', 'jpschool_gate', 'jpschool_music',
      'jpschool_field', 'jpschool_art', 'jpschool_cafeteria', 'jpschool_courtyard',
      'jpschool_science',
    ]);
    expect(backgroundLetter('meadow')).toBe('A');
    expect(backgroundLetter('sakura')).toBe('B');
    expect(backgroundLetter('void')).toBe('K');
    expect(backgroundLetter('galaxy')).toBe('L');
    expect(backgroundLetter('beach')).toBe('M');
    expect(backgroundLetter('dock')).toBe('Z');
    expect(backgroundLetter('school')).toBe('AA');
    expect(backgroundLetter('sakurabridge')).toBe('AR');
    expect(backgroundLetter('missing')).toBe('');
  });
});

describe('kid mode roster', () => {
  it('kid fallback is a wholesome female from the want list', () => {
    // r2026-11-08: Kid Mode itself is unreachable (adult-only product), but the
    // kidSafe tags stay on the data because the cast records carry them and the
    // .aigf format ships them. This pins the data, not a live filtering path.
    const safe = CHARACTERS.filter((c) => c.kidSafe);
    expect(safe.length).toBeGreaterThanOrEqual(4);
    expect(KID_CHARACTER).toBe('a02-shibu');
    expect(safe.map((c) => c.id)).toContain(KID_CHARACTER);
    const sunny = BACKGROUNDS.filter((b) => b.kidSafe);
    expect(sunny.length).toBeGreaterThanOrEqual(4);
    expect(sunny.map((b) => b.id)).toContain('meadow');
  });
});