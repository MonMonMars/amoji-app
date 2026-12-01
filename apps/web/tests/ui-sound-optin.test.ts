// Owner report 2026-11-30: "I don't know why there are always some ding ding
// sound at the app. please stop those all ding ding sound".
//
// The global UI tick (`playUiClick`, wired to every button press by
// components/UiClickSound.tsx) is now OPT-IN. Default (no key) is silence;
// `amoji.ui-sounds.v1 === 'on'` re-enables it from Settings → Voice.
// Mute All must still silence it while enabled.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface Made { kind: string; freq: number }

const made: Made[] = [];

class Param {
  value = 0;
  setValueAtTime(v: number): this { this.value = v; return this; }
  linearRampToValueAtTime(v: number): this { this.value = v; return this; }
  exponentialRampToValueAtTime(v: number): this { this.value = Math.max(v, 0.0001); return this; }
  cancelScheduledValues(): this { return this; }
}

class FakeNode {
  gain = new Param();
  frequency = new Param();
  detune = new Param();
  Q = new Param();
  type = 'sine';
  fftSize = 256;
  frequencyBinCount = 128;
  buffer: unknown = null;
  loop = false;
  constructor(kind: string) { made.push({ kind, freq: 0 }); }
  connect(n: unknown): unknown { return n; }
  disconnect(): void { /* no-op */ }
  start(): void { /* no-op */ }
  stop(): void { /* no-op */ }
  getByteFrequencyData(bins: Uint8Array): void { bins.fill(0); }
  getByteTimeDomainData(bins: Uint8Array): void { bins.fill(128); }
}

// `made` needs the live frequency, not a snapshot, for a readable message.
// Rewrite it as a getter-backed record on construction.
class FakeAudioContext {
  state: AudioContextState = 'running';
  sampleRate = 44100;
  currentTime = 0;
  destination = new FakeNode('gain');
  createGain(): FakeNode { return new FakeNode('gain'); }
  createOscillator(): FakeNode { return new FakeNode('oscillator'); }
  createBiquadFilter(): FakeNode { return new FakeNode('biquad'); }
  createBufferSource(): FakeNode { return new FakeNode('bufferSource'); }
  createAnalyser(): FakeNode { return new FakeNode('analyser'); }
  createMediaElementSource(): FakeNode { return new FakeNode('mediaSource'); }
  createBuffer(_c: number, length: number): unknown {
    const data = new Float32Array(Math.max(1, length));
    return { sampleRate: 44100, getChannelData: () => data };
  }
  resume(): Promise<void> { return Promise.resolve(); }
  suspend(): Promise<void> { return Promise.resolve(); }
  close(): Promise<void> { this.state = 'closed'; return Promise.resolve(); }
  decodeAudioData(): Promise<unknown> { return Promise.resolve({ duration: 1 }); }
}

type Installed = { storage: Map<string, string>; restore: () => void };

function installBrowser(): Installed {
  const g = globalThis as Record<string, unknown>;
  const prev = {
    window: g.window,
    localStorage: g.localStorage,
    CustomEvent: (globalThis as { CustomEvent?: unknown }).CustomEvent,
    AudioContext: (globalThis as { AudioContext?: unknown }).AudioContext,
  };
  const storage = new Map<string, string>();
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
    addEventListener: (t: string, fn: (e: unknown) => void) => {
      if (!listeners.has(t)) listeners.set(t, new Set());
      listeners.get(t)!.add(fn);
    },
    removeEventListener: (t: string, fn: (e: unknown) => void) => {
      listeners.get(t)?.delete(fn);
    },
    dispatchEvent: (e: { type: string }) => {
      for (const fn of listeners.get(e.type) ?? []) fn(e);
      return true;
    },
  };
  g.window = win;
  g.localStorage = ls;
  (globalThis as { AudioContext?: unknown }).AudioContext = FakeAudioContext;
  if (typeof (globalThis as { CustomEvent?: unknown }).CustomEvent === 'undefined') {
    class MiniCustomEvent<T> {
      type: string;
      detail: T;
      constructor(type: string, init?: { detail?: T }) { this.type = type; this.detail = init?.detail as T; }
    }
    (globalThis as { CustomEvent?: unknown }).CustomEvent = MiniCustomEvent;
  }
  return {
    storage,
    restore: () => {
      g.window = prev.window;
      g.localStorage = prev.localStorage;
      if (prev.CustomEvent === undefined) delete (globalThis as { CustomEvent?: unknown }).CustomEvent;
      else (globalThis as { CustomEvent?: unknown }).CustomEvent = prev.CustomEvent;
      if (prev.AudioContext === undefined) delete (globalThis as { AudioContext?: unknown }).AudioContext;
      else (globalThis as { AudioContext?: unknown }).AudioContext = prev.AudioContext;
    },
  };
}

async function loadModules() {
  vi.resetModules();
  const ui = await import('../lib/ui-sound');
  const sfx = await import('../lib/sfx');
  const mute = await import('../lib/master-mute');
  return { ui, sfx, mute };
}

let browser: Installed | null = null;

beforeEach(() => {
  made.length = 0;
  browser = installBrowser();
});

afterEach(() => {
  browser?.restore();
  browser = null;
});

describe('UI tick is opt-in', () => {
  it('is silent on a fresh install and writes nothing on boot', async () => {
    const { ui } = await loadModules();
    expect(ui.isUiSoundsEnabled()).toBe(false);
    expect(browser!.storage.get('amoji.ui-sounds.v1')).toBeUndefined();
  });

  it('playUiClick creates no audio nodes while disabled', async () => {
    const { sfx } = await loadModules();
    sfx.playUiClick();
    expect(made).toHaveLength(0);
  });

  it('persists the choice under amoji.ui-sounds.v1 and survives a reload', async () => {
    const { ui } = await loadModules();
    ui.setUiSoundsEnabled(true);
    expect(ui.isUiSoundsEnabled()).toBe(true);
    expect(browser!.storage.get('amoji.ui-sounds.v1')).toBe('on');

    const reloaded = await loadModules();
    expect(reloaded.ui.isUiSoundsEnabled()).toBe(true);
    expect(reloaded.sfx.playUiClick).toBeTypeOf('function');
  });

  it('makes one tick when explicitly enabled', async () => {
    const { ui, sfx } = await loadModules();
    ui.setUiSoundsEnabled(true);
    made.length = 0;
    sfx.playUiClick();
    expect(made.length).toBeGreaterThan(0);
  });

  it('Mute All silences the tick even when UI sounds are on', async () => {
    const { ui, sfx, mute } = await loadModules();
    ui.setUiSoundsEnabled(true);
    mute.setMasterMuted(true);
    made.length = 0;
    sfx.playUiClick();
    expect(made).toHaveLength(0);
    mute.setMasterMuted(false);
  });

  it('Settings exposes one switch for it', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const { fileURLToPath } = await import('node:url');
    const here = path.dirname(fileURLToPath(import.meta.url));
    const sheet = fs.readFileSync(path.join(here, '..', 'components', 'SettingsSheet.tsx'), 'utf8');
    expect(sheet).toContain('setUiSoundsEnabled');
    expect(sheet).toContain("t(lang, 'uiSounds')");
  });
});
