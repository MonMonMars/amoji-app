import { afterEach, describe, expect, it } from 'vitest';
import {
  forgetOwnerPerfPicksCache,
  ownerDanceClipPrefs,
  ownerListenMvCodes,
  ownerSingClipPrefs,
  ownerSongClipIds,
  pickOwnerSongClipId,
  pickOwnerStreamTrack,
  resetOwnerPerfPicks,
  saveOwnerPerfPicks,
} from '../lib/owner-perf-picks';
import { resolveLibraryPerformance } from '../lib/music';
import { OWNER_PERF_PICKS_KEY, OWNER_PERF_SELECTION_STAMP } from '../lib/owner-perf-ship-set';
import { resolvePerfMotion } from '../lib/performance-motion';
import { listEnabledSingClipIds, resetIdleEnabled, setIdleEnabled, forgetIdleEnabledCache } from '../lib/idle-enabled';
import { resetIdlePicks, saveIdlePick, forgetIdlePickCache } from '../lib/idle-pick';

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
  resetOwnerPerfPicks();
  forgetOwnerPerfPicksCache();
  resetIdlePicks();
  resetIdleEnabled();
  forgetIdleEnabledCache();
  forgetIdlePickCache();
});

describe('owner perf picks resolution', () => {
  it('ships repo defaults when localStorage is empty', () => {
    mockStorage();
    expect(ownerListenMvCodes().length).toBeGreaterThan(0);
    expect(ownerSongClipIds().length).toBeGreaterThan(0);
    expect(ownerListenMvCodes()).toContain('MV069');
  });

  it('does not map a named hiphop ask to unrelated owner pop pins', () => {
    mockStorage();
    saveOwnerPerfPicks({ listenMvCodes: ['MV084'] });
    expect(pickOwnerStreamTrack('hiphop', 0)).toBeNull();
  });

  it('honors localStorage MV + song pins over rotation', () => {
    mockStorage();
    saveOwnerPerfPicks({
      listenMvCodes: ['MV084', 'MV069'],
      songClipIds: ['sing-m-shenandoah'],
    });
    expect(pickOwnerStreamTrack('uspop', 0)?.ownerCode).toBe('MV084');
    expect(pickOwnerSongClipId({ kind: 'song', gender: 'male', n: 0 })).toBe('sing-m-shenandoah');
    const resolved = resolveLibraryPerformance({ kind: 'song', gender: 'male', n: 0, ms: 12_000 });
    expect(resolved.id).toBe('sing-m-shenandoah');
  });

  it('drops a localStorage song pin the owner marked 刪除', () => {
    mockStorage();
    saveOwnerPerfPicks({ songClipIds: ['sing-f-twinkle'] });
    expect(ownerSongClipIds()).not.toContain('sing-f-twinkle');
  });

  it('sing body uses enabled sing rails and dance uses dance rails', () => {
    mockStorage();
    setIdleEnabled(24, true);
    expect(listEnabledSingClipIds()).toContain('lib_C120');
    expect(ownerSingClipPrefs()[0]).toBe('lib_C120');
    setIdleEnabled(27, true);
    expect(ownerDanceClipPrefs()[0]).toBe('lib_C113');
    const singProfile = resolvePerfMotion(
      { id: 't', kind: 'song', style: 'soft ballad' },
      { ownerSingClips: ownerSingClipPrefs() },
    );
    expect(singProfile.preferredClipIds[0]).toBe('lib_C120');
  });

  it('per-character sing pin wins when category is sing', () => {
    mockStorage();
    saveIdlePick('a01-shino', 'lib_C120');
    expect(ownerSingClipPrefs('a01-shino')[0]).toBe('lib_C120');
  });
});

/**
 * Owner 2026-12-01: "for the song and music, I have selected the song and
 * music for you already, long time ago, but you are still using old ones."
 *
 * The committed ship-set is authoritative. A stale runtime blob used to WIN
 * (`mergePrefs` took local ids) and to UNION deleted ids back in
 * (`mergeOwnerSongClipIds`), so twinkle / silent-night / joy / lullaby kept
 * replaying. These pin the new precedence: committed wins unless a blob
 * carries the current stamp, and 刪除 ids never survive in any case.
 */
const OWNER_SONGS = ['sing-m-happy-birthday', 'sing-m-shenandoah', 'sing-f-soave-long'];
const OWNER_MVS = ['MV069', 'MV079', 'MV084', 'MV096'];
const DELETED_SONGS = ['sing-f-twinkle', 'sing-f-silent-night', 'sing-f-joy', 'bed-lullaby'];

