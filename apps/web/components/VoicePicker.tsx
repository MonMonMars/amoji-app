'use client';
// Settings → Voice. One button per voice this app can actually play.
//
// This used to list every Edge neural short name — 58 of them — grouped by
// language and gender. The Edge read-aloud endpoint refuses this app, so all 58
// produced the same fallback audio and the picker was a wall of buttons that
// could not change what you heard.
//
// It now lists the voices that really differ, per language, and states the
// engine verdict for everything that does not work, so the short list is
// explained rather than mysterious. Every hosted gTTS speaker is female, so
// the list is all female: no pitched-down "male" button is offered. An Add
// button pulls optional same-bucket regional codes from the test pool for
// auditioning.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  distinctHostedButtons,
  selectRelayFemaleButtons,
  selectRelayLibraryButtons,
  selectRelayVoiceButtons,
  selectTtsButtons,
  ttsButtonSpeaker,
  type RelayVoiceButton,
  type TtsButtonVoice,
} from '../lib/tts-button-registry';
import { activeVoiceChoice, loadVoicePicks, saveVoicePick, type VoicePickMap } from '../lib/voice-picks';
import {
  addVoiceOption,
  edgeRelayAvailable,
  freeTierCeiling,
  pitchTierLabelKey,
  showsFreeTierLimitNote,
  voiceAddRemaining,
} from '../lib/voice-capability';
import { previewVoiceChoice, previewOsVoice } from '../lib/voice';
import { t, type Lang } from '../lib/prefs';
import type { VoiceLocale } from '../lib/voice-catalog';
import { loadVoices, onVoicesChanged, type RawVoice } from '../lib/browser-voices';
import {
  currentPlatform,
  planRenderedRow,
} from '../lib/voice-synth-plan';
import OsVoiceRow from './OsVoiceRow';
import OsVoiceDiagnostics from './OsVoiceDiagnostics';
import TtsLabPanel from './TtsLabPanel';
import TtsAppPicksPanel from './TtsAppPicksPanel';

const LOCALES: VoiceLocale[] = ['yue', 'zh', 'ja', 'en'];
/** Native names, so the language itself is readable in any UI language. */
const LANGUAGE_LABEL: Record<VoiceLocale, string> = {
  yue: '廣東話',
  zh: '中文',
  ja: '日本語',
  en: 'English',
};

