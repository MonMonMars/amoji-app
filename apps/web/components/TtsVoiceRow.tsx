'use client';
// The voice row on the select board: one button per voice this language can
// ACTUALLY produce.
//
// It used to render 58 Edge neural buttons (male+female, numbered) which all
// played the same audio, because the Edge read-aloud endpoint refuses this app
// and every tap fell through to the one Google Translate voice for that
// language. Ten buttons, one sound.
//
// Now the row is driven by tts-button-registry, which is gated on the engine
// audit: a dead or unbundled engine cannot appear here. A button whose speaker
// this row cannot make genuinely different is REMOVED (owner 2026-12-05:
// "Delete the duplicate buttons") — never rendered twice with a note. An Add
// button pulls optional test-pool voices for the current language.

import { useEffect, useMemo, useState } from 'react';
import {
  distinctHostedButtons,
  selectRelayVoiceButtons,
  ttsButtonKey,
  ttsButtonSpeaker,
  type RelayVoiceButton,
  type TtsButtonVoice,
} from '../lib/tts-button-registry';
import {
  addVoiceOption,
  edgeRelayAvailable,
  freeTierCeiling,
  pitchTierLabelKey,
  showsFreeTierLimitNote,
  voiceAddRemaining,
} from '../lib/voice-capability';
import { loadVoices, onVoicesChanged, type RawVoice } from '../lib/browser-voices';
import { currentPlatform, planRenderedRow } from '../lib/voice-synth-plan';
import { playVoiceGreeting } from '../lib/voice';
import { saveVoicePick, voicePickFor, activeVoiceChoice } from '../lib/voice-picks';
import { isDevMode, devMark } from '../lib/dev-mode';
import { t, type Lang } from '../lib/prefs';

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
  const [showAll, setShowAll] = useState(false);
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
  // behind two labels. The row is trimmed BEFORE rendering: the duplicate is
  // absent, not annotated.
  const relayUp = edgeRelayAvailable();
  const plannedLocales = showAll ? (['yue', 'zh', 'ja', 'en'] as const) : ([lang] as const);
  const omitted = new Set(plannedLocales.flatMap((locale) => planRenderedRow({
    locale,
    relayAvailable: relayUp,
    hosted: distinctHostedButtons(locale, relayUp),
    male: selectRelayVoiceButtons(locale),
    voices: deviceVoices ?? [],
    platform,
  }).omitted));
  const hosted = showAll
    ? (['yue', 'zh', 'ja', 'en'] as const).flatMap((locale) => distinctHostedButtons(locale, relayUp))
    : distinctHostedButtons(lang, relayUp);
  const buttons: Array<TtsButtonVoice | RelayVoiceButton> = [
    ...hosted,
    ...(showAll ? selectRelayVoiceButtons() : selectRelayVoiceButtons(lang)),
  ].filter((button) => !omitted.has(button.id));
  // A pin can name a relay male voice that is not rendered right now (relay
  // cleared, or the Edge breaker tripped). Only honour pins whose button is
  // actually on screen, otherwise no button would look selected.
  const activeIdFor = (locale: Lang) => {
    const pinned = voicePickFor(locale, companionGender);
    if (pinned && buttons.some((b) => b.id === pinned)) return pinned;
    const fallback = activeVoiceChoice(locale, companionGender).id;
    // The active voice can be a withheld duplicate (the second Cantonese
    // female without the relay). Select a button that is actually on screen.
    if (buttons.some((b) => b.id === fallback)) return fallback;
    return buttons.find((b) => b.locale === locale)?.id ?? fallback;
  };
  const activeId = activeIdFor(lang);
  // The free tier cannot give every language three speakers per gender. Say
  // which languages are short and by how much, from the live catalogue counts,
  // so a two-button row reads as a tier limit rather than a bug.
  const ceiling = freeTierCeiling(lang);
  const limitNote = !showAll && showsFreeTierLimitNote(lang);
  const canAdd = voiceAddRemaining(lang) > 0;

  const onTap = (button: TtsButtonVoice | RelayVoiceButton) => {
    saveVoicePick(button.locale, button.id);
    setRev((n) => n + 1);
    if (button.locale !== lang) onLang(button.locale);
    playVoiceGreeting(characterId, button.locale, button.id);
  };

  const onAdd = () => {
    const added = addVoiceOption(lang);
    if (!added) {
      setAddNote(t(lang, 'voiceAddNone'));
      return;
    }
    setAddNote(null);
    saveVoicePick(lang, added.id);
    setRev((n) => n + 1);
    playVoiceGreeting(characterId, lang, added.id);
  };

  return (
    <section role="group" aria-labelledby="amoji-tts-voice-title" className="pointer-events-auto w-full min-w-0" data-testid="tts-voice-row" data-rev={rev}>
      <div className="mb-1 flex items-center justify-center gap-2">
        <h2 id="amoji-tts-voice-title" className="text-center text-[11px] font-medium uppercase tracking-[0.18em] text-white/60">
          {t(lang, 'chooseVoice')}
        </h2>
        <button
          type="button"
          aria-pressed={showAll}
          aria-label={showAll ? t(lang, 'voiceThisLanguage') : t(lang, 'voiceShowAll')}
          data-dev={showDev ? 'V0' : undefined}
          onClick={() => setShowAll((on) => !on)}
          className="fx-press relative rounded-full border border-white/15 bg-black/30 px-2 py-0.5 text-[10px] text-white/70"
        >
          {showAll ? t(lang, 'voiceThisLanguage') : t(lang, 'voiceShowAll')}
        </button>
        {canAdd && (
          <button
            type="button"
            data-testid="tts-voice-add"
            aria-label={t(lang, 'voiceAdd')}
            title={t(lang, 'voiceAddHint')}
            onClick={onAdd}
            className="fx-press relative rounded-full border border-white/25 bg-black/30 px-2 py-0.5 text-[10px] text-white/80"
          >
            {t(lang, 'voiceAdd')}
          </button>
        )}
      </div>
      <div className="w-full" data-testid="tts-voice-grid">
        <div className="grid w-full grid-cols-2 gap-1 min-[420px]:grid-cols-3 sm:grid-cols-4">
          {buttons.map((button) => {
            const selected = button.id === activeIdFor(button.locale);
            const mark = devMark('V', button.n);
            const relayBlocked = button.engine === 'edge' ? button.unavailableReason ?? null : null;
            const genderLabel = button.deliveryGender === 'male'
              ? t(lang, 'voiceFreeMale')
              : t(lang, 'voiceFreeFemale');
            const pitchLabel = t(lang, pitchTierLabelKey(button.pitchTier));
            const numLabel = `#${button.n} ${t(lang, button.labelKey)} · ${genderLabel} · ${pitchLabel}`;
            return (
              <button
                key={ttsButtonKey(button)}
                type="button"
                aria-label={numLabel}
                aria-pressed={selected}
                aria-disabled={relayBlocked ? true : undefined}
                disabled={!!relayBlocked}
                title={relayBlocked ?? `${t(lang, button.labelKey)} · ${ttsButtonSpeaker(button)}`}
                data-dev={showDev ? mark : undefined}
                data-voice-n={button.n}
                data-voice-id={button.id}
                data-voice-unavailable={relayBlocked ?? undefined}
                onClick={() => onTap(button)}
                className={`fx-press ui-btn relative min-h-9 rounded-xl border px-1.5 py-1 text-left text-[10px] font-medium leading-tight ${
                  relayBlocked
                    ? 'cursor-not-allowed border-white/10 bg-black/20 text-white/35'
                    : selected ? 'border-white/80 text-white' : 'border-white/15 bg-black/35 text-white/80'
                }`}
                style={selected && !relayBlocked ? { backgroundColor: `${accent}55`, boxShadow: `inset 0 0 0 1px ${accent}` } : undefined}
              >
                {showDev ? `${mark} ${numLabel}` : numLabel}
              </button>
            );
          })}
        </div>
        {buttons.some((b) => b.engine === 'edge' && b.unavailableReason) && (
          <p role="status" className="mt-1 px-1 text-center text-[10px] leading-relaxed text-white/45" data-testid="tts-voice-male-unavailable">
            {t(lang, 'voiceMaleUnavailable')}
          </p>
        )}
        {addNote && (
          <p role="status" className="mt-1 px-1 text-center text-[10px] leading-relaxed text-white/45" data-testid="tts-voice-add-note">
            {addNote}
          </p>
        )}
        {limitNote && (
          <p
            role="status"
            className="mt-1 px-1 text-center text-[10px] leading-relaxed text-white/45"
            data-testid="tts-voice-limit-note"
          >
            {t(lang, 'voiceFreeTierLimit', {
              language: t(lang, ceiling.languageKey),
              female: String(ceiling.female),
              male: String(ceiling.male),
            })}
          </p>
        )}
      </div>
    </section>
  );
}
