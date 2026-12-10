// Model prefetch — warm the HTTP cache with a character's VRM bytes WITHOUT
// parsing it.
//
// WHY NOT the Cache API and WHY NOT GLTFLoader:
//   The expensive part of opening a chat room is (1) downloading 11–25 MB over
//   the network and (2) parsing the glTF/VRM into three.js. This module attacks
//   only (1). Parsing 84 models would be far worse than the problem, so nothing
//   here constructs a GLTFLoader or a VRM — it only `fetch()`es the file so the
//   browser's own HTTP cache holds the bytes when CompanionCanvas asks for
//   them. The cache is shared with GLTFLoader/FileLoader because both go
//   through the same URL and the browser cache is keyed by URL, not by caller.
//
//   The Cache API was considered and rejected: the self-destruct service worker
//   (`public/sw.js`) has NO fetch handler, so a `caches.put()` entry would never
//   be read by the loader. It would double-store every model and add a revision
//   key that can go stale. The CDN sends `Cache-Control: public, max-age=
//   31536000, immutable` (probed 2026-12-10), and GitHub Pages serves the two
//   same-origin exceptions with `max-age=600` + `ETag`, so a plain default-mode
//   `fetch` is what actually lands in the cache the loader reads.
//
//   Default cache mode (not `force-cache`) is deliberate: `force-cache` would
//   keep serving a stale same-origin `want/a01-shino.vrm` after a redeploy that
//   reused the filename. Default mode revalidates past max-age.
//
// BUDGET — this is someone's mobile data, not free:
//   A CDN character is 11–25 MB (a64 is 42 MB but same-origin). Eagerly warming
//   84 models is hundreds of megabytes. The policy is therefore:
//     * only the character that is about to be opened is warmed,
//     * one download at a time (a second parallel 20 MB pull would compete with
//       the model the chat room is actually waiting for),
//     * a hard session cap, and
//     * a full stop on `saveData` / `2g` / `slow-2g`.
//   A cache hit is charged at its streamed byte count, so the cap can be
//   reached without spending data; that is the safe direction (we stop early).
//
// Nothing here throws into a render: every entry point returns a decision and
// all network errors are swallowed into the entry state.

import { modelUrl } from './asset';

/** A card must be held this long before its model is warmed (owner brief:
 *  400–600 ms; 500 ms is short enough to feel immediate, long enough that a
 *  swipe through the fan does not start a download). */
export const MODEL_DWELL_MS = 500;

/** One at a time. Two parallel 20 MB pulls delay the character the user is
 *  actually waiting for; the cap is a ceiling, not a target. */
export const MODEL_PREFETCH_CONCURRENCY = 1;

/** Bytes this session may stream for prefetching, cache hits included. 64 MiB
 *  fits the default (14.9 MB) plus two or three 15–25 MB characters, and is
 *  small enough that a whole cast can never be pulled by accident. */
export const MODEL_PREFETCH_SESSION_CAP_BYTES = 64 * 1024 * 1024;

/** Do not START a download unless at least this much budget is left — a model
 *  that cannot finish is wasted data, so a nearly-spent session stops rather
 *  than starting a 20 MB pull it will abort halfway. */
export const MODEL_PREFETCH_MIN_REMAINING_BYTES = 8 * 1024 * 1024;

/** Waiting entries; further requests are ignored (they are speculative and the
 *  user can always tap, which starts one). */
export const MODEL_PREFETCH_QUEUE_MAX = 4;

export interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

export type PrefetchGate = 'ok' | 'save-data' | 'slow-network';

/**
 * The network honesty gate. `saveData` means the user explicitly asked us not
 * to spend data; 2g/slow-2g means one model would take minutes and delay the
 * real load. Both skip the prefetch entirely — the chat still loads the model
 * through its normal loader, just without the head start.
 */
export function prefetchGate(conn?: NetworkInformationLike | null): PrefetchGate {
  if (!conn) return 'ok';
  if (conn.saveData === true) return 'save-data';
  const type = (conn.effectiveType ?? '').toLowerCase();
  if (type === 'slow-2g' || type === '2g') return 'slow-network';
  return 'ok';
}

/** Read the browser's Network Information API without assuming it exists
 *  (Safari still ships it only behind a flag / not at all). */
