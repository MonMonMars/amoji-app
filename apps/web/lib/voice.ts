'use client';
import { forcePlaybackVolume, getPlaybackVolume } from './playback-volume';
// Emotional voice — ChatGPT-style prosody. Wire-now free chain (tts-chain.ts):
// gtts → synth → edge — Google Translate MP3 first (plain HTTPS; survives blocked
// sockets and the iOS silent switch), then speechSynthesis with matched platform
// voices, then Edge neural last (SSML pitch/rate/volume per emotion when it works).
// voice-capability marks Edge dead-by-default (read-aloud 403s with the published
// client token); it stays on the chain only as a rare upside. Handoff target
// architecture (not wired): edge-relay → synth → gtts — full spec is off-repo.
// Yue may add canto-tts-nano when that runtime is bundled (it is not, so skipped).
// Google Cloud, Azure, and Polly are not called. OpenAI speech runs only when the
// user has saved a key.
// r2026-10-04.64: emotional range widened — every NEURAL_PROSODY mood now swings
// further (sadder sinks slower/softer, joy rings brighter/quicker, anger bites
// harder) and any felt emotion also widens the per-clause contour ×1.12, so her
// voice audibly reacts to what she's feeling instead of hovering near neutral.
// r2026-10-03.40: sing() — she can really sing: each clause becomes one note
// of the SONG_MELODY contour, legato and slightly slower, joy underneath.
// r2026-10-04.52: flagship nine (kizuna/alicia/ember/mei/atlas/sky/yuki/hina/
// mio) get gender-correct personality-tuned matrices; tifa/aerith retire.
// r2026-10-04.75: voice diagnostics — iOS gesture unlock, per-utterance error
// reporting (`amoji:voice-blocked` on window) and a testVoice() self-test so a
// silent-device report becomes a one-tap check in Settings.
// r2026-10-04.85: voice hardening — the gesture unlock now also primes a real
// (silent) HTMLMediaElement, because iOS gates blob <audio> behind an actual
// media play and an unlocked WebAudio context doesn't count; and synthSpeak
// defers utterances a beat after cancel() on iOS, dodging the Safari
// speechSynthesis deadlock that was silently swallowing every spoken line.
// r2026-10-04.89: she went COMPLETELY silent on Simon's iPhone — the Edge
// socket is blocked on his network AND the hardware silent switch mutes
// speechSynthesis, so both tiers were mute at once. New mid tier: Google TTS
// served as chained <audio> chunks (media playback ignores the silent switch
// and needs no WebSocket), giving Edge → Google TTS → browser voice, in that
// order, and a near-guarantee that every reply is heard.
// r2026-10-05.97: voice chain hardening — (a) speak() itself now runs the
// gesture unlock (a reply can be the first sound after page load, before any
// window listener ever fired, and autoplay policy used to mute exactly that);
// (b) the synth pump defers 120ms on ALL platforms — the same-tick cancel-drop
// was never iOS-only, Chrome/Android swallow it too — and a one-shot watchdog
// re-pumps if the engine silently dropped the queue; (c) the pump also calls
// speechSynthesis.resume() (Android leaves the engine suspended after a
// cancel more often than not).
// r2026-10-05.99: ROOT CAUSE of the total iPhone silence — the clause
// splitters in voice.ts / edge-tts.ts / gtts.ts all used regex lookbehind
// `(?<=…)`, a hard SyntaxError on WebKit before Safari 16.4 (iOS 16.4): on
// those devices the error killed the voice path before a single tier could
// run, so r97's unlock/defer/watchdog never executed. All three now use a
// manual char scanner. Secondary kills fixed at the same time: (a) the r97
// unlock set `audioUnlocked` even when speak() called it OUTSIDE a gesture,
// so the first real tap's one-shot handler returned early and the
// silent-media prime never ran inside a gesture — replaced by two latches
// (ctxPrimed / mediaPrimed) and the prime now retries until a media element
// actually plays; (b) gtts chunks had no stall watchdog, so one wedged
// Safari media request silenced the mid tier forever (tier 3 never ran —
// fixed in gtts.ts); (c) a new per-tier status bus (`amoji:voice-status`)
// plus testVoiceChain() make every tier's fate visible on the status plate
// and in Settings, and every tier promise is built inside try/catch so a
// synchronous throw degrades into normal fallthrough instead of escaping.
// r2026-10-05.100: completion-gated speak guarantee — the r97 streaming skip
// in ChatPanel asked "did we TRY to speak the first sentence?", so a
// silently-failed attempt (every tier muted on the iPhone) still suppressed
// the guaranteed full-reply speak: a voice chain can be perfect and still
// produce total silence if nothing is allowed to call it. Now the ONLY proof
// that a line was heard is a tier's audio-START callback (neural onPlaying /
// synth onstart) landing after the attempt — voiceStartedSince() exposes it,
// and speak() logs every attempt (length + chain) and pings the
// `amoji:voice-status` bus on the attempt itself, so the status dot moves
// the moment she TRIED to talk, not only when a tier finishes.
// r2026-10-05.102: voice/SFX disentangle — speak() now holds the movement
// foley (sfxVoiceHold, lib/sfx.ts) for one speak window, so a failed speak
// attempt can no longer ring taichi chimes / twinkle pings / cricket ticks
// over the silence (Simon's "bell + typing sounds" report); any tier's
// audio-START releases the hold instantly. Also: speechSynthesis gets its
// own gesture prime (primeSynthInGesture) — iOS gates the synth engine
// separately from WebAudio and media elements, and a zero-volume utterance
// spoken inside the first tap is what flips it to 'allowed' on devices where
// the hardware silent switch is OFF yet every synth call was still dropped.
// r2026-10-05.104: the four remote community cast members (aera/dhahlia/
// onyx/velara) get gender-correct matrices of their own — aera soft-dreamy,
// dhahlia bright-floral, onyx low-male, velara calm-navigator.
import type { Lang } from './prefs';
import { characterVoiceGender } from './voice-gender';
import {
  createDefaultAudioContext,
  ensureCompanionPlaybackRoute,
  resumeSharedAudioOutput,
  micCommsRoutingLatchActive,
  pinDefaultOutputAsync,
  primeDefaultSpeakerBeforeSynth,
} from './audio-output';
import {
  initAudioTabVisibility,
  registerTabVisibilityHooks,
  shouldSuppressVisibilityAudioBurst,
} from './audio-tab-visibility';
import { isMasterMuted, subscribeMasterMute } from './master-mute';
import { noteSilenceProven, noteSoundObserved } from './pre-chat-audio';
import { breathCutIndex, clampBrowserProsody, clampLaughDelivery, cleanForSpeech, isSpeakableText, prepareSpokenLead, speechLocale, stripLaughTokens, stripVoicedGlyphs } from './speak-text';
import { analyzeText } from '@amoji/emotion-core';
import { applyContentMood } from './companion';
import { pokeSpeechLine } from './poke-speech';
import {
  edgeProsodyForTier,
  edgeVoiceIdForTier,
  isFemaleNeuralVoice,
  isMaleNeuralVoice,
  selectBrowserVoice,
  synthNameList,
  synthVoicePool,
} from './voice-catalog';
import { loadingFillerKind, recordedLaughClip, recordedPokeClip } from './voice-clips';
import { LineQueue, speechLeadDiverged, speechRemainder, speechTailAfterLead } from './speech-queue';
import { splitSpeechSentences } from './speech-sentences';
import { replySpeechLang } from './reply-speech-lang';
import { emotionClipPath } from './emotion-clip-picks';
import { burstSkipsTts, clipFile, clipLibraryFile, emotionClipKind, greetingText, nextCardGreetPhrase, nextGreetingKind, type BurstClipKind, type ClipFolder, type VoiceClipGender } from './voice-clips';
import { chooseEmotionExpression, noteEmotionExpression } from './emotion-express';
import { playVoiceClip, playVoiceClipOverlay, stopVoiceClip, stopVoiceClipOverlay } from './play-voice-clip';
import { waitingClipForSpokenLine } from './waiting-clips';
export { speechLeadDiverged, speechRemainder, speechTailAfterLead };
import { edgeCastVoice } from './edge-cast';
import { pauseEdgeForTabHide, resumeEdgeForTabShow, speakEdge, stopEdge, getTtsProxy, edgeEndpointsDead, resetEdgeHealth } from './edge-tts';
import { pauseAfterClause, pauseGttsForTabHide, resumeGttsForTabShow, splitClauses, stopGtts, speakGtts } from './gtts';
import { hasNewsSpeechPacing, newsInterSentencePauseMs } from './news-speech-pace';
import { cardGreetGate } from './card-greet';
import { chatSpeechGateOpen } from './chat-speech-gate';
import { gttsCharacterPitchBias } from './gtts-timbre';
import { effectiveVoiceChoiceId, voicePickFor } from './voice-picks';
import { osVoicePinFor, saveOsVoicePin } from './os-voice-picks';
import { resolveOsPin, resolvePinnedVoice } from './os-voice-resolve';
import {
  deliveryGenderForChoice,
  edgeRelayAvailable,
  edgeVoiceIdForChoice,
  isVoiceLocale,
  pitchTierForChoice,
  tlForChoice,
  voiceChoiceById,
} from './voice-capability';
import { createAuditionClaim } from './audition-claim';
import { pokeProsodyFor } from './male-poke-voice';
import { cantoNanoAvailable, speakCantoNano } from './canto-nano';
import { auditionRoute } from './voice-audition';
import { formatVoiceChain, freeVoiceHops } from './tts-chain';
import { emotionClipMatchesVoice, hopsForVoiceLock, pinVoiceTier, pinnedVoiceTier, resetVoiceLockForTests, resolveVoiceLockIdentity, waitingClipMatchesVoice } from './voice-lock';
import { buttonCannotUseGtts, gttsSpeakerIsShared } from './tts-button-registry';
import { chatMaleEdgeVoiceId, currentDeviceVoices, maleVoiceRoute } from './male-voice-route';
import { currentPlatform, planSynthFallbackForChoice } from './voice-synth-plan';
import { synthProsodyForChoice } from './voice-speaker-prosody';
import { stopThinkingSound } from './thinking-sound';
import {
  createWaitingPhase,
  type WaitingPhaseController,
  type WaitingSpeakContext,
  type WaitingExternalStop,
  type WaitingAction,
} from './waiting-phase';
import { sanitizeWaitingLlmLine } from './waiting-llm';
import { primeAudioUnlockInGesture, noteAudioPlayed, audioUnlockState } from './audio-unlock';
import { shouldRaiseReplayNotice } from './replay-notice';
import { isAppleTouchDevice } from './apple-touch';
import { runEarlyAudioPreload } from './early-audio-preload';
// r2026-10-05.112: tier 0 — OpenAI gpt-4o-mini-tts (ChatGPT-style emotional
// voice via natural-language instructions). Sits AHEAD of the free chain;
// any failure (no key, CORS, network) falls through silently to edge-tts.
// r2026-10-06.131: the free chain itself now acts, too — edge-tts sends an
// mstts:express-as emotion style (cheerful/sad/angry/tender/terrified/shy…)
// resolved from the dominant emotion per voice, so even without a key her
// voice emotes instead of only pitching; plus an optional HTTP proxy
// (setTtsProxy) carries the SSML over https for wss-blocked networks.
import { speakOpenAi, stopOpenAi, openAiVoiceReady } from './openai-tts';
// r102: sfx.ts imports only a TYPE from moves (erased at compile), so there
// is no runtime cycle here.
import { resumeSfxContext, sfxEnabled, sfxVoiceHold, sfxVoiceRelease } from './sfx';
import { dominant, pickInterjection } from './fillers';
import { emotionIntensityScale, emotionProsody } from './emotion-prosody';
import { SONG_MELODY } from './songs';
import { endLipSync, finishLipSync, holdLipSync, isSpeaking, noteSpeechStarted, notifySpeaking, setMouthSuppressed } from './speech';
import { clearSpeechCaption, dispatchSpeechCaption, muteSpeechCaption, openingCaptionClause, rollCaptionsForLine } from './speech-caption';
import { duckLibraryBed, endPerformanceMusic, isLibraryClipAudible } from './music';
import { clearMove, clearPerfMotionProfile, setThinkingPose } from './companion';
import { companionPlaybackSession, duckExternalAudioForCompanion } from './voice-chat-focus';

// ---- r2026-10-05.99: media-gate latches -------------------------------------
// ctxPrimed runs once (an AudioContext resume is global and idempotent).
// mediaPrimed only sticks when a media element actually PLAYED — r97 set
// audioUnlocked=true even when speak() called unlockAudio() outside any
// gesture, so the first real tap's {once:true} handler returned early and
// the silent-media prime never ran inside a gesture; every later blob
// <audio> stayed gated. Now unlockAudio() retries the silent prime on every
// call until one genuinely plays, and any voice tier that gets real media
// playback marks the gate open too.
let ctxPrimed = false;
let mediaPrimed = false;

/** Bumped on every card greet / voice-preview tap so async salvage cannot cross-talk. */
let cardAuditionGeneration = 0;
/** Vitest only — async card-audition callbacks share one module latch. */
export function resetCardAuditionGenerationForTests(): void {
  cardAuditionGeneration = 0;
}

/** r99: any tier that achieves real media playback marks the iOS media gate open. */
function markMediaPrimed(): void {
  mediaPrimed = true;
}

// ---- r2026-10-05.111: gesture-gate auto-replay --------------------------------
// Desktop Chrome (130+) gates speechSynthesis AND media playback on user
// activation; the transient half of that activation expires ~5s after a click.
// The PC diagnosis (voice-debug + the live status bus) showed the whole chain
// dying with 'not-allowed' when a reply lands after the activation window —
// every tier tried, every tier muted, the line lost forever. Fix: when a tier
// reports a gesture-gate failure, stash the line and re-speak it on the NEXT
// real pointerdown (a guaranteed-fresh gesture). One replay, 45s freshness,
// newer lines take priority naturally (lastSpeak is overwritten per speak()).
let lastSpeak: {
  text: string; characterId: string; lang: Lang;
  emotionHints?: Record<string, number>;
  leadOverride?: VocalLead;
  intensity: number;
  /** Story / fairy-tale only — slightly slower pace. Casual talk stays 0. */
  rateBias: number;
  /** Recovery 2026-12-14: replay must stay contour-free too, or a male poke replays lifted. */
  neutralPitch?: boolean;
  /** Voice of the utterance this line belongs to (replay must not re-pick). */
  voicePin: string | null;
  /** J-214: reply path may lead with a recorded emotion-express burst. */
  emotionExpress?: boolean;
  at: number;
} | null = null;
let replayArmed = false;

function armGestureReplay(reason: string): void {
  if (!lastSpeak) return;
  replayArmed = true;
  try { console.log(`[amoji voice] gesture-gated (${reason}) — will replay last line on next tap`); } catch { /* ignore */ }
  reportVoiceStatus('attempt', false, `muted by browser autoplay gate (${reason}) — tap anywhere to replay`);
}

/**
 * J-102 — ask, from OUTSIDE this module, for the same one-tap fix.
 *
 * `lib/audio-unlock.ts` records a refused `play()` as the speaker being
 * blocked. That used to be painted as its own amber banner (「要撳一下先有聲」),
 * a second panel claiming the room's one audio-attention slot. The fix it
 * offered was always "tap anywhere", which is exactly what `armGestureReplay`
 * already does — so the room calls this instead, the small `replayHint` chip
 * appears immediately, and the tap that clears it also replays her line.
 *
 * Harmless when there is nothing to replay (`lastSpeak` null): no chip, no
 * promise, no state.
 */
export function armReplayForGesture(reason: string): void {
  armGestureReplay(reason);
}

// ---- r119: universal no-audio watchdog + tap-to-replay hint ------------------
// r111 caught tiers that REPORT a gesture-gate error, but silence can also
// arrive with no error at all: play() resolves yet nothing sounds, a socket
// hangs forever, an <audio> stalls mid-load. The only proof of sound is a
// tier's audio-START callback, so 8s after any speak attempt whose line is
// still the freshest, if no tier started audio we arm the gesture-gate replay
// AND raise the visible 'amoji:voice-replay-hint' chip (StatusPlate alone is
// too quiet — Master Simon repeatedly reported "no voice" while every
// diagnostic said the chain was fine). The replay handler double-checks
// voiceStartedSince before re-speaking, so a slow fetch that eventually
// starts can never be duplicated by the tap.
let watchdogTimer: ReturnType<typeof setTimeout> | null = null;
/**
 * J-215: increment on every deliberate stop/cut. A line that is stopped before
 * its first audio-START is NOT silent — it was cancelled — so its watchdog must
 * never paint the tap-to-replay chip over the live mic. The counter survives
 * across attempts; each attempt captures its own value in `armNoAudioWatchdog`.
 */
let speechStopSeq = 0;

function cancelNoAudioWatchdog(): void {
  if (!watchdogTimer) return;
  clearTimeout(watchdogTimer);
  watchdogTimer = null;
}

/** Deliberate cut: retire the pending no-audio alarm and the visible chip. */
function noteSpeechStopped(): void {
  speechStopSeq += 1;
  cancelNoAudioWatchdog();
}

function armNoAudioWatchdog(attemptAt: number, stopSeqAtAttempt: number): void {
  if (watchdogTimer) clearTimeout(watchdogTimer);
  watchdogTimer = setTimeout(() => {
    watchdogTimer = null;
    const mayAccuse = shouldRaiseReplayNotice({
      audioStartedSinceAttempt: voiceStartedSince(attemptAt),
      lineStillCurrent: !!lastSpeak && lastSpeak.at === attemptAt,
      stopSeqAtAttempt,
      stopSeqNow: speechStopSeq,
      documentHidden: typeof document !== 'undefined' && document.hidden === true,
    });
    if (!mayAccuse) return;                                   // spoke, newer line, or deliberately cut
    noteSilenceProven();       // J-100: a line was attempted and nothing sounded
    armGestureReplay('no-audio watchdog');
    try {
      window.dispatchEvent(new CustomEvent('amoji:voice-replay-hint', { detail: { armed: true } }));
    } catch { /* ignore */ }
  }, 8000);
}

export function dismissReplayHint(): void {
  try {
    window.dispatchEvent(new CustomEvent('amoji:voice-replay-hint', { detail: { armed: false } }));
  } catch { /* ignore */ }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => {
    if (shouldSuppressVisibilityAudioBurst()) return;
    if (!replayArmed || !lastSpeak) return;
    replayArmed = false;
    dismissReplayHint();
    if (Date.now() - lastSpeak.at > 45_000) return; // stale — let it go
    if (voiceStartedSince(lastSpeak.at)) return;     // r119: already audible — no duplicate
    speak(
      lastSpeak.text,
      lastSpeak.characterId,
      lastSpeak.lang,
      lastSpeak.emotionHints,
      lastSpeak.leadOverride,
      lastSpeak.intensity,
      lastSpeak.rateBias,
      {
        utterance: speechUtteranceFor(lastSpeak.lang, lastSpeak.voicePin),
        // Recovery 2026-12-14: the replay is the same line, so it must not gain the contour
        // the original deliberately suppressed.
        ...(lastSpeak.neutralPitch ? { neutralPitch: true } : {}),
        ...(lastSpeak.emotionExpress ? { emotionExpress: true } : {}),
      },
    );
  }, { passive: true });
}

// ---- r2026-10-05.100: completion-gated speak guarantee ----------------------
// The only proof that a line was actually HEARD is a tier's audio-START
// callback (neural onPlaying / synth onstart) firing AFTER the speak
// attempt. Everything else — a resolved promise, a queued utterance, a
// "finished" report — can still end in silence (iOS media gate, hardware
// silent switch, dead socket). So voiceStartedAt is written ONLY by those
// start callbacks, and callers gate their "already spoken" skips on it: a
// silently-failed attempt must never suppress the fallback speak.
let voiceStartedAt = 0;
/**
 * Monotonic count of audio-START callbacks. A timestamp is not enough to decide
 * whether ONE line was heard: two callbacks inside the same millisecond (or a
 * fake/frozen clock) make `voiceStartedSince` true for a line that never
 * sounded, which is how a silent line kept the serial speaker latched. The
 * silent-line watchdog compares this counter instead.
 */
let voiceStartSeq = 0;
function markVoiceStarted(): void {
  voiceStartedAt = Date.now();
  voiceStartSeq += 1;
  markMediaPrimed(); // real audio starting also proves the iOS media gate open
  sfxVoiceRelease(); // r102: a tier is audibly speaking — let the foley back in
  dismissReplayHint(); // r119: she IS audible — the tap-to-replay chip retires
  // J-092: an audible start DISPROVES the "sound not confirmed" in-room notice.
  // Promote 'off' → 'ready' so the banner retires the moment he hears her. This
  // is the single audio-START choke point (gtts/edge/clip/synth all land here),
  // never a mount or an optimistic guess — and it is a no-op on 'gate'/'boot'.
  noteSoundObserved();
  // J-093: the same evidence retires the iPhone speaker gate. Without this the
  // "speaker needs a tap" latch stayed up while her voice was audibly working;
  // only the gate's own tap could clear it. `blocked` → `unlocked` on a real
  // playback start, never on mount.
  noteAudioPlayed();
}
/** r100: true only when some tier's audio actually STARTED at/after `since`. */
export function voiceStartedSince(since: number): boolean {
  return voiceStartedAt >= since;
}

/**
 * r2026-10-04.85 — 0.15s of generated silence, played once inside the first
 * user gesture: iOS Safari unlocks programmatic <audio> playback only after a
 * media element has actually played during a gesture (an unlocked WebAudio
 * context doesn't count), so without this her neural voice can be fetched
 * yet never sounded.
 */
function playSilentUnblock(): void {
  const sr = 22050;
  const frames = Math.floor(sr * 0.15);
  const buf = new ArrayBuffer(44 + frames * 2);
  const v = new DataView(buf);
  const wstr = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  wstr(0, 'RIFF');
  v.setUint32(4, 36 + frames * 2, true);
  wstr(8, 'WAVE');
  wstr(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true); // 16-bit
  wstr(36, 'data');
  v.setUint32(40, frames * 2, true);
  const url = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  const a = new Audio(url);
  // DO NOT reintroduce audible insurance / robot unlock clips — owner
  // regression many times (card greet double-voice). Autoplay unlock must be
  // silent: volume 0 + empty PCM buffer only. Never a voiced gesture clip.
  a.volume = 0;
  const cleanup = () => URL.revokeObjectURL(url);
  a.onended = cleanup;
  a.onerror = cleanup;
  // r99: the prime only counts once playback genuinely began — a rejected
  // play() (no gesture yet) leaves the latch open for the next attempt.
  // Play first (gesture-safe); pin only on reject-retry — setSinkId before
  // play raced unlock and left later non-Yue TTS mute.
  void a.play().then(() => { mediaPrimed = true; }).catch(() => {
    void pinDefaultOutputAsync(a)
      .then(() => a.play())
      .then(() => { mediaPrimed = true; })
      .catch(cleanup);
  });
}

// ---- r2026-10-04.75: iOS audio unlock ---------------------------------------
// iOS mutes ALL web audio while the hardware silent switch is on (nothing code
// can do — the settings hint says so), but it ALSO silently drops the very
// first audio if no user gesture has happened yet. Resume speechSynthesis and
// prime an AudioContext on the first tap/keypress anywhere so the greeting and
// every later reply are allowed to sound.
function unlockAudio(force = false): void {
  if (!force && shouldSuppressVisibilityAudioBurst()) return;
  // J-194: on iPhone the entry/chat gesture already unlocked the speaker
  // (audio-unlock.ts owns that state). Re-running WebAudio + speechSynthesis +
  // dummy-media priming inside every poke only adds main-thread audio work
  // ahead of the impact. Re-run it whenever the state honestly says a new
  // gesture is needed (cold tab, backgrounded, or refused).
  if (!force && isAppleTouchDevice()) {
    const unlock = audioUnlockState();
    if (unlock.phase === 'unlocked' && !unlock.needsGesture) return;
  }
  // t719: unmute must re-kick engines even when ctxPrimed/mediaPrimed latched
  // after the first gesture — otherwise resumeVoiceEngines() is a silent no-op.
  if (!ctxPrimed || force) {
    ctxPrimed = true;
    try { if (typeof speechSynthesis !== 'undefined') speechSynthesis.resume(); } catch { /* ignore */ }
    try {
      if (typeof window !== 'undefined') {
        const ctx = createDefaultAudioContext();
        if (ctx) {
        // a single zero-length buffer is enough to take the context out of
        // "suspended" on iOS without making any audible noise
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
        void ctx.resume?.();
        }
      }
    } catch { /* ignore */ }
  } else {
    // Already primed: still resume synth + any suspended default context.
    try { if (typeof speechSynthesis !== 'undefined') speechSynthesis.resume(); } catch { /* ignore */ }
    try {
      const ctx = createDefaultAudioContext();
      if (ctx && ctx.state === 'suspended') void ctx.resume?.();
    } catch { /* ignore */ }
  }
  // r85: WebAudio unlock alone does NOT un-gate HTMLMediaElement playback on
  // iOS — the neural path speaks through `new Audio(blobUrl)`, so prime a
  // real (silent) media element inside this gesture too. r99: retry until a
  // play() actually resolves (see the latches above).
  // t719 force: re-run silent media unblock even when mediaPrimed (Chrome may
  // leave HTMLAudio paused after master-mute pause-all).
  if (!mediaPrimed || force) {
    try { playSilentUnblock(); } catch { /* ignore */ }
  }
}

/**
 * Select-board card greet / voice preview: resume engines without a second
 * silent `play()` in the same tap as gesture-bound speakGtts. unlockAudio(true)
 * always re-ran playSilentUnblock and raced the card MP3 tier (#519).
 */
export function unlockAudioForCardAudition(): void {
  unlockAudio(!mediaPrimed);
}

// ---- r102: speechSynthesis gesture prime ------------------------------------
// iOS keeps the speechSynthesis ENGINE itself gated until a user gesture
// performs a speak() — WebAudio unlock and media priming don't count for the
// synth path. A short space inside the first tap flips the gate. Its volume
// stays at the dialogue level: a cancelled volume-0 utterance mutes the next
// line on Safari. synthPrimed latches so it only runs once.
let synthPrimed = false;
/** Bumped on every new line and on stop so a poke lead cannot outlive itself. */
let synthGeneration = 0;
export function primeSynthInGesture(force = false): void {
  if (typeof speechSynthesis === 'undefined') return;
  // Sticky latch avoids re-queuing a blip on every poke/keydown (Chrome kept
  // a cancelled rate for the next real line). force=true after stopSpeaking()
  // so iOS gets a fresh in-gesture speak — cancel() clears the prior unlock
  // but used to leave synthPrimed true and skip the re-prime.
  if (synthPrimed && !force) return;
  synthPrimed = true;
  try {
    speechSynthesis.resume();
    const u = new SpeechSynthesisUtterance(' ');
    // Volume 0 sticks on Safari after cancel() and mutes the real line.
    u.volume = Math.max(0.2, getPlaybackVolume());
    u.pitch = 1;
    u.rate = 1;
    u.lang = 'en-US';
    u.onerror = (e) => {
      const err = (e as SpeechSynthesisErrorEvent).error;
      if (err !== 'interrupted' && err !== 'canceled') synthPrimed = false;
    };
    speechSynthesis.speak(u);
  } catch {
    synthPrimed = false;
  }
}

if (typeof window !== 'undefined') {
  for (const ev of ['pointerdown', 'keydown', 'touchstart'] as const) {
    window.addEventListener(ev, () => unlockAudio(), { once: true, passive: true });
    // r102: synth engine priming rides every gesture too — cheap and idempotent.
    // Must stay a no-arg wrapper: the listener's Event would land in `force`
    // (always truthy) and re-queue a blip on every keystroke, interrupting
    // the line that is speaking.
    window.addEventListener(ev, () => primeSynthInGesture(), { passive: true });
  }
}

/** r2026-10-04.75: fired on `window` whenever an utterance fails to start. */
function reportVoiceBlocked(source: 'synth' | 'edge'): void {
  try {
    window.dispatchEvent(new CustomEvent('amoji:voice-blocked', { detail: { source } }));
  } catch { /* ignore */ }
}

// ---- r2026-10-05.99: per-tier status bus ------------------------------------
// Every tier reports its fate here: console + a window CustomEvent the status
// plate renders as a dot and the Settings test consumes. This is what turns
// "she's silent, why?" into an answer. r100: 'attempt' events mark the
// speak() choke point itself, so the dot responds on the attempt, not only
// on tier completion.
// r2026-10-05.112: 'openai' leads the chain (paid emotional tier, optional).
export type VoiceTier = 'openai' | 'edge' | 'gtts' | 'synth' | 'canto-nano' | 'attempt';

