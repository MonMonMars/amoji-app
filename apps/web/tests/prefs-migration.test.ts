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
  // a438-shinojisan (89), a281-boy-piyachato (127), a265-rein41-salopette (132),
  // a141-azusa-komiko (184), a134-fuyutsuki-casual-dress (187) and
  // a111-showa-yukiko (188) on 2026-12-13, when he pruned the J-108 batch by
  // number (J-119).
  // Someone who picked one of them must still get a working companion, not a
  // blank character or a crash.
  const RETIRED = [
    'a04-avatarsample-a', 'a05-avatarsample-c', 'a94-rita',
    'a98-ethan', 'a107-dm-office-casual',
    'a438-shinojisan', 'a281-boy-piyachato', 'a265-rein41-salopette',
    'a134-fuyutsuki-casual-dress', 'a111-showa-yukiko', 'a141-azusa-komiko',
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
    // a04/a134/a111/a141 were female; a05/a94/a98/a107/a438/a281/a265 were male.
    // Landing a male pick on a female companion would also silently rewrite
    // lastFemale.
    expect(characterById(retiredReplacement('a04-avatarsample-a')).gender).toBe('female');
    expect(characterById(retiredReplacement('a05-avatarsample-c')).gender).toBe('male');
    expect(characterById(retiredReplacement('a94-rita')).gender).toBe('male');
    expect(characterById(retiredReplacement('a98-ethan')).gender).toBe('male');
    expect(characterById(retiredReplacement('a107-dm-office-casual')).gender).toBe('male');
    expect(characterById(retiredReplacement('a438-shinojisan')).gender).toBe('male');
    expect(characterById(retiredReplacement('a281-boy-piyachato')).gender).toBe('male');
    expect(characterById(retiredReplacement('a265-rein41-salopette')).gender).toBe('male');
    expect(characterById(retiredReplacement('a134-fuyutsuki-casual-dress')).gender).toBe('female');
    expect(characterById(retiredReplacement('a111-showa-yukiko')).gender).toBe('female');
    expect(characterById(retiredReplacement('a141-azusa-komiko')).gender).toBe('female');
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
    // J-119: 89, 127, 132, 184, 187 and 188 stay reserved, so none ever reads
    // as unknown.
    expect(castNo('a438-shinojisan')).toBe(89);
    expect(castNo('a281-boy-piyachato')).toBe(127);
    expect(castNo('a265-rein41-salopette')).toBe(132);
    expect(castNo('a134-fuyutsuki-casual-dress')).toBe(187);
    expect(castNo('a111-showa-yukiko')).toBe(188);
    expect(castNo('a141-azusa-komiko')).toBe(184);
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

  it('lands every J-119 retired pick on its documented surviving card, per badge', () => {
    // The owner is pruning the J-108 batch by number on 2026-12-13. This is an
    // explicit per-badge pin, not one generic loop: if a future deletion points
    // a stale preference at nothing, the failing badge names itself.
    const cases = [
      ['a438-shinojisan', 89, 'a93-edokko', 'male'],
      ['a281-boy-piyachato', 127, 'a277-casualmale', 'male'],
      ['a265-rein41-salopette', 132, 'a269-hoodieboy', 'male'],
      ['a134-fuyutsuki-casual-dress', 187, 'a137-koede-sumire-chef', 'female'],
      ['a111-showa-yukiko', 188, 'a142-salty-prototype', 'female'],
      ['a141-azusa-komiko', 184, 'a140-shoujoa', 'female'],
    ] as const;
    for (const [id, badge, target, gender] of cases) {
      expect(castNo(id), `${id} badge`).toBe(badge);
      // The target must be a real, pickable, same-gender survivor — not the id
      // itself, not a retired badge, and not a phantom.
      expect(retiredReplacement(id), `${id} replacement`).toBe(target);
      expect(CHARACTERS.some((c) => c.id === target), `${target} must ship`).toBe(true);
      expect(RETIRED_CAST_IDS, `${target} must not be retired`).not.toContain(target);
      expect(characterById(target).gender, `${target} gender`).toBe(gender);

      const h = withPrefs({
        character: id, background: 'void', lang: 'yue', kidMode: false, lastFemale: 'a16-vita',
      });
      const p = h.load();
      expect(p.character, `${id} migrated`).toBe(target);
      expect(characterById(p.character).gender, `${id} migrated gender`).toBe(gender);
      expect(h.raw(), `${id} persisted`).toContain(`"character":"${target}"`);
      h.restore();
    }
  });

  it('never collapses the six J-119 retirements onto one survivor', () => {
    // 127/132 and 184/187/188 sit within a few numbers of each other. Mapping
    // all three females onto 183 (or onto 187, which is itself retired) — or the
    // two males onto 89's card — would be a silent "collapse": every saved pick
    // would become the same companion. The six replacements must be six
    // distinct, still-shipping cards.
    const pruning = [
      'a438-shinojisan', 'a281-boy-piyachato', 'a265-rein41-salopette',
      'a134-fuyutsuki-casual-dress', 'a111-showa-yukiko', 'a141-azusa-komiko',
    ];
    const targets = pruning.map((id) => retiredReplacement(id));
    expect(new Set(targets).size, `targets: ${targets.join(', ')}`).toBe(pruning.length);
    for (const t of targets) {
      expect(CHARACTERS.some((c) => c.id === t), `${t} must ship`).toBe(true);
      expect(RETIRED_CAST_IDS, `${t} must not be retired`).not.toContain(t);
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
