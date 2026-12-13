'use client';
// Settings menu — ONE location for every setting (r2026-10-02.7; slimmed r2026-10-03.03).
// Sections: Mode (kid mode), Language, Voice, Memory & data
// (v2 browser: view / teach / copy / forget + v3 emotion diary), Help (tutorial).
// Character & scene changing lives in the selection board (top-left name plate) —
// the gear no longer duplicates it. Reachable from the chat room gear (top right).
// r2026-10-04.70: "You are" gender chips — secret (default) keeps the dialogue
// exactly as before; male/female calibrate her warmth vs best-mate tone.
// r2026-10-04.70c: the gender state admits undefined (profile.gender is
// optional) — a never-set profile just shows no chip highlighted.
// r2026-10-04.75: Voice section gains a one-tap "Test voice" self-test plus a
// blocked-sound hint, so a silent phone is diagnosable without a keyboard.
// r2026-10-05.99: the Test voice button now runs testVoiceChain() and shows a
// per-tier verdict (edge-tts / google-tts / browser ✓|✗), so a silent iPhone
// NAMES its dead tier instead of leaving the answer in the console.
// r2026-10-05.100: the Test voice handler now primes speechSynthesis with a
// zero-volume utterance SYNCHRONOUSLY inside the click — iOS only unlocks
// the engine within the gesture itself, and the first await below used to
// leave that context before any synth tier could run.
// r2026-10-06.136: the 🧠 Brain section was removed — we pick the best free/fast
// brain for our users; no keys to manage.
// r2026-11-08: it is back, but ONLY as a collapsed, explicitly OPTIONAL
// "Advanced" row (components/BrainAdvanced): the app is complete on the free
// lane, and a non-technical user never meets a key field. See lib/brain.ts for
// why the provider list is Hong Kong-specific.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import {
  characterById, backgroundById,
  t, type Prefs, type StrKey,
} from '../lib/prefs';
// J-110: never print the archived asset-pack name.
import { displayNameFor, taglineFor } from '../lib/cast-japanese-names';
import { LangChips } from './selectors';
import { useFocusTrap } from '../lib/use-focus-trap';
import VoicePicker from './VoicePicker';
import ModelThumb from './ModelThumb';
import ImportantButton from './ImportantButton';
import BrainAdvanced from './BrainAdvanced';
import { speak, voiceEnabled, setVoiceEnabled, neuralEnabled, setNeuralEnabled, testVoiceChain, testProxyVoice, testOpenAiVoice, playVoiceGreeting, VOICE_TIER_LABEL, GATE_TEST_LINES } from '../lib/voice';
import { activeVoiceChoice } from '../lib/voice-picks';
import { listenSupported } from '../lib/listen';
import { requestMic } from '../lib/mic-preflight';
import { patchEntryGateMic, type MicOutcome } from '../lib/entry-gate';
import {
  isMasterMuted, setMasterMuted, subscribeMasterMute,
} from '../lib/master-mute';
import {
  markMasterMuteChoiceThisSession,
  markVoiceChoiceThisSession,
  resetSoundSettings,
} from '../lib/audio-state-repair';
import { primeChatStartGesture } from '../lib/chat-start-gesture';
import { markChatAudioReady } from '../lib/pre-chat-audio';
import { openChatAudio, resumeAmbientAfterSettings, silenceAllAudio } from '../lib/audio-silence';
import {
  isBackgroundSoundMuted, setBackgroundSoundMuted, subscribeBackgroundSound,
} from '../lib/background-sound';
import {
  isUiSoundsEnabled, setUiSoundsEnabled, subscribeUiSounds,
} from '../lib/ui-sound';
import { VOLUME_MAX, VOLUME_MIN, DEFAULT_VOLUME, clampVolume, isVolumeStep, type VolumeStep } from '../lib/audio-levels';
import { applyBgmLevel, applyDialogueLevel } from '../lib/music';
import { applyAmbientBgmLevel } from '../lib/sfx';
// r2026-10-06.131: the Voice section's optional HTTP TTS proxy field
import { getTtsProxy, setTtsProxy } from '../lib/edge-tts';
// r2026-10-06.134: ChatGPT-voice (OpenAI tier 0) key + endpoint field
import { openAiKey, setOpenAiKey, openAiEndpoint, setOpenAiEndpoint, openAiEnabled, setOpenAiEnabled } from '../lib/openai-tts';
import { pickLine } from '../lib/chatter';
import { feedUtterance } from '../lib/companion';
import { notifySpeaking } from '../lib/speech';
import { loadProfile, saveProfile, type Gender } from '../lib/profile';
import { saveHistory } from '../lib/companion-store';
import LiveRevisionBadge from './LiveRevisionBadge';
import { APP_REVISION } from '../lib/revision';
import { downloadCompanionFile, parseCompanionFile, applyCompanionFile } from '../lib/companion-file';
import {
  manualPlace, lastDevicePlace, setManualPlace, clearManualPlace, geolocationDeniedThisTab, type Place,
} from '../lib/live-tools';
import { setRegisterRegion } from '../lib/crisis-location';
import {
  addEntry, deleteEntry, deleteDiaryEntry, deleteImportantDate, deletePromise, ensureUserNameFromProfile, exportMemory, loadMemory,
  type Memory, type MemoryType,
} from '../lib/memory';
import {
  checkoutPaymentUrl,
  paymentsConfigured,
  paymentsOrDemoAvailable,
  planStatus,
  planStatusSummary,
  startCheckout,
  syncEntitlementFromApi,
} from '../lib/billing';
import { CHARGING_RULES, formatPlanPrice } from '../lib/charging-rules';
import { paymentDemoMode } from '../lib/payment-rules';
import {
  downloadProductDataExport,
  listPresentClientKeys,
  storageClientStatus,
  wipeClientProductData,
} from '../lib/client-storage';
import { MAX_SUPPORT_MESSAGE, submitSupportMessage, supportApiConfigured } from '../lib/support';
import { securityClientStatus } from '../lib/security-rules';
import { legalClientStatus } from '../lib/legal-rules';
import { productionApiConfigured } from '../lib/systems-catalog';
import { storageApiConfigured, wipeServerProductData } from '../lib/storage-api';
import Link from 'next/link';

