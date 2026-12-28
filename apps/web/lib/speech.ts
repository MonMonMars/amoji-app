// Speech-driven mouth (pseudo-viseme) driver.
// The clock starts from the text, then follows the real audio element so a
// long sentence cannot die after the first syllable, and it closes when that
// audio actually ends.
//
// Real audio wins when it can be analysed: an AnalyserNode on the element that
// is actually playing feeds `feedSpeechLevel` (amplitude → jaw, spectrum →
// vowel). Only same-origin / blob sources are tapped — a cross-origin element
// (gTTS's translate.google.com URL) cannot be analysed without silencing it,
// and speechSynthesis has no analysable stream at all, so those keep the
// syllable clock below. That fallback is mandatory, not a leftover.
import { createDefaultAudioContext } from './audio-output';
import { readVocalFrame, smoothMouth } from './vocal-envelope';

export type VisemeVowel = 'aa' | 'ih' | 'ou' | 'ee' | 'oh';
export interface SpeechSample { mouth: number; vowel: VisemeVowel; duck: number }
const VOWELS: VisemeVowel[] = ['aa', 'ou', 'ih', 'ee', 'oh', 'aa', 'ou'];
const SYLLABLE_MS = 170;

/**
 * How long the mouth should stay in motion for this sentence.
 * CJK and kana are one syllable each. A space-split used to treat a whole
 * Chinese line as one word, so the mouth flapped once and died — the
 * "only the first syllable" bug.
 */
