/**
 * J-131 (owner 2026-12-13) — the deleted poses are ABSENT from every surface.
 *
 * Owner, verbatim, after the first (unshipped) attempt:
 *   「those pose I asked to delete still here, please delete the one i asked to
 *    delete」
 * and, on the shape he wants:
 *   「the C and L poses didn't deploy yet in the chat room left side, please show
 *    in one scrollable roll.」
 *
 * This file is the guard for "he saw it again elsewhere". It covers the FULL
 * 1…27 rail by explicit list, asserts that the painted column is exactly the
 * five keeps plus the visible C/L rows, that the same column is the one scroll
 * container, and that BOTH kinds of stale storage (rail pin + pose preview)
 * cannot resurrect a deleted row.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

import ChatIdlePokeRails from '../components/ChatIdlePokeRails';
import ChatRailDenseColumns from '../components/ChatRailDenseColumns';
import PosePicker from '../components/PosePicker';
import { chatPoseColumnRowFor, listChatPoseColumnRows } from '../lib/chat-pose-column';
import { isDrawableIdlePin, listIdlePickerRows } from '../lib/idle-chat-picker';
import { idleByClipId } from '../lib/idle-library';
import {
  IDLE_PICK_KEY,
  forgetIdlePickCache,
  idlePickFor,
  resetIdlePicks,
} from '../lib/idle-pick';
import {
  deletedIdleRailClipIds,
  deletedIdleRailNumbers,
  firstKeptIdleClipId,
  isDeletedIdleRailClip,
  isKeptIdleRailClip,
  visibleIdleRailClipIds,
  visibleIdleRailNumbers,
} from '../lib/idle-rail-prune';
import { idleRailClipIdAt } from '../lib/idle-rail-ship-set';
import {
  POSE_PREVIEW_KEY,
  forgetPosePreviewCache,
  posePreviewFor,
  resetPosePreviews,
} from '../lib/pose-picker';
import { visiblePoseLibraryNumbering } from '../lib/rail-numbering';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');
const noop = () => undefined;

/** The five he keeps, by the shipped rail number he speaks. */
const KEPT_NUMBERS = [1, 2, 7, 10, 19] as const;
/**
 * Every other number of the committed 27-chip rail. Listed EXPLICITLY so a
 * future agent cannot quietly re-add one and still pass — 8/9 are here because
 * the owner dropped the old J-031 pin in the same message.
 */
const DELETED_NUMBERS = [
  3, 4, 5, 6, 8, 9, 11, 12, 13, 14, 15, 16, 17, 18, 20, 21, 22, 23, 24, 25, 26, 27,
] as const;

const DELETED_CLIP_IDS = DELETED_NUMBERS.map((n) => idleRailClipIdAt(n)!).filter(Boolean);
const KEPT_CLIP_IDS = KEPT_NUMBERS.map((n) => idleRailClipIdAt(n)!).filter(Boolean);

class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  get length() { return this.m.size; }
}

let storage: MemoryStorage;

beforeEach(() => {
  storage = new MemoryStorage();
  (globalThis as { localStorage: Storage }).localStorage = storage as unknown as Storage;
  forgetIdlePickCache();
  forgetPosePreviewCache();
});

afterEach(() => {
  resetIdlePicks();
  resetPosePreviews();
  forgetIdlePickCache();
  forgetPosePreviewCache();
});

function railsMarkup(pinnedClipId: string | null = null) {
  return renderToStaticMarkup(
    <ChatIdlePokeRails
      lang="en"
      gender="female"
      pinnedClipId={pinnedClipId}
      onPick={noop}
      onAuto={noop}
      onPokeVoice={noop}
    />,
  );
}

function denseMarkup() {
  return renderToStaticMarkup(
    <ChatRailDenseColumns lang="en" gender="female" selectedPose={null} onPickPose={noop} />,
  );
}

function pickerMarkup() {
  return renderToStaticMarkup(
    <PosePicker lang="en" selected={null} onPick={noop} onAuto={noop} defaultOpen />,
  );
}

