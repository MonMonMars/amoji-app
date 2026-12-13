'use client';
// /cast — the cast library gallery. ARTWORK ONLY.
//
// These 89 characters were owner-selected from the free VRoid Hub library, but
// only their 384x512 card images were imported (the `.vrm` bodies are ~1.4 GB
// and gitignored). Nothing here may be treated as a playable companion: this
// page never writes `prefs.character`, no tile greets, and no tile routes to
// /chat. The copy says so before the grid, and the detail sheet repeats it.
//
// Four cards (A156, A154, A152, A64) carry a per-creator credit requirement in
// their own licence file, so their tile and detail sheet show the creator name
// as real, translatable text. The other 84 show no credit line at all.
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { assetUrl } from '../../lib/asset';
import {
  CAST_LIBRARY_CARDS,
  CAST_LIBRARY_COUNT,
  CAST_LIBRARY_CREDIT_NOTE,
  CAST_LIBRARY_LICENSE,
  CAST_LIBRARY_LICENSE_NOTE,
  CAST_LIBRARY_PLAYABLE,
  castLibraryCards,
  type CastLibraryCard,
  type CastLibraryFilter,
} from '../../lib/cast-library';
import { t, usePrefs, type Lang } from '../../lib/prefs';
import { displayNameFor } from '../../lib/cast-japanese-names';

/** J-110: the gallery shows the display name, never the archived library name. */
function cardName(card: CastLibraryCard): string {
  return displayNameFor({ id: card.id, libraryId: card.id });
}

const FILTERS: readonly { id: CastLibraryFilter; key: 'castLibraryFilterAll' | 'castLibraryFilterFemale' | 'castLibraryFilterMale' }[] = [
  { id: 'all', key: 'castLibraryFilterAll' },
  { id: 'female', key: 'castLibraryFilterFemale' },
  { id: 'male', key: 'castLibraryFilterMale' },
];

function genderMark(card: CastLibraryCard): string {
  return card.gender === 'female' ? '♀' : '♂';
}

/** The credit line for a card that requires one; `null` for the other 84. */
function creditLine(lang: Lang, card: CastLibraryCard): string | null {
  return card.creditRequired && card.creditName ? t(lang, 'castLibraryCredit', { name: card.creditName }) : null;
}