function Toggle({ on, onClick, accent, disabled = false, label }: { on: boolean; onClick: () => void; accent: string; disabled?: boolean; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      role="switch"
      aria-label={label}
      aria-checked={disabled ? undefined : on}
      aria-busy={disabled || undefined}
      disabled={disabled}
      className={`ui-btn relative h-7 w-12 rounded-full transition-colors ${on ? '' : 'bg-white/15'} ${disabled ? 'opacity-0' : ''}`}
      style={on && !disabled ? { backgroundColor: accent } : undefined}
    >
      <span
        className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`}
      />
    </button>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h3 className="text-xs font-medium uppercase tracking-wide text-white/50">{title}</h3>
      {children}
    </section>
  );
}

const TYPE_KEY: Record<MemoryType, StrKey> = {
  preference: 'memoryTypePreference',
  event: 'memoryTypeEvent',
  plan: 'memoryTypePlan',
};

const TYPE_STYLE: Record<MemoryType, string> = {
  preference: 'bg-pink-400/15 text-pink-200',
  event: 'bg-sky-400/15 text-sky-200',
  plan: 'bg-amber-400/15 text-amber-200',
};

/** mood dot colours for the diary browser (v3) */
const MOOD_DOT: Record<string, string> = {
  happy: 'bg-amber-300',
  tired: 'bg-slate-400',
  sad: 'bg-sky-400',
  angry: 'bg-red-400',
  anxious: 'bg-violet-400',
  sick: 'bg-emerald-300',
};

/** "Wed Oct 01 2026" → "Oct 01" */
const shortDay = (day: string): string => (day ? day.slice(4, 10) : '');

export default function SettingsSheet({
  open,
  prefs,
  onChange,
  onClose,
  memCount,
  onForget,
}: {
  open: boolean;
  prefs: Prefs;
  onChange: (patch: Partial<Prefs>) => void;
  onClose: () => void;
  memCount: number;
  onForget: () => void;
}) {
  const router = useRouter();
  const [voiceOn, setVoiceOnState] = useState(voiceEnabled());
  // null until localStorage sync -- same class of flash as MuteButton.
  const masterMuted = useSyncExternalStore(
    (onStoreChange) => subscribeMasterMute(() => onStoreChange()),
    isMasterMuted,
    () => null as boolean | null,
  );
  // null until localStorage sync — same boot-flash guard as Mute All above.
  const backgroundMuted = useSyncExternalStore(
    (onStoreChange) => subscribeBackgroundSound(() => onStoreChange()),
    isBackgroundSoundMuted,
    () => null as boolean | null,
  );
  // Opt-in UI tick (owner 2026-11-30). Same boot-flash guard.
  const uiSoundsOn = useSyncExternalStore(
    (onStoreChange) => subscribeUiSounds(() => onStoreChange()),
    isUiSoundsEnabled,
    () => null as boolean | null,
  );
  const [neuralOn, setNeuralOnState] = useState(neuralEnabled());
  const [voiceBlocked, setVoiceBlocked] = useState(false);
  // r99: per-tier self-test result — 'edge-tts ✓ · google-tts ✗ · browser ✓'
  const [voiceTest, setVoiceTest] = useState<string | null>(null);
  const [voiceTesting, setVoiceTesting] = useState(false);
  // Mic unlock lives here (not on /rules view) — same probe as first-run audio gate.
  const [micOutcome, setMicOutcome] = useState<MicOutcome | 'pending'>(() =>
    listenSupported() ? 'pending' : 'unsupported',
  );
  const [micBusy, setMicBusy] = useState(false);
  const [name, setName] = useState(() => loadProfile().name);
  const [gender, setGender] = useState<Gender | undefined>(() => loadProfile().gender);
  const [mem, setMem] = useState<Memory>(loadMemory);
  const [copied, setCopied] = useState(false);
  const [newText, setNewText] = useState('');
  const [newType, setNewType] = useState<MemoryType>('preference');
  // r2026-10-06.131: HTTP TTS proxy draft — blank means "direct socket". The
  // value only takes effect on Save (or Clear), so typing never half-switches
  // a live voice chain.
  const [proxyDraft, setProxyDraft] = useState<string>(() => getTtsProxy() ?? '');
  const [proxySaved, setProxySaved] = useState(false);
  // r2026-10-06.133: the proxy probe — saves the draft, speaks one line
  // through the edge tier (proxy included) and shows ✓/✗ right here.
  const [proxyTesting, setProxyTesting] = useState(false);
  const [proxyTestResult, setProxyTestResult] = useState<boolean | null>(null);
  // r2026-10-06.134: ChatGPT-voice (OpenAI tier 0) drafts — same save-then-apply
  // contract as the proxy field above.
  const [oaKeyDraft, setOaKeyDraft] = useState<string>(() => openAiKey());
  const [oaEpDraft, setOaEpDraft] = useState<string>(() => openAiEndpoint());
  const [oaOn, setOaOn] = useState<boolean>(() => openAiEnabled());
  const [oaSaved, setOaSaved] = useState(false);
  const [oaTesting, setOaTesting] = useState(false);
  const [oaTestResult, setOaTestResult] = useState<boolean | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutNote, setCheckoutNote] = useState<string | null>(null);
  const tutorNRef = useRef(0);
  // WW location: the city she should talk about. Blank draft + a saved place
  // means "device location"; the field is the manual override.
  const [placeDraft, setPlaceDraft] = useState<string>(() => {
    const saved = manualPlace();
    return saved ? [saved.city, saved.country].filter(Boolean).join(', ') : '';
  });
  const [placePinned, setPlacePinned] = useState<Place | null>(() => manualPlace());
  const [placeDevice, setPlaceDevice] = useState<Place | null>(() => lastDevicePlace());
  const [placeState, setPlaceState] = useState<'idle' | 'saving' | 'saved' | 'missing'>('idle');
  const [supportEmail, setSupportEmail] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportBusy, setSupportBusy] = useState(false);
  const [supportNote, setSupportNote] = useState<string | null>(null);
  // One-tap "Reset sound settings" confirmation (2026-12-08).
  const [soundResetNote, setSoundResetNote] = useState<string | null>(null);
  const settingsCloseRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  // aria-modal="true": Tab must stay inside the sheet while it is open.
  const sheetRef = useFocusTrap<HTMLDivElement>(open);

  const [openSnap, setOpenSnap] = useState(open);
  if (open !== openSnap) {
    setOpenSnap(open);
    if (open) {
      setMem(loadMemory());
      setCopied(false);
      setProxyDraft(getTtsProxy() ?? '');
      setProxySaved(false);
      setProxyTestResult(null);
      setProxyTesting(false);
      setOaKeyDraft(openAiKey());
      setOaEpDraft(openAiEndpoint());
      setOaOn(openAiEnabled());
      setOaSaved(false);
      setOaTestResult(null);
      setOaTesting(false);
      setSupportNote(null);
      setSupportBusy(false);
      void syncEntitlementFromApi();
    }
  }

  // Dismissible sheet: focus Close on open, restore prior focus on close,
  // Escape closes (unlike LegalGate, which must swallow Escape).
  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    settingsCloseRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      previousFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  // Owner 2026-12-01: "make all sound and voice stop at ... setting page."
  // Settings is an overlay sheet, not a route, so the chat room keeps running
  // underneath it. Opening the sheet silences EVERYTHING (the line she is on,
  // queued lines, music/singing, reaction SFX, the ambient bed) and closes the
  // chat speech gate so an idle/reply callback cannot start a new line while
  // the user is reading settings. See lib/audio-silence.ts.
  //
  // On close nothing that was mid-sentence resumes — restarting a cut line
  // sounds broken. The ambient scene bed IS re-armed (it is a continuous layer
  // the chat room would otherwise lose for the rest of the session); speech,
  // music and reactions wait for the user's next action.
  // Depends on `open` ALONE: picking a scene or a voice inside the sheet must
  // not re-run the silence pass (that would cut the voice preview the user just
  // tapped, and would churn the ambient bed). The latest scene id is read from
  // a ref at close time instead.
  const ambientIdRef = useRef(prefs.background);
  ambientIdRef.current = prefs.background;
  useEffect(() => {
    if (!open) return;
    silenceAllAudio('settings-open');
    return () => {
      openChatAudio();
      resumeAmbientAfterSettings(ambientIdRef.current);
    };
  }, [open]);

  // r2026-10-04.75: listen for the voice layer reporting a refused utterance
  // so the hint appears right where the toggles live.
  useEffect(() => {
    const onBlocked = () => setVoiceBlocked(true);
    window.addEventListener('amoji:voice-blocked', onBlocked);
    return () => window.removeEventListener('amoji:voice-blocked', onBlocked);
  }, []);
  if (!open) return null;
  const lang = prefs.lang;
  // r112: the whole sheet is themed by the ACTIVE companion's accent — the
  // settings page now reads as "her" page, not a generic pink panel.
  const me = characterById(prefs.character);
  const scene = backgroundById(prefs.background);
  const accent = me.accent;

  const row = 'flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3';
  const label = 'text-sm text-white/85';

  const tutor = () => {
    const line = pickLine('tutor', lang, tutorNRef.current++);
    feedUtterance(line);
    notifySpeaking(line);
    // The sheet's open effect closed the chat speech gate, so re-open it for
    // this deliberate tap BEFORE speak() — the Help tutorial line is the one
    // path in Settings that goes through the normal speak() choke point.
    openChatAudio();
    speak(line, prefs.character, lang);
    onClose();
  };

  const clearHistory = () => {
    if (!window.confirm(t(lang, 'clearHistoryConfirm'))) return;
    saveHistory([]);
    window.dispatchEvent(new Event('amoji:clear-history'));
  };

  /**
   * One-tap escape hatch for a stuck persisted mute (owner report 2026-12-08:
   * silent in normal Safari, works in a private tab). Every audio key is
   * cleared and the speaker is re-unlocked inside THIS tap, which is the real
   * gesture iOS requires. It cannot loop: the control only ever turns sound on.
   */
  const resetSound = () => {
    resetSoundSettings({ unlock: primeChatStartGesture });
    setVoiceOnState(true);
    setNeuralOnState(true);
    onChange({ voiceVol: DEFAULT_VOLUME });
    try { applyDialogueLevel(DEFAULT_VOLUME); } catch { /* ignore */ }
    // If the audio door was skipped, this tap is the same "turn sound on"
    // gesture the in-room notice uses — mark the room ready, don't re-gate.
    try { markChatAudioReady('yes'); } catch { /* ignore */ }
    setSoundResetNote(t(lang, 'resetSoundDone'));
  };

  const wipeProduct = () => {
    if (!window.confirm(t(lang, 'wipeProductDataConfirm'))) return;
    wipeClientProductData({ keepLegal: true });
    saveHistory([]);
    window.dispatchEvent(new Event('amoji:clear-history'));
    window.alert(t(lang, 'wipeProductDataDone'));
    // Prefs live in parent React state — reload so the wiped localStorage wins.
    window.location.reload();
  };

  const sendSupport = () => {
    const email = supportEmail.trim();
    const message = supportMessage.trim();
    if (!email || !message) return;
    if (!supportApiConfigured()) {
      setSupportNote(t(lang, 'supportNoApi'));
      return;
    }
    setSupportBusy(true);
    setSupportNote(null);
    void submitSupportMessage({ email, message }).then((result) => {
      setSupportBusy(false);
      if (!result.ok) {
        setSupportNote(t(lang, 'supportFailed'));
        return;
      }
      setSupportNote(result.emailed ? t(lang, 'supportOk') : t(lang, 'supportOkLocal'));
      if (result.ok) setSupportMessage('');
    });
  };

  const exportProduct = () => {
    downloadProductDataExport();
    window.alert(t(lang, 'exportProductDataDone'));
  };

  const wipeServer = () => {
    if (!storageApiConfigured()) {
      window.alert(t(lang, 'wipeServerDataNoApi'));
      return;
    }
    void wipeServerProductData().then((result) => {
      if (!result.ok) {
        if (result.error === 'no-api') window.alert(t(lang, 'wipeServerDataNoApi'));
        else window.alert(t(lang, 'wipeServerDataNoSession'));
        return;
      }
      window.alert(t(lang, 'wipeServerDataDone'));
    });
  };

  const forgetAll = () => {
    if (!window.confirm(t(lang, 'forgetConfirm'))) return;
    onForget();
    setMem(loadMemory());
  };

  // r70 — gender pick: persist + tell the chat panel to re-read the profile.
  // 'secret' (default) adds no guidance, so nothing changes for those users.
  const setGenderPick = (g: Gender) => {
    setGender(g);
    saveProfile({ ...loadProfile(), gender: g });
    window.dispatchEvent(new Event('amoji:profile'));
  };

  // r2026-11-08 (ADULT ONLY): the Kid Mode toggle is gone. Amoji presents as an
  // 18+ product, so there is no in-app switch that could turn it into a
  // kid-safe one. `prefs.kidMode` still exists and is pinned false in prefs.ts.

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(exportMemory());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch { /* clipboard unavailable — stay silent */ }
  };

  const removeEntry = (id: string) => {
    if (!window.confirm(t(lang, 'forgetOneConfirm'))) return;
    deleteEntry(id);
    setMem(loadMemory());
  };

  const removeDiary = (id: string) => {
    if (!window.confirm(t(lang, 'forgetOneConfirm'))) return;
    deleteDiaryEntry(id);
    setMem(loadMemory());
  };

  // memory v6 — annual dates + her promises, delete-only like the diary
  const removeDate = (id: string) => {
    if (!window.confirm(t(lang, 'forgetOneConfirm'))) return;
    deleteImportantDate(id);
    setMem(loadMemory());
  };

  const removePromise = (id: string) => {
    if (!window.confirm(t(lang, 'forgetOneConfirm'))) return;
    deletePromise(id);
    setMem(loadMemory());
  };

  const addNew = () => {
    if (!newText.trim()) return;
    addEntry(newType, newText);
    setNewText('');
    setMem(loadMemory());
  };

  // r99: run the per-tier chain probe and render its verdict under the button.
  // r100: iOS only unlocks speechSynthesis INSIDE the gesture handler — the
  // first await below leaves that context before any synth tier runs, so
  // prime the engine synchronously with a space. Volume stays at 1: a
  // cancelled volume-0 utterance mutes the line under test on Safari.
  const runVoiceTest = () => {
    // Mute All: do not prime synth or run the chain (matches testVoiceChain gate).
    if (masterMuted === true) return;
    try {
      const probe = new SpeechSynthesisUtterance(' ');
      // Volume 0 sticks on Safari after cancel() and mutes the line under test.
      probe.volume = 1;
      probe.rate = 2;
      window.speechSynthesis.speak(probe);
    } catch { /* probe is best-effort */ }
    setVoiceBlocked(false);
    setVoiceTest(null);
    setVoiceTesting(true);
    void testVoiceChain(prefs.character, lang, GATE_TEST_LINES[lang] ?? GATE_TEST_LINES.en).then((results) => {
      setVoiceTesting(false);
      setVoiceTest(results.map((r) => `${VOICE_TIER_LABEL[r.tier]} ${r.ok ? '✓' : '✗'}`).join(' · '));
    }).catch(() => setVoiceTesting(false));
  };

  // r133: proxy probe — SAVE first so the spoken line exercises the exact URL
  // in the field (not the stale stored one), then one edge-tier line.
  const runProxyTest = () => {
    const v = proxyDraft.trim();
    setTtsProxy(v ? v.replace(/\/+$/, '') : null);
    setProxySaved(true);
    setProxyTestResult(null);
    setProxyTesting(true);
    void testProxyVoice(prefs.character, lang).then((ok) => {
      setProxyTesting(false);
      setProxyTestResult(ok);
    }).catch(() => { setProxyTesting(false); setProxyTestResult(false); });
  };

  // r134: ChatGPT-voice probe — same save-first contract: the spoken line
  // exercises the exact key/endpoint in the fields. No key → ✗ with the
  // "nothing to test" case folded into the same inline verdict.
  const runOpenAiTest = () => {
    setOpenAiKey(oaKeyDraft);
    setOpenAiEndpoint(oaEpDraft);
    setOaSaved(true);
    setOaTestResult(null);
    setOaTesting(true);
    void testOpenAiVoice(prefs.character, lang).then((ok) => {
      setOaTesting(false);
      setOaTestResult(ok);
    }).catch(() => { setOaTesting(false); setOaTestResult(false); });
  };

  const applyDevicePlace = () => {
    clearManualPlace();
    setPlacePinned(null);
    setPlaceDevice(lastDevicePlace());
    setPlaceDraft('');
    setPlaceState('idle');
    setRegisterRegion(null);
  };

  // City override: geocode the draft, pin it, and let every later weather/news
  // lookup use it. A name we cannot resolve leaves the previous choice alone.
  const savePlace = () => {
    const query = placeDraft.trim();
    if (!query) { applyDevicePlace(); return; }
    setPlaceState('saving');
    void setManualPlace({ query, lang }).then((place) => {
      if (!place) { setPlaceState('missing'); return; }
      setPlacePinned(place);
      setPlaceDraft([place.city, place.country].filter(Boolean).join(', '));
      setPlaceState('saved');
      // Register location for crisis helpline precedence (after realtime geo).
      setRegisterRegion(place.countryCode || place.country || null);
    }).catch(() => setPlaceState('missing'));
  };

  return (
    <div className="fx-fade-in absolute inset-0 z-20 flex justify-end bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="amoji-settings-title"
        tabIndex={-1}
        className="fx-sheet-in h-full w-full max-w-md overflow-y-auto border-l border-white/10 bg-neutral-950/90 p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="amoji-settings-title" className="text-lg font-semibold text-white">{t(lang, 'settings')}</h2>
          <ImportantButton
            ref={settingsCloseRef}
            icon="close"
            variant="close"
            size="sm"
            onClick={onClose}
            aria-label={t(lang, 'close')}
            title={t(lang, 'close')}
            className="shrink-0"
          />
        </div>

        <div className="space-y-6">
          {/* r112: companion identity card — her baked portrait, name, scene,
              one tap to the selection board. The sheet now opens with WHO
              you are talking to, themed in her accent. */}
          <button
            type="button"
            onClick={() => { onClose(); router.push('/change'); }}
            aria-label={t(lang, 'changeCta')}
            className="ui-btn group flex w-full items-center gap-3.5 rounded-2xl border p-3.5 text-left transition-all"
            style={{
              borderColor: `${accent}44`,
              background: `linear-gradient(135deg, ${accent}14, transparent 60%)`,
              boxShadow: `0 8px 30px -14px ${accent}88`,
            }}
          >
            <span
              className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full"
              style={{ boxShadow: `0 0 0 2px ${accent}, 0 4px 14px -4px ${accent}` }}
            >
              <ModelThumb url={me.model} accent={me.accent} name={displayNameFor(me)} image={me.image} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-base font-semibold text-white">
                {displayNameFor(me)}
                <span className="text-xs text-white/45">{me.gender === 'female' ? '♀' : '♂'}</span>
              </span>
              <span className="block truncate text-xs text-white/50">{taglineFor(me, lang)}</span>
              <span className="mt-0.5 block text-[11px]" style={{ color: `${accent}cc` }}>
                🎨 {t(lang, 'settingsScene')}: {t(lang, scene.nameKey as never)}
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-xs text-white/70 transition-colors group-hover:bg-white/20">
              {t(lang, 'changeCta')} →
            </span>
          </button>

          <Section title={`🔞 ${t(lang, 'settingsMode')}`}>
            {/* Replaces the retired Kid Mode row: the only thing to say about
                mode now is that the product is adults-only. */}
            <p className={`${label} text-white/60`}>{t(lang, 'settingsAdultOnly')}</p>
          </Section>

          <Section title={`🌐 ${t(lang, 'chooseLanguage')}`}>
            <LangChips
              value={prefs.lang}
              onChange={(l) => {
                onChange({ lang: l });
                // Same audition path as select ArcFan language cards (#340 lineage):
                // tapping a language card must play a greeting, not only flip prefs.
                playVoiceGreeting(me.id, l, activeVoiceChoice(l, me.gender).id);
              }}
            />
          </Section>

          {/* Worldwide weather + light news: she follows YOUR city, not a
              built-in one. Blank = device GPS / network, a typed city wins. */}
          <Section title={`📍 ${t(lang, 'settingsLocation')}`}>
            <p className="text-[11px] leading-relaxed text-white/40">{t(lang, 'locationHint')}</p>
            {geolocationDeniedThisTab() && !placePinned && !placeDevice && (
              <p className="text-[11px] leading-relaxed text-amber-200/85">{t(lang, 'locationDeniedHint')}</p>
            )}
            <div className="flex gap-2">
              <input
                id="amoji-settings-city"
                name="city"
                type="text"
                autoComplete="address-level2"
                aria-label={t(lang, 'locationCityPlaceholder')}
                value={placeDraft}
                onChange={(e) => { setPlaceDraft(e.target.value); setPlaceState('idle'); }}
                onKeyDown={(e) => e.key === 'Enter' && savePlace()}
                placeholder={t(lang, 'locationCityPlaceholder')}
                className="h-9 min-w-0 flex-1 rounded-full border border-white/10 bg-black/30 px-3 text-xs text-white placeholder-white/30 outline-none focus:border-white/40"
              />
              <button
                type="button"
                aria-label={t(lang, 'locationSave')}
                onClick={savePlace}
                disabled={placeState === 'saving'}
                className="ui-btn h-9 shrink-0 rounded-full px-3.5 text-xs text-white/90 disabled:opacity-50"
                style={{ backgroundColor: `${accent}2e` }}
              >
                {placeState === 'saving' ? '…' : t(lang, 'locationSave')}
              </button>
            </div>
            {placeState === 'saved' && placePinned && (
              <p className="text-[11px] text-emerald-200/80">
                ✓ {t(lang, 'locationSaved', { city: [placePinned.city, placePinned.country].filter(Boolean).join(', ') })}
              </p>
            )}
            {placeState === 'missing' && (
              <p className="text-[11px] text-amber-200/80">{t(lang, 'locationNotFound')}</p>
            )}
            <div className="flex items-center justify-between gap-3 py-1">
              <span className="text-[11px] text-white/45">
                {placePinned
                  ? `📍 ${[placePinned.city, placePinned.region, placePinned.country].filter(Boolean).join(', ')}`
                  : placeDevice
                    ? t(lang, 'locationDetected')
                    : t(lang, 'locationNone')}
              </span>
              {placePinned && (
                <button
                  type="button"
                  aria-label={t(lang, 'locationUseDevice')}
                  onClick={applyDevicePlace}
                  className="ui-btn shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-[11px] text-white/70 hover:bg-white/20"
                >
                  {t(lang, 'locationClear')}
                </button>
              )}
            </div>
          </Section>

          <Section title={`🔊 ${t(lang, 'settingsVoice')}`}>
            <VoicePicker
              lang={lang}
              characterId={me.id}
              companionGender={me.gender}
              accent={accent}
              onLang={(next) => onChange({ lang: next })}
            />
                        <div className="flex items-center justify-between gap-3 py-2">
              <span className={label}>{t(lang, 'muteAll')}
                <span className="block text-[11px] text-white/40">{t(lang, 'muteAllHint')}</span>
              </span>
              <Toggle
                label={t(lang, 'muteAll')}
                on={masterMuted === true}
                disabled={masterMuted === null}
                accent={accent}
                onClick={() => {
                  const next = masterMuted !== true;
                  markMasterMuteChoiceThisSession(next);
                  setMasterMuted(next);
                }}
              />
            </div>
            {/* Owner ask (2026-11-24): one switch that kills the background
                music / song-bed / ambience and leaves her spoken voice alone.
                Indented under Mute All on purpose: it is the quieter, more
                surgical sibling of the full silence switch. */}
            <div className="flex items-center justify-between gap-3 py-2">
              <span className={label}>🔇 {t(lang, 'backgroundSound')}
                <span className="block text-[11px] text-white/40">{t(lang, 'backgroundSoundHint')}</span>
              </span>
              <Toggle
                label={t(lang, 'backgroundSound')}
                on={backgroundMuted === true}
                disabled={backgroundMuted === null}
                accent={accent}
                onClick={() => setBackgroundSoundMuted(backgroundMuted !== true)}
              />
            </div>
            {/* Owner ask (2026-11-30): "stop those all ding ding sound". The
                per-press UI tick is now opt-in; this is the single switch that
                turns every button/UI sound in the app on or off at once. */}
            <div className="flex items-center justify-between gap-3 py-2">
              <span className={label}>🔔 {t(lang, 'uiSounds')}
                <span className="block text-[11px] text-white/40">{t(lang, 'uiSoundsHint')}</span>
              </span>
              <Toggle
                label={t(lang, 'uiSounds')}
                on={uiSoundsOn === true}
                disabled={uiSoundsOn === null}
                accent={accent}
                onClick={() => setUiSoundsEnabled(uiSoundsOn !== true)}
              />
            </div>
<div className={row}>
              <span className={label}>🔊 {t(lang, 'voiceReplies')}</span>
              <Toggle
                label={t(lang, 'voiceReplies')}
                on={voiceOn}
                accent={accent}
                onClick={() => { const next = !voiceOn; setVoiceOnState(next); markVoiceChoiceThisSession(next); setVoiceEnabled(next); }}
              />
            </div>
            <div className={row}>
              <span className={label}>✨ {t(lang, 'neuralVoice')}</span>
              <Toggle
                label={t(lang, 'neuralVoice')}
                on={neuralOn}
                accent={accent}
                onClick={() => { const next = !neuralOn; setNeuralOnState(next); setNeuralEnabled(next); }}
              />
            </div>
            <VolumeSlider
              id="amoji-settings-voice-volume"
              name="voiceVol"
              label={`🔉 ${t(lang, 'voiceVolume')}`}
              value={isVolumeStep(prefs.voiceVol) ? prefs.voiceVol : 80}
              accent={accent}
              markBase={10}
              onLevel={(level) => { onChange({ voiceVol: level }); applyDialogueLevel(level); }}
            />
            {/* t-bgmrestore: ONE honest slider for every background layer.
                "Background music" moves the music beds AND the ambient scene
                bed (rain / fire / wind); "Sound effects" only owns the short
                taps/actions. The two were crossed before: the scene read the
                effects step, so the music slider did nothing and turning the
                dings down silenced the scene. Labels say which is which. */}
            <VolumeSlider
              id="amoji-settings-bgm-volume"
              name="bgmVol"
              label={`🎵 ${t(lang, 'bgmVolume')}`}
              value={isVolumeStep(prefs.bgmVol) ? prefs.bgmVol : 80}
              accent={accent}
              markBase={20}
              onLevel={(level) => {
                onChange({ bgmVol: level });
                applyBgmLevel(level);
                applyAmbientBgmLevel(level);
              }}
            />
            <VolumeSlider
              id="amoji-settings-sfx-volume"
              name="sfxVol"
              label={`✨ ${t(lang, 'sfxVolume')}`}
              value={isVolumeStep(prefs.sfxVol) ? prefs.sfxVol : 80}
              accent={accent}
              markBase={30}
              onLevel={(level) => { onChange({ sfxVol: level }); }}
            />
            {/* r2026-10-06.134 — ChatGPT-voice tier (OpenAI): key + optional
                endpoint proxy + one-tap probe. Strings predate the UI (r112);
                this is their first consumer. */}
            <div className="space-y-1.5">
              <div className={row}>
                <span className={label}>🤖 {t(lang, 'openaiVoice')}
                  <span className="block text-[11px] text-white/40">{t(lang, 'openaiVoiceHint')}</span>
                </span>
                <Toggle
                  label={t(lang, 'openaiVoice')}
                  on={oaOn}
                  accent={accent}
                  onClick={() => { const next = !oaOn; setOaOn(next); setOpenAiEnabled(next); }}
                />
              </div>
              <input
                id="amoji-settings-openai-key"
                name="openai-api-key"
                type="password"
                autoComplete="off"
                aria-label={t(lang, 'openaiKeyPlaceholder')}
                value={oaKeyDraft}
                onChange={(e) => { setOaKeyDraft(e.target.value); setOaSaved(false); }}
                placeholder={t(lang, 'openaiKeyPlaceholder')}
                className="w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs text-white/85 outline-none placeholder:text-white/30 focus:border-white/25"
              />
              <input
                id="amoji-settings-openai-endpoint"
                name="openai-endpoint"
                aria-label={t(lang, 'openaiEndpointPlaceholder')}
                value={oaEpDraft}
                onChange={(e) => { setOaEpDraft(e.target.value); setOaSaved(false); }}
                placeholder={t(lang, 'openaiEndpointPlaceholder')}
                inputMode="url"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                className="w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs text-white/85 outline-none placeholder:text-white/30 focus:border-white/25"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={t(lang, 'ttsProxySave')}
                  onClick={() => { setOpenAiKey(oaKeyDraft); setOpenAiEndpoint(oaEpDraft); setOaSaved(true); }}
                  className="ui-btn rounded-full px-3 py-1.5 text-xs text-white/90"
                  style={{ backgroundColor: `${accent}2e` }}
                >
                  {t(lang, 'ttsProxySave')}
                </button>
                <button
                  type="button"
                  aria-label={t(lang, 'testVoiceBtn')}
                  onClick={runOpenAiTest}
                  disabled={oaTesting}
                  className="ui-btn rounded-full px-3 py-1.5 text-xs text-white/80 disabled:opacity-50"
                  style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}
                >
                  {oaTesting ? '…' : t(lang, 'testVoiceBtn')}
                </button>
                {oaTesting ? (
                  <span className="text-[10px] text-white/45">…</span>
                ) : oaTestResult !== null ? (
                  <span className="text-[10px] text-white/45">{oaTestResult ? '✓' : '✗'}</span>
                ) : oaSaved ? (
                  <span className="text-[10px] text-white/45">✓</span>
                ) : null}
              </div>
              <p className="text-[10px] leading-relaxed text-white/40">{t(lang, 'openaiCostHint')}</p>
            </div>
            {/* r2026-10-06.131 — optional HTTP proxy for wss-blocked networks */}
            <div className="space-y-1.5">
              <div className={row}>
                <label htmlFor="amoji-settings-tts-proxy" className={label}>🛰️ {t(lang, 'ttsProxy')}</label>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    aria-label={t(lang, 'ttsProxySave')}
                    onClick={() => {
                      const v = proxyDraft.trim();
                      setTtsProxy(v ? v.replace(/\/+$/, '') : null);
                      setProxySaved(true);
                    }}
                    className="ui-btn rounded-full px-3 py-1.5 text-xs text-white/90"
                    style={{ backgroundColor: `${accent}2e` }}
                  >
                    {t(lang, 'ttsProxySave')}
                  </button>
                  <button
                    type="button"
                    aria-label={t(lang, 'ttsProxyClear')}
                    onClick={() => { setProxyDraft(''); setTtsProxy(null); setProxySaved(true); }}
                    className="ui-btn rounded-full px-3 py-1.5 text-xs text-white/60"
                    style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}
                  >
                    {t(lang, 'ttsProxyClear')}
                  </button>
                  <button
                    type="button"
                    aria-label={t(lang, 'testVoiceBtn')}
                    onClick={runProxyTest}
                    disabled={proxyTesting}
                    className="ui-btn rounded-full px-3 py-1.5 text-xs text-white/80 disabled:opacity-50"
                    style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}
                  >
                    {proxyTesting ? '…' : t(lang, 'testVoiceBtn')}
                  </button>
                </div>
              </div>
              <input
                id="amoji-settings-tts-proxy"
                name="tts-proxy"
                aria-label={t(lang, 'ttsProxy')}
                value={proxyDraft}
                onChange={(e) => { setProxyDraft(e.target.value); setProxySaved(false); }}
                placeholder={t(lang, 'ttsProxyPlaceholder')}
                inputMode="url"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                className="w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs text-white/85 outline-none placeholder:text-white/30 focus:border-white/25"
              />
              {proxyTesting ? (
                <p className="text-[10px] text-white/45">…</p>
              ) : proxyTestResult !== null ? (
                <p className="text-[10px] text-white/45">{proxyTestResult ? '✓' : '✗'}</p>
              ) : proxySaved ? (
                <p className="text-[10px] text-white/45">✓</p>
              ) : null}
              <p className="text-[10px] leading-relaxed text-white/40">{t(lang, 'ttsProxyHint')}</p>
            </div>
            <div className={row}>
              <span className={label}>🎙️ {t(lang, 'testVoice')}</span>
              <button
                type="button"
                aria-label={t(lang, 'testVoiceBtn')}
                onClick={runVoiceTest}
                disabled={voiceTesting || masterMuted === true}
                className="ui-btn shrink-0 rounded-full px-3.5 py-1.5 text-xs text-white/90 disabled:opacity-40"
                style={{ backgroundColor: `${accent}2e` }}
              >
                {voiceTesting ? '…' : t(lang, 'testVoiceBtn')}
              </button>
            </div>
            {voiceTest && (
              <p className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-[11px] text-white/70">
                voice: {voiceTest}
              </p>
            )}
            {voiceBlocked && (
              <p className="rounded-xl border border-amber-300/30 bg-amber-400/10 px-4 py-2.5 text-[11px] leading-relaxed text-amber-100/90">
                🔇 {t(lang, 'voiceBlockedHint')}
              </p>
            )}
            {listenSupported() && micOutcome !== 'granted' && micOutcome !== 'unsupported' && (
              <div className={row}>
                <span className={label}>🎤 {t(lang, 'gateMicTitle')}</span>
                <button
                  type="button"
                  data-testid="settings-mic-allow"
                  aria-label={t(lang, 'gateMicAllow')}
                  disabled={micBusy}
                  onClick={() => {
                    void (async () => {
                      setMicBusy(true);
                      const outcome = await requestMic();
                      setMicOutcome(outcome);
                      try { patchEntryGateMic(outcome); } catch { /* ignore */ }
                      setMicBusy(false);
                    })();
                  }}
                  className="ui-btn shrink-0 rounded-full px-3.5 py-1.5 text-xs text-white/90 disabled:opacity-40"
                  style={{ backgroundColor: `${accent}2e` }}
                >
                  {micBusy ? '…' : t(lang, 'gateMicAllow')}
                </button>
              </div>
            )}
            {micOutcome !== 'pending' && (
              <p
                data-testid="settings-mic-result"
                data-outcome={micOutcome}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-[11px] text-white/70"
              >
                {micOutcome === 'granted' && t(lang, 'gateMicGranted')}
                {micOutcome === 'denied' && t(lang, 'gateMicDenied')}
                {micOutcome === 'unsupported' && t(lang, 'gateMicUnsupported')}
                {micOutcome === 'skipped' && t(lang, 'gateMicDenied')}
              </p>
            )}
          </Section>

          <Section title={`💾 ${t(lang, 'settingsData')}`}>
            {/* header row: count + copy-all + forget-all */}
            <div className={row}>
              <span className={label}>🧠 {t(lang, 'memoryTitle')}
                <span className="ml-2 text-xs text-white/40">{memCount > 0 ? `${memCount}` : '—'}</span>
              </span>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  aria-label={t(lang, 'memoryExport')}
                  onClick={() => void copyAll()}
                  className="ui-btn rounded-full bg-white/10 px-3 py-1.5 text-xs text-white/70 hover:bg-white/20"
                >
                  {copied ? t(lang, 'memoryCopied') : t(lang, 'memoryExport')}
                </button>
                <button
                  type="button"
                  aria-label={t(lang, 'forgetBtn')}
                  onClick={forgetAll}
                  className="ui-btn rounded-full bg-white/10 px-3 py-1.5 text-xs text-white/70 hover:bg-white/20"
                >
                  {t(lang, 'forgetBtn')}
                </button>
              </div>
            </div>

            {/* memory browser — everything she remembers, editable */}
            <p className="text-xs text-white/50">{t(lang, 'memoryBrowser')}</p>
            <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
              {mem.entries.length === 0 && (
                <p className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/35">{t(lang, 'memoryEmpty')}</p>
              )}
              {[...mem.entries].reverse().map((e) => (
                <div key={e.id} className="flex items-start gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                  <span className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] ${TYPE_STYLE[e.type]}`}>
                    {t(lang, TYPE_KEY[e.type])}
                  </span>
                  <span className="min-w-0 flex-1 text-xs leading-relaxed text-white/80">{e.text}</span>
                  {e.dueDay && (
                    <span className="shrink-0 rounded bg-amber-400/10 px-1.5 py-0.5 text-[10px] text-amber-200/80">{shortDay(e.dueDay)}</span>
                  )}
                  {!e.dueDay && e.day && <span className="shrink-0 pt-0.5 text-[10px] text-white/30">{shortDay(e.day)}</span>}
                  <button
                    type="button"
                    onClick={() => removeEntry(e.id)}
                    className="ui-btn shrink-0 rounded-full px-1.5 text-xs text-white/30 hover:bg-white/10 hover:text-white/70"
                    aria-label={t(lang, 'forgetOneConfirm')}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            {/* emotion diary (v3) — read-only, mood-coloured, delete-only */}
            <p className="text-xs text-white/50">{t(lang, 'diaryTitle')}</p>
            <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
              {(!mem.diary || mem.diary.length === 0) && (
                <p className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/35">{t(lang, 'diaryEmpty')}</p>
              )}
              {[...(mem.diary ?? [])].reverse().map((d) => (
                <div key={d.id} className="flex items-start gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${MOOD_DOT[d.mood ?? ''] ?? 'bg-white/25'}`} />
                  <span className="min-w-0 flex-1 text-xs leading-relaxed text-white/80">{d.text}</span>
                  <span className="shrink-0 pt-0.5 text-[10px] text-white/30">{shortDay(d.day)}</span>
                  <button
                    type="button"
                    onClick={() => removeDiary(d.id)}
                    className="ui-btn shrink-0 rounded-full px-1.5 text-xs text-white/30 hover:bg-white/10 hover:text-white/70"
                    aria-label={t(lang, 'forgetOneConfirm')}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            {/* memory v6 — annual dates she celebrates (birthday…) */}
            <p className="text-xs text-white/50">{t(lang, 'datesTitle')}</p>
            <div className="max-h-28 space-y-1.5 overflow-y-auto pr-1">
              {(!mem.importantDates || mem.importantDates.length === 0) && (
                <p className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/35">{t(lang, 'datesEmpty')}</p>
              )}
              {[...(mem.importantDates ?? [])].reverse().map((d) => (
                <div key={d.id} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                  <span className="min-w-0 flex-1 text-xs leading-relaxed text-white/80">{d.label}</span>
                  <span className="shrink-0 rounded bg-pink-400/10 px-1.5 py-0.5 text-[10px] text-pink-200/80">{d.month}/{d.day}</span>
                  <button
                    type="button"
                    onClick={() => removeDate(d.id)}
                    className="ui-btn shrink-0 rounded-full px-1.5 text-xs text-white/30 hover:bg-white/10 hover:text-white/70"
                    aria-label={t(lang, 'forgetOneConfirm')}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            {/* memory v6 — things she promised, so the user can see (and release) her word */}
            <p className="text-xs text-white/50">{t(lang, 'promisesTitle')}</p>
            <div className="max-h-28 space-y-1.5 overflow-y-auto pr-1">
              {(!mem.promises || mem.promises.length === 0) && (
                <p className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/35">{t(lang, 'promisesEmpty')}</p>
              )}
              {[...(mem.promises ?? [])].reverse().map((p) => (
                <div key={p.id} className="flex items-start gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                  <span className="min-w-0 flex-1 text-xs leading-relaxed text-white/80">{p.text}</span>
                  <span className="shrink-0 pt-0.5 text-[10px] text-white/30">{shortDay(p.day)}</span>
                  <button
                    type="button"
                    onClick={() => removePromise(p.id)}
                    className="ui-btn shrink-0 rounded-full px-1.5 text-xs text-white/30 hover:bg-white/10 hover:text-white/70"
                    aria-label={t(lang, 'forgetOneConfirm')}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            {/* teach her something new */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="flex gap-1.5">
                {(['preference', 'event', 'plan'] as MemoryType[]).map((tp) => (
                  <button
                    type="button"
                    key={tp}
                    aria-pressed={newType === tp}
                    onClick={() => setNewType(tp)}
                    className={`ui-btn rounded-full px-2.5 py-1 text-[10px] ${
                      newType === tp ? `${TYPE_STYLE[tp]} ring-1 ring-white/30` : 'bg-white/5 text-white/40 hover:text-white/70'
                    }`}
                  >
                    {t(lang, TYPE_KEY[tp])}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  id="amoji-settings-memory-add"
                  name="memory"
                  type="text"
                  autoComplete="off"
                  aria-label={t(lang, 'memoryAddPlaceholder')}
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addNew()}
                  placeholder={t(lang, 'memoryAddPlaceholder')}
                  className="h-9 min-w-0 flex-1 rounded-full border border-white/10 bg-black/30 px-3 text-xs text-white placeholder-white/30 outline-none focus:border-white/40"
                />
                <button
                  type="button"
                  onClick={addNew}
                  disabled={!newText.trim()}
                  aria-label={t(lang, 'memoryAdd')}
                  className="ui-btn h-9 shrink-0 rounded-full bg-white/10 px-3.5 text-xs text-white/80 hover:bg-white/20 disabled:opacity-40"
                >
                  {t(lang, 'memoryAdd')}
                </button>
              </div>
            </div>

            <div className={row}>
              <span className={label}>💬 {t(lang, 'clearHistory')}</span>
              <button
                type="button"
                onClick={clearHistory}
                aria-label={t(lang, 'clearHistory')}
                className="ui-btn rounded-full bg-white/10 px-3 py-1.5 text-xs text-white/70 hover:bg-white/20"
              >
                ✕
              </button>
            </div>
            <div className={row}>
              <span className={label}>🧹 {t(lang, 'wipeProductData')}</span>
              <button
                type="button"
                onClick={wipeProduct}
                aria-label={t(lang, 'wipeProductData')}
                className="ui-btn rounded-full bg-white/10 px-3 py-1.5 text-xs text-white/70 hover:bg-white/20"
              >
                ✕
              </button>
            </div>
            {/* r2026-10-05.122 — the Companion Card: her whole soul in one
                portable .aigf.json file. Export carries her to another
                device/app/body; import brings her back with memory intact. */}
            <div className={row}>
              <span className={label}>💾 {t(lang, 'companionFile')}</span>
              <div className="flex shrink-0 gap-1.5">
                <button
                  type="button"
                  aria-label={t(lang, 'exportCompanion')}
                  onClick={() => downloadCompanionFile(APP_REVISION)}
                  className="ui-btn rounded-full bg-white/10 px-3 py-1.5 text-xs text-white/70 hover:bg-white/20"
                >
                  {t(lang, 'exportCompanion')}
                </button>
                <label className="ui-btn cursor-pointer rounded-full bg-white/10 px-3 py-1.5 text-xs text-white/70 hover:bg-white/20">
                  {t(lang, 'importCompanion')}
                  <input
                    type="file"
                    accept=".json,application/json"
                    aria-label={t(lang, 'importCompanion')}
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      void file.text().then((text) => {
                        try {
                          applyCompanionFile(parseCompanionFile(text));
                        } catch (err) {
                          window.alert(t(lang, 'companionFileBad', { reason: String(err) }));
                        }
                      });
                    }}
                  />
                </label>
              </div>
            </div>
            <div className={`${row} !justify-start gap-3`}>
              <label htmlFor="amoji-settings-your-name" className={label}>{t(lang, 'yourName')}</label>
              <input
                id="amoji-settings-your-name"
                name="name"
                autoComplete="nickname"
                aria-label={t(lang, 'yourName')}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  saveProfile({ ...loadProfile(), name: e.target.value });
                  ensureUserNameFromProfile(e.target.value);
                }}
                className="h-8 min-w-0 flex-1 rounded-full border border-white/10 bg-black/30 px-3 text-sm text-white placeholder-white/30 outline-none focus:border-white/40"
                placeholder={t(lang, 'yourNamePlaceholder')}
              />
            </div>
            {/* r70 — gender drives the adaptive warmth; default 'secret' changes nothing */}
            <div className={`${row} !justify-start gap-3`}>
              <span className={label}>🚻 {t(lang, 'yourGender')}</span>
              <div className="flex min-w-0 flex-1 gap-1.5">
                {(['male', 'female', 'secret'] as Gender[]).map((g) => (
                  <button
                    type="button"
                    key={g}
                    aria-pressed={gender === g}
                    onClick={() => setGenderPick(g)}
                    className={`ui-btn h-8 flex-1 rounded-full px-2 text-xs ${
                      gender === g
                        ? 'font-medium text-neutral-950'
                        : 'bg-white/5 text-white/50 hover:text-white/80'
                    }`}
                    style={gender === g ? { backgroundColor: accent } : undefined}
                  >
                    {t(lang, g === 'male' ? 'genderMale' : g === 'female' ? 'genderFemale' : 'genderSecret')}
                  </button>
                ))}
              </div>
            </div>
          </Section>

          <Section title={`💳 ${t(lang, 'settingsPlan')}`}>
            <div className={row}>
              <span className={label}>
                {planStatus().plan === 'plus' ? t(lang, 'planPlusLabel') : t(lang, 'planFreeLabel')}
              </span>
              <span className="text-xs text-white/55">{planStatusSummary()}</span>
            </div>
            <p className="text-[11px] text-white/45">
              {paymentsConfigured()
                ? t(lang, 'planPaymentsOn')
                : paymentDemoMode()
                  ? t(lang, 'planPaymentsDemo')
                  : t(lang, 'planPaymentsOff')}
            </p>
            <p className="text-[11px] text-white/45">
              {t(lang, 'planChargingBlurb')
                .replace('{n}', String(CHARGING_RULES.plans.free.dailyChatTurns))
                .replace('{price}', formatPlanPrice())}
            </p>
            {paymentsOrDemoAvailable() && planStatus().plan === 'free' && (
              <button
                type="button"
                disabled={checkoutBusy}
                className="ui-btn inline-flex rounded-full px-3.5 py-1.5 text-xs font-medium text-neutral-950 disabled:opacity-60"
                style={{ backgroundColor: accent }}
                onClick={() => {
                  setCheckoutBusy(true);
                  setCheckoutNote(null);
                  void (async () => {
                    try {
                      const result = await startCheckout();
                      if (result.mode === 'demo') {
                        setCheckoutNote(t(lang, 'planDemoUnlocked'));
                        return;
                      }
                      if (result.url) {
                        window.open(result.url, '_blank', 'noopener,noreferrer');
                        return;
                      }
                      // Fallback: open static payment link if startCheckout returned none with a configured link.
                      const fallback = checkoutPaymentUrl();
                      if (fallback) {
                        window.open(fallback, '_blank', 'noopener,noreferrer');
                        return;
                      }
                      setCheckoutNote(t(lang, 'planPaymentsOff'));
                    } finally {
                      setCheckoutBusy(false);
                    }
                  })();
                }}
              >
                {paymentDemoMode() && !paymentsConfigured()
                  ? t(lang, 'planDemoUpgrade')
                  : t(lang, 'planUpgrade')}
              </button>
            )}
            {paymentDemoMode() && planStatus().plan === 'plus' && planStatus().source === 'demo' && (
              <p className="text-[11px] text-amber-200/80">{t(lang, 'planDemoActive')}</p>
            )}
            {checkoutNote && (
              <p className="text-[11px] text-white/60" role="status">{checkoutNote}</p>
            )}
          </Section>

          <Section title={`🛡️ ${t(lang, 'settingsSystems')}`}>
            <p className="text-[11px] text-white/45">
              {t(lang, 'systemsLead')}
            </p>
            <p className="text-[11px] text-white/55">
              <span className="text-white/40">{t(lang, 'systemsSecurityStatus')}: </span>
              {securityClientStatus().posture}
            </p>
            <p className="text-[11px] text-white/55">
              <span className="text-white/40">{t(lang, 'systemsStorageStatus')}: </span>
              {storageClientStatus(productionApiConfigured()).posture}
            </p>
            <p className="text-[11px] text-white/55">
              {listPresentClientKeys().length} keys present · ~
              {Math.max(1, Math.round(storageClientStatus(productionApiConfigured()).estimatedBytes / 1024))} KB
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={exportProduct}
                aria-label={t(lang, 'exportProductData')}
                className="ui-btn rounded-full bg-white/10 px-3 py-1.5 text-xs text-white/80 hover:bg-white/20"
              >
                {t(lang, 'exportProductData')}
              </button>
              <button
                type="button"
                onClick={wipeProduct}
                aria-label={t(lang, 'wipeProductData')}
                className="ui-btn rounded-full bg-white/10 px-3 py-1.5 text-xs text-white/70 hover:bg-white/20"
              >
                {t(lang, 'wipeProductData')}
              </button>
              <button
                type="button"
                onClick={wipeServer}
                aria-label={t(lang, 'wipeServerData')}
                className="ui-btn rounded-full bg-white/10 px-3 py-1.5 text-xs text-white/70 hover:bg-white/20"
              >
                {t(lang, 'wipeServerData')}
              </button>
            </div>
            <Link href="/systems" className={`ui-btn ${row} w-full text-left hover:bg-white/10`}>
              <span className={label}>{t(lang, 'openSystemsPage')}</span>
              <span className="text-white/30">→</span>
            </Link>
          </Section>

          <Section title={`📜 ${t(lang, 'settingsLegal')}`}>
            <p className="text-[11px] text-white/55">
              <span className="text-white/40">{t(lang, 'systemsLegalStatus')}: </span>
              {legalClientStatus().posture}
            </p>
            <Link href="/privacy" className={`ui-btn ${row} w-full text-left hover:bg-white/10`}>
              <span className={label}>{t(lang, 'privacyTitle')}</span>
              <span className="text-white/30">→</span>
            </Link>
            <Link href="/terms" className={`ui-btn ${row} w-full text-left hover:bg-white/10`}>
              <span className={label}>{t(lang, 'termsTitle')}</span>
              <span className="text-white/30">→</span>
            </Link>
            <Link href="/cookies" className={`ui-btn ${row} w-full text-left hover:bg-white/10`}>
              <span className={label}>{t(lang, 'cookiesTitle')}</span>
              <span className="text-white/30">→</span>
            </Link>
            <Link href="/safety" className={`ui-btn ${row} w-full text-left hover:bg-white/10`}>
              <span className={label}>{t(lang, 'safetyTitle')}</span>
              <span className="text-white/30">→</span>
            </Link>
          </Section>

          {/* r2026-11-08 — OPTIONAL sharper brain. Rendered last on purpose:
              it sits below everything the user actually needs, collapsed, so
              the sheet still reads as "settings", never as "setup". */}
          <BrainAdvanced lang={lang} accent={accent} />

          <Section title={`❓ ${t(lang, 'settingsHelp')}`}>
            <button type="button" onClick={tutor} aria-label={t(lang, 'tutorBtn')} className={`ui-btn ${row} w-full text-left hover:bg-white/10`}>
              <span className={label}>❓ {t(lang, 'tutorBtn')}</span>
              <span className="text-white/30">→</span>
            </button>
            <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-3">
              <p className="text-xs font-medium text-white/80">{t(lang, 'supportTitle')}</p>
              <p className="text-[11px] leading-relaxed text-white/45">{t(lang, 'supportLead')}</p>
              <label htmlFor="amoji-support-email" className="block text-[11px] text-white/60">
                {t(lang, 'supportEmailLabel')}
              </label>
              <input
                id="amoji-support-email"
                name="support-email"
                type="email"
                autoComplete="email"
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                className="h-9 w-full rounded-full border border-white/10 bg-black/30 px-3 text-xs text-white outline-none focus:border-white/40"
              />
              <label htmlFor="amoji-support-message" className="block text-[11px] text-white/60">
                {t(lang, 'supportMessageLabel')}
              </label>
              <textarea
                id="amoji-support-message"
                name="support-message"
                rows={3}
                maxLength={MAX_SUPPORT_MESSAGE}
                value={supportMessage}
                onChange={(e) => setSupportMessage(e.target.value)}
                className="w-full resize-none rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-white outline-none focus:border-white/40"
              />
              <button
                type="button"
                disabled={supportBusy || !supportEmail.trim() || !supportMessage.trim()}
                onClick={sendSupport}
                className="ui-btn inline-flex rounded-full px-3.5 py-1.5 text-xs font-medium text-neutral-950 disabled:opacity-40"
                style={{ backgroundColor: accent }}
              >
                {t(lang, 'supportSubmit')}
              </button>
              {supportNote && (
                <p className="text-[11px] text-white/55" role="status">{supportNote}</p>
              )}
              <a
                href="https://github.com/MonMonMars/amoji-app/issues"
                target="_blank"
                rel="noreferrer noopener"
                className="block text-[11px] text-pink-200/80 underline-offset-4 hover:underline"
              >
                github.com/MonMonMars/amoji-app/issues
              </a>
            </div>
            {/* 2026-12-08 — owner reported her voice SILENT in a normal Safari
                tab but working in a private tab (same build). Persisted local
                state was holding the mute; clearing the HTTP cache does not
                clear localStorage. This is the one-tap way back, next to the
                version chip: one tap opens Settings, one tap resets. */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-3">
              <p className="text-xs font-medium text-white/80">{t(lang, 'resetSoundSettings')}</p>
              <p className="text-[11px] leading-relaxed text-white/45">{t(lang, 'resetSoundHint')}</p>
              <button
                type="button"
                data-testid="reset-sound-settings"
                aria-label={t(lang, 'resetSoundSettings')}
                onClick={resetSound}
                className="ui-btn inline-flex rounded-full px-3.5 py-1.5 text-xs font-medium text-neutral-950"
                style={{ backgroundColor: accent }}
              >
                {t(lang, 'resetSoundSettings')}
              </button>
              {soundResetNote && (
                <p className="text-[11px] text-white/55" role="status">{soundResetNote}</p>
              )}
            </div>
          </Section>

          <LiveRevisionBadge
            className="pt-2 text-center text-[11px] text-white/25"
            prefix="Amoji · "
            refreshTestId="settings-revision-refresh"
            lang={lang}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * One draggable level, 20…100 (r2026-11-29.317). Replaces the five
 * 20/40/60/80/100 step buttons the owner read as "not a scrolling bar".
 *
 * Every change does exactly two things, in one handler:
 *  • `onLevel` → prefs (the same `bgmVol` / `voiceVol` / `sfxVol` keys as
 *    before, so lib/audio-tab-visibility.ts and every reader keep working);
 *  • `onLevel` also applies it → lib/music.ts `applyBgmLevel` /
 *    `applyDialogueLevel`, lib/sfx.ts `applyAmbientBgmLevel`. Those helpers only
 *    rewrite a gain that already exists, so dragging never speaks (no preview
 *    ever talks over the user), never restarts a track, and never bypasses the
 *    lib/bgm-mix.ts contract — the −12 dB speech duck keeps composing on top.
 *
 * The value is committed on every distinct step rather than kept as a local
 * draft on purpose: the mixers re-read the stored level whenever the duck
 * moves (lib/music.ts `writeBgmGains`, lib/sfx.ts `applyAmbientMute`), so a
 * draft-only slider would be snapped back to the old level mid-drag.
 *
 * Native `<input type="range">` gives the phone a real touch-draggable thumb
 * and gives a keyboard user arrows / Home / End. `accentColor` follows the
 * sheet's accent, and the numeric readout + `aria-valuetext` name the value as
 * a percentage (the a11y work from #168, now on a slider instead of buttons).
 */
function VolumeSlider({
  id, name, label, value, accent, onLevel, markBase = 0,
}: {
  id: string;
  name: string;
  label: string;
  value: VolumeStep;
  accent: string;
  onLevel: (level: VolumeStep) => void;
  markBase?: number;
}) {
  const read = (el: HTMLInputElement) => clampVolume(Number(el.value));
  return (
    <div className="space-y-1 py-2">
      <label htmlFor={id} className="flex items-center justify-between gap-3 text-sm text-white/80">
        <span className="min-w-0">{label}</span>
        <span className="shrink-0 text-xs tabular-nums text-white/55" aria-hidden="true">{value}%</span>
      </label>
      <input
        id={id}
        name={name}
        type="range"
        min={VOLUME_MIN}
        max={VOLUME_MAX}
        step={1}
        value={value}
        aria-label={label}
        aria-valuetext={`${value}%`}
        data-dev={`W${markBase + 1}`}
        onChange={(e) => onLevel(read(e.currentTarget))}
        className="h-6 w-full cursor-pointer"
        style={{ accentColor: accent }}
      />
    </div>
  );
}
