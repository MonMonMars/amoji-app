// The unboxed voice rail (owner 2026-12-08).
//
// Owner, verbatim:
//   "For those idle button inside the BUTTON at the left, please release them
//    out and just simply show them all at the left and I scroll up down to
//    select, no need hide inside the button, same to the voice in the right
//    side, releaset them out and easier for me to select."
//
// And, asked directly whether that includes the TTS voice buttons: yes.
//
// So the voice buttons are no longer a grid that sits below the fold (and no
// longer reachable only from the ⚙️ sheet): they are ONE always-visible,
// vertically scrolling column of numbered chips. The number IS the handle —
// the owner says "delete 3" and it must mean exactly the third chip he sees.
//
// WHY THIS MODULE IS PURE:
//   * `voiceRailEntries()` is the single place that decides which buttons exist
//     and what number each one carries. The component only paints it, so a test
//     on this function is a test of the real numbering.
//   * `selectAndAuditionVoice()` is the one tap helper. The Mandarin branch
//     (cursor/zh-voice-xiaoyi-0340-0eac) consumes it too, so auditioning can
//     never drift between the rail and the Settings picker.
//
// NUMBERING CONTRACT:
//  1. `index` is contiguous 1..N over the buttons actually rendered for the
//     chosen language — no gaps, so "delete 3" is never a wasted round trip
//     (the owner has had to guess a number once already).
//  2. `n` keeps the registry's per-language number (`data-voice-n`) so existing
//     ids/pins/tests stay meaningful. `index` is what the owner reads.
//  3. The set is trimmed by the same Rule-3 gate the rest of the app uses:
//     `distinctHostedButtons(locale, relayUp)` withholds a Google speaker a
//     second button would only duplicate (Cantonese without the relay), so the
//     rail never offers two labels for one woman. When a button is withheld the
//     survivors renumber contiguously — that is honest, not a gap.

import { t, type Lang } from './prefs';
import { playVoiceGreeting } from './voice';
import { saveVoicePick } from './voice-picks';
import { pitchTierLabelKey } from './voice-capability';
import type { VoiceLocale } from './voice-catalog';
import { CHAT_RAIL_METRICS } from './chat-rails-geometry';
import {
  distinctHostedButtons,
  selectRelayLibraryButtons,
  selectRelayVoiceButtons,
  ttsButtonKey,
  ttsButtonSpeaker,
  type RelayVoiceButton,
  type TtsButtonVoice,
} from './tts-button-registry';

export type VoiceRailButton = TtsButtonVoice | RelayVoiceButton;

/** Rail width token. Taken VERBATIM from the chat rails' tap-column metrics so
 *  the unboxed voice column and the unboxed idle column read as one design:
 *  `clamp(40px, 11.74vw, 44px)` — 44 px from a 375 px phone up. Wide enough for
 *  `#12` plus a four-character label, narrow enough to sit in the select
 *  board's side gutter without touching the character card. */
export const VOICE_RAIL_WIDTH = `clamp(${CHAT_RAIL_METRICS.hitMin}px, ${CHAT_RAIL_METRICS.hitVw}vw, ${CHAT_RAIL_METRICS.hitMax}px)`;
/** Right gutter the select board keeps clear for the rail (width + 8 px air). */
export const VOICE_RAIL_GUTTER = 'calc(env(safe-area-inset-right, 0px) + 3.25rem)';

export interface VoiceRailEntry {
  /** 1-based position in the rail. Contiguous, no gaps. */
  index: number;
  /** Registry per-language number (kept on `data-voice-n`). */
  n: number;
  /** Stable React key. */
  key: string;
  button: VoiceRailButton;
  /** "#3" — the number the owner says out loud. */
  badge: string;
  /** Two-to-four character label that fits the 44–52 px chip. */
  short: string;
  /** Full label for aria-label / title: number, region, source gender, tier. */
  full: string;
  /** The actual speaker behind the button (`tl` or the Edge short name). */
  speaker: string;
  /** True for an Edge male (or withheld) button with no sound right now. */
  blocked: boolean;
}