export interface VoiceTierResult {
  tier: VoiceTier;
  ok: boolean;
  detail: string;
}

export const VOICE_TIER_LABEL: Record<VoiceTier, string> = {
  openai: 'chatgpt-voice',
  edge: 'edge-tts',
  gtts: 'google-tts',
  synth: 'browser',
  'canto-nano': 'canto-tts-nano',
  attempt: 'speak',
};

export function reportVoiceStatus(tier: VoiceTier, ok: boolean, detail: string): void {
  try {
    window.dispatchEvent(new CustomEvent('amoji:voice-status', {
      detail: { tier, ok, detail } as VoiceTierResult,
    }));
  } catch { /* ignore */ }
}

export interface VoiceChoice {
  /** BCP-47 tag to match against speechSynthesis voices */
  lang: string;
  /** preferred voice names, in priority order; substring match, case-insensitive */
  names: string[];
  basePitch: number;
  baseRate: number;
}

// Names vary by platform: Apple ships Sin-ji (Cantonese female) and, on the
// devices that list it, Sin-ju (male); Windows/Android ship Microsoft/Google
// variants (Tracy / Danny / Google 粤語).
//
// ---- Cantonese (yue) voice policy — owner decision 2026-11-22 --------------
// Pixel limited the Edge neural pool to the three real Cantonese voices. On
// 2026-12-01 the second female was dropped (Google returns byte-identical
// audio for `yue` and `yue-HK`), but that is the gTTS fallback only — on
// 2026-12-02 HiuGaai came back as the distinct neural speaker it always was,
// because dropping it left the picker with one female:
//   WanLung  (zh-HK-WanLungNeural)  male   — the only Cantonese male
//   HiuMaan  (zh-HK-HiuMaanNeural)  female — calmer register
//   HiuGaai  (zh-HK-HiuGaaiNeural)  female — brighter register
// No fourth vendor and no paid TTS API (Doubao / Volcano / Speechify declined;
// they are proprietary and cannot be licensed here anyway). Every yue list
// below therefore names its Edge voice FIRST, the Apple OS fallback SECOND
// (Sin-ji / Sin-ju), and the generic `Female` / `Male` token LAST so Windows
// Tracy / Danny and Android zh-HK still match. Personality variety now comes
// from basePitch / baseRate, not from a different speaker. zh-TW Mei-Jia stays
// as the no-zh-HK-device substitute and never outranks Sin-ji / Sin-ju.
// ---------------------------------------------------------------------------
// r2026-10-03.04: extended cast (cloud/kasumi/marin/ayane/hitomi)
// gets her/his own matrix — no more falling back to Juno's female voices.
// r2026-10-03.36: the registry six (robbie/mika/anchor/lydia/ruby/snowy) get
// gender-correct matrices of their own, tuned to each personality.
// r2026-10-04.42: Alan — gender-correct male matrix, easygoing warmth.
// r2026-10-04.52: the flagship nine — idols get bright young voices (Sin-ji /
// Xiaoxiao / Jenny), Atlas a real male matrix, every id gender-correct.
export const VOICE_MATRIX: Record<string, Partial<Record<Lang, VoiceChoice[]>>> = {
  // ---- flagship nine (r2026-10-04.52) ---------------------------------------
  // genki idol — brightest, quickest voice in the cast
  kizuna: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.12, baseRate: 1.08 },
      { lang: 'zh-TW', names: ['Mei-Jia', 'Female'], basePitch: 1.14, baseRate: 1.06 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaoxiao', 'Female'], basePitch: 1.13, baseRate: 1.06 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 1.1, baseRate: 1.06 },
    ],
    en: [
      { lang: 'en-US', names: ['Jenny', 'Samantha', 'Female'], basePitch: 1.14, baseRate: 1.08 },
    ],
  },
  // classic idol — polished, sweet, composed
  alicia: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.12, baseRate: 1.04 },
      { lang: 'zh-TW', names: ['Mei-Jia', 'Female'], basePitch: 1.1, baseRate: 1.04 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaoyi', 'Female'], basePitch: 1.09, baseRate: 1.04 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 1.08, baseRate: 1.04 },
    ],
    en: [
      { lang: 'en-US', names: ['Jenny', 'Female'], basePitch: 1.1, baseRate: 1.06 },
    ],
  },
  // fiery streamer — hot-blooded, fast chatter
  ember: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.1, baseRate: 1.06 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaorui', 'Female'], basePitch: 1.12, baseRate: 1.05 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 1.1, baseRate: 1.05 },
    ],
    en: [
      { lang: 'en-US', names: ['Jenny', 'Female'], basePitch: 1.13, baseRate: 1.07 },
    ],
  },
  // warm sweetheart — soft, gentle, close-mic
  mei: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.08, baseRate: 0.96 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaoyi', 'Female'], basePitch: 1.05, baseRate: 0.95 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 1.04, baseRate: 0.95 },
    ],
    en: [
      { lang: 'en-US', names: ['Zira', 'Ava', 'Female'], basePitch: 1.06, baseRate: 0.97 },
    ],
  },
  // silent guardian (male) — low, level, unhurried
  atlas: {
    yue: [
      { lang: 'zh-HK', names: ['WanLung', 'Sin-ju', 'Male'], basePitch: 0.9, baseRate: 0.96 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Yunxi', 'Yunjian', 'Male'], basePitch: 0.9, baseRate: 0.96 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Keita', 'Male'], basePitch: 0.92, baseRate: 0.96 },
    ],
    en: [
      { lang: 'en-US', names: ['Christopher', 'Guy', 'Male'], basePitch: 0.92, baseRate: 0.97 },
    ],
  },
  // laid-back fashionista — cool, level, effortless
  sky: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.0, baseRate: 0.98 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaohan', 'Female'], basePitch: 1.0, baseRate: 0.98 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 0.99, baseRate: 0.98 },
    ],
    en: [
      { lang: 'en-US', names: ['Aria', 'Female'], basePitch: 1.01, baseRate: 0.99 },
    ],
  },
  // sunny sportswoman — bright, crisp, energetic
  yuki: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.08, baseRate: 1.04 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaorui', 'Female'], basePitch: 1.1, baseRate: 1.04 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 1.08, baseRate: 1.04 },
    ],
    en: [
      { lang: 'en-US', names: ['Sara', 'Female'], basePitch: 1.1, baseRate: 1.06 },
    ],
  },
  // bookish poet — soft, slow, breathy
  hina: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.0, baseRate: 0.88 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaomo', 'Female'], basePitch: 1.0, baseRate: 0.88 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 0.99, baseRate: 0.88 },
    ],
    en: [
      { lang: 'en-US', names: ['Aria', 'Female'], basePitch: 1.01, baseRate: 0.89 },
    ],
  },
  // project-lead go-getter — level, clear, efficient
  mio: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 0.99, baseRate: 1.0 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaohan', 'Female'], basePitch: 0.99, baseRate: 1.0 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 0.98, baseRate: 1.0 },
    ],
    en: [
      { lang: 'en-US', names: ['Aria', 'Female'], basePitch: 1.0, baseRate: 1.01 },
    ],
  },
  juno: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.12, baseRate: 1.02 },
      { lang: 'zh-TW', names: ['Mei-Jia', 'Female'], basePitch: 1.1, baseRate: 1.0 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaoxiao', 'Tingting', 'Female'], basePitch: 1.08, baseRate: 0.98 },
      { lang: 'zh-TW', names: ['Mei-Jia', 'Female'], basePitch: 1.08, baseRate: 0.98 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Kyoko', 'Otoya', 'Female'], basePitch: 1.06, baseRate: 1.0 },
    ],
    en: [
      { lang: 'en-US', names: ['Samantha', 'Zira', 'Ava', 'Female'], basePitch: 1.1, baseRate: 1.02 },
      { lang: 'en-GB', names: ['Kate', 'Female'], basePitch: 1.1, baseRate: 1.0 },
    ],
  },
  nova: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 0.98, baseRate: 0.92 },
      { lang: 'zh-TW', names: ['Mei-Jia', 'Female'], basePitch: 0.98, baseRate: 0.92 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaoyi', 'Xiaoxiao', 'Female'], basePitch: 0.98, baseRate: 0.92 },
      { lang: 'zh-TW', names: ['Mei-Jia', 'Female'], basePitch: 0.98, baseRate: 0.92 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Lekha', 'Female'], basePitch: 0.98, baseRate: 0.92 },
    ],
    en: [
      { lang: 'en-US', names: ['Ava', 'Samantha', 'Female'], basePitch: 1.0, baseRate: 0.92 },
      { lang: 'en-GB', names: ['Kate', 'Female'], basePitch: 1.0, baseRate: 0.92 },
    ],
  },
  blaze: {
    yue: [
      { lang: 'zh-HK', names: ['WanLung', 'Sin-ju', 'Male'], basePitch: 0.92, baseRate: 1.04 },
      { lang: 'zh-TW', names: ['Male'], basePitch: 0.92, baseRate: 1.04 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Yunxi', 'Kangkang', 'Male'], basePitch: 0.92, baseRate: 1.04 },
      { lang: 'zh-TW', names: ['Male'], basePitch: 0.92, baseRate: 1.04 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Keita', 'Otoya', 'Male'], basePitch: 0.95, baseRate: 1.04 },
    ],
    en: [
      { lang: 'en-US', names: ['Guy', 'Daniel', 'Male'], basePitch: 0.95, baseRate: 1.04 },
      { lang: 'en-GB', names: ['Daniel', 'Male'], basePitch: 0.95, baseRate: 1.04 },
    ],
  },
  mochi: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.16, baseRate: 0.96 },
      { lang: 'zh-TW', names: ['Mei-Jia', 'Female'], basePitch: 1.16, baseRate: 0.96 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaoyi', 'Female'], basePitch: 1.16, baseRate: 0.95 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 1.14, baseRate: 0.95 },
    ],
    en: [
      { lang: 'en-US', names: ['Zira', 'Ava', 'Female'], basePitch: 1.16, baseRate: 0.96 },
    ],
  },
  kai: {
    yue: [
      { lang: 'zh-HK', names: ['WanLung', 'Sin-ju', 'Male'], basePitch: 0.9, baseRate: 0.97 },
      { lang: 'zh-TW', names: ['Male'], basePitch: 0.9, baseRate: 0.97 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Yunjian', 'Yunxi', 'Male'], basePitch: 0.9, baseRate: 0.97 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Keita', 'Male'], basePitch: 0.92, baseRate: 0.97 },
    ],
    en: [
      { lang: 'en-US', names: ['Guy', 'Daniel', 'Male'], basePitch: 0.92, baseRate: 0.97 },
      { lang: 'en-GB', names: ['Daniel', 'Male'], basePitch: 0.92, baseRate: 0.97 },
    ],
  },
  luna: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.02, baseRate: 0.86 },
      { lang: 'zh-TW', names: ['Mei-Jia', 'Female'], basePitch: 1.02, baseRate: 0.86 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaoyi', 'Female'], basePitch: 1.0, baseRate: 0.86 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 1.0, baseRate: 0.86 },
    ],
    en: [
      { lang: 'en-US', names: ['Ava', 'Female'], basePitch: 1.03, baseRate: 0.86 },
    ],
  },
  rin: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.1, baseRate: 1.08 },
      { lang: 'zh-TW', names: ['Mei-Jia', 'Female'], basePitch: 1.12, baseRate: 1.06 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaorui', 'Xiaoxiao', 'Female'], basePitch: 1.1, baseRate: 1.06 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Kyoko', 'Female'], basePitch: 1.08, baseRate: 1.06 },
    ],
    en: [
      { lang: 'en-US', names: ['Sara', 'Samantha', 'Female'], basePitch: 1.1, baseRate: 1.08 },
    ],
  },
  ren: {
    yue: [
      { lang: 'zh-HK', names: ['WanLung', 'Sin-ju', 'Male'], basePitch: 0.96, baseRate: 0.9 },
      { lang: 'zh-TW', names: ['Male'], basePitch: 0.96, baseRate: 0.9 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Yunjian', 'Yunxi', 'Male'], basePitch: 0.96, baseRate: 0.9 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Keita', 'Male'], basePitch: 0.98, baseRate: 0.9 },
    ],
    en: [
      { lang: 'en-US', names: ['Eric', 'Daniel', 'Male'], basePitch: 0.98, baseRate: 0.9 },
      { lang: 'en-GB', names: ['Daniel', 'Male'], basePitch: 0.98, baseRate: 0.9 },
    ],
  },
  // ---- extended cast (r2026-10-03.04): gender-correct, personality-tuned ----
  // cool mercenary — finally MALE: low, level, unhurried
  cloud: {
    yue: [
      { lang: 'zh-HK', names: ['WanLung', 'Sin-ju', 'Male'], basePitch: 0.88, baseRate: 0.95 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Yunxi', 'Yunjian', 'Male'], basePitch: 0.88, baseRate: 0.95 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Keita', 'Male'], basePitch: 0.9, baseRate: 0.95 },
    ],
    en: [
      { lang: 'en-US', names: ['Christopher', 'Guy', 'Male'], basePitch: 0.9, baseRate: 0.95 },
    ],
  },
  // graceful shinobi — composed, precise, quiet
  kasumi: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.04, baseRate: 0.9 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaohan', 'Female'], basePitch: 1.0, baseRate: 0.9 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 1.0, baseRate: 0.9 },
    ],
    en: [
      { lang: 'en-US', names: ['Aria', 'Female'], basePitch: 1.02, baseRate: 0.9 },
    ],
  },
  // bubbly gyaru — highest pitch, fastest chatter
  marin: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.14, baseRate: 1.06 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaoyi', 'Female'], basePitch: 1.15, baseRate: 1.06 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 1.13, baseRate: 1.06 },
    ],
    en: [
      { lang: 'en-US', names: ['Jenny', 'Female'], basePitch: 1.15, baseRate: 1.08 },
    ],
  },
  // cool kunoichi — level, a touch low, clipped
  ayane: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 0.96, baseRate: 0.98 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaohan', 'Female'], basePitch: 0.96, baseRate: 0.98 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 0.95, baseRate: 0.98 },
    ],
    en: [
      { lang: 'en-US', names: ['Aria', 'Female'], basePitch: 0.97, baseRate: 0.98 },
    ],
  },
  // earnest and wholesome — warm, clear, dependable
  hitomi: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.1, baseRate: 0.95 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaoxiao', 'Female'], basePitch: 1.07, baseRate: 0.95 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 1.06, baseRate: 0.95 },
    ],
    en: [
      { lang: 'en-US', names: ['Michelle', 'Female'], basePitch: 1.08, baseRate: 0.95 },
    ],
  },
  // ---- registry six (r2026-10-03.35/36): gender-correct, personality-tuned ----
  // big-brother energy — warm, level, quick to laugh
  robbie: {
    yue: [
      { lang: 'zh-HK', names: ['WanLung', 'Sin-ju', 'Male'], basePitch: 1.0, baseRate: 1.0 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Yunxi', 'Kangkang', 'Male'], basePitch: 1.0, baseRate: 1.0 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Keita', 'Male'], basePitch: 1.0, baseRate: 1.0 },
    ],
    en: [
      { lang: 'en-US', names: ['Guy', 'Daniel', 'Male'], basePitch: 1.0, baseRate: 1.0 },
    ],
  },
  // laid-back musician — smooth, a touch low, unhurried
  mika: {
    yue: [
      { lang: 'zh-HK', names: ['WanLung', 'Sin-ju', 'Male'], basePitch: 0.94, baseRate: 0.9 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Yunxi', 'Male'], basePitch: 0.94, baseRate: 0.9 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Keita', 'Male'], basePitch: 0.94, baseRate: 0.9 },
    ],
    en: [
      { lang: 'en-US', names: ['Daniel', 'Male'], basePitch: 0.94, baseRate: 0.9 },
    ],
  },
  // old sea captain — the lowest, slowest voice in the cast
  anchor: {
    yue: [
      { lang: 'zh-HK', names: ['WanLung', 'Sin-ju', 'Male'], basePitch: 0.86, baseRate: 0.88 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Yunjian', 'Male'], basePitch: 0.84, baseRate: 0.88 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Keita', 'Male'], basePitch: 0.86, baseRate: 0.88 },
    ],
    en: [
      { lang: 'en-US', names: ['Christopher', 'Male'], basePitch: 0.86, baseRate: 0.88 },
    ],
  },
  // elegant socialite — smooth, poised, cultured
  lydia: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.0, baseRate: 0.9 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaoxiao', 'Female'], basePitch: 1.0, baseRate: 0.9 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 0.99, baseRate: 0.9 },
    ],
    en: [
      { lang: 'en-US', names: ['Michelle', 'Female'], basePitch: 1.0, baseRate: 0.9 },
    ],
  },
  // bouncy bunny — the highest, fastest giggle in the cast
  ruby: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.16, baseRate: 1.08 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaoyi', 'Female'], basePitch: 1.17, baseRate: 1.08 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 1.15, baseRate: 1.08 },
    ],
    en: [
      { lang: 'en-US', names: ['Jenny', 'Female'], basePitch: 1.17, baseRate: 1.1 },
    ],
  },
  // winter fairy — soft, breathy, gentle
  snowy: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.12, baseRate: 0.88 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaoyi', 'Female'], basePitch: 1.09, baseRate: 0.88 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 1.08, baseRate: 0.88 },
    ],
    en: [
      { lang: 'en-US', names: ['Ava', 'Female'], basePitch: 1.1, baseRate: 0.88 },
    ],
  },
  // easygoing best mate — warm, level, quick to laugh (r2026-10-04.42)
  alan: {
    yue: [
      { lang: 'zh-HK', names: ['WanLung', 'Sin-ju', 'Male'], basePitch: 0.97, baseRate: 0.98 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Yunxi', 'Male'], basePitch: 0.97, baseRate: 0.98 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Keita', 'Male'], basePitch: 0.98, baseRate: 0.98 },
    ],
    en: [
      { lang: 'en-US', names: ['Guy', 'Daniel', 'Male'], basePitch: 0.98, baseRate: 0.98 },
    ],
  },
  // ---- remote community cast (r2026-10-05.104) ----------------------------
  // aera — soft-spoken dreamer, drifting delivery
  aera: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.06, baseRate: 0.9 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaoyi', 'Female'], basePitch: 1.03, baseRate: 0.9 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 1.02, baseRate: 0.9 },
    ],
    en: [
      { lang: 'en-US', names: ['Ava', 'Female'], basePitch: 1.04, baseRate: 0.9 },
    ],
  },
  // dhahlia — bright floral sprite, quick and sunny
  dhahlia: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.1, baseRate: 1.04 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaorui', 'Female'], basePitch: 1.12, baseRate: 1.05 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 1.1, baseRate: 1.05 },
    ],
    en: [
      { lang: 'en-US', names: ['Jenny', 'Female'], basePitch: 1.13, baseRate: 1.06 },
    ],
  },
  // onyx — quiet midnight guardian, the low male register
  onyx: {
    yue: [
      { lang: 'zh-HK', names: ['WanLung', 'Sin-ju', 'Male'], basePitch: 0.88, baseRate: 0.92 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Yunxi', 'Male'], basePitch: 0.88, baseRate: 0.92 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Keita', 'Male'], basePitch: 0.9, baseRate: 0.92 },
    ],
    en: [
      { lang: 'en-US', names: ['Christopher', 'Male'], basePitch: 0.9, baseRate: 0.93 },
    ],
  },
  // velara — serene star-mapper, level and unhurried
  velara: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.0, baseRate: 0.9 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaohan', 'Female'], basePitch: 1.0, baseRate: 0.9 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Nanami', 'Female'], basePitch: 0.99, baseRate: 0.9 },
    ],
    en: [
      { lang: 'en-US', names: ['Aria', 'Female'], basePitch: 1.01, baseRate: 0.9 },
    ],
  },
  // kitagawa — bright gyaru cosplayer, bubbly and quick (r110)
  kitagawa: {
    yue: [
      { lang: 'zh-HK', names: ['HiuMaan', 'Sin-ji', 'Female'], basePitch: 1.18, baseRate: 1.06 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Xiaoyi', 'Female'], basePitch: 1.16, baseRate: 1.05 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Momoka', 'Female'], basePitch: 1.15, baseRate: 1.05 },
    ],
    en: [
      { lang: 'en-US', names: ['Ana', 'Female'], basePitch: 1.14, baseRate: 1.06 },
    ],
  },
  // Want-list males. Their own male names — never a female-only matrix.
  'a24-hairsample-male': {
    yue: [
      { lang: 'zh-HK', names: ['WanLung', 'Sin-ju', 'Male'], basePitch: 0.92, baseRate: 0.98 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Yunjian', 'Yunxi', 'Kangkang', 'Male'], basePitch: 0.92, baseRate: 0.98 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Keita', 'Otoya', 'Male'], basePitch: 0.94, baseRate: 0.98 },
    ],
    en: [
      { lang: 'en-US', names: ['Guy', 'David', 'Male'], basePitch: 0.94, baseRate: 0.98 },
    ],
  },
  'a98-ethan': {
    yue: [
      { lang: 'zh-HK', names: ['WanLung', 'Sin-ju', 'Male'], basePitch: 0.98, baseRate: 1.0 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Yunxi', 'Yunjian', 'Kangkang', 'Male'], basePitch: 0.98, baseRate: 1.0 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Keita', 'Otoya', 'Male'], basePitch: 1.0, baseRate: 1.0 },
    ],
    en: [
      { lang: 'en-US', names: ['Guy', 'David', 'Mark', 'Male'], basePitch: 1.0, baseRate: 1.0 },
      { lang: 'en-GB', names: ['Ryan', 'Daniel', 'Male'], basePitch: 1.0, baseRate: 1.0 },
    ],
  },
  'a94-rita': {
    yue: [
      { lang: 'zh-HK', names: ['WanLung', 'Sin-ju', 'Male'], basePitch: 0.92, baseRate: 0.96 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Yunjian', 'Yunxi', 'Kangkang', 'Male'], basePitch: 0.92, baseRate: 0.96 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Keita', 'Otoya', 'Male'], basePitch: 0.94, baseRate: 0.97 },
    ],
    en: [
      { lang: 'en-US', names: ['Guy', 'Christopher', 'David', 'Male'], basePitch: 0.92, baseRate: 0.96 },
    ],
  },
  'a107-dm-office-casual': {
    yue: [
      { lang: 'zh-HK', names: ['WanLung', 'Sin-ju', 'Male'], basePitch: 0.9, baseRate: 0.95 },
    ],
    zh: [
      { lang: 'zh-CN', names: ['Yunjian', 'Yunxi', 'Kangkang', 'Male'], basePitch: 0.9, baseRate: 0.95 },
    ],
    ja: [
      { lang: 'ja-JP', names: ['Keita', 'Otoya', 'Male'], basePitch: 0.92, baseRate: 0.96 },
    ],
    en: [
      { lang: 'en-US', names: ['Guy', 'Christopher', 'David', 'Male'], basePitch: 0.9, baseRate: 0.95 },
    ],
  },
};

/** Emotion → prosody for the browser-TTS fallback path (multipliers). */
const EMOTION_PROSODY: Record<string, { pitch: number; rate: number; vol: number }> = {
  joy: { pitch: 1.2, rate: 1.15, vol: 1.0 },
  excitement: { pitch: 1.26, rate: 1.18, vol: 1.1 },
  love: { pitch: 1.1, rate: 0.88, vol: 0.95 },
  contentment: { pitch: 1.06, rate: 0.9, vol: 0.92 },
  relief: { pitch: 1.03, rate: 0.94, vol: 0.9 },
  sadness: { pitch: 0.78, rate: 0.85, vol: 0.8 },
  shame: { pitch: 0.82, rate: 0.84, vol: 0.78 },
  guilt: { pitch: 0.84, rate: 0.88, vol: 0.8 },
  boredom: { pitch: 0.92, rate: 0.88, vol: 0.82 },
  anger: { pitch: 0.88, rate: 1.1, vol: 1.15 },
  contempt: { pitch: 0.88, rate: 0.94, vol: 0.95 },
  disgust: { pitch: 0.86, rate: 1.0, vol: 1.0 },
  fear: { pitch: 1.18, rate: 1.14, vol: 0.92 },
  surprise: { pitch: 1.34, rate: 1.14, vol: 1.08 },
  embarrassment: { pitch: 1.1, rate: 0.94, vol: 0.9 },
  pride: { pitch: 1.12, rate: 0.98, vol: 1.04 },
  jealousy: { pitch: 0.92, rate: 0.94, vol: 0.9 },
  confusion: { pitch: 1.08, rate: 0.9, vol: 0.9 },
  neutral: { pitch: 1.0, rate: 1.0, vol: 1.0 },
};

/**
 * Emotion → SSML prosody for the neural path (deltas: rate/pitch fraction,
 * volume dB). r2026-10-04.64: every mood swings further from neutral — the
 * free Edge endpoint only supports prosody (no emotion tags), so range is
 * the only lever we have; the widened deltas stay inside what still sounds
 * human (edge voices distort fast past ±0.35 pitch).
 */
// NEURAL_PROSODY lives in emotion-prosody.ts (intensity-scaled via emotionProsody).

/**
 * The hint value used for a `neutralPitch` line (recovery, 2026-12-14). `dominant()` treats
 * anything ≤ 0.35 as neutral, and `emotionProsody('neutral', …)` is exactly
 * zero on pitch, rate and volume — so this is the value that means "no
 * contour", as opposed to "no hints" (which still lets the words decide).
 */
const NEUTRAL_HINT_FLOOR = 0.35;

/**
 * Per-character vocal expressiveness — how strongly the pitch contour and
 * emotion deltas swing. Bubbly characters warble more, calm ones stay level.
 */
const EXPRESSIVENESS: Record<string, number> = {
  mochi: 1.4,
  marin: 1.38,
  rin: 1.35,
  ember: 1.34,
  kizuna: 1.32,
  blaze: 1.3,
  alicia: 1.28,
  juno: 1.25,
  yuki: 1.15,
  luna: 1.2,
  robbie: 1.2,
  ruby: 1.18,
  snowy: 1.15,
  alan: 1.15,
  hitomi: 1.15,
  lydia: 1.05,
  mei: 1.05,
  mio: 1.0,
  atlas: 0.95,
  sky: 0.95,
  cloud: 0.95,
  kasumi: 0.95,
  kai: 0.95,
  hina: 0.9,
  mika: 0.9,
  ayane: 0.9,
  ren: 0.9,
  nova: 0.85,
  anchor: 0.85,
  // remote community cast (r2026-10-05.104)
  aera: 1.1, dhahlia: 1.3, onyx: 0.9, velara: 0.95,
  // kitagawa — bubbly gyaru, warbles plenty (r110)
  kitagawa: 1.36,
};

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

// ---- voice cache (speechSynthesis.getVoices() populates async on some browsers) ----
let cached: SpeechSynthesisVoice[] = [];
const refresh = () => { cached = typeof speechSynthesis !== 'undefined' ? speechSynthesis.getVoices() : []; };
if (typeof speechSynthesis !== 'undefined') {
  refresh();
  speechSynthesis.onvoiceschanged = refresh;
}

function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (Math.imul(h, 33) + id.charCodeAt(i)) >>> 0;
  return h;
}

function rotateNames(names: string[], by: number): string[] {
  if (names.length < 2) return names;
  const n = by % names.length;
  return names.slice(n).concat(names.slice(0, n));
}

