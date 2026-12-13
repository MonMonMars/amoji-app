import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { listIdlePickerRows, idlePickerRowFor } from '../lib/idle-chat-picker';
import { IDLE_RAIL_MAX, IDLE_RAIL_MIN } from '../lib/idle-rail-poses';
import { OWNER_IDLE_RAIL_CLIP_IDS } from '../lib/idle-rail-ship-set';
import { idleByClipId, IDLE_LIBRARY } from '../lib/idle-library';
import { CHAT_IDLE_CURATED, curatedRailByClipId } from '../lib/idle-curated-rail';
import { ownerIdleRailNums } from '../lib/idle-owner-pick';
import { listOwnerOffRailIdleRows } from '../lib/idle-owner-offrail';
import {
  clearIdlePick,
  forgetIdlePickCache,
  idlePickFor,
  resetIdlePicks,
  saveIdlePick,
} from '../lib/idle-pick';
import {
  forgetIdleEnabledCache,
  listEnabledIdleClipIds,
  resetIdleEnabled,
  setIdleEnabled,
} from '../lib/idle-enabled';
import { forgetOwnerOffRailIdleCache } from '../lib/idle-owner-offrail';
import { forgetOwnerPickerDecisionCache } from '../lib/owner-picker-decisions';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

function mockStorage() {
  const store = new Map<string, string>();
  (globalThis as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => store.clear(),
    key: () => null,
    get length() { return store.size; },
  };
  return store;
}

beforeEach(() => {
  mockStorage();
  forgetIdlePickCache();
  forgetIdleEnabledCache();
  forgetOwnerOffRailIdleCache();
  forgetOwnerPickerDecisionCache();
});

afterEach(() => {
  resetIdlePicks();
  resetIdleEnabled();
  forgetIdlePickCache();
  forgetIdleEnabledCache();
  forgetOwnerOffRailIdleCache();
  forgetOwnerPickerDecisionCache();
});

