// Regression: Mute All → unmute must bring the SCENE back.
//
// Owner report 2026-12-08 (audit finding D1): after tapping Mute All and then
// unmuting, her speech came back but the ambient bed (rain / fire / wind) did
// not — until the owner changed backdrop or left and re-entered the room.
//
// Cause: lib/sfx.ts's master-mute listener called `ambientStop()` on mute and
// only `resumeSfxContext()` on unmute. `ambientStart()` was reachable from the
// ChatPanel effect (on backdrop change) and from the Settings close path, not
// from the unmute gesture, so nothing restarted the bed.
//
// Contract under test:
//   • unmute rebuilds the bed with the CURRENT backdrop id (not a default);
//   • a backdrop chosen WHILE muted is the one that comes back;
//   • nothing starts if no bed was running when mute was pressed.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// ---- fake WebAudio (same shape as tests/mute-background-sound.test.ts) ------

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

type Installed = { restore: () => void };

function installBrowser(): Installed {
  const g = globalThis as Record<string, unknown> & {
    window?: unknown; localStorage?: unknown; AudioContext?: unknown;
  };
  const prevWindow = g.window;
  const prevLs = g.localStorage;
  const prevAc = g.AudioContext;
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

  const listeners = new Map<string, Set<(e: unknown) => void>>();
  const win = {
    localStorage: ls,
    AudioContext: FakeAudioContext,
    location: { href: 'http://localhost/chat', pathname: '/chat' },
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
  g.AudioContext = FakeAudioContext;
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
    restore: () => {
      g.window = prevWindow;
      g.localStorage = prevLs;
      g.AudioContext = prevAc;
      if (prevCustomEvent === undefined) delete (globalThis as { CustomEvent?: unknown }).CustomEvent;
      else (globalThis as { CustomEvent?: unknown }).CustomEvent = prevCustomEvent;
    },
  };
}

type Engines = {
  sfx: typeof import('../lib/sfx');
  mute: typeof import('../lib/master-mute');
};

let browser: Installed | null = null;
let engines: Engines | null = null;

async function loadEngines(): Promise<Engines> {
  // One graph: sfx's mute listener and master-mute's emitter must be the same
  // instances, or the event never reaches the bed.
  vi.resetModules();
  const sfx = await import('../lib/sfx');
  const mute = await import('../lib/master-mute');
  engines = { sfx, mute };
  return engines;
}

beforeEach(() => {
  browser = installBrowser();
});

afterEach(() => {
  try { engines?.sfx.ambientStop(); } catch { /* ignore */ }
  browser?.restore();
  browser = null;
  engines = null;
});

describe('unmute restores the ambient scene bed', () => {
  it('rebuilds the bed mute removed, with the current backdrop id', async () => {
    const { sfx, mute } = await loadEngines();
    sfx.ambientStart('rain');
    expect(sfx.ambientPlaying()).toBe(true);

    mute.setMasterMuted(true);
    // Mute All still means silence on this tick — the bed is torn down…
    expect(sfx.ambientPlaying()).toBe(false);

    mute.setMasterMuted(false);
    // THE regression: before the fix this stayed false until a backdrop change.
    // (Asserted before any new accessor so an old build fails on BEHAVIOUR.)
    expect(sfx.ambientPlaying()).toBe(true);
    expect(sfx.ambientSceneId()).toBe('rain');
    expect(sfx.ambientWantedSceneId()).toBe('rain');
    expect(sfx.ambientGainSnapshot()).toBeCloseTo(0.8, 6);
  });

  it('does not start a scene when nothing was playing at mute time', async () => {
    const { sfx, mute } = await loadEngines();
    expect(sfx.ambientPlaying()).toBe(false);

    mute.setMasterMuted(true);
    mute.setMasterMuted(false);

    expect(sfx.ambientPlaying()).toBe(false);
    expect(sfx.ambientSceneId()).toBeNull();
    expect(sfx.ambientWantedSceneId()).toBeNull();
  });

  it('brings back a backdrop chosen WHILE muted, not the default scene', async () => {
    const { sfx, mute } = await loadEngines();
    sfx.ambientStart('rain');
    mute.setMasterMuted(true);

    // The owner switches scene from the Change page with Mute All still on.
    sfx.ambientStart('ember');
    expect(sfx.ambientPlaying()).toBe(false); // silent while muted

    mute.setMasterMuted(false);
    expect(sfx.ambientPlaying()).toBe(true);
    expect(sfx.ambientSceneId()).toBe('ember');
    expect(sfx.ambientSceneId()).not.toBe('void'); // not AMBIENT_DEFAULT
    expect(sfx.ambientWantedSceneId()).toBe('ember');
  });
});
