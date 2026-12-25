// BGM loudness balance + real speech duck (owner 2026-11-29: "BGM too loud,
// make it less loud." — a repeat, so this is a level/balance contract, not a
// missing mute switch).
//
// Contract under test:
//   • the default bed sits at or below −24 dB under her voice at idle;
//   • while she speaks the bed drops a further −15 dB and STAYS down for the
//     whole utterance (clause gaps included), then returns smoothly;
//   • Settings → Background sound mute still yields exactly 0;
//   • the band, the piano, the clip beds and the ambient scene all obey the
//     same shared contract (lib/bgm-mix.ts / lib/bgm-duck.ts) — no path keeps
//     a stray hardcoded gain;
//   • a BGM <audio> element is never reset to the dialogue level by the
//     tab-return / master-unmute restore helpers.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLIP_BASE_GAIN, performanceGain } from '../lib/performance-clips';
import {
  BGM_DUCK_DB,
  BGM_DUCK_FACTOR,
  BGM_IDLE_TRIM,
  BGM_TARGET_IDLE_UNDER_VOICE_DB,
  BGM_TARGET_SPEAKING_UNDER_VOICE_DB,
  bgmDb,
  bgmGain,
} from '../lib/bgm-mix';
import { applyPlaybackVolume } from '../lib/playback-volume';

/** Her spoken level at the default 80 step (lib/playback-volume.ts). */
const VOICE_DEFAULT = 0.8;

// ---- fake WebAudio (same shape as mute-background-sound.test.ts) -----------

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
  connections: unknown[] = [];
  connect(n: unknown): unknown { this.connections.push(n); return n; }
  disconnect(): void { this.connections = []; }
  start(): void { /* scheduled */ }
  stop(): void { /* scheduled */ }
  getByteFrequencyData(bins: Uint8Array): void { bins.fill(0); }
  getByteTimeDomainData(bins: Uint8Array): void { bins.fill(128); }
}

class FakeAudioContext {
  // Suspended → the library bed takes the HTMLAudioElement path (no fetch).
  state: AudioContextState = 'suspended';
  sampleRate = 44100;
  currentTime = 0;
  destination = new FakeNode();
  createGain(): FakeNode { return new FakeNode(); }
  createOscillator(): FakeNode { return new FakeNode(); }
  createBiquadFilter(): FakeNode { return new FakeNode(); }
  createBufferSource(): FakeNode { return new FakeNode(); }
  createAnalyser(): FakeNode { return new FakeNode(); }
  createMediaElementSource(): FakeNode { return new FakeNode(); }
  createBuffer(_channels: number, length: number): unknown {
    const data = new Float32Array(Math.max(1, length));
    return { sampleRate: 44100, getChannelData: () => data };
  }
  resume(): Promise<void> { return Promise.resolve(); }
  suspend(): Promise<void> { return Promise.resolve(); }
  close(): Promise<void> { this.state = 'closed'; return Promise.resolve(); }
  decodeAudioData(): Promise<unknown> { return Promise.resolve({ duration: 1 }); }
}

class FakeAudio {
  static instances: FakeAudio[] = [];
  src = '';
  volume = 1;
  muted = false;
  paused = true;
  loop = false;
  currentTime = 0;
  duration = 1;
  ended = false;
  dataset: Record<string, string> = {};
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onplay: (() => void) | null = null;
  private listeners = new Map<string, Set<(e?: unknown) => void>>();
  constructor(url?: string) {
    this.src = url ?? '';
    FakeAudio.instances.push(this);
  }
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
  play(): Promise<void> {
    this.paused = false;
    this.currentTime = Math.max(this.currentTime, 0.5);
    try { this.onplay?.(); } catch { /* ignore */ }
    this.dispatch('playing');
    return Promise.resolve();
  }
  pause(): void { this.paused = true; }
}

type Installed = { restore: () => void; storage: Map<string, string> };

