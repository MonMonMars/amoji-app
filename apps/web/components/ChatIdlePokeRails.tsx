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
// Geometry is owned by lib/chat-rails-geometry.ts — the same numbers this
// component applies inline are the ones the layout test asserts against the
// projected character column, so the test proves the real placement rather than
// a copy of it.
//
// Visible chip = 22 px, tap target = 44 px at ≥ 375 px (40 px on very narrow
// phones). The hit area is the button box; the chip is a small span inside it.
// There is deliberately no entrance animation, so `prefers-reduced-motion` has
// nothing to disable.

import { CHAT_RAIL_METRICS } from '../lib/chat-rails-geometry';
import { listIdlePickerRows } from '../lib/idle-chat-picker';
import { POKE_SPEECH_ZONES, POKE_VOICE_CHIPS, type PokeSpeechZone } from '../lib/poke-speech';
import { t, type Lang } from '../lib/prefs';

/** Mirrors `railHitPx` / `railChipPx` in chat-rails-geometry.ts. */
const HIT_SIZE = `clamp(${CHAT_RAIL_METRICS.hitMin}px, ${CHAT_RAIL_METRICS.hitVw}vw, ${CHAT_RAIL_METRICS.hitMax}px)`;
const CHIP_SIZE = `clamp(${CHAT_RAIL_METRICS.chipMin}px, ${CHAT_RAIL_METRICS.chipVw}vw, ${CHAT_RAIL_METRICS.chipMax}px)`;

const ZONE_LABEL: Record<PokeSpeechZone, 'chatRailsPokeHead' | 'chatRailsPokeSide' | 'chatRailsPokeFront'> = {
  head: 'chatRailsPokeHead',
  side: 'chatRailsPokeSide',
  front: 'chatRailsPokeFront',
};

const columnStyle = {
  top: `calc(${CHAT_RAIL_METRICS.topClearPx}px + env(safe-area-inset-top, 0px))`,
  bottom: `calc(${CHAT_RAIL_METRICS.bottomClearPx}px + env(safe-area-inset-bottom, 0px))`,
  width: HIT_SIZE,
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
  /** `variant` is the existing `pokeN` index into that zone's bank. */
  onPokeVoice: (zone: PokeSpeechZone, variant: number) => void;
}) {
  const rows = listIdlePickerRows();
  // Keep the rail narrow: one column per zone, three chips each (see
  // POKE_VOICE_CHIPS). Order comes from the speech module, so the numbers never
  // move if a bank is reordered.
  const zones = POKE_SPEECH_ZONES;

  return (
    <div data-testid="chat-rails" className="pointer-events-none absolute inset-0 z-20">
      {/* LEFT — idle. DOM order puts this group before the poke group, so the
          keyboard focus order is left rail then right rail. */}
      <div
        data-testid="chat-rails-idle"
        role="group"
        aria-label={t(lang, 'chatRailsGroupIdle')}
        className="chat-rail-scroll pointer-events-auto absolute flex flex-col items-center overflow-y-auto overscroll-contain"
        style={{ ...columnStyle, left: 'env(safe-area-inset-left, 0px)' }}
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
          const label = t(lang, 'chatRailsIdleAria', { n: String(n), name: row.shortName });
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
              title={`${label} · ${row.label}`}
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

      {/* RIGHT — poke voice. Grouped by zone with a small gap; numbers 1..9 are
          stable (head, side, front × three variants). */}
      <div
        data-testid="chat-rails-poke"
        role="group"
        aria-label={t(lang, 'chatRailsGroupPoke')}
        className="chat-rail-scroll pointer-events-auto absolute flex flex-col items-center overflow-y-auto overscroll-contain"
        style={{ ...columnStyle, right: 'env(safe-area-inset-right, 0px)' }}
      >
        {zones.map((zone, zi) => (
          <div key={zone} className={`flex flex-col items-center ${zi > 0 ? 'mt-2' : ''}`}>
            {POKE_VOICE_CHIPS.filter((chip) => chip.zone === zone).map((chip) => {
              const zoneName = t(lang, ZONE_LABEL[zone]);
              const label = t(lang, 'chatRailsPokeAria', { n: String(chip.n), zone: zoneName });
              return (
                <button
                  key={`poke:${chip.n}`}
                  type="button"
                  data-testid={`chat-rail-poke-${chip.n}`}
                  data-poke-rail-chip={chip.n}
                  data-poke-zone={zone}
                  data-poke-variant={chip.variant}
                  aria-label={label}
                  title={label}
                  onClick={(e) => {
                    e.currentTarget.scrollIntoView({ block: 'nearest' });
                    onPokeVoice(zone, chip.variant);
                  }}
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
        ))}
      </div>
    </div>
  );
}
