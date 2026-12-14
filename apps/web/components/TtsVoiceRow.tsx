'use client';
// The voice rail on the select board: ONE always-visible, vertically scrolling
// column of numbered voice buttons (owner 2026-12-08).
//
// Owner, verbatim:
//   "For those idle button inside the BUTTON at the left, please release them
//    out and just simply show them all at the left and I scroll up down to
//    select, no need hide inside the button, same to the voice in the right
//    side, releaset them out and easier for me to select."
//
// This file used to be a 2–4 column grid at the bottom of a long page: reachable
// only after scrolling past the cast / scene / language fans, and otherwise
// hidden behind the ⚙️ sheet. It is now a narrow translucent rail pinned to the
// right gutter, so every surviving voice is one scroll away — and #1..#N are
// contiguous, because the owner references buttons by number ("delete 3").
//
// It still says one button per voice this language can ACTUALLY produce:
// `distinctHostedButtons(lang, relayUp)` withholds a second label for a Google
// speaker another button already owns, so the rail can never offer two names
// for one woman. That is Rule 3 at the presentation layer; the chain-level
// enforcement lives in lib/tts-button-registry.ts (`buttonCannotUseGtts`).
// The registry audit also removes a dead or unbundled engine, and
// `planRenderedRow` removes a button this device cannot give its OWN speaker
// (owner 2026-12-05: "Delete the duplicate buttons") — never rendered twice
// with a note. An Add button pulls optional test-pool voices for the language.
//
// SIDE-PLACEMENT NOTES (so this cannot quietly cover her):
//  * Width is `VOICE_RAIL_WIDTH` (44–52 px) — the same order as the chat rails'
//    44 px hit column — and the board keeps `VOICE_RAIL_GUTTER` free on the
//    right, so the character card is never underneath it.
//  * Top stops below the back / mute / board-mode bar; bottom stops above the
//    START bar and the home-indicator safe area.
//  * It scrolls natively (`overflow-y-auto overscroll-contain`), so a touch
//    swipe and a PC mouse wheel both work with the same feel as the chat rails.
//    No second wheel policy is written: `lib/wheel-nav.ts` stays the one place
//    that converts wheel deltas into row steps, and it is horizontal-only.
//  * Tap = select AND audition, through `selectAndAuditionVoice()` — one
//    synchronous call (iOS keeps the gesture), and `playVoiceGreeting` is
//    single-flight, so a second tap interrupts the first line.

import { useEffect, useMemo, useState } from 'react';
import {
  distinctHostedButtons,
  selectRelayFemaleButtons,
  selectRelayLibraryButtons,
  selectRelayVoiceButtons,
  type RelayVoiceButton,
  type TtsButtonVoice,
} from '../lib/tts-button-registry';
import {
  addVoiceOption,
  edgeRelayAvailable,
  freeTierCeiling,
  showsFreeTierLimitNote,
  voiceAddRemaining,
} from '../lib/voice-capability';
import { loadVoices, onVoicesChanged, type RawVoice } from '../lib/browser-voices';
import { currentPlatform, planRenderedRow } from '../lib/voice-synth-plan';
import {
  selectAndAuditionVoice,
  VOICE_RAIL_WIDTH,
  voiceRailEntries,
} from '../lib/voice-rail';
import { voicePickFor, activeVoiceChoice } from '../lib/voice-picks';
import { isDevMode, devMark } from '../lib/dev-mode';
import { t, type Lang } from '../lib/prefs';

/** The language the column is showing, in one glyph (the rail is 44 px wide). */
const RAIL_LANG_GLYPH: Record<string, string> = { yue: '粵', zh: '普', ja: '日', en: 'EN' };

