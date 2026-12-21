// Regression: the Settings page must stay SILENT, even when a backdrop is
// changed while the sheet is open.
//
// Owner report 2026-12-01: "make all sound and voice stop at character select
// page and setting page." Opening Settings already cut everything, but the chat
// panel underneath starts the ambient bed from its own `[backgroundId]` effect,
// so tapping a new scene INSIDE the sheet started rain/fire under the sheet.
//
// Fix under test: `silenceAllAudio('settings-open')` holds the ambient bed, and
// a start while the hold is on only REMEMBERS the backdrop. The chat panel's
// effect runs cleanup (ambientStop) before start on every scene change, so the
// hold must survive that stop — otherwise the sheet leaks sound again. Closing
// the sheet releases the hold and starts the newest id.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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

let browser: Installed | null = null;

async function loadSfx(): Promise<typeof import('../lib/sfx')> {
  vi.resetModules();
  return import('../lib/sfx');
}

beforeEach(() => {
  browser = installBrowser();
});

afterEach(() => {
  browser?.restore();
  browser = null;
});

describe('the Settings sheet keeps the room silent (D4)', () => {
  it('does not start a bed when the backdrop changes while the sheet is open', async () => {
    const sfx = await loadSfx();
    sfx.ambientStart('rain');
    expect(sfx.ambientPlaying()).toBe(true);

    // Settings opens → silenceAllAudio('settings-open') held the bed.
    sfx.holdAmbientForSettings();
    expect(sfx.ambientPlaying()).toBe(false);

    // The chat panel's [backgroundId] effect: cleanup stop, then start.
    sfx.ambientStop();
    sfx.ambientStart('ember');
    expect(sfx.ambientPlaying()).toBe(false); // still silent under the sheet
    expect(sfx.ambientWantedSceneId()).toBe('ember');

    // Closing the sheet releases the hold and starts the newest backdrop.
    sfx.releaseAmbientHold();
    sfx.ambientStart('ember');
    expect(sfx.ambientPlaying()).toBe(true);
    expect(sfx.ambientSceneId()).toBe('ember');
  });

  it('a hold does not leak past closing: release is enough to re-arm', async () => {
    const sfx = await loadSfx();
    sfx.holdAmbientForSettings();
    sfx.releaseAmbientHold();
    sfx.ambientStart('meadow');
    expect(sfx.ambientSceneId()).toBe('meadow');
  });

  it('leaving the room is a real teardown and forgets the scene', async () => {
    const sfx = await loadSfx();
    sfx.ambientStart('rain');
    sfx.ambientStop();
    expect(sfx.ambientPlaying()).toBe(false);
    expect(sfx.ambientWantedSceneId()).toBeNull();
  });
});