describe('in-chat idle picker rows (r282)', () => {
  it('lists the 27-chip owner rail: 8/9 kept, old 9/10 restored at 10/11', () => {
    const picker = listIdlePickerRows();
    const ids = new Set(picker.map((r) => r.clipId));
    // J-031 + J-039: the rail is the committed 27-chip owner order, not the
    // 採用 list plus a top-up any more.
    expect(picker.length).toBe(27);
    expect(picker.length).toBeGreaterThanOrEqual(IDLE_RAIL_MIN);
    expect(picker.length).toBeLessThanOrEqual(IDLE_RAIL_MAX);
    // The two poses the owner told us to keep are still here.
    expect(ids.has('lib_C158')).toBe(true);
    expect(ids.has('lib_C159')).toBe(true);
    // His old rail 9 and 10 came back at 10/11 (J-039), not at 9/10, because 9
    // is ShowOff which he approved keeping.
    expect(picker[9]!.clipId).toBe('IdleRpmFStanding001');
    expect(picker[10]!.clipId).toBe('IdleInnersceneSam');
    // The rest of the old poses he told us to delete and replace are still gone.
    for (const clipId of [
      'IdleMixamoIdle', 'IdleMixamoBreathing', 'IdleMixamoHappy', 'lib_C156', 'lib_C157',
    ]) {
      expect(ids.has(clipId), clipId).toBe(false);
      // … but they still exist in the library, nothing was deleted.
      expect(idleByClipId(clipId), clipId).toBeTruthy();
      expect(idleByClipId(clipId)!.retired, clipId).not.toBe(true);
    }
    // C-coded rows keep their C-codes on the rail.
    expect(picker.find((r) => r.clipId === 'lib_C158')?.label).toBe('C158');
    expect(picker.find((r) => r.clipId === 'lib_C159')?.label).toBe('C159');
    expect(picker.find((r) => r.clipId === 'IdleMixamoIdle')).toBeUndefined();
  });

  it('renders in the committed rail order, not a C-code re-sort', () => {
    // The C-code sort put the L-coded rows at positions 8/9 and broke the
    // owner's "keep 8 and 9" instruction; the ship set now owns the order.
    const labels = listIdlePickerRows().map((r) => r.label);
    expect(labels).toEqual([...OWNER_IDLE_RAIL_CLIP_IDS].map(
      (id) => idleByClipId(id)!.cId ?? `L${idleByClipId(id)!.num}`,
    ));
    expect(listIdlePickerRows().every((r) => r.playable)).toBe(true);
  });

  it('pins a picker idle and persists it across a cache reload', () => {
    // C159 is one of the table rows used to top the owner pick up to 9.
    const row = idlePickerRowFor('lib_C159');
    expect(row?.playable).toBe(true);

    expect(saveIdlePick('demo-char', 'lib_C159')).toBe('lib_C159');
    expect(idlePickFor('demo-char')).toBe('lib_C159');

    // Simulate a page reload: drop the in-memory cache, re-read localStorage.
    forgetIdlePickCache();
    expect(idlePickFor('demo-char')).toBe('lib_C159');

    // A pin saved before the 9–12 pruning (C164 was a duplicate situation) no
    // longer resolves to a rail row — the chat page drops it instead of
    // rendering a dead chip.
    expect(idlePickerRowFor('lib_C164')).toBeUndefined();
  });

  it('unpinning clears the pin so normal rotation resumes', () => {
    saveIdlePick('demo-char', 'IdleMixamoHappy');
    expect(idlePickFor('demo-char')).toBe('IdleMixamoHappy');
    clearIdlePick('demo-char');
    forgetIdlePickCache();
    expect(idlePickFor('demo-char')).toBeNull();
    // No pin = chat-auto is free to drive the body again.
    const chat = read('app/chat/page.tsx');
    expect(chat).toContain('clearIdlePick(character.id)');
    expect(chat).toContain('setIdleClip(null)');
  });

  it('the chat page lets a pin override content-driven rotation', () => {
    const chat = read('app/chat/page.tsx');
    expect(chat).toContain('idlePickFor(character.id)');
    // J-025: a stored pose preview outranks the rail pin; with no preview the
    // pin still outranks content-driven rotation (the ordering is explicit).
    // J-131: the third fallback guards the opening idle against a deleted pose.
    expect(chat).toContain('setIdleClip(preview ?? pin ??');
    expect(chat).toContain('isDeletedIdleRailClip(autoIdle) ? firstKeptIdleClipId() : autoIdle');
    expect(chat).toMatch(/if \(pinnedIdleRef\.current\) return;/);
    expect(chat).toContain('saveIdlePick(character.id, clipId)');
    // The trigger lives in the room itself — two rails, never a sheet over her.
    expect(chat).toContain('<ChatIdlePokeRails');
    expect(chat).not.toContain('<IdlePickerSheet');
  });

  it('the chat room shows numbered rails, not a covering sheet', () => {
    const rails = read('components/ChatIdlePokeRails.tsx');
    const geometry = read('lib/chat-rails-geometry.ts');
    expect(rails).toContain('data-testid="chat-rails-idle"');
    expect(rails).toContain('data-testid="chat-rails-poke"');
    expect(rails).toContain('env(safe-area-inset-top');
    expect(rails).toContain('env(safe-area-inset-left');
    expect(rails).toContain('env(safe-area-inset-right');
    // The bottom inset moved into the shared `bottom` constant (J-082), so the
    // column can also clear the measured dock; it is still honoured.
    expect(rails).toContain('CHAT_RAIL_BAND_BOTTOM_CSS');
    expect(geometry).toContain('env(safe-area-inset-bottom');
    // The r282 bottom sheet covered the character; it is gone.
    expect(() => read('components/IdlePickerSheet.tsx')).toThrow();
  });
});

