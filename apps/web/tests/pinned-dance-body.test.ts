/**
 * Owner 2026-12-02: "I selected X but you keep using the old ones."
 *
 * A pose-rail pin on a Shapeweld dance was honoured while idle and silently
 * dropped the moment music played:
 *   - `ownerCalmIdleClip` accepted any honorable pin (she stood as Samba);
 *   - `ownerDanceClipPrefs` only accepted curated-rail `category: 'dance'`,
 *     and C156–C159 have no `CHAT_IDLE_CURATED` row (anti-promotion rule), so
 *     the pin vanished and the dance default (lib_C61 hip-hop) played.
 *
 * These tests assert the ACTUALLY SELECTED clip (not membership in a list),
 * because consumers take the first resolvable preferred id — appending a clip
 * to the tail is a no-op that would still pass a membership test.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { ownerCalmIdleClip, resolveChatAutoIdle } from '../lib/chat-auto-idle';
import { preferredPerfIdleForContent } from '../lib/content-motion';
import { curatedRailByClipId } from '../lib/idle-curated-rail';
import { idleByClipId } from '../lib/idle-library';
import { forgetIdleEnabledCache, resetIdleEnabled } from '../lib/idle-enabled';
import { forgetIdlePickCache, resetIdlePicks, saveIdlePick } from '../lib/idle-pick';
import { ownerDanceClipPrefs } from '../lib/owner-dance-picks';
import { ownerDanceBodyPrefs } from '../lib/owner-perf-body';
import { resolvePerfMotion } from '../lib/performance-motion';

/** The four Shapeweld dance bodies on the left pose rail. */
const POSE_RAIL_DANCES = ['lib_C156', 'lib_C157', 'lib_C158', 'lib_C159'] as const;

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
  resetIdleEnabled();
  forgetIdleEnabledCache();
  forgetIdlePickCache();
});

function danceProfile(characterId: string, style = 'cheerful pop') {
  return resolvePerfMotion(
    { id: 'dance-owner-pin', kind: 'dance', style },
    { ownerDanceClips: ownerDanceBodyPrefs(characterId) },
  );
}

describe('a pose-rail dance pin is honoured for dance too', () => {
  it('reproduces and fixes the half-honoured pin: idle AND dance select lib_C156', () => {
    mockStorage();
    saveIdlePick('a01-shino', 'lib_C156');

    // Idle path was always correct — keep it.
    expect(ownerCalmIdleClip('a01-shino')).toBe('lib_C156');

    // The bug: dance/music used to pick lib_C03 or lib_C61 instead.
    expect(
      resolveChatAutoIdle({ assistantText: '', userText: 'dance for me', characterId: 'a01-shino' }),
    ).toBe('lib_C156');
    expect(
      resolveChatAutoIdle({ assistantText: '', userText: 'put on some music', characterId: 'a01-shino' }),
    ).toBe('lib_C156');
    expect(preferredPerfIdleForContent('dance', 'dance for me', 'a01-shino')).toBe('lib_C156');

    // The canvas takes the first resolvable preferred id — assert index 0.
    expect(danceProfile('a01-shino').preferredClipIds[0]).toBe('lib_C156');
    expect(ownerDanceClipPrefs('a01-shino')[0]).toBe('lib_C156');
    expect(ownerDanceBodyPrefs('a01-shino')[0]).toBe('lib_C156');
  });

  it('honours each Shapeweld dance pin individually, not a hardcoded first clip', () => {
    for (const pin of POSE_RAIL_DANCES) {
      mockStorage();
      saveIdlePick('a01-shino', pin);

      expect(ownerCalmIdleClip('a01-shino'), pin).toBe(pin);
      expect(
        resolveChatAutoIdle({ assistantText: '', userText: 'dance for me', characterId: 'a01-shino' }),
        pin,
      ).toBe(pin);
      expect(danceProfile('a01-shino').preferredClipIds[0], pin).toBe(pin);
    }
  });

  it('never turns the planted STAND lib_C160 Bashful into a dance body', () => {
    mockStorage();
    // Baseline: the un-pinned dance for this same ask (do not rewrite it).
    const noPin = resolveChatAutoIdle({
      assistantText: '',
      userText: 'dance for me',
      characterId: 'a01-shino',
    });
    const noPinPreferred = danceProfile('a01-shino').preferredClipIds[0];
    resetIdlePicks();

    saveIdlePick('a01-shino', 'lib_C160');

    // She still stands as pinned while idle — that is the owner's rail.
    expect(ownerCalmIdleClip('a01-shino')).toBe('lib_C160');

    // But music must fall back to the un-pinned dance, never the stand.
    const dance = resolveChatAutoIdle({
      assistantText: '',
      userText: 'dance for me',
      characterId: 'a01-shino',
    });
    expect(dance).toBe(noPin);
    expect(dance).not.toBe('lib_C160');
    expect(ownerDanceClipPrefs('a01-shino')).not.toContain('lib_C160');
    expect(danceProfile('a01-shino').preferredClipIds[0]).toBe(noPinPreferred);
    expect(danceProfile('a01-shino').preferredClipIds).not.toContain('lib_C160');
  });

  it('keeps the pre-existing dance default when there is no pin', () => {
    mockStorage();
    const dance = resolveChatAutoIdle({ assistantText: '', userText: 'dance for me' });
    expect(ownerDanceClipPrefs('a01-shino')).toEqual([]);
    // Same first choice the text pipeline made before the fix (observed
    // pre-fix: lib_C03 for this ask). Not a pin, not Bashful.
    expect(dance).toBe('lib_C03');
    expect(preferredPerfIdleForContent('dance', 'dance for me', 'a01-shino')).toBe(dance);
  });

  it('documents why the category rule is safe: the library folder is the signal', () => {
    for (const id of POSE_RAIL_DANCES) {
      expect(curatedRailByClipId(id), `${id} stays off the curated rail`).toBeUndefined();
      expect(idleByClipId(id)?.path, id).toMatch(/^animations\/dance\//);
    }
    // Bashful ships under animations/idle, so it can never match the dance rule.
    expect(curatedRailByClipId('lib_C160')).toBeUndefined();
    expect(idleByClipId('lib_C160')?.path).toMatch(/^animations\/idle\//);
  });
});
