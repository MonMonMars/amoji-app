// Owner report 2026-11-30 (third audio complaint):
//   "the background hummmmmmmm sound is very annoying" + "I don't know why
//    there are always some ding ding sound at the app".
//
// Root cause, measured through an instrumented WebAudio graph below:
//   • the default scene `void` built a `drone` bed = two sine OscillatorNodes
//     at 110 Hz and 164.81 Hz, started and never stopped (the hum);
//   • the `neon` scene built a `hum` bed = 60 Hz + 120 Hz sine oscillators
//     (literal mains hum);
//   • `twinkle` emitted 1250–2150 Hz sine pings every 2.5–7.5 s, and
//     `crickets` fired three 4300 Hz sine ticks every ~0.9 s (the "ding ding").
//
// This test drives the real `ambientStart()` through a fake AudioContext and
// asserts on the actual node graph: no OscillatorNode may sit in the audible
// band. A gain LFO at 0.06 Hz is allowed (it cannot be heard as a pitch);
// anything at 40 Hz and up is the defect the owner reported.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Kind = 'gain' | 'oscillator' | 'biquad' | 'bufferSource' | 'analyser' | 'mediaSource';

interface Made {
  kind: Kind;
  type: string;
  freq: number;
  gain: number;
  buffer: unknown;
  started: boolean;
}

const made: Made[] = [];

class Param {
  constructor(
    private rec: Made,
    private field: 'freq' | 'gain',
  ) {}
  private set(v: number): void { this.rec[this.field] = v; }
  get value(): number { return this.rec[this.field]; }
  set value(v: number) { this.set(v); }
  setValueAtTime(v: number): this { this.set(v); return this; }
  linearRampToValueAtTime(v: number): this { this.set(v); return this; }
  exponentialRampToValueAtTime(v: number): this { this.set(Math.max(v, 0.0001)); return this; }
  cancelScheduledValues(): this { return this; }
}

class FakeNode {
  rec: Made;
  gain: Param;
  frequency: Param;
  detune = { value: 0 };
  Q = { value: 0 };
  connections: unknown[] = [];
  fftSize = 256;
  frequencyBinCount = 128;
  buffer: unknown = null;
  loop = false;

  constructor(kind: Kind) {
    this.rec = { kind, type: 'sine', freq: 0, gain: 0, buffer: null, started: false };
    this.gain = new Param(this.rec, 'gain');
    this.frequency = new Param(this.rec, 'freq');
    made.push(this.rec);
  }
  // `type` on gain/bufferSource is meaningless; on oscillator/biquad it is the
  // waveform / filter mode the assertion reads.
  get type(): string { return this.rec.type; }
  set type(v: string) { this.rec.type = v; }
  connect(n: unknown): unknown { this.connections.push(n); return n; }
  disconnect(): void { this.connections = []; }
  start(): void { this.rec.started = true; }
  stop(): void { this.rec.started = false; }
  getByteFrequencyData(bins: Uint8Array): void { bins.fill(0); }
  getByteTimeDomainData(bins: Uint8Array): void { bins.fill(128); }
}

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
  resume(): Promise<void> { this.state = 'running'; return Promise.resolve(); }
  suspend(): Promise<void> { this.state = 'suspended'; return Promise.resolve(); }
  close(): Promise<void> { this.state = 'closed'; return Promise.resolve(); }
  decodeAudioData(): Promise<unknown> { return Promise.resolve({ duration: 1 }); }
}

type Installed = { restore: () => void; storage: Map<string, string> };

function installBrowser(): Installed {
  const g = globalThis as Record<string, unknown>;
  const prev = {
    window: g.window,
    localStorage: g.localStorage,
    Audio: g.Audio,
    CustomEvent: (globalThis as { CustomEvent?: unknown }).CustomEvent,
    AudioContext: (globalThis as { AudioContext?: unknown }).AudioContext,
  };
  const storage = new Map<string, string>();
  // Owner 2026-12-21: background sound is OFF by default. These cases drive
  // the opted-in engine directly, so opt in explicitly.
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
      g.Audio = prev.Audio;
      if (prev.CustomEvent === undefined) delete (globalThis as { CustomEvent?: unknown }).CustomEvent;
      else (globalThis as { CustomEvent?: unknown }).CustomEvent = prev.CustomEvent;
      if (prev.AudioContext === undefined) delete (globalThis as { AudioContext?: unknown }).AudioContext;
      else (globalThis as { AudioContext?: unknown }).AudioContext = prev.AudioContext;
    },
  };
}

