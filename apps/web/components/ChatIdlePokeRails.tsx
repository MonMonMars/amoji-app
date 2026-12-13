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
// 2026-12-13 (J-131) — ONE LONG SCROLLABLE POSE LIST
// Owner, verbatim:
//   「1 to 27 in the left, only keep the above selected idle pose, and please
//    delete all other.」
//   「all buttons at the chat room, all use one long scrollable list, one list
//    for pose, one list for voice.」
//   「… those are CXX and LXX number and poses. please explose them out and list
//    at the left, allow me to scroll them up and down and select like the
//    existing idle pose button」
// THE FINAL SPEC (owner 2026-12-13, verbatim):
//   「The five, plus the full C/L library in the same scroll」
// The left column is no longer 27 chips: it is his five kept poses — numbered
// 1, 2, 7, 10, 19 (`lib/idle-rail-prune.ts`) — followed by the full remaining
// pose library (every C/L row the `姿` panel offers) in this same scroll, not
// behind a button. The 22 poses he deleted, 8/9 included, are absent entirely:
// no chip, no library row, no greyed row. A kept chip prints a number; a
// library row prints its C/L code, so `C14` can never be mistaken for chip 14.
// `lib/chat-pose-column.ts` builds the ONE list.
//
// The column scrolls with real momentum (`lib/column-momentum.ts`): a wheel
// notch lands where the pointer expects and then glides to rest instead of
// stopping dead, and a drag scrolls without selecting the chip under the finger.
// Touch inertia stays the browser's own — we never take over a finger scroll.
//
// The RIGHT column is untouched: it is the poke-voice rail, owned by another
// job, and the owner's "one list for voice" is not this row.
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
import { listChatPoseColumnRows } from '../lib/chat-pose-column';
import { applyWheelNotch, gestureWasDrag, momentumFrame } from '../lib/column-momentum';
import type { PokeReactionGender } from '../lib/cma-reaction-gallery';
import { pokeVoiceChipsFor, POKE_VOICE_DEFAULT_FAMILY } from '../lib/poke-speech';
import { t, type Lang } from '../lib/prefs';
import { handleColumnWheel, setScrollTopInstant, wheelAxis, wheelDelta } from '../lib/wheel-nav';

/** Mirrors `railHitPx` / `railChipPx` in chat-rails-geometry.ts. */
const HIT_SIZE = `clamp(${CHAT_RAIL_METRICS.hitMin}px, ${CHAT_RAIL_METRICS.hitVw}vw, ${CHAT_RAIL_METRICS.hitMax}px)`;
const CHIP_SIZE = `clamp(${CHAT_RAIL_METRICS.chipMin}px, ${CHAT_RAIL_METRICS.chipVw}vw, ${CHAT_RAIL_METRICS.chipMax}px)`;

/**
 * A library chip carries a C/L code (`C112`, `L90`), which a 22 px square cannot
 * hold. It keeps the same height and grows to at most 34 px — still inside the
 * 44 px tap column, so the geometry the layout test proves is unchanged.
 */
const CODE_CHIP_STYLE = {
  height: CHIP_SIZE,
  minWidth: CHIP_SIZE,
  maxWidth: '34px',
  paddingLeft: '2px',
  paddingRight: '2px',
  fontSize: '8px',
  letterSpacing: '-0.02em',
} as const;

const columnStyle = {
  top: `calc(${CHAT_RAIL_METRICS.topClearPx}px + env(safe-area-inset-top, 0px))`,
  // `max(fixed clearance, the room's measured dock)` — see
  // `CHAT_RAIL_BAND_BOTTOM_CSS`. The panel publishes one number, so a taller
  // dock (mic notice / trace line) can never sit under a rail chip (J-082).
  bottom: CHAT_RAIL_BAND_BOTTOM_CSS,
  width: HIT_SIZE,
} as const;

/**
 * Left (pose) column only: stop one tap target + gap short of the bottom so
 * the pose-preview trigger (`components/PosePicker.tsx`, J-025) can sit in
 * that slot without ever covering a scrolling idle chip. Same left edge, same
 * width, so the two read as one column.
 */