describe('seven Shapeweld motions (r282)', () => {
  const NEW = ['lib_C156', 'lib_C157', 'lib_C158', 'lib_C159', 'lib_C160', 'lib_C164', 'lib_C165'];

  it('ships in IDLE_LIBRARY as nums 127–133', () => {
    NEW.forEach((clipId, i) => {
      const row = idleByClipId(clipId);
      expect(row, clipId).toBeTruthy();
      expect(row!.num).toBe(127 + i);
      expect(row!.cId).toBe(`C${clipId.replace('lib_C', '')}`);
      expect(row!.playable).toBe(true);
      expect(row!.defaultEnabled).toBe(false);
    });
    // Feet-planted rows are explicitly flagged.
    expect(idleByClipId('lib_C164')!.planted).toBe(true);
    expect(idleByClipId('lib_C165')!.planted).toBe(true);
    expect(idleByClipId('lib_C156')!.planted).toBe(false);
  });

  it('appears ONLY in the picker — never on a curated rail', () => {
    expect(CHAT_IDLE_CURATED).toHaveLength(39);
    // C164/C165 were deleted from the catalog on 2026-12-01 (duplicate
    // situations). J-031 (2026-12-05): the owner kept ONLY C158 and C159, so
    // C156/C157 are off the rail too; C160 stays in the library right after
    // them and is not on the rail.
    const STILL_ON_RAIL = ['lib_C158', 'lib_C159'];
    const PRUNED = ['lib_C156', 'lib_C157', 'lib_C160', 'lib_C164', 'lib_C165'];
    for (const clipId of NEW) {
      expect(curatedRailByClipId(clipId)).toBeUndefined();
    }
    for (const clipId of STILL_ON_RAIL) {
      expect(listIdlePickerRows().some((r) => r.clipId === clipId), clipId).toBe(true);
    }
    for (const clipId of PRUNED) {
      expect(listIdlePickerRows().some((r) => r.clipId === clipId), clipId).toBe(false);
      // Deleted from the rail, still shipped in the library (not deleted work).
      expect(idleByClipId(clipId), clipId).toBeTruthy();
    }
    // And the curated rail membership itself did not grow. C196 (2026-12-02) is
    // the catwalk appended after the r282 seven; it is picker/library only,
    // like them. Scoped to <= 134: #135–150 is the separate KayKit-gap batch,
    // asserted in its own describe block below.
    expect(
      IDLE_LIBRARY.filter((e) => e.num >= 127 && e.num <= 134).map((e) => e.clipId),
    ).toEqual([
      ...NEW,
      'lib_C196',
    ]);
  });

  it('adds the Shapeweld catwalk as #134 / C196, picker-only and feet-free', () => {
    const row = idleByClipId('lib_C196');
    expect(row, 'lib_C196').toBeTruthy();
    expect(row!.num).toBe(134);
    expect(row!.cId).toBe('C196');
    expect(row!.playable).toBe(true);
    expect(row!.defaultEnabled).toBe(false);
    // It is a catwalk WALK loop, not a standing pose: marking it planted would
    // pin the stride flat (plant-feet.ts frees it via LOCOMOTION_CLIP_IDS).
    expect(row!.planted).toBe(false);
    // Source file is C161_Shapeweld_CatwalkIdle.vrma — that C161 belongs to the
    // free-library gallery and to the repo's retired IdleUAL2Phone row, so the
    // catwalk ships under C196 and must not alias the phone clip.
    expect(row!.path).toContain('C161_Shapeweld_CatwalkIdle.vrma');
    expect(row!.path).not.toBe(idleByClipId('IdleUAL2Phone')!.path);
    expect(row!.clipId).not.toBe('IdleUAL2Phone');
    // The codes the gallery already gave other clips must stay unclaimed here.
    for (const taken of ['C161', 'C166', 'C167', 'C168', 'C169', 'C194', 'C195']) {
      expect(
        IDLE_LIBRARY.filter((e) => e.cId === taken && e.playable && !e.retired).map((e) => e.clipId),
        taken,
      ).not.toContain('lib_C196');
    }
    expect(curatedRailByClipId('lib_C196')).toBeUndefined();
    expect(listIdlePickerRows().some((r) => r.clipId === 'lib_C196')).toBe(false);
    expect(listEnabledIdleClipIds()).not.toContain('lib_C196');
  });
});