export function speechDurationMs(text: string): number {
  const spoken = text.trim();
  if (!spoken) return 0;
  const cjk = spoken.match(/[\u3400-\u9fff\u3040-\u30ff]/g)?.length ?? 0;
  const latin = spoken.replace(/[\u3400-\u9fff\u3040-\u30ff]/g, ' ').split(/[^A-Za-z']+/).filter(Boolean);
  let syllables = cjk;
  for (const w of latin) syllables += Math.max(1, Math.round(w.length / 3));
  if (syllables < 1) syllables = Math.max(1, Math.round(spoken.length / 2));
  return Math.min(20000, Math.max(480, syllables * 190 + 320));
}

let speakingUntil = 0, startedAt = 0, seed = 1, syllableCount = 1;
/** Bumped on every real start so a finished older line cannot cut the new one. */
let lipSession = 0;

// ---------------------------------------------------------------------------
// J-126 — the mouth gate: SOUND, not text
// ---------------------------------------------------------------------------
/**
 * Owner, 2026-12-13, verbatim:
 *   「the mouth move should sync with the caption and voice talking. never mouth
 *     open if no voice talking. can mouth open for poke voice.」
 *
 * The syllable clock above is started from TEXT (`notifySpeaking`), and it used
 * to be all `sampleSpeech()` required. So a reply whose TTS never produced a
 * sample still opened her jaw for the whole guessed duration, and a queued line
 * opened it one network round trip before its first syllable — the mouth moving
 * with no voice.
 *
 * The gate is set by the SAME signal the caption is painted from: the tier's own
 * "this audio is playing now" callback (`noteSpeechStarted`, fired by gTTS/Edge/
 * OpenAI `onPlaying`, `speechSynthesis.onstart`, and a playing voice clip), and
 * by a live analyser frame (`feedSpeechLevel`, which is real measured sound and
 * is how a singing clip drives the lips). It is cleared the instant that audio
 * ends (`finishLipSync`), is cut (`endLipSync` / `stopSpeaking`) or pauses
 * (`closeMouthFromElement` / `silenceMouth`). Text arriving is not proof.
 */
let mouthAudible = false;
/**
 * The tab is hidden: nothing she does can be heard, so nothing may move her
 * mouth. Cleared on show, where the app restores the same line.
 */
let mouthSuppressed = false;

/** Is the mouth allowed to move right now (a line is PLAYING, not merely known)? */
export function isMouthAudible(): boolean {
  return mouthAudible && !mouthSuppressed;
}

/**
 * Hide/show the mouth with the tab. Suppression is not a cut: the line keeps
 * its session, so coming back restores the same mouth instead of leaving her
 * talking silently.
 */
export function setMouthSuppressed(on: boolean): void {
  mouthSuppressed = !!on;
}

function hashText(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) || 1;
}
// Live mouth from a premade song clip. While a level is fresh it wins over
// the syllable clock so the lips follow the audio, not just the lyric length.
let fed: { mouth: number; vowel: VisemeVowel; until: number } | null = null;

/** Push one analyser frame. `holdMs` bridges the gap until the next frame. */
export function feedSpeechLevel(mouth: number, vowel: VisemeVowel = 'aa', holdMs = 140, now = Date.now()): void {
  const m = mouth < 0 ? 0 : mouth > 1 ? 1 : mouth;
  fed = { mouth: m, vowel, until: now + holdMs };
  // A measured frame is proof of sound: a premade song clip drives the mouth
  // through this path (music.ts), so the gate opens for it here too.
  mouthAudible = true;
}

/** Drop the live level. The syllable clock (if any) takes the mouth back. */
export function clearSpeechLevel(): void {
  fed = null;
}

/**
 * J-126: the sound is gone — close the mouth and keep it closed.
 *
 * Unlike `clearSpeechLevel()` (which only drops the live level and lets the
 * text clock carry the same line through a dead tap), this ends the mouth's
 * claim to be audible. It is the song-stop path and the explicit "nothing is
 * playing" statement; it deliberately does not touch `speakingUntil`, so
 * `isSpeaking()` / the background duck keep their existing meaning.
 */
export function silenceMouth(): void {
  fed = null;
  mouthAudible = false;
}

// ---------------------------------------------------------------------------
// real-audio mouth (TTS): an AnalyserNode on the element that is playing
// ---------------------------------------------------------------------------

/** ~60 ms: tracks syllables, cheap enough for a phone. */
const MOUTH_SAMPLE_MS = 60;
/** A tap that never shows energy for this long is broken — fall back. */
const MOUTH_DEAD_MS = 900;

let mouthEl: HTMLMediaElement | null = null;
let mouthTimer: ReturnType<typeof setInterval> | null = null;
/** Elements already routed through one MediaElementSource (create-once). */
const mouthWired = new WeakSet<object>();
const mouthAnalysers = new WeakMap<object, AnalyserNode>();

function stopMouthLoop(clear = true): void {
  if (mouthTimer !== null) {
    clearInterval(mouthTimer);
    mouthTimer = null;
  }
  mouthEl = null;
  if (clear) clearSpeechLevel();
}

/**
 * J-126: the element that owned the mouth is no longer sounding (paused, ended
 * or detected paused by the poll). A paused element is silence, so the mouth
 * closes at once — this is the tab-hide / screen-lock / mid-line pause path.
 *
 * The same line keeps its session, so the next `play` re-arms through the
 * analyser (`feedSpeechLevel`) and the syllable clock continues where the text
 * is; nothing is cut here.
 */
function closeMouthFromElement(el: HTMLMediaElement): void {
  if (mouthEl !== el) return;
  stopMouthLoop();
  mouthAudible = false;
}

/**
 * Can this element's audio be tapped without going silent? A MediaElementSource
 * on a CORS-cross-origin resource outputs silence (and takes the element's own
 * output with it), so only same-origin, blob: and data: sources qualify.
 */
export function isAnalysableSpeechSource(src: string | undefined): boolean {
  if (!src) return false;
  if (src.startsWith('blob:') || src.startsWith('data:')) return true;
  try {
    if (typeof location === 'undefined') return false;
    return new URL(src, location.href).origin === location.origin;
  } catch {
    return false;
  }
}

function startMouthLoop(el: HTMLMediaElement, an: AnalyserNode | null): void {
  stopMouthLoop();
  if (!an) return;
  mouthEl = el;
  const timeData = new Float32Array(an.fftSize);
  const freqData = new Uint8Array(Math.max(16, an.frequencyBinCount));
  let level = 0;
  let sawEnergy = false;
  let silentMs = 0;
  const onStop = () => closeMouthFromElement(el);
  try {
    el.addEventListener('pause', onStop);
    el.addEventListener('ended', onStop);
  } catch { /* non-DOM stub */ }
  mouthTimer = setInterval(() => {
    if (mouthEl !== el) return;
    if (el.paused || el.ended) { closeMouthFromElement(el); return; }
    const frame = readVocalFrame(an, timeData, freqData);
    if (frame.mouth > 0.03) {
      sawEnergy = true;
      silentMs = 0;
    } else {
      silentMs += MOUTH_SAMPLE_MS;
    }
    // Never saw a real sample yet: the tap may be broken (suspended context,
    // muted source) or the clip may simply open on silence. Hand the mouth
    // back to the syllable clock but KEEP polling, so real audio takes over
    // the moment a sample arrives.
    if (!sawEnergy && silentMs >= MOUTH_DEAD_MS) { clearSpeechLevel(); return; }
    level = smoothMouth(level, frame.mouth, MOUTH_SAMPLE_MS);
    // A held level bridges the gap between reads (and the odd slow frame).
    feedSpeechLevel(level, frame.vowel, MOUTH_SAMPLE_MS * 2 + 20);
  }, MOUTH_SAMPLE_MS);
}

/**
 * Drive the mouth from the audio that is actually playing. Safe on any element:
 * a non-analysable source, a suspended AudioContext, or an element somebody
 * already tapped all fall through to the syllable clock.
 */
export function startSpeechAnalyser(audio: LipAudioClock): void {
  if (typeof window === 'undefined') return;
  const el = audio as unknown as HTMLMediaElement;
  if (!el || typeof el.src !== 'string' || !isAnalysableSpeechSource(el.src)) return;
  const ctx = createDefaultAudioContext();
  if (!ctx) return;

  const existing = mouthAnalysers.get(el);
  if (existing) { startMouthLoop(el, existing); return; }
  if (mouthWired.has(el)) return;

  const wire = () => {
    if (mouthWired.has(el)) return;
    if (el.paused || el.ended) return;
    let media: MediaElementAudioSourceNode | null = null;
    try {
      // Create the analyser BEFORE the source: if the tap is unsupported we
      // must not have already rerouted the element into a dead graph.
      const an = ctx.createAnalyser();
      an.fftSize = 256;
      media = ctx.createMediaElementSource(el);
      media.connect(an);
      an.connect(ctx.destination);
      mouthWired.add(el);
      mouthAnalysers.set(el, an);
      startMouthLoop(el, an);
    } catch {
      // The element is rerouted the moment the source exists; if anything
      // below threw, reconnect it to the speakers so the line is not silent.
      if (media) {
        try { media.connect(ctx.destination); } catch { /* ignore */ }
      }
    }
  };

  if (ctx.state === 'running') { wire(); return; }
  // Never tap while suspended — that would silence the line until it resumes.
  try {
    void ctx.resume().then(() => { if (ctx.state === 'running') wire(); }).catch(() => undefined);
  } catch { /* gesture may still be required */ }
}

/** Stop feeding the mouth from audio (line ended / cut). */
export function stopSpeechAnalyser(): void {
  stopMouthLoop();
}

function growSyllables(): void {
  const total = Math.max(SYLLABLE_MS, speakingUntil - startedAt);
  syllableCount = Math.max(syllableCount, Math.max(1, Math.round(total / SYLLABLE_MS)));
}

export function notifySpeaking(text: string, now = Date.now()): void {
  const durationMs = speechDurationMs(text);
  startedAt = now; speakingUntil = now + durationMs;
  seed = hashText(text);
  syllableCount = Math.max(1, Math.round(durationMs / SYLLABLE_MS));
  // J-126: text arriving is NOT sound. This only prepares the shape of the
  // syllable clock; `noteSpeechStarted` (a tier's real audio-start callback)
  // opens the mouth gate. A reply whose voice never loads must stay shut.
}

/**
 * Audio actually started. Restarts the viseme clock so fetch latency is not
 * eaten out of the sentence, and returns the session later chunks must use.
 *
 * This is the mouth gate's arming signal, and it is deliberately the same
 * "playing now" callback the caption is painted from, so the words and the
 * lips can never disagree about whether she is speaking.
 */
export function noteSpeechStarted(text: string, now = Date.now()): number {
  lipSession += 1;
  notifySpeaking(text, now);
  // Stay open until the player reports a real duration. A short guess used
  // to close the mouth while the rest of the file was still playing.
  holdLipSync(lipSession, Math.max(speechDurationMs(text), 1400), now);
  mouthAudible = true;
  return lipSession;
}

export function currentLipSession(): number {
  return lipSession;
}

/**
 * J-228: monotonic count of REAL audio starts (`noteSpeechStarted`). The
 * always-on capture watches this instead of only `isSpeaking()` so its echo
 * guard begins when sound actually plays, not when the reply text is committed
 * (TTS fetch latency used to run the guard out before the first sample).
 */
export function speechAudioStartSeq(): number {
  return lipSession;
}

/** Keep the mouth moving while this session is still the one being spoken. */
export function holdLipSync(sessionId: number, ms = 900, now = Date.now()): void {
  if (sessionId !== lipSession || sessionId === 0) return;
  const until = now + Math.max(200, ms);
  if (until > speakingUntil) {
    speakingUntil = until;
    growSyllables();
  }
}

/**
 * Match the mouth to audio still left in this element. A longer file extends
 * a short text guess; a later timeupdate pulls the end back onto the file.
 */
export function syncLipToAudio(sessionId: number, durationSec: number, currentTimeSec: number, now = Date.now()): void {
  if (sessionId !== lipSession || sessionId === 0) return;
  if (!Number.isFinite(durationSec) || durationSec <= 0) return;
  const remainMs = Math.max(0, (durationSec - Math.max(0, currentTimeSec)) * 1000);
  speakingUntil = now + remainMs + 160;
  growSyllables();
}

export interface LipAudioClock {
  duration: number;
  currentTime: number;
  addEventListener?: (type: string, listener: () => void) => void;
}

/**
 * Bind the current sentence to one audio element. `last` is false while more
 * chunks of the same line are queued — the mouth stays up across the gap and
 * only closes when the final chunk ends.
 */
export function followAudioElement(audio: LipAudioClock, last: boolean): void {
  const id = lipSession;
  if (!id) return;
  const sync = () => {
    const dur = audio.duration;
    if (!Number.isFinite(dur) || dur <= 0) {
      holdLipSync(id, 1600);
      return;
    }
    syncLipToAudio(id, dur, Number.isFinite(audio.currentTime) ? audio.currentTime : 0);
  };
  const onEnd = () => {
    if (last) finishLipSync(id);
    else holdLipSync(id, 700);
    stopSpeechAnalyser();
  };
  /**
   * J-126: the gate is this element's own transport. A resumed line (the tab
   * came back, a poke released the queue) re-opens on `play`; any pause —
   * a chunk gap, a poke cut, a screen lock — closes it instead of freezing an
   * open jaw. Only while this line is still the current one.
   */
  const onPlay = () => {
    if (id !== lipSession) return;
    mouthAudible = true;
    sync();
    startSpeechAnalyser(audio);
  };
  const onPause = () => {
    if (id !== lipSession) return;
    mouthAudible = false;
    fed = null;
  };
  if (typeof audio.addEventListener === 'function') {
    for (const ev of ['loadedmetadata', 'durationchange', 'timeupdate']) {
      audio.addEventListener(ev, sync);
    }
    // Re-tap on every play: a paused/resumed line keeps following its audio.
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnd);
    audio.addEventListener('error', () => { stopSpeechAnalyser(); finishLipSync(id); });
  }
  startSpeechAnalyser(audio);
  sync();
}

