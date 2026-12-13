/**
 * J-131 (owner 2026-12-13) — the left idle rail offers ONLY the poses he keeps.
 *
 * Owner, verbatim:
 *   「1. idle 1 and 2 is floating under water idle pose …
 *     2. keep idle 7, use this one when the character talking happily.
 *     3. use idle 10, but adjust the finger, use relax fingers, and adjust the
 *     head move…
 *     4. keep idle 19 as a super relax, hands down pose.
 *     5. 1 to 27 in the left, only keep the above selected idle pose, and please
 *     delete all other.」
 *   「those pose I asked to delete still here, please delete the one i asked to
 *    delete」
 *
 * And the final content decision, when asked how the five sit with the hidden
 * C/L rows:
 *   「The five, plus the full C/L library in the same scroll」
 *
 * The second delete message is the one that matters now: a pruned pose must be
 * ABSENT, not hidden. The guard this file exists for is the other half of that
 * contract — deleting from the UI must never destroy the library data.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { listIdlePickerRows } from '../lib/idle-chat-picker';
import {
  deletedIdleRailChipCount,
  deletedIdleRailClipIds,
  deletedIdleRailNumbers,
  firstKeptIdleClipId,
  isDeletedIdleRailClip,
  isIdleRailNumberVisible,
  isKeptIdleRailClip,
  OWNER_KEPT_IDLE_RAIL_NUMBERS,
  OWNER_PRUNE_SUPERSEDED_NOTE,
  visibleIdleRailClipIds,
  visibleIdleRailNumbers,
} from '../lib/idle-rail-prune';
import { idleRailClipIdAt, OWNER_IDLE_RAIL_CLIP_IDS } from '../lib/idle-rail-ship-set';
import { idleByClipId } from '../lib/idle-library';
import { isClipInChatPoseColumn, listChatPoseColumnRows } from '../lib/chat-pose-column';

const web = join(__dirname, '..');

/** The five keeps he named, resolved through the shipped 27-chip rail. */
const KEEPS: ReadonlyArray<{ n: number; clipId: string }> = [
  { n: 1, clipId: 'lib_C113' },
  { n: 2, clipId: 'lib_C114' },
  { n: 7, clipId: 'TaDa' },
  { n: 10, clipId: 'IdleRpmFStanding001' },
  { n: 19, clipId: 'Bow' },
];

describe("J-131 — the owner's 1…27 resolves to the shipped rail, unchanged", () => {
  it('is still the committed 27-chip ship set (nothing was renumbered)', () => {
    expect(OWNER_IDLE_RAIL_CLIP_IDS).toHaveLength(27);
    expect(listIdlePickerRows()).toHaveLength(27);
    expect(listIdlePickerRows().map((r) => r.railNum)).toEqual(
      Array.from({ length: 27 }, (_, i) => i + 1),
    );
  });

  it('maps his five keeps to the exact clip ids he named', () => {
    expect(OWNER_KEPT_IDLE_RAIL_NUMBERS).toEqual([1, 2, 7, 10, 19]);
    for (const { n, clipId } of KEEPS) {
      expect(idleRailClipIdAt(n), `rail ${n}`).toBe(clipId);
      expect(isIdleRailNumberVisible(n), `rail ${n} is a chip`).toBe(true);
      expect(isKeptIdleRailClip(clipId), clipId).toBe(true);
    }
  });

  it('deletes 8/9 from the UI too, and records that it supersedes the pin', () => {
    // J-031 pinned 8/9. The owner looked at the shipped rail and said the
    // deleted poses were still there — the newer, explicit instruction wins.
    for (const n of [8, 9]) {
      const clipId = idleRailClipIdAt(n)!;
      expect(isIdleRailNumberVisible(n), `old rail ${n}`).toBe(false);
      expect(isDeletedIdleRailClip(clipId), clipId).toBe(true);
      expect(isClipInChatPoseColumn(clipId), `${clipId} is absent from the column`).toBe(false);
    }
    expect(OWNER_PRUNE_SUPERSEDED_NOTE).toContain('please delete the one i asked to delete');
  });
});