export default function VoicePicker({
  lang,
  characterId: _characterId,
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
  const [picks, setPicks] = useState<VoicePickMap>(() => loadVoicePicks());
  const [playing, setPlaying] = useState<string | null>(null);
  const [showDiag, setShowDiag] = useState(false);
  const [rev, setRev] = useState(0);
  const [addNote, setAddNote] = useState<Partial<Record<VoiceLocale, string>>>({});
  // The device voice list, so a button that would share the last installed
  // speaker can say so instead of silently claiming to be a different person.
  const [deviceVoices, setDeviceVoices] = useState<readonly RawVoice[] | null>(null);
  const platform = useMemo(() => currentPlatform(), []);
  // High-water mark, per language, of how many distinct device speakers this
  // row has been built for. It is what makes a mid-session shrink a labelled
  // transient instead of a row that loses buttons under the user's finger.
  const builtForRef = useRef<Map<VoiceLocale, Partial<Record<'female' | 'male', number>>>>(new Map());

  useEffect(() => {
    let alive = true;
    void loadVoices().then((list) => { if (alive) setDeviceVoices(list); });
    const off = onVoicesChanged((list) => { if (alive) setDeviceVoices(list); });
    return () => { alive = false; off(); };
  }, []);

  const onTap = (button: TtsButtonVoice | RelayVoiceButton) => {
    const next = saveVoicePick(button.locale, button.id);
    setPicks(next);
    setPlaying(button.id);
    if (button.locale !== lang) onLang(button.locale);
    void previewVoiceChoice(button.locale, button.id)
      .then(() => setPlaying((id) => (id === button.id ? null : id)))
      .catch(() => setPlaying((id) => (id === button.id ? null : id)));
  };

  const onAdd = (locale: VoiceLocale) => {
    const added = addVoiceOption(locale);
    if (!added) {
      setAddNote((prev) => ({ ...prev, [locale]: t(lang, 'voiceAddNone') }));
      return;
    }
    setAddNote((prev) => ({ ...prev, [locale]: undefined }));
    setRev((n) => n + 1);
    const next = saveVoicePick(locale, added.id);
    setPicks(next);
    setPlaying(added.id);
    if (locale !== lang) onLang(locale);
    void previewVoiceChoice(locale, added.id)
      .then(() => setPlaying((id) => (id === added.id ? null : id)))
      .catch(() => setPlaying((id) => (id === added.id ? null : id)));
  };

  // Re-read on every render: the relay URL can be changed in Settings, and the
  // Edge breaker can trip after a failed preview. False => no male buttons.
  const relayUp = edgeRelayAvailable();

  return (
    <div className="space-y-3" data-voice-rev={rev}>
      <div>
        <p className="text-sm text-white/85">{t(lang, 'voicePickerTitle')}</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-white/45">{t(lang, 'voicePickerHint')}</p>
      </div>
      {!relayUp && (
        <p className="text-[10px] leading-relaxed text-white/40" role="status" data-testid="voice-relay-off">
          {t(lang, 'voiceRelayOff')}
        </p>
      )}
      {LOCALES.map((locale) => {
        // Without the relay, two buttons carrying the same Google `tl` speaker
        // are one woman behind two labels. Keep the first; the withheld count
        // is explained below. With the relay every button has its own neural id.
        const allHosted = selectTtsButtons(locale);
        const hostedRows = distinctHostedButtons(locale, relayUp);
        const hiddenDuplicates = allHosted.length - hostedRows.length;
        // Relay FEMALE rows (Xiaoyi) belong in the female grid, not a gender
        // section: she is another woman in this language, on her own neural id.
        // Empty when no relay is configured, so no dead button is rendered.
        // Edge neural male buttons. Empty — not disabled, not silent — when the
        // relay is unavailable, so no male button can exist without audio.
        const allMaleRows = selectRelayVoiceButtons(locale);
        // J-128 LIBRARY rows: every remaining servable Edge speaker in the
        // catalog. Empty without a relay, so they never become dead buttons.
        const allLibraryRows = selectRelayLibraryButtons(locale);
        // One button per speaker THIS device can really produce. A duplicate
        // is omitted from the row, not annotated (owner 2026-12-05: "Delete
        // the duplicate buttons"). `builtFor` is the row's high-water mark, so
        // a mid-session shrink keeps the built buttons and labels the sharing
        // instead of yanking a control the user can already see.
        const rowPlan = planRenderedRow({
          locale,
          relayAvailable: relayUp,
          hosted: hostedRows,
          male: allMaleRows,
          library: allLibraryRows,
          voices: deviceVoices ?? [],
          platform,
          builtFor: builtForRef.current.get(locale),
        });
        builtForRef.current.set(locale, rowPlan.builtFor);
        const omittedIds = new Set(rowPlan.omitted);
        // Library females join the female grid right after Xiaoyi; library
        // males join the male section. Append-only: no existing row moves.
        const rows = [...hostedRows, ...selectRelayFemaleButtons(locale), ...allLibraryRows.filter((b) => b.deliveryGender === 'female')]
          .filter((button) => !omittedIds.has(button.id));
        const maleRows = [...allMaleRows, ...allLibraryRows.filter((b) => b.deliveryGender === 'male')]
          .filter((button) => !omittedIds.has(button.id));
        // A pin can point at a relay male voice that this render no longer
        // offers (relay cleared in Settings, or the Edge breaker tripped). Fall
        // back to the language default so SOME button stays selected instead of
        // leaving a selection the user cannot see.
        const row = picks[locale];
        // Pins are per speaker gender now: a female pin must not select (or
        // hide) the male character's button. No companionGender = legacy read.
        const pinned = companionGender ? row?.[companionGender] : (row?.female ?? row?.male);
        const pinnedRenderable = !!pinned
          && (rows.some((b) => b.id === pinned) || maleRows.some((b) => b.id === pinned));
        const preferredActive = pinnedRenderable
          ? pinned
          : activeVoiceChoice(locale, companionGender).id;
        // A pin can name a button this render withheld (the duplicate
        // Cantonese female without the relay, or a duplicate device speaker).
        // Select the first VISIBLE button rather than leaving the row with no
        // pressed control.
        const activeId = [...rows, ...maleRows].some((b) => b.id === preferredActive)
          ? preferredActive
          : (rows[0]?.id ?? maleRows[0]?.id ?? preferredActive);
        // The only buttons that can still share a speaker are the TRANSIENT
        // ones: kept because the device reported more voices when the row was
        // built than it does now. Those carry the honest note; a first-build
        // duplicate is simply absent.
        const sharedRows = rowPlan.labelled;
        const deviceVoiceCount = new Set(
          [...rowPlan.assignments.values()]
            .map((assignment) => assignment.voiceName)
            .filter((name): name is string => !!name),
        ).size;
        // The free tier tops out below three speakers per gender for some
        // languages (yue 2F/1M, ja 1F/1M). Show the real numbers so the short
        // row is explained, not a mystery. Counts come from the catalogue.
        const ceiling = freeTierCeiling(locale);
        const limitNote = showsFreeTierLimitNote(locale);
        const canAdd = voiceAddRemaining(locale) > 0;
        const renderButton = (button: TtsButtonVoice | RelayVoiceButton) => {
          const genderLabel = button.deliveryGender === 'male'
            ? t(lang, 'voiceFreeMale')
            : t(lang, 'voiceFreeFemale');
          const pitchLabel = t(lang, pitchTierLabelKey(button.pitchTier));
          const numLabel = button.label?.trim()
            ? `#${button.n} ${button.label.trim()} · ${t(lang, button.labelKey)} · ${genderLabel} · ${pitchLabel}`
            : `#${button.n} ${t(lang, button.labelKey)} · ${genderLabel} · ${pitchLabel}`;
          const selected = button.id === activeId;
          const live = playing === button.id;
          const assignment = rowPlan.assignments.get(button.id);
          const sharesDeviceVoice = rowPlan.labelled.includes(button.id);
          const sharedNote = sharesDeviceVoice ? t(lang, 'voiceDeviceShared') : null;
          return (
            <button
              key={button.id}
              type="button"
              aria-label={numLabel}
              aria-describedby={sharesDeviceVoice ? `voice-shared-note-${button.id}` : undefined}
              aria-pressed={selected}
              title={sharedNote ? `${ttsButtonSpeaker(button)} · ${sharedNote}` : ttsButtonSpeaker(button)}
              data-voice-n={button.n}
              data-voice-id={button.id}
              data-voice-engine={button.engine}
              data-voice-shared={sharesDeviceVoice ? assignment?.sharedWith : undefined}
              onClick={() => onTap(button)}
              className={`ui-btn min-h-11 rounded-xl border px-2.5 py-1.5 text-left leading-tight ${
                selected ? 'border-white/80 text-white' : 'border-white/10 bg-white/5 text-white/80 hover:bg-white/10'
              }`}
              style={selected ? { backgroundColor: `${accent}33`, boxShadow: `inset 0 0 0 1px ${accent}` } : undefined}
            >
              <span className="block text-[12px] font-medium">{numLabel}</span>
              {live && <span className="block text-[10px] text-white/55">…</span>}
              {sharesDeviceVoice && (
                <span
                  id={`voice-shared-note-${button.id}`}
                  className="block text-[9px] text-white/45"
                  data-testid={`voice-shared-${button.id}`}
                >
                  ≈ {sharedNote}
                </span>
              )}
            </button>
          );
        };
        return (
          <div key={locale} role="group" aria-labelledby={`amoji-voice-locale-${locale}`} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h4 id={`amoji-voice-locale-${locale}`} className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/50">
                {LANGUAGE_LABEL[locale]}
              </h4>
              {canAdd && (
                <button
                  type="button"
                  data-testid={`voice-add-${locale}`}
                  aria-label={t(lang, 'voiceAdd')}
                  title={t(lang, 'voiceAddHint')}
                  onClick={() => onAdd(locale)}
                  className="rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[10px] text-white/85 hover:bg-white/15"
                >
                  {t(lang, 'voiceAdd')}
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-1.5 min-[380px]:grid-cols-2">
              {rows.map(renderButton)}
            </div>
            {maleRows.length > 0 && (
              <div className="space-y-1" data-testid={`voice-relay-male-${locale}`}>
                <h5 className="text-[10px] font-medium uppercase tracking-[0.14em] text-white/40">
                  {t(lang, 'voiceRelayMales')}
                </h5>
                <div className="grid grid-cols-1 gap-1.5 min-[380px]:grid-cols-2">
                  {maleRows.map(renderButton)}
                </div>
              </div>
            )}
            {addNote[locale] && (
              <p className="text-[10px] leading-relaxed text-white/40" role="status" data-testid={`voice-add-note-${locale}`}>
                {addNote[locale]}
              </p>
            )}
            {limitNote && (
              <p
                className="text-[10px] leading-relaxed text-white/40"
                data-testid={`voice-limit-note-${locale}`}
              >
                {t(lang, 'voiceFreeTierLimit', {
                  language: t(lang, ceiling.languageKey),
                  female: String(ceiling.female),
                  male: String(ceiling.male),
                })}
              </p>
            )}
            {!relayUp && hiddenDuplicates > 0 && (
              <p className="text-[10px] leading-relaxed text-white/40" role="status" data-testid={`voice-edge-only-${locale}`}>
                {t(lang, 'voiceEdgeOnlyHidden', { language: t(lang, ceiling.languageKey) })}
              </p>
            )}
            {!relayUp && sharedRows.length > 0 && (
              <p className="text-[10px] leading-relaxed text-white/40" role="status" data-testid={`voice-device-shared-${locale}`}>
                {t(lang, 'voiceDeviceSharedNote', {
                  language: t(lang, ceiling.languageKey),
                  n: String(deviceVoiceCount),
                })}
              </p>
            )}
            <OsVoiceRow
              locale={locale}
              lang={lang}
              accent={accent}
              onPreview={(voice) => {
                if (voice.gender === 'unknown') return;
                if (locale !== lang) onLang(locale);
                void previewOsVoice(locale, voice.name, voice.gender);
              }}
            />
          </div>
        );
      })}
      <TtsAppPicksPanel lang={lang} accent={accent} />
      <p className="text-[10px] leading-relaxed text-white/35" data-testid="voice-engines-note">
        {t(lang, 'voiceEnginesUnavailable')}
      </p>
      <TtsLabPanel lang={lang} accent={accent} />
      <div>
        <button
          type="button"
          aria-expanded={showDiag}
          onClick={() => setShowDiag((on) => !on)}
          className="rounded-full border border-white/15 bg-black/30 px-2.5 py-1 text-[10px] text-white/70"
          data-testid="os-voice-diag-toggle"
        >
          {t(lang, 'osVoicesDiagTitle')}
        </button>
      </div>
      {showDiag && <OsVoiceDiagnostics lang={lang} accent={accent} />}
    </div>
  );
}
