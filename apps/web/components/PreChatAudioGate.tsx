'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { loadPrefs, savePrefs, t, type Lang } from '../lib/prefs';
import {
  testVoiceChain,
  setVoiceEnabled,
  voiceEnabled,
  GATE_TEST_LINES,
  primeAudioForChatEnter,
  stopSpeaking,
} from '../lib/voice';
import { isMasterMuted, setMasterMuted } from '../lib/master-mute';
import { listenSupported, probeSpeechInputDetail } from '../lib/listen';
import type { MicIssue } from '../lib/mic-recovery';
import {
  requestMic,
  reacquireMicForVoiceMode,
  type MicProbe,
} from '../lib/mic-preflight';
import {
  formatMicDetail,
  probeMicInput,
  type MicOutcome as EngineMicOutcome,
} from '../lib/mic-engine';
import { speechProbeRoute } from '../lib/voice-session';
import { passEntryGate, setMicPreflightSession, type MicOutcome } from '../lib/entry-gate';
import { markChatAudioReady, stashPriorMasterMuteForChat } from '../lib/pre-chat-audio';
import { primeChatStartGesture } from '../lib/chat-start-gesture';
import { companionPlaybackSession } from '../lib/voice-chat-focus';
import { primeLocationForChatEnter } from '../lib/live-tools';
import { hrefAfterAudioGate } from '../lib/post-audio-gate';
import EarlyAudioUnlock from './EarlyAudioUnlock';
import LiveRevisionBadge from './LiveRevisionBadge';
import ImportantButton from './ImportantButton';
import { LangChips } from './selectors';

export type LocationGateUi = 'idle' | 'asked' | 'ready' | 'denied' | 'unsupported';

/** Soft sound-check step after the sample finishes (or is replayed). */
export type SoundCheckUi = 'idle' | 'asked' | 'ok' | 'help';

/**
 * What the gate SHOWS for the microphone. This is presentation only: the real
 * failure classification is `classifyMicError()` in `lib/mic-recovery.ts`,
 * already applied by `probeMic()`. Keeping the two separate is what stops a
 * BUSY device or a missing one from being rendered as a permission "block" —
 * the dishonest collapse that made a working retry look like a dead button.
 */
export type MicUi =
  | 'idle'
  | 'asking'
  | 'granted'
  | 'blocked'
  | 'no-device'
  | 'busy'
  | 'unsupported'
  | 'error';

/** Map an already-classified probe onto the gate's visible state. */
export function micUiFromProbe(probe: Pick<MicProbe, 'outcome' | 'issue'>): MicUi {  if (probe.outcome === 'granted') return 'granted';
  if (probe.outcome === 'unsupported') return 'unsupported';
  switch (probe.issue) {
    case 'denied':
    // The recognizer's own service is off: the user must act, but it is not a
    // site-permission denial, so the copy names dictation instead.
    case 'service-blocked':
      return 'blocked';
    case 'no-device':
      return 'no-device';
    case 'busy':
      return 'busy';
    case 'insecure':
    case 'no-media-devices':
    case 'no-speech-api':
      return 'unsupported';
    default:
      return 'error';
  }
}

/**
 * Visible result of the speech-input self-test. A granted `getUserMedia` is
 * NOT proof that speech works: Chrome's recognizer can be blocked from its
 * online service while the mic is perfectly fine. These states name that.
 */
export type SpeechSelfTestUi =
  | 'idle'
  | 'checking'
  | 'ok'
  | 'blocked'
  /** recognizer is present but its own speech service/dictation is off */
  | 'service-off'
  | 'unsupported'
  | 'busy'
  | 'no-device'
  | 'unreachable'
  | 'error';

/** Map a classified mic probe onto the self-test state (when speech never ran). */
export function speechUiFromProbe(probe: Pick<MicProbe, 'outcome' | 'issue'>): SpeechSelfTestUi {
  if (probe.outcome === 'granted') return 'ok';
  if (probe.outcome === 'unsupported') return 'unsupported';
  switch (probe.issue) {
    case 'denied':
      return 'blocked';
    // The recognizer's own service is off — a different settings screen from
    // the per-site permission, so it gets its own verdict.
    case 'service-blocked':
      return 'service-off';
    case 'busy':
      return 'busy';
    case 'no-device':
      return 'no-device';
    case 'service-unreachable':
      return 'unreachable';
    default:
      return 'error';
  }
}

/** Persisted entry-gate vocabulary from the richer on-screen state. */
function micOutcomeFromUi(ui: MicUi): MicOutcome {
  if (ui === 'granted') return 'granted';
  if (ui === 'unsupported') return 'unsupported';
  if (ui === 'idle' || ui === 'asking') return 'skipped';
  return 'denied';
}

/**
 * Issues that mean "this browser cannot capture at all" — rendered as
 * `unsupported` (a permanent, honest sentence) rather than a retryable error.
 */
const NO_CAPTURE_ISSUES: ReadonlySet<MicIssue> = new Set<MicIssue>([
  'insecure',
  'no-media-devices',
  'no-speech-api',
  'no-recorder',
]);

/**
 * The engine's outcome as the gate's visible microphone state.
 *
 * `captured` is the honest dividing line: if the microphone really opened, a
 * later relay/word failure is NOT a microphone problem and must not be shown
 * as one.
 */