let cleanupGraph: (() => void) | null = null;

async function loadSfx() {
  vi.resetModules();
  const sfx = await import('../lib/sfx');
  const bg = await import('../lib/background-sound');
  // Hard-teardown this module graph before the next case: a previous bed's
  // 1.2 s fade timer must not keep scheduling sources into the shared `made`
  // list while a later case is asserting on its own graph.
  cleanupGraph = () => {
    try { bg.setBackgroundSoundMuted(true); } catch { /* ignore */ }
    try { sfx.ambientStop(); } catch { /* ignore */ }
  };
  return sfx;
}

const AUDIBLE_BAND_HZ = 20;

function audibleOscillators(): Made[] {
  return made.filter((m) => m.kind === 'oscillator' && m.freq >= AUDIBLE_BAND_HZ);
}

let browser: Installed | null = null;

beforeEach(() => {
  made.length = 0;
  browser = installBrowser();
});

afterEach(() => {
  try { cleanupGraph?.(); } catch { /* ignore */ }
  cleanupGraph = null;
  try { vi.useRealTimers(); } catch { /* ignore */ }
  browser?.restore();
  browser = null;
});

describe('ambient bed contains no pitched drone', () => {
  it('never builds an audible-band oscillator in ANY scene (the hum)', async () => {
    const sfx = await loadSfx();
    const scenes = Object.keys(sfx.AMBIENT_MAP);
    expect(scenes).toContain('void');
    expect(scenes).toContain('neon');

    for (const scene of scenes) {
      made.length = 0;
      sfx.ambientStart(scene);
      const bad = audibleOscillators();
      expect(
        bad.map((m) => `${scene}: ${m.freq} Hz ${m.type}`),
        `scene "${scene}" still creates a pitched low bed`,
      ).toEqual([]);
      sfx.ambientStop();
    }
  });

  it('the old hum/drone/twinkle element ids are gone from every recipe', async () => {
    const sfx = await loadSfx();
    const all = Object.values(sfx.AMBIENT_MAP).flat();
    expect(all).not.toContain('drone');
    expect(all).not.toContain('hum');
    expect(all).not.toContain('twinkle');
    expect(sfx.AMBIENT_DEFAULT).not.toContain('drone');
    // The owner explicitly wants outdoor wind / street beds to stay.
    expect(all).toContain('wind');
    expect(all).toContain('street');
  });

  it('default scene void builds broadband noise, not a tone', async () => {
    const sfx = await loadSfx();
    sfx.ambientStart('void');
    expect(audibleOscillators()).toEqual([]);
    const buffers = made.filter((m) => m.kind === 'bufferSource');
    expect(buffers.length).toBeGreaterThan(0);
    // The only oscillators allowed are sub-1 Hz gain gusts.
    for (const osc of made.filter((m) => m.kind === 'oscillator')) {
      expect(osc.freq).toBeLessThan(1);
    }
    sfx.ambientStop();
  });

  it('neon street bed is low-passed noise with a sub-1 Hz swell, not 60/120 Hz', async () => {
    const sfx = await loadSfx();
    sfx.ambientStart('neon');
    // No 60 Hz / 120 Hz mains tone anywhere.
    expect(made.filter((m) => m.kind === 'oscillator' && m.freq >= 50 && m.freq <= 130)).toEqual([]);
    const filters = made.filter((m) => m.kind === 'biquad');
    expect(filters.some((f) => f.type === 'lowpass')).toBe(true);
    expect(made.filter((m) => m.kind === 'bufferSource').length).toBeGreaterThan(0);
    sfx.ambientStop();
  });

  it('crickets chirp as band-passed noise, never a 4300 Hz sine beep', async () => {
    vi.useFakeTimers();
    const sfx = await loadSfx();
    sfx.ambientStart('void');
    const buffersBefore = made.filter((m) => m.kind === 'bufferSource').length;
    vi.advanceTimersByTime(6_000);
    const after = made.filter((m) => m.kind === 'bufferSource').length;
    // Scheduled chirps allocated more noise sources…
    expect(after).toBeGreaterThan(buffersBefore);
    // …and not one new oscillator at all.
    expect(audibleOscillators()).toEqual([]);
    sfx.ambientStop();
  });
});