function installBrowser(): Installed {
  const g = globalThis as Record<string, unknown> & {
    window?: unknown; localStorage?: unknown; Audio?: unknown;
  };
  const prevWindow = g.window;
  const prevLs = g.localStorage;
  const prevAudio = g.Audio;
  const prevCustomEvent = (globalThis as { CustomEvent?: unknown }).CustomEvent;

  const storage = new Map<string, string>();
  // Opt in to background sound: it is OFF by default (owner 2026-12-21).
  // The opt-in plays at the same stored levels these balance contracts test.
  storage.set('amoji.bgm-mute.v2', 'off');
  const ls = {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => { storage.set(k, String(v)); },
    removeItem: (k: string) => { storage.delete(k); },
    clear: () => storage.clear(),
    key: (i: number) => Array.from(storage.keys())[i] ?? null,
    get length() { return storage.size; },
  } as unknown as Storage;

  const listeners = new Map<string, Set<(e: unknown) => void>>();
  const win = {
    localStorage: ls,
    AudioContext: FakeAudioContext,
    location: { href: 'http://localhost/' },
    addEventListener: (type: string, fn: (e: unknown) => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener: (type: string, fn: (e: unknown) => void) => {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent: (e: { type: string }) => {
      for (const fn of listeners.get(e.type) ?? []) fn(e);
      return true;
    },
  };

  g.window = win;
  g.localStorage = ls;
  g.Audio = FakeAudio;
  FakeAudio.instances = [];
  if (typeof (globalThis as { CustomEvent?: unknown }).CustomEvent === 'undefined') {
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
    storage,
    restore: () => {
      g.window = prevWindow;
      g.localStorage = prevLs;
      g.Audio = prevAudio;
      if (prevCustomEvent === undefined) delete (globalThis as { CustomEvent?: unknown }).CustomEvent;
      else (globalThis as { CustomEvent?: unknown }).CustomEvent = prevCustomEvent;
    },
  };
}

// Fake timers are installed for every case, so a real setTimeout would never
// fire. Advance the mocked clock by a microtask turn instead.
const flush = async (): Promise<void> => {
  await vi.advanceTimersByTimeAsync(1);
};

async function loadEngines() {
  vi.resetModules();
  return {
    bg: await import('../lib/background-sound'),
    music: await import('../lib/music'),
    sfx: await import('../lib/sfx'),
    speech: await import('../lib/speech'),
  };
}

type Engines = Awaited<ReturnType<typeof loadEngines>>;
let browser: Installed | null = null;
let engines: Engines | null = null;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-29T12:00:00Z'));
  browser = installBrowser();
});

/**
 * A fresh module graph bound to the current fake window — the mute/duck
 * CustomEvent listeners register at import time, so each engine test needs
 * its own graph. Pure-contract tests skip this (module load is the expensive
 * part of a 5 s vitest timeout).
 */
async function enginesForTest(): Promise<Engines> {
  engines = await loadEngines();
  return engines;
}

afterEach(() => {
  try {
    engines?.music.endPerformanceMusic();
    engines?.music.stopPiano();
    engines?.sfx.ambientStop();
    engines?.speech.endLipSync();
  } catch { /* ignore */ }
  browser?.restore();
  browser = null;
  engines = null;
  vi.useRealTimers();
});

