/**
 * J-131 (owner 2026-12-13) — one scrollable list, with the C/L library exposed.
 *
 * Owner, verbatim:
 *   「the chat room, left side has a button, and you have hided many poses inside
 *    that button, those are CXX and LXX number and poses. please explose them
 *    out and list at the left, allow me to scroll them up and down and select
 *    like the existing idle pose button」
 *   「all buttons at the chat room, all use one long scrollable list, one list
 *    for pose, one list for voice.」
 *   「The five, plus the full C/L library in the same scroll」
 *   「those pose I asked to delete still here, please delete the one i asked to
 *    delete」
 *
 * Two invariants:
 *   1. the five kept chips come first, then the full remaining C/L library;
 *   2. the 22 deleted rail poses are absent from the column entirely — while
 *      still existing as library data/assets (the prune test owns that half).
 */
import { describe, expect, it } from 'vitest';

import {
  chatPoseColumnRailNumbers,
  chatPoseColumnRowFor,
  listChatPoseColumnRows,
} from '../lib/chat-pose-column';
import { poseLibraryNumbering, visiblePoseLibraryNumbering } from '../lib/rail-numbering';
import { posePickerOptions } from '../lib/pose-picker';
import { idleByClipId } from '../lib/idle-library';
import {
  deletedIdleRailClipIds,
  visibleIdleRailClipIds,
  visibleIdleRailNumbers,
} from '../lib/idle-rail-prune';

describe('J-131 — the one pose list', () => {
  const rows = listChatPoseColumnRows();
  const rail = rows.filter((row) => row.kind === 'rail');
  const library = rows.filter((row) => row.kind === 'library');

  it('starts with his five kept chips, then the full remaining C/L library', () => {
    expect(chatPoseColumnRailNumbers()).toEqual([1, 2, 7, 10, 19]);
    expect(visibleIdleRailNumbers()).toEqual([1, 2, 7, 10, 19]);
    expect(rail.map((row) => (row.kind === 'rail' ? row.clipId : ''))).toEqual(
      visibleIdleRailClipIds(),
    );
    // Everything the `姿` panel still offers is in the column, minus the five
    // clips already drawn as kept chips above.
    expect(library.length).toBe(visiblePoseLibraryNumbering().length - rail.length);
    expect(rows.length).toBe(rail.length + library.length);
    expect(rows.length).toBe(visiblePoseLibraryNumbering().length);
    // The chips come first, so his keeps are the first things he scrolls to.
    expect(rows.slice(0, rail.length).every((row) => row.kind === 'rail')).toBe(true);
  });

  it('deletes the 22 pruned poses from the column entirely', () => {
    const deleted = deletedIdleRailClipIds();
    expect(deleted).toHaveLength(22);
    for (const clipId of deleted) {
      expect(chatPoseColumnRowFor(clipId), `${clipId} is absent`).toBeUndefined();
    }
    // …and no library row is a deleted rail clip.
    for (const row of library) {
      if (row.kind !== 'library') continue;
      expect(deleted, row.clipId).not.toContain(row.clipId);
    }
  });

  it('represents every surviving library clip exactly once', () => {
    const expected = visiblePoseLibraryNumbering().map((row) => row.clipId);
    const column = rows.map((row) => row.clipId);
    expect(new Set(column).size).toBe(column.length);
    expect([...column].sort()).toEqual([...expected].sort());
    expect(column).toHaveLength(expected.length);
    // The canonical P numbers are preserved; deleted rows leave gaps, never
    // renumber the survivors.
    const canonical = new Map(poseLibraryNumbering().map((row) => [row.clipId, row]));
    for (const row of library) {
      if (row.kind !== 'library') continue;
      const source = canonical.get(row.clipId);
      expect(source, row.clipId).toBeTruthy();
      expect(row.libKey, row.clipId).toBe(source!.key);
      expect(row.libNum, row.clipId).toBe(source!.n);
      expect(row.code, row.clipId).toBe(source!.label);
    }
  });

  it('keeps a library row identifiable as its C/L code, never a bare rail number', () => {
    for (const row of library) {
      if (row.kind !== 'library') continue;
      expect(row.code, row.clipId).toMatch(/^(C\d+|L\d+)$/);
      expect(row.libKey, row.clipId).toMatch(/^P\d+$/);
      expect(row.code).not.toMatch(/^\d+$/);
    }
    // A kept chip prints one of the five rail numbers and still carries its code.
    for (const row of rail) {
      if (row.kind !== 'rail') continue;
      expect(visibleIdleRailNumbers()).toContain(row.railNum);
      expect(row.code).toMatch(/^(C\d+|L\d+)$/);
    }
  });

  it('exposes the C/L rows he named, with their P numbers intact', () => {
    // C118 is a library row that is not a rail chip; C112 (old rail 20) is one
    // of the 22 deleted poses and must NOT resolve.
    const c118 = chatPoseColumnRowFor('lib_C118');
    expect(c118?.kind).toBe('library');
    if (c118?.kind === 'library') {
      expect(c118.code).toBe('C118');
      expect(c118.libKey).toBe('P4');
      expect(c118.libNum).toBe(4);
    }
    // A deleted rail pose does not resolve at all — not even as a library row.
    expect(chatPoseColumnRowFor('lib_C158')).toBeUndefined();
    expect(chatPoseColumnRowFor('lib_C159')).toBeUndefined();
  });

  it('every row is selectable: a real, playable clip with a VRMA', () => {
    const previewable = new Set(posePickerOptions().map((row) => row.clipId));
    for (const row of rows) {
      expect(previewable.has(row.clipId), row.clipId).toBe(true);
      const lib = idleByClipId(row.clipId);
      expect(lib, row.clipId).toBeTruthy();
      expect(lib!.playable, row.clipId).toBe(true);
      expect(lib!.vrmaUrl, row.clipId).toBeTruthy();
      if (row.kind === 'rail') expect(row.playable, row.clipId).toBe(true);
    }
  });

  it('resolves a pinned kept clip to its chip (the pressed row)', () => {
    expect(chatPoseColumnRowFor('lib_C113')?.kind).toBe('rail');
    expect(chatPoseColumnRowFor('IdleRpmFStanding001')?.kind).toBe('rail');
    expect(chatPoseColumnRowFor('nope-not-a-clip')).toBeUndefined();
    expect(chatPoseColumnRowFor(null)).toBeUndefined();
    // A pose that was never on the rail resolves as a LIBRARY row.
    const gentle = chatPoseColumnRowFor('lib_C118');
    expect(gentle?.kind).toBe('library');
  });
});
