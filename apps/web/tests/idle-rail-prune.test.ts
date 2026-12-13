/**
 * J-131 (owner 2026-12-13) — the left idle rail is pruned to the poses he keeps.
 *
 * Owner, verbatim:
 *   「1. idle 1 and 2 is floating under water idle pose …
 *     2. keep idle 7, use this one when the character talking happily.
 *     3. use idle 10, but adjust the finger, use relax fingers, and adjust the
 *     head move…
 *     4. keep idle 19 as a super relax, hands down pose.
 *     5. 1 to 27 in the left, only keep the above selected idle pose, and please
 *     delete all other.」
 *
 * The guard this file exists for: HIDE, NEVER DELETE. A future agent must not be
 * able to satisfy the rail by destroying his library, so every hidden chip is
 * asserted to still be a playable library row AND still reachable in the left
 * column as a library row.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { listIdlePickerRows } from '../lib/idle-chat-picker';
import {
  isIdleRailNumberVisible,
  idleRailPositionFor,
  hiddenIdleRailChipCount,
  hiddenIdleRailClipIds,
  hiddenIdleRailNumbers,
  OWNER_KEPT_IDLE_RAIL_NUMBERS,
  PINNED_IDLE_RAIL_NUMBERS,
  PINNED_IDLE_RAIL_REASON,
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

/** The J-031 pin: "Keep the existing 8 and 9 as it is." */
const PINNED: ReadonlyArray<{ n: number; clipId: string }> = [
  { n: 8, clipId: 'lib_C158' },
  { n: 9, clipId: 'lib_C159' },
];

describe('J-131 — the owner\'s 1…27 resolves to the shipped rail, unchanged', () => {
  it('is still the committed 27-chip ship set (nothing was renumbered)', () => {
    expect(OWNER_IDLE_RAIL_CLIP_IDS).toHaveLength(27);
    // The resolution is untouched: the rail still resolves 27 rows, which is why
    // a hidden chip keeps its number retired-but-known (J-122 contract).
    expect(listIdlePickerRows()).toHaveLength(27);
    expect(listIdlePickerRows().map((r) => r.railNum)).toEqual(
      Array.from({ length: 27 }, (_, i) => i + 1),
    );
  });

  it('maps his five keeps to the exact clip ids he named', () => {
    expect(OWNER_KEPT_IDLE_RAIL_NUMBERS).toEqual([1, 2, 7, 10, 19]);
    for (const { n, clipId } of KEEPS) {
      expect(idleRailClipIdAt(n), `rail ${n}`).toBe(clipId);
      expect(idleRailPositionFor(clipId), `${clipId} position`).toBe(n);
    }
  });

  it('keeps the pinned 8/9 where he told us to leave them, and says why', () => {
    expect(PINNED_IDLE_RAIL_NUMBERS).toEqual([8, 9]);
    for (const { n, clipId } of PINNED) {
      expect(idleRailClipIdAt(n), `rail ${n}`).toBe(clipId);
    }
    // The reconciliation is recorded, not implied: the ledger quotes this.
    expect(PINNED_IDLE_RAIL_REASON).toContain('Keep the existing 8 and 9 as it is');
  });
});

describe('J-131 — what the left column prints', () => {
  it('is his five keeps plus the pinned pair, in rail order', () => {
    expect(visibleIdleRailNumbers()).toEqual([1, 2, 7, 8, 9, 10, 19]);
    expect(visibleIdleRailClipIds()).toEqual([
      'lib_C113',
      'lib_C114',
      'TaDa',
      'lib_C158',
      'lib_C159',
      'IdleRpmFStanding001',
      'Bow',
    ]);
    const rows = listChatPoseColumnRows();
    const rail = rows.filter((row) => row.kind === 'rail');
    expect(rail.map((row) => (row.kind === 'rail' ? row.railNum : -1))).toEqual([
      1, 2, 7, 8, 9, 10, 19,
    ]);
  });

  it('hides the other 20 numbers without dropping any clip', () => {
    const hidden = hiddenIdleRailNumbers();
    expect(hidden).toHaveLength(20);
    expect(hiddenIdleRailChipCount()).toBe(20);
    // A real partition of 1…27 — nothing lost, nothing invented.
    expect([...visibleIdleRailNumbers(), ...hidden].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 27 }, (_, i) => i + 1),
    );
    for (const n of hidden) expect(isIdleRailNumberVisible(n)).toBe(false);
    expect(hidden).not.toContain(1);
    expect(hidden).not.toContain(2);
    expect(hidden).not.toContain(7);
    expect(hidden).not.toContain(8);
    expect(hidden).not.toContain(9);
    expect(hidden).not.toContain(10);
    expect(hidden).not.toContain(19);
  });

  it('never renumbers a survivor and never reuses a number', () => {
    const numbers = visibleIdleRailNumbers();
    expect(new Set(numbers).size).toBe(numbers.length);
    // Each survivor is still at the position the owner reads, so "10" is still
    // the resting idle he asked J-112 to fix.
    for (const n of numbers) expect(idleRailPositionFor(idleRailClipIdAt(n))).toBe(n);
    // The column cannot mint a new rail number: every chip it draws is one of
    // the survivors, and library rows use P keys instead of bare numbers.
    const rows = listChatPoseColumnRows();
    for (const row of rows) {
      if (row.kind === 'rail') expect(numbers).toContain(row.railNum);
      else expect(row.libKey).toMatch(/^P\d+$/);
    }
  });
});

describe('J-131 — hidden is not deleted (the library-retention guard)', () => {
  it('keeps every hidden clip in the library, playable, with its VRMA on disk', () => {
    const hidden = hiddenIdleRailClipIds();
    expect(hidden).toHaveLength(20);
    for (const clipId of hidden) {
      const lib = idleByClipId(clipId);
      expect(lib, clipId).toBeTruthy();
      expect(lib!.retired, clipId).not.toBe(true);
      expect(lib!.playable, clipId).toBe(true);
      expect(lib!.vrmaUrl, clipId).toBeTruthy();
      expect(existsSync(join(web, 'public', lib!.vrmaUrl!)), clipId).toBe(true);
    }
  });

  it('keeps every hidden clip selectable in the same left column', () => {
    // The whole point of exposing the pose library: a pose he pruned off the
    // rail is still one scroll away, not deleted.
    for (const clipId of hiddenIdleRailClipIds()) {
      expect(isClipInChatPoseColumn(clipId), clipId).toBe(true);
    }
  });

  it('draws each clip exactly once in the column (no double number for one pose)', () => {
    const ids = listChatPoseColumnRows().map((row) => row.clipId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
