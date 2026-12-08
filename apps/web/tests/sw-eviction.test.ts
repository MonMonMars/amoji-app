import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

// r2026-12-08 — behavioral guard for the self-destructing worker.
// Boot public/sw.js in a sandbox and drive install/activate. The old suite
// tested offline eviction; the new contract is: literally every cache is
// deleted, the registration is removed, clients are claimed and navigated,
// and nothing is ever intercepted.
const here = dirname(fileURLToPath(import.meta.url));
const SW_SOURCE = readFileSync(join(here, '../public/sw.js'), 'utf8');
const SCOPE = 'https://example.test/amoji-app/';

interface Booted {
  handlers: Record<string, (e: unknown) => void>;
  events: string[];
  navigated: string[];
  state: { unregistered: boolean; claimed: boolean; skipWaiting: boolean };
  caches: Map<string, boolean>;
}

function bootSw(): Booted {
  const events: string[] = [];
  const navigated: string[] = [];
  const caches = new Map<string, boolean>([
    ['amoji-r2026-12-07.379', true],
    ['some-other-shell', true],
  ]);
  const handlers: Record<string, (e: unknown) => void> = {};
  const state = {
    unregistered: false,
    claimed: false,
    skipWaiting: false,
  };

  const self = {
    registration: {
      scope: SCOPE,
      unregister: () => {
        events.push('unregister');
        state.unregistered = true;
        return Promise.resolve(true);
      },
    },
    location: { origin: new URL(SCOPE).origin },
    skipWaiting: () => {
      events.push('skipWaiting');
      state.skipWaiting = true;
      return Promise.resolve();
    },
    clients: {
      claim: () => {
        events.push('claim');
        state.claimed = true;
        return Promise.resolve();
      },
      matchAll: () =>
        Promise.resolve([
          {
            url: `${SCOPE}chat`,
            navigate: (url: string) => {
              navigated.push(url);
              return Promise.resolve(null);
            },
          },
          // A client with no navigate() must not break the clean-up.
          { url: `${SCOPE}select` },
        ]),
    },
    addEventListener(type: string, fn: (e: unknown) => void) {
      handlers[type] = fn;
    },
  };

  const cacheStorage = {
    keys: () => Promise.resolve(Array.from(caches.keys())),
    delete: (name: string) => {
      events.push(`delete:${name}`);
      return Promise.resolve(caches.delete(name));
    },
    open: () => {
      throw new Error('the self-destructing worker must never open a cache');
    },
  };

  const sandbox = { self, caches: cacheStorage, URL, Promise, console };
  vm.createContext(sandbox);
  vm.runInContext(SW_SOURCE, sandbox);

  return { handlers, events, navigated, caches, state };
}

async function run(booted: Booted, type: string): Promise<void> {
  let work: Promise<unknown> = Promise.resolve();
  booted.handlers[type]!({
    waitUntil: (p: Promise<unknown>) => {
      work = p;
    },
  });
  await work;
}

describe('self-destructing service worker (behaviour)', () => {
  it('skips waiting on install without precaching', async () => {
    const booted = bootSw();
    await run(booted, 'install');
    expect(booted.state.skipWaiting).toBe(true);
    expect(booted.events).toEqual(['skipWaiting']);
  });

  it('deletes every cache, then unregisters itself, claims and navigates clients', async () => {
    const booted = bootSw();
    await run(booted, 'activate');

    expect(booted.caches.size).toBe(0);
    expect(booted.events.slice(0, 2)).toEqual([
      'delete:amoji-r2026-12-07.379',
      'delete:some-other-shell',
    ]);
    expect(booted.events.indexOf('unregister')).toBeGreaterThan(
      booted.events.indexOf('delete:some-other-shell'),
    );
    expect(booted.state.unregistered).toBe(true);
    expect(booted.state.claimed).toBe(true);
    expect(booted.navigated).toEqual([`${SCOPE}chat`]);
  });

  it('registers no fetch handler at all', () => {
    const booted = bootSw();
    expect(booted.handlers.fetch).toBeUndefined();
  });
});
