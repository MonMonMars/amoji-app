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
// Two dense numbered strips, inboard of the shipped rails (see
// `chatDenseRailLayout()` in lib/chat-rails-geometry.ts for why they cannot be
// second 44 px columns): the pose LIBRARY on the left, the poke-voice LIBRARY on
// the right. Number only — the panels keep the full names.
//
//   `P1…P146`  pose library   (`visiblePoseLibraryNumbering()`, picker order;
//                             J-131 removes the 22 deleted rail clips, numbers
//                             preserved with gaps — never renumbered)
//   `V1…V19`   voice library  (`voiceLibraryForGender()`, numbers are global)
//
// The prefix is deliberate. A bare number on the left already means a rail chip
// (`ChatIdlePokeRails` 1…27) and on the right a poke chip (2…12), both shipped
// contracts. Re-using those numbers for a different list is the confusion he has
// complained about, so a library row is always spoken with its prefix.
//
// NOT A SECOND PLAYBACK PATH
// A pose tap calls `onPickPose(clipId)` — the page's `pickPose` →
// `savePosePreview` → `idleClip` → `playNamedIdle` → `playClipAsIdle`, the same
// path the panel and the rail use. A voice tap calls `savePokeVoiceCode` and the
// shared single-overlay preview, exactly like `PokeVoicePicker`. Nothing here
// resolves a clip, chooses a take or touches the rails.
//
// SCROLLING reuses `handleColumnWheel` (lib/wheel-nav.ts) — the same vertical
// policy the rails use, no second implementation. Touch scroll is `pan-y` via
// `chat-rail-scroll`.
//
// 2D companions: the face card leaves only a 48 px gutter, so an inboard strip
// would sit on her face. The strips are not mounted there (the page gates on
// `faceOnly`, exactly like `PosePicker`); the two triggers stay, so nothing is
// unreachable — see docs/RAIL_NUMBERS.md.

import { useEffect, useRef, useState } from 'react';

import {
  CHAT_RAIL_BAND_BOTTOM_CSS,
  CHAT_RAIL_METRICS,
  DENSE_RAIL_LEFT_PX,
  DENSE_RAIL_WIDTH_CSS,
} from '../lib/chat-rails-geometry';
import { playVoiceClipOverlay } from '../lib/play-voice-clip';
import {
  loadPokeVoiceCode,
  pokeVoicePath,
  savePokeVoiceCode,
  type PokeVoiceGender,
} from '../lib/poke-voice-picker';
import {
  visiblePoseLibraryNumbering,
  voiceLibraryForGender,
  type PoseLibraryNumber,
  type VoiceLibraryNumber,
} from '../lib/rail-numbering';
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

function VoiceChip({
  row,
  lang,
  selected,
  onPick,
}: {
  row: VoiceLibraryNumber;
  lang: Lang;
  selected: boolean;
  onPick: (code: string) => void;
}) {
  // The aria name carries BOTH numbers: the library number he prunes by and the
  // rail chip this take already owns, so the two surfaces cross-reference.
  const rail = row.railNumber != null ? ` rail ${row.railNumber}` : '';
  const label = t(lang, 'pokeVoiceAria', { name: `${row.key}${rail} ${row.label}` });
  return (
    <button
      type="button"
      data-testid={`chat-dense-voice-${row.key}`}
      data-voice-lib-number={row.n}
      data-voice-lib-key={row.key}
      data-voice-code={row.code}
      data-voice-rail-number={row.railNumber ?? undefined}
      aria-pressed={selected}
      aria-label={label}
      title={label}
      onClick={() => onPick(row.code)}
      className={`flex aspect-square items-center justify-center rounded-[3px] border bg-black/45 text-[7px] font-bold leading-none tabular-nums tracking-tight focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white ${
        selected ? 'border-sky-300 bg-sky-300/30 text-white' : 'border-sky-200/30 text-sky-100/85'
      }`}
    >
      {row.key}
    </button>
  );
}

export default function ChatRailDenseColumns({
  lang,
  gender,
  selectedPose,
  onPickPose,
}: {
  lang: Lang;
  gender: PokeVoiceGender;
  /** The pose preview currently on stage (page `previewPose`). */
  selectedPose: string | null;
  /** Page `pickPose` — the existing `idleClip` application path. */
  onPickPose: (clipId: string) => void;
}) {
  const poses = visiblePoseLibraryNumbering();
  const voices = voiceLibraryForGender(gender);

  // Same read/persist pair as the `声` panel: one stored CMA code, shared.
  const [voiceCode, setVoiceCode] = useState<string | null>(null);
  useEffect(() => {
    setVoiceCode(loadPokeVoiceCode(gender));
  }, [gender]);

  const pickVoice = (code: string) => {
    const stored = savePokeVoiceCode(code);
    setVoiceCode(stored);
    const path = code ? pokeVoicePath(code) : null;
    if (path) playVoiceClipOverlay(path); // one-shot, single overlay slot
  };

  // One effect, the shared column policy — same as the rails.
  const poseColRef = useRef<HTMLDivElement | null>(null);
  const voiceColRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const columns = [poseColRef.current, voiceColRef.current]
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

      {/* RIGHT — the poke-voice library, inboard of the poke rail. */}
      <div
        ref={voiceColRef}
        data-testid="chat-dense-voice"
        data-dense-gate="none"
        data-dense-voice-gender={gender}
        role="group"
        aria-label={t(lang, 'pokeVoiceTitle')}
        className="chat-rail-scroll chat-dense-rail pointer-events-auto absolute flex-col overflow-y-auto overscroll-contain"
        style={{
          right: `calc(env(safe-area-inset-right, 0px) + ${DENSE_RAIL_LEFT_PX}px)`,
          top: BAND_TOP,
          bottom: BAND_BOTTOM,
          width: DENSE_RAIL_WIDTH_CSS,
        }}
      >
        <div
          className="grid w-full gap-px"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(18px, 1fr))' }}
        >
          {voices.map((row) => (
            <span key={row.code} className="contents">
              <VoiceChip
                row={row}
                lang={lang}
                selected={voiceCode === row.code}
                onPick={pickVoice}
              />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
