// J-221 — owner report (2026-12-26):
//   "Actually all music and song cannot play now. No sound at all. And seems
//    every time I press song button or music button, it always play the same
//    song or music. Actually I want it play different music or song every time
//    press it."
//
// Two contracts pinned here:
//   1. Explicit library songs/music and foreground performances are not
//      silenced by the ambient background-sound switch (default OFF since
//      J-195). Background band/piano/ambience stay silent while OFF.
//   2. Every song/music button press rotates to a DIFFERENT track. The demo
//      chip fast-path must use the same rotation helpers as the typed asks
//      (`nextSongPick` / `nextSingDitty` / `nextMusicAskSeed`) and `beginShow`
//      must never auto-pick the same bed twice in a row.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  nextMusicAskSeed,
  nextSingDitty,
  nextSongPick,
  resetMusicAskRotation,
  resetSingDittyRotation,
  resolveMusicAsk,
  songRotationExhausted,
} from '../lib/music-ask';
import { resolveLibraryPerformance } from '../lib/music';
import { DEMO_PHASE_BUTTONS, demoPhasePrompt } from '../lib/demo-phase';
import { resetOwnerPerfPicks } from '../lib/owner-perf-picks';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PANEL = fs.readFileSync(path.join(ROOT, 'components/ChatPanel.tsx'), 'utf8');
const MUSIC = fs.readFileSync(path.join(ROOT, 'lib/music.ts'), 'utf8');

const LANGS = ['yue', 'zh', 'en', 'ja'] as const;

beforeEach(() => {
  resetMusicAskRotation();
  resetSingDittyRotation();
  resetOwnerPerfPicks();
});

describe('J-221 foreground music survives the ambient background-sound switch', () => {
  it('library songs/music and foreground performances do not honour the ambient mute', () => {
    const startLib = MUSIC.slice(
      MUSIC.indexOf('export function startLibraryPerformance'),
      MUSIC.indexOf('export function duckLibraryBed'),
    );
    expect(startLib).not.toContain('isBackgroundSoundMuted()');
    const perf = MUSIC.slice(
      MUSIC.indexOf('export function startPerformanceMusic'),
      MUSIC.indexOf('function haltPerformanceAudioOnly'),
    );
    expect(perf).not.toContain('isBackgroundSoundMuted()');
    expect(perf).toContain('{ foreground: true }');
    // Library clip gain ignores the ambient mute factor entirely.
    const writeGain = MUSIC.slice(
      MUSIC.indexOf('function writeClipGain'),
      MUSIC.indexOf('function applyActiveClipGain'),
    );
    expect(writeGain).toContain('bgmGain(clipBase, stepLinear, role, duck, 1)');
    // Toggling the switch must not tear down foreground performances.
    expect(MUSIC).toContain('if (!bandForeground) haltBand()');
    expect(MUSIC).toContain('if (!pianoForeground) haltPiano()');
  });

  it('the resume path and beginShow body gate no longer drop foreground audio', () => {
    expect(PANEL).toContain("if (isMasterMuted() || typeof window === 'undefined') {\n        clearPerformanceBodyArm();");
    expect(MUSIC).not.toContain('if (isMasterMuted() || isBackgroundSoundMuted()) return false;');
  });
});

describe('J-221 song / music buttons rotate every press', () => {
  it('demo chip fast-path uses rotation helpers, never a fresh random seed', () => {
    const branch = PANEL.slice(
      PANEL.indexOf("id === 'listenMusic' || id === 'listenSong' || id === 'singSong'"),
      PANEL.indexOf("if (id === 'story')"),
    );
    expect(branch).toContain('songRotationExhausted');
    expect(branch).toContain('nextSingDitty');
    expect(branch).toContain('nextSongPick');
    expect(branch).toContain('nextMusicAskSeed(ask.kind)');
    expect(branch).not.toContain('randomMusicSeed()');
    expect(branch).toContain('lastSongClipIdRef.current = songPick.clipId');
  });

  it('beginShow never auto-picks the previous song or music bed', () => {
    expect(PANEL).toContain('lastAutoMusicClipIdRef');
    const begin = PANEL.slice(
      PANEL.indexOf('const beginShow = ('),
      PANEL.indexOf('const playMusicPick = ('),
    );
    expect(begin).toContain('if (!pick?.clipId && !pick?.streamId)');
    expect(begin).toContain('if (previous && clip.id === previous)');
    expect(begin).toContain('resolveLibraryPerformance(bumped)');
    expect(begin).toContain('lastSongClipIdRef.current = clip.id');
    expect(begin).toContain('lastAutoMusicClipIdRef.current = clip.id');
  });

  it('singSong rotates male clips and sings a fresh ditty when the female pool is exhausted', () => {
    resetOwnerPerfPicks();
    let previous: string | null = null;
    const seen: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      expect(songRotationExhausted({ gender: 'male', previousId: previous })).toBe(false);
      const pick = nextSongPick({ gender: 'male', previousId: previous, seed: 0 });
      const next = pick?.clipId ?? null;
      expect(next).toBeTruthy();
      expect(next).not.toBe(previous);
      previous = next;
      seen.push(next!);
    }
    expect(new Set(seen).size).toBe(2);
    expect(seen[0]).not.toBe(seen[1]);

    const female = nextSongPick({ gender: 'female', previousId: null, seed: 0 })!;
    expect(songRotationExhausted({ gender: 'female', previousId: female.clipId })).toBe(true);
    const d1 = nextSingDitty('a01-shino', 'yue');
    const d2 = nextSingDitty('a01-shino', 'yue');
    expect(d2.index).not.toBe(d1.index);
    expect(d2.lyrics.join(' ')).not.toBe(d1.lyrics.join(' '));
  });

  it('music / listenMusic / listenSong chips never repeat the previous track in any language', () => {
    for (const lang of LANGS) {
      for (const id of ['music', 'listenMusic', 'listenSong'] as const) {
        resetMusicAskRotation();
        resetOwnerPerfPicks();
        const facets = DEMO_PHASE_BUTTONS.find((b) => b.id === id)!.prompts[lang].length;
        let lastId: string | null = null;
        for (let tap = 0; tap < 10; tap += 1) {
          const prompt = demoPhasePrompt(id, lang, tap % facets);
          const ask = resolveMusicAsk(prompt);
          expect(ask.mode, `${id}:${lang}:${prompt}`).toBe('random');
          const n = nextMusicAskSeed(ask.kind);
          const clip = resolveLibraryPerformance({
            kind: 'dance',
            lang,
            gender: 'male',
            n,
            ms: 18_000,
            bed: ask.kind === 'music',
            style: ask.style,
          });
          expect(clip.id, `${id}:${lang} tap ${tap} repeated ${clip.id}`).not.toBe(lastId);
          lastId = clip.id;
        }
      }
    }
  });
});
