import { describe, expect, it } from 'vitest';
import {
  CHARACTERS, DEFAULT_PREFS, characterById, femaleLibraryId, loadPrefs, retiredReplacement,
} from '../lib/prefs';
import { RETIRED_CAST_IDS, castNo } from '../lib/castNo';
import { resolveMiniGameCompanion } from '../lib/minigames/companion';

const PREFS_KEY = 'amoji.prefs.v1';

/** The localStorage the app actually sees on a returning user's device. */
function withPrefs(stored: Record<string, unknown>) {
  const g = globalThis as { localStorage?: Storage };
  const prev = g.localStorage;
  const map = new Map<string, string>([[PREFS_KEY, JSON.stringify(stored)]]);
  g.localStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
    clear: () => map.clear(),
    key: () => null,
    length: 0,
  } as Storage;
  return {
    load: () => loadPrefs(),
    raw: () => map.get(PREFS_KEY) ?? '',
    restore: () => { g.localStorage = prev; },
  };
}

describe('loadPrefs migration', () => {
  it('rewrites stale roster ids to a01-shino and persists', () => {
    const h = withPrefs({ character: 'juno', background: 'void', lang: 'yue', kidMode: false });
    const p = h.load();
    expect(p.character).toBe(DEFAULT_PREFS.character);
    expect(CHARACTERS.some((c) => c.id === p.character)).toBe(true);
    expect(h.raw()).toContain('"character":"a01-shino"');
    expect(p.lastFemale).toBe('a01-shino');
    h.restore();
  });

  it('keeps a male pick and remembers the last female library companion', () => {
    // 'a98-ethan' was the male here until the owner deleted character 31 on
    // 2026-12-13 (J-106); a77-sasha is a male who still ships.
    const h = withPrefs({
      character: 'a77-sasha', background: 'void', lang: 'yue', kidMode: false, lastFemale: 'a02-shibu',
    });
    const p = h.load();
    expect(p.character).toBe('a77-sasha');
    expect(p.lastFemale).toBe('a02-shibu');
    h.restore();
  });
});

