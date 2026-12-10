// Model prefetch — the decision logic that decides whether mobile data is
// spent, and the mechanics that make the second load a cache read.
//
// These are deliberately unit tests with injected fetch/network/clock: no
// browser, no VRM, no network. The real cache-hit proof is a separate probe
// (see docs/OWNER_JOB_LEDGER.md J-090), because a Node test can assert our
// intent but cannot prove the browser stored 15 MB.
import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  MODEL_DWELL_MS,
  MODEL_PREFETCH_SESSION_CAP_BYTES,
  __resetModelPrefetchForTests,
  createModelPrefetcher,
  isModelUrl,
  modelPrefetchStats,
  prefetchGate,
  prefetchModel,
  scheduleDwellPrefetch,
} from '../lib/model-prefetch';

const A = 'https://cdn.example/vrm/a01-shino.vrm';
const B = 'https://cdn.example/vrm/a02-shibu.vrm';
const C = 'https://cdn.example/vrm/a03-fumiriya.vrm';

/** Response whose declared Content-Length is `bytes`, with no streamed body. */
function declared(bytes: number): Response {
  return {
    ok: true,
    status: 200,
    headers: { get: (name: string) => (name.toLowerCase() === 'content-length' ? String(bytes) : null) },
    body: null,
    arrayBuffer: async () => new ArrayBuffer(0),
  } as unknown as Response;
}

/** Response that really streams `bytes` in `chunk`-sized pieces.
 *  `declaredBytes < 0` means "no Content-Length" (chunked transfer). */
function streamed(bytes: number, chunk = 32, declaredBytes = bytes): Response {
  let sent = 0;
  return {
    ok: true,
    status: 200,
    headers: {
      get: (name: string) => {
        if (name.toLowerCase() !== 'content-length') return null;
        return declaredBytes < 0 ? null : String(declaredBytes);
      },
    },
    body: {
      getReader: () => ({
        read: async () => {
          if (bytes >= 0 && sent >= bytes) return { done: true, value: undefined };
          const n = bytes < 0 ? chunk : Math.min(chunk, bytes - sent);
          sent += n;
          return { done: false, value: new Uint8Array(n) };
        },
        cancel: async () => undefined,
      }),
    },
    arrayBuffer: async () => new ArrayBuffer(0),
  } as unknown as Response;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  __resetModelPrefetchForTests();
});

describe('prefetchGate — the mobile-data honesty gate', () => {
  it('refuses when the user asked for Save-Data', () => {
    expect(prefetchGate({ saveData: true, effectiveType: '4g' })).toBe('save-data');
  });

  it('refuses on 2g and slow-2g', () => {
    expect(prefetchGate({ effectiveType: '2g' })).toBe('slow-network');
    expect(prefetchGate({ effectiveType: 'slow-2g' })).toBe('slow-network');
    expect(prefetchGate({ effectiveType: 'SLOW-2G' })).toBe('slow-network');
  });

  it('allows 3g / 4g / unknown and a missing Network Information API', () => {
    expect(prefetchGate({ effectiveType: '3g' })).toBe('ok');
    expect(prefetchGate({ effectiveType: '4g' })).toBe('ok');
    expect(prefetchGate({ effectiveType: undefined })).toBe('ok');
    expect(prefetchGate(undefined)).toBe('ok');
    expect(prefetchGate(null)).toBe('ok');
  });
});

describe('isModelUrl', () => {
  it('accepts VRM/GLB with an optional query or hash, rejects other assets', () => {
    expect(isModelUrl('https://cdn.example/vrm/a.vrm')).toBe(true);
    expect(isModelUrl('/amoji-app/models/want/a.vrm?x=1')).toBe(true);
    expect(isModelUrl('https://cdn.example/vrm/a.GLB')).toBe(true);
    expect(isModelUrl('https://cdn.example/portraits/a.png')).toBe(false);
    expect(isModelUrl('https://cdn.example/vrm/a.vrm.bak')).toBe(false);
    expect(isModelUrl(undefined)).toBe(false);
    expect(isModelUrl('')).toBe(false);
  });
});