function pickVoice(
  characterId: string,
  lang: Lang,
  genderOverride?: 'female' | 'male',
  /**
   * The tapped/pinned picker button. When present it owns the device-voice
   * choice: the button's position in its language+gender row selects a
   * DIFFERENT installed voice, never the first one. Without it (legacy calls,
   * singing) the character matrix still applies.
   */
  choiceId?: string,
): { voice: SpeechSynthesisVoice | null; pitch: number; rate: number } {
  refresh();
  const gender = genderOverride ?? characterVoiceGender(characterId);
  const color = edgeCastVoice(characterId, lang);
  // Same-language voices only. Borrowing the whole installed list (the old
  // `: cached` fallback) is what made a Mandarin/Japanese line come out of a
  // Cantonese or English speaker. Empty is honest: `bindSynthVoice` then sets
  // `lang` and lets the platform choose, and the locale matrix below may still
  // name a deliberate same-language substitute.
  const pool = synthVoicePool(cached, lang);
  // Browser synth: genderOverride selects a real male OS voice; pitch/pace sit
  // clearly below female — never a female voice only slowed a little.
  //
  // The Cantonese female pair owns a device-voice PROSODY FLOOR instead of the
  // generic female base. On a device with one installed Cantonese voice the
  // fallback plan below hands BOTH buttons that same speaker, and
  // `clampBrowserProsody()` (lib/speak-text.ts) squeezes every value into
  // 0.9–1.18 pitch / 0.92–1.12 rate — so without this floor the two buttons
  // rendered as one voice with one pitch and one rate (the owner's 2026-12-08
  // "they sound the same in safari and chrome"). The floor values are inside
  // that clamp window and pairwise distinct, so they survive it.
  const floor = synthProsodyForChoice(lang, choiceId);
  const pitchFloor = gender === 'male' ? 0.68 : 1.16;
  const rateFloor = gender === 'male' && lang === 'yue' ? 0.86 : gender === 'male' ? 0.88 : 1.02;
  const pitch = floor ? floor.pitch : pitchFloor + (color?.pitch ?? 0);
  const rate = floor ? floor.rate : rateFloor + (color?.rate ?? 0);
  // A pinned OS voice beats the matrix. The user chose that exact speaker in
  // Settings, so it must be what chat plays — otherwise the picker promises a
  // difference the chat does not have. A pin whose voice is gone (device swap,
  // removed language pack) resolves to null and the matrix below takes over,
  // so a stale pin degrades to a working voice instead of silence.
  const pinned = resolveOsPin(cached, osVoicePinFor(lang, gender));
  if (pinned) return { voice: pinned, pitch, rate };
  // A picker button has a device voice of its own. The plan assigns installed
  // voices in button order, so #1/#2/#3 are three speakers when the device has
  // three, not three labels over the first one. If this device has fewer
  // voices than buttons, the plan still names the shared voice here (audio
  // must not go silent) — the picker marks that button via the same plan.
  if (choiceId && isVoiceLocale(lang)) {
    const plan = planSynthFallbackForChoice(choiceId, lang, gender, {
      voices: cached,
      platform: currentPlatform(),
    });
    const planVoice = plan.voiceName
      ? pool.find((voice) => voice.name === plan.voiceName)
      : null;
    if (planVoice) return { voice: planVoice, pitch, rate };
  }
  const seed = choiceId ? `${characterId}|${choiceId}` : characterId;
  const preferred = rotateNames(synthNameList(lang, gender), hashId(seed));
  // Exact gender, then a matching-lang voice whose name does not say.
  // iPhone voices ("Nicky", "Ting-Ting") are unlabeled; requiring a gender
  // word rejected every one of them and Safari stayed silent.
  const hit = selectBrowserVoice(pool, gender, preferred, hashId(seed));
  if (hit) return { voice: hit, pitch, rate };
  const matrixFallback = gender === 'male' ? 'atlas' : 'juno';
  const choices = VOICE_MATRIX[characterId]?.[lang] ?? VOICE_MATRIX[matrixFallback]?.[lang] ?? [];
  for (const c of choices) {
    const scoped = cached.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(c.lang.toLowerCase()));
    const matrixHit = selectBrowserVoice(scoped, gender, c.names);
    // The Cantonese female PROSODY FLOOR outranks the matrix's per-character
    // base: the matrix has ONE yue entry per character, so both Cantonese
    // female buttons would otherwise leave here with the identical pair.
    if (matrixHit) {
      return {
        voice: matrixHit,
        pitch: floor?.pitch ?? c.basePitch,
        rate: floor?.rate ?? c.baseRate,
      };
    }
  }
  return { voice: null, pitch, rate };
}

const MUTE_KEY = 'amoji.voice.v1';
const NEURAL_KEY = 'amoji.neural.v1';

export function voiceEnabled(): boolean {
  try { return localStorage.getItem(MUTE_KEY) !== 'off'; } catch { return true; }
}

/** Voice replies on AND master mute off — use at speak choke points. */
export function voiceOutputAllowed(): boolean {
  return voiceEnabled() && !isMasterMuted();
}

/** Select/settings auditions: speak on tap even when Voice replies is off. */
export function selectAuditionAllowed(): boolean {
  return !isMasterMuted();
}
export function setVoiceEnabled(on: boolean): void {
  try { localStorage.setItem(MUTE_KEY, on ? 'on' : 'off'); } catch { /* ignore */ }
  if (!on) stopSpeaking();
}

/** Neural (edge-tts) voices on/off — default on, auto-falls back per-utterance. */
export function neuralEnabled(): boolean {
  try { return localStorage.getItem(NEURAL_KEY) !== 'off'; } catch { return true; }
}
export function setNeuralEnabled(on: boolean): void {
  try { localStorage.setItem(NEURAL_KEY, on ? 'on' : 'off'); } catch { /* ignore */ }
  if (!on) stopEdge();
}

let synthKeepAlive: ReturnType<typeof setInterval> | null = null;
let lipHold: ReturnType<typeof setInterval> | null = null;
let synthGapTimer: ReturnType<typeof setTimeout> | null = null;

function clearSynthKeepAlive(): void {
  if (synthKeepAlive) { clearInterval(synthKeepAlive); synthKeepAlive = null; }
}

function clearLipHold(): void {
  if (lipHold) { clearInterval(lipHold); lipHold = null; }
}

function clearSynthGap(): void {
  if (synthGapTimer) { clearTimeout(synthGapTimer); synthGapTimer = null; }
}

/**
 * Drop the browser queue. cancel() alone leaves Chrome paused and often
 * keeps the cancelled utterance's rate/pitch, so the next line squeaks.
 * Bumping the generation retires any chained pump still in flight.
 */
/** Halt only the browser speechSynthesis queue (leaves the MP3 tier alone). */
function haltBrowserSynth(): void {
  synthGeneration += 1;
  // cancel() kills any in-flight prime; clear the latch so the next tap can
  // force-reprime inside the user gesture (iPhone Safari gate).
  synthPrimed = false;
  clearSynthKeepAlive();
  clearLipHold();
  clearSynthGap();
  if (typeof speechSynthesis === 'undefined') return;
  try { speechSynthesis.cancel(); } catch { /* ignore */ }
  try { speechSynthesis.resume(); } catch { /* ignore */ }
}

/** Halt every speech engine. Used when a line is cut or replaced. */
function haltSynthQueue(): void {
  haltBrowserSynth();
  // The HTTP MP3 tier is a separate engine; halting "the current line" means it
  // too, or two voices talk over each other.
  try { stopGtts(); } catch { /* ignore */ }
}

interface SpeechJob {
  kind: 'speak' | 'sing' | 'clip';
  text: string;
  /**
   * Full line this job came from, when `speak()` split it into sentences.
   * Used only for the "already queued" guard, so a replay tap of the whole
   * reply is still recognised after the split.
   */
  replyText?: string;
  /** 0-based sentence position inside `replyText` (speak jobs only). */
  sentenceIndex?: number;
  /** Number of sentences in `replyText` (speak jobs only). */
  sentenceCount?: number;
  /**
   * News summarize→read pacing: insert audible silence between sentence jobs
   * of the same reply (owner 2026-12-16 — no unbroken news stream).
   */
  breathGaps?: boolean;
  characterId: string;
  lang: Lang;
  emotionHints?: Record<string, number>;
  leadOverride?: VocalLead;
  intensity: number;
  /** Story / fairy-tale only — slightly slower pace. Casual talk stays 0. */
  rateBias?: number;
  /**
   * Recovery 2026-12-14: speak with a zero pitch contour regardless of what the line's own
   * words imply. Set from `SpeakOptions.neutralPitch` (the male poke reaction).
   */
  neutralPitch?: boolean;
  /**
   * J-214: this line is a companion reply / local answer and may lead with a
   * recorded emotion-express burst (smile / laugh / think / …) when the mood
   * is strong enough and the per-character cooldown allows it.
   */
  emotionExpress?: boolean;
  /** Premade file for kind 'clip'. Played to the end before the next line. */
  clipFile?: string;
  /** Emotion burst or preview. A missing file must not fall through to live TTS. */
  clipOnly?: boolean;
  /** Reaction SFX (laugh/poke-queue): plays even when Voice replies is off; still respects Mute All + SFX. */
  sfxOnly?: boolean;
  /** Exact Edge short name for a greeting. Chat still reads the saved pin. */
  voiceId?: string;
  /** Loading filler: dropped the moment a real line needs the speaker. */
  filler?: boolean;
  /**
   * Waiting-phase line (lib/waiting-phase.ts). Carries its session id so the
   * answer can cut precisely this line and nothing else. A waiting job is
   * never resumed after a poke, and it is always spoken on the same serial
   * queue as the reply — that is what makes double-speak unrepresentable.
   */
  waitingLine?: number;
  /** Called exactly once when a waiting line ends, is cut, or is dropped. */
  waitSettled?: () => void;
  /**
   * Voice choice this line must use, captured by speak() from the reply's
   * SpeechUtterance (null = the language default). performSpeak never re-reads
   * the live pin for a job that carries one, so one reply cannot switch
   * speaker between its streamed lead and its remainder.
   */
  voicePin?: string | null;
}

const lineQueue = new LineQueue<SpeechJob>();
const idleWaiters: Array<() => void> = [];

/**
 * Speech held while a one-shot overlay owns the speaker.
 *
 * Owner report 2026-12-07: "the poke voice now overlap with the talking, please
 * show the poke first and continue the talking after the poke voice. never over
 * lap". A poke is a PRIORITY + RESUME event, not a second channel:
 *   · `pauseSpeechForOverlay()` snapshots the sentences still waiting, then
 *     cuts the serial queue so nothing is left sounding;
 *   · the overlay clip plays alone;
 *   · `resumeSpeechAfterOverlay()` puts the snapshot back at the FRONT of the
 *     queue: the next UNSPOKEN sentence is spoken, in order — the reply is
 *     never replayed from sentence 1.
 *
 * Owner report 2026-12-07 (second half): "when the poke voice ended, the phase
 * restart from beginning, please either start from the point the phase got
 * stopped, or end the old phase and idle again." The queue now holds ONE JOB
 * PER SENTENCE (`splitSpeechSentences` in `speak()`), so the sentence that was
 * already audible is DROPPED rather than replayed (no half-repeat), and if no
 * sentence is left the hold resumes to silence (idle). `lastSpeechResumeTrace()`
 * exposes the exact indices for a test and the console logs them.
 *
 * While held, `enqueueSpeechJob()` parks new lines in `deferred` (they are newer
 * than the reply being continued) and `drainSpeech()` refuses to start anything,
 * so a line arriving mid-poke cannot talk over the impact.
 *
 * The hold is dropped, never resumed, when the room changes underneath it:
 * leaving chat closes the speech gate, mute/unload call `stopSpeaking()`, and a
 * new user turn retires the snapshot. All three clear this state.
 */
interface HeldSpeech {
  /** Identifies this hold; a stale overlay callback must not resume a newer one. */
  token: number;
  /** The next unspoken sentence first, then what was queued behind it. */
  jobs: SpeechJob[];
  /** Lines that arrived while the poke was sounding — spoken after the hold. */
  deferred: SpeechJob[];
  /** `whenSpeechIdle` callbacks waiting before the cut (a show bed, etc.). */
  waiters: Array<() => void>;
  /** Queue epoch right after the cut; a later stop/mute moves it. */
  epoch: number;
  /** WHAT resumed, recorded when the snippet is requeued (test-readable). */
  trace: SpeechResumeTrace;
  /**
   * The reply that was cut, for `lib/interrupted-turn.ts` (the resume the owner
   * asked for: 「continue the previous stopped talk」). Captured at the cut,
   * because `stopSpeaking()` drops the hold when a new question supersedes it.
   */
  cut: SpeechHoldSnapshot | null;
  /**
   * The sentence that was audible when the cut landed, kept ONLY so a rewound
   * resume can replay it (owner: 「resume a little bit earlier of the stopped
   * point」). It stays out of `jobs`, so the poke path still never repeats what
   * he already heard; `resumeSpeechWithRewind()` is the one caller that puts it
   * back, in front.
   */
  cutJob: SpeechJob | null;
}

/** The reply that a barge-in cut — the raw material of a resumed answer. */
export interface SpeechHoldSnapshot {
  /** The whole reply text, so a resume never splices a fragment. */
  text: string;
  characterId: string;
  lang: Lang;
  /** Sentences in that reply. */
  sentenceCount: number;
  /** 0-based index of the sentence that was playing (or next up). */
  cutIndex: number;
  /** True when that sentence's audio had already started (cut mid-clause). */
  cutMidClause: boolean;
  /**
   * A loading filler / wait cue is a stall, not content — 「繼續」 must never
   * bring back an 「um……」 beat.
   */
  filler: boolean;
}

/** Machine-readable record of one poke cut/resume, 1-based sentence numbers. */
export interface SpeechResumeTrace {
  /** Sentence that was playing when the cut landed; null when nothing spoke. */
  interrupted: number | null;
  /** Sentence that resumes after the clip; null = nothing left, stays idle. */
  resumed: number | null;
  /** Sentence count of the reply that was cut (0 when it was not a reply). */
  sentences: number;
  status: 'resumed' | 'idle' | 'dropped';
  /**
   * True when the resume backed up (owner 2026-12-14: 「resume a little bit
   * earlier of the stopped point」): the clause that was audible is replayed
   * from its start instead of being skipped. Absent on the poke path, which
   * must never repeat a word the owner already heard.
   */
  rewound?: boolean;
}

let heldSpeech: HeldSpeech | null = null;
let heldSpeechSeq = 0;
let heldSpeechTimer: ReturnType<typeof setTimeout> | null = null;
/** Last cut/resume decision, for the console log and for tests. */
let lastSpeechResume: SpeechResumeTrace | null = null;

/**
 * The sentence index that resumed after the last poke clip (1-based).
 * `{ interrupted: 2, resumed: 3 }` is the owner's requested behaviour: sentence
 * 2 was cut and is not repeated, sentence 3 is the first thing spoken again.
 * `resumed: null` means nothing was left and the room stayed silent (idle).
 */
export function lastSpeechResumeTrace(): SpeechResumeTrace | null {
  return lastSpeechResume ? { ...lastSpeechResume } : null;
}

/**
 * The reply the CURRENT hold cut, or null when nothing is held.
 *
 * Read by `ChatPanel` at the barge-in, before the transcript decides what
 * happens: a backchannel resumes the hold (existing path), while a new question
 * retires it — but the reply must survive that as `InterruptedTurn` so 「繼續」
 * can bring it back (owner 2026-12-14). This is the only place that snapshot is
 * visible outside this module.
 */
export function interruptedSpeechSnapshot(): SpeechHoldSnapshot | null {
  return heldSpeech?.cut ? { ...heldSpeech.cut } : null;
}

/**
 * Retire the hold WITHOUT resuming it.
 *
 * `stopSpeaking()` already clears `heldSpeech`, but only as a side effect of a
 * much wider teardown; a caller that wants "drop this hold, keep talking" (the
 * new-question row) needs a named seam, so the intent is readable at the call
 * site and cannot silently change when the teardown is refactored.
 */
export function dropSpeechHold(): void {
  heldSpeech = null;
  clearHeldSpeechTimer();
}

function recordSpeechResume(trace: SpeechResumeTrace): void {
  lastSpeechResume = { ...trace };
  const from = trace.interrupted ?? '—';
  const to = trace.resumed ?? 'idle';
  const rewind = trace.rewound ? ' · rewound' : '';
  const line = `[amoji speech] poke resume · sentence ${from} → ${to} · ${trace.status} · ${trace.sentences} sentences${rewind}`;
  try { console.info(line); } catch { /* ignore */ }
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('amoji:speech-resume', { detail: { ...trace } }));
    } catch { /* SSR / stub window */ }
  }
}
/** Per-clip token: a replaced poke's late `ended` must not resume early. */
let overlayClipSeq = 0;
let activeOverlayClip = 0;
/**
 * Start counter captured when the active line began. `voiceStartSeq` moving
 * past it proves that sentence was audible, so a cut drops it instead of
 * replaying what the owner already heard.
 */
let activeLineStartSeq = -1;
/** Hard cap: an overlay that vanishes without `onEnded` must not wedge speech. */
const SPEECH_HOLD_MAX_MS = 10_000;

function clearHeldSpeechTimer(): void {
  if (heldSpeechTimer) { clearTimeout(heldSpeechTimer); heldSpeechTimer = null; }
}

/** Only spoken lines continue after a poke; one-shot clips are not replayed. */
function resumableAfterOverlay(job: SpeechJob): boolean {
  // A waiting line is a stall, not content: a poke ends it for good rather
  // than resuming "one moment" after the clip, which would leave the answer
  // queued behind it again.
  if (typeof job.waitingLine === 'number') return false;
  return job.kind === 'speak' || job.kind === 'sing';
}

/** Enqueue, or park behind the poke hold so it cannot start mid-overlay. */
function enqueueSpeechJob(job: SpeechJob): void {
  if (heldSpeech) {
    heldSpeech.deferred.push(job);
    return;
  }
  lineQueue.enqueue(job);
}

function flushIdleWaiters(): void {
  if (lineQueue.pending()) return;
  const waiters = idleWaiters.splice(0, idleWaiters.length);
  for (const waiter of waiters) {
    try { waiter(); } catch { /* ignore */ }
  }
}

function cancelIdleWaiters(): void {
  idleWaiters.length = 0;
}

/**
 * Run `cb` when no companion line is playing or queued.
 * A user interrupt drops the waiter so a song bed cannot start after they talk.
 */
export function whenSpeechIdle(cb: () => void): void {
  if (!lineQueue.pending() && !heldSpeech) {
    cb();
    return;
  }
  idleWaiters.push(cb);
}

/**
 * True while a companion line is playing or waiting behind it.
 *
 * Poke speech gating reads this (plus `isSpeaking()` for audio that has
 * already started) so a poke can tell "she is on a topic" from "she is idle".
 */
export function speechPending(): boolean {
  return lineQueue.pending() || heldSpeech !== null;
}

/** True when this exact sentence (or its whole reply) is active or queued. */
export function speechStillQueued(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  const same = (job: SpeechJob) => job.text.trim() === t || job.replyText?.trim() === t;
  if (lineQueue.includes(same)) return true;
  // A poke hold still owns the line even though it has left the serial queue.
  const held = heldSpeech;
  if (!held) return false;
  return [...held.jobs, ...held.deferred].some(same);
}

/**
 * Guard against saying one sentence twice in a row.
 *
 * `speechStillQueued` only covers a line that is STILL active or queued. The
 * owner's "repeats the talk" also has a post-finish shape: a late retry / a
 * resume callback / a tap racing the end of the line re-dispatches the line a
 * beat AFTER the queue released it, so nothing is left to dedupe against and it
 * is spoken again from the beginning. Any line that actually SOUNDED is
 * remembered for a short window and refused if the SAME JOB comes back inside
 * it. A line that never started (silent release) is NOT remembered, so the
 * rescue tap keeps working; a genuinely new turn (or a deliberate re-say after
 * a can't-hear reply) happens well outside the window.
 *
 * The identity is the JOB, not the bare text: a re-dispatch carries the same
 * `characterId` and `lang`, while a new turn that happens to use the same words
 * is a different job. Keying on text alone refused a legitimate turn — a second
 * line tested `en` immediately after the same words were said in `yue`, and the
 * guard swallowed it (`thinking-filler-voice.test.ts`). Text-only was a bug, not
 * a simplification.
 */
export const REPEAT_GUARD_MS = 1200;
let lastFinishedLine = '';
let lastFinishedWho = '';
let lastFinishedAt = 0;

/** `characterId` + `lang` of one job — the part a re-dispatch preserves. */
function finishedWho(characterId: string, lang: string): string {
  return `${characterId}\u0000${lang}`;
}

/** Record a line that finished audibly (called from performSpeak's settle). */
function noteLineFinished(text: string, characterId: string, lang: string): void {
  const t = text.trim();
  if (!t) return;
  lastFinishedLine = t;
  lastFinishedWho = finishedWho(characterId, lang);
  lastFinishedAt = Date.now();
}

/**
 * True when THIS job just finished sounding (a re-dispatch race). Same text in
 * a different language/character is a different job and is not refused.
 */
export function lineJustFinished(
  text: string,
  characterId: string,
  lang: string,
  now = Date.now(),
): boolean {
  const t = text.trim();
  if (!t || !lastFinishedLine) return false;
  if (t !== lastFinishedLine) return false;
  if (finishedWho(characterId, lang) !== lastFinishedWho) return false;
  return now - lastFinishedAt < REPEAT_GUARD_MS;
}

/** Test helper — forget the last finished line. */
export function resetFinishedLineForTests(): void {
  lastFinishedLine = '';
  lastFinishedWho = '';
  lastFinishedAt = 0;
}

/**
 * How long a line may own the serial speaker without any audio starting.
 * gTTS stalls at 10s per chunk, Edge at 3.5s, browser synth at an 8s safety —
 * so 12s with no start callback proves the line is silent, not slow.
 */
export const SILENT_LINE_RELEASE_MS = 12_000;

/**
 * J-103: how long the OPENING subtitle may wait for its own voice before it is
 * painted alone. Inside this window the tier's audio-start callback paints the
 * clause, so the words and the voice land together; past it the clause is
 * painted anyway, so a slow tier never leaves an empty room.
 *
 * J-104 (owner 2026-12-13): 「the voice come after the caption for one or two
 * seconds, which is a huge delay」 — he was still seeing the subtitle lead on
 * the phone, because 400 ms is far shorter than a mobile gTTS round trip. The
 * window now covers a slow-but-alive line (~1.2 s), so a tier that is merely
 * fetching never gets a lone caption in front of it; only a genuinely dead line
 * (12 s watchdog) or one slower than this window is painted without sound.
 */
export const OPENING_CAPTION_GRACE_MS = 1200;

/**
 * Monotonic per-line token. The queue epoch only moves on interrupt/drop, so
 * two lines that start inside the same epoch would both pass an epoch check;
 * a released line must never free its successor.
 */
let lineToken = 0;

function drainSpeech(): void {
  // The poke overlay owns the speaker until its clip ends; queued lines wait.
  if (heldSpeech) return;
  const next = lineQueue.begin();
  if (!next) {
    flushIdleWaiters();
    return;
  }
  const job = next.item;
  const token = ++lineToken;
  const startSeqAtBegin = voiceStartSeq;
  activeLineStartSeq = startSeqAtBegin;
  /**
   * MOVIE SUBTITLES, ONE OWNER (owner 2026-12-11: "I believe the speech should
   * sync with the chat history. Like a caption of movie."). The line's opening
   * clause is painted the instant the job begins, BEFORE any tier has fetched
   * its first MP3 — so the room is never blank while her voice is starting
   * (gTTS needs a network round-trip per clause). Tiers that dispatch a real
   * clause when their audio starts re-sync the same clause, which the ladder
   * treats as a no-op. A waiting/filler line is short and is announced the same
   * way (she really is saying it).
   */
  /**
   * J-099: a waiting line is a status, not content — mute the subtitle for its
   * whole life so "let me think" never paints into the caption ladder and then
   * vanishes when the answer lands. The mute is released in `release()`, the
   * single exit that every normal end, cut and silent-line watchdog shares.
   */
  const waitingJob = typeof job.waitingLine === 'number';
  muteSpeechCaption(waitingJob);
  /**
   * J-103 — THE VOICE AND ITS SUBTITLE SHOULD ARRIVE TOGETHER, but an empty
   * room is worse than an early subtitle. Owner, 2026-12-13:
   *
   *   「the voice come after the caption for one or two seconds, which is a huge
   *     delay, and previous didn't has this delay」
   *
   * J-096 painted the opening clause the instant the job began, i.e. BEFORE
   * the first MP3 existed. That is only worth doing while a slow tier is still
   * fetching; on the normal path it made the subtitle lead the voice by the
   * whole round trip, which reads as "she is late". So the clause is now armed
   * on a short grace timer instead of painted immediately: a tier that starts
   * its audio inside the grace paints both at once (every tier dispatches its
   * own clause on audio-start), and a tier that is still fetching after
   * OPENING_CAPTION_GRACE_MS gets the pre-painted clause exactly as before.
   * Neither path can leave the room blank.
   */
  const openingCaption = (() => {
    if (job.kind !== 'speak' || waitingJob) return '';
    // A caption helper must never be able to kill the line that is about to
    // speak (it runs before any tier is even asked).
    try { return openingCaptionClause(job.text); } catch { return ''; }
  })();
  let openingCaptionTimer: ReturnType<typeof setTimeout> | null = null;
  let released = false;
  let silentTimer: ReturnType<typeof setTimeout> | null = null;
  if (openingCaption) {
    openingCaptionTimer = setTimeout(() => {
      openingCaptionTimer = null;
      if (released || token !== lineToken) return;
      // Sound already began: its own clause is on screen (or is about to be).
      if (voiceStartSeq !== startSeqAtBegin) return;
      try { dispatchSpeechCaption(openingCaption); } catch { /* ignore */ }
    }, OPENING_CAPTION_GRACE_MS);
  }
  /**
   * Owner 2026-11-23: "sometimes has voice, but mostly has no voice."
   * Intermittent silence survived because ONE reply whose tier neither started
   * audio nor rejected kept `playing` latched on the strictly serial queue, so
   * every later reply queued behind a dead line and the page had to be
   * reloaded. Only a tier's audio-START callback proves sound, so a line with
   * no start callback of its own is declared dead, cut, and released to the
   * next one. The counter (not the timestamp) is the proof: two callbacks in
   * the same millisecond must never make a silent line look audible.
   */
  const release = (): void => {
    if (released) return;
    released = true;
    if (silentTimer) { clearTimeout(silentTimer); silentTimer = null; }
    if (openingCaptionTimer) { clearTimeout(openingCaptionTimer); openingCaptionTimer = null; }
    // J-099: the next job decides its own caption policy; never inherit a mute.
    if (waitingJob) muteSpeechCaption(false);
    lineQueue.finished(next.epoch);
    // A waiting line releases its session promise here — normal end, cut, or
    // the silent-line watchdog all arrive exactly once.
    job.waitSettled?.();
    // News (and any reply marked breathGaps): pause between sentences so the
    // summarize→read tell is not one unbroken stream. A cut bumps lineToken,
    // so a pending gap becomes a no-op.
    const gapMs = job.breathGaps
      ? newsInterSentencePauseMs(job.sentenceIndex ?? 0, job.sentenceCount ?? 1)
      : 0;
    const continueDrain = () => {
      if (token === lineToken && lineQueue.epochNow() === next.epoch) drainSpeech();
    };
    if (gapMs > 0) setTimeout(continueDrain, gapMs);
    else continueDrain();
  };
  silentTimer = setTimeout(() => {
    silentTimer = null;
    if (released || token !== lineToken) return;
    if (voiceStartSeq !== startSeqAtBegin) return; // audible — its own end will release
    try { stopGtts(); } catch { /* ignore */ }
    try { stopEdge(); } catch { /* ignore */ }
    try { haltBrowserSynth(); } catch { /* ignore */ }
    // Rescue only: the cut line is dead, so the next tap re-speaks it. speak()
    // refuses a copy of a line that is still active/queued, so an earlier tap
    // (armed by the 8s no-audio watchdog while the line was merely slow) can
    // never stack a second playback — owner 2026-11-23 "repeat the answers
    // two times".
    armGestureReplay('silent line released');
    release();
  }, SILENT_LINE_RELEASE_MS);
  const run = job.kind === 'sing'
    ? performSing(job.text, job.characterId, job.lang)
    : job.kind === 'clip'
      ? performClip(job)
      : performSpeak(
        job.text,
        job.characterId,
        job.lang,
        job.emotionHints,
        job.leadOverride,
        job.intensity,
        job.voiceId,
        job.filler,
        job.rateBias ?? 0,
        job.voicePin,
        // Only the first sentence of a reply may pick an interjection/clip
        // lead — per-sentence jobs must not giggle before every full stop.
        // J-233: a waiting line is a status, never a reply lead — no "ha"/"he"
        // vocal tic or laugh burst may precede or ride on loading audio.
        (job.sentenceIndex ?? 0) === 0 && !isWaitingJob(job),
        // The caption is cleared when the LAST sentence of a reply ends, not
        // between its sentences (that was one flicker per full stop). A
        // waiting line never clears it: it may settle AFTER the answer has
        // begun, and clearing then would erase the answer's caption.
        !isWaitingJob(job)
          && ((job.sentenceCount ?? 1) <= 1 || (job.sentenceIndex ?? 0) === (job.sentenceCount ?? 1) - 1),
        // Likewise, a cut waiting line must not release the foley hold that
        // the answer has already taken; its own `cutWaitingLine` released it.
        !isWaitingJob(job),
        // Recovery 2026-12-14: the line-level "no pitch contour" instruction survives the
        // queue, so a queued male poke line speaks as the caller asked.
        job.neutralPitch === true,
        // J-170: waiting-phase owner phrases may match loadingFillerKind.
        isWaitingJob(job),
        // J-214: emotion-express vocal burst on chat replies/local answers.
        job.emotionExpress === true,
      );
  void run.finally(release);
}

