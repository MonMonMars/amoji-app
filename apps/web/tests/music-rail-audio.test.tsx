// Owner 2026-12-08, verbatim: "the music button, I saw them , but no music or
// song playing after pressed on these button".
//
// This file is the regression fence for that report. It asserts the thing the
// owner measured (does a tap reach a real audio source?) rather than the shape
// of the component tree:
//
//   1. a SING row starts THAT row's sung file, inside the tap, at a level a
//      person can hear — not a 8–12 s intro-then-silence;
//   2. a LISTEN row starts its own Mixkit track from the current CDN path
//      (/music/<id>/<id>.mp3 — Mixkit's old /music/preview/... paths answer
//      403) at foreground level — the old background trim left it at
//      0.048 ≈ −26 dBFS, which reads as "no music";
//   3. a row the player cannot start reports `amoji:music-bed-unavailable`,
//      which the rail turns into visible text — never a silent button;
//   4. a DANCE row is motion-only by design, and the rail SAYS so on the chip
//      and in the picker instead of looking like a dead song.
//
// The audio layer is faked (WebAudio graph + <audio>), not the DOM, so the
// assertions are about real gain writes and real src values.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ChatMusicRail from '../components/ChatMusicRail';
import {
  musicRailEntries,
  musicRailEntryIsSilent,
  musicRailPlaybackFor,
} from '../lib/music-rail-catalog';
import { railDanceNote } from '../lib/music-rail-text';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ---- fake WebAudio ---------------------------------------------------------

class FakeParam {
  value = 0;
  setValueAtTime(v: number): this { this.value = v; return this; }
  linearRampToValueAtTime(v: number): this { this.value = v; return this; }
  exponentialRampToValueAtTime(v: number): this {
    this.value = Math.max(v, 0.0001);
    return this;
  }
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
  // Suspended on purpose: the library bed then takes the HTMLAudioElement path
  // (the one that plays public/audio/**/*.mp3 on a phone), with no fetch.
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
    return { sampleRate: 44100, getChannelData: () => new Float32Array(Math.max(1, length)) };
  }
  resume(): Promise<void> { return Promise.resolve(); }
  suspend(): Promise<void> { return Promise.resolve(); }
  close(): Promise<void> { this.state = 'closed'; return Promise.resolve(); }
  decodeAudioData(): Promise<unknown> { return Promise.resolve({ duration: 1 }); }
}

// ---- fake media element ----------------------------------------------------

class FakeAudio {
  static instances: FakeAudio[] = [];
  /** Emulates a provider that answers 403 (MediaError code 4) on every try. */
  static failAll = false;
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
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onplay: (() => void) | null = null;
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
  play(): Promise<void> {
    if (FakeAudio.failAll) {
      this.error = { code: FakeAudio.failCode };
      this.paused = true;
      return Promise.reject(new DOMException('no supported source', 'NotSupportedError'));
    }
    this.paused = false;
    this.currentTime = Math.max(this.currentTime, 0.5);
    try { this.onplay?.(); } catch { /* ignore */ }
    this.dispatch('playing');
    return Promise.resolve();
  }
  pause(): void { this.paused = true; }
}

// ---- harness ---------------------------------------------------------------

type Installed = { restore: () => void; events: Array<{ type: string; detail: unknown }> };

function installBrowser(): Installed {
  const g = globalThis as Record<string, unknown> & { window?: unknown; localStorage?: unknown; Audio?: unknown };
  const prevWindow = g.window;
  const prevLs = g.localStorage;
  const prevAudio = g.Audio;
  const prevCustomEvent = (globalThis as { CustomEvent?: unknown }).CustomEvent;

  const storage = new Map<string, string>();
  // Opt in to background sound: it is OFF by default (owner 2026-12-21).
  storage.set('amoji.bgm-mute.v2', 'off');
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
    location: { href: 'http://localhost/' },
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
  FakeAudio.instances = [];
  FakeAudio.failAll = false;
  FakeAudio.failCode = 4;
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
      if (prevCustomEvent === undefined) delete (globalThis as { CustomEvent?: unknown }).CustomEvent;
      else (globalThis as { CustomEvent?: unknown }).CustomEvent = prevCustomEvent;
    },
  };
}

async function loadEngines() {
  vi.resetModules();
  const music = await import('../lib/music');
  const catalog = await import('../lib/music-rail-catalog');
  return { music, catalog };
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
  browser?.restore();
  browser = null;
  engines = null;
});

