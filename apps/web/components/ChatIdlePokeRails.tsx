'use client';
// Owner 2026-11-30: "while I select the button, you have blocked the view of the
// character … make the button one by one showing at the chat room, using very
// small number buttons, at the chat room left side or right side empty space …
// left side idle buttons, right side poke voice button."
//
// This replaces the r282 bottom sheet. The sheet was a full-screen `inset-0`
// overlay with a dark scrim and a panel up to `78dvh`, so opening it covered
// her. No overlay exists here: two narrow columns sit in the genuine side
// margin of the stage, one chip per row, numbered so they take almost no
// horizontal space.
//
// Owner 2026-12-01: the left rail is the owner-driven idle rail resolved from
// `resolveIdleRail()` → `listIdlePickerRows()`, each a different SITUATION; the
// right rail is exactly 7 distinct recorded reaction SFX (`POKE_VOICE_CHIPS`).
// Both lists are derived, never hand-written here, so the owner's pick and the
// chips cannot drift apart.
//
// Owner 2026-12-05 (J-031): the left rail is 25 chips — 1–7 new poses, 8/9 the
// two he kept (`lib_C158` Street / `lib_C159` ShowOff), 10–25 sixteen more.
// 25 × 44 px does not fit a phone band, so the column scrolls vertically
// (`overflow-y-auto`, 44 px tap targets unchanged). A 10 px bottom fade is the
// only "there is more below" cue; without it the invisible scrollbar made the
// first screen look like the whole list.
//
// Geometry is owned by lib/chat-rails-geometry.ts — the same numbers this
// component applies inline are the ones the layout test asserts against the
// projected character column AND the 2D face box, so the test proves the real
// placement rather than a copy of it.
//
// Visible chip = 22 px, tap target = 44 px at ≥ 375 px (40 px on very narrow
// phones). The hit area is the button box; the chip is a small span inside it.
// There is deliberately no entrance animation, so `prefers-reduced-motion` has
// nothing to disable.

import { CHAT_RAIL_METRICS } from '../lib/chat-rails-geometry';
import { listIdlePickerRows } from '../lib/idle-chat-picker';
import { POKE_VOICE_CHIPS, POKE_VOICE_DEFAULT_FAMILY } from '../lib/poke-speech';
import { t, type Lang } from '../lib/prefs';

/** Mirrors `railHitPx` / `railChipPx` in chat-rails-geometry.ts. */
const HIT_SIZE = `clamp(${CHAT_RAIL_METRICS.hitMin}px, ${CHAT_RAIL_METRICS.hitVw}vw, ${CHAT_RAIL_METRICS.hitMax}px)`;
const CHIP_SIZE = `clamp(${CHAT_RAIL_METRICS.chipMin}px, ${CHAT_RAIL_METRICS.chipVw}vw, ${CHAT_RAIL_METRICS.chipMax}px)`;

const columnStyle = {
  top: `calc(${CHAT_RAIL_METRICS.topClearPx}px + env(safe-area-inset-top, 0px))`,
  bottom: `calc(${CHAT_RAIL_METRICS.bottomClearPx}px + env(safe-area-inset-bottom, 0px))`,
  width: HIT_SIZE,
} as const;

/**
 * Left (idle) column only: stop one tap target + gap short of the bottom so
 * the pose-preview trigger (`components/PosePicker.tsx`, J-025) can sit in
 * that slot without ever covering a scrolling idle chip. Same left edge, same
 * width, so the two read as one column.
 */
const idleColumnStyle = {
  ...columnStyle,
  bottom: `calc(${CHAT_RAIL_METRICS.bottomClearPx}px + ${HIT_SIZE} + 8px + env(safe-area-inset-bottom, 0px))`,
  // J-031: 25 chips overflow the band on every phone, and the scrollbar is
  // hidden. Fade the last 10 px so the owner can tell there is more below.
  // Kept above the visible chip's bottom edge so a chip at rest never dims.
  maskImage: 'linear-gradient(to bottom, #000 0, #000 calc(100% - 10px), transparent 100%)',
  WebkitMaskImage: 'linear-gradient(to bottom, #000 0, #000 calc(100% - 10px), transparent 100%)',
} as const;

