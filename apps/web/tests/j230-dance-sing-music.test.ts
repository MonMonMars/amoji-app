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
  OWNER_DANCE_FAST_CLIP_IDS,
  OWNER_DANCE_SLOW_CLIP_IDS,
  OWNER_SING_FAST_CLIP_IDS,
  OWNER_SING_SLOW_CLIP_IDS,
  musicMotionClipIds,
  musicMotionTempoFor,
  motionTempoForBpm,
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
import { resolveChatAutoIdle } from '../lib/chat-auto-idle';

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

  it('chat auto-idle for listening music dances with his picks, never the static lib_C41 pose', () => {
    mockStorage();
    for (const userText of ['play some music', '播個音樂會', 'listen to a song']) {
      const clip = resolveChatAutoIdle({ userText, assistantText: '好呀，一齊聽。' });
      expect(clip, userText).not.toBe('lib_C41');
      expect(clip, userText).toMatch(/^lib_C/);
    }
    saveIdlePick('a01-shino', 'lib_C158');
    expect(
      resolveChatAutoIdle({ userText: '播個音樂會', assistantText: '好呀。', characterId: 'a01-shino' }),
    ).toBe('lib_C158');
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
    // J-229's tap-to-sound pick object is kept; J-230 flips listenOnly to false.
    expect(PANEL).toContain(
      "beginShow('dance', 18_000, undefined, perfCountRef.current, true, undefined, undefined, { listenFocus: true, immediate: true, textIntro: true }, false, undefined, 'listen')",
    );
    expect(PANEL).not.toContain(
      "beginShow('dance', 18_000, undefined, perfCountRef.current, true, undefined, undefined, { listenFocus: true, immediate: true, textIntro: true }, true, undefined, 'listen')",
    );
  });

  it('commitPendingPerfDance maps the playing track to a tempo-aware, distinct owner dance', () => {
    const commit = PANEL.slice(
      PANEL.indexOf('const commitPendingPerfDance'),
      PANEL.indexOf('const startLiveSingShow'),
    );
    expect(commit).toContain('danceMotionTurnRef.current++');
    expect(commit).toMatch(/musicMotionClipIds\(motion, characterId, undefined, turn, \{/);
    expect(commit).toContain('trackId: playingId');
    expect(commit).toContain('style: motionClip?.style');
    expect(commit).toMatch(/motion === 'dance' \|\| motion === 'listen'/);
    expect(commit).toContain('ownerDanceClips: mapping.preferred');
    expect(commit).toContain('preferredClipBpm: mapping.preferredClipBpm');
    expect(commit).toContain('timeScale: mapping.timeScale');
    expect(commit).toContain('setKnownTempo(mapping.bpm, performance.now())');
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

/**
 * J-230 extra owner requirements (Pixel, Designer, 2026-12-29, verbatim):
 *   "Different song or music use different dance poses movements."
 *   "Slow song use slow move. Fast song use fast moves."
 */
describe('J-230 distinct tracks/songs -> distinct owner poses', () => {
  it('partitions every owner dance pick into slow/fast with no overlap', () => {
    const partitioned = [...OWNER_DANCE_SLOW_CLIP_IDS, ...OWNER_DANCE_FAST_CLIP_IDS];
    expect(new Set(partitioned).size).toBe(OWNER_DANCE_CLIP_IDS.length);
    expect(new Set(partitioned)).toEqual(new Set(OWNER_DANCE_CLIP_IDS));
    // Calm/slow set is only the gentle owner picks; energetics are fast.
    expect(OWNER_DANCE_SLOW_CLIP_IDS).toContain('lib_C112');
    expect(OWNER_DANCE_SLOW_CLIP_IDS).toContain('lib_C121');
    expect(OWNER_DANCE_FAST_CLIP_IDS).not.toContain('lib_C112');
    expect(OWNER_DANCE_FAST_CLIP_IDS).not.toContain('lib_C121');
    expect(OWNER_DANCE_FAST_CLIP_IDS).toContain('lib_C113');
    expect(OWNER_DANCE_FAST_CLIP_IDS).toContain('lib_C114');
    expect(OWNER_DANCE_FAST_CLIP_IDS).toContain('lib_C158');
    expect(OWNER_DANCE_FAST_CLIP_IDS).toContain('lib_C159');
  });

  it('the 4 owner listen tracks map to 4 distinct owner dance clips, stable per track', () => {
    const rows = musicRailEntries().filter((e) => e.kind === 'listen');
    expect(rows.map((r) => r.id)).toEqual(['MV069', 'MV079', 'MV084', 'MV096']);
    const primaries = rows.map((row) => {
      // Audio emits `stream:<MV###>`; style comes from the committed vault row.
      const mapping = musicMotionClipIds('listen', null, null, 0, {
        trackId: `stream:${row.id}`,
        style: row.subtitle,
      });
      expect(mapping.primaryClipId).toBe(mapping.preferred[0]);
      expect(OWNER_DANCE_CLIP_IDS).toContain(mapping.primaryClipId);
      // jpop 128 / uspop 112 are both above the 95 BPM slow threshold.
      expect(mapping.tempo).toBe('fast');
      expect(OWNER_DANCE_FAST_CLIP_IDS).toContain(mapping.primaryClipId);
      expect(mapping.timeScale).toBeGreaterThanOrEqual(1.05);
      // Same track id (with or without stream: prefix, any rotation) -> same move.
      const again = musicMotionClipIds('listen', null, null, 7, {
        trackId: row.id,
        style: row.subtitle,
      });
      expect(again.primaryClipId).toBe(mapping.primaryClipId);
      expect(again.timeScale).toBe(mapping.timeScale);
      return mapping.primaryClipId;
    });
    expect(new Set(primaries).size).toBe(4);
    expect(primaries).toEqual(['lib_C113', 'lib_C114', 'lib_C118', 'lib_C119']);
  });

  it('the 3 owner songs map to 3 distinct sing motions; slow songs are slower than fast', () => {
    const rows = musicRailEntries().filter((e) => e.kind === 'sing');
    expect(rows.map((r) => r.id)).toEqual([
      'sing-m-happy-birthday',
      'sing-m-shenandoah',
      'sing-f-soave-long',
    ]);
    const mapped = rows.map((row) => {
      const mapping = musicMotionClipIds('sing', null, null, 0, {
        trackId: row.id,
        style: row.subtitle,
      });
      expect(mapping.primaryClipId).toBe(mapping.preferred[0]);
      // The real singing animation stays reachable on every song.
      expect(mapping.preferred).toContain('Sing');
      // Same song id -> same motion even when rotation/character vary.
      const again = musicMotionClipIds('sing', 'b02-kai', undefined, 5, {
        trackId: row.id,
        style: row.subtitle,
      });
      expect(again.primaryClipId).toBe(mapping.primaryClipId);
      return mapping;
    });
    expect(new Set(mapped.map((m) => m.primaryClipId)).size).toBe(3);

    const happy = mapped[0]!; // cute tease ~100 BPM -> fast
    const shenandoah = mapped[1]!; // soft ballad ~72 BPM -> slow
    const soave = mapped[2]!; // opera ensemble ~80 BPM -> slow
    expect(happy.tempo).toBe('fast');
    expect(shenandoah.tempo).toBe('slow');
    expect(soave.tempo).toBe('slow');
    expect(happy.primaryClipId).toBe('IdleMixamoHappy');
    expect(shenandoah.primaryClipId).toBe('Sing');
    expect(soave.primaryClipId).toBe('lib_C120');
    expect(OWNER_SING_FAST_CLIP_IDS).toContain(happy.primaryClipId);
    expect(OWNER_SING_SLOW_CLIP_IDS).toContain(shenandoah.primaryClipId);
    expect(OWNER_SING_SLOW_CLIP_IDS).toContain(soave.primaryClipId);
    expect(shenandoah.timeScale).toBeLessThanOrEqual(0.9);
    expect(soave.timeScale).toBeLessThanOrEqual(0.9);
    expect(happy.timeScale).toBeGreaterThanOrEqual(1.05);
    expect(happy.timeScale).toBeGreaterThan(shenandoah.timeScale);
    expect(happy.timeScale).toBeGreaterThan(soave.timeScale);
    // Every referenced song body exists/playable: dedicated `Sing` is a shipped
    // VRMA under public/models/anims, the others live in the idle/dance library.
    expect(fs.existsSync(path.join(ROOT, 'public/models/anims/Sing.vrma'))).toBe(true);
    for (const m of mapped) {
      if (m.primaryClipId === 'Sing') continue;
      const clip = idleByClipId(m.primaryClipId);
      expect(clip, `${m.primaryClipId} must exist`).toBeTruthy();
      expect(clip?.playable, `${m.primaryClipId} must be playable`).not.toBe(false);
    }
  });

  it('slow tracks use calm dance clips + low timeScale; fast tracks use lively clips + high', () => {
    expect(motionTempoForBpm(72)).toBe('slow');
    expect(motionTempoForBpm(95)).toBe('slow');
    expect(motionTempoForBpm(96)).toBe('fast');
    expect(motionTempoForBpm(128)).toBe('fast');

    // Same track id under a slow vs fast tempo picks different buckets.
    const slowTrack = musicMotionClipIds('listen', null, null, 0, {
      trackId: 'stream:MV069',
      style: 'soft ballad', // 72 BPM
    });
    const fastTrack = musicMotionClipIds('listen', null, null, 0, {
      trackId: 'stream:MV069',
      style: 'jpop', // 128 BPM
    });
    expect(slowTrack.tempo).toBe('slow');
    expect(slowTrack.bpm).toBe(72);
    expect(OWNER_DANCE_SLOW_CLIP_IDS).toContain(slowTrack.primaryClipId);
    expect(slowTrack.primaryClipId).toBe('lib_C112');
    expect(slowTrack.timeScale).toBeLessThanOrEqual(0.9);
    expect(slowTrack.timeScale).toBeLessThan(1);
    expect(fastTrack.tempo).toBe('fast');
    expect(fastTrack.bpm).toBe(128);
    expect(OWNER_DANCE_FAST_CLIP_IDS).toContain(fastTrack.primaryClipId);
    expect(fastTrack.timeScale).toBeGreaterThanOrEqual(1.05);
    expect(fastTrack.timeScale).toBeGreaterThan(slowTrack.timeScale);

    // Two different slow tracks still get distinct calm owner poses.
    const slowB = musicMotionClipIds('listen', null, null, 0, {
      trackId: 'stream:MV079',
      style: 'soft ballad',
    });
    expect(slowB.tempo).toBe('slow');
    expect(OWNER_DANCE_SLOW_CLIP_IDS).toContain(slowB.primaryClipId);
    expect(slowB.primaryClipId).not.toBe(slowTrack.primaryClipId);
    expect(slowB.primaryClipId).toBe('lib_C121');

    // Fast tracks all keep timeScale >= 1.05 and stay in the lively set.
    for (const row of musicRailEntries().filter((e) => e.kind === 'listen')) {
      const m = musicMotionClipIds('listen', null, null, 0, {
        trackId: `stream:${row.id}`,
        style: row.subtitle,
      });
      expect(m.tempo).toBe('fast');
      expect(OWNER_DANCE_FAST_CLIP_IDS).toContain(m.primaryClipId);
      expect(m.timeScale).toBeGreaterThanOrEqual(1.05);
    }
  });

  it('tempo source is honest: measured bundled audio, style prior for Mixkit streams', () => {
    expect(musicMotionTempoFor('stream:MV069').tempoSource).toBe('style-prior');
    expect(musicMotionTempoFor('stream:MV069')).toMatchObject({
      tempo: 'fast',
      bpm: 128,
      bpmMeasured: false,
    });
    expect(musicMotionTempoFor('sing-m-shenandoah')).toMatchObject({
      tempo: 'slow',
      bpm: 72,
      bpmMeasured: false,
      tempoSource: 'style-prior',
    });
    const measured = musicMotionTempoFor('dance-8bit-disco', 'upbeat dance');
    expect(measured.bpmMeasured).toBe(true);
    expect(measured.tempoSource).toBe('measured');
    expect(musicMotionTempoFor('unknown-track', '').tempoSource).toBe('default');
  });
});
