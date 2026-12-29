// J-229 — owner report (Pixel, Designer, 2026-12-28, verbatim):
//   "All music and song not working. Buy it works before. Long time ago."
//
// This is the SECOND return of the J-220/J-221 failure class, so per Bible
// rule 16 the owning seam is rewritten as one explicit tap-to-sound model:
//
//   1. Every button / typed music or song ask starts audio INSIDE the user
//      gesture (`beginShow(..., { immediate: true })`). The old path spoke an
//      intro first and called `whenSpeechIdle(startBed)` 6–10 s later; that
//      late `play()` / `AudioContext.resume()` is not a user gesture on iOS
//      Safari, so the bed stayed silent.
//   2. On Apple touch, local clips use the native HTMLAudioElement path
//      synchronously — no `await ac.resume()`, no `fetch`/`decodeAudioData`
//      before `play()`. A native element stays audible even while the shared
//      WebAudio context is suspended/interrupted by the always-on mic.
//   3. A same-origin element is NEVER routed through a suspended WebAudio
//      context (createMediaElementSource on a non-running graph advances
//      currentTime while emitting silence).
//   4. A remote stream that fails falls back to a GUARANTEED bundled local
//      clip on the next rung (not another external CDN).
//   5. Explicit music/song presses keep playing under the default-OFF
//      background-sound switch and remain audible (never muted) under speech
//      ducking.
//
// This file pins the catalogue truth on disk, the source contracts, and the
// real audio-element behaviour through a fake WebAudio graph + <audio>.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMO_PHASE_BUTTONS, demoPhasePrompt, type DemoPhaseId } from '../lib/demo-phase';
import { PERFORMANCE_CLIPS, pickPerformanceClip } from '../lib/performance-clips';
import { MUSIC_RAIL_NOTICE_MS, reduceMusicRailNotice } from '../lib/music-rail-notice';
import { musicRailEntries, musicRailPlaybackFor } from '../lib/music-rail-catalog';
import { nextMusicAskSeed, nextSongPick, resetMusicAskRotation, resolveMusicAsk } from '../lib/music-ask';
import { phaseVariantCount } from '../lib/phase-rotation';
import { resolveFreshLibraryPerformance } from '../lib/music';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(WEB, rel), 'utf8');