/**
 * Snap the mouth shut when this session's audio ends. Older ids are ignored, so
 * a finished chunk cannot close the line that replaced it.
 *
 * J-126: the gate closes HERE, not after `tailMs`. The `speakingUntil` tail is
 * kept for the syllable clock and the background duck, but the mouth is a hard
 * rest — "no decay that leaves 10% open".
 */
export function finishLipSync(sessionId: number, now = Date.now(), tailMs = 140): void {
  if (sessionId !== lipSession || sessionId === 0) return;
  speakingUntil = now + Math.max(0, tailMs);
  mouthAudible = false;
  fed = null;
}

/** Cut whatever is on the mouth now (stop / a new line took over). */
export function endLipSync(now = Date.now()): void {
  mouthAudible = false;
  fed = null;
  if (lipSession === 0) {
    speakingUntil = now;
    return;
  }
  finishLipSync(lipSession, now, 0);
}

export function isSpeaking(now = Date.now()): boolean { return now < speakingUntil; }
function syllableNoise(i: number): number {
  let h = Math.imul(i + 1, 374761393) ^ seed;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function sampleSpeech(now = Date.now()): SpeechSample | null {
  // J-126 — THE MOUTH GATE. No audible sound, no mouth: not at rest, not after
  // a reply whose voice failed, not during a queued line, not while the tab is
  // hidden. `notifySpeaking` (text) never opens this; only a real audio-start
  // or a measured analyser frame does.
  if (!isMouthAudible()) return null;
  if (fed && now < fed.until) {
    return { mouth: fed.mouth, vowel: fed.vowel, duck: fed.mouth > 0.05 ? 0.9 : 0.15 };
  }
  if (!isSpeaking(now)) return null;
  const total = speakingUntil - startedAt;
  const t = now - startedAt;
  const syllableIdx = Math.min(syllableCount - 1, Math.floor(t / SYLLABLE_MS));
  const phase = (t % SYLLABLE_MS) / SYLLABLE_MS;
  // Stay open between syllables so the mouth covers the whole sentence,
  // not a single flap at the start.
  const pulse = phase < 0.35 ? phase / 0.35 : 1 - (phase - 0.35) / 0.65;
  const envelope = 0.34 + 0.66 * pulse;
  const openBase = 0.35 + 0.55 * syllableNoise(syllableIdx);
  const duck = Math.min(1, t / 180, Math.max(0, total - t) / 260);
  const vowel = VOWELS[Math.floor(syllableNoise(syllableIdx + 977) * VOWELS.length) % VOWELS.length]!;
  return { mouth: envelope * openBase * duck, vowel, duck };
}
