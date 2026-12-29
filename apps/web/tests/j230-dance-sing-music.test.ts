/**
 * J-230 — owner report (Pixel, Designer, 2026-12-29, verbatim):
 *   "I'm please let the character dance when listen music and sing when
 *    singing. I have selected moment poses for you accordingly long time ago."
 *
 * Root cause pinned here:
 *   1. Tapping a music/listen row passed `listenOnly = entry.kind === 'listen'`
 *      to beginShow; beginPerformanceSession() then armed `pendingBody = null`,
 *      so a music bed NEVER triggered any body motion (static idle / dead stage).
 *      The "listen music" showcase did the same with a hard-coded `true`.
 *   2. `musicMotionClipIds('listen')` returned the static listening idle
 *      `lib_C41`, not the owner's selected dance moves.
 *   3. Owner dance picks were only ever played at index 0 — no rotation across
 *      his multiple selected dances.
 *
 * The fix: listening to music arms the DANCE body with the owner-selected dance
 * pool (per-character dance pin → enabled dance rails / 採用 → J-004/J-031
 * ordered picks, rotating per show), singing arms `Sing` (+ owner sing picks),
 * and a stopped bed returns the character to idle. Explicit "just listen / no
 * dancing" requests still disarm the body (never hijacked).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import {
  MUSIC_MOTION_CLIPS,
  OWNER_DANCE_CLIP_IDS,
  musicMotionClipIds,
  musicRailEntries,
} from '../lib/music-rail-catalog';
import { idleByClipId } from '../lib/idle-library';
import { ownerDancePinFor } from '../lib/owner-dance-picks';
import { ownerDanceBodyPrefs } from '../lib/owner-perf-body';
import {
  beginPerformanceSession,
  endPerformanceSession,
  getPerformanceSession,
  performanceSessionPhase,
  shouldDeferClearOnBedStop,
  takePendingBodyForPlaying,
} from '../lib/performance-session';
import { resolvePerfMotion } from '../lib/performance-motion';
import type { PerformanceClip } from '../lib/performance-clips';
import {
  forgetIdleEnabledCache,
  resetIdleEnabled,
  setIdleEnabled,
} from '../lib/idle-enabled';
import { forgetIdlePickCache, resetIdlePicks, saveIdlePick } from '../lib/idle-pick';
import { forgetOwnerPickerDecisionCache } from '../lib/owner-picker-decisions';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PANEL = fs.readFileSync(path.join(ROOT, 'components/ChatPanel.tsx'), 'utf8');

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

const stubClip = (id: string, kind: 'song' | 'dance' = 'dance'): PerformanceClip => ({
  id,
  kind,
  style: 'pop',
  file: `/audio/${id}.mp3`,
  durationMs: 90_000,
  volume: kind === 'song' ? 'voiceVol' : 'bgmVol',
  moods: [],
  langs: ['en'],
  characters: ['default'],
  labels: { en: id, yue: id, zh: id, ja: id },
  license: 'CC0-1.0',
  credit: 'test',
  source: 'test',
});

afterEach(() => {
  endPerformanceSession();
  resetIdlePicks();
  resetIdleEnabled();
  forgetIdleEnabledCache();
  forgetIdlePickCache();
  forgetOwnerPickerDecisionCache();
});

describe('J-230 listen/music → his owner-selected DANCE moves', () => {
  it('the listen motion leads with his dance picks, never Sing or a static listen idle', () => {
    expect(MUSIC_MOTION_CLIPS.listen).toBe('lib_C113');
    expect(MUSIC_MOTION_CLIPS.listen).not.toBe('lib_C41');
    expect(MUSIC_MOTION_CLIPS.listen).not.toBe('Sing');

    const listen = musicMotionClipIds('listen');
    expect(listen.preferred[0]).toBe('lib_C113');
    for (const id of OWNER_DANCE_CLIP_IDS) {
      expect(listen.preferred, `${id} stays in the owner dance rotation`).toContain(id);
    }
    expect(listen.preferred).not.toContain('Sing');
    expect(listen.preferred).not.toContain('lib_C41');
    expect(listen.fallback).not.toContain('Sing');
    // The old static listening pose survives only as the last-resort fallback.
    expect(listen.fallback[listen.fallback.length - 1]).toBe('lib_C41');
  });

  it('every owner-selected dance id referenced by listen/dance exists and is playable', () => {
    const mapping = musicMotionClipIds('listen');
    const all = new Set([...mapping.preferred, ...mapping.fallback]);
    for (const id of OWNER_DANCE_CLIP_IDS) {
      const clip = idleByClipId(id);
      expect(clip, `${id} must be in the idle/dance library`).toBeTruthy();
      expect(clip?.playable, `${id} must be playable`).not.toBe(false);
      expect(all.has(id), `${id} must be reachable`).toBe(true);
    }
  });

  it('every music/listen rail row is an audible music bed mapped to his dances', () => {
    const listenRows = musicRailEntries().filter((e) => e.kind === 'listen');
    expect(listenRows.length).toBe(4);
    for (const row of listenRows) {
      expect(row.motion).toBe('listen');
      const mapping = musicMotionClipIds(row.motion);
      expect(mapping.preferred[0]?.startsWith('lib_C')).toBe(true);
      expect(mapping.preferred).not.toContain('Sing');
    }
  });

  it('a per-character dance pin wins for listening AND dancing; missing pin falls back', () => {
    mockStorage();
    saveIdlePick('a01-shino', 'lib_C158');

    expect(ownerDancePinFor('a01-shino')).toBe('lib_C158');
    expect(ownerDanceBodyPrefs('a01-shino')[0]).toBe('lib_C158');
    expect(musicMotionClipIds('listen', 'a01-shino').preferred[0]).toBe('lib_C158');
    expect(musicMotionClipIds('dance', 'a01-shino').preferred[0]).toBe('lib_C158');
    // The pin stays first even when the rotation advances.
    expect(musicMotionClipIds('listen', 'a01-shino', null, 3).preferred[0]).toBe('lib_C158');

    // Another character with no pin gets the owner default dance picks.
    expect(ownerDancePinFor('b02-kai')).toBeNull();
    expect(musicMotionClipIds('listen', 'b02-kai').preferred[0]).toBe('lib_C113');
    expect(musicMotionClipIds('listen', 'b02-kai').preferred).toContain('lib_C112');

    // Clearing the pin returns to the default picks.
    resetIdlePicks();
    forgetIdlePickCache();
    expect(musicMotionClipIds('listen', 'a01-shino').preferred[0]).toBe('lib_C113');
  });

  it('enabled dance rails lead and the owner pool starts at lib_C113', () => {
    mockStorage();
    setIdleEnabled(27, true); // lib_C113 hip hop
    setIdleEnabled(28, true); // lib_C114 party
    expect(musicMotionClipIds('listen').preferred[0]).toBe('lib_C113');
    expect(musicMotionClipIds('listen').preferred).toContain('lib_C114');
    expect(musicMotionClipIds('listen').preferred).toContain('lib_C112');
  });

  it('rotation walks across all owner-selected dances instead of freezing on one', () => {
    mockStorage();
    const firsts = new Set<string>();
    for (let turn = 0; turn < OWNER_DANCE_CLIP_IDS.length; turn += 1) {
      firsts.add(musicMotionClipIds('listen', null, null, turn).preferred[0]!);
    }
    expect(firsts.size).toBe(OWNER_DANCE_CLIP_IDS.length);
    for (const id of OWNER_DANCE_CLIP_IDS) expect(firsts.has(id)).toBe(true);
    // Rotation is deterministic and wraps cleanly.
    expect(musicMotionClipIds('listen', null, null, 0).preferred)
      .toEqual(musicMotionClipIds('listen', null, null, OWNER_DANCE_CLIP_IDS.length).preferred);
  });

  it('rotation keeps a per-character dance pin first and rotates the rest', () => {
    mockStorage();
    saveIdlePick('a01-shino', 'lib_C158');
    const r0 = musicMotionClipIds('listen', 'a01-shino', null, 0);
    const r1 = musicMotionClipIds('listen', 'a01-shino', null, 1);
    expect(r0.preferred[0]).toBe('lib_C158');
    expect(r1.preferred[0]).toBe('lib_C158');
    expect(r0.preferred[1]).not.toBe(r1.preferred[1]);
  });
});

describe('J-230 singing → the Sing motion with owner sing picks behind it', () => {
  it('the sing motion leads with Sing and follows with owner sing picks', () => {
    mockStorage();
    expect(musicMotionClipIds('sing').preferred[0]).toBe('Sing');
    saveIdlePick('a01-shino', 'lib_C120'); // sing category rail 24
    const mapping = musicMotionClipIds('sing', 'a01-shino');
    expect(mapping.preferred[0]).toBe('Sing');
    expect(mapping.preferred).toContain('lib_C120');
    expect(mapping.preferred).not.toContain('lib_C41');
  });

  it('a dance pin on the character never replaces the Sing motion', () => {
    mockStorage();
    saveIdlePick('a01-shino', 'lib_C158');
    const mapping = musicMotionClipIds('sing', 'a01-shino');
    expect(mapping.preferred[0]).toBe('Sing');
    expect(mapping.preferred).not.toContain('lib_C158');
  });

  it('sing/dance motion profiles keep Sing for songs and owner dances for music', () => {
    mockStorage();
    const sing = resolvePerfMotion(
      { id: 'sing-f-soave-long', kind: 'song', style: 'soft ballad' },
      { ownerSingClips: musicMotionClipIds('sing').preferred },
    );
    expect(sing.preferredClipIds[0]).toBe('Sing');

    const dance = resolvePerfMotion(
      { id: 'stream:mv069', kind: 'dance', style: 'pop' },
      { ownerDanceClips: musicMotionClipIds('listen').preferred },
    );
    expect(dance.preferredClipIds[0]).toBe('lib_C113');
    expect(dance.preferredClipIds).toContain('lib_C112');
  });
});

describe('J-230 playback session — starts with the bed, stops back to idle', () => {
  it('music playback arms the dance carrier with the listen motion and clears on stop', () => {
    const bed = stubClip('stream:mv069', 'dance');
    beginPerformanceSession('dance', bed, 97_000, false, 'listen');
    expect(getPerformanceSession().listenOnly).toBe(false);
    expect(shouldDeferClearOnBedStop()).toBe(true);

    // Not before the bed is audible.
    expect(takePendingBodyForPlaying('')).toBeNull();
    const body = takePendingBodyForPlaying('stream:mv069');
    expect(body?.bodyMove).toBe('dance');
    expect(body?.motion).toBe('listen');
    expect(body?.holdMs).toBe(97_000);
    expect(performanceSessionPhase()).toBe('listen');
    expect(shouldDeferClearOnBedStop()).toBe(false);

    // Bed stopped → session ends and the body returns to idle.
    endPerformanceSession();
    expect(performanceSessionPhase()).toBe('idle');
    expect(getPerformanceSession().pendingBody).toBeNull();
    expect(takePendingBodyForPlaying('stream:mv069')).toBeNull();
  });

  it('song playback arms the Sing motion for the song duration and returns to idle', () => {
    const song = stubClip('sing-f-soave-long', 'song');
    beginPerformanceSession('song', song, 60_600, false, 'sing');
    expect(shouldDeferClearOnBedStop()).toBe(true);
    const body = takePendingBodyForPlaying('sing-f-soave-long');
    expect(body?.bodyMove).toBe('sing');
    expect(body?.motion).toBe('sing');
    expect(body?.holdMs).toBe(60_600);
    expect(performanceSessionPhase()).toBe('sing');

    endPerformanceSession();
    expect(performanceSessionPhase()).toBe('idle');
    expect(takePendingBodyForPlaying('sing-f-soave-long')).toBeNull();
  });

  it('an explicit "just listen / no dancing" ask still disarms the body (not hijacked)', () => {
    beginPerformanceSession('dance', stubClip('stream:mv079'), 18_000, true, 'listen');
    expect(getPerformanceSession().listenOnly).toBe(true);
    expect(getPerformanceSession().pendingBody).toBeNull();
    expect(takePendingBodyForPlaying('stream:mv079')).toBeNull();
    expect(shouldDeferClearOnBedStop()).toBe(false);
  });
});

describe('J-230 ChatPanel wires playback → body (source contract)', () => {
  it('a music rail listen tap no longer passes listenOnly=true', () => {
    const rail = PANEL.slice(
      PANEL.indexOf('const playMusicRailEntry'),
      PANEL.indexOf('const speakReply'),
    );
    expect(rail).toContain("entry.kind === 'sing' ? 'song' : 'dance'");
    // The 10th beginShow argument (listenOnly) is now literal false.
    expect(rail).toMatch(/false,\s*undefined,\s*entry\.kind === 'sing' \? 'sing' : 'listen',/);
    // listenFocus (foreground level) stays keyed to the listen row.
    expect(rail).toContain("listenFocus: entry.kind === 'listen'");
    // The old wiring passed `entry.kind === 'listen',` as listenOnly.
    expect(rail).not.toMatch(/entry\.kind === 'listen',\s*undefined,\s*entry\.kind === 'sing' \? 'sing' : 'listen',/);
  });

  it('the "listen music" showcase offer dances instead of listen-only idle', () => {
    expect(PANEL).toContain(
      "beginShow('dance', 18_000, undefined, perfCountRef.current, true, undefined, undefined, undefined, false, undefined, 'listen')",
    );
    expect(PANEL).not.toContain(
      "beginShow('dance', 18_000, undefined, perfCountRef.current, true, undefined, undefined, undefined, true, undefined, 'listen')",
    );
  });

  it('commitPendingPerfDance rotates his owner dances and builds the listen dance profile', () => {
    const commit = PANEL.slice(
      PANEL.indexOf('const commitPendingPerfDance'),
      PANEL.indexOf('const startLiveSingShow'),
    );
    expect(commit).toContain('danceMotionTurnRef.current++');
    expect(commit).toMatch(/musicMotionClipIds\(motion, characterId, undefined, turn\)/);
    expect(commit).toMatch(/motion === 'dance' \|\| motion === 'listen'/);
    expect(commit).toContain('ownerDanceClips: mapping.preferred');
    expect(commit).toContain("triggerMove(motion === 'listen' ? 'dance' : motion)");
    expect(commit).toContain('holdMove(pending.holdMs)');
  });

  it('demo listen chips still stay perform (not listen-only) and route listen → dance', () => {
    expect(PANEL).toContain('musicAskListenOnly(ask.kind, ask)');
    expect(PANEL).toContain("ask.kind === 'song' ? 'sing' : ask.kind === 'dance' ? 'dance' : 'listen'");
  });

  it('a live sung ditty holds the Sing motion for its duration (no dead mouth/body)', () => {
    expect(PANEL).toContain('const startLiveSingShow');
    expect(PANEL).toMatch(/startLiveSingShow\(24_000\)/);
    const live = PANEL.slice(
      PANEL.indexOf('const startLiveSingShow'),
      PANEL.indexOf('const onClip'),
    );
    expect(live).toContain("musicMotionClipIds('sing', characterId)");
    expect(live).toContain("triggerMove('sing')");
    expect(live).toContain('holdMove(ms)');
  });

  it('stopped bed clears the move and returns to idle', () => {
    const onClip = PANEL.slice(
      PANEL.indexOf("if (detail?.state === 'playing' && detail.id)"),
      PANEL.indexOf("window.addEventListener('amoji:library-clip', onClip)"),
    );
    expect(onClip).toContain('commitPendingPerfDance(detail.id)');
    expect(onClip).toContain('clearMove()');
    expect(onClip).toContain('clearPerfMotionProfile()');
  });
});
