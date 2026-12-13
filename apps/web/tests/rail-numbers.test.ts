/**
 * Stable, contiguously numbered LIBRARY surfaces.
 *
 * Owner 2026-12-08 03:10, when asked whether the `姿` / `声` triggers should be
 * deleted: "Keep them but show all the buttons outside on the chat room. And
 * show them with number. So I can select which one to stay".
 *
 * He prunes by number, so a number must name one clip and must not move when he
 * taps something or reloads. These tests pin:
 *   1. the pose library is numbered P1…PN over `posePickerGroups()` order
 *      (owner's nine first, in his order);
 *   2. the voice library is numbered V1…VM over `POKE_VOICE_OPTIONS` and is
 *      gender-independent, so `V7` means one recording on every companion;
 *   3. the rail numbers are untouched — 1…27 idle, and the poke rail keeps
 *      the owner's 2 / 4 / 5 / 7 / 9 / 11 / 12 then 13…16 (1/3/6/8/10 retired);
 *   4. a tap / a reload cannot renumber anything (nothing reads play state);
 *   5. the documented removal rule is gaps, never renumber.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { POKE_REACTION_SFX } from '../lib/cma-reaction-gallery';
import { listIdlePickerRows } from '../lib/idle-chat-picker';
import { forgetPosePreviewCache, posePickerGroups, posePickerOptions, resetPosePreviews, savePosePreview } from '../lib/pose-picker';
import { pokeVoiceChipsFor } from '../lib/poke-speech';
import { POKE_VOICE_OPTIONS } from '../lib/poke-voice-picker';
import {
  POSE_LIBRARY_PREFIX,
  POSE_LIBRARY_RETIRED_NUMBERS,
  VOICE_LIBRARY_PREFIX,
  VOICE_LIBRARY_RETIRED_NUMBERS,
  poseLibraryKeyFor,
  poseLibraryNumbering,
  poseLibraryRowForNumber,
  railNumberSlots,
  voiceLibraryForGender,
  voiceLibraryKeyFor,
  voiceLibraryNumbering,
} from '../lib/rail-numbering';

class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  get length() { return this.m.size; }
}

beforeEach(() => {
  (globalThis as { localStorage: Storage }).localStorage = new MemoryStorage() as unknown as Storage;
  forgetPosePreviewCache();
});

afterEach(() => {
  resetPosePreviews();
  forgetPosePreviewCache();
});

describe('pose library numbering (P1…PN)', () => {
  it('covers every picker option exactly once, in the picker’s canonical order', () => {
    const rows = poseLibraryNumbering();
    expect(rows).toHaveLength(posePickerOptions().length);
    expect(rows.length).toBeGreaterThan(100);

    // Exactly the flat order of posePickerGroups(): owner's nine first.
    const canonical = posePickerGroups().flatMap((g) => g.rows.map((r) => r.clipId));
    expect(rows.map((r) => r.clipId)).toEqual(canonical);
    // His nine lead, in his order, and are the only owner rows.
    expect(rows.slice(0, 9).every((r) => r.group === 'owner')).toBe(true);
    expect(rows.filter((r) => r.group === 'owner')).toHaveLength(9);
  });

  it('numbers contiguously from 1 with a P prefix and no duplicates', () => {
    const rows = poseLibraryNumbering();
    expect(rows.map((r) => r.n)).toEqual(rows.map((_, i) => i + 1));
    expect(rows[0]!.key).toBe(`${POSE_LIBRARY_PREFIX}1`);
    expect(rows.at(-1)!.key).toBe(`${POSE_LIBRARY_PREFIX}${rows.length}`);
    expect(new Set(rows.map((r) => r.key)).size).toBe(rows.length);
    expect(new Set(rows.map((r) => r.clipId)).size).toBe(rows.length);
  });

  it('cannot be confused with a rail chip: every key is prefixed', () => {
    for (const row of poseLibraryNumbering()) {
      expect(row.key.startsWith(POSE_LIBRARY_PREFIX)).toBe(true);
      expect(row.key).toMatch(/^P\d+$/);
    }
  });

  it('keeps every later number fixed after a pick, a pin and a reload', () => {
    const before = poseLibraryNumbering().map((r) => `${r.key}:${r.clipId}`);
    // A tap = the page's pickPose path.
    const row = poseLibraryRowForNumber(12)!;
    expect(savePosePreview('char-a', row.clipId)).toBe(row.clipId);
    expect(poseLibraryNumbering().map((r) => `${r.key}:${r.clipId}`)).toEqual(before);

    // A reload = a fresh cache over the persisted value.
    forgetPosePreviewCache();
    expect(poseLibraryNumbering().map((r) => `${r.key}:${r.clipId}`)).toEqual(before);
  });

  it('resolves both ways: P12 → clip, clip → P12', () => {
    const row = poseLibraryRowForNumber(12);
    expect(row).toBeTruthy();
    expect(poseLibraryKeyFor(row!.clipId)).toBe('P12');
    expect(poseLibraryRowForNumber(0)).toBeUndefined();
    expect(poseLibraryRowForNumber(9999)).toBeUndefined();
    expect(poseLibraryKeyFor(null)).toBeNull();
    expect(poseLibraryKeyFor('not-a-clip')).toBeNull();
  });
});

describe('poke-voice library numbering (V1…VM)', () => {
  it('covers every option once, in POKE_VOICE_OPTIONS order, contiguously', () => {
    const rows = voiceLibraryNumbering();
    expect(rows).toHaveLength(POKE_VOICE_OPTIONS.length);
    expect(rows.map((r) => r.code)).toEqual(POKE_VOICE_OPTIONS.map((o) => o.code));
    expect(rows.map((r) => r.n)).toEqual(rows.map((_, i) => i + 1));
    expect(rows[0]!.key).toBe(`${VOICE_LIBRARY_PREFIX}1`);
    expect(rows.at(-1)!.key).toBe(`${VOICE_LIBRARY_PREFIX}${rows.length}`);
    for (const row of rows) expect(row.key).toMatch(/^V\d+$/);
  });

  it('is gender-independent — V7 names the same recording on any companion', () => {
    const all = voiceLibraryNumbering();
    const female = voiceLibraryForGender('female');
    const male = voiceLibraryForGender('male');
    expect(female.length + male.length).toBe(all.length);
    // A gender subset keeps the GLOBAL number, never re-numbers from 1.
    for (const row of [...female, ...male]) {
      expect(all.find((r) => r.code === row.code)!.n).toBe(row.n);
      expect(row.key).toBe(`V${row.n}`);
    }
    expect(voiceLibraryKeyFor(female[0]!.code)).toBe(female[0]!.key);
  });

  it('lists only takes that exist for that gender', () => {
    for (const gender of ['female', 'male'] as const) {
      for (const row of voiceLibraryForGender(gender)) expect(row.gender).toBe(gender);
    }
    expect(voiceLibraryForGender('female').length).toBeGreaterThan(5);
  });

  it('records the rail chip a take also owns, so the two surfaces cross-reference', () => {
    const rows = voiceLibraryNumbering();
    const withRail = rows.filter((r) => r.railNumber != null);
    expect(withRail.length).toBeGreaterThan(10);
    for (const row of withRail) {
      // J-137: the rail paints the owner's numbers 2…16 (1/3/6/8/10 retired).
      expect(row.railNumber).toBeGreaterThanOrEqual(1);
      expect(row.railNumber).toBeLessThanOrEqual(16);
    }
    // Every row is a NUMBERED rail chip. The 2026-12-02 catalog-only extras
    // (second female `ah`, male `yelp` / `arrr`) are deliberately not pickable
    // body voices (J-038), so the library can never resolve a take the owner
    // cannot see on the right.
    expect(rows.every((r) => r.railNumber != null)).toBe(true);
    // 14 takes over 11 chips: 10 female + 4 male (the four pruned chips took
    // six codes off this list on 2026-12-13).
    expect(voiceLibraryNumbering()).toHaveLength(14);
  });
});

describe('the shipped rails are NOT renumbered', () => {
  it('keeps the idle rail at 1…27', () => {
    expect(listIdlePickerRows()).toHaveLength(27);
  });

  it('paints only the numbers he spoke: 2/4/5/7/9/11/12 + 13…16', () => {
    expect(pokeVoiceChipsFor('female').map((c) => c.n)).toEqual([2, 4, 5, 7, 9, 11, 12, 13, 14, 15]);
    expect(pokeVoiceChipsFor('male').map((c) => c.n)).toEqual([2, 7, 15, 16]);
    for (const retired of [1, 3, 6, 8, 10]) {
      expect(POKE_REACTION_SFX.some((s) => s.n === retired), `#${retired}`).toBe(false);
    }
    expect(POKE_REACTION_SFX.some((s) => s.n === 16)).toBe(true);
    // Library keys can never collide with a bare rail number.
    for (const row of voiceLibraryNumbering()) expect(Number.isNaN(Number(row.key))).toBe(true);
  });
});

describe('removal rule: gaps, never renumber', () => {
  it('is contiguous while nothing is retired', () => {
    expect(POSE_LIBRARY_RETIRED_NUMBERS).toHaveLength(0);
    expect(VOICE_LIBRARY_RETIRED_NUMBERS).toHaveLength(0);
    expect(railNumberSlots(4, [])).toEqual([1, 2, 3, 4]);
  });

  it('leaves the retired slot empty so every later number keeps its meaning', () => {
    // If he deletes P2, P3… still mean the same clips.
    expect(railNumberSlots(4, [2])).toEqual([1, 3, 4, 5]);
    expect(railNumberSlots(4, [1, 2])).toEqual([3, 4, 5, 6]);
    expect(railNumberSlots(0, [1])).toEqual([]);
  });
});