describe('sixteen KayKit-gap / UAL1 motions (#135–150)', () => {
  const BATCH = [
    ['lib_C134', 'KayKitAttack1h'],
    ['lib_C135', 'KayKitAttackCombo'],
    ['lib_C136', 'KayKitHeavyAttack'],
    ['lib_C137', 'KayKitBlock'],
    ['lib_C138', 'KayKitAttackSpinning'],
    ['lib_C140', 'KayKitRoll'],
    ['lib_C141', 'KayKitPickUp'],
    ['lib_C142', 'KayKitClimbing'],
    ['lib_C143', 'KayKitThrow'],
    ['lib_C132', 'KayKitRun'],
    ['lib_C133', 'KayKitDashFront'],
    ['lib_C139', 'KayKitWalk'],
    ['lib_C130', 'KayKitJump'],
    ['lib_C131', 'KayKitHop'],
    ['lib_C162', 'UALHitChest'],
    ['lib_C163', 'UALHitHead'],
  ] as const;

  it('ships in IDLE_LIBRARY as contiguous nums 135–150', () => {
    BATCH.forEach(([clipId, name], i) => {
      const row = idleByClipId(clipId);
      expect(row, clipId).toBeTruthy();
      expect(row!.num).toBe(135 + i);
      expect(row!.cId).toBe(clipId.replace('lib_', ''));
      expect(row!.name).toBe(name);
      expect(row!.playable).toBe(true);
      expect(row!.defaultEnabled).toBe(false);
      expect(row!.vrmaUrl).toContain(`${clipId}.vrma`);
    });
  });

  it('is library-only: never promoted onto a curated rail', () => {
    for (const [clipId] of BATCH) {
      expect(curatedRailByClipId(clipId), clipId).toBeUndefined();
    }
    expect(listEnabledIdleClipIds()).not.toContain('lib_C130');
    expect(listEnabledIdleClipIds()).not.toContain('lib_C134');
  });
});

describe('24 Microsoft Rocketbox standing idles (#151–174)', () => {
  const BATCH = [
    ['lib_C170', 'RocketboxBreatheF01', true],
    ['lib_C171', 'RocketboxBreatheM01', true],
    ['lib_C172', 'RocketboxNeutralF01', true],
    ['lib_C173', 'RocketboxNeutralM01', true],
    ['lib_C174', 'RocketboxBreatheF02', true],
    ['lib_C175', 'RocketboxBreatheM02', true],
    ['lib_C176', 'RocketboxBreatheF03', true],
    ['lib_C177', 'RocketboxBreatheM03', true],
    ['lib_C178', 'RocketboxNeutralF02', true],
    ['lib_C179', 'RocketboxNeutralM02', true],
    ['lib_C180', 'RocketboxNeutralF03', true],
    ['lib_C181', 'RocketboxNeutralM03', true],
    ['lib_C182', 'RocketboxNeutralF04', true],
    ['lib_C183', 'RocketboxNeutralM04', true],
    ['lib_C184', 'RocketboxNeutralF05', true],
    ['lib_C185', 'RocketboxNeutralM05', true],
    ['lib_C186', 'RocketboxNeutralF06', true],
    ['lib_C187', 'RocketboxNeutralM06', true],
    ['lib_C188', 'RocketboxNeutralF07', false],
    ['lib_C189', 'RocketboxNeutralM07', true],
    ['lib_C190', 'RocketboxNeutralF08', true],
    ['lib_C191', 'RocketboxNeutralM08', false],
    ['lib_C192', 'RocketboxNeutralF09', true],
    ['lib_C193', 'RocketboxNeutralM09', true],
  ] as const;

  it('ships in IDLE_LIBRARY as contiguous nums 151–174', () => {
    BATCH.forEach(([clipId, name], i) => {
      const row = idleByClipId(clipId);
      expect(row, clipId).toBeTruthy();
      expect(row!.num).toBe(151 + i);
      expect(row!.cId).toBe(clipId.replace('lib_', ''));
      expect(row!.name).toBe(name);
      expect(row!.playable).toBe(true);
      expect(row!.defaultEnabled).toBe(false);
      expect(row!.vrmaUrl).toContain(`${clipId}.vrma`);
    });
  });

  it('plants all but the two that really step (C188, C191)', () => {
    // Measured on the shipped VRMA through the production hips rebase + clip
    // factory: 22 stay inside 0.0–7.3 cm of ankle rest height (a weight shift
    // that planting pins instead of letting slide). C188 lifts 25.4 cm and
    // C191 15.3 cm — real steps, so the mixer owns hips+legs.
    for (const [clipId, , planted] of BATCH) {
      expect(idleByClipId(clipId)!.planted, clipId).toBe(planted);
    }
  });

  it('is library-only: never promoted onto a curated rail', () => {
    for (const [clipId] of BATCH) {
      expect(curatedRailByClipId(clipId), clipId).toBeUndefined();
    }
    expect(listEnabledIdleClipIds()).not.toContain('lib_C170');
    expect(listEnabledIdleClipIds()).not.toContain('lib_C193');
    expect(listIdlePickerRows().some((r) => r.clipId === 'lib_C170')).toBe(false);
  });
});