const lastBed = (): FakeAudio => FakeAudio.instances.at(-1)!;

/** The `clip.file` a performance id maps to (catalogue truth, not a guess). */
const clipFile = async (id: string): Promise<string> => {
  const { PERFORMANCE_CLIPS } = await import('../lib/performance-clips');
  const clip = PERFORMANCE_CLIPS.find((c) => c.id === id);
  if (!clip) throw new Error(`no catalogue clip ${id}`);
  return clip.file;
};

describe('a rail tap reaches real audio', () => {
  it('sing rows: every one starts ITS OWN sung file, playing', async () => {
    const entries = engines!.catalog.musicRailEntries().filter((e) => e.kind === 'sing');
    expect(entries).toHaveLength(3);
    for (const entry of entries) {
      const playback = engines!.catalog.musicRailPlaybackFor(entry);
      expect(playback.mode).toBe('clip');
      const clipId = playback.mode === 'clip' ? playback.clipId : '';
      // Exactly what ChatPanel hands `startLibraryPerformance` on the tap.
      engines!.music.startLibraryPerformance({
        kind: 'song',
        lang: 'en',
        gender: 'female',
        n: entry.n,
        ms: 18_000,
        clipId,
        listenFocus: false,
      });
      await flush();
      const el = lastBed();
      const file = await clipFile(clipId);
      expect(el.src, `${entry.title} resolved to a different asset`).toBe(file);
      expect(el.paused, `${entry.title} never called play()`).toBe(false);
      expect(el.volume, `${entry.title} played at an inaudible level`).toBeGreaterThan(0.1);
    }
  });

  it('listen rows: every one plays its own Mixkit track from the current CDN URL', async () => {
    const entries = engines!.catalog.musicRailEntries().filter((e) => e.kind === 'listen');
    expect(entries).toHaveLength(4);
    for (const entry of entries) {
      const playback = engines!.catalog.musicRailPlaybackFor(entry);
      expect(playback.mode).toBe('stream');
      const streamId = playback.mode === 'stream' ? playback.streamId : '';
      const url = playback.mode === 'stream' ? playback.url : '';
      // The current CDN path; the old /music/preview/... paths answer 403.
      expect(url).toMatch(/^https:\/\/assets\.mixkit\.co\/music\/\d+\/\d+\.mp3$/);
      expect(url).not.toContain('/music/preview/');
      // Exactly what ChatPanel hands `startLibraryPerformance` on the tap.
      engines!.music.startLibraryPerformance({
        kind: 'dance',
        lang: 'en',
        gender: 'female',
        n: entry.n,
        ms: 18_000,
        streamId,
        listenFocus: true,
      });
      await flush();
      const el = lastBed();
      expect(el.src).toBe(url);
      expect(el.paused).toBe(false);
      // Foreground content, not a −14 dB bed: the old 0.048 (−26.4 dBFS) is
      // exactly what the owner heard as "no music".
      const bed = engines!.music.backgroundSoundSnapshot();
      expect(bed.bedVolume, `${entry.title} was left at background level`).toBeGreaterThan(0.6);
      expect(bed.bedMuted).toBe(false);
    }
  });

  it('a bed that cannot start reports amoji:music-bed-unavailable (never silence)', async () => {
    const { music } = engines!;
    const sing = musicRailEntries().find((e) => e.kind === 'sing')!;
    const playback = musicRailPlaybackFor(sing);
    FakeAudio.failAll = true;
    music.startLibraryPerformance({
      kind: 'song',
      lang: 'en',
      gender: 'female',
      n: 1,
      ms: 18_000,
      clipId: playback.mode === 'clip' ? playback.clipId : sing.id,
    });
    for (let i = 0; i < 6; i += 1) await flush();
    const report = browser!.events.filter((e) => e.type === music.MUSIC_BED_UNAVAILABLE_EVENT);
    expect(report.length, 'a failed bed left the room guessing').toBeGreaterThan(0);
    const detail = report[0].detail as { reason: string; url?: string };
    expect(detail.reason).toBe('src-error');
    expect(detail.url).toContain('/audio/sing-');
  });

  it('the failure note reaches the rail as visible text', () => {
    const html = renderToStaticMarkup(
      <ChatMusicRail lang="yue" onPick={() => {}} notice={railDanceNote('yue')} />,
    );
    expect(html).toContain('data-testid="music-rail-notice"');
    expect(html).toContain('role="status"');
    expect(html).toContain(railDanceNote('yue'));
  });
});

