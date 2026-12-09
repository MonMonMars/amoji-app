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
// Owner 2026-12-06 (J-039): his old rail 9 and 10 return at 10/11 (Relaxed
// standing / Settled) and the rest shift up two, so the column carries 27
// chips. 27 × 44 px does not fit a phone band, so the column scrolls vertically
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

import { useEffect, useRef } from 'react';

import {
  CHAT_RAIL_BAND_BOTTOM_CSS,
  CHAT_RAIL_BAND_BOTTOM_WITH_TRIGGER_CSS,
  CHAT_RAIL_METRICS,
} from '../lib/chat-rails-geometry';
import type { PokeReactionGender } from '../lib/cma-reaction-gallery';
import { listIdlePickerRows } from '../lib/idle-chat-picker';
import { pokeVoiceChipsFor, POKE_VOICE_DEFAULT_FAMILY } from '../lib/poke-speech';
import { t, type Lang } from '../lib/prefs';
import { handleColumnWheel } from '../lib/wheel-nav';

/** Mirrors `railHitPx` / `railChipPx` in chat-rails-geometry.ts. */
const HIT_SIZE = `clamp(${CHAT_RAIL_METRICS.hitMin}px, ${CHAT_RAIL_METRICS.hitVw}vw, ${CHAT_RAIL_METRICS.hitMax}px)`;
const CHIP_SIZE = `clamp(${CHAT_RAIL_METRICS.chipMin}px, ${CHAT_RAIL_METRICS.chipVw}vw, ${CHAT_RAIL_METRICS.chipMax}px)`;

const columnStyle = {
  top: `calc(${CHAT_RAIL_METRICS.topClearPx}px + env(safe-area-inset-top, 0px))`,
  // `max(fixed clearance, the room's measured dock)` — see
  // `CHAT_RAIL_BAND_BOTTOM_CSS`. The panel publishes one number, so a taller
  // dock (mic notice / trace line) can never sit under a rail chip (J-082).
  bottom: CHAT_RAIL_BAND_BOTTOM_CSS,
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
  bottom: CHAT_RAIL_BAND_BOTTOM_WITH_TRIGGER_CSS,
  // J-039: 27 chips overflow the band on every phone, and the scrollbar is
  // hidden. Fade the last 10 px so the owner can tell there is more below.
  // Kept above the visible chip's bottom edge so a chip at rest never dims.
  maskImage: 'linear-gradient(to bottom, #000 0, #000 calc(100% - 10px), transparent 100%)',
  WebkitMaskImage: 'linear-gradient(to bottom, #000 0, #000 calc(100% - 10px), transparent 100%)',
} as const;

/**
 * Right (poke) column. It stayed non-scrolling while it carried seven chips;
 * the owner's 2026-12-06 "another round" makes it ten for a female character,
 * and 10 × 40 px no longer fits the 360 px band on a 320×568 phone. It now
 * scrolls with the same 44 px tap targets and the same 10 px bottom fade as the
 * left rail. No chip is dropped or shrunk to make it fit.
 *
 * It ALSO reserves the trigger slot, like the left column: `PokeVoicePicker`'s
 * 44 px trigger is anchored to the same band bottom, and without the
 * reservation it covered the last poke chip completely (J-082).
 */
const pokeColumnStyle = {
  ...columnStyle,
  bottom: CHAT_RAIL_BAND_BOTTOM_WITH_TRIGGER_CSS,
  maskImage: 'linear-gradient(to bottom, #000 0, #000 calc(100% - 10px), transparent 100%)',
  WebkitMaskImage: 'linear-gradient(to bottom, #000 0, #000 calc(100% - 10px), transparent 100%)',
} as const;

export default function ChatIdlePokeRails({
  lang,
  gender,
  pinnedClipId,
  onPick,
  onAuto,
  onPokeVoice,
}: {
  lang: Lang;
  /** The character on stage — selects which recorded takes are visible. */
  gender: PokeReactionGender;
  pinnedClipId: string | null;
  onPick: (clipId: string) => void;
  onAuto: () => void;
  /** `variant` is the index into the full reaction-SFX list (not the filtered one). */
  onPokeVoice: (variant: number) => void;
}) {
  const rows = listIdlePickerRows();
  // A chip with no take for this gender is NOT rendered (owner 2026-12-06:
  // "10,11 have no sound. Please …"). Availability is the fix; the clip is
  // still never borrowed from the other gender.
  const pokeChips = pokeVoiceChipsFor(gender);

  // Owner 2026-12-07: "show them all … I scroll up down to select". Both
  // columns are ALWAYS visible (no gate, no trigger); a PC mouse wheel must
  // move them just like a finger. One effect, the shared column policy; at an
  // end the notch is left to the browser, so the column never traps the wheel.
  const idleColRef = useRef<HTMLDivElement | null>(null);
  const pokeColRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const columns = [idleColRef.current, pokeColRef.current]
      .filter((el): el is HTMLDivElement => Boolean(el));
    const bound = columns.map((el) => {
      const onWheel = (event: WheelEvent) => { handleColumnWheel(el, event); };
      el.addEventListener('wheel', onWheel, { passive: false });
      return { el, onWheel };
    });
    return () => {
      for (const { el, onWheel } of bound) el.removeEventListener('wheel', onWheel);
    };
  }, []);

  return (
    <div data-testid="chat-rails" className="pointer-events-none absolute inset-0 z-20">
      {/* LEFT — idle. DOM order puts this group before the poke group, so the
          keyboard focus order is left rail then right rail. */}
      <div
        ref={idleColRef}
        data-testid="chat-rails-idle"
        data-rail-gate="none"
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

      {/* RIGHT — poke voice. One distinct recorded reaction family per chip,
          so no two buttons can sound the same. Owner 2026-12-05: "keep 2 , 6, 7
          … and delete others, and move in new poke voice for me to select."
          Owner 2026-12-06 round 2: keep 2/6/7/8, delete 9, make 10/11 sound on
          a female character, and add 12–15.
          Owner 2026-12-07: "delete 13, keep all others. please add number to
          the voices inside the Poke voice button … so I can tell you which one
          to keep." Chip 13 (`smile`) is gone; the rest keep their visual order
          and are numbered with no gaps (2…12 — chip 2 stays the body-poke
          anchor; see POKE_REACTION_SFX). The number IS the chip face and is
          also in the aria-label, so the owner can say "keep 7, delete 12".
          `pokeVoiceChipsFor(gender)` means a chip with no recording for the
          character's gender is never rendered — the old "silent chip" bug is
          structurally impossible. It SCROLLS now: eleven female chips no longer
          fit the 360 px band on a 320×568 phone, and no chip may be dropped or
          shrunk. */}
      <div
        ref={pokeColRef}
        data-testid="chat-rails-poke"
        data-rail-gate="none"
        data-poke-rail-gender={gender}
        role="group"
        aria-label={t(lang, 'chatRailsGroupPoke')}
        className="chat-rail-scroll pointer-events-auto absolute flex flex-col items-center overflow-y-auto overscroll-contain"
        style={{ ...pokeColumnStyle, right: 'env(safe-area-inset-right, 0px)' }}
      >
        {pokeChips.map((chip) => {
          const label = t(lang, 'chatRailsPokeAria', { n: String(chip.n) });
          return (
            <button
              key={`poke:${chip.n}`}
              type="button"
              data-testid={`chat-rail-poke-${chip.n}`}
              data-poke-rail-chip={chip.n}
              data-poke-number={chip.n}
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
                data-poke-number-badge={chip.n}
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