describe('BGM default level vs her voice', () => {
  it('the loudest idle bed is at least 24 dB under speech at the default step', () => {
    const bed = bgmGain(CLIP_BASE_GAIN.dance, 0.8, 'bgmVol');
    // −24.4 dB actual; the asserted contract is "at or below −24 dB".
    expect(bgmDb(bed / VOICE_DEFAULT)).toBeLessThanOrEqual(BGM_TARGET_IDLE_UNDER_VOICE_DB);
    expect(bed).toBeCloseTo(CLIP_BASE_GAIN.dance * 0.8 * BGM_IDLE_TRIM, 5);
    // Strictly below the pre-fix 0.24 (which was only −10.5 dB under her).
    expect(bed).toBeLessThan(CLIP_BASE_GAIN.dance * 0.8);
  });

  it('a sung performance keeps its idle level (foreground, not a bed)', () => {
    expect(performanceGain({ kind: 'song', volume: 'voiceVol' } as never, 80))
      .toBeCloseTo(CLIP_BASE_GAIN.song * 0.8, 6);
    expect(performanceGain({ kind: 'dance', volume: 'bgmVol' } as never, 80))
      .toBeCloseTo(bgmGain(CLIP_BASE_GAIN.dance, 0.8, 'bgmVol'), 6);
  });

  // Module loads are the slow part of these cases; the 5 s default is a
  // documented flake under CPU contention (see AGENTS.md test note).
  it('live band / piano / clip beds all open at the shared idle level', { timeout: 20_000 }, async () => {
    const { music } = await enginesForTest();
    music.startMusic('juno');
    const themeVol = music.getTheme('juno').volume;
    expect(music.backgroundSoundSnapshot().band).toBeCloseTo(bgmGain(themeVol, 0.8, 'bgmVol'), 6);

    music.startPiano('juno');
    const pianoBase = Math.min(0.4, themeVol * 3.2);
    expect(music.backgroundSoundSnapshot().piano).toBeCloseTo(bgmGain(pianoBase, 0.8, 'bgmVol'), 6);

    music.startLibraryPerformance({ kind: 'dance', lang: 'en', gender: 'female', n: 0, ms: 4000 });
    await flush();
    expect(music.backgroundSoundSnapshot().bedVolume).toBeCloseTo(bgmGain(CLIP_BASE_GAIN.dance, 0.8, 'bgmVol'), 6);
  });
});

describe('speech duck is real, deep and spans the whole utterance', () => {
  it('band ducks by the full shared depth while she speaks and restores after', { timeout: 20_000 }, async () => {
    const { music, speech } = await enginesForTest();
    music.startMusic('juno');
    const themeVol = music.getTheme('juno').volume;
    const idle = bgmGain(themeVol, 0.8, 'bgmVol');
    // Idle means idle: a duck leaked from another case must fail loudly here
    // rather than silently sliding every expectation below.
    expect(music.backgroundSoundSnapshot().duck).toBe(1);
    expect(music.backgroundSoundSnapshot().band).toBeCloseTo(idle, 6);
    expect(bgmDb(idle)).toBeLessThan(0);

    const t0 = Date.now();
    speech.notifySpeaking('Hello there, how are you doing today friend', t0);
    vi.advanceTimersByTime(150);

    const ducked = music.backgroundSoundSnapshot();
    expect(ducked.duck).toBeCloseTo(BGM_DUCK_FACTOR, 6);
    expect(ducked.band).toBeCloseTo(idle * BGM_DUCK_FACTOR, 6);
    expect(bgmDb(ducked.band / idle)).toBeLessThanOrEqual(BGM_DUCK_DB + 0.2);
    // The same bed now sits ≈ −39.4 dB under her voice while she talks.
    expect(bgmDb(ducked.band / VOICE_DEFAULT)).toBeLessThanOrEqual(BGM_TARGET_SPEAKING_UNDER_VOICE_DB);

    // Clause gap: still inside the same utterance, no pump back up.
    vi.advanceTimersByTime(1200);
    expect(music.backgroundSoundSnapshot().duck).toBeCloseTo(BGM_DUCK_FACTOR, 6);

    // Line ends → smooth release, back to the idle bed.
    speech.endLipSync();
    vi.advanceTimersByTime(2500);
    expect(music.backgroundSoundSnapshot().duck).toBe(1);
    expect(music.backgroundSoundSnapshot().band).toBeCloseTo(idle, 6);
  });

  it('a clip bed ducks and restores on the same signal', { timeout: 20_000 }, async () => {
    const { music, speech } = await enginesForTest();
    music.startLibraryPerformance({ kind: 'dance', lang: 'en', gender: 'female', n: 0, ms: 4000 });
    await flush();
    const idle = bgmGain(CLIP_BASE_GAIN.dance, 0.8, 'bgmVol');
    expect(music.backgroundSoundSnapshot().duck).toBe(1);
    expect(music.backgroundSoundSnapshot().bedVolume).toBeCloseTo(idle, 6);

    speech.notifySpeaking('A spoken line over the dance bed', Date.now());
    vi.advanceTimersByTime(150);
    expect(music.backgroundSoundSnapshot().bedVolume).toBeCloseTo(idle * BGM_DUCK_FACTOR, 6);

    speech.endLipSync();
    vi.advanceTimersByTime(2500);
    expect(music.backgroundSoundSnapshot().bedVolume).toBeCloseTo(idle, 6);
  });

  it('the ambient scene bed ducks too (same shared contract)', { timeout: 20_000 }, async () => {
    const { sfx, speech } = await enginesForTest();
    sfx.ambientStart('rain');
    expect(sfx.ambientGainSnapshot()).toBeCloseTo(0.8, 6);

    speech.notifySpeaking('Rain must not cover this line', Date.now());
    vi.advanceTimersByTime(150);
    expect(sfx.ambientGainSnapshot()).toBeCloseTo(0.8 * BGM_DUCK_FACTOR, 6);

    speech.endLipSync();
    vi.advanceTimersByTime(2500);
    expect(sfx.ambientGainSnapshot()).toBeCloseTo(0.8, 6);
  });
});

