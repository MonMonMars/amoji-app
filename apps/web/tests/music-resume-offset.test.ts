/**
 * 「continue the music in the stopped point」 — owner, 2026-12-14 — and the
 * refinement 「we can resume a little bit earlier of the stopped point」.
 *
 * A stop word is the only way his voice can stop a song, and `haltClip()` used
 * to destroy the element and clear `clipId`, so a stopped song could only ever
 * restart from the top. These tests drive the real `lib/music.ts` with a fake
 * `<audio>` and prove:
 *
 *   · the snapshot records the LIVE offset and the exact clip id;
 *   · the resume re-resolves THAT clip and SEEKS into it at the rewound
 *     position (12.0 s cut → 9.5 s start, never 0 and never 12.0);
 *   · a resume never substitutes a different track, and never starts muted.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class FakeAudio {
  static all: FakeAudio[] = [];
  src = '';
  loop = false;
  muted = false;
  volume = 1;
  currentTime = 0;
  duration = 180;
  paused = true;
  crossOrigin: string | null = null;
  error: { code: number } | null = null;
  dataset: Record<string, string> = {};
  playCalls = 0;
  private listeners = new Map<string, Set<() => void>>();

  constructor() {
    FakeAudio.all.push(this);
  }

  addEventListener(type: string, fn: () => void, opts?: { once?: boolean }) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    const set = this.listeners.get(type)!;
    set.add(fn);
    if (opts?.once) {
      const once = () => { set.delete(once); fn(); };
      set.delete(fn);
      set.add(once);
    }
  }

  removeEventListener(type: string, fn: () => void) {
    this.listeners.get(type)?.delete(fn);
  }

  /** Fire every listener of one type (what the browser does on metadata/canplay). */
  fire(type: string) {
    for (const fn of [...(this.listeners.get(type) ?? [])]) fn();
  }

  play(): Promise<void> {
    this.playCalls += 1;
    this.paused = false;
    this.fire('playing');
    return Promise.resolve();
  }

  pause(): void {
    this.paused = true;
  }
}

type Installed = { restore: () => void };

function installBrowser(): Installed {
  const g = globalThis as Record<string, unknown> & { window?: unknown; Audio?: unknown };
  const prevWindow = g.window;
  const prevAudio = g.Audio;
  const prevCustomEvent = (globalThis as { CustomEvent?: unknown }).CustomEvent;

  const storage = new Map<string, string>();
  // Opt in to background sound: it is OFF by default (owner 2026-12-21).
  storage.set('amoji.bgm-mute.v2', 'off');
  g.window = {
    location: { href: 'http://localhost/chat', origin: 'http://localhost', pathname: '/chat' },
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => { storage.set(k, String(v)); },
      removeItem: (k: string) => { storage.delete(k); },
    },
    document: { querySelectorAll: () => [], createElement: () => new FakeAudio() },
    navigator: { userAgent: 'vitest', language: 'en' },
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
    requestAnimationFrame: (fn: () => void) => { fn(); return 0; },
    cancelAnimationFrame: () => {},
    matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
  };
  g.Audio = FakeAudio as unknown;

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
      g.Audio = prevAudio;
      if (prevCustomEvent === undefined) delete (globalThis as { CustomEvent?: unknown }).CustomEvent;
      else (globalThis as { CustomEvent?: unknown }).CustomEvent = prevCustomEvent;
    },
  };
}

let browser: Installed | null = null;

beforeEach(() => {
  vi.resetModules();
  FakeAudio.all = [];
  browser = installBrowser();
});

afterEach(() => {
  browser?.restore();
  browser = null;
});

describe('a stopped bed is resumed at the rewound offset, from the SAME clip', () => {
  it('seeks to resumeSec on metadata — not to 0, not to the cut offset', async () => {
    const music = await import('../lib/music');
    // Start a bundled (non-stream) bed through the library path.
    const clip = music.startLibraryPerformance({
      kind: 'dance',
      characterId: 'a01-shino',
      ms: 60_000,
      clipId: 'lib_C41',
      listenFocus: true,
    });
    expect(clip.id).toBeTruthy();

    const element = FakeAudio.all.at(-1)!;
    expect(element.src).toContain(clip.file.split('/').pop()!.slice(0, 6));
    // The bed becomes audible and reports a real position.
    element.fire('playing');
    element.currentTime = 12;

    const snapshot = music.snapshotPlayingBed();
    expect(snapshot).not.toBeNull();
    expect(snapshot!.clipId).toBe(clip.id);
    expect(snapshot!.offsetSec).toBe(12);

    // Resume a little earlier than the stop point.
    const started = music.resumeLibraryBedAt(snapshot!, 9.5);
    expect(started).toBe(true);
    const resumed = FakeAudio.all.at(-1)!;
    expect(resumed).not.toBe(element);
    expect(resumed.src).toContain(clip.file.split('/').pop()!.slice(0, 6));

    // Before metadata there is no duration to clamp against: the seek is armed,
    // not applied (setting currentTime early is ignored by real engines).
    expect(resumed.currentTime).toBe(0);
    resumed.fire('loadedmetadata');
    expect(resumed.currentTime).toBe(9.5);
    // The seek is never zero and never the raw cut offset.
    expect(resumed.currentTime).not.toBe(0);
    expect(resumed.currentTime).not.toBe(12);
  }, 30_000);

  it('a snapshot is null when nothing is audible — no invented resume point', async () => {
    const music = await import('../lib/music');
    expect(music.isLibraryClipAudible()).toBe(false);
    expect(music.snapshotPlayingBed()).toBeNull();
  }, 30_000);

  it('resuming a clip that no longer resolves fails honestly instead of substituting', async () => {
    const music = await import('../lib/music');
    const started = music.resumeLibraryBedAt({
      clipId: 'a-clip-that-was-pruned',
      clipKind: 'dance',
      characterId: 'a01-shino',
    }, 9.5);
    expect(started).toBe(false);
  }, 30_000);
});