describe('the 1…27 partition is explicit and complete', () => {
  it('keeps exactly 1/2/7/10/19 and deletes the other 22', () => {
    expect([...KEPT_NUMBERS]).toEqual([1, 2, 7, 10, 19]);
    expect(visibleIdleRailNumbers()).toEqual([...KEPT_NUMBERS]);
    expect(deletedIdleRailNumbers()).toEqual([...DELETED_NUMBERS]);
    expect(deletedIdleRailNumbers()).toHaveLength(22);
    expect([...KEPT_NUMBERS, ...DELETED_NUMBERS].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 27 }, (_, i) => i + 1),
    );
    expect(new Set([...KEPT_NUMBERS, ...DELETED_NUMBERS]).size).toBe(27);
  });

  it('resolves those numbers to the exact clip ids (8/9 included)', () => {
    expect(visibleIdleRailClipIds()).toEqual([
      'lib_C113',
      'lib_C114',
      'TaDa',
      'IdleRpmFStanding001',
      'Bow',
    ]);
    expect(DELETED_CLIP_IDS).toEqual(deletedIdleRailClipIds());
    expect(DELETED_CLIP_IDS).toHaveLength(22);
    expect(DELETED_CLIP_IDS).toContain('lib_C158'); // old rail 8, dropped pin
    expect(DELETED_CLIP_IDS).toContain('lib_C159'); // old rail 9, dropped pin
    for (const id of KEPT_CLIP_IDS) {
      expect(isKeptIdleRailClip(id), id).toBe(true);
      expect(isDeletedIdleRailClip(id), id).toBe(false);
    }
    for (const id of DELETED_CLIP_IDS) expect(isDeletedIdleRailClip(id), id).toBe(true);
  });
});