describe('Settings → Background sound mute keeps working', () => {
  it('OFF is exactly zero even mid-sentence and releases engines; opted-in restart is ducked', { timeout: 20_000 }, async () => {
    const { music, sfx, bg, speech } = await enginesForTest();
    // Order matters: startLibraryPerformance replaces the band/piano, so give
    // it the stage first and then start the other two on top of it.
    music.startLibraryPerformance({ kind: 'dance', lang: 'en', gender: 'female', n: 0, ms: 4000 });
    await flush();
    music.startPiano('juno');
    music.startMusic('juno');
    sfx.ambientStart('rain');
    expect(music.backgroundSoundSnapshot().band).toBeGreaterThan(0);
    expect(music.backgroundSoundSnapshot().piano).toBeGreaterThan(0);

    speech.notifySpeaking('Muted while this line plays', Date.now());
    vi.advanceTimersByTime(150);

    bg.setBackgroundSoundMuted(true);
    const muted = music.backgroundSoundSnapshot();
    // Background band / piano / ambience / BGM slider are muted, but the
    // explicit library song/dance bed is foreground (J-221) and keeps sounding.
    expect(muted.band).toBe(0);
    expect(muted.piano).toBe(0);
    expect(muted.bedVolume).toBeGreaterThan(0);
    expect(music.musicPlaying()).toBe(false);
    expect(music.isLibraryClipAudible()).toBe(true);
    expect(sfx.ambientGainSnapshot()).toBe(0);
    expect(sfx.ambientPlaying()).toBe(false);

    bg.setBackgroundSoundMuted(false);
    // Still speaking → the remembered ambience returns ducked, not at idle.
    expect(sfx.ambientGainSnapshot()).toBeCloseTo(0.8 * BGM_DUCK_FACTOR, 6);
    // A freshly started opted-in bed opens already under the voice.
    music.startMusic('juno');
    expect(music.backgroundSoundSnapshot().band)
      .toBeCloseTo(bgmGain(music.getTheme('juno').volume, 0.8, 'bgmVol') * BGM_DUCK_FACTOR, 6);
  });
});