export function micUiFromOutcome(outcome: EngineMicOutcome): MicUi {
  if (outcome.captured) return 'granted';
  if (!outcome.error) return 'error';
  if (NO_CAPTURE_ISSUES.has(outcome.error)) return 'unsupported';
  if (outcome.error === 'denied') return 'blocked';
  if (outcome.error === 'busy') return 'busy';
  if (outcome.error === 'no-device') return 'no-device';
  return 'error';
}

/** The engine's outcome as the speech self-test verdict. */
export function speechUiFromOutcome(outcome: EngineMicOutcome): SpeechSelfTestUi {
  if (outcome.ok) return 'ok';
  if (!outcome.error) return 'error';
  if (outcome.error === 'transcribe-unavailable' || outcome.error === 'service-unreachable') {
    return 'unreachable';
  }
  if (outcome.error === 'service-blocked') return 'service-off';
  if (outcome.error === 'denied') return 'blocked';
  if (outcome.error === 'busy') return 'busy';
  if (outcome.error === 'no-device') return 'no-device';
  if (NO_CAPTURE_ISSUES.has(outcome.error)) return 'unsupported';
  return 'error';
}

/**
 * Can the owner answer the hear question yet?
 *
 * Owner 2026-12-07: he heard the sample, but BOTH answers stayed grey and
 * would not press. They were gated on `soundTested`, which only flips after
 * the whole `testVoiceChain()` fallback chain settles — one tier at a time,
 * each with a 28–32s timeout. A tier that is audibly playing can fail to
 * report its `ended` event after Chrome switches the output for the mic, so
 * the pair sat disabled for a minute or more while he was listening.
 *
 * They also must never depend on the microphone: hearing the speakers is a
 * separate concern from a blocked mic, and a blocked mic must not keep him
 * out of the room. The sample tap is the only thing that arms them; the
 * probe result and the mic verdict are deliberately ignored here.
 */
export function hearAnswersEnabled(state: {
  started: boolean;
  playing: boolean;
  soundTested: boolean;
  mic: MicUi;
}): boolean {
  return state.started;
}

export type GateSoundButtonProps = {
  'data-testid': string;
  /** True while the sound-check line is actually in flight. */
  playing: boolean;
  onPlay: () => void;
  onStop: () => void;
  testLabel: string;
  stopLabel: string;
  /** Height / margin only — width, colours and the dot live here. */
  className?: string;
};

/**
 * Test / Stop control for the sound check (owner 2026-11-26: "it keep on
 * talking, please add a stop button to stop the test"). While the sample is
 * playing the SAME full-width button becomes Stop — never `disabled`, so a
 * long gate line can always be cut by touch or keyboard. The pulsing dot only
 * exists while sound is actually in flight. The full-width base means the
 * label swap cannot shift the card, and the label itself is the accessible
 * name (mirrored in aria-label so it is stable for assistive tech).
 */
export function GateSoundButton({
  'data-testid': testId,
  playing,
  onPlay,
  onStop,
  testLabel,
  stopLabel,
  className = '',
}: GateSoundButtonProps) {
  return (
    <button
      type="button"
      data-testid={testId}
      data-playing={playing ? '1' : '0'}
      data-action={playing ? 'stop' : 'play'}
      aria-label={playing ? stopLabel : testLabel}
      onClick={playing ? onStop : onPlay}
      className={`ui-btn flex w-full items-center justify-center gap-2 rounded-full bg-white font-semibold text-black ${className}`}
    >
      <span>{playing ? stopLabel : testLabel}</span>
      <span
        aria-hidden
        className={`inline-block h-2 w-2 shrink-0 rounded-full bg-black/45 transition-opacity ${playing ? 'animate-pulse opacity-100' : 'opacity-0'}`}
      />
    </button>
  );
}

