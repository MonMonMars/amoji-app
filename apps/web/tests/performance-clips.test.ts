import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  PERFORMANCE_CLIPS, PREFERRED_DEMO_CLIPS, AVOID_DEMO_CLIPS,
  clipLabel, performanceGain, pickPerformanceClip,
} from '../lib/performance-clips';
import { allApprovedPlayableIds } from '../lib/music-allowlist-config';
import { BGM_IDLE_TRIM } from '../lib/bgm-mix';
import { clearSpeechLevel, feedSpeechLevel, sampleSpeech } from '../lib/speech';
import { startLibraryPerformance } from '../lib/music';

const AUDIO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/audio');

function walkMp3(dir: string): string[] {
  const out: string[] = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkMp3(p));
    else if (ent.name.endsWith('.mp3')) out.push(p);
  }
  return out;
}

function looksLikeMp3(file: string): void {
  const buf = fs.readFileSync(file);
  expect(buf.length).toBeGreaterThan(1000);
  const id3 = buf.toString('ascii', 0, 3) === 'ID3';
  const sync = buf[0] === 0xff && (buf[1]! & 0xe0) === 0xe0;
  expect(id3 || sync).toBe(true);
}

describe('premade sing and dance library', () => {
  it('has female and male sung voices plus several dance beds', () => {
    const songs = PERFORMANCE_CLIPS.filter((c) => c.kind === 'song');
    const dances = PERFORMANCE_CLIPS.filter((c) => c.kind === 'dance');
    const female = songs.filter((s) => s.voice === 'female');
    const male = songs.filter((s) => s.voice === 'male');
    expect(female.length).toBeGreaterThanOrEqual(3);
    expect(male.length).toBeGreaterThanOrEqual(3);
    expect(new Set(songs.map((s) => s.style)).size).toBeGreaterThanOrEqual(3);
    expect(new Set(dances.map((s) => s.style)).size).toBeGreaterThanOrEqual(3);
    for (const c of songs) expect(c.volume).toBe('voiceVol');
    for (const c of dances) {
      expect(c.volume).toBe('bgmVol');
      expect(c.voice).toBeUndefined();
    }
    for (const c of PERFORMANCE_CLIPS) {
      expect(c.license).toBe('CC0-1.0');
      expect(c.file).toMatch(/\.mp3$/);
    }
  });

  it('matches the sung voice to character gender', () => {
    for (let n = 0; n < 8; n++) {
      const female = pickPerformanceClip({ kind: 'song', gender: 'female', lang: 'en', n });
      const male = pickPerformanceClip({ kind: 'song', gender: 'male', lang: 'ja', n });
      expect(female.voice).toBe('female');
      expect(female.file).toMatch(/sing-f-/);
      expect(male.voice).toBe('male');
      expect(male.file).toMatch(/sing-m-/);
    }
  });

  it('mood and gender narrow the pool, and a dance ask names a preset', () => {
    for (let n = 0; n < 6; n++) {
      const male = pickPerformanceClip({ kind: 'song', gender: 'male', mood: 'happy', n });
      expect(male.voice).toBe('male');
      expect(['sing-m-happy-birthday', 'sing-m-shenandoah']).toContain(male.id);
      const female = pickPerformanceClip({ kind: 'song', gender: 'female', mood: 'tired', n });
      expect(female.voice).toBe('female');
      expect(female.id).toBe('sing-f-soave-long');
    }
    const dance = pickPerformanceClip({ kind: 'dance', lang: 'en', n: 0 });
    expect([
      'bed-calm',
      'bed-lofi',
      'bed-shenandoah',
      'bed-observing-star',
      'bed-breves',
      'bed-synthwave-15k',
      'bed-synthwave-15k-ii',
      'bed-lifewave-2k',
      'bed-lifewave',
      'bed-chill-lofi',
    ]).toContain(dance.id);
    expect(dance.kind).toBe('dance');
  });

  it('names the preset, and names the voice on a song', () => {
    const song = pickPerformanceClip({ kind: 'song', gender: 'male', lang: 'en', n: 0 });
    expect(clipLabel(song, 'en')).toMatch(/male/);
    expect(clipLabel(song, 'yue')).toContain('男聲');
    expect(clipLabel(song, 'zh')).toContain('男声');
    const female = pickPerformanceClip({ kind: 'song', gender: 'female', lang: 'ja', n: 0 });
    expect(clipLabel(female, 'ja')).toContain('女性');
    const dance = pickPerformanceClip({ kind: 'dance', lang: 'en', n: 0 });
    expect(clipLabel(dance, 'en')).toBe(dance.labels.en);
    expect(clipLabel(dance, 'en')).not.toMatch(/female|male|女聲|男聲|女声|男声|女性|男性/);
  });

  it('scales with the dialogue and BGM steps', () => {
    const song = PERFORMANCE_CLIPS.find((c) => c.id === 'sing-f-twinkle')!;
    const dance = PERFORMANCE_CLIPS.find((c) => c.id === 'dance-silent-dance-floor')!;
    // A sung performance is foreground content (voiceVol): no idle trim.
    expect(performanceGain(song, 80)).toBeCloseTo(0.92 * 0.8);
    // A dance bed takes the shared idle trim (lib/bgm-mix.ts).
    expect(performanceGain(dance, 40)).toBeCloseTo(0.3 * 0.4 * BGM_IDLE_TRIM);
    expect(performanceGain(song, 80, 0.28)).toBeCloseTo(0.92 * 0.8 * 0.28);
    expect(performanceGain(dance, 0)).toBeCloseTo(0.3 * 0.8 * BGM_IDLE_TRIM);
  });

  it('honours a continuous slider level, not only the five old steps', () => {
    const song = PERFORMANCE_CLIPS.find((c) => c.id === 'sing-f-twinkle')!;
    const dance = PERFORMANCE_CLIPS.find((c) => c.id === 'dance-silent-dance-floor')!;
    // r2026-11-29.317: any integer 20…100 reaches the mix (it used to snap to 80).
    expect(performanceGain(song, 73)).toBeCloseTo(0.92 * 0.73);
    expect(performanceGain(dance, 73)).toBeCloseTo(0.3 * 0.73 * BGM_IDLE_TRIM);
    expect(performanceGain(dance, 73, 0.251)).toBeCloseTo(0.3 * 0.73 * BGM_IDLE_TRIM * 0.251);
    // The floor and the corrupt fallback stay put.
    expect(performanceGain(song, 20)).toBeCloseTo(0.92 * 0.2);
    expect(performanceGain(song, 19)).toBeCloseTo(0.92 * 0.8);
    expect(performanceGain(song, 101)).toBeCloseTo(0.92 * 0.8);
    expect(performanceGain(song, Number.NaN)).toBeCloseTo(0.92 * 0.8);
  });

  // Reads all 82 catalogued MP3s (~80 MB) off disk and checks each header, so a
  // loaded runner can spend seconds here; the 5 s default flaked CI.
  it('ships every catalogued mp3, documented as CC0', () => {
    const mp3s = walkMp3(AUDIO).map((p) => path.relative(AUDIO, p).split(path.sep).join('/'));
    const files = PERFORMANCE_CLIPS.map((c) => c.file.replace(/^\/audio\//, ''));
    expect(new Set(mp3s)).toEqual(new Set(files));
    const doc = fs.readFileSync(path.join(AUDIO, 'LIBRARY.md'), 'utf8');
    expect(doc).toMatch(/CC0/);
    expect(doc).toMatch(/No CC-BY/);
    expect(doc).toMatch(/female/i);
    expect(doc).toMatch(/male/i);
    for (const f of files) {
      expect(doc).toContain(f);
      looksLikeMp3(path.join(AUDIO, f));
    }
  }, 20_000);

  it('a song level drives the existing lip-sync clock', () => {
    const now = Date.now();
    feedSpeechLevel(0.42, 'ou', 2000, now);
    const live = sampleSpeech(now + 20);
    expect(live?.mouth).toBeCloseTo(0.42);
    expect(live?.vowel).toBe('ou');
    clearSpeechLevel();
    const after = sampleSpeech(now + 20);
    const stillFed = after?.vowel === 'ou' && Math.abs((after?.mouth ?? -1) - 0.42) < 0.001;
    expect(stillFed).toBe(false);
  });

  it('selects a dance preset without starting audio under node', () => {
    const clip = startLibraryPerformance({ kind: 'dance', lang: 'en', gender: 'female', n: 0, ms: 1000 });
    expect(clip.kind).toBe('dance');
    expect(clip.file).toMatch(/\.mp3$/);
    const catalogDance = PERFORMANCE_CLIPS.some((c) => c.id === clip.id && c.kind === 'dance');
    const ownerStreamDance = clip.id.startsWith('stream:');
    expect(catalogDance || ownerStreamDance).toBe(true);
  });

  it('keeps pack v2 clips on the same picker contract', () => {
    const allowed = new Set(['happy', 'angry', 'sad', 'tired', 'anxious']);
    const ids = PERFORMANCE_CLIPS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(PERFORMANCE_CLIPS).toHaveLength(82);
    expect(ids).not.toContain('sing-f-cantate');
    for (const id of ['dance-boss-battle', 'bed-happy-vibes', 'sing-f-adele', 'sing-m-brindisi', 'sing-m-overtone-a', 'sing-m-mass-amen', 'sing-f-adele-long', 'sing-m-celeste-aida', 'sing-f-la-mamma-morta']) {
      expect(ids).toContain(id);
    }
    for (const c of PERFORMANCE_CLIPS) {
      expect(c.moods.length).toBeGreaterThan(0);
      for (const mood of c.moods) expect(allowed.has(mood)).toBe(true);
      expect(c.credit.length).toBeGreaterThan(0);
      expect(c.source).toMatch(/^https?:\/\//);
    }
    const dance = PERFORMANCE_CLIPS.filter((c) => c.kind === 'dance');
    const songs = PERFORMANCE_CLIPS.filter((c) => c.kind === 'song');
    expect(dance.filter((c) => c.file.includes('/dance/')).length).toBeGreaterThanOrEqual(9);
    expect(dance.filter((c) => c.file.includes('/song-bed/')).length).toBeGreaterThanOrEqual(34);
    expect(songs.filter((c) => c.voice === 'female')).toHaveLength(15);
    expect(songs.filter((c) => c.voice === 'male')).toHaveLength(19);
    expect(
      allApprovedPlayableIds(),
    ).toEqual(expect.arrayContaining(['bed-lay-low', 'bed-forest-pop', 'bed-jay-pop', 'bed-synthwave-city', 'bed-adventure-time']));
    expect(pickPerformanceClip({ kind: 'song', gender: 'male', mood: 'happy', n: 0 }).id).toBe('sing-m-happy-birthday');
  });

  it('includes ~3min long song sets for both voices (t718)', () => {
    for (const id of ['sing-f-long-set1', 'sing-f-long-set2', 'sing-m-long-set1', 'sing-m-long-set2']) {
      const clip = PERFORMANCE_CLIPS.find((c) => c.id === id);
      expect(clip, id).toBeTruthy();
      expect(clip!.durationMs).toBeGreaterThanOrEqual(170_000);
      expect(clip!.kind).toBe('song');
    }
  });

  it('prefers classic / lullaby demos over overtone and SFX beds', () => {
    for (const id of PREFERRED_DEMO_CLIPS) {
      expect(PERFORMANCE_CLIPS.some((c) => c.id === id), id).toBe(true);
    }
    for (const id of AVOID_DEMO_CLIPS) {
      expect(PERFORMANCE_CLIPS.some((c) => c.id === id), id).toBe(true);
    }
    const picks = new Set<string>();
    for (let n = 0; n < 24; n++) {
      picks.add(pickPerformanceClip({ kind: 'song', gender: 'male', lang: 'en', n }).id);
    }
    expect([...picks].some((id) => PREFERRED_DEMO_CLIPS.has(id))).toBe(true);
    expect([...picks].some((id) => AVOID_DEMO_CLIPS.has(id))).toBe(false);
    // Only the owner's 採用 male songs may rotate.
    for (const id of picks) expect(['sing-m-happy-birthday', 'sing-m-shenandoah']).toContain(id);
  });
});