// ---- New waiting phase (2026-12-09) ---------------------------------------
//
// Spoken "one moment" lines while a reply loads. The policy and the session
// machine live in lib/waiting-phase.ts; this is only the adapter that binds
// them to the room's ONE serial speech queue. A waiting line is a normal
// SpeechJob tagged `waitingLine`, so:
//   · it cannot play beside another line (the queue is serial),
//   · the reply cuts it before it is enqueued (see speak()),
//   · a poke never resumes it (see resumableAfterOverlay),
//   · and it never becomes the answer (it carries no content).
function isWaitingJob(job: SpeechJob): boolean {
  return typeof job.waitingLine === 'number';
}

/**
 * Something that is not this waiting line owns the speaker: a song/music bed,
 * an audible news/story read, a poke clip, or any other queued/spoken line.
 * The waiting line itself is excluded so it cannot gate itself off.
 */
function waitingFloorHeld(): boolean {
  if (isLibraryClipAudible()) return true;
  const active = lineQueue.activeItem();
  if (active && !isWaitingJob(active)) return true;
  if (lineQueue.queuedItems().some((job) => !isWaitingJob(job))) return true;
  if (heldSpeech) {
    return [...heldSpeech.jobs, ...heldSpeech.deferred].some((job) => !isWaitingJob(job));
  }
  return false;
}

/** Cut exactly one waiting session — never another session's line. */
function cutWaitingLine(sessionId: number): void {
  const active = lineQueue.activeItem();
  const cutActive = !!active && active.waitingLine === sessionId;
  // Queued copies resolve immediately; the active one resolves through its
  // release path, or right here after the physical cut.
  for (const job of lineQueue.queuedItems()) {
    if (job.waitingLine === sessionId) job.waitSettled?.();
  }
  lineQueue.drop((job) => job.waitingLine === sessionId);
  // J-189 waiting clips play through playVoiceClip, not the LineQueue.
  // J-191: cut only THIS session's waiting clip. The old unconditional
  // stopVoiceClip() also killed an unrelated clip that happened to start
  // while the wait session was winding down (e.g. a reply's own clip).
  if (activeWaitingClipSession === sessionId) {
    activeWaitingClipSession = null;
    stopVoiceClip();
  }
  muteSpeechCaption(false);
  if (!cutActive) return;
  // J-215: cutting a waiting line is also a deliberate stop, not silence.
  noteSpeechStopped();
  dismissReplayHint();
  // `drop` only makes the epoch stale. The engines must actually stop, or the
  // answer is spoken over the last syllable of the filler.
  stopVoiceClip();
  stopOpenAi();
  stopEdge();
  stopGtts();
  haltBrowserSynth();
  endLipSync();
  clearSpeechCaption();
  sfxVoiceRelease();
  active?.waitSettled?.();
}

function waitingLang(locale: string): Lang {
  return locale === 'yue' || locale === 'zh' || locale === 'ja' ? locale : 'en';
}

/** J-191: the waiting session that currently owns the playVoiceClip channel. */
let activeWaitingClipSession: number | null = null;

/**
 * J-233 (owner 2026-12-30): "The loading phase should use pre record or use
 * TTS direct read without llm." Direct fixed-bank TTS fallback, spoken in the
 * character's OWN locked voicePin (same as the reply, so loading never swaps
 * speaker). The text is always a fixed localised waiting-bank line, never an
 * LLM completion — and the same sanitizer blocks stop/meta/"ha"/"he" filler.
 * It is a normal SpeechJob tagged `waitingLine`, so the serial queue, the
 * answer cut (`cutWaitingLine`), caption mute and poke-drop all still hold.
 * NOT `filler: true` — that flag is hard-dropped before TTS.
 */
function enqueueWaitingDirectTtsLine(
  text: string,
  ctx: WaitingSpeakContext,
  lang: Lang,
  waitPin: string | null | undefined,
): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const settle = (): void => {
      if (settled) return;
      settled = true;
      resolve();
    };
    if (!chatSpeechGateOpen() || !voiceOutputAllowed() || isLibraryClipAudible()) {
      settle();
      return;
    }
    const safeText = sanitizeWaitingLlmLine(text);
    if (!safeText) {
      settle();
      return;
    }
    const job: SpeechJob = {
      kind: 'speak',
      text: safeText,
      characterId: ctx.characterId,
      lang,
      intensity: 0.5,
      waitingLine: ctx.sessionId,
      voicePin: waitPin,
      waitSettled: settle,
    };
    enqueueSpeechJob(job);
    drainSpeech();
  });
}

/** Enqueue one waiting line on the same serial queue as every other line. */
function enqueueWaitingLine(text: string, ctx: WaitingSpeakContext): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const settle = (): void => {
      if (settled) return;
      settled = true;
      resolve();
    };
    // Re-check at the moment of speaking, not only when the wait started.
    if (!chatSpeechGateOpen() || !voiceOutputAllowed() || isLibraryClipAudible()) {
      settle();
      return;
    }
    const lang = waitingLang(ctx.locale);
    // J-213: a waiting clip is baked with ONE Edge speaker per locale/gender.
    // It may play only when this character's voice identity is that speaker;
    // otherwise the wait must not voice another woman for two seconds and then
    // hand back to the character's own voice.
    const waitPin = ctx.voicePin !== undefined
      ? ctx.voicePin
      : effectiveVoiceChoiceId(lang, ctx.characterId);
    const waitIdentity = resolveVoiceLockIdentity(ctx.characterId, lang, waitPin);
    // J-233: primary/default = pre-recorded waiting MP3 clip when its baked
    // speaker matches the locked voice.
    if (waitingClipMatchesVoice(waitIdentity)) {
      const clip = waitingClipForSpokenLine(lang, ctx.characterId, text, waitIdentity.deliveryGender);
      if (clip) {
        muteSpeechCaption(true);
        activeWaitingClipSession = ctx.sessionId;
        const finish = (): void => {
          if (activeWaitingClipSession === ctx.sessionId) activeWaitingClipSession = null;
          muteSpeechCaption(false);
          settle();
        };
        try {
          void playVoiceClip(clip.file, clip.text, () => {
            // J-213: the matching Edge speaker just made sound for this
            // character — pin it so the reply cannot later flip TTS voice.
            pinVoiceTier(waitIdentity, 'edge');
            markVoiceStarted();
          })
            .then(finish)
            .catch(finish);
        } catch {
          finish();
        }
        return;
      }
    }
    // J-233: no matching baked clip speaker (e.g. gTTS/OS/another Edge voice)
    // or no clip entry — speak the SAME fixed localised bank line directly via
    // locked-voice TTS, no LLM involved. The clip never plays in another voice.
    void enqueueWaitingDirectTtsLine(text, ctx, lang, waitPin).then(settle, settle);
  });
}

let waitingPhaseController: WaitingPhaseController | null = null;

function waitingPhase(): WaitingPhaseController {
  if (!waitingPhaseController) {
    waitingPhaseController = createWaitingPhase({
      now: () => Date.now(),
      floorHeld: waitingFloorHeld,
      speak: enqueueWaitingLine,
      cutLine: cutWaitingLine,
      setTimer: (fn, ms) => setTimeout(fn, ms),
      clearTimer: (id) => {
        try { clearTimeout(id as ReturnType<typeof setTimeout>); } catch { /* ignore */ }
      },
    });
  }
  return waitingPhaseController;
}

/**
 * Begin the waiting phase for one turn. Safe to call for every turn: a short
 * wait is silence, and starting a new one retires the previous session.
 */
export function startWaitingPhase(opts: {
  lang: Lang;
  characterId: string;
  /**
   * `search` when this turn fetches something (web/learn lookup, news feed);
   * omitted or `think` for pure generation. See lib/waiting-phase.ts.
   */
  action?: WaitingAction;
  /** J-170: same selected voice pin as the reply utterance for this turn. */
  voicePin?: string | null;
}): void {
  if (!chatSpeechGateOpen() || !voiceOutputAllowed()) return;
  waitingPhase().start({
    locale: opts.lang,
    characterId: opts.characterId,
    action: opts.action ?? 'think',
    voicePin: opts.voicePin,
  });
}

/**
 * End the waiting phase. `answer` is the real reply arriving — it cuts a
 * mid-line filler so the reply never waits for the stall to finish.
 */
export function endWaitingPhase(reason: WaitingExternalStop = 'answer'): void {
  waitingPhaseController?.stop(reason);
}

/** t767/t777: call from Start / ENTER STORY click (user gesture) before chat mounts.
 * Primes AudioContext + silent media + synth gate + SFX context so first chat TTS can play.
 * Does not clear Mute All — speak() still respects voiceOutputAllowed() / isMasterMuted(). */
export function primeAudioForChatEnter(): void {
  // FIRST and SYNCHRONOUSLY: one warm element for every later line.
  // iOS keeps a media element authorised after a gesture-initiated play();
  // it does NOT extend that permission to a `new Audio()` created after an
  // await (which is exactly what a TTS fetch produces). See lib/audio-unlock.
  try { primeAudioUnlockInGesture(); } catch { /* never block the gesture */ }
  unlockAudio(true);
  // force: a prior stopSpeaking/cancel must not leave a false synthPrimed latch.
  primeSynthInGesture(true);
  try { resumeSfxContext(); } catch { /* ignore */ }
  // Reinforce early warm from /select (idempotent; still no cheer SFX).
  void runEarlyAudioPreload();
}

/** Resume synth + AudioContext after master unmute (t719). */
export function resumeVoiceEngines(): void {
  try {
    if (typeof speechSynthesis !== 'undefined') {
      // cancel() during mute can leave Chrome/Edge synth paused; resume hard.
      speechSynthesis.resume();
    }
  } catch { /* ignore */ }
  unlockAudio(true);
}

// t719 residual: unlock inside the unmute click via CustomEvent (sync), before
// master-mute's async dynamic import() drops the user gesture.
if (typeof window !== 'undefined') {
  subscribeMasterMute((muted) => {
    if (!muted) {
      try { resumeVoiceEngines(); } catch { /* ignore */ }
      try { sfxVoiceRelease(); } catch { /* ignore */ }
    }
  });
}

/**
 * Cut the line she is on and hold the rest of the queue for a one-shot overlay
 * (the poke SFX). Returns a token for `resumeSpeechAfterOverlay()`.
 *
 * The cut happens HERE, synchronously, before the caller starts the clip: the
 * poke can never be layered on top of a still-playing utterance.
 *
 * RESUME UNIT = SENTENCE (owner 2026-12-07, "the phase restart from beginning"):
 *  - the active sentence is kept only when its audio has NOT started; it then
 *    resumes as itself (`interrupted === resumed`);
 *  - an active sentence that was already audible is DROPPED, so the owner never
 *    hears the sentence he just heard again and never a half clause;
 *  - every sentence still queued behind it is kept, in order;
 *  - if nothing is kept, the hold resumes to silence (idle) — never sentence 1.
 *
 * A second poke while the first is sounding keeps the SAME snapshot (calling
 * this again returns the same token), so the reply resumes exactly once, after
 * the last clip.
 *
 * The hold is created even when nothing is playing yet: a line that arrives a
 * beat after the tap would otherwise start over the impact, which is the same
 * overlap from the other direction. It is parked and spoken after the clip.
 */
export function pauseSpeechForOverlay(): number {
  if (heldSpeech) return heldSpeech.token;
  const token = ++heldSpeechSeq;
  const active = lineQueue.activeItem();
  const queued = lineQueue.queuedItems();
  // Did the active sentence become audible? `voiceStartSeq` is the proof used
  // by the silent-line watchdog too; a still-silent sentence is safe to replay.
  const activeStarted = !!active && activeLineStartSeq >= 0 && voiceStartSeq !== activeLineStartSeq;
  const keptActive = active && resumableAfterOverlay(active) && !activeStarted ? [active] : [];
  const jobs = [
    ...keptActive,
    ...queued,
  ].filter(resumableAfterOverlay);
  const interrupted = active && active.kind === 'speak'
    ? (active.sentenceIndex ?? 0) + 1
    : null;
  const firstKept = jobs.find((job) => job.kind === 'speak');
  const resumed = firstKept ? (firstKept.sentenceIndex ?? 0) + 1 : null;
  const sentences = active?.sentenceCount ?? firstKept?.sentenceCount ?? 0;
  /**
   * THE REPLY THAT WAS CUT, in the shape a later 「繼續」 needs (owner
   * 2026-12-14). `sentenceCount`/`sentenceIndex` ride on every job `speak()`
   * queued, so the cut sentence is known without re-splitting text here.
   * `cutMidClause` is the SAME audibility proof the drop rule uses above: a
   * sentence whose audio started was heard in part, so a resume must replay it
   * from its own beginning rather than skip it.
   *
   * A waiting line and a loading filler are stalls, not content, so neither is
   * ever kept for a resume (`resumableAfterOverlay` agrees for the poke path).
   */
  const cut: SpeechHoldSnapshot | null = active
    && active.kind === 'speak'
    && active.replyText
    && typeof active.waitingLine !== 'number'
    ? {
      text: active.replyText,
      characterId: active.characterId,
      lang: active.lang,
      sentenceCount: Math.max(1, active.sentenceCount ?? sentences),
      cutIndex: Math.max(0, active.sentenceIndex ?? 0),
      cutMidClause: activeStarted,
      filler: !!active.filler,
    }
    : null;
  // The audible sentence itself, kept aside for a REWOUND resume only. It is
  // not in `jobs`, so the poke path still drops it exactly as before.
  const cutJob = cut && active && resumableAfterOverlay(active) ? active : null;
  // stopSpeaking() would drop these; the show bed waiting on this reply still
  // belongs to it, so carry the waiters across the poke.
  const waiters = idleWaiters.splice(0, idleWaiters.length);
  // J-191: a baked waiting clip plays outside the LineQueue. A poke must stop
  // it too, or the impact clip lands on top of the loading voice.
  const waitingClipOwnsSpeaker = activeWaitingClipSession !== null;
  if (active || queued.length > 0 || waitingClipOwnsSpeaker) stopSpeaking();
  heldSpeech = {
    token,
    jobs,
    deferred: [],
    waiters,
    epoch: lineQueue.epochNow(),
    cut,
    cutJob,
    trace: {
      interrupted,
      resumed,
      sentences,
      status: resumed === null ? 'idle' : 'resumed',
    },
  };
  return token;
}

/**
 * Continue the talk after the poke clip ends.
 *
 * Resumes only when the room is still the one that was cut: leaving chat closes
 * the speech gate, a mute/leave/unload clears the hold in `stopSpeaking()`, and
 * a new user turn moves the queue epoch. In any of those cases the reply is
 * dropped on purpose — better silent than spoken into the wrong context.
 *
 * Re-enqueued sentences go to the FRONT, in their original order, starting at
 * the FIRST UNSPOKEN one. The sentence that was audible during the cut is not
 * in the snapshot at all (see `pauseSpeechForOverlay`), so the reply cannot
 * restart from its beginning. The exact indices are logged and exposed through
 * `lastSpeechResumeTrace()`.
 */
export function resumeSpeechAfterOverlay(token: number): void {
  const held = heldSpeech;
  if (!held || held.token !== token) return;
  heldSpeech = null;
  clearHeldSpeechTimer();
  if (!chatSpeechGateOpen() || !voiceOutputAllowed()) {
    recordSpeechResume({ ...held.trace, status: 'dropped' });
    return;
  }
  if (lineQueue.epochNow() !== held.epoch) {
    recordSpeechResume({ ...held.trace, status: 'dropped' });
    return;
  }
  recordSpeechResume(held.trace);
  for (const job of held.jobs) lineQueue.enqueue(job);
  for (const job of held.deferred) lineQueue.enqueue(job);
  idleWaiters.push(...held.waiters);
  drainSpeech();
}

/**
 * Continue the talk after a BARGE-IN, backing up to the start of the cut clause.
 *
 * Owner 2026-12-14: 「we can resume a little bit earlier of the stopped point」.
 * The poke path (`resumeSpeechAfterOverlay`) deliberately drops the sentence
 * that was audible, because a poke must never make him hear what he just heard.
 * A resume of a CUT conversation is the opposite request: he wants the lead-in
 * to the sentence that was cut, so when that sentence had started it is put back
 * at the FRONT and replayed from its own beginning — never from a fragment in
 * the middle of it — followed by everything that was still queued.
 *
 * WHAT THIS CAN AND CANNOT BACK UP, stated plainly:
 *   · cut MID-clause → the clause he was hearing is replayed from its start.
 *     That IS one boundary earlier than the audio position, which is the whole
 *     reason he asked for it.
 *   · cut at a clause START (the previous clause ended, the next had not begun)
 *     → the hold resumes at that clause. The clause before it was heard in
 *     full, so replaying it would be the "she repeats the talk" defect J-111
 *     pins; nothing was lost, so there is no fragment to fix. This is the same
 *     call `pauseSpeechForOverlay` makes for `interrupted === resumed`.
 *
 * The STORED resume (「繼續」 after a new question) has the whole reply text and
 * therefore applies the full one-clause rewind — `rewindAnswerIndex()` in
 * `lib/interrupted-turn.ts` — including the not-audible case.
 */
export function resumeSpeechWithRewind(token: number): void {
  const held = heldSpeech;
  if (!held || held.token !== token) return;
  heldSpeech = null;
  clearHeldSpeechTimer();
  if (!chatSpeechGateOpen() || !voiceOutputAllowed()) {
    recordSpeechResume({ ...held.trace, status: 'dropped' });
    return;
  }
  if (lineQueue.epochNow() !== held.epoch) {
    recordSpeechResume({ ...held.trace, status: 'dropped' });
    return;
  }
  const rewoundFrom = held.cutJob && held.cutJob.kind === 'speak'
    ? (held.cutJob.sentenceIndex ?? 0) + 1
    : null;
  recordSpeechResume({
    ...held.trace,
    // The clause that was audible is replayed, so the FIRST sentence after the
    // resume is that one — not the next unplayed one.
    resumed: rewoundFrom ?? held.trace.resumed,
    rewound: rewoundFrom !== null,
  });
  if (held.cutJob) lineQueue.enqueue(held.cutJob);
  for (const job of held.jobs) lineQueue.enqueue(job);
  for (const job of held.deferred) lineQueue.enqueue(job);
  idleWaiters.push(...held.waiters);
  drainSpeech();
}

export function stopSpeaking(): void {
  // J-215: a deliberate cut retires the no-audio watchdog + replay chip. A
  // cancelled line is not a silent line; leaving the timer armed popped the
  // 「出唔到聲」 chip over the mic 8 s later.
  noteSpeechStopped();
  dismissReplayHint();
  // A mute/unload/new turn retires any pending poke resume.
  heldSpeech = null;
  clearHeldSpeechTimer();
  // A user cut ends the waiting phase without a second audio cut; the queue
  // interrupt below already silences everything.
  waitingPhaseController?.cancel();
  lineQueue.interrupt();
  cancelIdleWaiters();
  stopThinkingSound();
  stopVoiceClip();
  stopOpenAi();
  stopEdge();
  stopGtts();
  haltSynthQueue();
  endLipSync();
  clearSpeechCaption();
  // Mute / user cut must not leave the 12s foley hold stuck after unmute.
  sfxVoiceRelease();
}

/** User interrupt — cut TTS/lip-sync queue, performance bed, and sticky body motion. */
export function stopSpeakingForInterrupt(): void {
  stopSpeaking();
  setThinkingPose(false);
  endPerformanceMusic();
  clearMove();
  clearPerfMotionProfile();
}

/**
 * Vitest only — the per-character voice pin (J-213) must not leak across cases.
 * Kept under the old name so existing tests keep one reset entry point.
 */
export function resetStickyTtsHopForTests(): void {
  resetVoiceLockForTests();
}

/**
 * Select-board card greet / voice preview: interrupt chat-tier speech without
 * `stopGtts()` — tearing down the HTMLAudio element in the same gesture as a new
 * `speakGtts` left every card tap silent after EarlyAudioUnlock or a prior preview.
 */
export function stopSpeakingForCardAudition(): void {
  noteSpeechStopped();
  dismissReplayHint();
  heldSpeech = null;
  clearHeldSpeechTimer();
  waitingPhaseController?.cancel();
  lineQueue.interrupt();
  cancelIdleWaiters();
  stopThinkingSound();
  stopVoiceClip();
  stopOpenAi();
  stopEdge();
  // Browser synth only — NOT haltSynthQueue / the HTTP MP3 tier. Tearing down
  // HTMLAudio in the same tap gesture before speakGtts left cards silent.
  haltBrowserSynth();
  endLipSync();
  clearSpeechCaption();
  sfxVoiceRelease();
}

/**
 * Loading filler — disabled (Pixel: um… voice did not match reply TTS).
 * Kept as a no-op so ChatPanel / face callers do not need a parallel cut.
 */
export function speakThinkingFiller(
  _characterId: string,
  _lang: Lang,
  _mood?: string,
  _userText?: string,
  _onBeat?: (text: string) => void,
): void {
  stopThinkingSound();
}

/**
 * Queue one filler beat — disabled with spoken loading um (Pixel).
 * Kept so a stray call cannot reintroduce filler TTS.
 */
function enqueueThinkingFiller(
  _text: string,
  _characterId: string,
  _lang: Lang,
): void {
  stopThinkingSound();
}

/**
 * The reply always wins the speaker. This drops a filler that is still waiting
 * or already talking; a real line that is playing is never touched.
 */
function yieldFillerToReply(): void {
  stopThinkingSound();
  if (!lineQueue.drop((job) => job.filler === true)) return;
  // The filler may own a tier right now — cut it so the reply's first syllable
  // cannot land on top of the "um…".
  stopGtts();
  stopEdge();
  haltBrowserSynth();
  stopVoiceClip();
}

/**
 * Pitch multiplier that carries a character's identity through the HTTP MP3
 * tier, which serves one voice per language. ONE definition on purpose: the
 * reply, a resumed tail, the greeting, a sung line, a preview, and the loading
 * filler must all resolve to the same number or the listener hears a
 * different person. Gender sets the base; characterId spreads same-gender
 * companions (see gtts-timbre.ts — Web Audio formant is not CORS-safe here).
 */
export function gttsPitchBias(
  gender: 'female' | 'male',
  characterId?: string,
  lang?: Lang,
  tier?: import('./gtts-timbre').GttsPitchTier | null,
): number {
  return gttsCharacterPitchBias(gender, characterId, lang, tier);
}

/** Free-tier pitch: pinned voice delivery gender + pitch button, else companion. */
function gttsPitchForLang(
  lang: Lang,
  characterId: string,
  companionGender: 'female' | 'male',
  choiceId?: string | null,
): number {
  // Character gender decides the default when there is no explicit pin.
  const pin = choiceId ?? effectiveVoiceChoiceId(lang, characterId);
  const delivery = deliveryGenderForChoice(lang, pin, companionGender);
  const tier = pitchTierForChoice(pin);
  return gttsCharacterPitchBias(delivery, characterId, lang, tier);
}

/** A leading vocal tic (text + relative pitch/rate lift). */
export interface VocalLead {
  text: string;
  /** pitch multiplier, roughly -0.3..0.5 (synth: ×(1+pitch); neural: SSML delta) */
  pitch: number;
  /** rate multiplier, roughly -0.3..0.5 */
  rate: number;
}

/**
 * Voice identity for ONE reply — "one utterance, one speaker".
 *
 * Owner 2026-11-26: "it switch to different sound in one talk. first normally
 * is the default voice, second is the new voice." A reply is queued as more
 * than one SpeechJob: the streamed first sentence (ChatPanel `onPartial`), the
 * remainder (`speakReply`), and a poke may cut and re-speak the captured line.
 * Each job used to re-read `voicePickFor(lang)` when it began, so a pin change
 * between chunks swapped the speaker in the middle of one reply (proved: the
 * lead plays `tl=en-GB`, the tail `tl=en-US` after a mid-reply tap).
 *
 * The utterance captures the choice on its FIRST queued chunk; every later
 * chunk derives engine / `tl` / Edge id / delivery gender / pitch tier from the
 * same id. A new pick therefore applies to the NEXT reply, never to the one
 * already talking. It is not a global: ChatPanel creates one handle per turn
 * and passes it to every chunk, including the delayed dance tail.
 *
 * The fallback LADDER is unchanged: any chunk may still fall Edge → gTTS →
 * device voice when its engine genuinely fails. That can change timbre (a dead
 * Edge line cannot be expressed by the Google MP3 speaker), but it is a
 * failure inside the same selected voice, never a re-read of a newer pick.
 */
export interface SpeechUtterance {
  lang: Lang;
  /** Choice id captured on the first chunk; undefined until that chunk queues. */
  voicePin?: string | null;
  /**
   * J-226: per-language pins when a reply's spoken language differs from the
   * room utterance (Japanese text in a Cantonese room). Memoised on first use
   * so every sentence of that reply shares the same character-per-language
   * identity; the room-language `voicePin` is never reused across languages.
   */
  langPins?: Partial<Record<Lang, string | null>>;
}

/** Options for speak().
 *  `resumable` marks a real conversation reply: while a song/dance bed is
 *  audible it may end the bed to be heard, instead of being dropped. It does
 *  NOT give a poke the right to cut it (see playPokeBurst). */
export interface SpeakOptions {
  resumable?: boolean;
  /**
   * A direct user action (a poke reaction) that MUST be audible. The
   * performance-bed gate at the top of speak() drops ordinary lines while a
   * song/dance bed is audible, and it may only keep that rule for lines nobody
   * asked for: a must-heard line makes room by ending the bed instead of being
   * swallowed.
   */
  mustBeHeard?: boolean;
  /**
   * Speak this line with a pitch contour of exactly ZERO, whatever emotion the
   * words imply. Volume and (unless it is also neutral) the mild emotion floor
   * are neutralised too; `rateBias` still applies, so a caller can ask for
   * "no lift, slightly quicker" (the male poke reaction).
   *
   * Why this exists (2026-12-14 recovery): `speak()` merges `analyzeText()` of the line into
   * the caller's hints before it picks the dominant emotion, so a caller that
   * passes an empty hint bag still gets a lift from its own words — the shipped
   * English male poke line "Whoa, that tickles. Hold on." derived surprise 0.6
   * and produced +0.2025 pitch. "No hints" and "no pitch contour" are different
   * instructions, and only the second one is true for a man's poke.
   */
  neutralPitch?: boolean;
  /**
   * J-214: allow a recorded emotion-express lead (smile / laugh / think / …)
   * on a companion reply or non-idle local line. Off by default so utility
   * lines and poke reactions never gain an extra vocal burst.
   */
  emotionExpress?: boolean;
  /** One reply = one speaker; see {@link SpeechUtterance}. */
  utterance?: SpeechUtterance;
}

/** Open the voice identity for one reply. The pin is captured on first speak. */
export function beginSpeechUtterance(lang: Lang): SpeechUtterance {
  return { lang };
}

/**
 * Capture the selected voice onto an utterance immediately (J-170).
 * Waiting-phase lines and reply chunks then share the same pin without
 * waiting for the first speak() enqueue.
 */
export function captureSpeechUtterancePin(
  utterance: SpeechUtterance,
  characterId: string,
): string | null {
  if (utterance.voicePin === undefined) {
    utterance.voicePin = effectiveVoiceChoiceId(utterance.lang, characterId);
  }
  return utterance.voicePin ?? null;
}

/**
 * Re-open an utterance whose pin is already known: the gesture-gate replay
 * must repeat the line in the voice it started in, not in whatever the user
 * selected while it was cut.
 */
export function speechUtteranceFor(lang: Lang, voicePin: string | null): SpeechUtterance {
  return { lang, voicePin };
}

/** Attach a reply's one-voice handle to the options of one chunk. */
export function withUtterance(opts: SpeakOptions, utterance?: SpeechUtterance): SpeakOptions {
  return utterance ? { ...opts, utterance } : opts;
}

/**
 * Pin to store on a queued line. A handle returns the id captured by its first
 * chunk; a standalone line resolves the live pick ONCE, at enqueue, so even a
 * job that waits behind another line cannot change speaker while it waits.
 * `null` is meaningful: "this utterance had no pin" must never re-read a pick
 * the user makes later.
 */