describe('dance rows say they have no music', () => {
  it('catalogue marks exactly the dance rows as silent-by-design', () => {
    for (const entry of musicRailEntries()) {
      expect(musicRailEntryIsSilent(entry)).toBe(entry.kind === 'dance');
      const expected = entry.kind === 'dance' ? 'dance' : entry.kind === 'listen' ? 'stream' : 'clip';
      expect(musicRailPlaybackFor(entry).mode).toBe(expected);
    }
  });

  it('chip + picker carry the dance note and no stale Mixkit substitution note', () => {
    const html = renderToStaticMarkup(<ChatMusicRail lang="yue" onPick={() => {}} defaultOpen />);
    expect(html).toContain('data-music-rail-chip-silent="dance"');
    expect(html).toContain('data-music-rail-option-silent="dance"');
    expect(html).toContain(railDanceNote('yue'));
    expect(html).not.toContain('data-music-rail-option-substituted');
    expect(html).not.toContain('data-music-rail-chip-substituted');
    const pop = musicRailEntries().find((e) => e.ownerCode === 'MV069')!;
    const playback = musicRailPlaybackFor(pop);
    expect(playback.mode).toBe('stream');
    expect(playback.mode === 'stream' ? playback.url : '').toBe(
      'https://assets.mixkit.co/music/727/727.mp3',
    );
  });

  it('every bundled sing file exists on disk, exact name', async () => {
    const dirs = {
      singF: fs.readdirSync(path.join(WEB, 'public/audio/sing-female')),
      singM: fs.readdirSync(path.join(WEB, 'public/audio/sing-male')),
    };
    for (const entry of musicRailEntries().filter((e) => e.kind === 'sing')) {
      const playback = musicRailPlaybackFor(entry);
      const file = playback.mode === 'clip' ? await clipFile(playback.clipId) : '';
      const base = path.basename(file);
      const pool = file.includes('/sing-female/') ? dirs.singF : dirs.singM;
      expect(pool, `${entry.title}: ${base} is not on disk`).toContain(base);
    }
  });
});

describe('ChatPanel wires the fix (source contract)', () => {
  const panel = fs.readFileSync(path.join(WEB, 'components/ChatPanel.tsx'), 'utf8');

  it('a rail tap plays the resolvable clip immediately, not after intro TTS', () => {
    const block = panel.slice(
      panel.indexOf('const playMusicRailEntry'),
      panel.indexOf('const speakReply'),
    );
    expect(block).toContain('musicRailPlaybackFor(entry)');
    expect(block).toContain("clipId: playback.mode === 'clip' ? playback.clipId : undefined");
    expect(block).toContain("streamId: playback.mode === 'stream' ? playback.streamId : undefined");
    expect(block).toContain('immediate: true');
    expect(block).toContain('listenFocus: entry.kind === \'listen\'');
    // Restored: listen rows play their own Mixkit track again, never a 403 note.
    expect(block).not.toContain('railFallbackNote');
  });

  it('start-bed runs inside the tap for immediate picks', () => {
    const begin = panel.slice(panel.indexOf('const beginShow'), panel.indexOf('const playMusicPick'));
    expect(begin).toContain('if (pick?.immediate)');
    expect(begin).toContain('startBed();');
    // …and the announced path is still available for spoken requests.
    expect(begin).toContain('whenSpeechIdle(startBed)');
  });

  it('dance taps and failed beds write a visible rail notice', () => {
    const block = panel.slice(
      panel.indexOf('const playMusicRailEntry'),
      panel.indexOf('const speakReply'),
    );
    // J-227: the notice is one reducer state with a timer + dismiss button.
    expect(block).toContain("dispatchMusicRailNotice({ type: 'show', text: railDanceNote(lang), now: Date.now() })");
    expect(block).toContain("dispatchMusicRailNotice({ type: 'clear' })");
    expect(panel).toContain('MUSIC_BED_UNAVAILABLE_EVENT');
    expect(panel).toContain('railFailedNote');
    expect(panel).toContain('notice={musicRailNotice ? musicRailNotice.text : null}');
    expect(panel).toContain('onDismissNotice={() => dispatchMusicRailNotice({ type: \'dismiss\' })}');
  });
});