describe('a pick that was removed from the roster', () => {
  // a04/a05 were pulled on 2026-11-08 (VRoidPreset originals, not
  // redistributable for a fee); a94-rita on 2026-11-25 (blendShapeGroups: [],
  // i.e. no expressions and no visemes); a98-ethan (31) and a107-dm-office-casual
  // (37) on 2026-12-13, when the owner deleted characters 31 and 37 (J-106);
  // a438-shinojisan (89) and a134-fuyutsuki-casual-dress (187) on 2026-12-13,
  // when he deleted characters 89 and 187 (J-113).
  // Someone who picked one of them must still get a working companion, not a
  // blank character or a crash.
  const RETIRED = [
    'a04-avatarsample-a', 'a05-avatarsample-c', 'a94-rita',
    'a98-ethan', 'a107-dm-office-casual',
    'a438-shinojisan', 'a134-fuyutsuki-casual-dress',
  ];

  it('only lists ids that really are gone from the roster', () => {
    expect([...RETIRED_CAST_IDS].sort()).toEqual([...RETIRED].sort());
    for (const id of RETIRED_CAST_IDS) {
      expect(CHARACTERS.some((c) => c.id === id), id).toBe(false);
    }
  });

  it('migrates the saved pick to a companion the app still ships, and persists', () => {
    for (const id of RETIRED) {
      const h = withPrefs({ character: id, background: 'void', lang: 'yue', kidMode: false });
      const p = h.load();
      expect(p.character, id).not.toBe(id);
      // Not merely "some character" — a real, pickable one.
      expect(CHARACTERS.some((c) => c.id === p.character), id).toBe(true);
      expect(p.character).toBe(retiredReplacement(id));
      expect(CHARACTERS.map((c) => c.model)).toContain(characterById(p.character).model);
      // and the migration is written back, so it happens once
      expect(h.raw(), id).toContain(`"character":"${p.character}"`);
      h.restore();
    }
  });

  it('does not send the user all the way back to the default', () => {
    // A silent reset to a01-shino is the lazy fallback; the migration should
    // land on the nearest still-shipping sample instead.
    for (const id of RETIRED) expect(retiredReplacement(id)).not.toBe(DEFAULT_PREFS.character);
  });

  it('preserves the gender of the pick it replaces', () => {
    // a04/a134 were female; a05/a94/a98/a107/a438 were male. Landing a male
    // pick on a female companion would also silently rewrite lastFemale.
    expect(characterById(retiredReplacement('a04-avatarsample-a')).gender).toBe('female');
    expect(characterById(retiredReplacement('a05-avatarsample-c')).gender).toBe('male');
    expect(characterById(retiredReplacement('a94-rita')).gender).toBe('male');
    expect(characterById(retiredReplacement('a98-ethan')).gender).toBe('male');
    expect(characterById(retiredReplacement('a107-dm-office-casual')).gender).toBe('male');
    expect(characterById(retiredReplacement('a438-shinojisan')).gender).toBe('male');
    expect(characterById(retiredReplacement('a134-fuyutsuki-casual-dress')).gender).toBe('female');
  });

  it('keeps lastFemale consistent with the migrated pick', () => {
    // a04 lands on a female companion, so lastFemale follows the pick — the same
    // rule any female selection follows.
    const female = withPrefs({
      character: 'a04-avatarsample-a', background: 'void', lang: 'yue', kidMode: false, lastFemale: 'a16-vita',
    });
    expect(female.load().lastFemale).toBe('a02-shibu');
    female.restore();

    // a05 lands on a male companion, so the remembered female must survive
    // rather than be overwritten by the replacement.
    const male = withPrefs({
      character: 'a05-avatarsample-c', background: 'void', lang: 'yue', kidMode: false, lastFemale: 'a16-vita',
    });
    const p = male.load();
    expect(p.character).toBe('a24-hairsample-male');
    expect(p.lastFemale).toBe('a16-vita');
    male.restore();
  });

  it('still resolves the retired id to a real character through characterById', () => {
    for (const id of RETIRED) {
      expect(characterById(id).id).not.toBe(id);
      expect(CHARACTERS.some((c) => c.id === characterById(id).id)).toBe(true);
    }
  });

  it('keeps the retired badge number so it never reads as an unknown id', () => {
    expect(castNo('a04-avatarsample-a')).toBe(4);
    expect(castNo('a05-avatarsample-c')).toBe(5);
    expect(castNo('a94-rita')).toBe(27);
    // J-106: the owner deleted characters 31 and 37; the numbers stay reserved.
    expect(castNo('a98-ethan')).toBe(31);
    expect(castNo('a107-dm-office-casual')).toBe(37);
    // J-113: 89 and 187 stay reserved, so neither ever reads as an unknown id.
    expect(castNo('a438-shinojisan')).toBe(89);
    expect(castNo('a134-fuyutsuki-casual-dress')).toBe(187);
  });

  it('lands a saved ETHAN pick (badge 31) on a real male, not "unknown character"', () => {
    // The phone-smoke wording is literally "a saved selection that pointed at
    // ETHAN lands somewhere valid instead of 'unknown character'".
    const h = withPrefs({
      character: 'a98-ethan', background: 'void', lang: 'yue', kidMode: false, lastFemale: 'a16-vita',
    });
    const p = h.load();
    expect(p.character).not.toBe('a98-ethan');
    expect(CHARACTERS.some((c) => c.id === p.character)).toBe(true);
    expect(characterById(p.character).gender).toBe('male');
    expect(p.lastFemale).toBe('a16-vita');
    h.restore();
  });

  it('lands saved 89 and 187 picks on a real surviving card of the same gender', () => {
    // The owner deleted both on 2026-12-13 (J-113). The migration must be the
    // same one that carries the 2026-11/12 retirements: a real female for 187,
    // a real male for 89, persisted, and never "unknown character".
    const cases = [
      ['a438-shinojisan', 89, 'male'],
      ['a134-fuyutsuki-casual-dress', 187, 'female'],
    ] as const;
    for (const [id, badge, gender] of cases) {
      expect(castNo(id), id).toBe(badge);
      const h = withPrefs({
        character: id, background: 'void', lang: 'yue', kidMode: false, lastFemale: 'a16-vita',
      });
      const p = h.load();
      expect(p.character, id).not.toBe(id);
      expect(CHARACTERS.some((c) => c.id === p.character), id).toBe(true);
      expect(characterById(p.character).gender, id).toBe(gender);
      expect(p.character, id).toBe(retiredReplacement(id));
      expect(h.raw(), id).toContain(`"character":"${p.character}"`);
      h.restore();
    }
  });

  it('gives a minigame a playable companion instead of the removed mesh', () => {
    // v1 mini-games are female-only, so even the male retired picks resolve to
    // a real female companion (never the removed mesh).
    for (const id of RETIRED) {
      const companion = resolveMiniGameCompanion(id);
      expect(CHARACTERS.some((c) => c.id === companion.id), id).toBe(true);
      expect(companion.gender, id).toBe('female');
      expect(companion.model, id).toMatch(/^want\//);
    }
  });

  it('a retired id is not a female library id either', () => {
    for (const id of RETIRED) expect(femaleLibraryId(id)).toBeUndefined();
  });
});
