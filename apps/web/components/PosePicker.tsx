'use client';
// Pose preview button in the chat room (owner J-025, 2026-12-05).
//
// Owner, verbatim: "Put pose button at the chat room and let me see how the
// work in my model first". The nine poses were playable but only judgeable by
// committing one to the curated rail; this is the preview surface, on the
// character who is already on stage.
//
// WHERE IT LIVES
// One more small chip at the bottom of the LEFT rail band, directly under the
// idle chips (left = poses, right = poke voice, per the owner's 2026-11-30
// layout rule). The idle rail scrolls in the space above it; nothing covers
// her while the list is open — the panel is a narrow translucent column in
// the margin, not a scrim or a sheet.
//
// WHY IT REUSES THE IDLE PATH
// A pick goes to `onPick(clipId)`, and the page feeds it to the EXISTING
// `idleClip` prop of CompanionCanvas (`playNamedIdle` → `playClipAsIdle`).
// That path already owns the plant-feet decision (`clipFreesFeet`), so a
// martial form or a dance keeps its legs and a planted pose keeps its soles
// down. There is no second animation applier here.
//
// HONEST LABELS
// Each row shows its real type. C121 is a martial form and says so; it is
// never filed under the "Dances" heading (`lib/pose-picker.ts` decides with
// plant-feet's own `isMartialFlowClip` / `clipDrivesDanceLegs`).

import { useEffect, useState } from 'react';

import { CHAT_RAIL_METRICS } from '../lib/chat-rails-geometry';
import { posePickerGroups, poseRowFor, type PoseKind } from '../lib/pose-picker';
import { t, type Lang, type StrKey } from '../lib/prefs';

/** Mirrors `railHitPx` / `railChipPx` in chat-rails-geometry.ts. */
const HIT_SIZE = `clamp(${CHAT_RAIL_METRICS.hitMin}px, ${CHAT_RAIL_METRICS.hitVw}vw, ${CHAT_RAIL_METRICS.hitMax}px)`;
const CHIP_SIZE = `clamp(${CHAT_RAIL_METRICS.chipMin}px, ${CHAT_RAIL_METRICS.chipVw}vw, ${CHAT_RAIL_METRICS.chipMax}px)`;

const KIND_KEY: Record<PoseKind, StrKey> = {
  dance: 'posePickerTagDance',
  martial: 'posePickerTagMartial',
  pose: 'posePickerTagPose',
};

const KIND_CLASS: Record<PoseKind, string> = {
  dance: 'border-amber-200/30 text-amber-100/80',
  martial: 'border-rose-200/30 text-rose-100/80',
  pose: 'border-white/15 text-white/50',
};