export default function ChatIdlePokeRails({
  lang,
  pinnedClipId,
  onPick,
  onAuto,
  onPokeVoice,
}: {
  lang: Lang;
  pinnedClipId: string | null;
  onPick: (clipId: string) => void;
  onAuto: () => void;
  /** `variant` is the index into the 7 reaction-SFX families on the rail. */
  onPokeVoice: (variant: number) => void;
}) {
  const rows = listIdlePickerRows();

  return (
    <div data-testid="chat-rails" className="pointer-events-none absolute inset-0 z-20">
      {/* LEFT — idle. DOM order puts this group before the poke group, so the
          keyboard focus order is left rail then right rail. */}
      <div
        data-testid="chat-rails-idle"
        role="group"
        aria-label={t(lang, 'chatRailsGroupIdle')}
        className="chat-rail-scroll pointer-events-auto absolute flex flex-col items-center overflow-y-auto overscroll-contain"
        style={{ ...idleColumnStyle, left: 'env(safe-area-inset-left, 0px)' }}
      >
        <button
          type="button"
          data-testid="chat-rail-idle-auto"
          data-idle-rail-auto="1"
          aria-pressed={!pinnedClipId}
          aria-label={`${t(lang, 'idlePickerAuto')} — ${t(lang, 'idlePickerAutoDesc')}`}
          title={t(lang, 'idlePickerAuto')}
          onClick={onAuto}
          style={{ width: HIT_SIZE, height: HIT_SIZE }}
          className="flex shrink-0 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white"
        >
          <span
            aria-hidden
            style={{ width: CHIP_SIZE, height: CHIP_SIZE }}
            className={`flex items-center justify-center rounded-md border border-dashed text-[10px] font-bold leading-none ${
              pinnedClipId
                ? 'border-white/15 bg-black/30 text-white/45'
                : 'border-amber-300/70 bg-amber-300/20 text-amber-100'
            }`}
          >
            ↺
          </span>
        </button>

        {rows.map((row, i) => {
          const n = i + 1;
          const selected = pinnedClipId === row.clipId;
          const name = t(lang, row.nameKey);
          const purpose = t(lang, row.purposeKey);
          const label = t(lang, 'chatRailsIdleAria', { n: String(n), name, purpose });
          return (
            <button
              key={`idle:${row.clipId}`}
              type="button"
              data-testid={`chat-rail-idle-${n}`}
              data-idle-rail-chip={n}
              data-idle-lib={row.libNum}
              data-c-id={row.cId ?? ''}
              aria-pressed={selected}
              aria-label={label}
              title={label}
              disabled={!row.playable}
              onClick={(e) => {
                e.currentTarget.scrollIntoView({ block: 'nearest' });
                onPick(row.clipId);
              }}
              style={{ width: HIT_SIZE, height: HIT_SIZE }}
              className="flex shrink-0 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white"
            >
              <span
                aria-hidden
                style={{ width: CHIP_SIZE, height: CHIP_SIZE }}
                className={`flex items-center justify-center rounded-md border text-[10px] font-bold leading-none ${
                  !row.playable
                    ? 'border-white/10 bg-black/20 text-white/30'
                    : selected
                      ? 'border-white/80 bg-white/25 text-white'
                      : 'border-white/15 bg-black/35 text-white/70'
                }`}
              >
                {n}
              </span>
            </button>
          );
        })}
      </div>

      {/* RIGHT — poke voice. Seven chips, one distinct recorded reaction
          family each (oh / huh / gasp / ah / grunt / argh / ow), so no two
          buttons can sound the same. Owner 2026-12-05: "keep 2 , 6, 7 … and
          delete others, and move in new poke voice for me to select" — the
          numbers are 2/6/7 plus the four new 8–11, and the deleted 1/3/4/5 are
          gone. A chip with no recording for the current character's gender is
          silent by decision (`takes` in POKE_REACTION_SFX); it is not a bug.
          NON-SCROLLING: seven chips still fit the rail band even on a 320×568
          phone (7 × 40 px = 280 px inside a 360 px band), so this group stays
          deliberately NOT a scroll container. Only the left rail may scroll
          (J-031: it carries 25 chips). */}
      <div
        data-testid="chat-rails-poke"
        role="group"
        aria-label={t(lang, 'chatRailsGroupPoke')}
        className="pointer-events-auto absolute flex flex-col items-center overflow-visible"
        style={{ ...columnStyle, right: 'env(safe-area-inset-right, 0px)' }}
      >
        {POKE_VOICE_CHIPS.map((chip) => {
          const label = t(lang, 'chatRailsPokeAria', { n: String(chip.n) });
          return (
            <button
              key={`poke:${chip.n}`}
              type="button"
              data-testid={`chat-rail-poke-${chip.n}`}
              data-poke-rail-chip={chip.n}
              data-poke-variant={chip.variant}
              data-poke-family={chip.family}
              data-poke-voice-default={chip.family === POKE_VOICE_DEFAULT_FAMILY ? '1' : undefined}
              aria-label={label}
              title={label}
              onClick={() => onPokeVoice(chip.variant)}
              style={{ width: HIT_SIZE, height: HIT_SIZE }}
              className="flex shrink-0 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white"
            >
              <span
                aria-hidden
                style={{ width: CHIP_SIZE, height: CHIP_SIZE }}
                className="flex items-center justify-center rounded-md border border-sky-200/25 bg-black/35 text-[10px] font-bold leading-none text-sky-100/85"
              >
                {chip.n}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