export default function CastLibraryPage() {
  const [prefs, , ready] = usePrefs();
  const lang = prefs.lang;
  const [filter, setFilter] = useState<CastLibraryFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const restoreRef = useRef<HTMLElement | null>(null);

  const cards = castLibraryCards(filter);
  const selected = selectedId ? CAST_LIBRARY_CARDS.find((c) => c.id === selectedId) ?? null : null;

  const open = (card: CastLibraryCard) => {
    restoreRef.current = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
    setSelectedId(card.id);
  };
  const close = useCallback(() => {
    setSelectedId(null);
    restoreRef.current?.focus?.();
    restoreRef.current = null;
  }, []);

  useEffect(() => {
    if (!selected) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, close]);

  return (
    <main
      aria-labelledby="amoji-cast-library-title"
      data-cast-library-playable={String(CAST_LIBRARY_PLAYABLE)}
      className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-5 bg-neutral-950 px-4 py-8 text-white sm:px-6"
    >
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-[0.28em] text-white/45">
          <Link href="/" aria-label={t(lang, 'back')} className="underline-offset-4 hover:underline">
            Amoji
          </Link>
        </p>
        <h1 id="amoji-cast-library-title" className="text-3xl font-bold">
          {t(lang, 'castLibraryTitle')}
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-white/80">{t(lang, 'castLibraryLead')}</p>
        <p
          data-testid="cast-library-notice"
          className="inline-flex items-center rounded-full border border-amber-300/40 bg-amber-300/10 px-3 py-1 text-xs font-semibold text-amber-100"
        >
          {t(lang, 'castLibraryNotice')}
        </p>
      </header>

      <section aria-labelledby="amoji-cast-library-filter" className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="amoji-cast-library-filter" className="sr-only">
            {t(lang, 'castLibraryTitle')}
          </h2>
          <div role="group" aria-label={t(lang, 'castLibraryTitle')} className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(f.id)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-transparent bg-white text-neutral-950'
                      : 'border-white/20 bg-white/5 text-white/80 hover:bg-white/10'
                  }`}
                >
                  {t(lang, f.key)}
                </button>
              );
            })}
          </div>
          <p className="ml-auto text-xs text-white/55" aria-live="polite">
            {t(lang, 'castLibraryCount', { n: String(cards.length) })}
          </p>
        </div>

        <ul
          data-testid="cast-library-grid"
          className={`grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6 ${ready ? '' : 'opacity-0'}`}
        >
          {cards.map((card) => {
            const credit = creditLine(lang, card);
            return (
              <li key={card.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => open(card)}
                  aria-label={`${cardName(card)} — ${card.id} ${genderMark(card)}${credit ? ` · ${credit}` : ''}`}
                  className="group block w-full overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 text-left transition-colors hover:border-white/30"
                >
                  <span className="relative block aspect-[3/4] w-full overflow-hidden bg-neutral-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={assetUrl(card.card)}
                      alt=""
                      width={card.width}
                      height={card.height}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-black/75 px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide text-white/90">
                      {card.id}
                    </span>
                  </span>
                  <span className="block px-2 py-1.5">
                    <span className="block truncate text-xs font-semibold text-white">{cardName(card)}</span>
                    <span className="block text-[10px] leading-none text-white/55">
                      {genderMark(card)}
                    </span>
                    {credit && (
                      <span
                        data-testid={`cast-credit-${card.id}`}
                        className="mt-0.5 block truncate text-[10px] leading-tight text-white/45"
                      >
                        {credit}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <p className="text-xs leading-relaxed text-white/45">
          {CAST_LIBRARY_COUNT} cards · {CAST_LIBRARY_LICENSE}
        </p>
        <p className="text-[11px] leading-relaxed text-white/40">{CAST_LIBRARY_CREDIT_NOTE}</p>
      </section>

      <nav className="flex flex-wrap gap-3 text-sm">
        <Link href="/credits" className="text-pink-200 underline-offset-4 hover:underline">
          {t(lang, 'creditsTitle')}
        </Link>
        <Link href="/" aria-label={t(lang, 'back')} className="text-pink-200 underline-offset-4 hover:underline">
          {t(lang, 'back')}
        </Link>
      </nav>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 sm:items-center"
          onClick={close}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="amoji-cast-card-name"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-white/15 bg-neutral-900 p-4 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={assetUrl(selected.card)}
                alt=""
                width={selected.width}
                height={selected.height}
                className="h-32 w-24 shrink-0 rounded-xl border border-white/10 object-cover"
              />
              <div className="min-w-0 flex-1">
                <h2 id="amoji-cast-card-name" className="break-words text-lg font-bold leading-tight">
                  {cardName(selected)}
                </h2>
                <p className="mt-0.5 text-xs text-white/60">
                  {selected.id} · {genderMark(selected)}
                </p>
                <button
                  ref={closeRef}
                  type="button"
                  onClick={close}
                  aria-label={t(lang, 'castLibraryClose')}
                  className="mt-2 rounded-full border border-white/20 px-3 py-1 text-xs font-semibold text-white/85 hover:bg-white/10"
                >
                  {t(lang, 'castLibraryClose')}
                </button>
              </div>
            </div>

            <dl className="mt-3 space-y-2 text-xs">
              {selected.creditRequired && selected.creditName && (
                <div className="flex flex-wrap gap-x-2" data-testid="cast-credit-detail">
                  <dt className="text-white/45">{t(lang, 'castLibraryCreditLabel')}</dt>
                  <dd className="break-words text-white/85">{selected.creditName}</dd>
                </div>
              )}
              <div className="flex flex-wrap gap-x-2">
                <dt className="text-white/45">{t(lang, 'castLibraryCreator')}</dt>
                <dd className="break-words text-white/85">{selected.creator}</dd>
              </div>
              <div className="flex flex-wrap gap-x-2">
                <dt className="text-white/45">{t(lang, 'castLibrarySource')}</dt>
                <dd className="min-w-0 break-all">
                  <a
                    href={selected.source}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-pink-200 underline-offset-4 hover:underline"
                  >
                    {selected.source}
                  </a>
                </dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-white/45">{t(lang, 'castLibraryLicense')}</dt>
                <dd className="text-white/80">{CAST_LIBRARY_LICENSE}</dd>
              </div>
            </dl>

            <p className="mt-3 border-t border-white/10 pt-3 text-[11px] leading-relaxed text-white/50">
              {t(lang, 'castLibraryNotice')} · {CAST_LIBRARY_LICENSE_NOTE}
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