describe('mute controls stop the bed, they do not just lower it', () => {
  it('Background sound off tears the live bed down on the same tick', async () => {
    const sfx = await loadSfx();
    const bg = await import('../lib/background-sound');
    sfx.ambientStart('void');
    expect(sfx.ambientGainSnapshot()).toBeGreaterThan(0);
    bg.setBackgroundSoundMuted(true);
    expect(sfx.ambientGainSnapshot()).toBe(0);
    expect(sfx.ambientPlaying()).toBe(false);
    sfx.ambientStop();
  });

  it('default OFF creates no AudioContext, no audio nodes and no timer', async () => {
    // Remove the harness opt-in so this is the shipped default (no key).
    browser!.storage.delete('amoji.bgm-mute.v2');
    made.length = 0;
    const sfx = await loadSfx();
    sfx.ambientStart('void');
    sfx.ambientStart('rain');
    sfx.applyAmbientMute();
    expect(sfx.ambientPlaying()).toBe(false);
    expect(sfx.ambientGainSnapshot()).toBe(0);
    expect(made).toEqual([]);
  });

  it('teardown STOPS every long-lived source, not only disconnects', async () => {
    const sfx = await loadSfx();
    const bg = await import('../lib/background-sound');
    sfx.ambientStart('void');
    const live = made.filter((m) => m.kind === 'oscillator' || m.kind === 'bufferSource');
    expect(live.length).toBeGreaterThan(0);
    expect(live.every((m) => m.started)).toBe(true);
    // Muted stop must not fade: the owner asked for silence, not a 1 s tail.
    bg.setBackgroundSoundMuted(true);
    sfx.ambientStop();
    expect(live.every((m) => !m.started), 'ambient sources still running after stop').toBe(true);
    bg.setBackgroundSoundMuted(false);
  });

  it('an unmuted scene change still fades, then releases the same sources', async () => {
    vi.useFakeTimers();
    const sfx = await loadSfx();
    sfx.ambientStart('void');
    const live = made.filter((m) => m.kind === 'oscillator' || m.kind === 'bufferSource');
    sfx.ambientStop();
    // Still audible during the crossfade…
    expect(live.some((m) => m.started)).toBe(true);
    vi.advanceTimersByTime(1_300);
    // …then the graph is genuinely released.
    expect(live.every((m) => !m.started)).toBe(true);
  });

  it('Mute All + ambientStop tears the graph down immediately (no 1 s fade)', async () => {
    const sfx = await loadSfx();
    const mute = await import('../lib/master-mute');
    sfx.ambientStart('void');
    expect(sfx.ambientPlaying()).toBe(true);
    mute.setMasterMuted(true);
    // silenceAllOutputs imports sfx and calls ambientStop(); give it a task.
    await new Promise((r) => setTimeout(r, 0));
    sfx.ambientStop();
    expect(sfx.ambientPlaying()).toBe(false);
    expect(sfx.ambientGainSnapshot()).toBe(0);
    mute.setMasterMuted(false);
  });

  it('Mute All suspends the shared AudioContext; unmute resumes it', async () => {
    const sfx = await loadSfx();
    const mute = await import('../lib/master-mute');
    const out = await import('../lib/audio-output');
    sfx.ambientStart('void');
    const ctx = out.createDefaultAudioContext()!;
    expect(ctx.state).toBe('running');
    mute.setMasterMuted(true);
    // The listener above stops the bed synchronously; the shared-context
    // suspend lives in silenceAllOutputs() and lands after its dynamic imports.
    expect(sfx.ambientPlaying(), 'Mute All must stop the bed on the same tick').toBe(false);
    await mute.silenceAllOutputs();
    expect(ctx.state, 'Mute All must suspend the context, not just zero a gain').toBe('suspended');
    mute.setMasterMuted(false);
    expect(ctx.state, 'unmute must resume it inside the gesture').toBe('running');
    sfx.ambientStop();
  });
});
