import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_REVISION } from '../lib/revision';

// r2026-12-08 — NO STALE CACHE.
//
// The old offline-first worker pinned returning devices to a stale app shell
// (page rendered, no voice, nothing clickable). It is replaced by a worker
// whose ONLY job is to heal those devices and then remove itself:
//   install  → skipWaiting()
//   activate → delete EVERY cache on this origin, unregister this
//              registration, claim and navigate the open clients
// There is no precache, no fetch handler and no cache write any more.
const here = dirname(fileURLToPath(import.meta.url));
const sw = readFileSync(join(here, '../public/sw.js'), 'utf8');

describe('self-destructing service worker', () => {
  it('keeps the revision stamp in the three-literal check shape', () => {
    expect(sw).toContain(`var CACHE = 'amoji-${APP_REVISION}'`);
  });

  it('takes over immediately on install and precaches nothing', () => {
    expect(sw).toContain("addEventListener('install'");
    expect(sw).toContain('self.skipWaiting()');
    expect(sw).not.toContain('cache.add(');
    expect(sw).not.toContain('var SHELL');
  });

  it('deletes every cache this origin owns on activate', () => {
    expect(sw).toMatch(/caches\s*\.keys\(\)/);
    // No `amoji-` / CACHE filter: every stale store must go, whoever wrote it.
    expect(sw).toContain('keys.map');
    expect(sw).toContain('caches.delete(key)');
    expect(sw).not.toContain("k.indexOf('amoji-')");
    expect(sw).not.toContain('k !== CACHE');
  });

  it('unregisters itself, claims clients and navigates them out', () => {
    expect(sw).toContain('self.registration.unregister()');
    expect(sw).toContain('self.clients.claim()');
    expect(sw).toMatch(/self\.clients\s*\.matchAll\(\{ type: 'window', includeUncontrolled: true \}\)/);
    expect(sw).toContain('client.navigate(client.url)');
  });

  it('never intercepts a request (no fetch handler, no cache writes)', () => {
    expect(sw).not.toContain("addEventListener('fetch'");
    expect(sw).not.toContain('cache.put(');
    expect(sw).not.toContain('respondWith(');
  });
});
