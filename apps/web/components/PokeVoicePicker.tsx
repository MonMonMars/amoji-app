'use client';
// Owner 2026-12-05: "add the poke voice button to the chat room."
//
// WHAT THIS IS
// The right-hand rail (ChatIdlePokeRails) previews seven recorded reaction
// families, but a tap was fire-and-forget — nothing remembered the choice, so a
// body poke still answered from the per-zone table. This is the missing button:
// tap the chip, pick a voice, and that recorded one-shot becomes the answer to
// every poke (persisted in `amoji.pokeVoice.v1`). "Auto" clears the pin and
// hands the room back to the shipped zone table.
//
// WHY IT LOOKS LIKE THIS
// The owner's 2026-11-30 rule still holds: no sheet, no scrim, never cover her
// while choosing. The trigger is one more 22 px chip in the same right margin
// band as the poke rail, below the seven rail chips/above the composer clear
// zone. The list opens upward as a narrow translucent panel — it exists only
// while the owner is choosing, and Escape (or a pick) closes it.
//
// Preview is the SAME single overlay slot the rail uses (playVoiceClipOverlay),
// so tapping through takes replaces the previous sound instead of stacking, and
// nothing here ever touches speak() / the speech queue (poke SFX is not TTS).

import { useEffect, useState } from 'react';

import { CHAT_RAIL_BAND_BOTTOM_CSS, CHAT_RAIL_METRICS } from '../lib/chat-rails-geometry';
import { playVoiceClipOverlay } from '../lib/play-voice-clip';
import { preloadPokeAudio } from '../lib/poke-audio-buffer';
import { recordedPokeClip } from '../lib/voice-clips';
import {
  loadPokeVoiceCode,
  pokeVoiceOptionsFor,
  pokeVoicePath,
  savePokeVoiceCode,
  type PokeVoiceGender,
  type PokeVoiceOption,
} from '../lib/poke-voice-picker';
import { t, type Lang } from '../lib/prefs';

/** Mirrors `railHitPx` / `railChipPx` in chat-rails-geometry.ts. */
const HIT_SIZE = `clamp(${CHAT_RAIL_METRICS.hitMin}px, ${CHAT_RAIL_METRICS.hitVw}vw, ${CHAT_RAIL_METRICS.hitMax}px)`;
const CHIP_SIZE = `clamp(${CHAT_RAIL_METRICS.chipMin}px, ${CHAT_RAIL_METRICS.chipVw}vw, ${CHAT_RAIL_METRICS.chipMax}px)`;

/** Visible label: localized family, plus the take name when the family repeats. */
function optionLabel(lang: Lang, option: PokeVoiceOption): string {
  const family = option.labelText?.[lang] ?? (option.labelKey ? t(lang, option.labelKey) : option.family);
  return option.take ? `${family} · ${option.take}` : family;
}

export default function PokeVoicePicker({
  lang,
  gender,
  defaultOpen = false,
}: {
  lang: Lang;
  gender: PokeVoiceGender;
  /** Test / storyboard affordance: render the list already open. */
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  // Null on the server and on first paint; the stored pin arrives in the
  // effect so the static export never renders one user's choice.
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    setSelected(loadPokeVoiceCode(gender));
  }, [gender]);

  // Escape closes the list, matching the star screen / picker parity in the
  // room. Capture is deliberate: this panel is the topmost thing while open.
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

  const options = pokeVoiceOptionsFor(gender);
  const current = options.find((o) => o.code === selected) ?? null;
  const triggerLabel = current
    ? `${t(lang, 'pokeVoiceTitle')} — ${current.n != null ? `#${current.n} ` : ''}${optionLabel(lang, current)}`
    : t(lang, 'pokeVoiceOpen');

  const choose = (code: string | null) => {
    const stored = savePokeVoiceCode(code);
    setSelected(stored);
    const path = code ? pokeVoicePath(code) : null;
    if (path) {
      playVoiceClipOverlay(path); // one-shot preview, single overlay slot
      // J-194: decode the newly pinned clip for the next zero-latency poke.
      preloadPokeAudio(path);
    } else {
      preloadPokeAudio(recordedPokeClip(gender));
    }
    setOpen(false);
  };

  return (
    <div data-testid="poke-voice-picker" className="pointer-events-none absolute inset-0 z-20">
      <div
        className="pointer-events-auto absolute flex flex-col items-end"
        style={{
          right: 'env(safe-area-inset-right, 0px)',
          bottom: CHAT_RAIL_BAND_BOTTOM_CSS,
        }}
      >
        {open && (
          <div
            id="poke-voice-panel"
            data-testid="poke-voice-panel"
            role="dialog"
            aria-modal="false"
            aria-label={t(lang, 'pokeVoiceTitle')}
            className="mb-2 max-h-[min(52dvh,22rem)] w-[min(13rem,calc(100vw-4rem))] overflow-y-auto overscroll-contain rounded-xl border border-sky-200/20 bg-black/80 p-1 shadow-lg backdrop-blur-sm"
          >
            <button
              type="button"
              data-testid="poke-voice-auto"
              aria-pressed={selected === null}
              onClick={() => choose(null)}
              className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-left text-[11px] leading-tight focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white ${
                selected === null ? 'bg-white/20 text-white' : 'text-white/70 hover:bg-white/10'
              }`}
            >
              <span>{t(lang, 'pokeVoiceAuto')}</span>
              <span className="text-white/45">{t(lang, 'pokeVoiceAutoDesc')}</span>
            </button>

            {options.map((option) => {
              const label = optionLabel(lang, option);
              const isSelected = selected === option.code;
              // Owner 2026-12-07: "add number to the voices … so I can tell you
              // which one to keep". The rail number is repeated here, inside
              // the same accessible name, so a number he reads on the rail is
              // the number he reads in this list.
              const numbered = option.n != null ? `#${option.n} ` : '';
              return (
                <button
                  key={option.code}
                  type="button"
                  data-testid={`poke-voice-option-${option.code}`}
                  data-poke-voice-code={option.code}
                  data-poke-voice-number={option.n ?? undefined}
                  aria-pressed={isSelected}
                  aria-label={`${numbered}${t(lang, 'pokeVoiceAria', { name: label })}`}
                  onClick={() => choose(option.code)}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-left text-[11px] leading-tight focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white ${
                    isSelected ? 'bg-sky-300/25 text-white' : 'text-white/75 hover:bg-white/10'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {option.n != null && (
                      <span
                        data-poke-voice-number-badge={option.n}
                        className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-sky-300/20 text-[9px] font-bold leading-none text-sky-100"
                      >
                        {option.n}
                      </span>
                    )}
                    <span className="truncate">{label}</span>
                  </span>
                  {option.added && <span className="text-[9px] text-amber-200/80">{t(lang, 'idlePickerNew')}</span>}
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          data-testid="poke-voice-trigger"
          aria-expanded={open}
          aria-controls={open ? 'poke-voice-panel' : undefined}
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
                ? 'border-sky-300/70 bg-sky-300/25 text-white'
                : 'border-sky-200/25 bg-black/35 text-sky-100/85'
            }`}
          >
            聲
          </span>
        </button>
      </div>
    </div>
  );
}