export default function PosePicker({
  lang,
  selected,
  onPick,
  onAuto,
  defaultOpen = false,
}: {
  lang: Lang;
  /** Last-chosen preview clip for this character (null = none). */
  selected: string | null;
  onPick: (clipId: string) => void;
  onAuto: () => void;
  /** Test / storyboard affordance: render the list already open. */
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  // Escape closes the list, matching the star screen / poke-voice picker.
  // Capture is deliberate: this panel is the topmost thing while open.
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

  const groups = posePickerGroups();
  const current = poseRowFor(selected);
  const triggerLabel = current
    ? `${t(lang, 'posePickerTitle')} — ${current.label} ${current.name}`
    : t(lang, 'posePickerOpen');

  const choose = (clipId: string) => {
    onPick(clipId);
    setOpen(false);
  };

  return (
    <div data-testid="pose-picker" className="pointer-events-none absolute inset-0 z-20">
      <div
        className="pointer-events-auto absolute flex flex-col items-start"
        style={{
          left: 'env(safe-area-inset-left, 0px)',
          bottom: `calc(${CHAT_RAIL_METRICS.bottomClearPx}px + env(safe-area-inset-bottom, 0px))`,
        }}
      >
        {open && (
          <div
            id="pose-picker-panel"
            data-testid="pose-picker-panel"
            role="dialog"
            aria-modal="false"
            aria-label={t(lang, 'posePickerTitle')}
            className="mb-2 max-h-[min(52dvh,24rem)] w-[min(14rem,calc(100vw-4rem))] overflow-y-auto overscroll-contain rounded-xl border border-white/15 bg-black/80 p-1 shadow-lg backdrop-blur-sm"
          >
            <button
              type="button"
              data-testid="pose-picker-auto"
              aria-pressed={selected === null}
              onClick={() => { onAuto(); setOpen(false); }}
              className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-left text-[11px] leading-tight focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white ${
                selected === null ? 'bg-white/20 text-white' : 'text-white/70 hover:bg-white/10'
              }`}
            >
              <span>{t(lang, 'posePickerAuto')}</span>
              <span className="text-white/45">{t(lang, 'posePickerAutoDesc')}</span>
            </button>

            {groups.map((group) => (
              <div
                key={group.id}
                role="group"
                aria-label={t(lang, group.labelKey)}
                data-pose-group={group.id}
              >
                <p
                  aria-hidden
                  className="px-2 pb-1 pt-2 text-[9px] font-bold uppercase tracking-[0.14em] text-white/45"
                >
                  {t(lang, group.labelKey)}
                </p>
                {group.rows.map((row) => {
                  const isSelected = selected === row.clipId;
                  const name = `${row.label} ${row.name}`;
                  return (
                    <button
                      key={row.clipId}
                      type="button"
                      data-testid={`pose-option-${row.clipId}`}
                      data-pose-clip={row.clipId}
                      data-pose-kind={row.kind}
                      data-pose-feet={row.freesFeet ? 'free' : 'planted'}
                      aria-pressed={isSelected}
                      aria-label={t(lang, 'posePickerAria', { name })}
                      title={`${name} — ${t(lang, row.freesFeet ? 'posePickerFeetFree' : 'idlePickerPlanted')}`}
                      onClick={() => choose(row.clipId)}
                      className={`flex w-full flex-col gap-0.5 rounded-md px-2 py-1.5 text-left text-[11px] leading-tight focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white ${
                        isSelected ? 'bg-white/20 text-white' : 'text-white/75 hover:bg-white/10'
                      }`}
                    >
                      <span className="flex w-full items-center gap-1.5">
                        <span className="shrink-0 font-semibold tabular-nums">{row.label}</span>
                        <span className="min-w-0 flex-1 truncate text-white/60">{row.name}</span>
                        {row.ownerPick && (
                          <span aria-hidden className="shrink-0 text-[9px] text-sky-200/80">★</span>
                        )}
                        <span className={`shrink-0 rounded border px-1 py-0.5 text-[8px] uppercase tracking-wide ${KIND_CLASS[row.kind]}`}>
                          {t(lang, KIND_KEY[row.kind])}
                        </span>
                      </span>
                      <span className="text-[9px] text-white/35">
                        {t(lang, row.freesFeet ? 'posePickerFeetFree' : 'idlePickerPlanted')}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          data-testid="pose-picker-trigger"
          aria-expanded={open}
          aria-controls={open ? 'pose-picker-panel' : undefined}
          aria-label={triggerLabel}
          title={triggerLabel}
          onClick={() => setOpen((v) => !v)}
          style={{ width: HIT_SIZE, height: HIT_SIZE }}
          className="flex shrink-0 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white"
        >
          <span
            aria-hidden
            style={{ width: CHIP_SIZE, height: CHIP_SIZE }}
            className={`flex items-center justify-center rounded-md border text-[10px] font-bold leading-none ${
              current
                ? 'border-amber-300/70 bg-amber-300/25 text-white'
                : 'border-white/20 bg-black/35 text-white/75'
            }`}
          >
            姿
          </span>
        </button>
      </div>
    </div>
  );
}
