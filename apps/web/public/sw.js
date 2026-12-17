/* Amoji service worker ? SELF-DESTRUCT (r2026-12-07.380)
 *
 * Owner decision, 2026-12-08: the old offline-first worker is gone for good.
 * It repeatedly pinned phones to a stale shell, so every fix that shipped was
 * invisible on the owner's device until he cleared site data by hand.
 *
 * This file is the escape hatch, not an offline shell:
 *
 *   install   ? skipWaiting(), so this worker takes over at once.
 *   activate  ? delete EVERY cache this origin owns, unregister this
 *               registration, claim/navigate the open clients so each tab
 *               reloads from the network with no worker in the way.
 *
 * A phone that still has the OLD worker installed will fetch this file on its
 * next navigation, install it, activate it, lose every stale cache, and end up
 * with no service worker registered at all. That is the only mechanism that
 * can heal a device we cannot reach, because the old worker is what was
 * breaking it.
 *
 * Offline mode is deliberately removed. The app needs the network for the LLM
 * and TTS anyway; offline was never a valuable feature here and it cost the
 * owner several days. If offline is ever wanted again it must come back as a
 * build-stamped, network-first shell ? see docs/OWNER_JOB_LEDGER.md J-052.
 *
 * The build stamp stays here so the three revision literals
 * (lib/revision.ts, public/revision.txt, public/sw.js) can still be checked
 * for agreement.
 */
'use strict';

var CACHE = 'amoji-r2026-12-13.480';

self.addEventListener('install', function (event) {
  // No precache. Take over immediately so activate() can clean up.
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        // EVERY cache this origin owns, not just `amoji-*`. One bad delete
        // must not stop the rest of the clean-up.
        return Promise.all(
          keys.map(function (key) {
            return caches.delete(key).catch(function () {
              return false;
            });
          })
        );
      })
      .then(function () {
        // Remove the registration itself: after this the origin has no worker.
        return self.registration.unregister();
      })
      .then(function () {
        return self.clients.claim();
      })
      .then(function () {
        return self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      })
      .then(function (clients) {
        // Force each open tab back through the network, with no worker left to
        // rewrite the request. Failure is harmless: the next navigation is
        // already worker-free.
        return Promise.all(
          clients.map(function (client) {
            if (!client || typeof client.navigate !== 'function') return null;
            return client.navigate(client.url).catch(function () {
              return null;
            });
          })
        );
      })
  );
});

// Deliberately NO fetch handler. Once this worker is gone, every request is a
// plain network request; while it is still activating, no fetch listener means
// the browser's default network path is used, never a cached shell.