describe('owner perf picks: committed selection is authoritative', () => {
  it('ignores a stale legacy v1 blob that lists the four 刪除 songs', () => {
    const store = mockStorage();
    store.set(
      'amoji.ownerPerfPicks.v1',
      JSON.stringify({ listenMvCodes: ['MV070', 'MV085'], songClipIds: DELETED_SONGS }),
    );
    expect(ownerSongClipIds()).toEqual(OWNER_SONGS);
    expect(ownerListenMvCodes()).toEqual(OWNER_MVS);
    // The stale key is deleted, not migrated.
    expect(store.has('amoji.ownerPerfPicks.v1')).toBe(false);
  });

  it('ignores a v2 blob saved against an older selection stamp', () => {
    const store = mockStorage();
    store.set(
      OWNER_PERF_PICKS_KEY,
      JSON.stringify({
        stamp: '2020-01-01.1',
        listenMvCodes: ['MV070'],
        songClipIds: DELETED_SONGS,
      }),
    );
    expect(ownerSongClipIds()).toEqual(OWNER_SONGS);
    expect(ownerListenMvCodes()).toEqual(OWNER_MVS);
    expect(store.has(OWNER_PERF_PICKS_KEY)).toBe(false);
  });

  it('replaces (never unions with) the committed set, dropping 刪除 ids', () => {
    mockStorage();
    saveOwnerPerfPicks({ songClipIds: ['sing-m-shenandoah', ...DELETED_SONGS] });
    expect(ownerSongClipIds()).toEqual(['sing-m-shenandoah']);
  });

  it('does not leave a 刪除 song playable even when a stamped blob asks for it', () => {
    mockStorage();
    saveOwnerPerfPicks({ songClipIds: DELETED_SONGS });
    // Nothing valid survives -> committed fallback, never the deleted ids.
    expect(ownerSongClipIds()).toEqual(OWNER_SONGS);
    for (const id of DELETED_SONGS) expect(ownerSongClipIds()).not.toContain(id);
  });

  it('the picker can still change the selection (stamped save wins)', () => {
    const store = mockStorage();
    saveOwnerPerfPicks({ songClipIds: ['sing-f-soave-long', 'sing-m-happy-birthday'] });
    expect(ownerSongClipIds()).toEqual(['sing-f-soave-long', 'sing-m-happy-birthday']);
    const blob = JSON.parse(store.get(OWNER_PERF_PICKS_KEY) ?? '{}') as {
      stamp?: string;
      songClipIds?: string[];
    };
    expect(blob.stamp).toBe(OWNER_PERF_SELECTION_STAMP);
    expect(blob.songClipIds).toEqual(['sing-f-soave-long', 'sing-m-happy-birthday']);
    // And it rehydrates as the owner's choice, not the committed list.
    forgetOwnerPerfPicksCache();
    expect(ownerSongClipIds()).toEqual(['sing-f-soave-long', 'sing-m-happy-birthday']);
  });

  it('pickOwnerSongClipId answers the real song-button query (ChatPanel beginShow "song")', () => {
    mockStorage();
    // ChatPanel.tsx:1767 — beginShow('song', 12_000, undefined, perfCountRef.current)
    // resolves to { kind:'song', characterId, lang, mood, gender, n, ms, bed:false }.
    for (const gender of ['male', 'female'] as const) {
      for (let n = 0; n < 6; n++) {
        const q = {
          kind: 'song' as const,
          characterId: 'a01-shino',
          lang: 'en',
          mood: 'happy',
          gender,
          n,
          bed: false,
        };
        const id = pickOwnerSongClipId(q);
        expect(id, `gender=${gender} n=${n}`).toBeTruthy();
        expect(OWNER_SONGS, `gender=${gender} n=${n}`).toContain(id);
        expect(resolveLibraryPerformance({ ...q, ms: 12_000 }).id).toBe(id);
      }
    }
  });

  it('pickOwnerSongClipId falls through a named style to the pinned pool', () => {
    mockStorage();
    for (const style of ['jazz', 'lofi', 'hiphop', 'opera', 'pop', 'ballad', 'chill']) {
      expect(pickOwnerSongClipId({ kind: 'song', gender: 'male', n: 0, style })).toBeTruthy();
      expect(pickOwnerSongClipId({ kind: 'song', gender: 'female', n: 0, style })).toBeTruthy();
    }
  });

  it('never yields one of the four 刪除 songs for any gender / style / rotation', () => {
    mockStorage();
    for (const gender of ['male', 'female'] as const) {
      for (const style of [undefined, 'jazz', 'chill', 'pop', 'ballad', 'opera', 'cute']) {
        for (let n = 0; n < 12; n++) {
          const id = pickOwnerSongClipId({ kind: 'song', gender, n, style });
          if (!id) continue;
          expect(DELETED_SONGS, `gender=${gender} style=${style} n=${n}`).not.toContain(id);
        }
      }
    }
  });

  it('listen resolves to the four committed MVs (ChatPanel listen/music query)', () => {
    mockStorage();
    // ChatPanel.tsx:1760 — beginShow('dance', 18_000, …, bed=true, listenOnly=true)
    // → resolveStreamBed → pickOwnerStreamTrack(style, n).
    const seen = new Set<string>();
    for (let n = 0; n < 8; n++) {
      const code = pickOwnerStreamTrack(undefined, n)?.ownerCode;
      expect(code, `n=${n}`).toBeTruthy();
      seen.add(code!);
    }
    expect([...seen].sort()).toEqual([...OWNER_MVS].sort());
  });

  it('a stale blob cannot widen the listen pool past the committed MVs', () => {
    const store = mockStorage();
    store.set(
      'amoji.ownerPerfPicks.v1',
      JSON.stringify({ listenMvCodes: ['MV070', 'MV085', 'MV098'] }),
    );
    const codes = new Set(
      Array.from({ length: 8 }, (_, n) => pickOwnerStreamTrack(undefined, n)?.ownerCode),
    );
    expect([...codes].sort()).toEqual([...OWNER_MVS].sort());
  });
});