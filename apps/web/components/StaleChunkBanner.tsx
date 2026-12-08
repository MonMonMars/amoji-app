'use client';
// r2026-12-08 — last-resort recovery for a document that is already stale.
//
// With the service worker removed, a fresh document always loads fresh chunks.
// The one remaining failure shape is a cached HTML document referencing hashed
// Next.js chunks that no longer exist on the server: the page renders but
// nothing is clickable and no voice starts (the owner's exact report). GitHub
// Pages cannot send Cache-Control, so the metas in the root layout reduce that
// window but cannot promise it is zero.
//
// This component watches for chunk-load failures and shows ONE visible reload
// banner. It is deliberately small: no retry loops, no cache surgery.
import { useEffect, useState } from 'react';
import { t, loadPrefs, type Lang } from '../lib/prefs';

/** The browser's own wording for a chunk that is gone (Chrome / Safari / FF). */
const CHUNK_FAILURE =
  /chunkloaderror|loading chunk|loading css chunk|failed to fetch dynamically imported module|importing a module script failed/i;

function isChunkFailure(message: unknown, name?: unknown): boolean {
  if (typeof name === 'string' && /chunkloaderror/i.test(name)) return true;
  return typeof message === 'string' && CHUNK_FAILURE.test(message);
}

export default function StaleChunkBanner() {
  const [visible, setVisible] = useState(false);
  const [lang] = useState<Lang>(() => {
    try {
      return loadPrefs().lang;
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      if (isChunkFailure(event.message, event.error?.name)) setVisible(true);
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason as { message?: unknown; name?: unknown } | undefined;
      if (isChunkFailure(reason?.message, reason?.name)) setVisible(true);
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      role="alert"
      data-testid="stale-chunk-banner"
      className="pointer-events-auto fixed inset-x-3 top-3 z-[10000] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-amber-300/40 bg-amber-950/95 px-4 py-3 text-sm text-amber-50 shadow-xl backdrop-blur"
    >
      <span className="flex-1 leading-snug">{t(lang, 'reloadOutOfDate')}</span>
      <button
        type="button"
        data-testid="stale-chunk-reload"
        onClick={() => window.location.reload()}
        className="ui-btn shrink-0 rounded-full bg-amber-200 px-3 py-1 text-xs font-semibold text-neutral-950"
      >
        {t(lang, 'reloadOutOfDateAction')}
      </button>
    </div>
  );
}