describe('one shared contract — every BGM path, no stray gain', () => {
  it('the engines route through lib/bgm-mix.ts and lib/bgm-duck.ts', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const web = join(__dirname, '..');
    const read = (p: string) => readFileSync(join(web, p), 'utf8');

    const music = read('lib/music.ts');
    const sfx = read('lib/sfx.ts');
    const clips = read('lib/performance-clips.ts');

    // Every gain write goes through the shared helper…
    expect(music).toContain("from './bgm-mix'");
    expect(music).toContain("from './bgm-duck'");
    expect(sfx).toContain("from './bgm-duck'");
    expect(clips).toContain("from './bgm-mix'");
    expect(clips).toContain('return bgmGain(');
    // …and the old hand-rolled products are gone.
    expect(music).not.toContain("theme.volume * volumeLinear('bgmVol')");
    expect(music).not.toContain('baseBgm * k * on');
    expect(music).not.toContain('basePiano * k * on');
    expect(music).not.toContain('clipBase * stepLinear * duck');
    expect(sfx).not.toContain("volumeLinear('sfxVol') * backgroundSoundOnFactor(),");
    // The duck is no longer a documented no-op.
    expect(music).not.toContain('no auto duck / boost');
    expect(music).toContain('requestBgmDuck()');
  });

  it('a BGM <audio> element keeps its own level through restore helpers', () => {
    // Settings → Background sound owns these elements; writing the dialogue
    // level (0.8) here is what used to make a bed jump to full voice volume
    // after a tab return or a master unmute.
    const bed = new FakeAudio() as unknown as HTMLMediaElement & { dataset: Record<string, string> };
    bed.dataset.amojiBgm = '1';
    bed.volume = 0.132;
    applyPlaybackVolume(bed);
    expect(bed.volume).toBeCloseTo(0.132, 6);

    const speech = new FakeAudio() as unknown as HTMLMediaElement;
    speech.volume = 0;
    applyPlaybackVolume(speech);
    expect(speech.volume).toBeCloseTo(VOICE_DEFAULT, 6);
  });
});