describe('Rokoko dance B-sides are catalogue-only (r2026-12-02.361)', () => {
  const NEW = ['lib_C115', 'lib_C129', 'lib_C144', 'lib_C145'];

  it('ships in IDLE_LIBRARY as nums 175–178', () => {
    NEW.forEach((clipId, i) => {
      const row = idleByClipId(clipId);
      expect(row, clipId).toBeTruthy();
      expect(row!.num).toBe(175 + i);
      expect(row!.cId).toBe(`C${clipId.replace('lib_C', '')}`);
      expect(row!.playable).toBe(true);
      expect(row!.defaultEnabled).toBe(false);
      // Feet are free: this is a dance, and C144 is a SITTING dance.
      expect(row!.planted, clipId).toBe(false);
    });
  });

  it('is never auto-rotated in and never takes a curated rail row', () => {
    for (const clipId of NEW) {
      expect(curatedRailByClipId(clipId), clipId).toBeUndefined();
      expect(listEnabledIdleClipIds(), clipId).not.toContain(clipId);
    }
    // The curated catalog itself did not grow.
    expect(CHAT_IDLE_CURATED).toHaveLength(39);
  });
});

describe('owner picks 2026-12-05 (C118/C119 re-convert + C197/C198)', () => {
  it('ships the two new dances as nums 179–180, picker-only and feet-free', () => {
    const BATCH = [
      ['lib_C197', 'RokokoClubDancer04Back', 'C197', 179],
      ['lib_C198', 'UAL1DanceLoop', 'C198', 180],
    ] as const;
    for (const [clipId, name, cId, num] of BATCH) {
      const row = idleByClipId(clipId);
      expect(row, clipId).toBeTruthy();
      expect(row!.num).toBe(num);
      expect(row!.cId).toBe(cId);
      expect(row!.name).toBe(name);
      expect(row!.playable).toBe(true);
      expect(row!.defaultEnabled).toBe(false);
      // Standing dances, so the catalogue's planted flag is false even though
      // the gallery labels C125/C03 are already taken by the 3dchat clips.
      expect(row!.planted, clipId).toBe(false);
      expect(row!.path).toMatch(/^animations\/dance\//);
      expect(curatedRailByClipId(clipId), clipId).toBeUndefined();
      expect(listEnabledIdleClipIds(), clipId).not.toContain(clipId);
    }
  });

  it('un-retires the re-converted C118/C119 club dances', () => {
    for (const [num, clipId] of [[105, 'lib_C118'], [106, 'lib_C119']] as const) {
      const row = idleByClipId(clipId)!;
      expect(row.num, clipId).toBe(num);
      expect(row.retired, clipId).not.toBe(true);
      expect(row.playable, clipId).toBe(true);
      expect(row.planted, clipId).toBe(false);
    }
  });
});

describe('r281 rail authority still holds (r282 regression guard)', () => {
  it('keeps the owner ship-set rails at [4,5,10]', () => {
    expect(ownerIdleRailNums()).toEqual([4, 5, 10]);
  });

  it('rail OFF still wins over the owner 採用 list for C16/C18', () => {
    // Turn the C16 rail (#3) and both C18 rails (#22/#23) off.
    setIdleEnabled(3, false);
    setIdleEnabled(22, false);
    setIdleEnabled(23, false);
    const enabled = listEnabledIdleClipIds();
    expect(enabled).not.toContain('IdleMixamoBreathing');
    expect(enabled).not.toContain('IdleMixamoHappy');
    // C14/C15 stay switchable off-rail rows, default ON.
    expect(listOwnerOffRailIdleRows().map((r) => r.label)).toEqual(['C14', 'C15']);
    expect(enabled).toEqual(expect.arrayContaining(['IdleMixamoIdle', 'IdleMixamoStanding']));
  });

  it('the new picker rows are never auto-rotated in (no promotion)', () => {
    const enabled = listEnabledIdleClipIds();
    for (const clipId of ['lib_C156', 'lib_C164', 'lib_C165']) {
      expect(enabled).not.toContain(clipId);
    }
  });
});