function speechPinFor(
  characterId: string,
  lang: Lang,
  utterance?: SpeechUtterance,
): string | null {
  if (!utterance) return effectiveVoiceChoiceId(lang, characterId);
  // J-226: the line is spoken in a different language than the room utterance
  // (e.g. a Japanese reply in a Cantonese room). Resolve that language's own
  // pick for this character and memoise it on the handle — the room-language
  // choice id names a voice of the WRONG language on the Edge tier.
  if (utterance.lang !== lang) {
    utterance.langPins = utterance.langPins ?? {};
    if (utterance.langPins[lang] === undefined) {
      utterance.langPins[lang] = effectiveVoiceChoiceId(lang, characterId);
    }
    return utterance.langPins[lang] ?? null;
  }
  // The utterance belongs to ONE character, so its gender is fixed here.
  if (utterance.voicePin === undefined) {
    utterance.voicePin = effectiveVoiceChoiceId(utterance.lang, characterId);
  }
  return utterance.voicePin;
}

/**
 * J-226: a choice id names a voice in ONE language. A pin resolved for another
 * language (e.g. the room's `gtts:yue:f:mid` when the line is Japanese) must
 * never drive this language's identity — on the Edge tier
 * `edgeVoiceIdForChoice` would name a Cantonese speaker. Fall back to this
 * character's own choice in the speech language; `null` stays `null` (default).
 */
function sameLangPin(
  characterId: string,
  lang: Lang,
  requestedPin: string | null | undefined,
): string | null {
  if (!requestedPin) return null;
  return voiceChoiceById(requestedPin)?.locale === lang
    ? requestedPin
    : effectiveVoiceChoiceId(lang, characterId);
}

/**
 * J-214: one vocal expression per reply turn. A reply shares ONE utterance
 * handle across its streamed first sentence and remainder chunks; once that
 * handle has had a chance to lead an expression, later chunks of the same
 * reply may not add another one (even if the turn runs past the cooldown).
 */
const expressedUtterances = new WeakSet<SpeechUtterance>();

/** Speak a reply with ChatGPT-style emotional prosody. Caller gates on voiceEnabled().
 *  `rateBias` is story/fairy-tale only (negative = slightly slower). Casual talk omits it. */
export function speak(
  text: string,
  characterId: string,
  lang: Lang,
  emotionHints?: Record<string, number>,
  leadOverride?: VocalLead,
  intensity = 1,
  rateBias = 0,
  opts?: SpeakOptions,
): void {
  // The chat room's speech gate (lib/chat-speech-gate.ts). Closed when the chat
  // room unmounts and while the Settings sheet is open, so a reply / idle line
  // that resolves AFTER the user left cannot start talking on the select board
  // (owner report 2026-12-01). Re-opened by the chat room's mount, never by
  // silence itself — nothing auto-resumes a cut line.
  if (!chatSpeechGateOpen()) return;
  // Companion lines wait their turn. stopSpeaking() is the only cut, and
  // only the user's mic or a user turn calls it.
  const cleaned = stripLaughTokens(cleanForSpeech(text));
  if (!cleaned || !voiceOutputAllowed()) return;
  // J-226: the spoken language follows the line's own script. A Japanese reply
  // (kana present) must be voiced in Japanese with this character's Japanese
  // identity even when the chat room is Cantonese; every other line keeps the
  // room language exactly as before.
  const speechLang = replySpeechLang(cleaned, lang);
  // Owner 2026-11-26: "please don't talk while singing or music time" then
  // "stop the music or song if need to talk." Two rules, both here:
  //   · a line that must be heard (resumable = real conversation, mustBeHeard =
  //     a direct user action such as a poke reaction) MAKES ROOM by ending the
  //     bed first, so words are never layered on her own song;
  //   · everything else (fillers, idle chatter, replay taps) is dropped rather
  //     than interrupting the music.
  // Any real user turn already ends the bed via stopSpeakingForInterrupt(), and
  // a reply that starts a show is spoken BEFORE the bed (whenSpeechIdle holds
  // it), so normal conversation is never swallowed by this gate.
  if (isLibraryClipAudible()) {
    if (!opts?.resumable && !opts?.mustBeHeard) {
      // Deliberate silence, NOT a failure: never report a voice status here, or
      // a mute/failure plate would appear during every song.
      return;
    }
    endPerformanceMusic();
  }
  // The reply outranks the NEW waiting phase. Cut it BEFORE the idempotence
  // check and before this line is enqueued, so the answer can never be
  // mistaken for the filler, queued behind it, or spoken over it.
  endWaitingPhase('answer');
  // Owner 2026-11-23: "now the character always repeat the answers two times."
  // speak() is the single choke point for every audible line, and it had no
  // idempotence: the tap-to-replay path (armed by the 8s no-audio watchdog or
  // by a tier's not-allowed error) re-armed while the line was STILL the
  // active/queued job, so one tap queued a second full copy behind the first
  // and the answer played twice. A line that is already going to be spoken is
  // never enqueued a second time — the watchdog still cuts a dead line and
  // releases the queue, so a genuinely silent line keeps its rescue tap.
  if (speechStillQueued(cleaned) || lineJustFinished(cleaned, characterId, speechLang)) {
    reportVoiceStatus('attempt', true, 'line already queued — not repeating it');
    return;
  }
  // A real line outranks the old wait cue: drop a pending or speaking filler so
  // the reply is never talked over, and never interrupted by one.
  yieldFillerToReply();
  // ONE JOB PER SENTENCE (owner 2026-12-07: "when the poke voice ended, the
  // phase restart from beginning … start from the point the phase got
  // stopped"). A poke cuts the sentence she is on; queued sentences stay, so
  // the resume starts at the next unspoken sentence instead of replaying this
  // reply from sentence 1. Sentence-level (not clause-level): a comma is not a
  // place the owner wants to restart at.
  // A bare filler / vocalisation (`um……`, `嗯……等我諗下。`, `ha……`) is ONE unit.
  // Splitting it on its own ellipsis would strand the `…` fragment as a TTS
  // sentence and turn "let me think" into speech — the loading filler must
  // stay a single clip-only job, exactly as before the sentence split.
  const fillerLine = loadingFillerKind(cleaned) !== null;
  // News tells keep their `\n\n` summary→read markers through cleanForSpeech;
  // split on sentences so each beat is its own job, then breathGaps inserts
  // silence between them (Edge cannot use SSML <break>).
  const breathGaps = hasNewsSpeechPacing(cleaned);
  const sentences = fillerLine ? [cleaned] : splitSpeechSentences(cleaned);
  const parts = sentences.length ? sentences : [cleaned];
  const sentenceCount = parts.length;
  const allowEmotionExpress = opts?.emotionExpress === true
    && !(opts.utterance && expressedUtterances.has(opts.utterance));
  if (allowEmotionExpress && opts?.utterance) expressedUtterances.add(opts.utterance);
  const base = {
    kind: 'speak' as const,
    characterId,
    lang: speechLang,
    emotionHints,
    leadOverride,
    intensity,
    rateBias,
    // Recovery 2026-12-14: applies to EVERY sentence of the line (the poke bank has lines
    // like "Whoa, that tickles. Hold on." which split), so it sits on the base.
    ...(opts?.neutralPitch ? { neutralPitch: true } : {}),
    ...(allowEmotionExpress ? { emotionExpress: true } : {}),
    ...(breathGaps ? { breathGaps: true } : {}),
    replyText: cleaned,
    sentenceCount,
    // Capture the reply's voice ONCE, here. Every sentence of the utterance
    // queues with the id the first one captured (standalone lines resolve the
    // live pin once, at this moment, and keep it while they wait). `speechPinFor`
    // memoises onto the utterance, so all sentences share one speaker.
    voicePin: speechPinFor(characterId, speechLang, opts?.utterance),
  };
  for (let i = 0; i < parts.length; i += 1) {
    enqueueSpeechJob({ ...base, text: parts[i]!, sentenceIndex: i });
  }
  drainSpeech();
}

function performSpeak(
  text: string,
  characterId: string,
  lang: Lang,
  emotionHints?: Record<string, number>,
  leadOverride?: VocalLead,
  intensity = 1,
  voiceId?: string,
  /** Loading filler: always live TTS in her voice, never a recorded clip. */
  filler = false,
  /** Story / fairy-tale only — slightly slower pace. */
  rateBias = 0,
  /**
   * Voice choice this line must use, captured when its utterance queued
   * (SpeechJob.voicePin). undefined = a standalone job with no snapshot;
   * null = the utterance had no pin and must stay on the language default.
   */
  pinnedChoice?: string | null,
  /**
   * True for the first sentence of a reply: only it may prepend an interjection
   * or play an emotion burst. Without this, splitting a reply into sentence
   * jobs would giggle before every full stop.
   */
  sentenceLead = true,
  /** False for a non-final sentence so the caption does not flicker per line. */
  clearCaptionOnSettle = true,
  /**
   * False for a waiting line: its late settle must not release the foley hold
   * that the answer (which pre-empted it) has already taken.
   */
  releaseSfxOnSettle = true,
  /**
   * Recovery 2026-12-14: speak with a zero pitch contour whatever the line's own words
   * imply. Threaded from `SpeakOptions.neutralPitch` / `SpeechJob.neutralPitch`.
   */
  neutralPitch = false,
  /**
   * J-170: waiting-phase lines may use owner phrases like "Um… let me think"
   * / "I am loading" that would otherwise match `loadingFillerKind` and be
   * silenced. Only set for SpeechJob.waitingLine.
   */
  allowWaitingPhrase = false,
  /**
   * J-214: reply path may lead with a recorded emotion-express vocal burst.
   * Off for poke/utility/waiting lines.
   */
  emotionExpress = false,
): Promise<void> {
  return new Promise((resolve) => {
  let settled = false;
  /** A tier's audio-START callback fired: this line was really heard. */
  let heard = false;
  /** Audio-start counter at the moment this line began (any tier counts). */
  const startSeq = voiceStartSeq;
  const settle = () => {
    if (settled) return;
    settled = true;
    // Only a line that actually sounded counts as "the line just finished";
    // a dead/silent line must stay re-speakable by the rescue tap.
    if (heard || voiceStartSeq !== startSeq) noteLineFinished(text, characterId, lang);
    if (!filler && clearCaptionOnSettle) clearSpeechCaption();
    // t786: failed/silent speak must not hold poke/laugh 12s. A waiting line
    // is the exception — it was cut for the answer, not failed.
    if (releaseSfxOnSettle) sfxVoiceRelease();
    resolve();
  };
  // Reply TTS takes the speaker. The wait cue must not play under it.
  // A filler beat is the cue itself, so it must not cancel its own later beat.
  if (!filler) stopThinkingSound();
  // Pixel: spoken loading um is hard-off — filler flag never reaches TTS/clips.
  if (filler) { settle(); return; }
  // Spoken string only. cleanForSpeech may drop punctuation-mark names and
  // rewrite dashes. Chat bubbles stay on cleanForDisplay — do not write this
  // string back into history.
  text = cleanForSpeech(text);
  if (!text || !voiceOutputAllowed()) { settle(); return; }
  // Bare um / think / search stubs stay silent — except tagged waiting phrases (J-170).
  if (loadingFillerKind(text) && !allowWaitingPhrase) { settle(); return; }
  // ONE reply = ONE speaker. The voice identity is resolved exactly ONCE per
  // line, from the job's snapshot: Edge id, gTTS `tl` + pace and delivery
  // gender all derive from this id, so a pick made mid-reply cannot change the
  // speaker between the streamed lead and the remainder. A job without a
  // snapshot (a standalone line from an older caller) still resolves the live
  // pin here, exactly as before.
  const companionGender = characterVoiceGender(characterId);
  // Gender-aware: a reply inherits the voice for THIS character's gender, not
  // whatever the other gender last pinned.
  const requestedPin = pinnedChoice !== undefined
    ? pinnedChoice
    : effectiveVoiceChoiceId(lang, characterId);
  // J-226: never let a room-language pin drive another language's voice.
  const voicePin = sameLangPin(characterId, lang, requestedPin);
  // J-213: ONE explicit identity for this character/language/choice. The
  // runtime pin below records the first tier that actually made sound and
  // keeps every later line, remainder, resume, retry and turn on that same
  // speaker instead of re-racing a different TTS voice.
  const voiceIdentity = resolveVoiceLockIdentity(characterId, lang, voicePin);
  // r111: remember the line for gesture-gate replay
  const attemptAt = Date.now();
    lastSpeak = {
      text,
      characterId,
      lang,
      emotionHints,
      leadOverride,
      intensity,
      rateBias,
      neutralPitch,
      emotionExpress,
      at: attemptAt,
      // The replay is the SAME utterance that never got heard, so it repeats
      // in the voice it was queued with — not in a later pick.
      voicePin,
    };
  // r119: a fresh attempt retires any previous replay hint, and the watchdog
  // re-arms for THIS line — if no tier's audio starts within 8s the visible
  // tap-to-replay chip appears (catches silent failures that throw no error).
  // J-215: capture the stop generation so a later deliberate cut voids this
  // alarm instead of blaming the device for a line we ourselves interrupted.
  const stopSeqAtAttempt = speechStopSeq;
  dismissReplayHint();
  armNoAudioWatchdog(attemptAt, stopSeqAtAttempt);
  // r97: a reply can be the very first sound after page load — unlockAudio()
  // used to run only on window gestures, so a session where the user typed
  // before ever tapping fetched every voice tier and stayed silent (autoplay
  // policy). Speaking a reply IS a user-intended audio act: take the unlock.
  //
  // J-103: NOT forced. `force` re-ran the whole unlock *per sentence* — a fresh
  // WebAudio tick, `speechSynthesis.resume()`, and a real silent `<audio>.play()`
  // on EVERY line. On iPhone each of those is an audio-unit reconfiguration
  // while the room's capture is live, which is the per-sentence hitch the owner
  // described ("the whole screen stopped … every single sentence") and one more
  // thing mutating the session under his volume slider. The sticky latches still
  // open on the first real gesture, and every genuine stop clears them, so a
  // non-forced unlock is enough here.
  unlockAudio();
  // Best-effort prime. NOT forced (J-103): `haltBrowserSynth()` already clears
  // the latch on every stop/cancel, so a forced prime re-activated the OS
  // speech engine on EVERY line for no benefit. On iPhone that meant each
  // sentence woke a second audio engine while the room's capture was live —
  // the kind of audio-unit reconfiguration that shows up as the whole page
  // hitching for a moment. The latch still re-primes after any real stop, and
  // the synth tier re-primes itself when it actually has to speak.
  try { primeSynthInGesture(); } catch { /* ignore */ }
  // A premade song/dance bed ducks while a real line plays (poke, dance
  // reply) so the words stay intelligible. Singing itself does not come
  // through speak(), so a song stays full until something else talks.
  duckLibraryBed();
  duckExternalAudioForCompanion();
  // r100: single choke-point trace — EVERY speak() call lands here with its
  // length and planned chain, and pings the status bus on the attempt itself
  // (tier 'attempt'), so a silent device answers "was speak() called?"
  // independently of "did sound start?" (the start callbacks below).
  const useOpenAi = openAiVoiceReady();
  // Skip the neural tier entirely while its endpoint is known to be refusing
  // us, so a dead socket does not delay every line before the HTTP tier speaks.
  const edgeOn = neuralEnabled() && typeof WebSocket !== 'undefined' && !edgeEndpointsDead();
  // Delivery gender is resolved again inside beginTts; peek the pin here so
  // the logged chain matches the hops that actually run for male pins.
  const chainGenderPeek = (() => {
    if (voiceId) return isMaleNeuralVoice(voiceId) ? 'male' : 'female';
    if (!isVoiceLocale(lang)) return companionGender;
    return deliveryGenderForChoice(lang, voicePin, companionGender);
  })();
  // A pinned Cantonese female whose Google `tl` is shared with the other
  // Cantonese female button (yue == yue-HK) has NO gTTS speaker of her own:
  // the MP3 endpoint would serve the first woman under a second label. Edge is
  // her only tier; if it is down the line fails closed instead of turning into
  // the duplicate the owner reported for the third time (Bible rule 3).
  const neuralOnlyChoice = chainGenderPeek !== 'male'
    && isVoiceLocale(lang)
    && buttonCannotUseGtts(lang, voicePin);
  // NEURAL FIRST for the shared-speaker pair (owner 2026-12-08): the relay is
  // the tier that actually carries two different Cantonese women, so it leads
  // instead of sitting behind gTTS/synth. HiuMaan keeps gTTS as her honest
  // fallback; HiuGaai is `neuralOnly` and never reaches it.
  const neuralFirstChoice = !neuralOnlyChoice
    && chainGenderPeek !== 'male'
    && isVoiceLocale(lang)
    && gttsSpeakerIsShared(lang, tlForChoice(lang, voicePin));
  const chain = formatVoiceChain(
    freeVoiceHops(lang, {
      cantoNano: cantoNanoAvailable(),
      edge: edgeOn,
      preferMale: chainGenderPeek === 'male',
      preferEdge: neuralFirstChoice,
      neuralOnly: neuralOnlyChoice,
    }),
    useOpenAi ? 'openai' : null,
  );
  try { console.log(`[amoji voice] speak attempt · ${text.length} chars · ${lang} · chain ${chain}`); } catch { /* ignore */ }
  reportVoiceStatus('attempt', true, `speak attempt · ${text.length} chars · ${chain}`);
  // r102: hold the movement/ambient foley for one speak window — if every
  // tier fails silently this is what stops the "bell + typing" sound effects
  // from ringing over the failed attempt. Any tier's audio-START releases it.
  sfxVoiceHold();
  const lex = analyzeText(text) as Record<string, number>;
  const mergedHints: Record<string, number> = { ...(emotionHints ?? {}) };
  for (const [key, weight] of Object.entries(lex)) {
    if (typeof weight === 'number') mergedHints[key] = Math.max(mergedHints[key] ?? 0, weight);
  }
  if (Object.keys(lex).length) {
    try { applyContentMood(mergedHints); } catch { /* face engine is best-effort */ }
  }
  // Recovery 2026-12-14: an explicit "no pitch contour" instruction outranks whatever the
  // LINE'S OWN WORDS imply. `mergedHints` above deliberately still feeds the
  // FACE (the reaction should still show); only the spoken contour is flattened.
  // Measured reason: without this, the shipped English male poke line
  // "Whoa, that tickles. Hold on." derived `surprise 0.6` from the lexicon and
  // spoke at +0.2025 pitch — the very lift the owner called "super ugly".
  const { emotion, value } = neutralPitch
    ? { emotion: 'neutral', value: NEUTRAL_HINT_FLOOR }
    : dominant(mergedHints);
  const expr = EXPRESSIVENESS[characterId] ?? 1;
  const exprScale = 0.8 + 0.2 * expr; // expressive characters feel emotions harder
  // amplified feelings push pitch/energy further (intensity 1.5 → +25% swing);
  // plain moods (intensity 1) leave every delta exactly where it was
  const amp = 1 + 0.5 * Math.max(0, intensity - 1);
  // J-214: emotion-express vocal burst (smile / laugh / think / chuckle / …)
  // from the recorded per-locale/gender MP3s. Only the reply's first sentence,
  // only when the caller marked it as an expressible reply (never poke
  // neutralPitch, waiting/loading filler, or an explicit caller lead), and
  // only when the per-character cooldown allows it. It wins the single lead
  // slot over the spoken TTS tic so the recorded voice leads instead of text.
  let expressKind: BurstClipKind | null = null;
  if (
    sentenceLead
    && emotionExpress
    && !neutralPitch
    && !leadOverride
    && sfxEnabled()
    && emotionClipMatchesVoice(voiceIdentity)
  ) {
    expressKind = chooseEmotionExpression({
      characterId,
      hints: mergedHints,
      text,
    });
  }
  // strong feelings get an audible tic (giggle/sigh/gasp) before the words —
  // unless the caller supplies its own lead (e.g. a guaranteed poke ouch) or
  // the recorded emotion-express burst above already took the lead slot.
  // A thinking/um lead FROM TEXT is still stripped — that was the spoken
  // loading filler (Pixel); J-214's think burst only comes from the picker.
  // Lexicon on the line itself (e.g. open persona “開心”) must not fire a mood
  // tic — only explicit emotionHints from the caller / LLM tag (owner #no-ya).
  const { emotion: ticEmotion, value: ticValue } = dominant(emotionHints);
  // Only the first sentence of a reply carries the lead interjection/burst; a
  // per-sentence job must not giggle before every full stop.
  let tic = sentenceLead
    ? (leadOverride
      ? prepareSpokenLead(leadOverride)
      : (expressKind
        ? undefined
        : prepareSpokenLead(pickInterjection(ticEmotion, ticValue, lang))))
    : undefined;
  if (tic) {
    const peek = emotionClipKind(tic.text, 'lead');
    if (
      loadingFillerKind(tic.text)
      || peek === 'um'
      || peek === 'think'
      || peek === 'search'
    ) {
      tic = undefined;
    }
  }
  const speechEpoch = lineQueue.epochNow();
  const speechAlive = () => lineQueue.epochNow() === speechEpoch;
  const onHeard = () => { heard = true; noteSpeechStarted(tic ? `${tic.text} ${text}` : text); };

  const beginTts = () => {
  if (!speechAlive()) { settle(); return; }
  // All langs (not just Yue): leave mic play-and-record so HTMLAudio/synth
  // land on the same default speakers as the gate sample.
  companionPlaybackSession();

  // Free chain: Edge (locale + gender) → speechSynthesis. Yue adds
  // canto-tts-nano only when that runtime is bundled. OpenAI is opt-in and
  // not the default. A 'canceled' rejection means a newer line took over.
  // Delivery gender follows the pinned/tapped voice button when present so a
  // male pin drives male Edge/synth OS voice + male gTTS pace — not a female
  // base merely pitch-shifted. `companionGender` / `voicePin` come from the
  // utterance snapshot above; this function never re-reads the live pick.
  const spokenGender: 'female' | 'male' = voiceId
    ? (isMaleNeuralVoice(voiceId) ? 'male' : 'female')
    : (isVoiceLocale(lang)
      ? deliveryGenderForChoice(lang, voicePin, companionGender)
      : companionGender);
  // The live free tier's speaker is chosen by Google `tl` alone. Read it once
  // per line so a resume/tail and the chat line stay the same speaker. An
  // unpinned Mandarin female already resolved to her cast region in voicePin,
  // so two characters are not the same woman without a mid-reply re-read.
  const ttsTl = tlForChoice(lang, voicePin);
  /** Male delivery uses a slower gTTS pace base (male voice + male pace).
   *  Story rateBias (negative) slows fairy-tale / narrative lines only. */
  const gttsRateFor = (emotionRate: number) =>
    clamp(
      (1 + emotionRate * 0.12 + rateBias) * (spokenGender === 'male' ? 0.90 : 1),
      0.85,
      1.15,
    );
  const runSynth = (onDone: () => void): boolean => {
    if (typeof speechSynthesis === 'undefined') return false;
    const locked = pinnedVoiceTier(voiceIdentity);
    if (locked && locked !== 'synth') return false;
    try {
      companionPlaybackSession();
      synthSpeak(text, characterId, lang, emotion, expr, tic, amp, undefined, onDone, spokenGender, value, false, rateBias, voicePin ?? undefined);
      pinVoiceTier(voiceIdentity, 'synth');
      reportVoiceStatus('synth', true, 'browser voice queued');
      return true;
    } catch (err3) {
      reportVoiceStatus('synth', false, (err3 as Error | undefined)?.message ?? 'browser voice failed');
      return false;
    }
  };
  /**
   * Browser-voice fallback for the TAIL of a line only. Used after another tier
   * spoke part of it, so the listener hears a continuation rather than the
   * whole sentence restarting in a different voice.
   *
   * J-213: only allowed when the identity is already locked to the device
   * speaker (or unpinned). If gTTS/Edge already spoke, this refuses rather
   * than swapping the rest of the line to a different OS voice.
   */
  const runSynthTail = (rest: string, onDone: () => void): boolean => {
    if (typeof speechSynthesis === 'undefined') return false;
    const locked = pinnedVoiceTier(voiceIdentity);
    if (locked && locked !== 'synth') return false;
    try {
      companionPlaybackSession();
      synthSpeak(rest, characterId, lang, emotion, expr, undefined, amp, undefined, onDone, spokenGender, value, false, rateBias, voicePin ?? undefined);
      pinVoiceTier(voiceIdentity, 'synth');
      reportVoiceStatus('synth', true, 'browser voice queued (tail)');
      return true;
    } catch (err3) {
      reportVoiceStatus('synth', false, (err3 as Error | undefined)?.message ?? 'browser voice failed');
      return false;
    }
  };
  const runFreeChain = (): void => {
    // The second Cantonese female button (HiuGaai) names a real neural speaker
    // that the gTTS tier cannot produce: `yue` and `yue-HK` are one MP3.
    // gTTS is therefore NOT a fallback for her — serving it would be the
    // duplicate she already was. Edge only, else fail closed.
    const neuralOnlyChoice = spokenGender !== 'male'
      && isVoiceLocale(lang)
      && buttonCannotUseGtts(lang, voicePin);
    // Same neural-first rule as the logged chain above: for the two Cantonese
    // female buttons the relay is the only tier that carries two different
    // women, so Edge leads; gTTS stays HiuMaan's fallback only.
    const neuralFirstChoice = !neuralOnlyChoice
      && spokenGender !== 'male'
      && isVoiceLocale(lang)
      && gttsSpeakerIsShared(lang, ttsTl);
    const baseHops = freeVoiceHops(lang, {
      cantoNano: cantoNanoAvailable(),
      edge: edgeOn,
      // Male: Edge neural / OS synth first — gTTS one-speaker pitch still sounds female.
      preferMale: spokenGender === 'male',
      preferEdge: neuralFirstChoice,
      neuralOnly: neuralOnlyChoice,
    });
    // J-213: once this character has spoken on a tier, every later line stays
    // on that tier/speaker. A transient failure fails closed (or resumes the
    // same speaker's remainder) — it never hops to another TTS voice.
    const hops = hopsForVoiceLock(baseHops, pinnedVoiceTier(voiceIdentity));
    // A male line must have a real male speaker. `maleVoiceRoute` reuses the
    // same notions of availability as the picker (relay live? device male voice
    // installed?). If nothing can speak it, end the line honestly instead of
    // letting it fall to gTTS (one female speaker per `tl`) or to nothing.
    const maleRoute = spokenGender === 'male'
      ? maleVoiceRoute(lang, { edgeAvailable: edgeOn, deviceVoices: currentDeviceVoices() })
      : null;
    if (maleRoute?.kind === 'unavailable') {
      reportVoiceStatus('attempt', false, `male voice unavailable — ${maleRoute.reason}`);
      settle();
      return;
    }
    const pitchTier = pitchTierForChoice(voicePin);
    // ONE BUTTON, ONE VOICE. The pinned button's own Edge id wins, so the
    // speaker the user tapped is the speaker they hear. Only an unpinned line
    // falls back to the (locale, gender, tier) default. Without the first term
    // every female button in a language collapsed to one neural voice — the
    // "many buttons, all the same voice" report.
    const edgeTierVoice = voiceId
      ?? edgeVoiceIdForChoice(voicePin, spokenGender)
      ?? (isVoiceLocale(lang)
        ? chatMaleEdgeVoiceId(lang, voicePin, spokenGender, pitchTier)
        : edgeVoiceIdForTier(lang, spokenGender, pitchTier));
    const edgeTierProsody = edgeProsodyForTier(pitchTier);
    const np = emotionProsody(emotion, value);
    /**
     * Speak the tail of a line this tier already started. Retries the MP3 tier
     * once for just the remainder; the browser voice may only take the tail
     * when it provably lands on the SAME sink. Owner 2026-11-23: "the voice
     * sometimes jump from speaker a then speaker b in my PC." This path only
     * runs after the MP3 tier was already audible, and <audio> is explicitly
     * pinned to the default sink (startHtmlAudioOnDefaultSpeakers/setSinkId)
     * while speechSynthesis has no setSinkId at all — under the chat mic's
     * play-and-record session it follows the Windows communications endpoint,
     * so a mid-line fallback to synth literally moved the rest of one reply to
     * a different speaker. One line, one sink.
     */
    const speakRemainderInChain = (rest: string): void => {
      void speakGtts(rest, {
        lang,
        tl: ttsTl,
        rate: gttsRateFor(np.rate),
        // Keep the character's pitch on a resumed tail, or the second half of
        // the sentence would come back in a different voice.
        pitchBias: gttsPitchForLang(lang, characterId, spokenGender, voicePin),
        pinSinkBeforePlay: true,
        onPlaying: () => { pinVoiceTier(voiceIdentity, 'gtts'); onHeard(); markVoiceStarted(); reportVoiceStatus('gtts', true, 'google-tts resuming'); },
      }).then(() => {
        reportVoiceStatus('gtts', true, 'google-tts resume finished');
        settle();
      }).catch((e: unknown) => {
        if ((e as Error | undefined)?.message === 'canceled') { settle(); return; }
        reportVoiceStatus('gtts', false, (e as Error | undefined)?.message ?? 'google-tts resume failed');
        stopGtts();
        // Owner 2026-11-23: "the voice sometimes jump from speaker a then
        // speaker b in my PC." This tail only runs after the MP3 tier was
        // already audible on the PINNED default sink. The browser voice has no
        // setSinkId: while the chat mic holds play-and-record, Windows sends
        // speechSynthesis to the communications/headset endpoint, so the rest
        // of the same reply would come out of a different speaker. One line,
        // one sink — end it here instead of hopping devices.
        if (micCommsRoutingLatchActive() || !runSynthTail(rest, settle)) settle();
      });
    };
    const runAt = (index: number): void => {
      const hop = hops[index];
      if (!hop) {
        // Rule 3: a button with no speaker of its own must not borrow the
        // other button's woman. The two Cantonese female buttons DO own a
        // device prosody floor (lib/voice-speaker-prosody.ts), so the shared
        // OS speaker is rendered at this button's own base pitch/rate — a
        // different voice to the ear and never silence. Every other
        // shared-speaker choice still fails closed and says so.
        const lockedAtEnd = pinnedVoiceTier(voiceIdentity);
        if (
          neuralOnlyChoice
          && synthProsodyForChoice(lang, voicePin)
          && (!lockedAtEnd || lockedAtEnd === 'synth')
        ) {
          reportVoiceStatus('synth', true, `device voice (prosody floor) ${lang} ${voicePin ?? 'default'}`);
          if (runSynth(settle)) { pinVoiceTier(voiceIdentity, 'synth'); return; }
        }
        if (neuralOnlyChoice) {
          reportVoiceStatus(
            'attempt',
            false,
            `voiceUnavailable — ${lang} ${voicePin ?? 'default'} needs the neural relay`,
          );
        }
        settle();
        return;
      }
      const next = (): void => runAt(index + 1);
      if (hop === 'synth') {
        // Male lines must reach the device voice even while the chat mic holds
        // play-and-record. This hop used to be SKIPPED for male under the mic
        // latch ("often lands on earpiece/BT"), which left only gTTS — one
        // female speaker per `tl`, Referer-blocked in desktop Chrome — so a
        // male reply fetched nothing and stayed silent. Windows routes synth
        // through the default sink here; an audible male voice beats silence.
        if (runSynth(settle)) {
          pinVoiceTier(voiceIdentity, 'synth');
          return;
        }
        next();
        return;
      }
      if (hop === 'gtts') {
        // gTTS has exactly one speaker per language and it is female. A male
        // choice must never be spoken by it, whatever the pin says.
        if (spokenGender === 'male') {
          reportVoiceStatus('gtts', false, 'skipped for a male line — gTTS is a female speaker');
          next();
          return;
        }
        // Plain-HTTPS MP3 tier. Real audio via <audio>, so the iOS hardware
        // silent switch and a blocked Edge socket both stop mattering.
        let tier: Promise<void>;
        /** How much of the line this tier actually spoke before failing. */
        let spokenChars = 0;
        try {
          tier = speakGtts(text, {
            lang,
            tl: ttsTl,
            rate: gttsRateFor(np.rate),
            lead: tic?.text,
            // The endpoint has one voice per language, so character identity is
            // carried by pitch: male companions get a deeper read, female ones a
            // slightly brighter one, and a per-id jitter keeps same-gender cast
            // members from sounding identical.
            pitchBias: gttsPitchForLang(lang, characterId, spokenGender, voicePin),
            // Chat is async (no gesture): pin default sink before play so mic
            // play-and-record does not leave non-Yue / male mute on speakers.
            pinSinkBeforePlay: true,
            onPlaying: () => {
              onHeard();
              markVoiceStarted();
              pinVoiceTier(voiceIdentity, 'gtts');
              // J-103: paint the clause the instant it is AUDIBLE, not when the
              // job was queued. The grace timer in drainSpeech() is only the
              // fallback for a tier that is still fetching, so a healthy line
              // shows its words with its voice instead of one round trip before
              // it (owner 2026-12-13: 「the voice come after the caption for one
              // or two seconds, which is a huge delay」).
              try { dispatchSpeechCaption(openingCaptionClause(text)); } catch { /* ignore */ }
              reportVoiceStatus('gtts', true, 'google-tts playing');
            },
            onProgress: (n) => { spokenChars = n; },
          });
        } catch (err) {
          tier = Promise.reject(err instanceof Error ? err : new Error(String(err)));
        }
        void tier.then(() => {
          reportVoiceStatus('gtts', true, 'google-tts finished');
          settle();
        }).catch((err: unknown) => {
          if ((err as Error | undefined)?.message === 'canceled') { settle(); return; }
          reportVoiceStatus('gtts', false, (err as Error | undefined)?.message ?? 'google-tts failed');
          stopGtts();
          // If this tier died mid-line, do NOT replay the whole sentence in the
          // next voice — that is the "she suddenly switches speaker" effect.
          // Resume from where the audio actually got to.
          if (spokenChars > 0 && spokenChars < text.length) {
            const prefix = text.slice(0, Math.min(spokenChars, text.length)).trim();
            const rest = speechRemainder(text, prefix) || text.slice(spokenChars).trim();
            if (rest) {
              // gTTS already spoke part of this line: pin it before the resume
              // so the remainder can only be the SAME Google speaker (never a
              // synth/Edge voice).
              pinVoiceTier(voiceIdentity, 'gtts');
              reportVoiceStatus('gtts', false, `resuming ${rest.length} chars`);
              speakRemainderInChain(rest);
              return;
            }
          }
          // A locked identity never hops to a different speaker mid-reply or
          // between turns; if gTTS already owns this character, failing closed
          // is safer than suddenly sounding like another TTS voice.
          if (pinnedVoiceTier(voiceIdentity)) {
            settle();
            return;
          }
          next();
        });
        return;
      }      if (hop === 'canto-nano') {
        // canto-tts-nano ships one speaker (female). Never voice a male line.
        if (spokenGender === 'male') {
          reportVoiceStatus('canto-nano', false, 'skipped for a male line — single female speaker');
          next();
          return;
        }
        void speakCantoNano(stripVoicedGlyphs(text)).then(() => {
          pinVoiceTier(voiceIdentity, 'canto-nano');
          markVoiceStarted();
          reportVoiceStatus('canto-nano', true, 'canto-tts-nano finished');
          settle();
        }).catch((err: unknown) => {
          if ((err as Error | undefined)?.message === 'canceled') { settle(); return; }
          reportVoiceStatus('canto-nano', false, (err as Error | undefined)?.message ?? 'canto-tts-nano failed');
          if (pinnedVoiceTier(voiceIdentity)) { settle(); return; }
          next();
        });
        return;
      }
      const exprBoost = emotion === 'neutral' ? 1 : 1.12;
      let tier1: Promise<void>;
      try {
        tier1 = speakEdge(text, {
          lang,
          gender: spokenGender,
          character: characterId,
          expressiveness: expr * exprBoost,
          emotion,
          // Emotion strength scales the contour: a strong feeling acts, a faint
          // one holds still (WanLung/Keita have no express-as style at all).
          emotionWeight: value,
          lead: tic,
          // Pitch-tier neural id (Guy/Christopher/WanLung/…) — real male speakers,
          // not a female Google MP3 slowed down. Explicit id also covers female tiers.
          voiceId: edgeTierVoice,
          // Match buildEdgeSsml ceilings (±0.42 rate / ±0.48 pitch). The old
          // ±0.30 pitch clamp crushed deep tier (−0.36 → −0.30) so deep≈mid
          // on device even after edgeProsodyForTier widened the gaps.
          rateDelta: clamp(np.rate * exprScale * amp + edgeTierProsody.rate + rateBias, -0.42, 0.42),
          pitchDelta: clamp(np.pitch * exprScale * amp + edgeTierProsody.pitch, -0.48, 0.48),
          volumeDelta: clamp(np.vol * exprScale * amp, -0.5, 0.5),
          pinSinkBeforePlay: true,
          onPlaying: () => {
            onHeard();
            markVoiceStarted();
            pinVoiceTier(voiceIdentity, 'edge');
            try { rollCaptionsForLine(text); } catch { /* ignore */ }
            reportVoiceStatus('edge', true, 'neural voice playing');
          },
        });
      } catch (err) {
        tier1 = Promise.reject(err instanceof Error ? err : new Error(String(err)));
      }
      void tier1.then(() => {
        reportVoiceStatus('edge', true, 'neural voice finished');
        settle();
      }).catch((err: unknown) => {
        if ((err as Error | undefined)?.message === 'canceled') { settle(); return; }
        reportVoiceStatus('edge', false, (err as Error | undefined)?.message ?? 'edge-tts failed');
        stopEdge();
        // J-213: if Edge was the locked speaker (it already made sound for
        // this identity, or an earlier line did), never hop to gTTS/synth —
        // that is the "changed to another TTS voice" report. Fail closed.
        if (pinnedVoiceTier(voiceIdentity)) {
          settle();
          return;
        }
        // Edge never started (e.g. relay 403/502 before audio): the first
        // audible tier will pin the identity, so a pre-audio fallback is safe.
        next();
        return;
      });
    };
    runAt(0);
  };

  // J-213: OpenAI is only attempted while this identity is unpinned or already
  // pinned to OpenAI. A character locked to the free chain never gets swapped
  // to ChatGPT voice mid-session; a failed OpenAI attempt after it started
  // pins openai and fails closed instead of falling to another speaker.
  const openAiAllowed = useOpenAi
    && !voiceId
    && (() => {
      const locked = pinnedVoiceTier(voiceIdentity);
      return !locked || locked === 'openai';
    })();
  if (openAiAllowed) {
    let tier0: Promise<void>;
    try {
      tier0 = speakOpenAi(text, {
        lang,
        gender: characterVoiceGender(characterId),
        character: characterId,
        emotion,
        expressiveness: expr,
        pinSinkBeforePlay: true,
        onPlaying: () => {
          onHeard();
          markVoiceStarted();
          pinVoiceTier(voiceIdentity, 'openai');
          try { rollCaptionsForLine(text); } catch { /* ignore */ }
          reportVoiceStatus('openai', true, 'chatgpt voice playing');
        },
      });
    } catch (err) {
      tier0 = Promise.reject(err instanceof Error ? err : new Error(String(err)));
    }
    void tier0.then(() => {
      pinVoiceTier(voiceIdentity, 'openai');
      reportVoiceStatus('openai', true, 'chatgpt voice finished');
      settle();
    }).catch((err: unknown) => {
      if ((err as Error | undefined)?.message === 'canceled') { settle(); return; }
      reportVoiceStatus('openai', false, (err as Error | undefined)?.message ?? 'openai-tts failed');
      if ((err as { name?: string } | undefined)?.name === 'NotAllowedError') armGestureReplay('openai not-allowed');
      stopOpenAi();
      if (pinnedVoiceTier(voiceIdentity) === 'openai') { settle(); return; }
      runFreeChain();
    });
    return;
  }

  runFreeChain();
  };

  // Loading um / ha / think / search body stubs already settled above.
  // Lead um/think/search tics were stripped earlier — never play um.mp3 here.
  let leadKind = tic ? emotionClipKind(tic.text, 'lead') : null;
  if (leadKind === 'um' || leadKind === 'think' || leadKind === 'search') {
    tic = undefined;
    leadKind = null;
  }
  const lineKind = leadKind ? null : emotionClipKind(text, 'line');
  if (lineKind === 'um' || lineKind === 'think' || lineKind === 'search') {
    settle();
    return;
  }
  // A non-first sentence is plain speech: it may not be replaced by an emotion
  // burst (the reply already led with one) and must never settle as a clip.
  const clipKind = sentenceLead ? (expressKind ?? leadKind ?? lineKind) : null;
  if (clipKind) {
    // J-213 × J-214: the burst speaks in the identity's delivery gender, not
    // blindly the companion's canonical gender, so a male-picked voice never
    // gets a female-voice burst (and vice versa).
    const gender = voiceIdentity.deliveryGender;
    const caption = leadKind && tic ? tic.text : text;
    const bodyIsBurst = () => burstSkipsTts(emotionClipKind(text, 'line'));
    const burstFile = emotionClipPath(characterId, lang, gender, clipKind);
    void playVoiceClip(burstFile, caption, () => markVoiceStarted()).then(() => {
      if (!speechAlive()) { settle(); return; }
      if (lineKind || bodyIsBurst()) { settle(); return; }
      // The lead already played from a file. The sentence after it may use TTS.
      tic = undefined;
      beginTts();
    }).catch((err: unknown) => {
      if (!speechAlive() || (err as Error | undefined)?.message === 'canceled') { settle(); return; }
      if (leadKind) tic = undefined;
      // A laugh / giggle / wow stays a clip. Missing burst file: speak the body
      // when there is one; otherwise stay quiet (never fall through to um TTS).
      if (burstSkipsTts(leadKind) || burstSkipsTts(lineKind) || bodyIsBurst()) {
        if (leadKind && text.trim() && !bodyIsBurst()) beginTts();
        else settle();
        return;
      }
      beginTts();
    });
  } else {
    beginTts();
  }
  });
}