const idleColumnStyle = {
  ...columnStyle,
  bottom: CHAT_RAIL_BAND_BOTTOM_WITH_TRIGGER_CSS,
  // J-039: the pose list overflows the band on every phone, and the scrollbar is
  // hidden. Fade the last 10 px so he can tell there is more below. Kept above
  // the visible chip's bottom edge so a chip at rest never dims.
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

/** Reduced motion: still land the notch, but never glide after it. */
function reducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches === true;
  } catch {
    return false;
  }
}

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
  const poseRows = listChatPoseColumnRows();
  // A chip with no take for this gender is NOT rendered (owner 2026-12-06:
  // "10,11 have no sound. Please …"). Availability is the fix; the clip is
  // still never borrowed from the other gender.
  const pokeChips = pokeVoiceChipsFor(gender);

  // Owner 2026-12-07: "show them all … I scroll up down to select". Both
  // columns are ALWAYS visible (no gate, no trigger); a PC mouse wheel must
  // move them just like a finger. At an end the notch is left to the browser, so
  // the column never traps the wheel.
  const idleColRef = useRef<HTMLDivElement | null>(null);
  const pokeColRef = useRef<HTMLDivElement | null>(null);

  // J-131: a drag on the pose list must never select the chip under the finger.
  // One capture handler on the column feeds every chip's `onClick`.
  const dragRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const onPointerDownCapture = (event: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = { x: event.clientX, y: event.clientY, moved: false };
  };
  const onPointerMoveCapture = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = dragRef.current;
    if (!start || start.moved) return;
    if (gestureWasDrag(event.clientX - start.x, event.clientY - start.y)) start.moved = true;
  };
  /** True when the gesture that produced this click was a scroll, not a tap. */
  const takeGesture = (): boolean => {
    const start = dragRef.current;
    dragRef.current = null;
    return start?.moved === true;
  };

  useEffect(() => {
    const el = pokeColRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      handleColumnWheel(el, event);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // The pose list glides. `applyWheelNotch` lands the notch exactly where a
  // wheel notch must land; the carried velocity keeps it moving for a beat
  // afterwards, so letting go does not stop the list dead (J-131).
  useEffect(() => {
    const el = idleColRef.current;
    if (!el) return;

    const state = { velocity: 0 };
    let raf = 0;
    let running = false;
    let last = 0;

    const step = (now: number) => {
      running = false;
      const dt = last > 0 ? Math.min(50, now - last) : 16;
      last = now;
      const max = el.scrollHeight - el.clientHeight;
      const next = momentumFrame({ top: el.scrollTop, velocity: state.velocity, max }, dt);
      state.velocity = next.velocity;
      if (Math.abs(next.top - el.scrollTop) >= 0.5) setScrollTopInstant(el, next.top);
      if (next.stopped) return;
      running = true;
      raf = requestAnimationFrame(step);
    };

    const glide = () => {
      if (running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(step);
    };

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return; // pinch zoom is not a scroll
      if (wheelAxis(event) !== 'vertical') return; // sideways stays native
      const delta = wheelDelta(event);
      const max = el.scrollHeight - el.clientHeight;
      const next = applyWheelNotch({ top: el.scrollTop, velocity: state.velocity, max }, delta);
      if (!next.consumed) return; // at an end: the page keeps scrolling
      event.preventDefault();
      setScrollTopInstant(el, next.top);
      state.velocity = reducedMotion() ? 0 : next.velocity;
      if (state.velocity !== 0) glide();
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      cancelAnimationFrame(raf);
      running = false;
      el.removeEventListener('wheel', onWheel);
    };
  }, []);

  return (
    <div data-testid="chat-rails" className="pointer-events-none absolute inset-0 z-20">
      {/* LEFT — the one long pose list: surviving rail chips, then the pose
          library. DOM order puts this group before the poke group, so the
          keyboard focus order is the pose list then the voice rail. */}
      <div
        ref={idleColRef}
        data-testid="chat-rails-idle"
        data-rail-gate="none"
        data-pose-list-length={poseRows.length}
        data-pose-rail-numbers={poseRows
          .filter((row) => row.kind === 'rail')
          .map((row) => row.railNum)
          .join(',')}
        role="group"
        aria-label={t(lang, 'chatRailsGroupIdle')}
        className="chat-rail-scroll pointer-events-auto absolute flex flex-col items-center overflow-y-auto overscroll-contain"
        style={{ ...idleColumnStyle, left: 'env(safe-area-inset-left, 0px)' }}
        onPointerDownCapture={onPointerDownCapture}
        onPointerMoveCapture={onPointerMoveCapture}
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

        {poseRows.map((row) => {
          if (row.kind === 'rail') {
            const selected = pinnedClipId === row.clipId;
            const name = t(lang, row.nameKey);
            const purpose = t(lang, row.purposeKey);
            const label = t(lang, 'chatRailsIdleAria', { n: String(row.railNum), name, purpose });
            return (
              <button
                key={`idle:${row.clipId}`}
                type="button"
                data-testid={`chat-rail-idle-${row.railNum}`}
                data-idle-rail-chip={row.railNum}
                data-idle-lib={row.libNum}
                data-c-id={row.code ?? ''}
                aria-pressed={selected}
                aria-label={label}
                title={label}
                disabled={!row.playable}
                onClick={(e) => {
                  if (takeGesture()) return;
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
                  {row.railNum}
                </span>
              </button>
            );
          }

          // Library row: the C/L code he reads, never a bare number.
          const selected = pinnedClipId === row.clipId;
          const label = t(lang, 'chatRailsPoseLibAria', {
            n: row.libKey,
            code: row.code,
            name: row.name,
          });
          return (
            <button
              key={`pose:${row.clipId}`}
              type="button"
              data-testid={`chat-rail-pose-${row.libKey}`}
              data-pose-lib={row.libKey}
              data-pose-lib-num={row.libNum}
              data-c-id={row.code}
              data-pose-kind={row.poseKind}
              aria-pressed={selected}
              aria-label={label}
              title={label}
              onClick={(e) => {
                if (takeGesture()) return;
                e.currentTarget.scrollIntoView({ block: 'nearest' });
                onPick(row.clipId);
              }}
              style={{ width: HIT_SIZE, height: HIT_SIZE }}
              className="flex shrink-0 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white"
            >
              <span
                aria-hidden
                style={CODE_CHIP_STYLE}
                className={`flex items-center justify-center overflow-hidden rounded-md border font-bold leading-none tabular-nums ${
                  selected
                    ? 'border-white/70 bg-white/20 text-white'
                    : 'border-white/10 bg-black/30 text-white/55'
                }`}
              >
                {row.code}
              </span>
            </button>
          );
        })}
      </div>

      {/* RIGHT — poke voice. One recorded performance per chip; two chips may
          share a family only when the recordings differ (`Gasp` / `Gasp ·
          Woven`). Owner 2026-12-05: "keep 2 , 6, 7 … and delete others, and
          move in new poke voice for me to select." Owner 2026-12-06 round 2:
          keep 2/6/7/8, delete 9, make 10/11 sound on a female character, and
          add 12–15. Owner 2026-12-07: "delete 13, keep all others."
          Owner 2026-12-13 (J-137): 「keep 2, delete 3, keep 4, keep 5, delete
          6, keep 7, delete 8, keep 9, delete 10, keep 11, keep 12」 and
          「add new ones follow the biggest number」. The survivors are expressed
          by IDENTITY + the number he spoke in `POKE_RAIL_KEEP_TAKES` +
          `POKE_RAIL_ADDED_TAKES`, so 1/3/6/8/10 stay retired and the survivors
          keep 2/4/5/7/9/11/12 (appended library voices 13–16). Deleting a chip
          never renumbers the rest. `pokeVoiceChipsFor(gender)` means a chip
          with no recording for the character's gender is never rendered — the
          old "silent chip" bug is structurally impossible. It is ONE scrolling
          column: eleven chips do not fit the 360 px band on a 320×568 phone,
          and no chip may be dropped or shrunk. */}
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
              data-poke-code={chip.takes[gender]?.code}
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