/**
 * Every button the rail may show for one language, in reading order:
 * hosted Google buttons first, then the relay male voices, then the J-128
 * library speakers (every remaining servable Edge voice in the catalog).
 * Existing numbers never move: the library block only appends.
 */
export function voiceRailButtons(locale: VoiceLocale, relayUp: boolean): VoiceRailButton[] {
  return [
    ...distinctHostedButtons(locale, relayUp),
    ...selectRelayVoiceButtons(locale),
    ...selectRelayLibraryButtons(locale),
  ];
}

/**
 * A short label that survives a 44 px chip: the region name without the
 * parenthetical, capped at four CJK characters (six ASCII ones), plus the
 * speaker glyph. `#index` is still the primary handle; this is orientation.
 */
export function shortVoiceLabel(full: string, gender: 'female' | 'male'): string {
  const base = (full.replace(/[（(].*$/, '').trim() || full.trim());
  const chars = Array.from(base);
  const ascii = /^[\x20-\x7e]+$/.test(base);
  const cap = ascii ? 6 : 4;
  const clipped = chars.length > cap ? chars.slice(0, cap).join('') : base;
  return `${clipped}${gender === 'male' ? '♂' : '♀'}`;
}

/**
 * The numbered rail, ready to paint.
 *
 * Takes the buttons the caller already gated (the board keeps its
 * `distinctHostedButtons(lang, relayUp)` call visible so the Rule-3 trim is
 * verifiable at the call site) and assigns contiguous 1..N numbers. `relayUp`
 * is deliberately NOT a parameter here: withholding is the registry's job, and
 * numbering must not be able to disagree with what was rendered.
 */
export function voiceRailEntries(
  buttons: readonly VoiceRailButton[],
  lang: Lang,
): VoiceRailEntry[] {
  return buttons.map((button, i) => {
    const index = i + 1;
    const region = t(lang, button.labelKey);
    // A library speaker's own name is what tells it apart from the region's
    // other speakers, so the chip shows the name and the region moves into the
    // full label. Primary buttons have no name and keep the region chip.
    const name = button.label?.trim();
    const chipLabel = name || region;
    const genderLabel = button.deliveryGender === 'male' ? t(lang, 'voiceFreeMale') : t(lang, 'voiceFreeFemale');
    const pitchLabel = t(lang, pitchTierLabelKey(button.pitchTier));
    const gender = button.deliveryGender === 'male' ? 'male' : 'female';
    const blocked = button.engine === 'edge' ? !!button.unavailableReason : false;
    return {
      index,
      n: button.n,
      key: ttsButtonKey(button),
      button,
      badge: `#${index}`,
      short: shortVoiceLabel(chipLabel, gender),
      full: name
        ? `#${index} ${name} · ${region} · ${genderLabel} · ${pitchLabel}`
        : `#${index} ${region} · ${genderLabel} · ${pitchLabel}`,
      speaker: ttsButtonSpeaker(button),
      blocked,
    };
  });
}

/**
 * Tap = select AND audition, in one synchronous call.
 *
 * WHY ONE HELPER: the select board, the Settings picker and the Mandarin
 * branch must all (a) persist the pin and (b) start the greeting inside the
 * same tap gesture — iOS drops a `play()` that was deferred past the gesture,
 * and two call sites drifting is how a button ends up selecting without
 * speaking. `playVoiceGreeting` itself is single-flight, so a second tap
 * interrupts the first line instead of stacking two speakers.
 *
 * `cursor/zh-voice-xiaoyi-0340-0eac` consumes THIS name.
 */
export function selectAndAuditionVoice(
  characterId: string,
  locale: VoiceLocale,
  choiceId: string,
): void {
  saveVoicePick(locale, choiceId);
  playVoiceGreeting(characterId, locale, choiceId);
}
