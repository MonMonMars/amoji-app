// Regression: the slider the owner reaches for must move the scene bed.
//
// Audit finding D3 (verified on origin/main 2026-12-08): SettingsSheet binds the
// "Background music" slider to `bgmVol` (lib/music.ts), but the ambient scene
// bed read `sfxVol` — the "Sound effects" step that also owns the UI ding
// sounds. So dragging "Background music" did nothing to the scene, and turning
// the dings down silenced the scene too (`sfxVol=20` → ≈ −40 dBFS air bed).
//
// Contract under test:
//   • the ambient bed follows `bgmVol`, and `sfxVol` no longer touches it;
//   • the DEFAULT loudness is unchanged — the approved "much quieter" bed still
//     opens at exactly 0.8 linear (both steps default to 80);
//   • a duck landing during the 2.5 s fade-in cancels the scheduled ramp
//     instead of being yanked back up by it (D2).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BGM_DUCK_FACTOR } from '../lib/bgm-mix';

// ---- fake WebAudio ---------------------------------------------------------

/** Every scheduled-parameter touch, in order, so call ORDER can be asserted. */
const paramCalls: string[] = [];

class FakeParam {
  value = 0;
  setValueAtTime(v: number): this {
    this.value = v;
    paramCalls.push(`set:${v}`);
    return this;
  }
  linearRampToValueAtTime(v: number, t = 0): this {
    this.value = v;
    paramCalls.push(`ramp:${v}@${t}`);
    return this;
  }
  exponentialRampToValueAtTime(v: number): this {
    this.value = Math.max(v, 0.0001);
    paramCalls.push(`exp:${v}`);
    return this;
  }
  cancelScheduledValues(): this {
    paramCalls.push('cancel');
    return this;
  }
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

type Installed = { restore: () => void; setPrefs: (prefs: Record<string, number>) => void };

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

  const setPrefs = (prefs: Record<string, number>): void => {
    const cur = JSON.parse(storage.get('amoji.prefs.v1') ?? '{}') as Record<string, unknown>;
    storage.set('amoji.prefs.v1', JSON.stringify({ ...cur, ...prefs }));
  };

  return {
    setPrefs,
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
  paramCalls.length = 0;
  browser = installBrowser();
});

afterEach(() => {
  browser?.restore();
  browser = null;
});

describe('the Background-music slider owns the ambient scene bed', () => {
  it('opens at the SAME default loudness as before the fix (0.8 linear)', async () => {
    const sfx = await loadSfx();
    // Nothing stored: both steps default to 80 (lib/audio-levels.ts). The
    // ambient bed read sfxVol before and reads bgmVol now — identical value,
    // so the owner-approved "much quieter" bed is not re-tuned by this fix.
    expect(sfx.ambientGainSnapshot()).toBe(0);
    sfx.ambientStart('rain');
    expect(sfx.ambientGainSnapshot()).toBeCloseTo(0.8, 9);
  });

  it('the SFX step no longer drags the scene down with the ding sounds', async () => {
    const sfx = await loadSfx();
    browser!.setPrefs({ sfxVol: 20, bgmVol: 80 });
    sfx.ambientStart('rain');
    // Re-applying ambient from storage reads bgmVol (80), not sfxVol (20).
    sfx.applyAmbientBgmLevel();
    expect(sfx.ambientGainSnapshot()).toBeCloseTo(0.8, 9);
  });

  it('the Background-music slider moves it immediately, by the value shown', async () => {
    const sfx = await loadSfx();
    sfx.ambientStart('rain');

    sfx.applyAmbientBgmLevel(40);
    expect(sfx.ambientGainSnapshot()).toBeCloseTo(0.4, 9);

    browser!.setPrefs({ bgmVol: 73 });
    sfx.applyAmbientBgmLevel();
    expect(sfx.ambientGainSnapshot()).toBeCloseTo(0.73, 9);

    // The slider floor is 20; a corrupt 0 becomes the default, never silence.
    sfx.applyAmbientBgmLevel(0);
    expect(sfx.ambientGainSnapshot()).toBeCloseTo(0.8, 9);
  });

  it('the ambient level function reads bgmVol and no longer names sfxVol', async () => {
    const src = readFileSync(join(__dirname, '../lib/sfx.ts'), 'utf8');
    const start = src.indexOf('function ambientLevel');
    const body = src.slice(start, src.indexOf('\n}', start));
    expect(body).toContain("volumeLinear('bgmVol')");
    expect(body).not.toContain("sfxVol");
    // The old cross-wiring helper is gone rather than left as a dead no-op.
    const sfx = await loadSfx();
    expect((sfx as unknown as { applySfxLevel?: unknown }).applySfxLevel).toBeUndefined();
  });
});

describe('a duck during the 2.5 s fade-in cancels the fade (D2)', () => {
  it('cancels scheduled automation before writing the ducked level', async () => {
    const sfx = await loadSfx();
    const duck = await import('../lib/bgm-duck');
    sfx.ambientStart('rain');

    // The bed opens with a 2.5 s ramp to the idle level; the fake engine
    // applies it at once, but the schedule is what a duck must cancel.
    const fade = paramCalls.lastIndexOf('ramp:0.8@2.5');
    expect(fade).toBeGreaterThan(-1);

    duck.requestBgmDuck();

    const cancel = paramCalls.findIndex((c, i) => i > fade && c === 'cancel');
    expect(cancel).toBeGreaterThan(fade);
    // And the bed is at the ducked level, not at the fade's target.
    expect(sfx.ambientGainSnapshot()).toBeCloseTo(0.8 * BGM_DUCK_FACTOR, 6);

    duck.resetBgmDuckForTests();
  });
});
