'use client';
// Numbered music rail for the chat room (owner 2026-12-07).
//
// "please show a list of song buttons, music button at the chat room like poke
//  voice, give each of the song or music a number, we decide which one to use
//  or delete. Put all of them in the chat room."
//
// Same rule as the poke rail: nothing is pre-deleted and nothing is hidden.
// Every catalogue row gets one visible number, the strip scrolls sideways, and
// the ≡ chip opens a panel that lists the SAME rows, once each, grouped by what
// they do (sing / listen / dance). Numbers are the catalogue's `n`, so the chip
// and the panel can never disagree.
//
// No scrim, no full-screen sheet: the panel floats above the strip and the
// character stays visible.

import { useEffect, useState } from 'react';

import {
  musicRailEntries,
  musicRailEntryIsSilent,
  type MusicRailEntry,
} from '../lib/music-rail-catalog';
import { railDanceAria, railDanceNote, railFallbackAria, railFallbackNote } from '../lib/music-rail-text';
import { t, type Lang } from '../lib/prefs';

const KIND_STYLE: Record<MusicRailEntry['kind'], string> = {
  sing: 'border-pink-200/30 bg-black/70 text-pink-100/90',
  listen: 'border-sky-200/30 bg-black/70 text-sky-100/90',
  dance: 'border-emerald-200/30 bg-black/70 text-emerald-100/90',
};

const KIND_GROUP_KEY = {
  sing: 'musicRailGroupSing',
  listen: 'musicRailGroupListen',
  dance: 'musicRailGroupDance',
} as const;

/**
 * Horizontal delta for a wheel event. A desktop wheel is vertical (`deltaY`);
 * the rail is horizontal, so a vertical wheel must move it sideways. Pure so
 * the behaviour is testable without a DOM.
 */
export function railScrollLeft(current: number, deltaX: number, deltaY: number): number {
  const delta = Math.abs(deltaY) > Math.abs(deltaX) ? deltaY : deltaX;
  return Math.max(0, current + delta);
}

