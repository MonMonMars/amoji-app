'use client';
// Owner 2026-12-08 03:10, verbatim:
//
//   "Keep them but show all the buttons outside on the chat room. And show them
//    with number. So I can select which one to stay"
//
// He was asked whether the two small `姿` (PosePicker) and `声` (PokeVoicePicker)
// chips should be deleted. They stay — and everything they contain must ALSO be
// visible on the stage, numbered, so he can prune by number instead of opening a
// panel. Nothing may stay reachable ONLY through a popup.
//
// WHAT THIS RENDERS
// ONE dense numbered strip, inboard of the shipped idle rail (see
// `chatDenseRailLayout()` in lib/chat-rails-geometry.ts for why it cannot be a
// second 44 px column): the pose LIBRARY on the left. Number only — the panels
// keep the full names.
//
//   `P1…P146`  pose library   (`visiblePoseLibraryNumbering()`, picker order;
//                             J-131 removes the 22 deleted rail clips, numbers
//                             preserved with gaps — never renumbered)
//
// 2026-12-13 (J-135) — THE VOICE STRIP IS GONE. The `V1…V16` column on the
// right is no longer mounted. The owner, verbatim: 「all the VXX are the same
// voices, please delete all VXX」. Deleting only some rows was not enough: the
// strip duplicated what the numbered poke rail already shows, and he read the
// `V` numbers as extra voices that would not go away. Choosing a poke voice
// still works exactly as before — on the rail (`ChatIdlePokeRails` 1…11) and
// in the `声` panel — so nothing became unreachable. `voiceLibraryForGender()`
// stays in rail-numbering.ts only so the printed inventory and its guard test
// can prove the strip is retired; no component renders it.
//
 // The remaining prefix is deliberate. A bare number on the left already means a
 // rail chip (`ChatIdlePokeRails` 1, 2, 7, 10, 19 after J-131) and on the right a
 // poke chip (1…11); a library row is always spoken `P14`.
//
// NOT A SECOND PLAYBACK PATH
// A pose tap calls `onPickPose(clipId)` — the page's `pickPose` →
// `savePosePreview` → `idleClip` → `playNamedIdle` → `playClipAsIdle`, the same
// path the panel and the rail use. Nothing here resolves a clip or touches a
// rail.
//
// SCROLLING reuses `handleColumnWheel` (lib/wheel-nav.ts) — the same vertical
// policy the rails use, no second implementation. Touch scroll is `pan-y` via
// `chat-rail-scroll`.
//
// 2D companions: the face card leaves only a 48 px gutter, so an inboard strip
// would sit on her face. The strip is not mounted there (the page gates on
// `faceOnly`, exactly like `PosePicker`); the trigger stays, so nothing is
// unreachable — see docs/RAIL_NUMBERS.md.

import { useEffect, useRef } from 'react';

import {
  CHAT_RAIL_BAND_BOTTOM_CSS,
  CHAT_RAIL_METRICS,
  DENSE_RAIL_LEFT_PX,
  DENSE_RAIL_WIDTH_CSS,
} from '../lib/chat-rails-geometry';
import {
  visiblePoseLibraryNumbering,
  type PoseLibraryNumber,
} from '../lib/rail-numbering';
import type { PokeVoiceGender } from '../lib/poke-voice-picker';
import { t, type Lang } from '../lib/prefs';
import { handleColumnWheel } from '../lib/wheel-nav';

/** Same vertical band as the shipped rails. */
const BAND_TOP = `calc(${CHAT_RAIL_METRICS.topClearPx}px + env(safe-area-inset-top, 0px))`;
/** Same measured-dock clearance as the two shipped rails (J-082). */
const BAND_BOTTOM = CHAT_RAIL_BAND_BOTTOM_CSS;

/** Border tint = the clip's real type, the same language the panel uses. */
const POSE_TINT: Record<string, string> = {
  owner: 'border-amber-200/60 text-amber-100',
  dance: 'border-teal-200/40 text-teal-100/85',
  martial: 'border-rose-200/40 text-rose-100/85',
  other: 'border-white/20 text-white/65',
};

const POSE_KIND_LABEL = {
  dance: 'posePickerTagDance',
  martial: 'posePickerTagMartial',
  pose: 'posePickerTagPose',
} as const;

function PoseChip({
  row,
  lang,
  selected,
  onPick,
}: {
  row: PoseLibraryNumber;
  lang: Lang;
  selected: boolean;
  onPick: (clipId: string) => void;
}) {
  const name = `${row.key} ${row.label} ${row.name}`;
  const label = t(lang, 'posePickerAria', { name });
  return (
    <button
      type="button"
      data-testid={`chat-dense-pose-${row.key}`}
      data-pose-lib-number={row.n}
      data-pose-lib-key={row.key}
      data-pose-clip={row.clipId}
      data-pose-lib-group={row.group}
      data-pose-lib-kind={row.kind}
      aria-pressed={selected}
      aria-label={label}
      title={`${name} — ${t(lang, POSE_KIND_LABEL[row.kind])}`}
      onClick={() => onPick(row.clipId)}
      className={`flex aspect-square items-center justify-center rounded-[3px] border bg-black/45 text-[7px] font-bold leading-none tabular-nums tracking-tight focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white ${
        selected ? 'border-white/85 bg-white/30 text-white' : POSE_TINT[row.group]
      }`}
    >
      {row.key}
    </button>
  );
}

export default function ChatRailDenseColumns({
  lang,
  selectedPose,
  onPickPose,
}: {
  lang: Lang;
  /**
   * Kept in the public prop type so the page's call site does not churn, but the
   * voice strip it selected a gender for is retired (J-135). No voice row is
   * rendered; see the header comment.
   */
  gender?: PokeVoiceGender;
  /** The pose preview currently on stage (page `previewPose`). */
  selectedPose: string | null;
  /** Page `pickPose` — the existing `idleClip` application path. */
  onPickPose: (clipId: string) => void;
}) {
  const poses = visiblePoseLibraryNumbering();

  // One effect, the shared column policy — same as the rails.
  const poseColRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = poseColRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => { handleColumnWheel(el, event); };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  return (
    <div
      data-testid="chat-dense-rails"
      className="pointer-events-none absolute inset-0 z-10"
    >
      {/* LEFT — the pose library, inboard of the idle rail. */}
      <div
        ref={poseColRef}
        data-testid="chat-dense-pose"
        data-dense-gate="none"
        role="group"
        aria-label={t(lang, 'posePickerTitle')}
        className="chat-rail-scroll chat-dense-rail pointer-events-auto absolute flex-col overflow-y-auto overscroll-contain"
        style={{
          left: `calc(env(safe-area-inset-left, 0px) + ${DENSE_RAIL_LEFT_PX}px)`,
          top: BAND_TOP,
          bottom: BAND_BOTTOM,
          width: DENSE_RAIL_WIDTH_CSS,
        }}
      >
        <div
          className="grid w-full gap-px"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(18px, 1fr))' }}
        >
          {poses.map((row, i) => (
            <span key={row.clipId} className="contents">
              {/* Group boundary: a hairline, not a label that eats a row. */}
              {i > 0 && poses[i - 1]!.group !== row.group && (
                <span
                  aria-hidden
                  data-pose-lib-separator={row.group}
                  className="col-span-full h-px bg-white/25"
                />
              )}
              <PoseChip
                row={row}
                lang={lang}
                selected={selectedPose === row.clipId}
                onPick={onPickPose}
              />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
