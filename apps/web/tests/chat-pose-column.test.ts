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
 *
 * The numbering discipline is the thing that must not rot: a bare number is a
 * rail chip; a library row keeps its C/L code and its `P` number, so "delete
 * C14" can never hit rail chip 14.
 */
import { describe, expect, it } from 'vitest';

import {
  chatPoseColumnRailNumbers,
  chatPoseColumnRowFor,
  listChatPoseColumnRows,
} from '../lib/chat-pose-column';
import { poseLibraryNumbering } from '../lib/rail-numbering';
import { posePickerOptions } from '../lib/pose-picker';
import { idleByClipId } from '../lib/idle-library';
import { visibleIdleRailClipIds } from '../lib/idle-rail-prune';

describe('J-131 — the one pose list', () => {
  const rows = listChatPoseColumnRows();
  const rail = rows.filter((row) => row.kind === 'rail');
  const library = rows.filter((row) => row.kind === 'library');

  it('starts with the surviving rail chips, then the whole pose library', () => {
    expect(chatPoseColumnRailNumbers()).toEqual([1, 2, 7, 8, 9, 10, 19]);
    expect(rail.map((row) => (row.kind === 'rail' ? row.clipId : ''))).toEqual(
      visibleIdleRailClipIds(),
    );
    // Everything the `姿` panel lists is now in the column as well, minus the
    // seven clips already drawn as rail chips.
    expect(library.length).toBe(poseLibraryNumbering().length - rail.length);
    expect(rows.length).toBe(rail.length + library.length);
    expect(rows.length).toBeGreaterThan(140);
    // The rail chips come first, so his keeps are the first things he scrolls to.
    expect(rows.slice(0, rail.length).every((row) => row.kind === 'rail')).toBe(true);
  });

  it('keeps a library row identifiable as its C/L code, never a bare rail number', () => {
    for (const row of library) {
      if (row.kind !== 'library') continue;
      expect(row.code, row.clipId).toMatch(/^(C\d+|L\d+)$/);
      expect(row.libKey, row.clipId).toMatch(/^P\d+$/);
      // A code is never a bare number, and never a rail chip face.
      expect(row.code).not.toMatch(/^\d+$/);
    }
    // …and a rail chip never borrows a C-code as its face.
    for (const row of rail) {
      if (row.kind !== 'rail') continue;
      expect(typeof row.railNum).toBe('number');
      expect(row.railNum).toBeGreaterThanOrEqual(1);
      expect(row.railNum).toBeLessThanOrEqual(27);
    }
  });

  it('exposes the C/L rows he named, with their P numbers intact', () => {
    // C112 is the first row of the library and he has spoken about it by code.
    const c112 = chatPoseColumnRowFor('lib_C112');
    expect(c112?.kind).toBe('library');
    if (c112?.kind === 'library') {
      expect(c112.code).toBe('C112');
      expect(c112.libKey).toBe('P1');
      expect(c112.libNum).toBe(1);
    }
    // Every library row maps back to its own P row — the numbering is positional
    // over the picker's canonical order, so no tap or reload can move it.
    const numbering = new Map(poseLibraryNumbering().map((row) => [row.clipId, row]));
    for (const row of library) {
      if (row.kind !== 'library') continue;
      const canonical = numbering.get(row.clipId);
      expect(canonical, row.clipId).toBeTruthy();
      expect(row.libKey, row.clipId).toBe(canonical!.key);
      expect(row.libNum, row.clipId).toBe(canonical!.n);
      expect(row.code, row.clipId).toBe(canonical!.label);
    }
  });

  it('leaves the library numbering unchanged (gaps, never renumber)', () => {
    // Excluding the seven on-rail clips from the CHAT COLUMN must not touch the
    // library itself: the `姿` panel still has all 146 rows in the same order.
    const libraryRows = poseLibraryNumbering();
    expect(libraryRows).toHaveLength(146);
    expect(libraryRows.map((row) => row.n)).toEqual(Array.from({ length: 146 }, (_, i) => i + 1));
    const onRail = new Set(visibleIdleRailClipIds());
    const stillListed = libraryRows.filter((row) => onRail.has(row.clipId));
    expect(stillListed).toHaveLength(7);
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

  it('resolves a pinned clip to its row (the pressed chip)', () => {
    expect(chatPoseColumnRowFor('lib_C113')?.kind).toBe('rail');
    expect(chatPoseColumnRowFor('IdleRpmFStanding001')?.kind).toBe('rail');
    expect(chatPoseColumnRowFor('nope-not-a-clip')).toBeUndefined();
    expect(chatPoseColumnRowFor(null)).toBeUndefined();
    // A hidden rail pose resolves as a LIBRARY row, not as a chip.
    const bored = chatPoseColumnRowFor('lib_C25');
    expect(bored?.kind).toBe('library');
  });
});