function performClip(job: SpeechJob): Promise<void> {
  return new Promise((resolve) => {
    const epoch = lineQueue.epochNow();
    stopThinkingSound();
    unlockAudio();
    const file = job.clipFile;
    if (!file) { resolve(); return; }
    if (job.sfxOnly) {
      if (isMasterMuted() || !sfxEnabled()) { resolve(); return; }
    } else if (!voiceOutputAllowed()) {
      resolve();
      return;
    }
    void playVoiceClip(file, job.text, () => markVoiceStarted()).then(() => resolve()).catch((err: unknown) => {
      if (lineQueue.epochNow() !== epoch || (err as Error | undefined)?.message === 'canceled' || job.clipOnly) {
        resolve();
        return;
      }
      void performSpeak(job.text, job.characterId, job.lang).then(() => resolve());
    });
  });
}

/**
 * Select-page greeting in one exact Edge neural id.
 * Must NOT fall through to speechSynthesis when Edge is healthy: that tier
 * cannot name Edge voices and collapses every dead/failed button to the same
 * OS voice (Mon: many # buttons, only one sound).
 *
 * Edge is dead for everyone now (its endpoint 403s the published client token
 * server-side), so the real sequence is: audition the HTTP MP3 tier inside the
 * tap gesture — the only tier that survives a blocked socket AND the iOS
 * hardware silent switch — and let Edge interrupt it if Edge ever works again.
 * Exactly one tier speaks: whoever starts first halts the other.
 */

/**
 * Select-page greeting. Pass `line` to speak a specific sentence instead of the
 * rotating card-greet bank. Character / voice / language taps leave `line`
 * unset so successive presses cycle Hi / Hello / Hey / …
 *
 * `choiceId` names one of the real voices (a Google `tl` region, see
 * voice-capability.ts). The greeting auditions exactly that speaker, so the
 * button the user tapped is the voice they hear.
 *
 * TAP ONLY + single flight (owner report 2026-11-25). Callers must reach this
 * from a deliberate activation (click / Enter / Space), never from scroll,
 * wheel, drag, focus or viewport visibility. Every call retires the previous
 * greeting before the new one can start: `stopSpeakingForCardAudition()` cuts
 * the other tiers, `cardAuditionGeneration` retires their async fallbacks, and
 * `cardGreetGate` rejects a same-card double-tap so a stutter cannot queue two.
 */
export function playVoiceGreeting(
  characterId: string,
  lang: Lang,
  choiceId: string,
  line?: string,
): void {
  if (!selectAuditionAllowed()) return;
  // Single-flight claim BEFORE anything is stopped: a same-card double-tap
  // must leave the greeting already in progress untouched.
  const key = `${characterId}|${lang}|${choiceId}`;
  if (cardGreetGate.begin('tap', key) === null) return;
  unlockAudioForCardAudition();
  stopSpeakingForCardAudition();
  const auditionGen = ++cardAuditionGeneration;
  const stale = () => auditionGen !== cardAuditionGeneration;
  // DO NOT reintroduce audible insurance / gesture "robot" clips for card
  // greets — owner regression many times (robot+female double, then robot-only).
  // Prefer silence until real gTTS/Edge TTS over any local hello/hihi insurance.
  ensureCompanionPlaybackRoute();
  // #528: align OS default output with chat before gesture-bound gTTS (not synth warm-up).
  void primeDefaultSpeakerBeforeSynth();
  // Rotate a short phrase bank so re-taps do not always say the same Hello.
  const text = line?.trim() ? line.trim() : nextCardGreetPhrase(lang);
  // Companion gender is the fallback; a tapped male/female button wins so
  // pitchBias matches the shipping voice the user selected.
  const companionGender = characterVoiceGender(characterId);
  const delivery = deliveryGenderForChoice(lang, choiceId, companionGender);
  // Same line→speaker rule as chat: with no saved pin, a Mandarin female
  // speaks her cast region, so tapping two different cards is not one woman.
  // The picker saves a voice BEFORE greeting, so a real pick still wins.
  const lineChoice = voicePickFor(lang, delivery)
    ? choiceId
    : effectiveVoiceChoiceId(lang, characterId);
  const tl = tlForChoice(lang, lineChoice);
  // A relay male button IS an Edge voice. It must never be spoken by the gTTS
  // tier — that speaker is a woman, the exact "male button, female voice"
  // report — so the MP3 tier is not started at all for these choices.
  const choice = voiceChoiceById(choiceId);
  // An `edge:` id IS a relay male choice even when the relay/breaker gate makes
  // `voiceChoiceById` return undefined; skipping the MP3 tier by id keeps a
  // gated male choice from falling to the female Google speaker.
  const relayMale = choice?.engine === 'edge' || choiceId.startsWith('edge:');
  const relayEdgeVoice = choice?.edgeVoiceId;
  // A relay FEMALE choice (Xiaoyi) is an Edge voice too. The old `!relayMale`
  // guard made `neuralOnly` false for her, so when the relay failed she was
  // "salvaged" by the device voice — another woman under her label. The prefix
  // keeps that true while a breaker cooldown makes `voiceChoiceById` undefined.
  const edgeFemale = (choice ? choice.engine === 'edge' && choice.deliveryGender === 'female' : false)
    || (choiceId.startsWith('edge:') && isFemaleNeuralVoice(choiceId.slice(5)));
  /**
   * RULE 3 (owner's third "same voice" report): this button's Google `tl`
   * resolves to a speaker another enabled button already owns, so the MP3 tier
   * would play that other woman under this label. Edge is its only tier; gTTS
   * and the shared device voice are refused rather than fail open.
   */
  const neuralOnly = isVoiceLocale(lang)
    && (buttonCannotUseGtts(lang, choiceId) || edgeFemale);
  /**
   * NEURAL FIRST whenever the relay can carry the button's own id.
   *
   * Owner 2026-12-10 ("the voice test always voice out different kind of
   * female voices"): gTTS and Edge used to be started in PARALLEL for a hosted
   * button, and whichever element fired `onplay` first claimed the speaker. The
   * two tiers are different women (Google `tl` speaker vs the button's Edge
   * id), so the same button spoke a different person from one tap to the next —
   * a pure network-timing race. The neural id is the button's unique speaker
   * (see tts-button-registry), so it leads whenever the relay is usable; gTTS
   * becomes the sequential fallback only after Edge has actually failed.
   * With no relay, gTTS starts alone. One tap starts at most one of them, so
   * the speaker can no longer depend on which network answered first.
   *
   * The Cantonese pair is the same rule (owner 2026-12-08): `tl=yue` and
   * `tl=yue-HK` are ONE Google MP3, so starting it first collapsed both
   * buttons onto the shared Google woman.
   */
  const edgePlayable = edgeRelayAvailable();
  const neuralFirst = !relayMale && isVoiceLocale(lang) && edgePlayable;
  let session = 0;
  /** Set by whichever tier actually starts, so the loser can bail out. */
  let spokenBy: 'edge' | 'gtts' | 'synth' | null = null;
  /** True until the MP3 tier's promise settles (success or fail). */
  let gttsPending = !relayMale && !neuralOnly && !neuralFirst;
  /**
   * Fires if NO tier has started shortly after the tap. Edge 403s instantly, so
   * without this the synth fallback ran on nearly every greeting and talked over
   * the MP3 tier — two different voices at once, which is the "she jumped to
   * another speaker" report.
   */
  // Assigned after onStart is defined; cleared when any tier starts speaking.
  // eslint-disable-next-line prefer-const -- set below once greet tiers are wired
  let edgeGrace: ReturnType<typeof setTimeout> | undefined;
  const onStart = (tier: 'edge' | 'gtts' | 'synth') => {
    spokenBy = tier;
    if (edgeGrace) clearTimeout(edgeGrace);
    session = noteSpeechStarted(text);
    markVoiceStarted();
    reportVoiceStatus(tier, true, `greeting ${choiceId}`);
  };
  /**
   * Who owns the speaker in this greeting (see lib/audition-claim.ts).
   *
   * The MP3 and Edge tiers are started together so the tap is audible fast,
   * but a tier that has fired `onplay` is ALREADY speaking; ignoring the loser
   * left both elements playing — the owner's "double voice, two voice
   * overlapping". Taking the speaker now tears the loser's element down, and a
   * superseded greeting (newer tap) cannot claim at all.
   */
  const claim = createAuditionClaim({
    stop: {
      edge: () => stopEdge(),
      gtts: () => stopGtts(),
      synth: () => haltBrowserSynth(),
    },
    isCurrent: () => !stale(),
    onSilenced: (tier, why) => reportVoiceStatus(tier, false, `greeting ${why} ${choiceId}`),
  });
  /**
   * After gTTS/Edge fail: ONE neural retry (gTTS → Edge), then the device
   * voice. Audible insurance clips stay banned (#431), and nothing starts
   * while another tier is in flight — but a path that ends before synth is
   * mute in every browser that sends a Referer with the MP3 load.
   */
  let neuralRetryUsed = false;
  const markGttsDone = () => { gttsPending = false; };
  const greetTier = pitchTierForChoice(choiceId);
  const greetEdgeProsody = edgeProsodyForTier(greetTier);
  const greetGttsOpts = () => ({
    lang,
    tl,
    // Gesture tap: play-first (#424 / #529). pin-before-play muted card greets.
    pinSinkBeforePlay: false,
    gestureTap: true,
    // Male pin: slower pace + deep pitchBias (male delivery, not female mid).
    rate: delivery === 'male' ? 0.90 : 1,
    // Pinned pitch button wins; otherwise the curated per-character tier.
    // Greeting and chat must share this number or the voice "jumps".
    pitchBias: gttsPitchForLang(lang, characterId, companionGender, choiceId),
    onPlaying: () => {
      // Claiming also stops the Edge element, which may already be audible.
      // Returning here without that teardown is the double-voice bug.
      if (!claim.claim('gtts')) return;
      if (!spokenBy) onStart('gtts');
    },
  });
  const greetEdgeOpts = () => ({
    lang,
    gender: delivery,
    pinSinkBeforePlay: false,
    gestureTap: true,
    character: characterId,
    // The tapped button's own Edge id (female and male alike), so the greeting
    // auditions exactly the speaker that button names. `edgeVoiceIdForTier` is
    // only the no-pick fallback — it is one id per (locale, gender).
    voiceId: relayEdgeVoice ?? edgeVoiceIdForChoice(lineChoice, delivery) ?? edgeVoiceIdForTier(lang, delivery, greetTier),
    forcePlain: true,
    expressiveness: 1.15,
    rateDelta: 0.04 + greetEdgeProsody.rate,
    pitchDelta: 0.06 + greetEdgeProsody.pitch,
    onPlaying: () => {
      // Claiming tears the MP3 element down synchronously. The old code only
      // returned early when gTTS owned the line, so the Edge mp3 kept playing
      // over the Google speaker — the owner's overlapping voices.
      if (!claim.claim('edge')) return;
      if (!spokenBy) onStart('edge');
    },
  });
  /**
   * Final hop: the device's own speechSynthesis voice for this language.
   *
   * Only reached after gTTS and Edge have both failed, so it cannot talk over
   * them (the "robot + female double" regression). It is the ONLY tier that
   * still plays when Google answers 404 to a Referer-carrying media load,
   * which is every desktop/Android browser (see lib/voice-audition.ts).
   * Delivery stays with the tapped button: male pin, and deep/mid/bright map
   * onto pace so the six Cantonese buttons do not collapse to one sound.
   */
  const auditionSynth = (tag: string): void => {
    if (stale() || spokenBy) return;
    // Rule 3: a button whose MP3 speaker belongs to another button also shares
    // its device voice. Do not borrow it — UNLESS this button owns a device
    // prosody floor (the two Cantonese women, lib/voice-speaker-prosody.ts):
    // then the same OS speaker is rendered at a different base pitch/rate, so
    // it is this button's own rendering, not the other button's, and the
    // button is never silent. Every other shared-speaker choice still fails
    // closed here.
    if (neuralOnly && !synthProsodyForChoice(lang, choiceId)) {
      reportVoiceStatus('attempt', false, `voiceUnavailable — ${lang} ${choiceId} needs the neural relay`);
      return;
    }
    const route = auditionRoute({
      locale: lang,
      gtts: false, // already failed above; this hop is the remainder
      edge: false,
      synth: typeof speechSynthesis !== 'undefined',
      voices: typeof speechSynthesis !== 'undefined' ? speechSynthesis.getVoices() : [],
    });
    if (!route.playable) {
      reportVoiceStatus('synth', false, `no playable engine (${tag}) ${choiceId}`);
      return;
    }
    if (!claim.claim('synth')) return;
    reportVoiceStatus('synth', true, `device voice (${tag}) ${choiceId} · ${route.reason}`);
    onStart('synth');
    synthSpeak(
      text,
      characterId,
      lang,
      'neutral',
      1,
      undefined,
      1,
      undefined,
      () => { if (session) finishLipSync(session); },
      delivery,
      0.7,
      true,
      greetEdgeProsody.rate * 0.9,
      choiceId,
    );
  };
  const runSynthAudition = (tag: string) => {
    if (stale()) return;
    if (spokenBy || gttsPending) return;
    // Rule 3: no gTTS retry for a button whose MP3 speaker belongs to another
    // button. A device voice is allowed only when this button owns a prosody
    // floor (the two Cantonese women) — that renders the shared speaker at
    // this button's own pitch/rate instead of borrowing the other woman's
    // identical delivery, and it keeps the button audible.
    if (neuralOnly) {
      if (synthProsodyForChoice(lang, choiceId)) { auditionSynth(tag); return; }
      reportVoiceStatus('attempt', false, `voiceUnavailable — ${lang} ${choiceId} needs the neural relay`);
      return;
    }
    // A relay male button has NO gTTS fallback: the Google speaker for this
    // language is a woman, so retrying there would reproduce the reported bug.
    if (neuralRetryUsed || relayMale) {
      auditionSynth(tag);
      return;
    }
    neuralRetryUsed = true;
    reportVoiceStatus('gtts', false, `greeting neural retry (${tag}) ${choiceId}`);
    gttsPending = true;
    void speakGtts(text, greetGttsOpts()).then(() => {
      markGttsDone();
      if (session) finishLipSync(session);
    }).catch((e: unknown) => {
      markGttsDone();
      if ((e as Error | undefined)?.message === 'canceled') return;
      reportVoiceStatus('gtts', false, (e as Error | undefined)?.message ?? 'greeting gtts retry failed');
      if (spokenBy === 'gtts') {
        spokenBy = null;
        // The claim must forget a tier that died, or the device voice can
        // never take over (claim is exclusive).
        claim.release('gtts');
      }
      if (spokenBy) return;
      // Breaker open = Edge is known 403; go straight to the device voice
      // instead of burning its 3.5s socket timeout first.
      if (edgeEndpointsDead()) { auditionSynth(`${tag} edge dead`); return; }
      // Ignore open breaker for this one card-greet salvage hop.
      try { resetEdgeHealth(); } catch { /* ignore */ }
      void speakEdge(text, greetEdgeOpts()).then(() => {
        if (session) finishLipSync(session);
      }).catch((err: unknown) => {
        if ((err as Error | undefined)?.message === 'canceled') return;
        reportVoiceStatus('edge', false, (err as Error | undefined)?.message ?? 'greeting edge retry failed');
        auditionSynth(tag);
      });
    });
  };
  // Start the HTTP tier first and synchronously inside the gesture — EXCEPT for
  // the two Cantonese female buttons, whose Google `tl` is one shared speaker.
  // There the neural id speaks first and the MP3 tier is only HiuMaan's
  // fallback (started by `runSynthAudition` once Edge has failed). Starting it
  // here for them is what made both buttons the same Google woman.
  if (!relayMale && !neuralOnly && !neuralFirst) void speakGtts(text, greetGttsOpts()).then(() => {
    markGttsDone();
    if (session) finishLipSync(session);
  }).catch((e: unknown) => {
    markGttsDone();
    if ((e as Error | undefined)?.message === 'canceled') {
      if (!stale() && !spokenBy && !neuralRetryUsed) {
        queueMicrotask(() => {
          if (stale() || spokenBy) return;
          runSynthAudition('greeting gtts canceled salvage');
        });
      }
      return;
    }
    reportVoiceStatus('gtts', false, (e as Error | undefined)?.message ?? 'greeting gtts failed');
    // gTTS may have claimed the line then died — clear so neural retry can save.
    if (spokenBy === 'gtts') {
      spokenBy = null;
      claim.release('gtts');
    }
    if (spokenBy) return;
    runSynthAudition('greeting fallback');
  });
  /**
   * Edge failing is the NORMAL case now (its endpoint rejects the client token
   * server-side). Its failure must not start a synth fallback while the MP3
   * tier is mid-sentence — that is a second, different voice talking over the
   * first. Only fall through when nothing has spoken at all.
   */
  const onEdgeFail = (why: string) => {
    const edgeClaimed = spokenBy === 'edge';
    if (spokenBy === 'edge') {
      spokenBy = null;
      claim.release('edge');
    }
    if (spokenBy) return; // gtts owns the line
    const finish = () => {
      if (stale()) return;
      if (spokenBy) return;
      reportVoiceStatus('edge', false, why);
      runSynthAudition(edgeClaimed ? 'greeting edge claim-then-die' : 'greeting fallback');
    };
    if (gttsPending) {
      const wait = () => {
        if (stale()) return;
        if (spokenBy) return;
        if (gttsPending) {
          setTimeout(wait, 35);
          return;
        }
        finish();
      };
      wait();
      return;
    }
    finish();
  };
  // Give the MP3 tier a moment to prove itself before declaring silence: Edge
  // 403s immediately, so without this the synth fallback fires on virtually
  // every greeting, overlapping the MP3 tier. Only when gTTS is the PRIMARY
  // tier (`neuralFirst` false): with the relay leading, the timer would start
  // the Google woman over a merely-slow neural line — a different speaker.
  if (!neuralFirst) {
    edgeGrace = setTimeout(() => {
      if (stale()) return;
      if (spokenBy || gttsPending) return;
      runSynthAudition('greeting fallback (no tier started)');
    }, 2200);
  }
  // Edge still wins if it ever answers again: onPlaying halts the other tiers.
  // No relay right now = Edge cannot produce its own speaker. Do not start a
  // tier that can only fail: a male / neural-only button goes straight to its
  // own fallback, and a hosted button is already speaking on its Google tier.
  if (!edgePlayable) {
    if (relayMale || neuralOnly) queueMicrotask(() => runSynthAudition('greeting no relay'));
    return;
  }
  void speakEdge(text, greetEdgeOpts()).then(() => {
    clearTimeout(edgeGrace);
    if (session) finishLipSync(session);
  }).catch((err: unknown) => {
    clearTimeout(edgeGrace);
    if ((err as Error | undefined)?.message === 'canceled') return;
    onEdgeFail((err as Error | undefined)?.message ?? `greeting failed ${choiceId}`);
  });
}

