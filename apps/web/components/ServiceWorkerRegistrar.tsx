'use client';
// r2026-12-08 — the service worker is GONE.
//
// The old offline-first worker pinned phones to a stale app shell, so every
// shipped fix stayed invisible on the owner's device until he cleared site
// data by hand. He authorised a structural change ("write the program again
// or use new website to clear the cache problem"), so this component now does
// the opposite of registering a worker:
//
//   1. unregister every existing service-worker registration, then
//   2. delete every cache this origin owns, and
//   3. never register anything again.
//
// The component itself stays mounted from the root layout so any cached
// document that still boots the previous bundle reaches this clean-up on the
// next load. `public/sw.js` is the matching self-destructing worker that
// heals devices whose currently-installed worker is the one serving the stale
// shell.
//
// The amber "update ready" banner is kept: it compares the baked
// `APP_REVISION` with the network-only `revision.txt` and offers a reload
// when the two disagree. It no longer depends on a worker update.
import { useCallback, useEffect, useState } from 'react';
import { fetchLiveRevision, revisionStale } from '../lib/live-revision';
import { APP_REVISION } from '../lib/revision';

/** Unregister every worker and drop every Cache Storage entry on this origin. */
async function removeWorkersAndCaches(): Promise<void> {
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        registrations.map((registration) =>
          registration.unregister().catch(() => false),
        ),
      );
    } catch {
      // Service workers may be unavailable (private mode, old browser) — fine.
    }
  }
  if (typeof caches !== 'undefined') {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key).catch(() => false)));
    } catch {
      // Cache Storage may be unavailable — nothing left to delete.
    }
  }
}

export default function ServiceWorkerRegistrar() {
  const [updateReady, setUpdateReady] = useState(false);
  const [liveRevision, setLiveRevision] = useState<string | null>(null);

  const applyUpdate = useCallback(() => {
    window.location.reload();
  }, []);

  useEffect(() => {
    let alive = true;

    // Always clean up, in every environment: a registration left by a dev
    // build is just as capable of serving a stale shell as a production one.
    void removeWorkersAndCaches();

    const probeLiveRevision = () => {
      void fetchLiveRevision().then((live) => {
        if (!alive || !live) return;
        setLiveRevision(live);
        if (revisionStale(APP_REVISION, live)) setUpdateReady(true);
      });
    };

    probeLiveRevision();
    const onVis = () => {
      if (document.visibilityState === 'visible') probeLiveRevision();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  if (!updateReady) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-auto fixed bottom-3 left-1/2 z-[9999] flex -translate-x-1/2 items-center gap-3 rounded-full border border-white/20 bg-black/85 px-4 py-2 text-sm text-white shadow-lg backdrop-blur"
    >
      <span>
        Update ready · live {liveRevision ?? '…'}
        {revisionStale(APP_REVISION, liveRevision) ? ` (yours ${APP_REVISION})` : ''}
      </span>
      <button
        type="button"
        className="rounded-full bg-white px-3 py-1 text-xs font-medium text-black"
        onClick={applyUpdate}
      >
        Refresh
      </button>
    </div>
  );
}
