/**
 * J-095 — a returning device must actually pick up rail 10.
 *
 * The ranked normal idle changed to rail 10 (`IdleRpmFStanding001`), but a
 * stored per-character pin or pose preview at the OLD default (rail 26,
 * `IdleQuaterniusHuman`) outranks the ranking. The one-time move drops only
 * that old default, then never runs again — so a later deliberate pin at 26
 * is preserved.
 */
import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

import {
  IDLE_NORMAL_DEFAULT_MOVE_KEY,
  PREVIOUS_NORMAL_IDLE_CLIP_ID,
  applyIdleNormalDefaultMove,
} from '../lib/idle-normal-default';
import { forgetIdlePickCache, idlePickFor, resetIdlePicks, saveIdlePick, storedIdlePicks } from '../lib/idle-pick';
import {
  forgetPosePreviewCache,
  posePreviewFor,
  resetPosePreviews,
  savePosePreview,
} from '../lib/pose-picker';
import { pickOwnerRoleIdle } from '../lib/chat-auto-idle';

const root = path.resolve(import.meta.dirname, '..');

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

afterEach(() => {
  resetIdlePicks();
  resetPosePreviews();
  forgetIdlePickCache();
  forgetPosePreviewCache();
});

describe('one-time normal-default move (J-095)', () => {
  it('drops a stored pin at the OLD default so the ranking reaches rail 10', () => {
    mockStorage();
    forgetIdlePickCache();
    saveIdlePick('a01-shino', PREVIOUS_NORMAL_IDLE_CLIP_ID);
    expect(idlePickFor('a01-shino')).toBe(PREVIOUS_NORMAL_IDLE_CLIP_ID);
    expect(pickOwnerRoleIdle({ characterId: 'a01-shino' })).toBe(PREVIOUS_NORMAL_IDLE_CLIP_ID);

    expect(applyIdleNormalDefaultMove()).toBe(true);

    expect(idlePickFor('a01-shino')).toBeNull();
    expect(storedIdlePicks()).toEqual({});
    expect(pickOwnerRoleIdle({ characterId: 'a01-shino' })).toBe('IdleRpmFStanding001');
  });

  it('leaves a different pin and a different preview untouched', () => {
    mockStorage();
    forgetIdlePickCache();
    forgetPosePreviewCache();
    saveIdlePick('a01-shino', 'IdleInnersceneSam');
    savePosePreview('b02-ren', 'lib_C118');

    expect(applyIdleNormalDefaultMove()).toBe(true);

    expect(idlePickFor('a01-shino')).toBe('IdleInnersceneSam');
    expect(posePreviewFor('b02-ren')).toBe('lib_C118');
  });

  it('never surfaces a stored preview at the OLD default', () => {
    // J-131 deleted rail 26 from the pose UI, so `savePosePreview` refuses it.
    // Seed the raw store to model an old device, and assert the user-visible
    // outcome: the deleted preview is scrubbed on hydrate, before/without the
    // J-095 migration ever running.
    const store = mockStorage();
    store.set('amoji.posePreview.v1', JSON.stringify({ 'a01-shino': PREVIOUS_NORMAL_IDLE_CLIP_ID }));
    forgetPosePreviewCache();
    expect(posePreviewFor('a01-shino')).toBeNull();

    expect(applyIdleNormalDefaultMove()).toBe(true);
    expect(posePreviewFor('a01-shino')).toBeNull();
  });

  it('runs once: a deliberate re-pin at rail 26 after the move survives a reload', () => {
    mockStorage();
    forgetIdlePickCache();
    saveIdlePick('a01-shino', PREVIOUS_NORMAL_IDLE_CLIP_ID);
    expect(applyIdleNormalDefaultMove()).toBe(true);
    expect(localStorage.getItem(IDLE_NORMAL_DEFAULT_MOVE_KEY)).toBe('1');

    // He deliberately picks rail 26 again later.
    saveIdlePick('a01-shino', PREVIOUS_NORMAL_IDLE_CLIP_ID);
    forgetIdlePickCache();

    // A later chat mount runs the move again — it must be a no-op now.
    expect(applyIdleNormalDefaultMove()).toBe(false);
    expect(idlePickFor('a01-shino')).toBe(PREVIOUS_NORMAL_IDLE_CLIP_ID);
  });

  it('is a no-op on the second call in one load', () => {
    mockStorage();
    expect(applyIdleNormalDefaultMove()).toBe(true);
    expect(applyIdleNormalDefaultMove()).toBe(false);
  });

  it('wires the move into the chat page before the pin is read', () => {
    const page = fs.readFileSync(path.join(root, 'app/chat/page.tsx'), 'utf8');
    const moveAt = page.indexOf('applyIdleNormalDefaultMove()');
    const readAt = page.indexOf('idlePickFor(character.id)');
    expect(moveAt).toBeGreaterThan(-1);
    expect(readAt).toBeGreaterThan(-1);
    expect(moveAt).toBeLessThan(readAt);
  });
});
