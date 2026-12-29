// Owner 2026-12-07 music-rail catalogue contract.
//
// One catalogue, his order: 3 sung picks → 4 listen MVs → his dance moves.
// Numbers are contiguous and visible; titles are truthful; motions are the
// activity bodies the body must request (Sing / his dance picks — listen now
// DANCES per J-230, with lib_C41 only as a last-resort static fallback).

import { describe, expect, it } from 'vitest';
import ownerSelection from '../data/owner-perf-selection.json';
import {
  OWNER_DANCE_CLIP_IDS,
  MUSIC_MOTION_CLIPS,
  cleanMusicTitle,
  danceIntroLine,
  danceReplyLine,
  isIdleWaitReply,
  musicMotionClipIds,
  musicRailEntries,
  musicRailEntryByNumber,
  musicRailTitleForId,
} from '../lib/music-rail-catalog';
import { idleByClipId } from '../lib/idle-library';
import { PERFORMANCE_CLIPS } from '../lib/performance-clips';
import { isPlayablePerformanceClip } from '../lib/music-allowlist-config';

describe('music rail catalogue — owner picks, his order', () => {
  const entries = musicRailEntries();

  it('reads the owner selections from owner-perf-selection.json', () => {
    expect(ownerSelection.songClipIds).toHaveLength(3);
    expect(ownerSelection.listenMvCodes).toHaveLength(4);
    const sing = entries.filter((e) => e.kind === 'sing');
    const listen = entries.filter((e) => e.kind === 'listen');
    expect(sing.map((e) => e.id)).toEqual(ownerSelection.songClipIds);
    expect(listen.map((e) => e.ownerCode)).toEqual(ownerSelection.listenMvCodes);
    expect(sing).toHaveLength(3);
    expect(listen).toHaveLength(4);
    expect(entries.filter((e) => e.kind === 'dance')).toHaveLength(OWNER_DANCE_CLIP_IDS.length);
    expect(entries).toHaveLength(3 + 4 + OWNER_DANCE_CLIP_IDS.length);
  });

  it('numbers are contiguous 1..N and match the array order', () => {
    expect(entries.map((e) => e.n)).toEqual(entries.map((_, i) => i + 1));
    for (const entry of entries) {
      expect(musicRailEntryByNumber(entry.n)?.id).toBe(entry.id);
    }
    expect(musicRailEntryByNumber(0)).toBeNull();
    expect(musicRailEntryByNumber(entries.length + 1)).toBeNull();
  });

  it('ids are unique and every row is playable', () => {
    const ids = entries.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of entries.filter((x) => x.kind === 'sing')) {
      expect(PERFORMANCE_CLIPS.some((c) => c.id === e.id && c.kind === 'song')).toBe(true);
      expect(isPlayablePerformanceClip(e.id, 'song')).toBe(true);
    }
    for (const e of entries.filter((x) => x.kind === 'dance')) {
      const clip = idleByClipId(e.id);
      expect(clip).toBeTruthy();
      expect(clip?.retired).not.toBe(true);
    }
  });

  it('never speaks the raw "(long)" suffix — Soave, not "Soave long"', () => {
    const soave = entries.find((e) => e.id === 'sing-f-soave-long');
    expect(soave?.title).toBe('Soave');
    for (const e of entries) {
      expect(e.title).not.toMatch(/\((?:long|short|extended|full)\)/i);
      expect(e.title).not.toMatch(/\.(?:mp3|wav|fbx|vrma)$/i);
    }
    expect(cleanMusicTitle('Shenandoah (long)')).toBe('Shenandoah');
    expect(cleanMusicTitle('Una Voce（長版）')).toBe('Una Voce');
    // The intro title helper reads the same row, so the words cannot drift.
    expect(musicRailTitleForId('sing-f-soave-long')).toBe('Soave');
    expect(musicRailTitleForId('not-a-clip')).toBeNull();
  });

  it('maps every row to the activity motion, not to the audio genre', () => {
    for (const e of entries) {
      expect(e.motion).toBe(e.kind === 'sing' ? 'sing' : e.kind === 'listen' ? 'listen' : 'dance');
    }
  });

  it('picks Sing for singing and his dance clips for listening and dancing', () => {
    const sing = musicMotionClipIds('sing');
    expect(sing.preferred[0]).toBe('Sing');
    expect(MUSIC_MOTION_CLIPS.sing).toBe('Sing');

    // J-230: listening to music DANCES with the owner's selected moves; the
    // static listening idle is kept only at the very end of the fallback.
    const listen = musicMotionClipIds('listen');
    expect(listen.preferred[0]).toBe('lib_C113');
    for (const id of OWNER_DANCE_CLIP_IDS) {
      expect(listen.preferred).toContain(id);
    }
    expect(listen.preferred).not.toContain('Sing');
    expect(listen.fallback).not.toContain('Sing');
    expect(idleByClipId('lib_C41')?.name).toMatch(/Listening/i);
    expect(listen.fallback[listen.fallback.length - 1]).toBe('lib_C41');

    const dance = musicMotionClipIds('dance');
    expect(dance.preferred[0]).toBe('lib_C113');
    for (const id of OWNER_DANCE_CLIP_IDS) {
      expect(dance.preferred).toContain(id);
    }
    expect(dance.fallback).not.toContain('Sing');
  });

  it('an explicit dance row overrides the default dance body', () => {
    const dance = musicMotionClipIds('dance', null, 'lib_C197');
    expect(dance.preferred[0]).toBe('lib_C197');
    expect(dance.preferred).toContain('lib_C113');
  });

  it('the owner verbatim idle/wait answer is recognised and rejected for dance', () => {
    expect(isIdleWaitReply('我喺度㗎，慢慢嚟——唔使急。')).toBe(true);
    expect(isIdleWaitReply("I'm right here — take your time.")).toBe(true);
    for (const lang of ['yue', 'zh', 'ja', 'en']) {
      expect(isIdleWaitReply(danceIntroLine(lang))).toBe(false);
      expect(isIdleWaitReply(danceReplyLine(lang))).toBe(false);
    }
    expect(danceIntroLine('yue')).toContain('跳');
    expect(danceReplyLine('yue')).toContain('跳');
  });
});