describe('gates stop the request before any byte is fetched', () => {
  it('issues no fetch under Save-Data', () => {
    const fetchSpy = vi.fn(async () => streamed(10));
    const prefetcher = createModelPrefetcher({ fetch: fetchSpy, network: () => ({ saveData: true }) });
    expect(prefetcher.prefetch(A)).toEqual({ accepted: false, reason: 'save-data' });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(prefetcher.stats().bytesSpent).toBe(0);
  });

  it('issues no fetch on 2g', () => {
    const fetchSpy = vi.fn(async () => streamed(10));
    const prefetcher = createModelPrefetcher({ fetch: fetchSpy, network: () => ({ effectiveType: '2g' }) });
    expect(prefetcher.prefetch(A)).toEqual({ accepted: false, reason: 'slow-network' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('issues no fetch for a non-model URL', () => {
    const fetchSpy = vi.fn(async () => streamed(10));
    const prefetcher = createModelPrefetcher({ fetch: fetchSpy, network: () => undefined });
    expect(prefetcher.prefetch('https://cdn.example/portraits/a.png')).toEqual({
      accepted: false,
      reason: 'not-a-model',
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('dedupe — one download per URL per session', () => {
  it('reports in-flight instead of starting a second request, then already-warm', async () => {
    const gate = deferred<Response>();
    const fetchSpy = vi.fn(() => gate.promise);
    const prefetcher = createModelPrefetcher({ fetch: fetchSpy, network: () => undefined });

    expect(prefetcher.prefetch(A)).toMatchObject({ accepted: true, state: 'started' });
    expect(prefetcher.prefetch(A)).toEqual({ accepted: false, reason: 'in-flight' });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    gate.resolve(streamed(64));
    await flush();
    expect(prefetcher.isWarm(A)).toBe(true);
    expect(prefetcher.prefetch(A)).toEqual({ accepted: false, reason: 'already-warm' });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});

describe('concurrency and queue — bounded, never 84 at once', () => {
  it('runs one download at a time and starts the queued one when it finishes', async () => {
    const first = deferred<Response>();
    const fetchSpy = vi.fn((url: string) => (url === A ? first.promise : Promise.resolve(streamed(16))));
    const prefetcher = createModelPrefetcher({ fetch: fetchSpy, network: () => undefined, concurrency: 1 });

    expect(prefetcher.prefetch(A)).toMatchObject({ accepted: true, state: 'started' });
    expect(prefetcher.prefetch(B)).toMatchObject({ accepted: true, state: 'queued' });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(prefetcher.stats()).toMatchObject({ inFlight: 1, queued: 1 });

    first.resolve(streamed(16));
    await flush();
    await flush();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(prefetcher.stats()).toMatchObject({ inFlight: 0, queued: 0, warmed: 2 });
  });

  it('refuses past the queue cap rather than building an unbounded backlog', () => {
    const gate = deferred<Response>();
    const fetchSpy = vi.fn(() => gate.promise);
    const prefetcher = createModelPrefetcher({
      fetch: fetchSpy,
      network: () => undefined,
      concurrency: 1,
      queueMax: 2,
    });
    expect(prefetcher.prefetch(A).accepted).toBe(true);
    expect(prefetcher.prefetch(B).accepted).toBe(true);
    expect(prefetcher.prefetch(C)).toEqual({ accepted: false, reason: 'queue-full' });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});

describe('budget — a hard session cap, spent honestly', () => {
  it('stops admitting new models when less than the minimum is left', async () => {
    const prefetcher = createModelPrefetcher({
      fetch: async () => declared(60),
      network: () => undefined,
      sessionCapBytes: 100,
      minRemainingBytes: 50,
    });
    expect(prefetcher.prefetch(A)).toMatchObject({ accepted: true });
    await flush();
    await flush();
    expect(prefetcher.stats().bytesSpent).toBe(60);
    // 40 bytes left is below the 50-byte minimum: spend nothing, start nothing.
    expect(prefetcher.prefetch(B)).toEqual({ accepted: false, reason: 'budget' });
  });

  it('reads no body when Content-Length alone already exceeds the budget', async () => {
    const read = vi.fn(async () => ({ done: true, value: undefined }));
    const prefetcher = createModelPrefetcher({
      fetch: async () =>
        ({
          ok: true,
          status: 200,
          headers: { get: () => '200' },
          body: { getReader: () => ({ read, cancel: async () => undefined }) },
          arrayBuffer: async () => new ArrayBuffer(0),
        }) as unknown as Response,
      network: () => undefined,
      sessionCapBytes: 100,
      minRemainingBytes: 10,
    });
    expect(prefetcher.prefetch(A)).toMatchObject({ accepted: true });
    await flush();
    await flush();
    expect(read).not.toHaveBeenCalled();
    expect(prefetcher.isWarm(A)).toBe(false);
    expect(prefetcher.stats()).toMatchObject({ bytesSpent: 0, inFlight: 0 });
  });

  it('hard-stops a chunked body that overruns the budget', async () => {
    const prefetcher = createModelPrefetcher({
      fetch: async () => streamed(-1, 60, -1), // no Content-Length, 60-byte chunks
      network: () => undefined,
      sessionCapBytes: 100,
      minRemainingBytes: 10,
    });
    expect(prefetcher.prefetch(A)).toMatchObject({ accepted: true });
    await flush();
    await flush();
    expect(prefetcher.isWarm(A)).toBe(false);
    // Two chunks were already in flight; never an unbounded drain.
    expect(prefetcher.stats().bytesSpent).toBe(120);
  });

  it('charges a disk-cache hit at its real transferred bytes (0), and keeps the URL warm', async () => {
    const prefetcher = createModelPrefetcher({
      fetch: async () => declared(60),
      network: () => undefined,
      transferredBytes: () => 0,
      sessionCapBytes: 1_000,
      minRemainingBytes: 10,
    });
    prefetcher.prefetch(A);
    await flush();
    await flush();
    expect(prefetcher.isWarm(A)).toBe(true);
    expect(prefetcher.stats().bytesSpent).toBe(0);
  });

  it('exposes the shipped production cap as 64 MiB (three-ish models, never 84)', () => {
    expect(MODEL_PREFETCH_SESSION_CAP_BYTES).toBe(64 * 1024 * 1024);
  });
});

describe('cancellation — leaving a card stops the download', () => {
  it('drops a queued model without fetching it', async () => {
    const first = deferred<Response>();
    const fetchSpy = vi.fn((url: string) => (url === A ? first.promise : Promise.resolve(streamed(8))));
    const prefetcher = createModelPrefetcher({ fetch: fetchSpy, network: () => undefined, concurrency: 1 });
    prefetcher.prefetch(A);
    prefetcher.prefetch(B);
    prefetcher.cancel(B);
    first.resolve(streamed(8));
    await flush();
    await flush();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(prefetcher.isWarm(B)).toBe(false);
    expect(prefetcher.stats().queued).toBe(0);
  });

  it('aborts a running download and does not mark it warm', async () => {
    let aborted = false;
    const gate = deferred<Response>();
    const prefetcher = createModelPrefetcher({
      fetch: (_url, init) =>
        new Promise<Response>((resolve, reject) => {
          init.signal?.addEventListener('abort', () => {
            aborted = true;
            reject(new DOMException('aborted', 'AbortError'));
          });
          gate.promise.then(resolve, reject);
        }),
      network: () => undefined,
    });
    prefetcher.prefetch(A);
    prefetcher.cancel(A);
    await flush();
    expect(aborted).toBe(true);
    expect(prefetcher.isWarm(A)).toBe(false);
    expect(prefetcher.stats().inFlight).toBe(0);
  });

  it('a caller AbortSignal cancels the download when it is the last interested caller', async () => {
    let aborted = false;
    const prefetcher = createModelPrefetcher({
      fetch: (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => {
            aborted = true;
            reject(new DOMException('aborted', 'AbortError'));
          });
        }),
      network: () => undefined,
    });
    const controller = new AbortController();
    prefetcher.prefetch(A, { signal: controller.signal });
    controller.abort();
    await flush();
    expect(aborted).toBe(true);
    expect(prefetcher.isWarm(A)).toBe(false);
  });

  it('an already-aborted signal starts nothing', () => {
    const fetchSpy = vi.fn(async () => streamed(8));
    const prefetcher = createModelPrefetcher({ fetch: fetchSpy, network: () => undefined });
    const controller = new AbortController();
    controller.abort();
    expect(prefetcher.prefetch(A, { signal: controller.signal })).toEqual({
      accepted: false,
      reason: 'aborted',
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('failures never reach the caller', () => {
  it('a rejected fetch is swallowed: no throw, nothing warm, nothing charged', async () => {
    const prefetcher = createModelPrefetcher({
      fetch: async () => {
        throw new Error('offline');
      },
      network: () => undefined,
    });
    expect(() => prefetcher.prefetch(A)).not.toThrow();
    await flush();
    await flush();
    expect(prefetcher.isWarm(A)).toBe(false);
    expect(prefetcher.stats()).toMatchObject({ bytesSpent: 0, inFlight: 0, warmed: 0 });
  });

  it('an HTTP error is swallowed too', async () => {
    const prefetcher = createModelPrefetcher({
      fetch: async () => ({ ok: false, status: 503, headers: { get: () => null }, body: null }) as unknown as Response,
      network: () => undefined,
    });
    prefetcher.prefetch(A);
    await flush();
    await flush();
    expect(prefetcher.isWarm(A)).toBe(false);
  });
});

describe('dwell — a card must be held, not merely passed', () => {
  function fakeClock() {
    let now = 0;
    let next = 1;
    const timers = new Map<number, { at: number; fn: () => void }>();
    return {
      clock: {
        setTimeout: (fn: () => void, ms: number) => {
          const handle = next++;
          timers.set(handle, { at: now + ms, fn });
          return handle;
        },
        clearTimeout: (handle: unknown) => {
          timers.delete(handle as number);
        },
      },
      advance(ms: number) {
        now += ms;
        for (const [handle, timer] of [...timers]) {
          if (timer.at <= now) {
            timers.delete(handle);
            timer.fn();
          }
        }
      },
    };
  }

  it('does not fire below the threshold and fires exactly once at it', () => {
    const { clock, advance } = fakeClock();
    const onFire = vi.fn();
    scheduleDwellPrefetch({ url: A, thresholdMs: 500, onFire, clock });
    advance(499);
    expect(onFire).not.toHaveBeenCalled();
    advance(1);
    expect(onFire).toHaveBeenCalledTimes(1);
    expect(onFire).toHaveBeenCalledWith(A);
    advance(5_000);
    expect(onFire).toHaveBeenCalledTimes(1);
  });

  it('cancelling before the threshold prevents the warm', () => {
    const { clock, advance } = fakeClock();
    const onFire = vi.fn();
    const cancel = scheduleDwellPrefetch({ url: A, thresholdMs: 500, onFire, clock });
    advance(300);
    cancel();
    advance(1_000);
    expect(onFire).not.toHaveBeenCalled();
  });

  it('uses a 400–600 ms window by default (owner brief)', () => {
    expect(MODEL_DWELL_MS).toBeGreaterThanOrEqual(400);
    expect(MODEL_DWELL_MS).toBeLessThanOrEqual(600);
  });

  it('does nothing without a URL', () => {
    const onFire = vi.fn();
    const cancel = scheduleDwellPrefetch({ url: undefined, onFire });
    cancel();
    expect(onFire).not.toHaveBeenCalled();
  });
});

describe('prefetchCharacter applies the same URL mapping as the loader', () => {
  it('prefixes a relative model with /models and passes an absolute URL through', async () => {
    const seen: string[] = [];
    const prefetcher = createModelPrefetcher({
      fetch: async (url) => {
        seen.push(url);
        return streamed(4);
      },
      network: () => undefined,
    });
    prefetcher.prefetchCharacter('want/a01-shino.vrm');
    prefetcher.prefetchCharacter('https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a02-shibu.vrm');
    await flush();
    expect(seen).toEqual([
      '/models/want/a01-shino.vrm',
      'https://amoji-cast-cdn.monmonmars.workers.dev/vrm/a02-shibu.vrm',
    ]);
  });
});

describe('the process-wide singleton', () => {
  it('is the default path used by the board helpers and starts clean', () => {
    __resetModelPrefetchForTests();
    expect(modelPrefetchStats()).toEqual({ bytesSpent: 0, warmed: 0, inFlight: 0, queued: 0 });
    const result = prefetchModel('not-a-model.png');
    expect(result).toEqual({ accepted: false, reason: 'not-a-model' });
  });
});

describe('wiring - the three owner behaviours are actually attached', () => {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

  function source(relative: string): string {
    return fs.readFileSync(path.join(ROOT, relative), 'utf8');
  }

  it('(a) warms the initial card after paint: SelectionBoard uses runWhenIdle + the selected model ref', () => {
    const board = source('components/SelectionBoard.tsx');
    expect(board).toContain('runWhenIdle(() => {');
    expect(board).toContain('warmModel(selectedModel.current)');
    expect(board).toContain('selectedModel.current = character.model');
  });

  it('(b) a tap starts the model before navigation, and START re-warms the flushed pick', () => {
    const board = source('components/SelectionBoard.tsx');
    expect(board).toContain('warmModel(chosen.model)');
    expect(board).toContain('warmModel(characterById(next.character).model)');
    // The warm sits before router.push('/chat') in the START path.
    const go = board.slice(board.indexOf('const go = () =>'), board.indexOf("router.push('/chat')", board.indexOf('const go = () =>')));
    expect(go).toContain('warmModel(characterById(next.character).model)');
  });

  it('(c) a dwell arms a timer and leaving cancels it; the fan passes hover intent through', () => {
    const board = source('components/SelectionBoard.tsx');
    const fan = source('components/ArcFan.tsx');
    expect(board).toContain('scheduleDwellPrefetch({');
    expect(board).toContain('onHoverChange={onCardHover}');
    expect(board).toContain('return cancelDwell;');
    expect(fan).toContain('onPointerEnter={() => onHoverChange?.(item.id)}');
    expect(fan).toContain('onPointerLeave={() => onHoverChange?.(null)}');
  });

  it('cancels the superseded speculative model when the selection changes', () => {
    const board = source('components/SelectionBoard.tsx');
    expect(board).toContain('cancelModelPrefetch(warmStarted.current)');
  });

  it('the warmer never parses: no three / GLTF / VRM import or instantiation', () => {
    const module = source('lib/model-prefetch.ts');
    expect(module).not.toMatch(/from 'three'/);
    expect(module).not.toMatch(/from '@pixiv\/three-vrm/);
    expect(module).not.toMatch(/new GLTFLoader/);
    expect(module).not.toMatch(/new VRMLoaderPlugin/);
  });

  it('does not regress the loader: CompanionCanvas still resolves the same URL and keeps its token/watchdog', () => {
    const canvas = source('components/CompanionCanvas.tsx');
    expect(canvas).toContain('const url = modelUrl(cand) ?? `${ASSET_BASE}/models/${cand}`;');
    expect(canvas).toContain('token !== loadToken');
    expect(canvas).toContain('loadWatchdog');
    expect(canvas).toContain("onNoticeRef.current?.({ reason: 'asset' })");
    // No prefetch call added inside the loader itself; warming is a separate
    // surface so this module cannot throw into the render loop.
    expect(canvas).not.toContain('model-prefetch');
  });
});
