import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// r2026-12-08 — the component that used to REGISTER the worker now does the
// opposite: it unregisters every existing registration, deletes every cache,
// and registers nothing. The amber update banner is kept (baked revision vs
// network-only revision.txt), but it no longer depends on a worker update.
const here = dirname(fileURLToPath(import.meta.url));
const registrar = readFileSync(join(here, '../components/ServiceWorkerRegistrar.tsx'), 'utf8');

describe('ServiceWorkerRegistrar', () => {
  it('unregisters every existing worker on load', () => {
    expect(registrar).toContain('getRegistrations()');
    expect(registrar).toContain('.unregister()');
  });

  it('deletes every cache this origin owns', () => {
    expect(registrar).toContain('caches.keys()');
    expect(registrar).toContain('caches.delete(key)');
  });

  it('never registers a service worker', () => {
    expect(registrar).not.toMatch(/serviceWorker\s*\.\s*register\s*\(/);
    expect(registrar).not.toContain("register('./sw.js')");
    expect(registrar).not.toContain('updatefound');
  });

  it('keeps the amber stale-bundle banner working without a worker', () => {
    expect(registrar).toContain('fetchLiveRevision');
    expect(registrar).toContain('revisionStale');
    expect(registrar).toContain('location.reload');
    expect(registrar).toContain('APP_REVISION');
  });
});