export function previewLibraryClip(folder: ClipFolder, gender: VoiceClipGender, file: string, lang: Lang): void {
  // Same mute gate as playVoiceGreeting / previewVoiceChoice: never cut speech or
  // enqueue a clip while Mute All / Voice replies are off (EmotionClipRow taps).
  if (!voiceOutputAllowed()) return;
  const path = clipLibraryFile(folder, gender, file);
  if (!path) return;
  stopSpeaking();
  unlockAudio();
  enqueueSpeechJob({
    kind: 'clip',
    text: file.replace(/\.mp3$/, ''),
    characterId: 'preview',
    lang,
    intensity: 1,
    clipFile: path,
    clipOnly: true,
  });
  drainSpeech();
}

/**
 * Tap-to-hear a canonical emotion burst on the select board.
 * Plays the file only. It does not synthesize the burst with live TTS.
 */
export function previewEmotionClip(lang: Lang, gender: 'female' | 'male', kind: BurstClipKind): void {
  previewLibraryClip(lang, gender, `${kind}.mp3`, lang);
}

export function playSelectGreeting(characterId: string, lang: Lang, gender: 'female' | 'male'): void {
  if (!voiceOutputAllowed()) return;
  const kind = nextGreetingKind();
  unlockAudio();
  enqueueSpeechJob({
    kind: 'clip',
    text: greetingText(lang, kind),
    characterId,
    lang,
    intensity: 1,
    clipFile: clipFile(lang, gender, kind),
  });
  drainSpeech();
}

/**
 * Sing (r2026-10-03.40) — a melodic delivery of `text`: each clause becomes
 * one note of the SONG_MELODY contour, legato and slightly slower, joy
 * prosody underneath, her/his own voice. Neural path sends per-clause SSML
 * pitch deltas; the browser fallback replays the same contour as per-utterance
 * pitch multipliers. Callers gate on voiceEnabled().
 */
export function sing(text: string, characterId: string, lang: Lang): void {
  // Same gate as speak(): singing is chat-room output and must not start on a
  // page the owner left (see lib/chat-speech-gate.ts).
  if (!chatSpeechGateOpen()) return;
  const cleaned = cleanForSpeech(text);
  if (!cleaned || !voiceOutputAllowed()) return;
  enqueueSpeechJob({ kind: 'sing', text: cleaned, characterId, lang, intensity: 1 });
  drainSpeech();
}

function performSing(text: string, characterId: string, lang: Lang): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const settle = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    stopThinkingSound();
    text = cleanForSpeech(text);
    if (!text || !voiceOutputAllowed()) { settle(); return; }
    unlockAudio();
    const expr = EXPRESSIVENESS[characterId] ?? 1;
    // J-213: singing is the SAME character in the SAME voice as chat. Resolve
    // the one identity (pinned/tapped choice → Edge id + gTTS tl) and obey the
    // runtime pin, instead of picking the per-character cast voice on another
    // tier while chat is on the pinned button / Google speaker.
    const voicePin = effectiveVoiceChoiceId(lang, characterId);
    const singIdentity = resolveVoiceLockIdentity(characterId, lang, voicePin);
    const gender = singIdentity.deliveryGender;
    const singTl = tlForChoice(lang, voicePin);
    const singVoiceId = singIdentity.edgeVoiceId;
    const edgeOn = neuralEnabled() && typeof WebSocket !== 'undefined' && !edgeEndpointsDead();
    const neuralOnly = gender !== 'male'
      && isVoiceLocale(lang)
      && buttonCannotUseGtts(lang, voicePin);
    const baseHops = freeVoiceHops(lang, {
      cantoNano: false,
      edge: edgeOn,
      preferMale: gender === 'male',
      preferEdge: true,
      neuralOnly,
    });
    const hops = hopsForVoiceLock(baseHops, pinnedVoiceTier(singIdentity));
    const runAt = (index: number): void => {
      const hop = hops[index];
      if (!hop) { settle(); return; }
      const next = () => runAt(index + 1);
      if (hop === 'synth') {
        const locked = pinnedVoiceTier(singIdentity);
        if (locked && locked !== 'synth') { settle(); return; }
        if (typeof speechSynthesis === 'undefined') { settle(); return; }
        try {
          synthSpeak(text, characterId, lang, 'joy', expr, undefined, 1, SONG_MELODY, settle);
          pinVoiceTier(singIdentity, 'synth');
          reportVoiceStatus('synth', true, 'browser voice queued (singing)');
        } catch (err2) {
          reportVoiceStatus('synth', false, (err2 as Error | undefined)?.message ?? 'browser voice failed');
          settle();
        }
        return;
      }
      if (hop === 'gtts') {
        if (gender === 'male') { next(); return; }
        const locked = pinnedVoiceTier(singIdentity);
        if (locked && locked !== 'gtts') { settle(); return; }
        void speakGtts(text, {
          lang,
          tl: singTl,
          pitchBias: gttsPitchForLang(lang, characterId, gender, voicePin),
          onPlaying: () => {
            pinVoiceTier(singIdentity, 'gtts');
            noteSpeechStarted(text);
            markVoiceStarted();
            reportVoiceStatus('gtts', true, 'google-tts singing');
          },
        }).then(() => settle()).catch((err: unknown) => {
          if ((err as Error | undefined)?.message === 'canceled') { settle(); return; }
          stopGtts();
          // Once this character's voice is pinned, never hop to another tier
          // mid-song; a failed first attempt before any pin may try the next
          // tier and pin the one that actually starts.
          if (pinnedVoiceTier(singIdentity)) { settle(); return; }
          next();
        });
        return;
      }
      // edge
      let tier1: Promise<void>;
      try {
        tier1 = speakEdge(text, {
          lang,
          gender,
          character: characterId,
          voiceId: singVoiceId,
          expressiveness: expr,
          melody: SONG_MELODY,
          rateDelta: -0.06,
          pitchDelta: 0.02,
          // r100: singing counts too — a started song marks the voice started
          onPlaying: () => {
            pinVoiceTier(singIdentity, 'edge');
            noteSpeechStarted(text);
            markVoiceStarted();
            reportVoiceStatus('edge', true, 'neural voice playing (singing)');
          },
        });
      } catch (err) {
        tier1 = Promise.reject(err instanceof Error ? err : new Error(String(err)));
      }
      void tier1.then(() => settle()).catch((err: unknown) => {
        if ((err as Error | undefined)?.message === 'canceled') { settle(); return; }
        // endpoint unreachable — only an unpinned first attempt may try the
        // next tier; a locked identity stays on its speaker or fails closed.
        stopEdge();
        if (pinnedVoiceTier(singIdentity)) { settle(); return; }
        next();
      });
    };
    runAt(0);
  });
}

/**
 * A poke SFX outranks speech: cut the line, play the clip alone, then continue
 * the reply where it was cut. Shared by the rail chips and body pokes so both
 * paths obey the same priority + resume contract.
 */
export function playPokeSfxPriority(file: string): void {
  const hold = pauseSpeechForOverlay();
  const clip = ++overlayClipSeq;
  activeOverlayClip = clip;
  clearHeldSpeechTimer();
  playVoiceClipOverlay(file, {
    onEnded: () => {
      // A REPLACED clip's late `ended` must not jump the queue early: two rapid
      // pokes still resume exactly once, after whatever clip is last.
      if (clip !== activeOverlayClip) return;
      activeOverlayClip = 0;
      clearHeldSpeechTimer();
      resumeSpeechAfterOverlay(hold);
    },
  });
  // Belt and braces: if the element is stopped by something else (a gesture
  // clip takes the overlay slot, a dead element never reports), free the reply
  // instead of leaving her silent for the rest of the session.
  heldSpeechTimer = setTimeout(() => {
    heldSpeechTimer = null;
    if (clip !== activeOverlayClip) return;
    activeOverlayClip = 0;
    try { stopVoiceClipOverlay(); } catch { /* ignore */ }
    resumeSpeechAfterOverlay(hold);
  }, SPEECH_HOLD_MAX_MS);
}

/**
 * Poke impact + (only when she is idle) one short spoken reaction.
 *
 * OWNER 2026-12-07, superseding the 2026-11-29 "never cut her" decision:
 *   "the poke voice now overlap with the talking, please show the poke first
 *    and continue the talking after the poke voice. never over lap"
 *
 * Behaviour:
 *   · THE SFX ALWAYS PLAYS, ALONE. When a spoken line is active it is CUT
 *     first (`playPokeSfxPriority` → `pauseSpeechForOverlay`), the impact plays
 *     on the single overlay channel, and the rest of the reply resumes in order
 *     when the clip ends (`resumeSpeechAfterOverlay`). The two are never
 *     audible at the same time — not even for a frame.
 *   · SPEECH ONLY WHEN GENUINELY IDLE. `allowSpeech` is the chat panel's read
 *     of "no turn in flight"; the queue check here is the guard that always
 *     applies, so even a caller that forgets the flag cannot talk over her.
 *   · A PERFORMANCE BED (dance / sing) is not spoken speech: the impact still
 *     goes over it and the bed keeps playing (owner: don't derail what she is
 *     doing).
 *   · A HAND GRAB (`allowSpeech: false`) is SFX only, under the same rule.
 *
 * The idle impact plays on the warmed overlay so it starts the reaction
 * before the words (impact at t=0, words after) and stays inside
 * POKE_REACTION_MS (1200ms, poke-hit.ts).
 */
export function playPokeBurst(
  characterId: string,
  lang: Lang,
  zone?: string,
  pokeN = 0,
  opts?: { allowSpeech?: boolean },
): void {
  unlockAudio(); // t786: poke is a user gesture — re-prime before audio
  const gender = characterVoiceGender(characterId);
  const z = zone || 'torso';
  const file = recordedPokeClip(gender, z);
  const audibleSfx = sfxEnabled();
  if (!voiceOutputAllowed()) {
    // Voice replies are off, so there is no line to protect: the impact clip
    // is the whole reaction. Still one shot, still zone-correct.
    if (!audibleSfx) return;
    playVoiceClipOverlay(file, { onEnded: () => markVoiceStarted() });
    return;
  }
  // `speechPending()` covers a line still queueing AND the hold created by a
  // previous poke (so a second tap replaces the clip instead of queueing a
  // spoken reaction); `isSpeaking()` covers audio that already started.
  const lineActive = speechPending() || isSpeaking();
  if (lineActive || isLibraryClipAudible() || opts?.allowSpeech === false) {
    // SFX ONLY, WITH PRIORITY — cut first, resume after (never overlap).
    if (audibleSfx) playPokeSfxPriority(file);
    return;
  }
  // J-187: idle body poke used to enqueue the clip on the serial speech queue,
  // which built a new Audio at tap time and waited behind any TTS fetch. The
  // overlay channel is the warmed take (same as the rail) and starts in the
  // tap turn.
  if (audibleSfx) playPokeSfxPriority(file);
  // Impact first, words after. `mustBeHeard` keeps the line alive if a stale
  // song-bed flag is still set when speak() runs (it ends the bed instead of
  // dropping the line).
  // J-118: the words follow the voice. Male companions speak the male bank, so
  // a man's TTS is not reading "Hehe, that tickles" (owner: 「change the poke
  // voice of male characters」).
  //
  // J-125: the male and female poke used to share `{ surprise: 0.62 }` at
  // intensity 1.05. On a man that contour lifts WanLung by +0.2126 pitch — the
  // "super ugly" male poke (edge-cast.ts: a positive lift on a male neural
  // reads as female). `pokeProsodyFor()` keeps the owner-approved female
  // reaction byte-identical and drops the pitch contour for a man (neutral
  // pitch + a small pace lift). The words from J-118 stay: the words should
  // match the voice, but the pitch contour must never come back for a man.
  const line = pokeSpeechLine(z, lang, pokeN, gender);
  const prosody = pokeProsodyFor(gender);
  speak(line, characterId, lang, prosody.emotionHints, undefined, prosody.intensity, prosody.rateBias, {
    mustBeHeard: true,
    // Recovery 2026-12-14: `neutralPitch` is a separate instruction from "no hints". Without
    // it, `speak()` merges the line's OWN words into the hints and two of the
    // seven authored male lines lift themselves (+0.2025 en, +0.1210 ja) — the
    // rejected contour, from the words rather than the caller.
    ...(prosody.neutralPitch ? { neutralPitch: true } : {}),
  });
}
/** Funny-path laugh: queue a CLIP_LIBRARY laugh/giggle/smile before the reply TTS. Never speaks hehe. */
export function playLaughBurst(characterId: string, lang: Lang): void {
  if (typeof window === 'undefined') return;
  if (isMasterMuted() || !sfxEnabled()) return;
  unlockAudio();
  const file = recordedLaughClip(characterVoiceGender(characterId), lang);
  // J-214: this funny-path clip already fills the vocal-expression slot for
  // the turn; the reply speak() that follows must not stack a second burst.
  noteEmotionExpression(characterId, 'laugh');
  enqueueSpeechJob({
    kind: 'clip',
    text: 'laugh',
    characterId,
    lang,
    intensity: 1,
    clipFile: file,
    clipOnly: true,
    sfxOnly: true,
  });
  drainSpeech();
}


/**
 * Audition one of the real voices: a Google `tl` speaker, or an Edge neural
 * voice carried by the TTS relay (the restored male buttons).
 *
 * A gTTS choice previews the exact speaker chat will use. An Edge choice
 * previews the exact neural id the relay was verified to return, and never
 * falls back to gTTS — that speaker is a woman, which is the "male button,
 * female voice" report.
 */
export function previewVoiceChoice(locale: Lang, choiceId: string): Promise<void> {
  if (!selectAuditionAllowed()) return Promise.resolve();
  // Same tap-only single flight as card greets: a preview retires the greeting
  // (or previous preview) already speaking, and a double-tap is one audition.
  if (cardGreetGate.begin('tap', `preview|${locale}|${choiceId}`) === null) return Promise.resolve();
  unlockAudioForCardAudition();
  stopSpeakingForCardAudition();
  const auditionGen = ++cardAuditionGeneration;
  const stale = () => auditionGen !== cardAuditionGeneration;
  // DO NOT reintroduce audible insurance / gesture "robot" clips for voice
  // previews — same owner regression as playVoiceGreeting (robot+neural double).
  ensureCompanionPlaybackRoute();
  void primeDefaultSpeakerBeforeSynth();
  // Delivery gender from the tapped button (male pin → male pace/pitch).
  const tl = tlForChoice(locale, choiceId);
  const previewGender = deliveryGenderForChoice(locale, choiceId, 'female');
  // Relay male buttons are EDGE voices; the gTTS tier must not start for them
  // (its speaker is a woman — the exact bug this restore fixes). The id prefix
  // also carries that fact while the relay gate hides the choice.
  const choice = voiceChoiceById(choiceId);
  const relayMale = choice?.engine === 'edge' || choiceId.startsWith('edge:');
  const relayEdgeVoice = choice?.edgeVoiceId;
  // A relay FEMALE choice (Xiaoyi) is Edge-only. Without this she slipped past
  // `neuralOnly` (because `relayMale` absorbed every edge id) and the device
  // voice spoke another woman when the relay failed.
  const edgeFemale = (choice ? choice.engine === 'edge' && choice.deliveryGender === 'female' : false)
    || (choiceId.startsWith('edge:') && isFemaleNeuralVoice(choiceId.slice(5)));
  // Rule 3 buttons (HiuGaai, Xiaoyi) have no Google speaker of their own: gTTS
  // would play the woman another button already owns.
  const neuralOnly = isVoiceLocale(locale)
    && (buttonCannotUseGtts(locale, choiceId) || edgeFemale);
  // NEURAL FIRST whenever the relay can carry the button's own id — same one
  // rule as `playVoiceGreeting` (owner 2026-12-10). Starting gTTS and Edge in
  // parallel let network timing pick between two different women on the same
  // button; the neural id is the button's unique speaker, so it leads and gTTS
  // is only a sequential fallback after Edge has failed.
  const edgePlayable = edgeRelayAvailable();
  const neuralFirst = !relayMale && isVoiceLocale(locale) && edgePlayable;
  // Same rotating short greet as select-board voice cards.
  const text = nextCardGreetPhrase(locale);
  let spokenBy: 'edge' | 'gtts' | 'synth' | null = null;
  let gttsPending = !relayMale && !neuralOnly && !neuralFirst;
  let neuralRetryUsed = false;
  const markGttsDone = () => { gttsPending = false; };
  /**
   * Resolved when this preview's Edge element is silenced by the winning tier
   * (or by a newer audition). speakEdge() cannot settle once its element has
   * been paused, so the returned preview promise would otherwise hang forever.
   */
  let noteEdgeSilenced!: () => void;
  const edgeSilenced = new Promise<void>((resolve) => { noteEdgeSilenced = resolve; });
  /**
   * One speaker, one tier (lib/audition-claim.ts). First tier to make sound
   * wins and the other element is stopped; a retired preview cannot claim.
   */
  const claim = createAuditionClaim({
    stop: {
      edge: () => stopEdge(),
      gtts: () => stopGtts(),
      synth: () => haltBrowserSynth(),
    },
    isCurrent: () => !stale(),
    onSilenced: (tier, why) => {
      reportVoiceStatus(tier, false, `preview ${why} ${choiceId}`);
      if (tier === 'edge') noteEdgeSilenced();
    },
  });
  const previewTier = pitchTierForChoice(choiceId);
  const previewEdgeProsody = edgeProsodyForTier(previewTier);
  const previewGttsOpts = () => ({
    lang: locale,
    tl,
    pinSinkBeforePlay: false,
    gestureTap: true,
    rate: previewGender === 'male' ? 0.90 : 1,
    pitchBias: gttsPitchForLang(locale, 'preview', previewGender, choiceId),
    onPlaying: () => {
      // Claiming stops the Edge element, which may already be audible.
      if (!claim.claim('gtts')) return;
      if (!spokenBy) {
        spokenBy = 'gtts';
        markVoiceStarted();
        reportVoiceStatus('gtts', true, `preview gtts ${choiceId}`);
      }
    },
  });
  const previewEdgeOpts = () => ({
    lang: locale,
    gender: previewGender,
    pinSinkBeforePlay: false,
    gestureTap: true,
    voiceId: relayEdgeVoice ?? edgeVoiceIdForChoice(choiceId, previewGender) ?? edgeVoiceIdForTier(locale, previewGender, previewTier),
    forcePlain: true,
    expressiveness: 1.15,
    rateDelta: 0.04 + previewEdgeProsody.rate,
    pitchDelta: 0.06 + previewEdgeProsody.pitch,
    onPlaying: () => {
      // Claiming tears down the gTTS element synchronously. Only returning
      // early here (the old code) left the Edge mp3 playing over it.
      if (!claim.claim('edge')) return;
      if (!spokenBy) {
        spokenBy = 'edge';
        markVoiceStarted();
        reportVoiceStatus('edge', true, `preview ${choiceId}`);
      }
    },
  });
  /** Final hop: device speechSynthesis for this language (see playVoiceGreeting). */
  const auditionSynth = (tag: string): void => {
    if (stale() || spokenBy) return;
    const route = auditionRoute({
      locale,
      gtts: false,
      edge: false,
      synth: typeof speechSynthesis !== 'undefined',
      voices: typeof speechSynthesis !== 'undefined' ? speechSynthesis.getVoices() : [],
    });
    if (!route.playable) {
      reportVoiceStatus('synth', false, `preview no playable engine (${tag}) ${choiceId}`);
      return;
    }
    if (!claim.claim('synth')) return;
    reportVoiceStatus('synth', true, `preview device voice (${tag}) ${choiceId} · ${route.reason}`);
    spokenBy = 'synth';
    markVoiceStarted();
    synthSpeak(
      text,
      'preview',
      locale,
      'neutral',
      1,
      undefined,
      1,
      undefined,
      undefined,
      previewGender,
      0.7,
      true,
      previewEdgeProsody.rate * 0.9,
      choiceId,
    );
  };
  // Same as playVoiceGreeting: retry gTTS→Edge once, then the device voice.
  const runSynthAudition = (tag: string): Promise<void> => {
    if (stale()) return Promise.resolve();
    if (spokenBy || gttsPending) return Promise.resolve();
    // Rule 3: this button's MP3 speaker belongs to another button. gTTS must
    // not salvage it; the device voice may, but only with this button's own
    // prosody floor (the two Cantonese women) so it is not the other woman's
    // identical rendering — and the button is never silent.
    if (neuralOnly) {
      if (synthProsodyForChoice(locale, choiceId)) { auditionSynth(tag); return Promise.resolve(); }
      reportVoiceStatus('attempt', false, `voiceUnavailable — preview ${locale} ${choiceId} needs the neural relay`);
      return Promise.resolve();
    }
    // Relay male = Edge only. Google's speaker here is female, so no gTTS retry.
    if (neuralRetryUsed || relayMale) {
      auditionSynth(tag);
      return Promise.resolve();
    }
    neuralRetryUsed = true;
    reportVoiceStatus('gtts', false, `preview neural retry (${tag}) ${choiceId}`);
    gttsPending = true;
    return speakGtts(text, previewGttsOpts()).then(() => {
      markGttsDone();
    }).catch((e: unknown) => {
      markGttsDone();
      if ((e as Error | undefined)?.message === 'canceled') return;
      reportVoiceStatus('gtts', false, (e as Error | undefined)?.message ?? 'preview gtts retry failed');
      if (spokenBy === 'gtts') {
        spokenBy = null;
        // The claim must forget a tier that died, or the device voice can
        // never take over (claim is exclusive).
        claim.release('gtts');
      }
      if (spokenBy) return;
      if (edgeEndpointsDead()) { auditionSynth(`${tag} edge dead`); return; }
      try { resetEdgeHealth(); } catch { /* ignore */ }
      return speakEdge(text, previewEdgeOpts()).then(() => undefined).catch((err: unknown) => {
        if ((err as Error | undefined)?.message === 'canceled') return;
        reportVoiceStatus('edge', false, (err as Error | undefined)?.message ?? 'preview edge retry failed');
        auditionSynth(tag);
      });
    });
  };
  // HTTP MP3 tier, started inside the gesture so preview is immediate — but
  // NOT for the shared-speaker Cantonese pair (`neuralFirst`), where the
  // neural id speaks first and gTTS is only HiuMaan's fallback. Exactly one
  // tier speaks: whoever starts first claims the speaker and the loser's
  // element is stopped (lib/audition-claim.ts).
  // Pitch comes from the tapped button (deep/mid/bright), not a character hash.
  // A relay male button never starts this tier at all, and neither does a
  // button whose gTTS `tl` is owned by another button (rule 3): that button's
  // identity exists only on the neural tier (HiuGaai vs HiuMaan).
  const gtts: Promise<void> = relayMale || neuralOnly || neuralFirst ? Promise.resolve() : speakGtts(text, previewGttsOpts()).then(() => {
    markGttsDone();
  }).catch((e: unknown) => {
    markGttsDone();
    if ((e as Error | undefined)?.message === 'canceled') {
      if (!stale() && !spokenBy && !neuralRetryUsed) {
        queueMicrotask(() => {
          if (stale() || spokenBy) return;
          void runSynthAudition('preview gtts canceled salvage');
        });
      }
      return;
    }
    reportVoiceStatus('gtts', false, (e as Error | undefined)?.message ?? 'preview gtts failed');
    if (spokenBy === 'gtts') {
      spokenBy = null;
      claim.release('gtts');
    }
    if (spokenBy) return;
    return runSynthAudition('preview fallback');
  });

  const onPreviewEdgeFail = (why: string): Promise<void> => {
    const edgeClaimed = spokenBy === 'edge';
    if (spokenBy === 'edge') {
      spokenBy = null;
      claim.release('edge');
    }
    const salvage = (): Promise<void> => {
      if (stale() || spokenBy) return Promise.resolve();
      reportVoiceStatus('edge', false, why);
      return runSynthAudition(edgeClaimed ? 'preview edge claim-then-die' : 'preview fallback');
    };
    if (spokenBy) return Promise.resolve();
    if (gttsPending) {
      return new Promise((resolve) => {
        const wait = () => {
          if (stale() || spokenBy) {
            resolve();
            return;
          }
          if (gttsPending) {
            setTimeout(wait, 35);
            return;
          }
          void salvage().finally(resolve);
        };
        wait();
      });
    }
    return salvage();
  };

  // Edge speaks only when the relay can actually carry it. It used to start in
  // parallel with gTTS for every hosted button and let whichever element loaded
  // first claim the speaker — two different women on one button, decided by
  // network timing (owner 2026-12-10). Now the tier is chosen before playback:
  // the button's own neural id when the relay is up, its Google `tl` when not.
  // `edgeSilenced` still settles a branch a newer audition cut.
  const edgeRun: Promise<void> = edgePlayable
    ? speakEdge(text, previewEdgeOpts()).then(() => undefined).catch((err: unknown) => {
      if ((err as Error | undefined)?.message === 'canceled') return undefined;
      return onPreviewEdgeFail((err as Error | undefined)?.message ?? 'preview edge failed')
        .then(() => undefined);
    })
    : Promise.resolve();
  // A male / neural-only button has no gTTS tier to fall back on, so when the
  // relay is absent its own fallback must be scheduled explicitly.
  if (!edgePlayable && (relayMale || neuralOnly)) {
    queueMicrotask(() => { void runSynthAudition('preview no relay'); });
  }
  return Promise.all([gtts, Promise.race([edgeRun, edgeSilenced])]).then(() => undefined);
}