// r2026-11-29.317 — the five step buttons became sliders (20…100). The level
// they produce must reach the mix unchanged: a slider value that quietly
// snapped back to 80 (the old `isVolumeStep` closed set) would look like "the
// slider does nothing" on a phone, and a user gain must never cancel the duck.
describe('the continuous Settings slider feeds the same contract', () => {
  /**
   * The sheet's slider handler writes the prefs key and then applies the level
   * in the same click (SettingsSheet `onLevel`). Both halves matter: the duck
   * poll re-reads the *stored* level on every tick (lib/music.ts
   * `writeBgmGains`), so a value that is only applied — never stored — would be
   * snapped back the moment she speaks. Mirror both halves here.
   */
  const setLevel = (key: 'bgmVol' | 'voiceVol' | 'sfxVol', level: number): void => {
    const ls = (globalThis as { localStorage?: Storage }).localStorage;
    if (!ls) throw new Error('fake localStorage missing');
    const cur = JSON.parse(ls.getItem('amoji.prefs.v1') ?? '{}') as Record<string, unknown>;
    ls.setItem('amoji.prefs.v1', JSON.stringify({ ...cur, [key]: level }));
  };

  it('applyBgmLevel honours any value and the duck still composes on top', { timeout: 20_000 }, async () => {
    const { music, speech } = await enginesForTest();
    music.startMusic('juno');
    const themeVol = music.getTheme('juno').volume;

    setLevel('bgmVol', 73);
    music.applyBgmLevel(73);
    expect(music.backgroundSoundSnapshot().band).toBeCloseTo(bgmGain(themeVol, 0.73, 'bgmVol'), 6);

    speech.notifySpeaking('A line while the BGM slider is being dragged', Date.now());
    vi.advanceTimersByTime(150);
    expect(music.backgroundSoundSnapshot().band)
      .toBeCloseTo(bgmGain(themeVol, 0.73, 'bgmVol') * BGM_DUCK_FACTOR, 6);

    // Dragging again mid-sentence keeps the duck: user gain × duck, never one
    // replacing the other.
    setLevel('bgmVol', 35);
    music.applyBgmLevel(35);
    expect(music.backgroundSoundSnapshot().band)
      .toBeCloseTo(bgmGain(themeVol, 0.35, 'bgmVol') * BGM_DUCK_FACTOR, 6);

    speech.endLipSync();
    vi.advanceTimersByTime(2500);
    expect(music.backgroundSoundSnapshot().band).toBeCloseTo(bgmGain(themeVol, 0.35, 'bgmVol'), 6);

    // The slider floor is 20, so 0 can only arrive corrupt → 80, never silence.
    music.applyBgmLevel(0);
    expect(music.backgroundSoundSnapshot().band).toBeCloseTo(bgmGain(themeVol, 0.8, 'bgmVol'), 6);
  });

  // t-bgmrestore (D3) — this case used to assert `applySfxLevel`, i.e. the old
  // cross-wiring where the ambient scene bed followed the "Sound effects" step.
  // That contract was the defect: the slider the owner reaches for (Background
  // music) did nothing to the scene, and turning the UI dings down killed it.
  // The scene bed now follows `bgmVol`; the SFX step no longer touches it.
  it('the Background-music slider moves the scene bed; the SFX step does not', { timeout: 20_000 }, async () => {
    const { sfx, bg } = await enginesForTest();
    sfx.ambientStart('rain');
    // Unchanged default: both steps default to 80, so the approved bed level
    // (0.8 linear) is exactly what it was before this fix.
    expect(sfx.ambientGainSnapshot()).toBeCloseTo(0.8, 6);

    // A quieter SFX step (the "ding ding" control) must leave the scene alone.
    setLevel('sfxVol', 20);
    expect(sfx.ambientGainSnapshot()).toBeCloseTo(0.8, 6);

    // The Background-music step is what moves it, immediately.
    setLevel('bgmVol', 73);
    sfx.applyAmbientBgmLevel(73);
    expect(sfx.ambientGainSnapshot()).toBeCloseTo(0.73, 6);

    bg.setBackgroundSoundMuted(true);
    expect(sfx.ambientGainSnapshot()).toBe(0);

    // The chosen level survives underneath the mute.
    bg.setBackgroundSoundMuted(false);
    expect(sfx.ambientGainSnapshot()).toBeCloseTo(0.73, 6);

    setLevel('bgmVol', 20);
    sfx.applyAmbientBgmLevel(20);
    expect(sfx.ambientGainSnapshot()).toBeCloseTo(0.2, 6);
  });

  it('applyDialogueLevel moves a sung clip and keeps its duck', { timeout: 20_000 }, async () => {
    const { music, speech } = await enginesForTest();
    setLevel('voiceVol', 80);
    music.startLibraryPerformance({ kind: 'song', lang: 'en', gender: 'female', n: 0, ms: 4000 });
    await flush();
    // A sung performance is foreground (voiceVol): no idle trim, but it ducks.
    const songGain = (level: number, duck = 1) =>
      bgmGain(CLIP_BASE_GAIN.song, level / 100, 'voiceVol', duck);

    expect(music.backgroundSoundSnapshot().bedVolume).toBeCloseTo(songGain(80), 6);
    setLevel('voiceVol', 73);
    music.applyDialogueLevel(73);
    expect(music.backgroundSoundSnapshot().bedVolume).toBeCloseTo(songGain(73), 6);

    speech.notifySpeaking('Singing under a spoken line', Date.now());
    vi.advanceTimersByTime(150);
    expect(music.backgroundSoundSnapshot().bedVolume).toBeCloseTo(songGain(73, BGM_DUCK_FACTOR), 6);

    speech.endLipSync();
    vi.advanceTimersByTime(2500);
    music.applyDialogueLevel(0);
    expect(music.backgroundSoundSnapshot().bedVolume).toBeCloseTo(songGain(80), 6);
  });
});