export default function PreChatAudioGate({
  onDone,
  showBack = true,
  nextHref = '/',
}: {
  onDone?: () => void;
  showBack?: boolean;
  nextHref?: string;
}) {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>(() => {
    try {
      return loadPrefs().lang;
    } catch {
      return 'en';
    }
  });
  const pickLang = useCallback((l: Lang) => {
    setLang(l);
    try {
      savePrefs({ ...loadPrefs(), lang: l });
    } catch {
      /* keep UI lang even if storage fails */
    }
  }, []);
  const [soundTested, setSoundTested] = useState(false);
  /**
   * Set in the tap that starts the sample, BEFORE any await. This is what arms
   * the two hear answers — never the probe result, never the microphone.
   */
  const [hearArmed, setHearArmed] = useState(false);
  const [soundUi, setSoundUi] = useState<SoundCheckUi>('idle');
  const [heard, setHeard] = useState<'yes' | 'no' | null>(null);
  const [playing, setPlaying] = useState(false);
  const [mic, setMic] = useState<MicUi>(() =>
    listenSupported() ? 'idle' : 'unsupported',
  );
  const [speechTest, setSpeechTest] = useState<SpeechSelfTestUi>(() =>
    listenSupported() ? 'idle' : 'unsupported',
  );
  /**
   * The exact classified reason behind the visible state. Without it the gate
   * could only say "blocked" and the owner would not know whether it was the
   * site permission, Chrome's global switch, Windows, or the recognizer.
   */
  const [micIssue, setMicIssue] = useState<MicIssue | null>(null);
  /**
   * The engine's RAW failure detail — `recorder-plain · OverconstrainedError`.
   * Permanent instrumentation, not a debug flag: the owner can read which
   * layer failed instead of guessing "the mic does not work". Absent on
   * success, so it never shifts the card layout when the mic works.
   */
  const [micDetail, setMicDetail] = useState<string | null>(null);
  /** Recognizer code for a blocked self-test (not-allowed vs service-not-allowed). */
  const [speechReason, setSpeechReason] = useState<string | null>(null);
  const [voiceOn, setVoiceOn] = useState(() => {
    try {
      return voiceEnabled() && !isMasterMuted();
    } catch {
      return false;
    }
  });
  const [locationUi, setLocationUi] = useState<LocationGateUi>('idle');
  const [locationBusy, setLocationBusy] = useState(false);
  const primedExtras = useRef(false);
  /** Mirror of `playing` for interval callbacks (state is stale inside timers). */
  const playingRef = useRef(false);
  /** Monotonic attempt id — a stop retires the running attempt. */
  const attemptSeq = useRef(0);
  /** The Apple speech self-test's recorder probe, so unmount/Enter can free it. */
  const speechProbeAbort = useRef<AbortController | null>(null);
  /** Stopped attempts whose testVoiceChain is still unwinding. */
  const retiredAttempts = useRef(0);
  const stopMopTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const markPlaying = useCallback((v: boolean) => {
    playingRef.current = v;
    setPlaying(v);
  }, []);

  const stopMop = useCallback(() => {
    if (stopMopTimer.current !== null) {
      clearInterval(stopMopTimer.current);
      stopMopTimer.current = null;
    }
  }, []);

  /**
   * `testVoiceChain()` treats Error('canceled') as "this tier did not speak"
   * and falls through to the NEXT hop (voice.ts, every hop's catch). One
   * stopSpeaking() therefore silences only the tier that was audible and the
   * browser-synth hop can start the same line again ~immediately — the owner's
   * "it keep on talking". Keep cutting until the retired chain settles, but
   * never while a live attempt owns the speaker.
   */
  const armStopMop = useCallback(() => {
    if (stopMopTimer.current !== null) return;
    const until = Date.now() + 90_000;
    stopMopTimer.current = setInterval(() => {
      if (retiredAttempts.current <= 0 || Date.now() > until) { stopMop(); return; }
      if (playingRef.current) return;
      try { stopSpeaking(); } catch { /* ignore */ }
    }, 80);
  }, [stopMop]);

  useEffect(() => () => stopMop(), [stopMop]);

  // Leaving the page (or navigating to chat) must free the self-test's capture
  // lease, or the chat's own mic open would be refused as "busy".
  useEffect(() => () => speechProbeAbort.current?.abort(), []);

  useEffect(() => {
    stashPriorMasterMuteForChat();
  }, []);

  /**
   * Ask the browser for the microphone.
   *
   * getUserMedia MUST be started in THIS task — the owner's tap — before any
   * await. Chrome and WebKit reject a call made after an await with
   * NotAllowedError (and show the mic as crossed out), which is the dead mic
   * the owner reported. `reacquireMicForVoiceMode()` runs
   * releaseMicCaptureNow() + probeMic() synchronously before its first await,
   * so the permission prompt belongs to the tap; it also tears down a leaked /
   * busy stream and retries once. Re-click re-prompts in a fresh gesture.
   *
   * WHICH path proves the microphone here? Apple records one short clip and
   * posts it to /stt (WebKit's recognizer needs Dictation, is single-utterance,
   * and starting it right after a released probe track is the interleaving
   * that killed the phone). PC Chrome keeps the recognizer.
   *
   * On the recorder route the SELF-TEST IS THE PROBE, and it runs the ENGINE'S
   * STRATEGY LADDER: `{ audio: true }` first, the tuned toggles only after that
   * failed. Recording proves the permission AND the speech path in one
   * capture. Running reacquireMicForVoiceMode() first would be a second capture
   * operation in the same gesture — exactly what iOS cannot do — so it is
   * skipped there.
   */
  /**
   * The owner tapped the mic while her sound-check line was still playing.
   * Cut it here, in that tap's own task: the phone is about to open the
   * microphone, and a speaker that is still sounding ends up inside his own
   * utterance. This is the "stop the sample" half of the audio-session
   * handover — the session type itself is handed over by `lib/audio-session.ts`
   * inside `requestCaptureStream` (synchronously, before `getUserMedia`).
   */
  const stopGateSampleForMic = useCallback(() => {
    if (!playingRef.current) return;
    attemptSeq.current += 1;
    retiredAttempts.current += 1;
    markPlaying(false);
    try { stopSpeaking(); } catch { /* ignore */ }
    armStopMop();
  }, [armStopMop, markPlaying]);

  const allowMic = useCallback(async (opts?: { testSpeech?: boolean }): Promise<MicOutcome> => {
    setMic('asking');
    setMicIssue(null);
    setMicDetail(null);
    setSpeechReason(null);
    if (opts?.testSpeech) setSpeechTest('checking');

    const route = speechProbeRoute();
    if (opts?.testSpeech && route === 'recorder') {
      speechProbeAbort.current?.abort();
      const controller = new AbortController();
      speechProbeAbort.current = controller;
      // Her sample must not be playing while the microphone opens (it would be
      // recorded as his own speech). Synchronous, before the capture request.
      stopGateSampleForMic();
      // Called with NO await in front of it: the ladder's first rung opens
      // getUserMedia in this tap's task, which is what WebKit requires.
      const outcome = await probeMicInput({
        lang,
        family: 'recorder',
        signal: controller.signal,
      });
      if (speechProbeAbort.current === controller) speechProbeAbort.current = null;
      if (controller.signal.aborted) return 'denied';
      // One verdict per outcome, and the mic verdict is part of it: a capture
      // that opened but could not transcribe is NOT a microphone failure.
      setMicDetail(outcome.ok ? null : outcome.detail || null);
      setMicIssue(outcome.error);
      setMic(micUiFromOutcome(outcome));
      setSpeechTest(speechUiFromOutcome(outcome));
      setMicPreflightSession(outcome.captured);
      return outcome.captured ? 'granted' : 'denied';
    }

    const probeTask = reacquireMicForVoiceMode();
    try {
      const probe = await probeTask;
      setMicIssue(probe.issue);
      setMicDetail(probe.outcome === 'granted' ? null : probe.detail ?? formatMicDetail('permission-probe', probe.errorName || 'probe'));
      setMic(micUiFromProbe(probe));
      setMicPreflightSession(probe.outcome === 'granted');
      if (probe.outcome === 'granted') {
        // A granted permission is not proof that speech works. Only an
        // EXPLICIT mic-button tap runs the self-test — preOpenExtras (sound
        // test) must not start any capture over her own voice.
        if (opts?.testSpeech) {
          if (route === 'recognition') {
            try {
              const detail = await probeSpeechInputDetail(lang);
              setSpeechReason(detail.code ?? null);
              if (detail.state !== 'ok') {
                setMicDetail(formatMicDetail('recognizer-direct', detail.code ?? detail.state));
              } else {
                setMicDetail(null);
              }
              // service-not-allowed is the recognizer's own service/dictation,
              // NOT the site permission — keep it separate so the copy is true.
              setSpeechTest(
                detail.state === 'blocked' && detail.code === 'service-not-allowed'
                  ? 'service-off'
                  : detail.state,
              );
            } catch {
              setSpeechTest('error');
              setMicDetail(formatMicDetail('recognizer-direct', 'threw'));
            }
          } else {
            // No capture path at all — say so instead of a spinner.
            setSpeechTest('unsupported');
          }
        }
      } else {
        // The classified reason drives the visible verdict, not a generic gap.
        setSpeechTest(speechUiFromProbe(probe));
      }
      return probe.outcome;
    } catch {
      // Never latch a failure: the button stays tappable and re-prompts.
      setMic('error');
      setMicIssue('error');
      setMicDetail(formatMicDetail('permission-probe', 'threw'));
      setSpeechTest('error');
      setMicPreflightSession(false);
      return 'denied';
    }
  }, [lang, stopGateSampleForMic]);

  /** Item 1 — enable her voice and clear a stored master mute, in the tap. */
  const turnOnVoice = useCallback(() => {
    try { primeAudioForChatEnter(); } catch { /* ignore */ }
    try { if (isMasterMuted()) setMasterMuted(false); } catch { /* ignore */ }
    try { if (!voiceEnabled()) setVoiceEnabled(true); } catch { /* ignore */ }
    setVoiceOn(true);
  }, []);

  const allowLocation = useCallback(() => {
    // Same-gesture prime as mic — browser may show the geo popup once.
    setLocationBusy(true);
    setLocationUi('asked');
    try {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setLocationUi('unsupported');
        return;
      }
      primeLocationForChatEnter({ fromGesture: true });
      setLocationUi('ready');
    } catch {
      setLocationUi('denied');
    } finally {
      setLocationBusy(false);
    }
  }, []);

  /**
   * Sync unlock + location from the same tap as the sample.
   * Do not await getUserMedia before TTS — the permission sheet would drop
   * the user-gesture audio unlock and the sample stays silent.
   *
   * THE MICROPHONE IS DELIBERATELY NOT PRIMED HERE. This used to call
   * allowMic() so the mic was "pre-warmed" for the next screen; on iOS Safari
   * that opened a capture in the same gesture as the TTS start, and the sample
   * tap is not the owner asking to be listened to. The mic has its own named
   * button (item 2) which is the only place a capture starts on this page.
   */
  const preOpenExtras = useCallback(() => {
    try { primeChatStartGesture(); } catch { /* ignore */ }
    try { primeAudioForChatEnter(); } catch { /* ignore */ }
    try { companionPlaybackSession(); } catch { /* ignore */ }
    try { if (isMasterMuted()) setMasterMuted(false); } catch { /* ignore */ }
    try { if (!voiceEnabled()) setVoiceEnabled(true); } catch { /* ignore */ }
    try { setVoiceOn(true); } catch { /* ignore */ }
    if (!primedExtras.current) {
      primedExtras.current = true;
      try { allowLocation(); } catch { /* Allow button remains */ }
    }
  }, [allowLocation]);

  const playSample = useCallback(async () => {
    // Keep button / section labels fixed while playing — no layout flip.
    // Re-click restarts the sample and clears the prior hear answer in place.
    const attempt = ++attemptSeq.current;
    setHeard(null);
    setSoundUi('asked');
    // Arm the answers from THIS tap, before the async chain can stall. The
    // owner can already hear the line; he must be able to confirm it.
    setHearArmed(true);
    markPlaying(true);
    try {
      preOpenExtras();
      try { stopSpeaking(); } catch { /* ignore */ }
      let characterId = 'a01-shino';
      try { characterId = loadPrefs().character; } catch { /* default */ }
      // Long GATE_TEST_LINES + forcePlaybackVolume(1) inside testVoiceChain.
      await testVoiceChain(characterId, lang, GATE_TEST_LINES[lang] ?? GATE_TEST_LINES.en);
    } catch {
      /* retryable — never blocks Continue */
    } finally {
      if (attempt !== attemptSeq.current) {
        // Retired by the owner's Stop: the line was cut, so this attempt is
        // NOT evidence that they heard her — never set soundTested here.
        retiredAttempts.current = Math.max(0, retiredAttempts.current - 1);
        if (retiredAttempts.current === 0) stopMop();
        return;
      }
      markPlaying(false);
      setSoundTested(true);
      setSoundUi('asked');
    }
  }, [lang, markPlaying, preOpenExtras, stopMop]);

  /**
   * Stop the gate sample now. Cuts every engine stopSpeaking() owns (gtts mp3,
   * edge, openai, browser synth, clips, thinking bed), then keeps the cut alive
   * until testVoiceChain stops falling through to the next tier. The attempt is
   * retired first, so its finally cannot claim the speaker was heard.
   *
   * The same cut runs when the mic button is tapped (see
   * `stopGateSampleForMic`), so only one implementation exists.
   */
  const stopSample = useCallback(() => {
    stopGateSampleForMic();
  }, [stopGateSampleForMic]);

  // A confirmed "I can hear it" is proof enough. The probe chain can still be
  // unwinding (or stalled) after the line was audible, so `soundTested` alone
  // must not make us tell him the sound failed after he just said it worked.
  const speakerOk =
    (soundTested || heard === 'yes') && !isMasterMuted() && voiceEnabled();

  const enter = useCallback(() => {
    // Enter is a real user gesture — re-probe mic + prime location so Start
    // does not surprise-ask geo later (standing rule: all-in-one gate page).
    // First free OUR OWN self-test capture: the owner may tap Enter while the
    // 1.5s Apple recorder check is still running, and a lease held across the
    // hand-off would make the re-probe report "busy".
    speechProbeAbort.current?.abort();
    void (async () => {
      primeChatStartGesture();
      try { primeAudioForChatEnter(); } catch { /* ignore */ }
      try { companionPlaybackSession(); } catch { /* ignore */ }
      let micOutcome: MicOutcome = micOutcomeFromUi(mic);
      if (listenSupported() && micOutcome !== 'unsupported') {
        try {
          // Called synchronously inside this tap. A denied mic never blocks
          // entry — the honest state is shown on the item, then we continue.
          const outcome = await requestMic();
          micOutcome = outcome;
          if (outcome === 'granted') {
            setMicPreflightSession(true);
            setMic('granted');
          } else {
            setMicPreflightSession(false);
            // Never downgrade a specific reason (busy / no device) to "blocked".
            setMic((prev) =>
              outcome === 'unsupported'
                ? 'unsupported'
                : prev === 'busy' || prev === 'no-device' || prev === 'error'
                  ? prev
                  : 'blocked',
            );
          }
        } catch {
          /* keep prior outcome */
        }
      }
      try {
        if (typeof navigator !== 'undefined' && navigator.geolocation) {
          primeLocationForChatEnter({ fromGesture: true });
          setLocationUi((prev) => (prev === 'idle' ? 'asked' : prev));
        } else {
          setLocationUi('unsupported');
        }
      } catch { /* chat enter must not block on geo */ }
      const audioHeard =
        heard === 'yes' || heard === 'no'
          ? heard
          : speakerOk
            ? 'yes'
            : 'no';
      passEntryGate({
        audioHeard,
        mic: micOutcome,
      });
      // Hand the honest answer to the /chat guard: 'no' means the room mounts
      // (never trapped) but must SHOW that sound is off instead of going silent.
      markChatAudioReady(audioHeard);
      if (onDone) onDone();
      else router.replace(hrefAfterAudioGate(nextHref));
    })();
  }, [heard, mic, nextHref, onDone, router, speakerOk]);

  // Owner 2026-12-07: the bottom confirm says OK in every language.
  const continueLabel = t(lang, 'preChatEnterChat');

  const hearReady = hearAnswersEnabled({ started: hearArmed, playing, soundTested, mic });
  const micStatus =
    mic === 'idle'
      ? t(lang, 'gateMicStateIdle')
      : mic === 'asking'
        ? t(lang, 'gateMicStateAsking')
        : mic === 'granted'
          ? t(lang, 'gateMicGranted')
          : mic === 'unsupported'
            ? t(lang, 'gateMicUnsupported')
            : mic === 'busy'
              ? t(lang, 'gateMicStateBusy')
              : mic === 'no-device'
                ? t(lang, 'gateMicStateNoDevice')
                : mic === 'error'
                  ? t(lang, 'gateMicStateError')
                  : t(lang, 'gateMicDenied');
  const speechStatus =
    speechTest === 'checking'
      ? t(lang, 'gateSpeechChecking')
      : speechTest === 'ok'
        ? t(lang, 'gateSpeechOk')
        : speechTest === 'blocked'
          ? t(lang, 'gateSpeechBlocked')
          : speechTest === 'service-off'
            ? t(lang, 'gateSpeechServiceOff')
            : speechTest === 'unsupported'
            ? t(lang, 'gateSpeechUnsupported')
            : speechTest === 'busy'
              ? t(lang, 'gateSpeechBusy')
              : speechTest === 'no-device'
                ? t(lang, 'gateSpeechNoDevice')
                : speechTest === 'unreachable'
                  ? t(lang, 'gateSpeechUnreachable')
                  : speechTest === 'error'
                    ? t(lang, 'gateSpeechError')
                    : t(lang, 'gateSpeechIdle');
  const speechTone =
    speechTest === 'ok'
      ? 'text-emerald-200'
      : speechTest === 'idle' || speechTest === 'checking'
        ? 'text-white/70'
        : 'text-amber-200';
  const locationStatus =
    locationUi === 'idle'
      ? '\u00a0'
      : locationUi === 'ready' || locationUi === 'asked'
        ? t(lang, 'gateLocationReady')
        : locationUi === 'unsupported'
          ? t(lang, 'gateLocationUnsupported')
          : t(lang, 'gateLocationDenied');

  return (
    <main
      data-testid="pre-chat-audio-gate"
      // Safe centering: a plain `items-center` on a flex row that is taller
      // than the viewport overflows ABOVE the scroll origin, so the title and
      // the top half of the language row were unreachable (owner 2026-12-07).
      // `items-center-safe` falls back to flex-start exactly when it overflows.
      className={`fx-page flex min-h-dvh items-center-safe justify-center bg-neutral-950 px-5 text-white ${showBack ? 'pb-8' : 'py-8'}`}
      style={{
        paddingTop: showBack
          ? 'max(4rem, calc(env(safe-area-inset-top, 0px) + 2rem))'
          : 'max(2rem, calc(env(safe-area-inset-top, 0px) + 1rem))',
      }}
    >
      <EarlyAudioUnlock />
      {showBack && (
        <ImportantButton
          type="button"
          data-testid="pre-chat-audio-back"
          aria-label={t(lang, 'back')}
          title={t(lang, 'back')}
          onClick={() => router.push('/setup')}
          icon="back"
          variant="back"
          size="sm"
          style={{
            position: 'absolute',
            left: '1rem',
            top: 'max(1rem, env(safe-area-inset-top, 0px))',
          }}
        />
      )}
      <div className="w-full max-w-lg rounded-3xl border border-white/12 bg-white/[0.04] p-5">
        <h1 className="text-2xl font-bold">{t(lang, 'preChatGateTitle')}</h1>
        <p className="mt-2 text-sm text-white/70">{t(lang, 'preChatGateLead')}</p>
        <p className="mt-4 rounded-2xl border border-amber-300/30 bg-amber-300/10 p-3 text-sm text-amber-100">{t(lang, 'gateAudioIosHint')}</p>

        <section data-testid="pre-chat-lang-chips" aria-labelledby="pre-chat-lang-heading" className="mt-4 space-y-2">
          <h2 id="pre-chat-lang-heading" className="text-sm font-semibold text-white/90">
            {t(lang, 'chooseLanguage')}
          </h2>
          <LangChips value={lang} onChange={pickLang} />
        </section>

        {/* The door: three named switches, each with its own live state and a
            real button. Put them ABOVE the long sound test so the mic is the
            first thing the owner sees, not something below the fold. */}
        <div className="mt-4 space-y-1">
          <h2 data-testid="pre-chat-checklist-title" className="text-sm font-semibold text-white/90">
            {t(lang, 'preChatChecklistTitle')}
          </h2>
          <p className="text-xs text-white/55">{t(lang, 'preChatChecklistNote')}</p>
        </div>

        {/* 1 — Voice / sound on. Enables her voice and clears a stored mute. */}
        <section
          data-testid="pre-chat-voice-section"
          aria-labelledby="pre-chat-voice-heading"
          className="mt-3 space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="pre-chat-voice-heading" className="flex items-center gap-2 text-sm font-semibold text-white/90">
              <span aria-hidden className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs">1</span>
              {t(lang, 'gateVoiceTitle')}
            </h2>
            <span className={`text-xs font-semibold ${voiceOn ? 'text-emerald-200' : 'text-amber-200'}`}>
              {voiceOn ? t(lang, 'gateItemDone') : t(lang, 'gateItemNeedsYou')}
            </span>
          </div>
          <p
            role="status"
            aria-live="polite"
            data-testid="pre-chat-voice-state"
            data-on={voiceOn ? '1' : '0'}
            className="min-h-5 text-sm text-white/75"
          >
            {voiceOn ? t(lang, 'gateVoiceStateOn') : t(lang, 'gateVoiceStateOff')}
          </p>
          <button
            type="button"
            data-testid="pre-chat-voice-on"
            onClick={turnOnVoice}
            aria-label={t(lang, 'gateVoiceOnAria')}
            className="ui-btn h-11 w-full rounded-full bg-white font-semibold text-black"
          >
            {t(lang, 'gateVoiceOn')}
          </button>
        </section>

        {/* 2 — Microphone on. The label says the browser will ask; the live state
            says which of idle / asking / on / blocked / no device / busy. */}
        <section
          data-testid="pre-chat-mic-section"
          aria-labelledby="pre-chat-mic-heading"
          className="mt-3 space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="pre-chat-mic-heading" className="flex items-center gap-2 text-sm font-semibold text-white/90">
              <span aria-hidden className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs">2</span>
              {t(lang, 'gateMicTitle')}
            </h2>
            <span className={`text-xs font-semibold ${mic === 'granted' || mic === 'unsupported' ? 'text-emerald-200' : 'text-amber-200'}`}>
              {mic === 'granted' || mic === 'unsupported' ? t(lang, 'gateItemDone') : t(lang, 'gateItemNeedsYou')}
            </span>
          </div>
          <p className="text-xs text-white/55">{t(lang, 'gateMicGateBody')}</p>

          <p
            id="pre-chat-mic-status"
            role="status"
            aria-live="polite"
            data-testid="pre-chat-mic-result"
            data-outcome={mic}
            data-issue={micIssue ?? undefined}
            className="min-h-5 text-sm text-white/75"
          >
            {micStatus}
          </p>

          {/* The self-test: a granted permission is not proof of speech input.
              This sentence is the honest answer for "mic not working". */}
          <p
            role="status"
            aria-live="polite"
            data-testid="pre-chat-speech-result"
            data-state={speechTest}
            data-reason={speechReason ?? undefined}
            className={`min-h-5 text-sm ${speechTone}`}
          >
            {speechStatus}
          </p>

          {/* PERMANENT INSTRUMENTATION. When the engine fails, name the exact
              rung and the raw error so the next device report is a fact, not a
              guess. Rendered only on failure: on success the card is unchanged. */}
          {micDetail ? (
            <p
              data-testid="pre-chat-mic-detail"
              data-mic-detail={micDetail}
              className="break-words text-[10px] leading-tight text-white/35"
            >
              {micDetail}
            </p>
          ) : null}

          {/* Stays clickable so a re-click re-prompts in a fresh gesture. */}
          {listenSupported() && mic !== 'unsupported' && (
            <button
              type="button"
              data-testid="pre-chat-mic-allow"
              disabled={mic === 'asking' || speechTest === 'checking'}
              aria-pressed={mic === 'granted'}
              aria-label={mic === 'granted' ? t(lang, 'gateMicReaskAria') : t(lang, 'gateMicAllowAria')}
              aria-describedby="pre-chat-mic-status"
              onClick={() => void allowMic({ testSpeech: true })}
              className="ui-btn h-11 w-full rounded-full bg-white font-semibold text-black disabled:opacity-60"
            >
              {mic === 'asking'
                ? t(lang, 'gateMicAsking')
                : mic === 'granted'
                  ? t(lang, 'gateMicReask')
                  : t(lang, 'gateMicAllow')}
            </button>
          )}

          {/* Shown ONLY for a real denial. Never the default explanation, and
              never phrased as "your settings are wrong". */}
          {mic === 'blocked' || speechTest === 'blocked' ? (
            <div
              data-testid="pre-chat-mic-help"
              className="space-y-2 rounded-2xl border border-amber-300/30 bg-amber-300/10 p-3 text-sm text-amber-50"
            >
              <p className="font-semibold">{t(lang, 'gateMicFixTitle')}</p>
              <ol className="list-decimal space-y-1 pl-5">
                <li>{t(lang, 'gateMicFixChrome')}</li>
                <li>{t(lang, 'gateMicFixChromeGlobal')}</li>
                <li>{t(lang, 'gateMicFixWindows')}</li>
              </ol>
              <p>{t(lang, 'gateMicFixIphone')}</p>
              <p className="text-xs text-amber-100/80">{t(lang, 'gateMicFixNote')}</p>
            </div>
          ) : null}

          {/* Busy / no device / transient are NOT blocks — say so plainly. */}
          {(mic === 'busy' || mic === 'no-device' || mic === 'error') && (
            <p data-testid="pre-chat-mic-hint" className="text-xs text-white/60">
              {mic === 'busy'
                ? t(lang, 'gateMicBusyHint')
                : mic === 'no-device'
                  ? t(lang, 'gateMicNoDeviceHint')
                  : t(lang, 'gateMicErrorHint')}
            </p>
          )}
        </section>

        {/* 3 — Location on the same confirm page, so Start cannot surprise-ask. */}
        <section
          data-testid="pre-chat-location-section"
          aria-labelledby="pre-chat-location-heading"
          className="mt-3 space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="pre-chat-location-heading" className="flex items-center gap-2 text-sm font-semibold text-white/90">
              <span aria-hidden className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs">3</span>
              {t(lang, 'gateLocationTitle')}
            </h2>
            <span className={`text-xs font-semibold ${locationUi === 'ready' || locationUi === 'asked' ? 'text-emerald-200' : 'text-amber-200'}`}>
              {locationUi === 'ready' || locationUi === 'asked' ? t(lang, 'gateItemDone') : t(lang, 'gateItemNeedsYou')}
            </span>
          </div>
          <p className="text-xs text-white/55">{t(lang, 'gateLocationBody')}</p>

          <p
            role="status"
            aria-live="polite"
            data-testid="pre-chat-location-result"
            data-outcome={locationUi}
            className="min-h-5 text-sm text-white/75"
          >
            {locationStatus}
          </p>

          <button
            type="button"
            data-testid="pre-chat-location-allow"
            disabled={locationBusy}
            onClick={allowLocation}
            className="ui-btn h-11 w-full rounded-full bg-white font-semibold text-black"
          >
            {t(lang, 'gateLocationAllow')}
          </button>
        </section>

        {/* The existing sound check, kept intact — it is the proof for item 1. */}
        <section data-testid="pre-chat-sound-check" aria-labelledby="pre-chat-sound-heading" className="mt-4 space-y-2">
          <h2 id="pre-chat-sound-heading" className="text-sm font-semibold text-white/90">
            {t(lang, 'gateAudioTitle')}
          </h2>
          <p className="text-xs text-white/55">{t(lang, 'gateAudioBody')}</p>

          {/* Fixed width: label swaps to Stop while the line is in flight so the
              owner is never locked out of cutting it (data-action=stop). */}
          <GateSoundButton
            data-testid="pre-chat-test-sound"
            playing={playing}
            onPlay={() => void playSample()}
            onStop={stopSample}
            testLabel={t(lang, 'gateAudioTest')}
            stopLabel={t(lang, 'gateAudioStop')}
            className="mt-1 h-12"
          />

          <p className="mt-2 min-h-4 text-xs text-amber-100/90">
            {isMasterMuted() && soundTested ? t(lang, 'preChatUnmuteHint') : '\u00a0'}
          </p>

          {/* Hear ask always mounted so yes/no does not shove the page on first play. */}
          <div data-testid="pre-chat-hear-ask" className="mt-2 space-y-3">
            <p className={`text-sm ${hearReady ? 'text-white/80' : 'text-white/35'}`}>
              {t(lang, 'gateAudioQuestion')}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                data-testid="pre-chat-hear-yes"
                disabled={!hearReady}
                onClick={() => {
                  setHeard('yes');
                  setSoundUi('ok');
                }}
                className="ui-btn h-11 flex-1 rounded-full bg-emerald-400/90 font-semibold text-neutral-950 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {t(lang, 'gateAudioYes')}
              </button>
              <button
                type="button"
                data-testid="pre-chat-hear-no"
                disabled={!hearReady}
                onClick={() => {
                  setHeard('no');
                  setSoundUi('help');
                }}
                className="ui-btn h-11 flex-1 rounded-full border border-white/25 bg-white/10 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45"
              >
                {t(lang, 'gateAudioNo')}
              </button>
            </div>
          </div>

          {/* Reserved feedback slot — ok / help swap inside fixed min-height. */}
          <div className="mt-4 min-h-[9.5rem]">
            {soundUi === 'ok' && (
              <p
                data-testid="pre-chat-hear-ok"
                className="rounded-2xl border border-emerald-300/35 bg-emerald-400/10 p-3 text-sm text-emerald-50"
              >
                {t(lang, 'preChatHeardOk')}
              </p>
            )}
            {soundUi === 'help' && (
              <div
                data-testid="pre-chat-hear-help"
                className="space-y-3 rounded-2xl border border-amber-300/30 bg-amber-300/10 p-3 text-sm text-amber-50"
              >
                <p className="font-semibold">{t(lang, 'gateHelpTitle')}</p>
                <ul className="list-disc space-y-2 pl-5 text-amber-50/90">
                  <li>{t(lang, 'gateHelpSwitch')}</li>
                  <li>{t(lang, 'gateHelpVolume')}</li>
                  <li>{t(lang, 'gateHelpBluetooth')}</li>
                  <li>{t(lang, 'gateHelpTabMuted')}</li>
                </ul>
                <p className="text-xs text-amber-100/80">{t(lang, 'gateHelpNote')}</p>
                <GateSoundButton
                  data-testid="pre-chat-hear-retry"
                  playing={playing}
                  onPlay={() => void playSample()}
                  onStop={stopSample}
                  testLabel={t(lang, 'gateHelpRetry')}
                  stopLabel={t(lang, 'gateAudioStop')}
                  className="h-10"
                />
              </div>
            )}
          </div>
        </section>

        <p className="mt-4 min-h-4 text-xs text-white/45">
          {!speakerOk ? t(lang, 'setupSoundFailLead') : '\u00a0'}
        </p>

        {/* Build stamp, tappable to copy. The owner cannot read revision.txt,
            so this is how he tells us which bundle his phone is running. */}
        <div data-testid="pre-chat-revision" className="mt-2 flex justify-center">
          <LiveRevisionBadge className="text-[11px] text-white/35" lang={lang} />
        </div>

        {/* Next always stays enabled — soft gate never traps the user. */}
        <ImportantButton
          type="button"
          data-testid="pre-chat-enter-chat"
          aria-label={continueLabel}
          onClick={enter}
          icon="confirm"
          variant="confirm"
          size="lg"
          className="mt-6 h-12 w-full"
        >
          {continueLabel}
        </ImportantButton>
      </div>
    </main>
  );
}