export function previewOsVoice(
  locale: Lang,
  voiceName: string,
  gender: 'female' | 'male',
): Promise<boolean> {
  if (!selectAuditionAllowed()) return Promise.resolve(false);
  unlockAudio(true);
  stopSpeaking();
  primeSynthInGesture(true);
  refresh();
  const voice = resolvePinnedVoice(cached, voiceName, speechLocale(locale));
  if (!voice) return Promise.resolve(false);
  const text = nextCardGreetPhrase(locale);
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const settle = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (ok && isVoiceLocale(locale)) saveOsVoicePin(locale, gender, voiceName, voice.lang);
      resolve(ok);
    };
    try {
      const u = new SpeechSynthesisUtterance(stripVoicedGlyphs(text));
      bindSynthVoice(u, voice, speechLocale(locale));
      u.pitch = 1;
      u.rate = 1;
      u.volume = Math.max(0.2, getPlaybackVolume());
      u.onstart = () => {
        markVoiceStarted();
        reportVoiceStatus('synth', true, `os voice preview ${voiceName}`);
      };
      u.onend = () => settle(true);
      // An OS voice can fail for reasons a page cannot see (no audio device, a
      // language pack that lists but will not synthesize). Report, do not pin.
      u.onerror = (e) => {
        reportVoiceStatus('synth', false, `os voice preview failed: ${(e as SpeechSynthesisErrorEvent).error}`);
        settle(false);
      };
      speechSynthesis.speak(u);
      // Watchdog: a dropped utterance never fires onend or onerror.
      setTimeout(() => settle(false), 6_000);
    } catch (e) {
      reportVoiceStatus('synth', false, (e as Error | undefined)?.message ?? 'os voice preview threw');
      settle(false);
    }
  });
}

/**
 * Loud, clear, multi-sentence sample for gate “Test my sound” / 開聲傾偈.
 * Short one-liners were easy to miss (quiet + too brief).
 */
export const GATE_TEST_LINES: Record<Lang, string> = {
  yue: '喂，聽唔聽到我呀？而家係「開聲傾偈」喇叭同語音測試，我會講多幾句，方便你聽清楚音量同音色。如果聽到呢段說話，就表示喇叭正常，咪高峰同位置可以之後再確認。之後我哋就可以入去傾偈啦，慢慢嚟，唔使急，聽到就撳得聽到我。',
  zh: '喂，你能聽到我嗎？現在是揚聲器和語音測試，我會多說幾句，方便你聽清楚音量和音色。如果你聽得到這段話，就表示喇叭正常，麥克風和位置可以稍後再確認。之後我們就可以進去聊天了，慢慢來，不用著急，聽到了就點「我聽得到」。',
  ja: 'ねえ、聞こえる？いまはスピーカーと声のテストだよ。音量と声の感じが分かるように、もう少し長めに話すね。この声が聞こえたらスピーカーは大丈夫。マイクや位置情報はあとで確認していいよ。このあとチャットに入れるよ。焦らなくていいからね。聞こえたら「聞こえた」を押してね。',
  en: "Hey, can you hear me? This is a speaker and voice-chat test — I'll keep talking for a few more sentences so you can clearly check the volume and tone. If you hear this whole line, your speakers are working; mic and location can wait until after. Then we can head into chat — no rush, take your time. Tap “I can hear” when this is clear.",
};

/** one short happy line per language for the settings self-test (r2026-10-04.75) */
const TEST_LINES: Record<Lang, string> = {
  yue: '喂，聽唔聽到我呀？我而家好開心見到你！',
  zh: '喂，你能聽到我嗎？我現在好開心見到你！',
  ja: 'ねえ、聞こえる？会えて嬉しいな！',
  en: "Hey, can you hear me? I'm so happy to see you!",
};

/**
 * r2026-10-04.75 — one-tap voice self-test from the Settings sheet: forces
 * the iOS gesture unlock and speaks a short line in the current language with
 * the current character's voice. Works even while Voice replies is off (the
 * setting itself is left untouched — only the storage flag is borrowed for
 * the duration of the call, so stopSpeaking() can't cancel the test). If the
 * browser refuses to produce sound, `amoji:voice-blocked` fires and the
 * settings sheet shows the "check silent switch" hint.
 */
export function testVoice(characterId: string, lang: Lang): void {
  // Mute All wins over Voice-replies self-test (never cut speech / probe while muted).
  if (isMasterMuted()) return;
  unlockAudio();
  // The settings button is a user action: it may cut the current line, then
  // speak the test. Restoring the mute flag below must not call stopSpeaking.
  stopSpeaking();
  const wasOn = voiceEnabled();
  if (!wasOn) {
    try { localStorage.setItem(MUTE_KEY, 'on'); } catch { /* ignore */ }
  }
  speak(TEST_LINES[lang] ?? TEST_LINES.en, characterId, lang, { joy: 0.6 });
  if (!wasOn) {
    // Restore only after the queued line leaves the speaker — a synchronous
    // finally used to flip Voice off before performSpeak() ran (total silence).
    void whenSpeechIdle(() => {
      try { localStorage.setItem(MUTE_KEY, 'off'); } catch { /* ignore */ }
    });
  }
}

function withTimeout<T>(p: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(message)), ms);
    p.then(
      (v) => { clearTimeout(t); resolve(v); },
      (e: unknown) => { clearTimeout(t); reject(e instanceof Error ? e : new Error(String(e))); },
    );
  });
}

/**
 * r99: true only when the engine actually STARTED the utterance — onstart is
 * the one signal that sound is truly coming (onend alone can fire after a
 * muted, interrupted, or zero-volume 'start'). A 400ms resume() nudge covers
 * engines that queue the line in a suspended state.
 */
function probeSynth(text: string, characterId: string, lang: Lang): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    if (typeof speechSynthesis === 'undefined') { resolve(false); return; }
    const { voice, pitch, rate } = pickVoice(characterId, lang);
    const shaped = clampBrowserProsody(pitch, rate);
    const u = new SpeechSynthesisUtterance(stripVoicedGlyphs(text) || text);
    bindSynthVoice(u, voice, speechLocale(lang));
    u.pitch = shaped.pitch;
    u.rate = shaped.rate;
    // Self-test must be audible — never inherit a quiet prefs step.
    u.volume = Math.max(0.95, getPlaybackVolume());
    let started = false;
    let done = false;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      clearInterval(nudge);
      clearTimeout(giveUp);
      haltSynthQueue();
      resolve(ok);
    };
    const nudge = setInterval(() => { try { speechSynthesis.resume(); } catch { /* ignore */ } }, 400);
    // Long gate sample needs more than the old 6s give-up.
    const giveUp = setTimeout(() => finish(started), 28_000);
    u.onstart = () => { started = true; };
    u.onend = () => finish(true);
    u.onerror = () => finish(false);
    try { speechSynthesis.resume(); } catch { /* ignore */ }
    speechSynthesis.speak(u);
  });
}

/**
 * Settings self-test. Walks the free chain (gtts → synth → edge, then
 * canto-tts-nano for Yue when that runtime is bundled) and returns every
 * tier it actually tried. Stops at the first tier that speaks.
 */
export async function testVoiceChain(
  characterId: string,
  lang: Lang,
  lineOverride?: string,
): Promise<VoiceTierResult[]> {
  if (isMasterMuted()) {
    return [{ tier: 'edge', ok: false, detail: 'muted' }];
  }
  unlockAudio(true);
  ensureCompanionPlaybackRoute();
  primeSynthInGesture(true);
  // Mic / play-and-record ducks speakers on many phones — force playback route.
  duckExternalAudioForCompanion();
  // Gate hear-check must be unmistakable: full element volume for this probe only.
  forcePlaybackVolume(1);
  const wasOn = voiceEnabled();
  if (!wasOn) {
    try { localStorage.setItem(MUTE_KEY, 'on'); } catch { /* ignore */ }
  }
  const results: VoiceTierResult[] = [];
  // Gate/default: long GATE_TEST_LINES; callers may override (settings passes the same).
  const line = (lineOverride?.trim() || GATE_TEST_LINES[lang] || GATE_TEST_LINES.en);
  const push = (tier: VoiceTier, ok: boolean, detail: string) => {
    results.push({ tier, ok, detail });
    reportVoiceStatus(tier, ok, detail);
  };
  const companionGender = characterVoiceGender(characterId);
  const voicePin = effectiveVoiceChoiceId(lang, characterId);
  const spokenGender: 'female' | 'male' = isVoiceLocale(lang)
    ? deliveryGenderForChoice(lang, voicePin, companionGender)
    : companionGender;
  const pitchTier = pitchTierForChoice(voicePin);
  // The pinned button's own neural id, else the (locale, gender, tier) default.
  const edgeTierVoice = edgeVoiceIdForChoice(voicePin, spokenGender)
    ?? edgeVoiceIdForTier(lang, spokenGender, pitchTier);
  const gttsTl = tlForChoice(lang, voicePin);
  const gttsRate = spokenGender === 'male' ? 0.90 : 1;
  /** User-tap probe (gate + settings): play-first like card greet — not chat async pin. */
  const gestureTapOpts = { pinSinkBeforePlay: false as const, gestureTap: true as const };
  try {
    let spoke = false;
    // r112: tier 0 — OpenAI ChatGPT-style voice, tried first when
    // a key is configured. A CORS/network failure reports ✗ and the probe
    // simply continues down the free chain.
    if (openAiVoiceReady()) {
      try {
        await withTimeout(speakOpenAi(line, {
          lang,
          gender: spokenGender,
          character: characterId,
        }), 28_000, 'openai-tts timeout');
        push('openai', true, 'chatgpt voice played');
        spoke = true;
      } catch (err) {
        if ((err as Error | undefined)?.message !== 'canceled') {
          stopOpenAi();
          push('openai', false, (err as Error | undefined)?.message ?? 'openai-tts failed');
        }
      }
    }
    const hops = freeVoiceHops(lang, {
      cantoNano: cantoNanoAvailable(),
      edge: neuralEnabled() && typeof WebSocket !== 'undefined',
      preferMale: spokenGender === 'male',
    });
    for (const hop of hops) {
      if (spoke) break;
      if (hop === 'edge') {
        try {
          await withTimeout(speakEdge(line, {
            lang,
            gender: spokenGender,
            character: characterId,
            voiceId: edgeTierVoice,
            // Boost SSML volume for the hear-check (neutral chat uses smaller deltas).
            volumeDelta: 0.45,
            ...gestureTapOpts,
          }), 28_000, 'edge-tts timeout');
          push('edge', true, 'neural voice played');
          spoke = true;
        } catch (err) {
          if ((err as Error | undefined)?.message !== 'canceled') {
            stopEdge();
            push('edge', false, (err as Error | undefined)?.message ?? 'edge-tts failed');
          }
        }
        continue;
      }
      if (hop === 'gtts') {
        try {
          await withTimeout(
            speakGtts(line, {
              lang,
              tl: gttsTl,
              rate: gttsRate,
              pitchBias: gttsPitchForLang(lang, characterId, spokenGender, voicePin),
              ...gestureTapOpts,
            }),
            32_000,
            'google-tts timeout',
          );
          push('gtts', true, 'google-tts played');
          spoke = true;
        } catch (err) {
          if ((err as Error | undefined)?.message !== 'canceled') {
            stopGtts();
            push('gtts', false, (err as Error | undefined)?.message ?? 'google-tts failed');
          }
        }
        continue;
      }
      if (hop === 'canto-nano') {
        try {
          await withTimeout(speakCantoNano(stripVoicedGlyphs(line)), 28_000, 'canto-tts-nano timeout');
          push('canto-nano', true, 'canto-tts-nano played');
          spoke = true;
        } catch (err) {
          if ((err as Error | undefined)?.message !== 'canceled') {
            push('canto-nano', false, (err as Error | undefined)?.message ?? 'canto-tts-nano failed');
          }
        }
        continue;
      }
      const ok = await probeSynth(line, characterId, lang);
      push('synth', ok, ok ? 'utterance started' : 'never started');
      if (ok) spoke = true;
    }
  } finally {
    forcePlaybackVolume(null);
    if (!wasOn) {
      try { localStorage.setItem(MUTE_KEY, 'off'); } catch { /* ignore */ }
    }
  }
  return results;
}

/**
 * r2026-10-06.133 — Settings proxy probe. Speaks one short line through the
 * edge tier EXACTLY as a live reply would (so a saved proxy URL is exercised
 * end-to-end), bypassing the OpenAI tier, the neural-enabled gate and the
 * lower fallbacks — the generic chain probe can never isolate the proxy
 * because it stops at the first tier that speaks. Reports on the same
 * voice-status bus so the status plate agrees. Resolves true only when the
 * utterance completed without error.
 */
export async function testProxyVoice(characterId: string, lang: Lang): Promise<boolean> {
  if (isMasterMuted()) return false;
  unlockAudio();
  const line = TEST_LINES[lang] ?? TEST_LINES.en;
  const viaProxy = !!getTtsProxy();
  try {
    await withTimeout(speakEdge(line, {
      lang,
      gender: characterVoiceGender(characterId),
      character: characterId,
    }), 12_000, 'edge-tts timeout');
    reportVoiceStatus('edge', true, viaProxy ? 'voice played via proxy' : 'voice played (direct)');
    return true;
  } catch (err) {
    if ((err as Error | undefined)?.message !== 'canceled') {
      stopEdge();
      reportVoiceStatus('edge', false, (err as Error | undefined)?.message ?? 'edge-tts failed');
    }
  }
  // Edge refuses the published client token server-side, so reporting only its
  // failure would tell the user nothing about whether they can hear anything.
  // Probe the tier that actually carries speech now.
  try {
    await withTimeout(speakGtts(line, {
      lang,
      tl: tlForChoice(lang, effectiveVoiceChoiceId(lang, characterId)),
      pitchBias: gttsPitchForLang(lang, characterId, characterVoiceGender(characterId)),
      onPlaying: () => reportVoiceStatus('gtts', true, 'google-tts playing (proxy probe)'),
    }), 20_000, 'google-tts timeout');
    reportVoiceStatus('gtts', true, 'voice played via google-tts (edge unavailable)');
    return true;
  } catch (err) {
    if ((err as Error | undefined)?.message !== 'canceled') {
      stopGtts();
      reportVoiceStatus('gtts', false, (err as Error | undefined)?.message ?? 'google-tts failed');
    }
    return false;
  }
}

/**
 * r2026-10-06.134 — Settings ChatGPT-voice probe. Speaks one short line
 * through the OpenAI tier exactly as a live reply would (key + endpoint as
 * currently saved), reporting on the voice-status bus. Resolves null when
 * no key is configured (nothing to test), false on failure, true when the
 * line played start to finish.
 */
export async function testOpenAiVoice(characterId: string, lang: Lang): Promise<boolean | null> {
  if (!openAiVoiceReady()) return null;
  if (isMasterMuted()) return false;
  unlockAudio();
  const line = TEST_LINES[lang] ?? TEST_LINES.en;
  try {
    await withTimeout(speakOpenAi(line, {
      lang,
      gender: characterVoiceGender(characterId),
      character: characterId,
    }), 12_000, 'openai-tts timeout');
    reportVoiceStatus('openai', true, 'chatgpt voice played');
    return true;
  } catch (err) {
    if ((err as Error | undefined)?.message !== 'canceled') {
      stopOpenAi();
      reportVoiceStatus('openai', false, (err as Error | undefined)?.message ?? 'openai-tts failed');
    }
    return false;
  }
}

function bindSynthVoice(u: SpeechSynthesisUtterance, voice: SpeechSynthesisVoice | null, locale: string): void {
  if (!voice) {
    u.lang = locale;
    return;
  }
  // Safari drops the utterance when lang is set and voice is left empty.
  // A zh-TW voice found for Cantonese still has to be bound, in its own lang.
  const voiceLang = voice.lang.replace(/_/g, '-');
  const matches = voiceLang.toLowerCase().startsWith(locale.toLowerCase());
  u.lang = matches ? locale : (voiceLang || locale);
  u.voice = voice;
}

/** Silent utterance that puts pitch, rate, and voice back to the character default. */
function restoreSynthEngine(gen: number, voice: SpeechSynthesisVoice | null, locale: string): void {
  if (gen !== synthGeneration || typeof speechSynthesis === 'undefined') return;
  try {
    const r = new SpeechSynthesisUtterance(' ');
    // A cancelled volume-0 utterance sticks on Safari and mutes the next line.
    r.volume = Math.max(0.2, getPlaybackVolume());
    r.pitch = 1;
    r.rate = 1;
    bindSynthVoice(r, voice, locale);
    speechSynthesis.speak(r);
  } catch { /* ignore */ }
}

function synthSpeak(
  text: string,
  characterId: string,
  lang: Lang,
  emotion: string,
  expr: number,
  tic?: { text: string; pitch: number; rate: number },
  amp = 1,
  melody?: number[],
  onDone?: () => void,
  genderOverride?: 'female' | 'male',
  hintValue = 0.7,
  /** When true (select/preview tap): speak in this turn — iOS drops speak() outside the gesture. */
  syncGesture = false,
  /** Story / fairy-tale only — slightly slower pace. */
  rateBias = 0,
  /** Picker button id, so the device fallback uses that button's own voice. */
  choiceId?: string,
): void {
  let lineDone = false;
  let safety: ReturnType<typeof setTimeout> | undefined;
  const finishLine = () => {
    if (lineDone) return;
    lineDone = true;
    if (safety) clearTimeout(safety);
    try { onDone?.(); } catch { /* ignore */ }
  };
  if (typeof speechSynthesis === 'undefined') { finishLine(); return; }
  void primeDefaultSpeakerBeforeSynth();
  haltSynthQueue();
  const gen = synthGeneration;

  const { voice, pitch: basePitch, rate: baseRate } = pickVoice(characterId, lang, genderOverride, choiceId);
  const locale = speechLocale(lang);
  const em = EMOTION_PROSODY[emotion] ?? EMOTION_PROSODY['neutral']!;
  // Same intensity curve as Edge (emotionIntensityScale).
  const moodS = emotionIntensityScale(hintValue);
  // amplify the multipliers around 1 so intensity 1 is an exact no-op
  const emPitch = 1 + (em.pitch - 1) * moodS * amp;
  const emRate = 1 + (em.rate - 1) * moodS * amp;
  const emVol = 1 + (em.vol - 1) * moodS * amp;
  // rateBias slows story/fairy lines only; casual talk passes 0.
  const shaped = clampBrowserProsody(basePitch * emPitch, baseRate * emRate * (1 + rateBias));
  const pitch = shaped.pitch;
  const rate = shaped.rate;
  const vol = clamp(emVol * getPlaybackVolume(), 0.05, 1);

  const parts = splitClauses(text).filter(isSpeakableText);
  // J-016 (2026-12-30): `speak()` queues one SENTENCE at a time, so a long
  // comma-less clause arrived here as ONE utterance at ONE pitch/rate — the
  // flattest read the device fallback can produce. Use the same safe
  // word-boundary split as the Edge builder so it gets a two-half arc.
  if (!(melody && melody.length > 0) && parts.length === 1) {
    const cut = breathCutIndex(parts[0]!);
    if (cut > 0) {
      const head = parts[0]!.slice(0, cut).trim();
      const tail = parts[0]!.slice(cut).trim();
      if (isSpeakableText(head) && isSpeakableText(tail)) parts.splice(0, 1, head, tail);
    }
  }
  interface SynthPiece { utterance: SpeechSynthesisUtterance; pauseAfter: number }
  const queue: SynthPiece[] = [];
  const leadSpoken = tic ? stripVoicedGlyphs(tic.text) : '';
  if (leadSpoken && tic) {
    const t = new SpeechSynthesisUtterance(leadSpoken);
    bindSynthVoice(t, voice, locale);
    const laugh = clampLaughDelivery(pitch * (1 + tic.pitch), rate * (1 + tic.rate));
    t.pitch = laugh.pitch;
    t.rate = laugh.rate;
    t.volume = vol;
    queue.push({ utterance: t, pauseAfter: 140 });
  }
  // One utterance at a time. Queueing the laugh with the line made Chrome
  // keep the laugh pitch for every clause, and for the chat line after.
  const rising = /[？?]\s*$/.test(text);
  // J-016 (2026-12-30): explicit two-half device contour. The old ±4% sine
  // started at 0 and ended ≈1, and the old 1.18 pitch ceiling clipped every
  // female base (1.16–1.18) to ONE value — both ends were flat. Now the first
  // half and the tail sit on opposite sides of the base (statement settles,
  // question lifts), scaled by emotion intensity × expression × a small
  // female lift, inside the widened 1.24 window (clampBrowserProsody).
  const synthFemale = (genderOverride ?? characterVoiceGender(characterId)) === 'female';
  const exprClamped = clamp(expr, 0.5, 1.8);
  const moodGain = 0.75 + 0.35 * moodS;
  const voiceLift = synthFemale ? 1.12 : 1;
  const half = 0.04 * exprClamped * moodGain * voiceLift;
  const dir = rising ? 1 : -1;
  parts.forEach((part, i) => {
    const spoken = stripVoicedGlyphs(part);
    if (!spoken) return;
    const u = new SpeechSynthesisUtterance(spoken);
    bindSynthVoice(u, voice, locale);
    if (melody && melody.length > 0) {
      const note = melody[i % melody.length]!;
      const sung = clampBrowserProsody(pitch * (1 + note), rate * 0.94);
      u.pitch = sung.pitch;
      u.rate = sung.rate;
      u.volume = vol;
      queue.push({ utterance: u, pauseAfter: pauseAfterClause(part) });
      return;
    }
    const isTail = i === parts.length - 1;
    const sign = parts.length > 1 ? (i === 0 ? -dir : dir) : 0;
    const arc = 1 + sign * half;
    const tailLift = isTail && rising ? 1.03 : isTail && !rising ? 0.985 : 1;
    const rateArc = 1 + sign * half * 0.45;
    const delivered = clampBrowserProsody(
      pitch * arc * tailLift,
      rate * rateArc * (isTail ? 0.985 : 1),
    );
    u.pitch = delivered.pitch;
    u.rate = delivered.rate;
    u.volume = vol;
    queue.push({ utterance: u, pauseAfter: pauseAfterClause(part) });
  });
  if (!queue.length) { finishLine(); return; }

  let index = 0;
  let started = false;
  let retries = 0;
  let liveLip = 0;

  // A dropped utterance never fires onend. Release the queue then.
  // While the engine is still speaking, wait — a long line must not be cut.
  const armSafety = () => {
    if (safety) clearTimeout(safety);
    safety = setTimeout(() => {
      if (lineDone || gen !== synthGeneration) { finishLine(); return; }
      try {
        if (started && (speechSynthesis.speaking || speechSynthesis.pending)) {
          armSafety();
          return;
        }
      } catch { /* ignore */ }
      finishLine();
    }, 8_000);
  };
  armSafety();

  const armKeepAlive = () => {
    if (gen !== synthGeneration || synthKeepAlive) return;
    // Resume only while the engine is actually paused. An unconditional
    // resume() restarts the current utterance on Chrome and stacks clips.
    synthKeepAlive = setInterval(() => {
      if (gen !== synthGeneration) { clearSynthKeepAlive(); return; }
      try { if (speechSynthesis.paused) speechSynthesis.resume(); } catch { /* ignore */ }
    }, 900);
  };

  const armLipHold = () => {
    if (gen !== synthGeneration || lipHold) return;
    lipHold = setInterval(() => {
      if (gen !== synthGeneration || !liveLip) { clearLipHold(); return; }
      holdLipSync(liveLip, 900);
    }, 320);
  };

  const closeMouth = () => {
    clearLipHold();
    if (liveLip) finishLipSync(liveLip);
  };

  const speakOne = () => {
    if (gen !== synthGeneration) { finishLine(); return; }
    if (index >= queue.length) {
      clearSynthKeepAlive();
      clearSynthGap();
      closeMouth();
      restoreSynthEngine(gen, voice, locale);
      finishLine();
      return;
    }
    const piece = queue[index]!;
    const u = piece.utterance;
    const last = index === queue.length - 1;
    let settled = false;
    const advanceQueue = () => {
      index += 1;
      if (!last) holdLipSync(liveLip, 700);
      speakOne();
    };
    const finish = (advance: boolean) => {
      if (gen !== synthGeneration) { finishLine(); return; }
      if (settled) return;
      settled = true;
      if (!advance) {
        clearSynthKeepAlive();
        clearSynthGap();
        closeMouth();
        finishLine();
        return;
      }
      const gap = piece.pauseAfter;
      if (gap > 0 && !last) {
        clearSynthGap();
        synthGapTimer = setTimeout(() => {
          synthGapTimer = null;
          if (gen !== synthGeneration) { finishLine(); return; }
          advanceQueue();
        }, gap);
        return;
      }
      advanceQueue();
    };
    u.onstart = () => {
      if (gen !== synthGeneration) return;
      try { dispatchSpeechCaption(u.text); } catch { /* ignore */ }
      if (!started) {
        liveLip = noteSpeechStarted(tic ? `${tic.text} ${text}` : text);
        armLipHold();
      }
      started = true;
      markVoiceStarted();
      synthPrimed = true;
      reportVoiceStatus('synth', true, 'browser voice started');
      armKeepAlive();
      armSafety();
    };
    u.onerror = (e) => {
      if (gen !== synthGeneration) return;
      const err = (e as SpeechSynthesisErrorEvent).error;
      if (err === 'interrupted' || err === 'canceled') {
        finish(false);
        return;
      }
      reportVoiceBlocked('synth');
      if (err === 'not-allowed') armGestureReplay('synth not-allowed');
      finish(false);
    };
    u.onend = () => finish(true);
    try { if (speechSynthesis.paused) speechSynthesis.resume(); } catch { /* ignore */ }
    speechSynthesis.speak(u);
  };

  const pump = () => {
    if (gen !== synthGeneration) return;
    speakOne();
    // Chromium and WebKit drop an utterance pumped in the same beat as
    // cancel(). One retry, and only if this line is still the current one.
    // Gesture path: retry sooner so iOS keeps the user-gesture unlock;
    // async chat keeps the longer retry.
    const retryMs = syncGesture ? 32 : 600;
    setTimeout(() => {
      if (gen !== synthGeneration || started || retries >= 1) return;
      try {
        if (!speechSynthesis.speaking && !speechSynthesis.pending) {
          retries += 1;
          index = 0;
          speakOne();
        }
      } catch { /* ignore */ }
    }, retryMs);
  };
  if (syncGesture) {
    // iPhone: speechSynthesis.speak must run inside the tap. A 120ms defer
    // leaves the gesture window and Safari stays silent (Edge already 403s).
    pump();
  } else {
    // Defer one beat after cancel() on non-gesture paths — same-tick speak()
    // is dropped on Chromium, and it is also how a cancelled rate used to stick.
    setTimeout(pump, 120);
  }
}

if (typeof window !== 'undefined') {
  registerTabVisibilityHooks({
    pauseTtsMedia: () => {
      // J-126: a hidden tab is not audible, so it may not move her mouth. The
      // paused element closes it too, but that only fires when the element is
      // ours and analysable; this covers every tier and the screen-lock case.
      setMouthSuppressed(true);
      pauseGttsForTabHide();
      pauseEdgeForTabHide();
    },
    pauseSynth: () => {
      try {
        if (typeof speechSynthesis !== 'undefined' && speechSynthesis.speaking) {
          speechSynthesis.pause();
        }
      } catch { /* ignore */ }
    },
    // Coming back must RESTORE the audio the hide paused. Without this the
    // paused chunk held the serial speaker and the reply finished silently -
    // the "mostly no voice" shape after a screen lock / app switch.
    onShow: () => {
      // Back in view: the resumed element re-arms the mouth through its own
      // `play` (the gate is playback, never visibility).
      setMouthSuppressed(false);
      resumeGttsForTabShow();
      resumeEdgeForTabShow();
      try {
        if (typeof speechSynthesis !== 'undefined') speechSynthesis.resume();
      } catch { /* ignore */ }
      resumeSharedAudioOutput();
      // A line cut off by the hide never started audio: keep the tap-to-replay
      // escape hatch armed instead of leaving the user with silence.
      if (!voiceStartedSince(lastSpeak?.at ?? Date.now())) armGestureReplay('returned from background with no audio');
    },
    // Do NOT clear replayArmed here: it is the only recovery for a line that
    // went silent while the tab was away, and the chip is in-page (hidden).
    onHide: () => { /* keep replayArmed + hint armed across the hide */ },
  });
  initAudioTabVisibility();
}
