// Regression: media that Mute All paused must be resumed on unmute — and only
// that media.
//
// Audit finding D1 (2026-12-08), second half: `silenceAllOutputs()` pauses every
// <audio>/<video> in the page, and the unmute path only cleared their sticky
// `muted` flag. A rail / music bed that was playing stayed dead after unmute,
// while a bed the owner had already stopped must NOT start by itself.
//
// The discriminator is `paused` at the instant of the mute pass: only an
// element that was actually sounding is recorded, and only recorded elements
// are played back (inside the unmute gesture, so autoplay policy allows it).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class FakeMedia {
  paused: boolean;
  ended = false;
  muted = false;
  volume = 1;
  currentTime = 0;
  dataset: Record<string, string>;
  playCalls = 0;
  pauseCalls = 0;
  constructor(init: { playing: boolean; dataset?: Record<string, string> }) {
    this.paused = !init.playing;
    this.dataset = init.dataset ?? {};
  }
  play(): Promise<void> {
    this.playCalls += 1;
    this.paused = false;
    return Promise.resolve();
  }
  pause(): void {
    this.pauseCalls += 1;
    this.paused = true;
  }
}

type Installed = { restore: () => void };

function installBrowser(media: FakeMedia[]): Installed {
  const g = globalThis as Record<string, unknown> & {
    window?: unknown; localStorage?: unknown; document?: unknown; Audio?: unknown;
  };
  const prevWindow = g.window;
  const prevLs = g.localStorage;
  const prevDoc = g.document;
  const prevCustomEvent = (globalThis as { CustomEvent?: unknown }).CustomEvent;

  const storage = new Map<string, string>();
  const ls = {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => { storage.set(k, String(v)); },
    removeItem: (k: string) => { storage.delete(k); },
    clear: () => storage.clear(),
    key: () => null,
    get length() { return storage.size; },
  } as unknown as Storage;

  const listeners = new Map<string, Set<(e: unknown) => void>>();
  const win = {
    localStorage: ls,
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
  g.document = {
    querySelectorAll: (selector: string) =>
      selector === 'audio, video' ? media : [],
  };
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
      if (prevDoc === undefined) delete (g as { document?: unknown }).document;
      else g.document = prevDoc;
      if (prevCustomEvent === undefined) delete (globalThis as { CustomEvent?: unknown }).CustomEvent;
      else (globalThis as { CustomEvent?: unknown }).CustomEvent = prevCustomEvent;
    },
  };
}

let browser: Installed | null = null;

async function loadMasterMute(): Promise<typeof import('../lib/master-mute')> {
  vi.resetModules();
  return import('../lib/master-mute');
}

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  browser?.restore();
  browser = null;
});

describe('Mute All restores the media it paused — and only that', () => {
  it(
    'resumes the bed that was playing; leaves the one that was stopped alone',
    { timeout: 20_000 },
    async () => {
      const playing = new FakeMedia({ playing: true, dataset: { amojiAudio: '1' } });
      const stopped = new FakeMedia({ playing: false, dataset: { amojiAudio: '1' } });
      browser = installBrowser([playing, stopped]);
      const mute = await loadMasterMute();

      mute.setMasterMuted(true);
      // Await a second silence pass so the pause has certainly run: the first
      // one already ran from setMasterMuted's own void call.
      await mute.silenceAllOutputs();
      expect(playing.pauseCalls).toBeGreaterThanOrEqual(1);
      expect(playing.paused).toBe(true);
      // The mute pass pauses everything (pause() is idempotent); what matters
      // is that this one was NOT playing, so it is never recorded or resumed.
      expect(stopped.paused).toBe(true);

      mute.setMasterMuted(false);
      expect(playing.playCalls).toBe(1);
      expect(playing.paused).toBe(false);
      // Never start a bed the owner had already stopped.
      expect(stopped.playCalls).toBe(0);
      expect(stopped.paused).toBe(true);
    },
  );

  it(
    'does not resume a muted Background-sound bed (its own switch owns it)',
    { timeout: 20_000 },
    async () => {
      const bed = new FakeMedia({ playing: true, dataset: { amojiAudio: '1', amojiBgm: '1' } });
      browser = installBrowser([bed]);
      const mute = await loadMasterMute();
      const bg = await import('../lib/background-sound');
      bg.setBackgroundSoundMuted(true);

      mute.setMasterMuted(true);
      await mute.silenceAllOutputs();
      expect(bed.paused).toBe(true);

      mute.setMasterMuted(false);
      expect(bed.playCalls).toBe(0);
      expect(bed.paused).toBe(true);
    },
  );

  it(
    'a second unmute does not re-play the same element',
    { timeout: 20_000 },
    async () => {
      const bed = new FakeMedia({ playing: true, dataset: { amojiAudio: '1' } });
      browser = installBrowser([bed]);
      const mute = await loadMasterMute();

      mute.setMasterMuted(true);
      await mute.silenceAllOutputs();
      mute.setMasterMuted(false);
      expect(bed.playCalls).toBe(1);

      // restoreOutputsAfterUnmute() is the async backup after the sync kick.
      await mute.restoreOutputsAfterUnmute();
      mute.kickOutputsSyncAfterUnmute();
      expect(bed.playCalls).toBe(1);
    },
  );
});