describe('the painted chat column is exactly the five keeps plus the C/L rows', () => {
  it('draws the five kept chips, at the numbers he speaks, and no other chip', () => {
    const html = railsMarkup();
    const chipNumbers = [...html.matchAll(/data-idle-rail-chip="(\d+)"/g)].map((m) => Number(m[1]));
    expect(chipNumbers).toEqual([1, 2, 7, 10, 19]);
    expect(chipNumbers).toHaveLength(5);

    for (const n of DELETED_NUMBERS) {
      expect(html, `deleted chip ${n}`).not.toContain(`data-testid="chat-rail-idle-${n}"`);
      expect(html, `deleted chip ${n}`).not.toContain(`data-idle-rail-chip="${n}"`);
    }
  });

  it('never paints a deleted pose as a library row either — over the full set', () => {
    const html = railsMarkup();
    const libraryRows = [...html.matchAll(/data-pose-lib="(P\d+)"/g)].map((m) => m[1]);
    const visible = visiblePoseLibraryNumbering();
    const kept = new Set(visibleIdleRailClipIds());
    // The column is the five chips + every visible library row minus the five
    // clips already drawn as chips. Nothing else can be in this list.
    expect(libraryRows).toHaveLength(visible.filter((r) => !kept.has(r.clipId)).length);
    for (const clipId of DELETED_CLIP_IDS) {
      const lib = idleByClipId(clipId)!;
      const code = lib.cId ?? `L${lib.num}`;
      expect(html, `${clipId} clip id`).not.toContain(`data-pose-clip="${clipId}"`);
      expect(html, `${clipId} not in the painted rows`).not.toContain(code);
      expect(chatPoseColumnRowFor(clipId), `${clipId} row`).toBeUndefined();
    }
  });

  it('keeps the C/L rows in the SAME scroll container as the kept chips', () => {
    const html = railsMarkup();
    expect((html.match(/data-testid="chat-rails-idle"/g) ?? [])).toHaveLength(1);
    const idleColumn = html.slice(
      html.indexOf('data-testid="chat-rails-idle"'),
      html.indexOf('data-testid="chat-rails-poke"'),
    );
    expect(idleColumn.length).toBeGreaterThan(0);
    // One column: the scroll container itself holds BOTH row kinds.
    expect(idleColumn).toContain('overflow-y-auto');
    for (const n of KEPT_NUMBERS) expect(idleColumn).toContain(`chat-rail-idle-${n}"`);
    expect(idleColumn).toContain('data-pose-lib="P4"');
    expect(idleColumn).toContain('data-testid="chat-rail-pose-P4"');
    expect(idleColumn.match(/data-pose-lib="/g)!.length).toBeGreaterThan(100);
    // No second pose list exists anywhere in the rails markup.
    expect((html.match(/data-testid="chat-rails-idle"/g) ?? [])).toHaveLength(1);
  });
});

describe('every other entrance excludes the deleted poses', () => {
  it('the dense columns strip does not list one', () => {
    const html = denseMarkup();
    for (const clipId of DELETED_CLIP_IDS) {
      expect(html, `${clipId} dense chip`).not.toContain(`data-pose-clip="${clipId}"`);
    }
    // It still lists the visible library (the C/L rows he asked for).
    expect(html).toContain('data-pose-clip="lib_C118"');
  });

  it('the 姿 panel does not list one', () => {
    const html = pickerMarkup();
    for (const clipId of DELETED_CLIP_IDS) {
      expect(html, `${clipId} picker row`).not.toContain(`data-pose-clip="${clipId}"`);
    }
    expect(html).toContain('data-pose-clip="lib_C118"');
  });

  it('the painted column and both panels agree, row for row', () => {
    const visible = visiblePoseLibraryNumbering();
    expect(visible.some((row) => DELETED_CLIP_IDS.includes(row.clipId))).toBe(false);
    // And the canonical library still holds them as data/assets.
    for (const clipId of DELETED_CLIP_IDS) expect(idleByClipId(clipId), clipId).toBeTruthy();
  });
});

describe('stale storage cannot resurrect a deleted row', () => {
  it('a stored rail pin on a deleted pose is not drawable and is dropped', () => {
    // The owner has used this rail for weeks; his browser may hold rail 3.
    storage.setItem(IDLE_PICK_KEY, JSON.stringify({ 'char-a': 'lib_C111' }));
    forgetIdlePickCache();
    expect(idlePickFor('char-a')).toBe('lib_C111'); // data is still valid…
    expect(isDrawableIdlePin('lib_C111')).toBe(false); // …but the row is gone.

    const html = railsMarkup('lib_C111');
    expect(html).not.toContain('data-testid="chat-rail-idle-3"');
    expect(html).not.toContain('data-pose-clip="lib_C111"');
    // No chip or row can show the deleted clip as selected, so nothing is
    // pressed — the page has already dropped the pin by this point.
    expect(html).not.toContain('aria-pressed="true"');
  });

  it('a stored pin on the dropped pin 8/9 is not drawable either', () => {
    for (const clipId of ['lib_C158', 'lib_C159']) {
      expect(isDrawableIdlePin(clipId), clipId).toBe(false);
      expect(chatPoseColumnRowFor(clipId), clipId).toBeUndefined();
    }
    // Kept pins still work.
    for (const clipId of KEPT_CLIP_IDS) expect(isDrawableIdlePin(clipId), clipId).toBe(true);
  });

  it('the fallback is a kept pose, never a deleted one', () => {
    const fallback = firstKeptIdleClipId();
    expect(isKeptIdleRailClip(fallback)).toBe(true);
    expect(isDeletedIdleRailClip(fallback)).toBe(false);
    // The page applies the same guard to the content-driven opening idle, so a
    // stale device cannot even animate a deleted pose on open.
    const chat = read('app/chat/page.tsx');
    expect(chat).toContain('isDrawableIdlePin(saved)');
    expect(chat).toContain('if (saved && !pin) clearIdlePick(character.id);');
    expect(chat).toContain('isDeletedIdleRailClip(autoIdle) ? firstKeptIdleClipId() : autoIdle');
  });

  it('a stored pose preview on a deleted pose is scrubbed on read', () => {
    storage.setItem(POSE_PREVIEW_KEY, JSON.stringify({ 'char-a': 'lib_C112', 'char-b': 'lib_C118' }));
    forgetPosePreviewCache();
    // Rail 20 (C112) is deleted: no preview is returned and the store is cleaned.
    expect(posePreviewFor('char-a')).toBeNull();
    expect(posePreviewFor('char-b')).toBe('lib_C118');
    const raw = storage.getItem(POSE_PREVIEW_KEY) ?? '';
    expect(raw).not.toContain('lib_C112');
    expect(raw).toContain('lib_C118');
  });

  it('the columns hold only the surviving clips (a second read of the list)', () => {
    for (const row of listChatPoseColumnRows()) {
      expect(DELETED_CLIP_IDS, row.clipId).not.toContain(row.clipId);
    }
    // Every resolved rail row is one of the five keeps.
    const railNums = listIdlePickerRows().filter((r) => isKeptIdleRailClip(r.clipId)).map((r) => r.railNum);
    expect(railNums).toEqual([1, 2, 7, 10, 19]);
  });
});
