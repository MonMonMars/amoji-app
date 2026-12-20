'use client';
/**
 * First-run: one-tap rules Agree / START → soft audio gate.
 * View-only (/rules or /setup?view=1): same scroll, BACK only — no re-consent, no mic unlock.
 */
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { t, usePrefs } from '../lib/prefs';
import { oneClickBootstrap } from '../lib/one-click-setup';
import { useScrollReachedEnd } from '../lib/scroll-unlock';
import EarlyAudioUnlock from './EarlyAudioUnlock';
import { SetupOneScrollBody } from './setup-one-shared';
import LiveRevisionBadge from './LiveRevisionBadge';
import ImportantButton from './ImportantButton';
import { absorbNavReturnFromReferrer, navigateNavBack } from '../lib/nav-return';
import { type SelectReturnFrom } from '../lib/select-return';

/**
 * Where the gate continues after the soft audio step.
 *
 * `inPlace` is true when RequireEntryGate rendered this screen inside a
 * protected route: the user must land back on /change or /select, not
 * on the title screen (a gate that dumps them on `/` makes the change page
 * "not display"). `/chat` continues to character selection (J-185), never
 * straight into the room. `pathname` MUST come from usePathname(), which already
 * strips basePath — the raw browser pathname carries `/amoji-app` on GitHub
 * Pages and would make the router emit /amoji-app/amoji-app/change.
 * Standalone /setup and /gate keep the documented funnel to `/`.
 */
export function audioGateNextPath(
  pathname: string | null | undefined,
  inPlace: boolean,
): string {
  if (!inPlace) return '/';
  const path = pathname || '/select';
  if (path === '/chat' || path.startsWith('/chat/')) return '/select';
  return path;
}


export default function QuickSetup({
  onDone,
  showBack = true,
  initialSectionId,
  backTestId = 'setup-back',
  selectReturnFrom: _selectReturnFrom = 'setup',
  viewOnly = false,
}: {
  lang?: import('../lib/prefs').Lang;
  onDone?: () => void;
  /** /setup and /gate show back; EntryGate fallback does not. */
  showBack?: boolean;
  /** Scroll in-page anchor (legacy /privacy, /terms, /safety URLs). */
  initialSectionId?: string;
  /** E.g. terms-back on /terms legacy URL. */
  backTestId?: string;
  /** Kept for call-site compatibility; rules now continue to /gate/audio. */
  selectReturnFrom?: SelectReturnFrom;
  /** Returning-user rules reader — no Agree, no /gate/audio. */
  viewOnly?: boolean;
}) {
  void _selectReturnFrom;
  const router = useRouter();
  const pathname = usePathname();
  const [prefs, , prefsReady] = usePrefs();
  const lang = prefs.lang;
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Consent gate still requires scroll-to-end; view-only never locks a CTA on scroll.
  const readToEnd = useScrollReachedEnd(scrollRef, prefsReady && !viewOnly);

  useEffect(() => {
    absorbNavReturnFromReferrer();
  }, []);

  useEffect(() => {
    if (!prefsReady || !scrollRef.current) return;
    const sectionId =
      initialSectionId ??
      (typeof window !== 'undefined' && window.location.hash ? window.location.hash.slice(1) : '');
    if (!sectionId) return;
    const target = scrollRef.current.querySelector(`#${CSS.escape(sectionId)}`);
    if (target instanceof HTMLElement) target.scrollIntoView({ block: 'start' });
  }, [initialSectionId, prefsReady]);

  const start = useCallback(async () => {
    if (viewOnly || busy || !prefsReady || !readToEnd) return;
    setBusy(true);
    try {
      // Rules only — speaker/mic soft-gate is the next step (never blocks entry).
      await oneClickBootstrap({ lang });
      // Standalone /setup → title after audio. In-place EntryGate → return to
      // the protected route (select/change/chat) after the soft audio step.
      const audioNext = audioGateNextPath(pathname, Boolean(onDone));
      router.replace(`/gate/audio?next=${encodeURIComponent(audioNext)}`);
    } finally {
      setBusy(false);
    }
  }, [busy, lang, onDone, pathname, prefsReady, readToEnd, router, viewOnly]);

  const startDisabled = !prefsReady || busy || !readToEnd;
  const showBackBtn = showBack || viewOnly;

  return (
    <main
      data-testid={viewOnly ? 'rules-view' : 'entry-gate'}
      data-view-only={viewOnly ? '1' : undefined}
      aria-labelledby="amoji-setup-title"
      className="fx-page relative flex min-h-dvh flex-col bg-neutral-950 px-5 text-white safe-px"
    >
      {!viewOnly && <EarlyAudioUnlock />}

      {showBackBtn && (
        <ImportantButton
          type="button"
          data-testid={backTestId}
          aria-label={t(lang, 'back')}
          title={t(lang, 'back')}
          onClick={() => navigateNavBack(router)}
          icon="back"
          variant="back"
          size="sm"
          className="z-20"
          style={{ position: 'absolute', left: '1rem', top: 'max(1rem, env(safe-area-inset-top, 0px))' }}
        />
      )}

      <div className="mx-auto flex w-full max-w-md min-h-0 flex-1 flex-col gap-3 py-14 safe-b safe-t">
        <h1 id="amoji-setup-title" className="text-center text-2xl font-bold tracking-tight">
          {t(lang, viewOnly ? 'rulesViewTitle' : 'setupOneTitle')}
        </h1>

        <div
          ref={scrollRef}
          data-testid="setup-one-scroll"
          className="min-h-0 flex-1 space-y-4 overflow-y-auto rounded-2xl border border-white/10 bg-black/25 px-4 py-4 text-left text-sm leading-relaxed text-white/75"
        >
          <SetupOneScrollBody
            lang={lang}
            showConsentDisclaimer={!viewOnly}
            showHelplines={viewOnly}
          />
          <div data-testid="setup-one-scroll-end" aria-hidden className="h-1" />
        </div>

        {!viewOnly && !readToEnd && prefsReady && (
          <p data-testid="setup-scroll-hint" className="text-center text-xs text-white/45">
            {t(lang, 'gateScrollHint')}
          </p>
        )}

        {!viewOnly && (
          <ImportantButton
            type="button"
            data-testid="setup-start"
            disabled={startDisabled}
            aria-label={t(lang, 'splashStart')}
            aria-disabled={startDisabled}
            onClick={() => void start()}
            icon="confirm"
            variant="confirm"
            size="lg"
            className="mx-auto h-14 min-w-[14rem] tracking-[0.12em]"
          >
            {busy ? t(lang, 'gateAudioPlaying') : t(lang, 'splashStart')}
          </ImportantButton>
        )}
      </div>

      <LiveRevisionBadge className="pb-6 text-center text-xs text-white/25" lang={lang} />
    </main>
  );
}