export function browserNetworkInformation(): NetworkInformationLike | undefined {
  try {
    const nav = typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { connection?: NetworkInformationLike });
    return nav?.connection;
  } catch {
    return undefined;
  }
}

/** Only VRM/GLB files are prefetched. A caller that passes a portrait URL by
 *  mistake must not spend the budget on it. */
export function isModelUrl(url?: string | null): url is string {
  if (!url) return false;
  return /\.(vrm|glb)(?:[?#]|$)/i.test(url);
}

export type PrefetchSkipReason =
  | 'no-url'
  | 'not-a-model'
  | 'unsupported'
  | 'save-data'
  | 'slow-network'
  | 'already-warm'
  | 'in-flight'
  | 'queued'
  | 'queue-full'
  | 'budget'
  | 'aborted';

export type PrefetchResult =
  | { accepted: true; url: string; state: 'started' | 'queued' }
  | { accepted: false; reason: PrefetchSkipReason };

export interface ModelPrefetchStats {
  bytesSpent: number;
  warmed: number;
  inFlight: number;
  queued: number;
}

export interface DwellClock {
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
}

export interface ModelPrefetchDeps {
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
  network?: () => NetworkInformationLike | undefined;
  /** Bytes the browser actually transferred for a URL (0 on a cache hit).
   *  Defaults to the PerformanceResourceTiming entry, then to streamed bytes. */
  transferredBytes?: (url: string) => number | undefined;
  /** Overrides exist for unit tests that need a small budget; production uses
   *  the module constants above. */
  sessionCapBytes?: number;
  minRemainingBytes?: number;
  concurrency?: number;
  queueMax?: number;
}

type Entry = {
  url: string;
  state: 'queued' | 'running';
  controller: AbortController | null;
  waiters: number;
  detach: Array<() => void>;
};

class BudgetExceeded extends Error {}

function defaultTransferredBytes(url: string): number | undefined {
  try {
    if (typeof performance === 'undefined' || typeof performance.getEntriesByName !== 'function') return undefined;
    const entries = performance.getEntriesByName(url);
    const last = entries[entries.length - 1] as PerformanceResourceTiming | undefined;
    if (!last || typeof last.transferSize !== 'number') return undefined;
    return last.transferSize;
  } catch {
    return undefined;
  }
}

export function createModelPrefetcher(deps: ModelPrefetchDeps = {}) {
  const doFetch = deps.fetch ?? (typeof fetch === 'function' ? fetch.bind(globalThis as unknown as object) : undefined);
  const network = deps.network ?? browserNetworkInformation;
  const transferredBytes = deps.transferredBytes ?? defaultTransferredBytes;

  const warmed = new Set<string>();
  const entries = new Map<string, Entry>();
  const queue: string[] = [];
  const capBytes = deps.sessionCapBytes ?? MODEL_PREFETCH_SESSION_CAP_BYTES;
  const minRemaining = deps.minRemainingBytes ?? MODEL_PREFETCH_MIN_REMAINING_BYTES;
  const concurrency = Math.max(1, deps.concurrency ?? MODEL_PREFETCH_CONCURRENCY);
  const queueMax = Math.max(1, deps.queueMax ?? MODEL_PREFETCH_QUEUE_MAX);
  let bytesSpent = 0;
  let running = 0;
  // Bumped by reset(): a download still in flight from before a reset must not
  // charge the fresh (test) budget when its abort surfaces.
  let generation = 0;

  const remaining = () => Math.max(0, capBytes - bytesSpent);

  const stats = (): ModelPrefetchStats => ({
    bytesSpent,
    warmed: warmed.size,
    inFlight: running,
    queued: queue.length,
  });

  const settle = (entry: Entry) => {
    for (const off of entry.detach.splice(0)) {
      try {
        off();
      } catch {
        /* listener already gone */
      }
    }
    entries.delete(entry.url);
  };

  const pump = () => {
    while (running < concurrency && queue.length > 0) {
      const url = queue[0]!;
      const entry = entries.get(url);
      if (!entry || entry.state !== 'queued') {
        queue.shift();
        continue;
      }
      if (remaining() < minRemaining) {
        // A model that cannot finish is wasted data: drop it, spend nothing.
        queue.shift();
        settle(entry);
        continue;
      }
      queue.shift();
      entry.state = 'running';
      running += 1;
      void run(entry);
    }
  };

  const readResponse = async (
    res: Response,
    budgetLeft: number,
    onBytes: (bytes: number) => void,
  ): Promise<number> => {
    const declared = Number(res.headers?.get?.('content-length')) || 0;
    // Decide BEFORE reading a byte: a model larger than the budget left would
    // be aborted halfway, so the honest move is to spend nothing at all.
    if (declared > budgetLeft) throw new BudgetExceeded();
    const body = res.body;
    if (!body || typeof body.getReader !== 'function') {
      // Tests and bodiless responses: there is nothing to stream.
      if (typeof res.arrayBuffer === 'function' && declared === 0) {
        try {
          await res.arrayBuffer();
        } catch {
          /* body already consumed */
        }
      }
      return declared;
    }
    const reader = body.getReader();
    let read = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      read += value?.byteLength ?? 0;
      onBytes(read);
      if (read > budgetLeft) {
        // Only reachable when Content-Length is absent or lies (chunked
        // transfer). Stop here; the overshoot is at most one chunk.
        try {
          await reader.cancel();
        } catch {
          /* ignore */
        }
        throw new BudgetExceeded();
      }
    }
    return read || declared;
  };

  const run = async (entry: Entry) => {
    const controller = new AbortController();
    const gen = generation;
    entry.controller = controller;
    const budgetLeft = remaining();
    // Bytes actually charged for this entry. `onBytes` updates it as the body
    // streams so an abort mid-download is still accounted for honestly.
    let charged = 0;
    try {
      if (!doFetch) throw new Error('fetch unavailable');
      const init: RequestInit = { cache: 'default', signal: controller.signal };
      // Chromium honours this; other engines ignore it. Warmed after paint, so
      // it must never outrank the visible work even where it is supported.
      (init as RequestInit & { priority?: 'low' }).priority = 'low';
      const res = await doFetch(entry.url, init);
      if (!res || !res.ok) throw new Error(`HTTP ${res?.status ?? 0}`);
      const streamed = await readResponse(res, budgetLeft, (bytes) => {
        charged = bytes;
      });
      // A cache hit reports transferSize 0 even though bytes streamed out of
      // the disk cache; charge what the browser actually moved on the wire.
      const transferred = transferredBytes(entry.url);
      charged = typeof transferred === 'number' ? transferred : streamed;
      if (gen === generation) {
        bytesSpent += Math.max(0, charged);
        warmed.add(entry.url);
      }
    } catch {
      // Budget exceeded, HTTP error, abort, offline: none of these may surface.
      if (gen === generation) bytesSpent += Math.max(0, charged);
    } finally {
      entry.controller = null;
      settle(entry);
      running = Math.max(0, running - 1);
      pump();
    }
  };

  const attachWaiter = (entry: Entry, signal: AbortSignal | undefined) => {
    if (!signal) {
      entry.waiters += 1;
      return;
    }
    if (signal.aborted) {
      // Caller already navigated away.
      throw Object.assign(new Error('aborted'), { code: 'aborted' as const });
    }
    entry.waiters += 1;
    const onAbort = () => {
      entry.waiters = Math.max(0, entry.waiters - 1);
      if (entry.waiters > 0) return;
      // The last interested caller left: stop spending data on it.
      if (entry.state === 'queued') {
        const at = queue.indexOf(entry.url);
        if (at >= 0) queue.splice(at, 1);
        settle(entry);
      } else {
        try {
          entry.controller?.abort();
        } catch {
          /* ignore */
        }
      }
    };
    signal.addEventListener('abort', onAbort, { once: true });
    entry.detach.push(() => signal.removeEventListener('abort', onAbort));
  };

  const prefetch = (url?: string | null, opts?: { signal?: AbortSignal }): PrefetchResult => {
    if (!url) return { accepted: false, reason: 'no-url' };
    if (!isModelUrl(url)) return { accepted: false, reason: 'not-a-model' };
    if (!doFetch) return { accepted: false, reason: 'unsupported' };

    const gate = prefetchGate(network());
    if (gate === 'save-data') return { accepted: false, reason: 'save-data' };
    if (gate === 'slow-network') return { accepted: false, reason: 'slow-network' };

    if (warmed.has(url)) return { accepted: false, reason: 'already-warm' };

    const existing = entries.get(url);
    if (existing) {
      try {
        attachWaiter(existing, opts?.signal);
      } catch {
        return { accepted: false, reason: 'aborted' };
      }
      return { accepted: false, reason: existing.state === 'running' ? 'in-flight' : 'queued' };
    }

    if (remaining() < minRemaining) return { accepted: false, reason: 'budget' };
    if (queue.length + running >= queueMax) return { accepted: false, reason: 'queue-full' };

    const entry: Entry = { url, state: 'queued', controller: null, waiters: 0, detach: [] };
    try {
      attachWaiter(entry, opts?.signal);
    } catch {
      return { accepted: false, reason: 'aborted' };
    }
    entries.set(url, entry);
    queue.push(url);
    pump();
    return { accepted: true, url, state: entries.get(url)?.state === 'running' ? 'started' : 'queued' };
  };

  /** SPECULATIVE warming: the URL + the character's `model` field, with the
   *  same base-path handling CompanionCanvas uses. */
  const prefetchCharacter = (model?: string, opts?: { signal?: AbortSignal }): PrefetchResult =>
    prefetch(modelUrl(model), opts);

  const cancel = (url?: string | null): void => {
    if (!url) return;
    const entry = entries.get(url);
    if (!entry) return;
    const at = queue.indexOf(url);
    if (at >= 0) queue.splice(at, 1);
    if (entry.state === 'running') {
      try {
        entry.controller?.abort();
      } catch {
        /* ignore */
      }
      // `run` settles on abort; pump from its finally.
      return;
    }
    settle(entry);
  };

  const isWarm = (url?: string | null): boolean => Boolean(url && warmed.has(url));

  const reset = (): void => {
    generation += 1;
    for (const entry of [...entries.values()]) cancel(entry.url);
    queue.length = 0;
    entries.clear();
    warmed.clear();
    bytesSpent = 0;
    running = 0;
  };

  return { prefetch, prefetchCharacter, cancel, isWarm, stats, reset, remaining };
}

/** Process-wide instance: one budget for the whole session, shared by every
 *  surface that warms (the board today, anything else tomorrow). */
export const modelPrefetch = createModelPrefetcher();

export function prefetchModel(url?: string | null, opts?: { signal?: AbortSignal }): PrefetchResult {
  return modelPrefetch.prefetch(url, opts);
}

export function prefetchCharacterModel(model?: string, opts?: { signal?: AbortSignal }): PrefetchResult {
  return modelPrefetch.prefetchCharacter(model, opts);
}

export function cancelModelPrefetch(url?: string | null): void {
  modelPrefetch.cancel(url);
}

export function isModelWarm(url?: string | null): boolean {
  return modelPrefetch.isWarm(url);
}

export function modelPrefetchStats(): ModelPrefetchStats {
  return modelPrefetch.stats();
}

/** Test seam: a clean budget/dedupe state between unit tests. */
export function __resetModelPrefetchForTests(): void {
  modelPrefetch.reset();
}

/**
 * Arm a dwell timer. Returns the cancel function; the caller MUST call it on
 * pointer-leave / selection change. Firing is one-shot.
 *
 * Pure with an injected clock so the threshold can be unit-tested without
 * mounting a component or faking global timers.
 */
export function scheduleDwellPrefetch(opts: {
  url?: string | null;
  thresholdMs?: number;
  onFire: (url: string) => void;
  clock?: DwellClock;
}): () => void {
  const clock: DwellClock = opts.clock ?? {
    setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
    clearTimeout: (handle) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
  };
  const url = opts.url;
  if (!url) return () => undefined;
  const threshold = Math.max(0, opts.thresholdMs ?? MODEL_DWELL_MS);
  const handle = clock.setTimeout(() => opts.onFire(url), threshold);
  return () => clock.clearTimeout(handle);
}

/**
 * Run `fn` after the first paint, on idle when the browser has the API.
 * Never in front of the paint: the board's cards and START must not wait for a
 * 15 MB download to be scheduled.
 */
export function runWhenIdle(fn: () => void, timeoutMs = 2_000): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
    cancelIdleCallback?: (handle: number) => void;
  };
  if (typeof w.requestIdleCallback === 'function') {
    const handle = w.requestIdleCallback(fn, { timeout: timeoutMs });
    return () => w.cancelIdleCallback?.(handle);
  }
  const handle = globalThis.setTimeout(fn, Math.min(timeoutMs, 1_200));
  return () => globalThis.clearTimeout(handle);
}