const localAssetPath = (file: string): string => path.join(WEB, 'public', file.replace(/^\//, ''));
const localAssetExists = (file: string): boolean => {
  if (!file.startsWith('/audio/')) return false;
  try {
    return fs.statSync(localAssetPath(file)).size > 1_000;
  } catch {
    return false;
  }
};

// ---- fake WebAudio ---------------------------------------------------------

class FakeParam {
  value = 0;
  setValueAtTime(v: number): this { this.value = v; return this; }
  linearRampToValueAtTime(v: number): this { this.value = v; return this; }
  exponentialRampToValueAtTime(v: number): this { this.value = Math.max(v, 0.0001); return this; }
  cancelScheduledValues(): this { return this; }
}

class FakeNode {
  gain = new FakeParam();
  frequency = new FakeParam();
  detune = new FakeParam();
  Q = new FakeParam();
  type = 'sine';
  fftSize = 256;
  frequencyBinCount = 128;
  buffer: unknown = null;
  loop = false;
  connect(n: unknown): unknown { return n; }
  disconnect(): void { /* noop */ }
  start(): void { /* scheduled */ }
  stop(): void { /* scheduled */ }
  getByteFrequencyData(bins: Uint8Array): void { bins.fill(0); }
  getByteTimeDomainData(bins: Uint8Array): void { bins.fill(128); }
}

class FakeAudioContext {
  static mediaElementSources = 0;
  static resumePending = false;
  state: AudioContextState = 'suspended';
  sampleRate = 44100;
  currentTime = 0;
  destination = new FakeNode();
  createGain(): FakeNode { return new FakeNode(); }
  createOscillator(): FakeNode { return new FakeNode(); }
  createBiquadFilter(): FakeNode { return new FakeNode(); }
  createBufferSource(): FakeNode { return new FakeNode(); }
  createAnalyser(): FakeNode { return new FakeNode(); }
  createMediaElementSource(): FakeNode {
    FakeAudioContext.mediaElementSources += 1;
    return new FakeNode();
  }
  createBuffer(_channels: number, length: number): unknown {
    return { sampleRate: 44100, getChannelData: () => new Float32Array(Math.max(1, length)) };
  }
  resume(): Promise<void> {
    if (FakeAudioContext.resumePending) return new Promise<void>(() => { /* stays pending */ });
    return Promise.resolve();
  }
  suspend(): Promise<void> { return Promise.resolve(); }
  close(): Promise<void> { this.state = 'closed'; return Promise.resolve(); }
  decodeAudioData(): Promise<unknown> { return Promise.resolve({ duration: 1 }); }
}

// ---- fake media element ----------------------------------------------------

class FakeAudio {
  static instances: FakeAudio[] = [];
  /** Emulates a hotlink-blocked remote stream (every play attempt rejects). */
  static failStream = false;
  static failCode = 4;
  src = '';
  volume = 1;
  muted = false;
  paused = true;
  loop = false;
  currentTime = 0;
  duration = 1;
  crossOrigin: string | null = null;
  error: { code: number } | null = null;
  dataset: Record<string, string> = {};
  private listeners = new Map<string, Set<(e?: unknown) => void>>();
  constructor() { FakeAudio.instances.push(this); }
  addEventListener(type: string, fn: (e?: unknown) => void): void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(fn);
  }
  removeEventListener(type: string, fn: (e?: unknown) => void): void {
    this.listeners.get(type)?.delete(fn);
  }
  dispatch(type: string): void {
    for (const fn of this.listeners.get(type) ?? []) fn();
  }
  removeAttribute(name: string): void {
    if (name === 'src') this.src = '';
  }
  load(): void { /* reset pipeline stub */ }
  play(): Promise<void> {
    if (FakeAudio.failStream && /^https?:\/\//.test(this.src)) {
      this.error = { code: FakeAudio.failCode };
      this.paused = true;
      return Promise.reject(new DOMException('no supported source', 'NotSupportedError'));
    }
    this.paused = false;
    this.currentTime = Math.max(this.currentTime, 0.5);
    this.dispatch('playing');
    return Promise.resolve();
  }
  pause(): void { this.paused = true; }
}

// ---- harness ---------------------------------------------------------------

type Installed = { restore: () => void; events: Array<{ type: string; detail: unknown }> };

function installBrowser(userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'): Installed {
  const g = globalThis as Record<string, unknown> & {
    window?: unknown; localStorage?: unknown; Audio?: unknown; navigator?: unknown;
  };
  const prevWindow = g.window;
  const prevLs = g.localStorage;
  const prevAudio = g.Audio;
  const prevNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevCustomEvent = (globalThis as { CustomEvent?: unknown }).CustomEvent;

  const storage = new Map<string, string>();
  // Deliberately leave `amoji.bgm-mute.v2` unset: background sound is OFF by
  // default since J-195 and explicit music/song presses must still be audible.
  const ls = {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => { storage.set(k, String(v)); },
    removeItem: (k: string) => { storage.delete(k); },
    clear: () => storage.clear(),
    key: (i: number) => Array.from(storage.keys())[i] ?? null,
    get length() { return storage.size; },
  } as unknown as Storage;

  const events: Array<{ type: string; detail: unknown }> = [];
  const listeners = new Map<string, Set<(e: { type: string; detail?: unknown }) => void>>();
  const win = {
    localStorage: ls,
    AudioContext: FakeAudioContext,
    location: { href: 'http://localhost/', origin: 'http://localhost' },
    addEventListener: (type: string, fn: (e: { type: string; detail?: unknown }) => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener: (type: string, fn: (e: { type: string; detail?: unknown }) => void) => {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent: (e: { type: string; detail?: unknown }) => {
      events.push({ type: e.type, detail: e.detail });
      for (const fn of listeners.get(e.type) ?? []) fn(e);
      return true;
    },
  };

  g.window = win;
  g.localStorage = ls;
  g.Audio = FakeAudio;
  Object.defineProperty(globalThis, 'navigator', {
    value: { userAgent, maxTouchPoints: /iPhone|iPad|iPod/.test(userAgent) ? 5 : 0 },
    configurable: true,
    writable: true,
  });
  FakeAudio.instances = [];
  FakeAudio.failStream = false;
  FakeAudio.failCode = 4;
  FakeAudioContext.mediaElementSources = 0;
  FakeAudioContext.resumePending = false;
  if (prevCustomEvent === undefined) {
    class MiniCustomEvent<T> {
      type: string;
      detail: T;
      constructor(type: string, init?: { detail?: T }) {
        this.type = type;
        this.detail = init?.detail as T;
      }
    }
    (globalThis as { CustomEvent?: unknown }).CustomEvent = MiniCustomEvent;
  }

  return {
    events,
    restore: () => {
      g.window = prevWindow;
      g.localStorage = prevLs;
      g.Audio = prevAudio;
      if (prevNavigator) Object.defineProperty(globalThis, 'navigator', prevNavigator);
      else delete g.navigator;
      if (prevCustomEvent === undefined) delete (globalThis as { CustomEvent?: unknown }).CustomEvent;
      else (globalThis as { CustomEvent?: unknown }).CustomEvent = prevCustomEvent;
    },
  };
}

const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';

async function loadEngines() {
  vi.resetModules();
  const music = await import('../lib/music');
  const bgmDuck = await import('../lib/bgm-duck');
  const backgroundSound = await import('../lib/background-sound');
  return { music, bgmDuck, backgroundSound };
}

const flush = () => new Promise<void>((r) => setTimeout(r, 0));

let browser: Installed | null = null;
let engines: Awaited<ReturnType<typeof loadEngines>> | null = null;

beforeEach(async () => {
  browser = installBrowser();
  engines = await loadEngines();
});

afterEach(() => {
  try { engines?.music.endPerformanceMusic(); } catch { /* ignore */ }
  try { engines?.bgmDuck.resetBgmDuckForTests(); } catch { /* ignore */ }
  browser?.restore();
  browser = null;
  engines = null;
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// 1. Catalogue truth: every music / song entry resolves to real audio on disk
// ---------------------------------------------------------------------------

describe('every catalogue music / song source is real', () => {
  it('every PERFORMANCE_CLIPS asset exists in public/audio and is non-trivial', () => {
    expect(PERFORMANCE_CLIPS.length).toBeGreaterThan(20);
    for (const clip of PERFORMANCE_CLIPS) {
      expect(clip.file.startsWith('/audio/'), `${clip.id} is not a bundled asset: ${clip.file}`).toBe(true);
      expect(localAssetExists(clip.file), `${clip.id}: missing/empty ${clip.file}`).toBe(true);
    }
  });

  it('every numbered music-rail row maps to an existing clip file or the current Mixkit path', () => {
    const entries = musicRailEntries();
    expect(entries.length).toBeGreaterThanOrEqual(10);
    for (const entry of entries) {
      const playback = musicRailPlaybackFor(entry);
      if (playback.mode === 'clip') {
        const clip = PERFORMANCE_CLIPS.find((c) => c.id === playback.clipId);
        expect(clip, `${entry.id} -> unknown clip ${playback.clipId}`).toBeTruthy();
        expect(localAssetExists(clip!.file), `${entry.id}: missing ${clip!.file}`).toBe(true);
      } else if (playback.mode === 'stream') {
        expect(playback.url).toMatch(/^https:\/\/assets\.mixkit\.co\/music\/\d+\/\d+\.mp3$/);
        expect(playback.url).not.toContain('/preview/');
      } else {
        expect(entry.kind).toBe('dance');
      }
    }
  });

  it('every demo music/song chip prompt resolves to a playable track (local or verified stream + local fallback)', () => {
    const chipIds: DemoPhaseId[] = ['music', 'listenMusic', 'listenSong', 'singSong'];
    const present = new Set<string>(DEMO_PHASE_BUTTONS.map((b) => b.id));
    for (const id of chipIds) expect(present.has(id), `${id} chip missing`).toBe(true);
    const localBed = pickPerformanceClip({ kind: 'dance', bed: true, n: 0 });
    expect(localAssetExists(localBed.file), `bundled bed fallback missing: ${localBed.file}`).toBe(true);
    for (const id of chipIds) {
      for (const lang of ['yue', 'zh', 'ja', 'en'] as const) {
        resetMusicAskRotation();
        const count = phaseVariantCount(id, lang);
        for (let i = 0; i < Math.min(count, 4); i += 1) {
          const prompt = demoPhasePrompt(id, lang, i);
          const ask = resolveMusicAsk(prompt);
          expect(ask.mode, `${id}:${lang} ${prompt}`).toBe('random');
          if (ask.kind === 'song') {
            const pick = nextSongPick({ gender: 'female', previousId: null, seed: 0 });
            expect(pick?.clipId, `${id}:${lang} no song pick`).toBeTruthy();
            const clip = PERFORMANCE_CLIPS.find((c) => c.id === pick!.clipId);
            expect(clip, `${id}:${lang} unknown song ${pick!.clipId}`).toBeTruthy();
            expect(localAssetExists(clip!.file)).toBe(true);
          } else {
            const seed = nextMusicAskSeed(ask.kind);
            const fresh = resolveFreshLibraryPerformance({
              kind: 'dance',
              lang,
              gender: 'female',
              n: seed,
              ms: 18_000,
              bed: ask.kind === 'music',
              style: ask.style,
              listenFocus: ask.kind === 'music',
            }, []);
            const file = fresh.clip.file;
            if (/^https?:/.test(file)) {
              // Remote stream must be a real catalogue URL (current Mixkit
              // path or curated Jamendo stream), and a local bundled bed must
              // exist as the guaranteed fallback rung.
              expect(file).toMatch(
                /^https:\/\/(assets\.mixkit\.co\/music\/\d+\/\d+\.mp3|prod-\d+\.storage\.jamendo\.com\/\?trackid=\d+&format=mp3\d*)$/,
              );
              expect(localAssetExists(localBed.file)).toBe(true);
            } else {
              expect(localAssetExists(file), `${id}:${lang} missing ${file}`).toBe(true);
            }
          }
        }
      }
    }
  });

  it('multiple song picks rotate without replaying the same recording', () => {
    resetMusicAskRotation();
    let previous: string | null = null;
    const seen: string[] = [];
    for (let i = 0; i < 6; i += 1) {
      const pick = nextSongPick({ gender: 'male', previousId: previous, seed: i });
      expect(pick?.clipId).toBeTruthy();
      expect(pick!.clipId).not.toBe(previous);
      previous = pick!.clipId!;
      seen.push(previous);
      const clip = PERFORMANCE_CLIPS.find((c) => c.id === previous);
      expect(clip, `unknown rotated clip ${previous}`).toBeTruthy();
      expect(localAssetExists(clip!.file), `song rotation picked missing ${clip!.file}`).toBe(true);
    }
    expect(seen.length).toBe(6);
    expect(new Set(seen).size).toBeGreaterThanOrEqual(2);
  });
});

// ---------------------------------------------------------------------------
// 2. Source contract: every user-triggered music / song ask is gesture-immediate
// ---------------------------------------------------------------------------

describe('ChatPanel starts every music/song button inside the user gesture', () => {
  const panel = read('components/ChatPanel.tsx');

  it('demo phase chips (listenMusic / listenSong / singSong / music) pass immediate: true', () => {
    const start = panel.indexOf("if (id === 'listenMusic' || id === 'listenSong' || id === 'singSong')");
    expect(start).toBeGreaterThan(-1);
    const block = panel.slice(start, panel.indexOf("if (id === 'story')", start));
    expect(block.length).toBeGreaterThan(500);
    expect(block).toContain('immediate: true, textIntro: true');
    expect(block).toMatch(/clipId: songPick\.clipId[\s\S]{0,160}immediate: true, textIntro: true/);
    expect(block).toMatch(/listenFocus: true, immediate: true, textIntro: true/);
    expect(block).toMatch(/:\s*\{\s*immediate: true, textIntro: true\s*\}/);
  });

  it('music pick chips and the typed music/song fast-path pass immediate: true', () => {
    const pick = panel.slice(panel.indexOf('const playMusicPick ='), panel.indexOf('const performDanceMove'));
    expect(pick).toContain('clipId: option.clipId');
    expect(pick).toMatch(/immediate: true,\s*textIntro: true/);

    const typedStart = panel.indexOf("const songPick = ask.kind === 'song'");
    const typed = panel.slice(
      typedStart,
      panel.indexOf('pendingOfferRef.current && SHOWCASE_YES_RE.test(text)', typedStart),
    );
    expect(typedStart).toBeGreaterThan(-1);
    expect(typed.length).toBeGreaterThan(400);
    expect(typed).toContain('immediate: true, textIntro: true');
    expect(typed).toMatch(/listenFocus: true, immediate: true, textIntro: true/);
    expect(typed).toMatch(/:\s*\{\s*immediate: true, textIntro: true\s*\}/);
  });

  it('typed sing/dance asks and "yes" showcase starts start audio in the same turn', () => {
    const perf = panel.slice(
      panel.indexOf('const performanceShowTurn ='),
      panel.indexOf('setThinkingPose(true);', panel.indexOf('const performanceShowTurn =')),
    );
    expect(perf).toContain('{ immediate: true, textIntro: true }');

    const showcase = panel.slice(
      panel.indexOf("if (kind === 'music') {"),
      panel.indexOf('pendingOfferRef.current = null; // any other answer'),
    );
    expect(showcase).toContain('immediate: true, textIntro: true');
  });

  it('the immediate branch plays synchronously and never speaks the intro before it', () => {
    const begin = panel.slice(panel.indexOf('const beginShow ='), panel.indexOf('const playMusicPick'));
    const immediate = begin.slice(begin.indexOf('if (pick?.immediate)'));
    const beforeSayLocal = immediate.slice(0, immediate.indexOf('sayLocal(intro'));
    expect(beforeSayLocal).toContain('startBed();');
    expect(beforeSayLocal).not.toContain('sayLocal(');
    expect(beforeSayLocal).not.toContain('whenSpeechIdle(startBed)');
    // Text-only row for chip/pick asks (no TTS over the bed).
    expect(beforeSayLocal).toContain('if (pick.textIntro)');
    expect(beforeSayLocal).toContain('setHistory(');
    // The announced path remains for non-button content replies.
    expect(begin).toContain('sayLocal(intro');
    expect(begin).toContain('whenSpeechIdle(startBed)');
  });
});

describe('music.ts tap-to-sound model (source contract)', () => {
  const music = read('lib/music.ts');

  it('Apple touch plays local clips through the native element synchronously', () => {
    const playClip = music.slice(music.indexOf('async function playClip('), music.indexOf('function streamDanceClip'));
    const appleAt = playClip.indexOf('if (isAppleTouchDevice())');
    const resumeAt = playClip.indexOf('await ac.resume();');
    expect(appleAt).toBeGreaterThan(-1);
    expect(resumeAt).toBeGreaterThan(appleAt);
    const appleBranch = playClip.slice(appleAt, playClip.indexOf('const ac = createDefaultAudioContext()', appleAt));
    expect(appleBranch).toContain('playClipElement(url, token, characterId, { crossOrigin: null, analysable: false }, startAtSec)');
    expect(appleBranch).not.toContain('await');
  });

  it('never wires a same-origin element into a suspended/interrupted WebAudio graph', () => {
    const arm = music.slice(music.indexOf('function armClipFromElement'), music.indexOf('/** Routing decision for one streamed bed'));
    expect(arm).toContain('if (isAppleTouchDevice())');
    expect(arm).toContain("ac.state !== 'running'");
    const guardAt = arm.indexOf("ac.state !== 'running'");
    const tapAt = arm.indexOf('ac.createMediaElementSource(audio)');
    expect(guardAt).toBeGreaterThan(-1);
    expect(tapAt).toBeGreaterThan(guardAt);
  });

  it('a failed external stream falls back to the bundled local clip first', () => {
    const fallback = music.slice(music.indexOf('function startRealBedFallback'), music.indexOf('function releaseMediaElement'));
    const localFirst = fallback.indexOf('!isSameOriginUrl(failed.url)');
    const localPick = fallback.indexOf('pickPerformanceClip({ kind, characterId, bed: kind === \'dance\', n: 0 })');
    const curated = fallback.indexOf('curatedTrackForStyle');
    expect(localFirst).toBeGreaterThan(-1);
    expect(localPick).toBeGreaterThan(localFirst);
    // The guaranteed local bed is chosen before another external CDN.
    expect(curated).toBeGreaterThan(localPick);
    expect(fallback).toContain('bedHostDead(bed.file)');
  });

  it('halt releases the element without assigning "" (which fetched the HTML shell)', () => {
    const release = music.slice(music.indexOf('function releaseMediaElement'), music.indexOf('function haltClip'));
    expect(release).toContain("removeAttribute('src')");
    expect(release).toContain('load()');
    const halt = music.slice(music.indexOf('function haltClip'), music.indexOf('function isSameOriginUrl'));
    expect(halt).toContain('releaseMediaElement(el)');
    expect(halt).not.toContain("el.src = ''");
  });

  it('J-227 notice lifetime stays short and non-blocking', () => {
    expect(MUSIC_RAIL_NOTICE_MS).toBeGreaterThan(0);
    expect(MUSIC_RAIL_NOTICE_MS).toBeLessThanOrEqual(4_500);
    const shown = reduceMusicRailNotice(null, { type: 'show', text: 'fallback', now: 10 });
    expect(reduceMusicRailNotice(shown, { type: 'expire', now: 10 + MUSIC_RAIL_NOTICE_MS })).toBeNull();
    const rail = read('components/ChatMusicRail.tsx');
    expect(rail).not.toContain('bottom-[calc(100%+4px)]');
    expect(rail).toContain('pointer-events-none');
  });
});

// ---------------------------------------------------------------------------
// 3. Runtime: the element path is audible on Apple touch, after mic/talk, and
//    falls back to local audio when a stream fails.
// ---------------------------------------------------------------------------

describe('tap-to-sound runtime (fake media element, real music.ts)', () => {
  it('iPhone fresh load: a song press calls native play() synchronously with no fetch/decode and no WebAudio tap', async () => {
    browser?.restore();
    browser = installBrowser(IPHONE_UA);
    engines = await loadEngines();
    FakeAudioContext.resumePending = true; // simulate iOS suspend/resume stall under play-and-record
    const fetchSpy = vi.fn(() => { throw new Error('ios path must not fetch before play'); });
    const prevFetch = globalThis.fetch;
    (globalThis as unknown as { fetch?: unknown }).fetch = fetchSpy;
    try {
      const clip = pickPerformanceClip({
        kind: 'song',
        gender: 'female',
        characterId: 'default',
        lang: 'yue',
        n: 0,
      });
      expect(localAssetExists(clip.file)).toBe(true);
      engines!.music.startLibraryPerformance({
        kind: 'song',
        lang: 'yue',
        gender: 'female',
        characterId: 'default',
        n: 0,
        ms: 18_000,
        clipId: clip.id,
        listenFocus: true,
      });
      // Synchronous, before any microtask/timer: the element must already be playing.
      expect(FakeAudio.instances.length).toBe(1);
      const el = FakeAudio.instances[0]!;
      expect(el.src).toBe(clip.file);
      expect(el.paused, 'iPhone tap did not start playback synchronously').toBe(false);
      expect(el.muted).toBe(false);
      expect(el.volume).toBeGreaterThan(0.1);
      expect(el.dataset.amojiAudio).toBe('1');
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(FakeAudioContext.mediaElementSources, 'element was tapped into a suspended context')
        .toBe(0);

      // Speech ducking only lowers the level; it must never mute or pause the bed.
      await flush();
      const baseVolume = el.volume;
      engines!.bgmDuck.requestBgmDuck();
      expect(el.paused).toBe(false);
      expect(el.muted).toBe(false);
      expect(el.volume).toBeLessThan(baseVolume);
      expect(el.volume).toBeGreaterThan(0.02);
      engines!.bgmDuck.releaseBgmDuck();
      expect(el.volume).toBeGreaterThan(0.1);
      expect(el.muted).toBe(false);
    } finally {
      (globalThis as unknown as { fetch?: unknown }).fetch = prevFetch;
    }
  });

  it('desktop with a suspended AudioContext still plays locally and never taps the element', async () => {
    const clip = PERFORMANCE_CLIPS.find((c) => c.id === 'bed-jay-pop')
      ?? pickPerformanceClip({ kind: 'dance', bed: true, n: 0 });
    expect(localAssetExists(clip.file)).toBe(true);
    // Background sound is OFF by default (no localStorage opt-in) — an
    // explicit music press must still sound.
    expect(engines!.backgroundSound.isBackgroundSoundMuted()).toBe(true);
    engines!.music.startLibraryPerformance({
      kind: 'dance',
      lang: 'yue',
      gender: 'female',
      characterId: 'default',
      n: 0,
      ms: 18_000,
      clipId: clip.id,
      listenFocus: true,
    });
    await flush();
    const el = FakeAudio.instances.at(-1)!;
    expect(el.src).toBe(clip.file);
    expect(el.paused).toBe(false);
    expect(el.muted).toBe(false);
    expect(el.volume).toBeGreaterThan(0.1);
    expect(FakeAudioContext.mediaElementSources).toBe(0);
  });

  it('a hotlink-blocked stream falls back to a bundled local clip that actually plays', async () => {
    const listen = musicRailEntries().find((e) => e.kind === 'listen')!;
    const playback = musicRailPlaybackFor(listen);
    expect(playback.mode).toBe('stream');
    const streamId = playback.mode === 'stream' ? playback.streamId : '';
    FakeAudio.failStream = true;
    engines!.music.startLibraryPerformance({
      kind: 'dance',
      lang: 'yue',
      gender: 'female',
      characterId: 'default',
      n: 0,
      ms: 18_000,
      streamId,
      listenFocus: true,
    });
    for (let i = 0; i < 8; i += 1) await flush();
    const events = browser!.events.filter((e) => e.type === engines!.music.MUSIC_BED_UNAVAILABLE_EVENT);
    expect(events.length).toBeGreaterThan(0);
    const detail = events[0]!.detail as { reason: string; url?: string; fallbackTitle?: string };
    expect(detail.reason).toBe('src-error');
    expect(detail.fallbackTitle).toBeTruthy();
    const el = FakeAudio.instances.at(-1)!;
    expect(el.paused, 'the fallback bed never started playing').toBe(false);
    expect(el.muted).toBe(false);
    expect(el.volume).toBeGreaterThan(0.1);
    expect(el.src.startsWith('/audio/'), `fallback was not local: ${el.src}`).toBe(true);
    expect(localAssetExists(el.src), `fallback file missing on disk: ${el.src}`).toBe(true);
  });

  it('iPhone hotlink-blocked stream retargets the SAME unlocked element to bundled audio', async () => {
    browser?.restore();
    browser = installBrowser(IPHONE_UA);
    engines = await loadEngines();
    const listen = musicRailEntries().find((e) => e.kind === 'listen')!;
    const playback = musicRailPlaybackFor(listen);
    expect(playback.mode).toBe('stream');
    const streamId = playback.mode === 'stream' ? playback.streamId : '';
    FakeAudio.failStream = true;
    engines!.music.startLibraryPerformance({
      kind: 'dance',
      lang: 'yue',
      gender: 'female',
      characterId: 'default',
      n: 0,
      ms: 18_000,
      streamId,
      listenFocus: true,
    });
    // The first element was created and play()'d inside the tap.
    expect(FakeAudio.instances.length).toBe(1);
    const el = FakeAudio.instances[0]!;
    expect(el.src.startsWith('https://')).toBe(true);
    for (let i = 0; i < 8; i += 1) await flush();
    // Fallback must reuse that element (a new one would be outside the gesture).
    expect(FakeAudio.instances.length).toBe(1);
    expect(el.src.startsWith('/audio/'), `Apple fallback was not local: ${el.src}`).toBe(true);
    expect(localAssetExists(el.src)).toBe(true);
    expect(el.paused, 'the retargeted element never played').toBe(false);
    expect(el.muted).toBe(false);
    expect(el.volume).toBeGreaterThan(0.1);
  });

  it('every rail row press reaches a playing element (sing + listen), one per tap', async () => {
    const entries = musicRailEntries().filter((e) => e.kind === 'sing' || e.kind === 'listen');
    for (const entry of entries) {
      const playback = musicRailPlaybackFor(entry);
      const before = FakeAudio.instances.length;
      engines!.music.startLibraryPerformance({
        kind: entry.kind === 'sing' ? 'song' : 'dance',
        lang: 'en',
        gender: 'female',
        characterId: 'default',
        n: entry.n,
        ms: 18_000,
        clipId: playback.mode === 'clip' ? playback.clipId : undefined,
        streamId: playback.mode === 'stream' ? playback.streamId : undefined,
        listenFocus: entry.kind === 'listen',
      });
      await flush();
      const el = FakeAudio.instances.at(-1)!;
      expect(FakeAudio.instances.length, `${entry.id} created no element`).toBeGreaterThan(before);
      expect(el.paused, `${entry.id} did not start`).toBe(false);
      if (playback.mode === 'clip') {
        const clip = PERFORMANCE_CLIPS.find((c) => c.id === playback.clipId)!;
        expect(el.src).toBe(clip.file);
      } else if (playback.mode === 'stream') {
        expect(el.src).toBe(playback.url);
      }
    }
  });
});