describe('J-131 — what the left column prints', () => {
  it('is his five keeps in rail order, then the full remaining C/L library', () => {
    expect(visibleIdleRailNumbers()).toEqual([1, 2, 7, 10, 19]);
    expect(visibleIdleRailClipIds()).toEqual([
      'lib_C113',
      'lib_C114',
      'TaDa',
      'IdleRpmFStanding001',
      'Bow',
    ]);
    const rows = listChatPoseColumnRows();
    const rail = rows.filter((row) => row.kind === 'rail');
    expect(rail.map((row) => (row.kind === 'rail' ? row.railNum : -1))).toEqual([
      1, 2, 7, 10, 19,
    ]);
    expect(rows.slice(0, 5).every((row) => row.kind === 'rail')).toBe(true);
    expect(rows.length).toBeGreaterThan(100);
  });

  it('deletes the other 22 numbers from the rail, without inventing a number', () => {
    const deleted = deletedIdleRailNumbers();
    expect(deleted).toHaveLength(22);
    expect(deletedIdleRailChipCount()).toBe(22);
    // A real partition of 1…27 — nothing lost, nothing invented.
    expect([...visibleIdleRailNumbers(), ...deleted].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 27 }, (_, i) => i + 1),
    );
    for (const n of deleted) expect(isIdleRailNumberVisible(n)).toBe(false);
    for (const n of [3, 4, 5, 6, 8, 9, 11, 12, 17, 20, 24, 27]) {
      expect(deleted, `old rail ${n} is deleted`).toContain(n);
    }
  });

  it('keeps the five chips on the numbers he speaks, with no reused number', () => {
    const numbers = visibleIdleRailNumbers();
    expect(new Set(numbers).size).toBe(numbers.length);
    for (const n of numbers) {
      expect(isIdleRailNumberVisible(n)).toBe(true);
      expect(isDeletedIdleRailClip(idleRailClipIdAt(n))).toBe(false);
    }
    // Every chip the column draws is one of the five; library rows use P keys.
    for (const row of listChatPoseColumnRows()) {
      if (row.kind === 'rail') expect(numbers).toContain(row.railNum);
      else expect(row.libKey).toMatch(/^P\d+$/);
    }
    // A fallback can never land on a deleted pose.
    expect(isDeletedIdleRailClip(firstKeptIdleClipId())).toBe(false);
  });
});

describe('J-131 — deleted from the UI, never destroyed in the library', () => {
  it('keeps every deleted clip as a playable library asset with its VRMA on disk', () => {
    const deleted = deletedIdleRailClipIds();
    expect(deleted).toHaveLength(22);
    for (const clipId of deleted) {
      const lib = idleByClipId(clipId);
      expect(lib, clipId).toBeTruthy();
      expect(lib!.retired, clipId).not.toBe(true);
      expect(lib!.playable, clipId).toBe(true);
      expect(lib!.vrmaUrl, clipId).toBeTruthy();
      expect(existsSync(join(web, 'public', lib!.vrmaUrl!)), clipId).toBe(true);
    }
  });

  it('offers no deleted clip anywhere in the left column', () => {
    // "Please delete the one I asked to delete" — not hidden, not greyed, gone.
    const rows = listChatPoseColumnRows();
    for (const clipId of deletedIdleRailClipIds()) {
      expect(rows.some((row) => row.clipId === clipId), clipId).toBe(false);
      expect(isClipInChatPoseColumn(clipId), clipId).toBe(false);
    }
  });

  it('still shows the five chips and the rest of the C/L library', () => {
    const rows = listChatPoseColumnRows();
    for (const clipId of visibleIdleRailClipIds()) {
      expect(rows.some((row) => row.clipId === clipId), clipId).toBe(true);
    }
    // A pose that was never on the rail is still one scroll away (C118 is a
    // dance that was never a numbered chip; C112 was old rail 20 and is gone).
    expect(isClipInChatPoseColumn('lib_C118')).toBe(true);
    expect(isClipInChatPoseColumn('lib_C112')).toBe(false);
    expect(rows.filter((row) => row.kind === 'library').length).toBeGreaterThan(100);
  });

  it('draws each clip exactly once in the column (no duplicate C/L row)', () => {
    const ids = listChatPoseColumnRows().map((row) => row.clipId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