export default function TtsVoiceRow({
  lang,
  characterId,
  companionGender,
  accent,
  onLang,
}: {
  lang: Lang;
  characterId: string;
  /** Kept for call-site compatibility; free delivery gender is per button. */
  companionGender?: 'female' | 'male';
  accent: string;
  onLang: (lang: Lang) => void;
}) {
  const [rev, setRev] = useState(0);
  const [showDev] = useState(() => typeof window !== 'undefined' && isDevMode());
  const [addNote, setAddNote] = useState<string | null>(null);
  // The device voice list, so a button the platform cannot give its OWN
  // speaker to is REMOVED from the row instead of rendered as a second label
  // over the same woman (owner 2026-12-05: "Delete the duplicate buttons").
  const [deviceVoices, setDeviceVoices] = useState<readonly RawVoice[] | null>(null);
  const platform = useMemo(() => currentPlatform(), []);

  useEffect(() => {
    let alive = true;
    void loadVoices().then((list) => { if (alive) setDeviceVoices(list); });
    const off = onVoicesChanged((list) => { if (alive) setDeviceVoices(list); });
    return () => { alive = false; off(); };
  }, []);

  // gTTS speakers first, then the relay male buttons (Edge neural). The male
  // array is empty when no relay is configured, so a missing relay adds no
  // button at all. When the relay is configured but cannot speak right now
  // (breaker open, no male device voice) the button renders disabled with a
  // reason instead of offering a dead option.
  // Without the relay, two hosted buttons with the same speaker are one woman
  // behind two labels. The rail is trimmed BEFORE rendering: `distinctHosted`
  // drops the second Google label, and `planRenderedRow` drops a button this
  // device cannot give its own speaker to. The duplicate is absent, not
  // annotated.
  const relayUp = edgeRelayAvailable();
  const library = selectRelayLibraryButtons(lang);
  const omitted = new Set(planRenderedRow({
    locale: lang,
    relayAvailable: relayUp,
    hosted: distinctHostedButtons(lang, relayUp),
    male: selectRelayVoiceButtons(lang),
    library,
    voices: deviceVoices ?? [],
    platform,
  }).omitted);
  const buttons: Array<TtsButtonVoice | RelayVoiceButton> = [
    ...distinctHostedButtons(lang, relayUp),
    // Relay female (Xiaoyi) sits with the female voices; relay males after it,
    // then the J-128 library speakers (append-only: no existing number moves).
    ...selectRelayFemaleButtons(lang),
    ...selectRelayVoiceButtons(lang),
    ...library,
  ].filter((button) => !omitted.has(button.id));
  // Contiguous 1..N numbers over exactly the buttons above (`lib/voice-rail`).
  const entries = voiceRailEntries(buttons, lang);
  // A pin can name a relay male voice that is not on the rail right now (relay
  // cleared, or the Edge breaker tripped). Only honour pins whose button is
  // actually on screen, otherwise no chip would look selected.
  //
  // The pin is per (locale, gender) since v2, so the mark is resolved for the
  // CHIP's own gender: tapping the male chip must leave the male chip lit, even
  // on a female companion (the other slot is still saved and still meaningful).
  const activeIdFor = (locale: Lang, gender: 'female' | 'male') => {
    const pinned = voicePickFor(locale, gender);
    if (pinned && buttons.some((b) => b.id === pinned)) return pinned;
    const fallback = activeVoiceChoice(locale, gender).id;
    // The active voice can be a withheld duplicate (the second Cantonese
    // female without the relay). Select a button that is actually on screen.
    if (buttons.some((b) => b.id === fallback)) return fallback;
    return buttons.find((b) => b.locale === locale && b.deliveryGender === gender)?.id ?? fallback;
  };
  // The free tier cannot give every language three speakers per gender. Say
  // which languages are short and by how much, from the live catalogue counts,
  // so a two-button rail reads as a tier limit rather than a bug.
  const ceiling = freeTierCeiling(lang);
  const limitNote = showsFreeTierLimitNote(lang);
  const canAdd = voiceAddRemaining(lang) > 0;
  // Male-specific wording, so a blocked library/relay female chip is simply
  // rendered disabled (like Xiaoyi) rather than borrowing the male note.
  const unplayable = buttons.some(
    (b) => b.engine === 'edge' && b.deliveryGender === 'male' && b.unavailableReason,
  );

  const onTap = (button: TtsButtonVoice | RelayVoiceButton) => {
    setRev((n) => n + 1);
    // Pin + greeting in one synchronous call, shared with the Mandarin branch.
    // It stays inside the tap gesture (iOS drops a deferred play()).
    selectAndAuditionVoice(characterId, button.locale, button.id);
    if (button.locale !== lang) onLang(button.locale);
  };

  const onAdd = () => {
    const added = addVoiceOption(lang);
    if (!added) {
      setAddNote(t(lang, 'voiceAddNone'));
      return;
    }
    setAddNote(null);
    setRev((n) => n + 1);
    selectAndAuditionVoice(characterId, lang, added.id);
  };

  return (
    <section
      role="group"
      aria-labelledby="amoji-tts-voice-title"
      data-testid="tts-voice-row"
      data-rev={rev}
      data-character-gender={companionGender ?? 'female'}
      className="pointer-events-auto fixed z-30 flex flex-col"
      style={{
        right: 'env(safe-area-inset-right, 0px)',
        top: 'calc(env(safe-area-inset-top, 0px) + 5.5rem)',
        bottom: 'calc(env(safe-area-inset-bottom, 0px) + 5.5rem)',
        width: VOICE_RAIL_WIDTH,
      }}
    >
      <h2 id="amoji-tts-voice-title" className="sr-only">
        {t(lang, 'chooseVoice')}
      </h2>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-white/10 bg-black/45 shadow-[0_4px_16px_rgba(0,0,0,0.45)] backdrop-blur-md">
        <span
          aria-hidden
          className="shrink-0 border-b border-white/10 pb-0.5 pt-1 text-center text-[9px] font-bold leading-none tracking-wider text-white/55"
        >
          {RAIL_LANG_GLYPH[lang] ?? lang.toUpperCase()}
        </span>
        <div
          data-testid="tts-voice-grid"
          aria-label={t(lang, 'chooseVoice')}
          className="chat-rail-scroll flex min-h-0 flex-1 flex-col items-stretch gap-1 overflow-y-auto overscroll-contain p-0.5"
        >
          {entries.map((entry) => {
            const button = entry.button;
            const selected = button.id === activeIdFor(button.locale, button.deliveryGender);
            const mark = devMark('V', button.n);
            return (
              <button
                key={entry.key}
                type="button"
                aria-label={showDev ? `${mark} ${entry.full}` : entry.full}
                aria-pressed={selected}
                aria-disabled={entry.blocked ? true : undefined}
                disabled={entry.blocked}
                title={`${entry.full} · ${entry.speaker}`}
                data-dev={showDev ? mark : undefined}
                data-voice-n={button.n}
                data-voice-index={entry.index}
                data-voice-id={button.id}
                data-voice-engine={button.engine}
                data-voice-unavailable={entry.blocked ? '1' : undefined}
                onClick={() => onTap(button)}
                className={`fx-press ui-btn relative flex min-h-11 w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border px-0.5 py-1 leading-none ${
                  entry.blocked
                    ? 'cursor-not-allowed border-white/10 bg-black/20 text-white/35'
                    : selected ? 'border-white/80 text-white' : 'border-white/15 bg-black/35 text-white/80'
                }`}
                style={
                  selected && !entry.blocked
                    ? { backgroundColor: `${accent}55`, boxShadow: `inset 0 0 0 1px ${accent}` }
                    : undefined
                }
              >
                <span data-voice-badge={entry.index} className="text-[11px] font-extrabold">
                  {entry.badge}
                </span>
                <span className="max-w-full break-words text-center text-[9px] font-medium leading-[1.05] text-white/75">
                  {entry.short}
                </span>
              </button>
            );
          })}
          {canAdd && (
            <button
              type="button"
              data-testid="tts-voice-add"
              aria-label={t(lang, 'voiceAdd')}
              title={t(lang, 'voiceAddHint')}
              onClick={onAdd}
              className="fx-press relative min-h-11 shrink-0 rounded-lg border border-white/25 bg-black/30 text-[11px] font-bold text-white/80"
            >
              +
            </button>
          )}
        </div>
        {/* A 44 px column cannot print a sentence, so the three status notes
            live as one-line badges whose full text is the accessible name and
            the tooltip. The text and the testids are unchanged. */}
        {unplayable && (
          <span
            role="status"
            data-testid="tts-voice-male-unavailable"
            aria-label={t(lang, 'voiceMaleUnavailable')}
            title={t(lang, 'voiceMaleUnavailable')}
            className="shrink-0 border-t border-white/10 px-1 py-0.5 text-center text-[9px] leading-none text-white/45"
          >
            !
          </span>
        )}
        {addNote && (
          <span
            role="status"
            data-testid="tts-voice-add-note"
            aria-label={addNote}
            title={addNote}
            className="shrink-0 border-t border-white/10 px-1 py-0.5 text-center text-[9px] leading-none text-white/45"
          >
            !
          </span>
        )}
        {limitNote && (
          <span
            role="status"
            data-testid="tts-voice-limit-note"
            aria-label={t(lang, 'voiceFreeTierLimit', {
              language: t(lang, ceiling.languageKey),
              female: String(ceiling.female),
              male: String(ceiling.male),
            })}
            title={t(lang, 'voiceFreeTierLimit', {
              language: t(lang, ceiling.languageKey),
              female: String(ceiling.female),
              male: String(ceiling.male),
            })}
            className="shrink-0 border-t border-white/10 px-1 py-0.5 text-center text-[9px] leading-none text-white/45"
          >
            i
          </span>
        )}
      </div>
    </section>
  );
}