export default function ChatMusicRail({
  lang,
  activeId = null,
  disabled = false,
  notice = null,
  onPick,
  defaultOpen = false,
}: {
  lang: Lang;
  /** Id of the row currently playing / last chosen. */
  activeId?: string | null;
  disabled?: boolean;
  /**
   * Why the last tap made no sound (or played a stand-in). Owner 2026-12-08:
   * a silent button must say so — never fail silently.
   */
  notice?: string | null;
  onPick: (entry: MusicRailEntry) => void;
  /** Test / storyboard affordance: render the list already open. */
  defaultOpen?: boolean;
}) {
  const entries = musicRailEntries();
  const [open, setOpen] = useState(defaultOpen);

  /** Label + a11y suffix that tell him what a tap will actually do. */
  const rowA11y = (entry: MusicRailEntry): string => {
    const base = t(lang, 'musicRailAria', { n: String(entry.n), title: entry.title });
    if (musicRailEntryIsSilent(entry)) return `${base} · ${railDanceAria(lang)}`;
    if (entry.providerBlocked) return `${base} · ${railFallbackAria(lang, entry.localTitle ?? '')}`;
    return base;
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  const choose = (entry: MusicRailEntry) => {
    onPick(entry);
    setOpen(false);
  };

  return (
    <div
      data-testid="chat-music-rail"
      data-music-rail-count={entries.length}
      role="group"
      aria-label={t(lang, 'musicRailGroup')}
      className="relative z-20 flex w-full min-w-0 items-center gap-1"
    >
      {open && (
        <div
          id="music-rail-panel"
          data-testid="music-rail-panel"
          role="dialog"
          aria-modal="false"
          aria-label={t(lang, 'musicRailPickerTitle')}
          className="absolute bottom-[calc(100%+6px)] left-0 z-30 max-h-[min(52dvh,22rem)] w-[min(20rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-xl border border-white/20 bg-black/85 p-1 shadow-lg backdrop-blur-sm"
        >
          {(['sing', 'listen', 'dance'] as const).map((kind) => {
            const rows = entries.filter((e) => e.kind === kind);
            if (!rows.length) return null;
            return (
              <div key={kind} data-music-rail-group={kind} className="py-1">
                <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-white/45">
                  {t(lang, KIND_GROUP_KEY[kind])}
                </p>
                {rows.map((entry) => {
                  const label = rowA11y(entry);
                  const silent = musicRailEntryIsSilent(entry);
                  const substituted = !silent && entry.providerBlocked;
                  return (
                    <button
                      key={`panel:${entry.id}`}
                      type="button"
                      data-testid={`music-rail-option-${entry.n}`}
                      data-music-rail-option={entry.n}
                      data-music-rail-option-kind={entry.kind}
                      data-music-rail-option-silent={silent ? 'dance' : undefined}
                      data-music-rail-option-substituted={substituted ? '1' : undefined}
                      aria-pressed={activeId === entry.id}
                      aria-label={label}
                      title={label}
                      disabled={disabled}
                      onClick={() => choose(entry)}
                      className={`flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-[11px] leading-tight focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white disabled:opacity-40 ${
                        activeId === entry.id ? 'bg-white/20 text-white' : 'text-white/75 hover:bg-white/10'
                      }`}
                    >
                      <span
                        aria-hidden
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-white/20 bg-black/50 text-[10px] font-bold text-white/80"
                      >
                        {entry.n}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{entry.title}</span>
                        {entry.subtitle && (
                          <span className="block truncate text-[10px] font-normal text-white/45">
                            {entry.subtitle}
                          </span>
                        )}
                        {silent && (
                          <span className="block truncate text-[10px] font-normal text-emerald-200/70">
                            {railDanceNote(lang)}
                          </span>
                        )}
                        {substituted && (
                          <span className="block truncate text-[10px] font-normal text-amber-200/80">
                            {railFallbackNote(lang, entry.localTitle ?? '')}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      <button
        type="button"
        data-testid="music-rail-picker-trigger"
        aria-expanded={open}
        aria-controls={open ? 'music-rail-panel' : undefined}
        aria-label={open ? t(lang, 'musicRailClose') : t(lang, 'musicRailOpen')}
        title={t(lang, 'musicRailOpen')}
        onClick={() => setOpen((v) => !v)}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/25 bg-black/70 text-xs font-bold text-white/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        ≡
      </button>

      <div
        data-testid="music-rail-scroll"
        className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto overscroll-x-contain pb-0.5 [scrollbar-width:none] [touch-action:pan-x] [-webkit-overflow-scrolling:touch] [&::-webkit-scrollbar]:hidden"
        onWheel={(e) => {
          // A mouse wheel is vertical; the rail is horizontal. Convert it so a
          // desktop owner can reach the last numbered chip without a trackpad.
          const el = e.currentTarget;
          const next = railScrollLeft(el.scrollLeft, e.deltaX, e.deltaY);
          if (next !== el.scrollLeft) el.scrollLeft = next;
        }}
      >
        {entries.map((entry) => {
          const label = rowA11y(entry);
          const silent = musicRailEntryIsSilent(entry);
          return (
            <button
              key={`chip:${entry.id}`}
              type="button"
              data-testid={`music-rail-chip-${entry.n}`}
              data-music-rail-chip={entry.n}
              data-music-rail-chip-id={entry.id}
              data-music-rail-chip-kind={entry.kind}
              data-music-rail-chip-silent={silent ? 'dance' : undefined}
              data-music-rail-chip-substituted={
                !silent && entry.providerBlocked ? '1' : undefined
              }
              aria-pressed={activeId === entry.id}
              aria-label={label}
              title={label}
              disabled={disabled}
              onClick={() => choose(entry)}
              className={`flex h-8 shrink-0 items-center gap-1 rounded-full border px-2 text-[11px] font-medium shadow-[0_6px_18px_-10px_rgba(0,0,0,0.85)] transition active:scale-95 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                activeId === entry.id ? 'ring-1 ring-white/70' : ''
              } ${KIND_STYLE[entry.kind]}`}
            >
              <span
                aria-hidden
                data-music-rail-chip-number={entry.n}
                className="flex h-4 min-w-4 items-center justify-center rounded-full bg-white/15 px-1 text-[9px] font-bold leading-none text-white"
              >
                {entry.n}
              </span>
              <span className="max-w-[8.5rem] truncate">{entry.title}</span>
              {/* A dance chip is a body move, not a song: say so on the chip. */}
              {silent && <span aria-hidden className="text-[10px] leading-none">🕺</span>}
              {/* A substituted listen chip plays a bundled bed, not his Mixkit file. */}
              {!silent && entry.providerBlocked && (
                <span aria-hidden className="text-[10px] leading-none text-amber-200/90">⚑</span>
              )}
            </button>
          );
        })}
      </div>
      {notice && (
        <p
          data-testid="music-rail-notice"
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute bottom-[calc(100%+4px)] right-0 z-30 max-w-[min(20rem,calc(100vw-2rem))] rounded-lg border border-amber-200/30 bg-black/85 px-2 py-1 text-[10px] leading-tight text-amber-100/90 shadow-lg backdrop-blur-sm"
        >
          {notice}
        </p>
      )}
    </div>
  );
}
