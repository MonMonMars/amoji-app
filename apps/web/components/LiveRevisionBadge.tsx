'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchLiveRevision, revisionStale } from '../lib/live-revision';
import { APP_REVISION } from '../lib/revision';
import { t, type Lang } from '../lib/prefs';

export interface LiveRevisionBadgeProps {
  id?: string;
  className?: string;
  /** Text before the revision stamp (e.g. `Amoji · `). */
  prefix?: string;
  /** Text after the stamp (e.g. ` · web demo`). */
  suffix?: string;
  refreshTestId?: string;
  /** UI language for the copy affordance. */
  lang?: Lang;
}

/** Clipboard write with a legacy fallback for browsers without the async API. */
async function copyBuildString(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the selection-based copy below.
  }
  try {
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(field);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Baked `APP_REVISION` as a small, tappable monospace chip. Tapping copies the
 * full build string so the owner can paste it to us in one tap instead of
 * guessing which build his phone is on.
 *
 * Also warns when the network-only `revision.txt` is newer than the baked
 * stamp (production only) and offers a reload.
 */
export default function LiveRevisionBadge({
  id,
  className = '',
  prefix = '',
  suffix = '',
  refreshTestId = 'live-revision-refresh',
  lang = 'en',
}: LiveRevisionBadgeProps) {
  const [liveRevision, setLiveRevision] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    void fetchLiveRevision().then(setLiveRevision);
  }, []);

  useEffect(() => () => {
    if (copyTimer.current !== null) clearTimeout(copyTimer.current);
  }, []);

  const buildString = `${prefix}${APP_REVISION}${suffix}`;

  const onCopy = useCallback(() => {
    void copyBuildString(buildString).then((ok) => {
      if (!ok) return;
      setCopied(true);
      if (copyTimer.current !== null) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 1600);
    });
  }, [buildString]);

  const stale = revisionStale(APP_REVISION, liveRevision);

  return (
    <div
      id={id}
      className={`flex flex-wrap items-center justify-center gap-2 ${className}`}
    >
      <button
        type="button"
        data-testid="revision-chip"
        onClick={onCopy}
        title={t(lang, 'revisionCopyAria', { rev: buildString })}
        aria-label={t(lang, 'revisionCopyAria', { rev: buildString })}
        className="ui-btn inline-flex items-center rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] tabular-nums tracking-tight text-current transition hover:bg-white/10"
      >
        {buildString}
      </button>
      {copied && (
        <span role="status" aria-live="polite" className="text-[10px] text-emerald-300">
          {t(lang, 'revisionCopied')}
        </span>
      )}
      {stale && (
        <button
          type="button"
          data-testid={refreshTestId}
          onClick={() => window.location.reload()}
          className="ml-2 text-amber-300/90 underline underline-offset-2"
        >
          live {liveRevision} — Refresh
        </button>
      )}
    </div>
  );
}
