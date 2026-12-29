'use client';
// Procedural backing-track engine (r2026-10-04.48) — original, royalty-free
// accompaniment composed LIVE in the browser via WebAudio. No audio files,
// no network, no API keys: each character gets a theme (tempo, scale, timbre,
// bass pattern) matched to her personality, so her dance or song performance
// sounds like HER. The pure-data tables and the scheduling math are exported
// for unit tests; every AudioContext/DOM touch happens lazily inside
// startMusic(), never at import time, so node tests stay side-effect free.
// r2026-10-04.86 — the piano performance joins the band: a Karplus-Strong
// plucked-string piano arrangement (broken-chord left hand, theme melody
// right hand) plus a PERFORMANCE layer so sing/duet/piano music survives
// the chat pipeline's generic stopMusic() calls for the length of the show.
// r2026-11-26 — this band is AMBIENCE/performance only. A music ask resolves a
// real bed (curated Jamendo stream or a bundled CC0 clip); if every real bed
// fails the show stops instead of substituting these tones (owner heard them
// as a "do do" noise when the Mixkit previews started 403ing).

import {
  createDefaultAudioContext,
  ensureCompanionPlaybackRoute,
  htmlAudioStartMode,
  isSharedDefaultAudioContext,
  primeSharedAudioContext,
  startHtmlAudioOnDefaultSpeakers,
} from './audio-output';
import { DEFAULT_VOLUME, isVolumeStep, volumeLinear, type VolumeKey } from './audio-levels';
import { bgmGain } from './bgm-mix';
import { subscribeBgmDuck, requestBgmDuck, syncBgmDuck } from './bgm-duck';
import { isMasterMuted } from './master-mute';
import { backgroundSoundOnFactor, isBackgroundSoundMuted, subscribeBackgroundSound } from './background-sound';
import { assetUrl } from './asset';
import { isAppleTouchDevice } from './apple-touch';
import { clearSpeechLevel, feedSpeechLevel, silenceMouth } from './speech';
import { readVocalFrame } from './vocal-envelope';
import { attachLiveAnalyser, detachLiveAnalyser, setKnownTempo } from './live-beat';
import { estimateBpm } from './performance-motion';
import {
  CLIP_BASE_GAIN, pickPerformanceClip,
  type ClipQuery, type PerformanceClip,
} from './performance-clips';
import {
  pickStreamTrack,
  streamTrackById,
  STYLE_THEME_ID,
  type MusicStyleId,
} from './music-catalog';
import { curatedMusicBed, curatedMusicTrackById, curatedTrackForStyle } from './music-stream-bed';
import { pickOwnerSongClipId, pickOwnerStreamTrack } from './owner-perf-picks';
import { endPerformanceSession, performanceSessionPhase } from './performance-session';
export {
  detectMusicStyle,
  resolveStreamPlaylist,
  pickStreamTrack,
  streamTrackById,
  STREAM_TRACKS,
} from './music-catalog';
export type { MusicStyleId, StreamTrack } from './music-catalog';

export interface MusicTheme {
  /** personality group this theme belongs to */
  mood: string;
  /** beats per minute */
  bpm: number;
  /** lead oscillator timbre */
  wave: OscillatorType;
  /** root note as semitone offset from A4 (440 Hz) */
  root: number;
  /** scale intervals in semitones */
  scale: number[];
  /** scale-degree walk for the chord loop (indexes into `scale`) */
  progression: number[];
  /** play a bass note every N eighth notes */
  bassEvery: number;
  /** master volume 0..1 */
  volume: number;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const PENTA = [0, 2, 4, 7, 9];

export const MUSIC_THEMES: Record<string, MusicTheme> = {
  default: { mood: 'warm pop',    bpm: 96,  wave: 'triangle', root: 0,  scale: MAJOR, progression: [0, 4, 5, 3], bassEvery: 4, volume: 0.12 },
  juno:    { mood: 'smoky swing', bpm: 88,  wave: 'sine',     root: -4, scale: MINOR, progression: [0, 3, 4, 2], bassEvery: 2, volume: 0.12 },
  mochi:   { mood: 'music box',   bpm: 78,  wave: 'sine',     root: 5,  scale: PENTA, progression: [0, 3, 1, 4], bassEvery: 4, volume: 0.10 },
  marin:   { mood: 'hyper pop',   bpm: 128, wave: 'square',   root: 2,  scale: MAJOR, progression: [0, 3, 4, 3], bassEvery: 2, volume: 0.09 },
  ruby:    { mood: 'bouncy',      bpm: 118, wave: 'triangle', root: 7,  scale: MAJOR, progression: [0, 4, 3, 4], bassEvery: 2, volume: 0.12 },
  alan:    { mood: 'easy jam',    bpm: 100, wave: 'triangle', root: -2, scale: MAJOR, progression: [0, 3, 4, 4], bassEvery: 4, volume: 0.12 },
  mika:    { mood: 'laid-back',   bpm: 82,  wave: 'sine',     root: -7, scale: MAJOR, progression: [0, 4, 1, 3], bassEvery: 4, volume: 0.11 },
  luna:    { mood: 'dreamy',      bpm: 72,  wave: 'sine',     root: 3,  scale: MINOR, progression: [0, 2, 4, 3], bassEvery: 8, volume: 0.10 },
  anchor:  { mood: 'sea shanty',  bpm: 92,  wave: 'sawtooth', root: -5, scale: MINOR, progression: [0, 0, 3, 4], bassEvery: 4, volume: 0.10 },
  // Style aliases (user asks for jazz / pop / etc.) → procedural beds
  pop:     { mood: 'bright pop',  bpm: 112, wave: 'triangle', root: 2,  scale: MAJOR, progression: [0, 4, 5, 3], bassEvery: 2, volume: 0.11 },
  jazz:    { mood: 'smoky jazz',  bpm: 90,  wave: 'sine',     root: -3, scale: MINOR, progression: [0, 3, 4, 5], bassEvery: 2, volume: 0.11 },
  hiphop:  { mood: 'boom bap',    bpm: 96,  wave: 'square',   root: -5, scale: MINOR, progression: [0, 0, 3, 5], bassEvery: 2, volume: 0.10 },
  lofi:    { mood: 'lofi bed',    bpm: 76,  wave: 'sine',     root: 0,  scale: PENTA, progression: [0, 2, 4, 3], bassEvery: 4, volume: 0.09 },
  electronic: { mood: 'pulse',    bpm: 124, wave: 'sawtooth', root: 5,  scale: MAJOR, progression: [0, 3, 4, 3], bassEvery: 2, volume: 0.09 },
  ballad:  { mood: 'slow ballad', bpm: 68,  wave: 'sine',     root: -2, scale: MAJOR, progression: [0, 4, 1, 5], bassEvery: 8, volume: 0.10 },
  rock:    { mood: 'drive rock',  bpm: 118, wave: 'sawtooth', root: -4, scale: MAJOR, progression: [0, 0, 4, 5], bassEvery: 2, volume: 0.10 },
  cantopop:{ mood: 'canto glow',  bpm: 104, wave: 'triangle', root: 0,  scale: MAJOR, progression: [0, 4, 5, 4], bassEvery: 2, volume: 0.11 },
};

/** a character's theme — unknown ids fall back to the warm-pop default */
export function getTheme(characterId: string): MusicTheme {
  return MUSIC_THEMES[characterId] ?? MUSIC_THEMES['default']!;
}

/** equal temperament: semitone offset from A4 → Hz */
export function noteFreq(semitoneOffsetFromA4: number): number {
  return 440 * Math.pow(2, semitoneOffsetFromA4 / 12);
}

/**
 * The melody note scheduled at absolute eighth-note index `step` — a pure
 * function of the theme so tests can audit the tune. Returns a semitone
 * offset from A4. The line walks up and down the scale over each bar with a
 * wiggle borrowed from a different scale step, so it sounds composed rather
 * than random; the last two eighths of every bar lift an octave home.
 */
export function melodyStep(theme: MusicTheme, step: number): number {
  const s = Math.abs(step);
  const bar = Math.floor(s / 8);
  const pos = s % 8;
  const degree = theme.progression[bar % theme.progression.length] ?? 0;
  const octaveLift = pos >= 6 ? 12 : 0;
  const wiggle = theme.scale[(pos * 3 + bar) % theme.scale.length] ?? 0;
  return theme.root + theme.scale[degree % theme.scale.length]! + (wiggle % 7) + octaveLift;
}

/** the bass note (root of the current bar, two octaves down) at eighth index */
export function bassStep(theme: MusicTheme, step: number): number {
  const bar = Math.floor(Math.abs(step) / 8);
  const degree = theme.progression[bar % theme.progression.length] ?? 0;
  return theme.root + theme.scale[degree % theme.scale.length]! - 24;
}

/**
 * r86 — one note of the piano arrangement, a pure function of (theme, step)
 * so the tune is auditable in tests. The grid is eighth notes; even steps
 * are the LEFT hand rolling a broken chord under the bar's root
 * (root−12 → +arp 0/7/12/16), odd steps are the RIGHT hand playing the
 * theme melody an octave up — every 4th melody note adds a +4 chord tone
 * so the line harmonizes with itself.
 */
export interface PianoNote {
  /** semitone offset from A4 */
  semi: number;
  /** 0 = left hand (broken chord), 1 = right hand (melody) */
  hand: 0 | 1;
}

export function pianoStep(theme: MusicTheme, step: number): PianoNote {
  const s = Math.abs(step);
  if (s % 2 === 0) {
    const bar = Math.floor(s / 8);
    const degree = theme.progression[bar % theme.progression.length] ?? 0;
    const root = theme.root + theme.scale[degree % theme.scale.length]! - 12;
    const arp = [0, 7, 12, 16];
    return { semi: root + arp[(s / 2) % 4]!, hand: 0 };
  }
  const mStep = (s - 1) / 2;
  const chordTone = mStep % 4 === 3 ? 4 : 0;
  return { semi: melodyStep(theme, mStep) + 12 + chordTone, hand: 1 };
}

// ---- runtime (browser only; never touched in node tests) --------------------
let ctx: AudioContext | null = null;
let baseBgm = 0.12;
let master: GainNode | null = null;
let bandAnalyser: AnalyserNode | null = null;
/** J-221: an explicit performance is foreground and ignores the ambient mute. */
let bandForeground = false;
let schedTimer: ReturnType<typeof setInterval> | null = null;
let nextStep = 0;
let nextTime = 0;

function playNote(freq: number, when: number, dur: number, wave: OscillatorType, vol: number): void {
  if (!ctx || !master) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = wave;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(vol, when);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(when);
  osc.stop(when + dur + 0.05);
}

/** Stop the band engine. Never close the shared default AudioContext. */
function haltBand(): void {
  if (schedTimer) {
    clearInterval(schedTimer);
    schedTimer = null;
  }
  detachLiveAnalyser();
  if (bandAnalyser) {
    try { bandAnalyser.disconnect(); } catch { /* ignore */ }
    bandAnalyser = null;
  }
  stopSongMouth();
  if (master) {
    try { master.gain.value = 0; } catch { /* already closed */ }
    try { master.disconnect(); } catch { /* ignore */ }
  }
  ctx = null;
  master = null;
  bandForeground = false;
  disarmBgmDuckIfIdle();
}

/**
 * Start her backing track — an original composition for this character.
 * Safe to call repeatedly (restarts the theme) and a no-op where WebAudio
 * is unavailable. Pair with stopMusic() when the performance ends.
 */
export function startMusic(characterId: string, opts?: { foreground?: boolean }): void {
  if (isMasterMuted()) return;
  // Owner 2026-12-21: background sound is OFF by default. Do not allocate an
  // AudioContext, gain graph or scheduler interval for a background bed while
  // disabled. J-221: an EXPLICIT performance (duet / sing ditty / piano move)
  // is foreground content, so it still plays when the ambient switch is off.
  const foreground = opts?.foreground === true;
  if (isBackgroundSoundMuted() && !foreground) return;
  if (typeof window === 'undefined') return;
  haltBand();
  primeSharedAudioContext();
  const theme = getTheme(characterId);
  const ac = createDefaultAudioContext();
  if (!ac) return;
  try { void ac.resume(); } catch { /* ignore */ }
  ctx = ac;
  bandForeground = foreground;
  baseBgm = theme.volume;
  const gain = ac.createGain();
  master = gain;
  // Arm the speech duck BEFORE the first gain write so a bed that starts while
  // she is still talking opens already under the voice.
  armBgmDuck();
  gain.gain.value = bgmGain(baseBgm, volumeLinear('bgmVol'), 'bgmVol', duck, foreground ? 1 : backgroundSoundOnFactor());
  // Tap the scheduled band so the same onset/BPM tracker used for clips can
  // lock the groove. The theme BPM is a correct floor here — we composed it.
  const an = ac.createAnalyser();
  an.fftSize = 256;
  gain.connect(an);
  an.connect(ac.destination);
  bandAnalyser = an;
  attachLiveAnalyser(an);
  setKnownTempo(theme.bpm);
  // Band fallback during a sing show: the lyrics are in the clip, so drive the
  // lips from the band envelope instead of leaving the mouth shut.
  if (performanceSessionPhase() === 'sing') startSongMouth(an);
  const eighth = 60 / theme.bpm / 2;
  nextStep = 0;
  nextTime = ac.currentTime;
  schedTimer = setInterval(() => {
    if (!ctx) return;
    while (nextTime < ctx.currentTime + 0.3) {
      if (nextStep % theme.bassEvery === 0) {
        playNote(noteFreq(bassStep(theme, nextStep)), nextTime, eighth * 1.8, 'sine', 0.5);
      }
      playNote(noteFreq(melodyStep(theme, nextStep)), nextTime, eighth * 0.9, theme.wave, 0.22);
      nextStep += 1;
      nextTime += eighth;
    }
  }, 100);
}

/** stop the procedural track immediately */
export function stopMusic(): void {
  // r86: while a performance (sing/duet/piano) owns the stage, the chat
  // pipeline's generic cleanup calls must NOT kill her music — the show
  // ends via endPerformanceMusic() or the performance timer instead.
  if (perfPreserve) return;
  haltBand();
}

/** true while a backing track is scheduled */
export function musicPlaying(): boolean {
  return schedTimer !== null;
}

// ---- r86: Karplus-Strong piano ----------------------------------------------
// A plucked string is noise fed through a feedback delay whose period equals
// the string's fundamental — the cheapest physically-modelled piano timbre
// there is, and it sounds genuinely like a felt hammer's ring. Buffers are
// cached per frequency so the scheduler only allocates once per note.

const KS_CACHE = new Map<string, AudioBuffer>();

function ksBurst(ac: AudioContext, freq: number): AudioBuffer {
  const key = freq.toFixed(2);
  const hit = KS_CACHE.get(key);
  if (hit) return hit;
  const sr = ac.sampleRate;
  const len = Math.round(sr * 1.4);
  const buf = ac.createBuffer(1, len, sr);
  const data = buf.getChannelData(0);
  const period = Math.max(2, Math.round(sr / freq));
  // seed one period with noise through a one-pole lowpass — the lowpass
  // keeps high notes from hissing while the low end stays warm
  let prev = 0;
  for (let i = 0; i < period && i < len; i++) {
    prev = (prev + (Math.random() * 2 - 1) * 0.9) * 0.5;
    data[i] = prev;
  }
  for (let i = period; i < len; i++) {
    data[i] = (data[i - period] + data[i - period + 1]) * 0.498;
  }
  if (KS_CACHE.size > 64) KS_CACHE.clear();
  KS_CACHE.set(key, buf);
  return buf;
}

function ksPlay(ac: AudioContext, dest: AudioNode, freq: number, when: number, vel: number): void {
  const src = ac.createBufferSource();
  src.buffer = ksBurst(ac, freq);
  const g = ac.createGain();
  g.gain.value = vel;
  src.connect(g);
  g.connect(dest);
  src.start(when);
}

let pianoCtx: AudioContext | null = null;
let pianoMaster: GainNode | null = null;
let pianoTimer: ReturnType<typeof setInterval> | null = null;
let pianoForeground = false;
let basePiano = 0.3;

function stepLinear(step: number | undefined, key: VolumeKey): number {
  if (typeof step !== 'number') return volumeLinear(key);
  return (isVolumeStep(step) ? step : DEFAULT_VOLUME) / 100;
}

// ---- shared BGM level + speech duck -----------------------------------------
// Every sustained music path (procedural band, Karplus-Strong piano, local and
// streamed library beds) writes its gain through lib/bgm-mix.ts `bgmGain()`
// with the SAME duck factor from lib/bgm-duck.ts. That is the single contract
// the owner's "BGM too loud" report is answered by: a lower idle bed and a
// deep duck under her voice, applied everywhere at once.
//
// `duck` is 1 while she is silent and ~0.178 while she speaks. The signal is
// speech.ts `isSpeaking()` (audio-driven `speakingUntil`), so it holds for the
// whole utterance including clause gaps and never pumps between clauses.

let duck = 1;
let duckUnsub: (() => void) | null = null;

/** Write every live music sink from the shared contract — no stray gains. */
function writeBgmGains(): void {
  const on = backgroundSoundOnFactor();
  const step = volumeLinear('bgmVol');
  if (master) {
    try { master.gain.value = bgmGain(baseBgm, step, 'bgmVol', duck, bandForeground ? 1 : on); } catch { /* closed */ }
  }
  if (pianoMaster) {
    try { pianoMaster.gain.value = bgmGain(basePiano, step, 'bgmVol', duck, pianoForeground ? 1 : on); } catch { /* closed */ }
  }
  if (clipGain || clipEl) {
    // writeClipGain applies the role trim, the duck and the mute factor itself.
    try { writeClipGain(volumeLinear(clipVolumeKey)); } catch { /* closed */ }
  }
}

/** Arm the speech-duck poll for as long as any music sink is alive. */
function armBgmDuck(): void {
  duck = syncBgmDuck();
  if (!duckUnsub) {
    duckUnsub = subscribeBgmDuck((factor) => {
      duck = factor;
      writeBgmGains();
    });
  }
}

/** Stop polling once the last sink halts (no idle work in a silent app). */
function disarmBgmDuckIfIdle(): void {
  if (master || pianoMaster || clipGain || clipEl) return;
  if (duckUnsub) {
    duckUnsub();
    duckUnsub = null;
  }
}

/** Re-apply the settings BGM step to a track that is already playing. */
export function applyBgmLevel(step?: number): void {
  const k = stepLinear(step, 'bgmVol');
  const on = backgroundSoundOnFactor();
  if (master) {
    try { master.gain.value = bgmGain(baseBgm, k, 'bgmVol', duck, bandForeground ? 1 : on); } catch { /* closed */ }
  }
  if (pianoMaster) {
    try { pianoMaster.gain.value = bgmGain(basePiano, k, 'bgmVol', duck, pianoForeground ? 1 : on); } catch { /* closed */ }
  }
  // writeClipGain applies `on` itself (WebAudio gain + element mute).
  if (clipVolumeKey === 'bgmVol') writeClipGain(k);
}

/** Re-apply the dialogue step to a premade song that is already playing. */
export function applyDialogueLevel(step?: number): void {
  if (clipVolumeKey !== 'voiceVol') return;
  const k = stepLinear(step, 'voiceVol');
  writeClipGain(k);
}

/**
 * Settings → Background sound: silence every live music source at once.
 * Called synchronously from the toggle's CustomEvent, so a loop that is
 * already scheduling notes ducks inside the click. Unmuting restores the same
 * nodes at the stored BGM step — nothing restarts, nothing is re-fetched, and
 * the character's spoken voice is untouched (it never goes through here).
 */
export function applyBackgroundSoundMute(): void {
  // One writer: idle trim + speech duck + the mute factor, same as every other
  // gain write, so unmuting right after a line still comes back (ducked).
  writeBgmGains();
}

/**
 * Diagnostic: live gain of each music stage, plus the song-bed / stream
 * element state. Used by tests; never read by playback.
 */
export function backgroundSoundSnapshot(): {
  band: number;
  piano: number;
  clip: number;
  bedVolume: number;
  bedMuted: boolean;
  /** shared speech-duck factor: 1 idle, ~0.178 while she speaks */
  duck: number;
} {
  const read = (node: GainNode | null): number => {
    if (!node) return 0;
    try { return node.gain.value; } catch { return 0; }
  };
  let bedVolume = 0;
  let bedMuted = false;
  if (clipEl) {
    try { bedVolume = clipEl.volume; } catch { /* stub */ }
    try { bedMuted = clipEl.muted; } catch { /* stub */ }
  }
  return {
    band: read(master),
    piano: read(pianoMaster),
    clip: read(clipGain),
    bedVolume,
    bedMuted,
    duck,
  };
}

function haltPiano(): void {
  if (pianoTimer) {
    clearInterval(pianoTimer);
    pianoTimer = null;
  }
  if (pianoMaster) {
    try { pianoMaster.gain.value = 0; } catch { /* already closed */ }
    try { pianoMaster.disconnect(); } catch { /* ignore */ }
  }
  pianoCtx = null;
  pianoMaster = null;
  pianoForeground = false;
  disarmBgmDuckIfIdle();
}

/**
 * r86 — start her piano arrangement: the theme's own melody in the right
 * hand over rolling broken chords in the left, on a physical-model piano
 * timbre. The piano move finally SOUNDS like a piano, not generic plucks.
 */
export function startPiano(characterId: string, opts?: { foreground?: boolean }): void {
  if (isMasterMuted()) return;
  const foreground = opts?.foreground === true;
  if (isBackgroundSoundMuted() && !foreground) return;
  if (typeof window === 'undefined') return;
  haltPiano();
  primeSharedAudioContext();
  const theme = getTheme(characterId);
  const ac = createDefaultAudioContext();
  if (!ac) return;
  try { void ac.resume(); } catch { /* ignore */ }
  pianoCtx = ac;
  pianoForeground = foreground;
  const gain = ac.createGain();
  basePiano = Math.min(0.4, theme.volume * 3.2);
  pianoMaster = gain;
  armBgmDuck();
  gain.gain.value = bgmGain(basePiano, volumeLinear('bgmVol'), 'bgmVol', duck, foreground ? 1 : backgroundSoundOnFactor());
  gain.connect(ac.destination);
  const eighth = 60 / theme.bpm / 2;
  let step = 0;
  let t = ac.currentTime;
  pianoTimer = setInterval(() => {
    if (!pianoCtx) return;
    while (t < pianoCtx.currentTime + 0.3) {
      const n = pianoStep(theme, step);
      ksPlay(pianoCtx, pianoMaster!, noteFreq(n.semi), t, n.hand === 0 ? 0.5 : 0.24);
      step += 1;
      t += eighth;
    }
  }, 100);
}

export function stopPiano(): void {
  haltPiano();
}

// ---- r86: performance preservation layer ------------------------------------
// Singing and piano are LONG performances, but the chat pipeline calls
// stopMusic() as generic cleanup the moment a reply commits — which used to
// cut her song dead after the first phrase. While a performance is live,
// stopMusic() is a no-op; the show ends on its own timer or when the user
// interrupts (endPerformanceMusic).

let perfPreserve = false;
let perfTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Start performance music that outlives the chat pipeline's stopMusic():
 *   'band'  — her backing track (dance / sing / duet)
 *   'piano' — the Karplus-Strong piano arrangement (piano move)
 * `ms` bounds the show; endPerformanceMusic() stops it early.
 */
export function startPerformanceMusic(kind: 'band' | 'piano', characterId: string, ms: number): void {
  if (isMasterMuted()) return;
  if (typeof window === 'undefined') return;
  endPerformanceMusic();
  perfPreserve = true;
  // J-221: an explicit performance owns the stage as foreground content — the
  // ambient background-sound switch (default off since J-195) must not silence
  // the piano move, duet band or live sing-along.
  if (kind === 'band') startMusic(characterId, { foreground: true });
  else startPiano(characterId, { foreground: true });
  perfTimer = setTimeout(() => endPerformanceMusic(), ms);
}

/** Stop library / procedural audio without tearing down performance-session. */
function haltPerformanceAudioOnly(opts?: { fadeOutSec?: number }): void {
  if (perfTimer) {
    clearTimeout(perfTimer);
    perfTimer = null;
  }
  perfPreserve = false;
  // Every new show starts the real-bed failure ladder from the top.
  bedFallbackDepth = 0;
  haltBand();
  haltPiano();
  haltClip(opts);
}

/** stop the preserved performance and release the stage */
export function endPerformanceMusic(): void {
  haltPerformanceAudioOnly({ fadeOutSec: 0 });
  endPerformanceSession();
}

// ---- premade library (songs + dance beds) -----------------------------------
// Same performance stage as the procedural band: stopMusic() will not cut a
// show short, endPerformanceMusic() stops beds instantly, and the settings steps scale
// the gain. Songs use dialogue volume and drive the viseme clock; dance beds
// use BGM. Playback is async and never awaited by chat or poke.

/** Bed style for the known-tempo fallback when CORS blocks the analyser. */
let clipStyle = '';

let clipGain: GainNode | null = null;
let clipCtx: AudioContext | null = null;
let clipSrc: AudioBufferSourceNode | null = null;
let clipAnalyser: AnalyserNode | null = null;
let clipEl: HTMLAudioElement | null = null;
let clipMediaSource: MediaElementAudioSourceNode | null = null;
let clipVolumeKey: VolumeKey = 'bgmVol';
let clipBase = CLIP_BASE_GAIN.dance;
let clipId: string | null = null;
let clipKind: 'song' | 'dance' | null = null;
let clipCharacter = 'default';
let loadToken = 0;
let mouthTimer: ReturnType<typeof setInterval> | null = null;
/** BufferSource / procedural fallback: when the bed became audible. */
let clipBedAnchorCtxSec: number | null = null;
let clipBedAnchorWallMs: number | null = null;

function markBedPlaybackAnchor(ctxSec?: number): void {
  if (typeof performance !== 'undefined') {
    clipBedAnchorWallMs = performance.now();
  }
  clipBedAnchorCtxSec = ctxSec ?? null;
}

function clearBedPlaybackAnchor(): void {
  clipBedAnchorCtxSec = null;
  clipBedAnchorWallMs = null;
}

/** Seconds since the active library / fallback bed became audible (0 when idle). */
export function libraryBedPlaybackSec(): number {
  if (typeof window === 'undefined' || !clipAudible) return 0;
  if (clipEl && !clipEl.paused) {
    return Math.max(0, clipEl.currentTime);
  }
  if (clipSrc && clipCtx && clipCtx.state === 'running' && clipBedAnchorCtxSec !== null) {
    return Math.max(0, clipCtx.currentTime - clipBedAnchorCtxSec);
  }
  if (clipBedAnchorWallMs !== null) {
    return Math.max(0, (performance.now() - clipBedAnchorWallMs) / 1000);
  }
  return 0;
}

/**
 * Beds start after intro TTS — flip play-and-record back to playback, then
 * prime WebAudio. Never awaited pin-before-play here (setSinkId raced unlock).
 */
function primeLibraryBedPlayback(): void {
  ensureCompanionPlaybackRoute();
  primeSharedAudioContext();
  const ac = createDefaultAudioContext();
  if (ac) {
    try { void ac.resume(); } catch { /* gesture may still be required */ }
  }
}

function writeClipGain(stepLinear: number): void {
  // Shared contract: dance / stream beds are trimmed 0.20 (−14.0 dB) while a
  // sung performance (`voiceVol`, foreground content) keeps its level; both
  // duck under a spoken line. J-221: every library song/music/bed is an
  // explicit foreground request, so the ambient background-sound switch
  // (default OFF since J-195) must NOT multiply this gain to zero.
  const role = clipVolumeKey === 'bgmVol' ? 'bgmVol' : 'voiceVol';
  const g = bgmGain(clipBase, stepLinear, role, duck, 1);
  if (clipGain) clipGain.gain.value = Math.max(0, g);
  if (clipEl) {
    clipEl.volume = Math.max(0, Math.min(1, g));
    // Hard kill for the HTMLAudio path (song-bed / stream loops) — volume 0
    // alone still sends samples on some engines.
    try { clipEl.muted = g <= 0; } catch { /* non-DOM Audio stub */ }
  }
}

function applyActiveClipGain(): void {
  writeClipGain(volumeLinear(clipVolumeKey));
}

function stopSongMouth(): void {
  if (mouthTimer) {
    clearInterval(mouthTimer);
    mouthTimer = null;
  }
  // J-126: the song's audio is over, so the mouth closes for good. `clearSpeechLevel`
  // alone would leave the gate open and let the TEXT clock (notifySpeaking) flap
  // the jaw after the music stopped.
  silenceMouth();
  clearSpeechLevel();
}

/**
 * Song lips follow the real audio envelope at ~55 ms, not a blind vowel
 * carousel. `readVocalFrame` derives jaw openness from time-domain RMS and
 * the vowel tint from the low/mid/high spectrum; the timbre decides the
 * shape while `aa` always tracks amplitude so the mouth never sticks shut.
 */
function startSongMouth(an: AnalyserNode): void {
  stopSongMouth();
  const timeData = new Float32Array(an.fftSize);
  const freqData = new Uint8Array(Math.max(16, an.frequencyBinCount));
  // Capture the node: the fallback band has no clipAnalyser, and a detached
  // node simply reads zeros (mouth closes) until stopSongMouth clears this.
  mouthTimer = setInterval(() => {
    const frame = readVocalFrame(an, timeData, freqData);
    feedSpeechLevel(frame.mouth, frame.vowel, 130);
  }, 55);
}

function armPerformance(ms: number): void {
  if (perfTimer) clearTimeout(perfTimer);
  perfPreserve = true;
  perfTimer = setTimeout(() => endPerformanceMusic(), ms);
}

/** True after `playing` was emitted for the active bed (sync path catch-up). */
let clipAudible = false;

export function activeLibraryClipId(): string | null {
  return clipId;
}

/** Bed reports audible — use to catch missed `amoji:library-clip` dispatches. */
export function isLibraryClipAudible(): boolean {
  return clipAudible && Boolean(clipId);
}

/** Notify UI that a library bed is audible — dance/sing body gates on this. */
function emitLibraryClipPlaying(id: string | null = clipId): void {
  if (typeof window === 'undefined' || !id) return;
  clipAudible = true;
  // A real bed made it to audible — the failure ladder starts fresh next time.
  bedFallbackDepth = 0;
  window.dispatchEvent(new CustomEvent('amoji:library-clip', { detail: { state: 'playing', id } }));
}

/**
 * A file/stream bed failed (dead CDN, CORS, decode). Music must still be REAL
 * audio — never the procedural band.
 *
 * Owner report 2026-11-25: "the music won't play, it plays some do do strange
 * sound". The Mixkit preview CDN answers 403 Forbidden to a browser <audio>
 * (verified live: `MEDIA_ERR_SRC_NOT_SUPPORTED`, code 4; `curl -I` → 403), and
 * the old fallback here started `startMusic()` — the WebAudio tone generator —
 * while still emitting `playing`. So every dance bed that failed became a
 * synthetic "do do do" and the UI announced a real track over it.
 *
 * New ladder, real audio only:
 *   1. the keyless curated Jamendo catalog (same-origin-proxyable, CORS-safe);
 *   2. a bundled CC0 bed (`/public/audio/…`, fetched + decoded locally);
 *   3. nothing — stop honestly instead of making an odd noise.
 * `startMusic()` stays available for ambience/piano performances
 * (`startPerformanceMusic`) but is never a music bed.
 */
let bedFallbackDepth = 0;

function startRealBedFallback(
  characterId: string,
  failed?: { url?: string; code?: number; el?: HTMLAudioElement | null },
): void {
  if (typeof window === 'undefined') return;
  // J-221: the fallback ladder is part of an explicit foreground performance;
  // the ambient switch must not turn a failed primary bed into silence here.
  if (isMasterMuted() || bedFallbackDepth >= 2) {
    // Nothing real left to play: drop the bed instead of beeping at her —
    // and say so, because a silent music tap must never look like playback.
    haltClip();
    noteMusicBedUnavailable({ url: failed?.url, reason: 'exhausted', code: failed?.code });
    return;
  }
  const kind: 'song' | 'dance' = clipKind === 'song' ? 'song' : 'dance';
  // J-229: a foreground request (song, or listen-focus music) keeps its
  // foreground level on the fallback bed. The old code overwrote the role
  // with `real.volume` (`bgmVol`), dropping the stand-in to −26 dBFS — the
  // exact "no music" level J-221 fixed for the primary bed.
  const keepForeground = kind === 'song' || clipVolumeKey === 'voiceVol';
  let real: PerformanceClip | null = null;
  // J-229: a remote provider that failed must land on a GUARANTEED local
  // bundled clip on the very next rung — another external CDN is not a
  // fallback the owner can hear. Curated Jamendo stays as the variety rung
  // for a failed local clip (or dance) and only while its host is alive.
  if (bedFallbackDepth === 0 && failed?.url && !isSameOriginUrl(failed.url)) {
    try {
      real = pickPerformanceClip({ kind, characterId, bed: kind === 'dance', n: 0 });
    } catch {
      real = null;
    }
  }
  if (!real && bedFallbackDepth === 0 && kind === 'dance') {
    const curated = curatedTrackForStyle(clipStyle || undefined, 0);
    if (curated) {
      const bed = curatedMusicBed(curated);
      if (!bedHostDead(bed.file)) real = bed;
    }
  }
  if (!real) {
    try {
      // Depth 1 picks a different local clip, so one bad file cannot loop.
      real = pickPerformanceClip({ kind, characterId, bed: kind === 'dance', n: bedFallbackDepth });
    } catch {
      real = null;
    }
  }
  if (!real) {
    haltClip();
    noteMusicBedUnavailable({ url: failed?.url, reason: 'exhausted', code: failed?.code });
    return;
  }
  // The requested bed did not become audible. Report it once, here, so every
  // failure path (element error, thrown play, dead host) has one honest voice.
  // J-227: name the stand-in bed so the room can say a fallback really started
  // (Mixkit 403 -> bundled bed) instead of the generic "nothing started" line.
  noteMusicBedUnavailable({
    url: failed?.url,
    reason: 'src-error',
    code: failed?.code,
    fallbackTitle: real.labels?.en || real.id,
  });
  bedFallbackDepth += 1;
  clipStyle = real.style;
  clipVolumeKey = keepForeground ? 'voiceVol' : real.volume;
  clipBase = keepForeground ? CLIP_BASE_GAIN.song : CLIP_BASE_GAIN[real.kind];
  clipId = real.id;
  clipKind = real.kind === 'song' ? 'song' : 'dance';
  const token = ++loadToken;
  // J-229: on Apple touch a NEW <audio> created after a failed play() is no
  // longer inside the tap's user activation, so WebKit rejects it and the
  // "fallback" is silent too. Retarget the SAME element that was play()'d in
  // the gesture to the bundled local asset — it is already unlocked.
  if (isAppleTouchDevice() && failed?.el && typeof Audio !== 'undefined') {
    if (!playClipElement(
      assetUrl(real.file),
      token,
      characterId,
      { crossOrigin: null, analysable: false },
      0,
      failed.el,
    )) {
      void playClip(real, token, characterId);
    }
    return;
  }
  // `playClip` re-enters this fallback on failure; `bedFallbackDepth` stops it.
  void playClip(real, token, characterId);
}

/**
 * Drop the premade clip only. Does not touch the preserve flag or the band.
 * J-229: release an element by dropping `src` instead of assigning `''`
 * (which resolves to the page URL and makes the browser fetch the HTML shell
 * as audio — error code 4 seen in the live probe).
 */
function releaseMediaElement(el: HTMLAudioElement): void {
  try { el.pause(); } catch { /* stub */ }
  try {
    if (typeof el.removeAttribute === 'function') el.removeAttribute('src');
    if (typeof el.load === 'function') el.load();
    else el.src = '';
  } catch {
    try { el.src = ''; } catch { /* stub */ }
  }
}

function haltClip(opts?: { fadeOutSec?: number }): void {
  loadToken += 1;
  stopSongMouth();
  detachLiveAnalyser();
  clipStyle = '';
  const src = clipSrc;
  const el = clipEl;
  const fadeOutSec = Math.max(0, opts?.fadeOutSec ?? 0);
  const media = clipMediaSource;
  const stale = clipCtx;
  const gain = clipGain;
  const an = clipAnalyser;
  clipSrc = null;
  clipEl = null;
  clipMediaSource = null;
  clipGain = null;
  clipAnalyser = null;
  clipCtx = null;
  clipId = null;
  clipKind = null;
  clipAudible = false;
  clearBedPlaybackAnchor();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('amoji:library-clip', { detail: { state: 'stopped' } }));
  }
  if (src) {
    try { src.stop(); } catch { /* already stopped */ }
  }
  if (el) {
    const fadeMs = Math.round(fadeOutSec * 1000);
    if (fadeMs > 0 && el.volume > 0.02) {
      const startVol = el.volume;
      const started = performance.now();
      const tick = () => {
        const t = (performance.now() - started) / fadeMs;
        if (t >= 1) {
          el.volume = startVol;
          releaseMediaElement(el);
          return;
        }
        el.volume = Math.max(0, startVol * (1 - t));
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    } else {
      releaseMediaElement(el);
    }
  }
  if (media) {
    try { media.disconnect(); } catch { /* ignore */ }
  }
  if (an) {
    try { an.disconnect(); } catch { /* ignore */ }
  }
  if (gain) {
    try { gain.gain.value = 0; } catch { /* closed */ }
    try { gain.disconnect(); } catch { /* ignore */ }
  }
  // Never close the shared default AudioContext — voice/SFX still need it.
  // Closing it after the first song made later sing/dance beds stay silent.
  if (stale && !isSharedDefaultAudioContext(stale) && stale.state !== 'closed') {
    void stale.close().catch(() => undefined);
  }
  disarmBgmDuckIfIdle();
}

/** Same-origin media only: cross-origin <audio> without CORS headers goes
 *  silent when rerouted through createMediaElementSource, so never touch it. */
function isSameOriginUrl(url: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URL(url, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

/**
 * Wire the audible HTMLAudio bed into the live beat clock after `playing`.
 * Same-origin media gets a real analyser (dance onsets + song lips). A
 * cross-origin preview keeps its plain element path and falls back to the
 * known/measured BPM clock — an honest tempo match, not an onset lock.
 */
function armClipFromElement(
  audio: HTMLAudioElement,
  url: string,
  playback?: ElementPlayback,
): void {
  stopSongMouth();
  // A bed that declares `analysable` uses that bit (it comes from
  // `musicPlaybackPlan()`); bundled same-origin clips keep the URL test.
  const analysable = playback ? playback.analysable : isSameOriginUrl(url);
  if (!analysable) {
    setKnownTempo(estimateBpm(clipStyle));
    return;
  }
  // J-229: NEVER reroute a native element into a WebAudio graph that is not
  // actually running. On iOS a suspended/interrupted AudioContext advances
  // `currentTime` while producing silence (paused=false, no sound). A direct
  // element always reaches the speaker; lip-sync/onsets are optional, sound
  // is not. Apple touch plays local clips untapped (see `playClip`).
  if (isAppleTouchDevice()) {
    setKnownTempo(estimateBpm(clipStyle));
    return;
  }
  primeSharedAudioContext();
  const ac = createDefaultAudioContext();
  if (!ac || ac.state !== 'running') {
    setKnownTempo(estimateBpm(clipStyle));
    return;
  }
  try {
    // MediaElementSource can only be created once per element.
    const media = ac.createMediaElementSource(audio);
    const an = ac.createAnalyser();
    an.fftSize = 256;
    const gain = ac.createGain();
    clipMediaSource = media;
    clipAnalyser = an;
    clipGain = gain;
    clipCtx = ac;
    applyActiveClipGain();
    // Route through WebAudio so analyser sees samples; element volume stays.
    media.connect(an);
    an.connect(gain);
    gain.connect(ac.destination);
    attachLiveAnalyser(an);
    setKnownTempo(estimateBpm(clipStyle));
    if (clipKind === 'song') startSongMouth(an);
  } catch {
    // Already wired or unsupported — keep the tempo fallback, no fake mouth.
    setKnownTempo(estimateBpm(clipStyle));
  }
}

/** Routing decision for one streamed bed (see `musicPlaybackPlan`). */
interface ElementPlayback {
  /** `'anonymous'` only when the bytes are CORS-readable and may be analysed. */
  crossOrigin: 'anonymous' | null;
  analysable: boolean;
  /** Internal: permits exactly one untapped retry after a CORS/load failure. */
  noUntappedRetry?: boolean;
}

/** Turn a resolved bed's `analysable` bit into the element routing. */
function playbackForClip(clip: PerformanceClip): ElementPlayback {
  const analysable = clip.analysable === true;
  return { crossOrigin: analysable ? 'anonymous' : null, analysable };
}

function playClipElement(
  url: string,
  token: number,
  characterId: string,
  playback?: ElementPlayback,
  /** Seconds to start inside the track (a resume rewind). 0 / undefined = top. */
  startAtSec = 0,
  /** J-229: reuse a gesture-unlocked element for an Apple-touch fallback. */
  existingEl?: HTMLAudioElement,
): boolean {
  if (typeof Audio === 'undefined') return false;
  try {
    primeLibraryBedPlayback();
    // Two-step construction: `crossOrigin` must be assigned BEFORE `src`, or
    // the element can never be tapped (docs/MUSIC_STREAMING.md §7).
    const audio = existingEl ?? new Audio();
    if (existingEl) {
      try { audio.pause(); } catch { /* stub */ }
      try { if (typeof audio.removeAttribute === 'function') audio.removeAttribute('src'); } catch { /* stub */ }
      try { if (typeof audio.load === 'function') audio.load(); } catch { /* stub */ }
      try { audio.currentTime = 0; } catch { /* stub */ }
    }
    if (playback?.crossOrigin) {
      try { audio.crossOrigin = playback.crossOrigin; } catch { /* stub */ }
    }
    audio.src = url;
    // A resume starts INSIDE the phrase, never at the top. `currentTime` can
    // only be set once the media knows its duration, so arm it on metadata
    // (and once more on the first `playing`, for engines that ignore a pre-play
    // seek). A seek past the end is clamped by the element itself.
    if (startAtSec > 0) {
      const seek = () => {
        try {
          if (audio.duration && Number.isFinite(audio.duration)) {
            audio.currentTime = Math.min(startAtSec, Math.max(0, audio.duration - 0.25));
          } else {
            audio.currentTime = startAtSec;
          }
        } catch { /* element not seekable yet */ }
      };
      audio.addEventListener('loadedmetadata', seek);
      audio.addEventListener('canplay', seek, { once: true });
    }
    // Own this element so duckExternalAudioForCompanion / pauseForeignPageMedia
    // never pause the song/dance bed when companion TTS starts (Pixel: no volume dip).
    try { audio.dataset.amojiAudio = '1'; } catch { /* non-DOM Audio stubs */ }
    // Marked separately: Settings → Background sound Mute owns this element, so
    // master-unmute / tab-return blanket restores must not un-mute it.
    try { audio.dataset.amojiBgm = '1'; } catch { /* non-DOM Audio stubs */ }
    audio.loop = true;
    clipEl = audio;
    applyActiveClipGain();
    // Gate dance + song mouth on real playback (playing / first audible samples).
    let emitted = false;
    const emitOnce = () => {
      if (emitted || token !== loadToken) return;
      emitted = true;
      audio.removeEventListener('playing', emitOnce);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      markBedPlaybackAnchor();
      // Wire lips/onsets only when the bed is audible — never during intro wait.
      armClipFromElement(audio, url, playback);
      emitLibraryClipPlaying(clipId);
    };
    const onTimeUpdate = () => {
      if (audio.currentTime > 0) emitOnce();
    };
    audio.addEventListener('playing', emitOnce);
    audio.addEventListener('timeupdate', onTimeUpdate);
    // Play-first + pin on reject only (#424). Never setSinkId in onplay.
    void startHtmlAudioOnDefaultSpeakers(audio, htmlAudioStartMode(false)).then(() => {
      if (token !== loadToken) return;
      // Some engines resolve play() before `playing`; currentTime>0 still counts.
      if (!audio.paused && audio.currentTime > 0) emitOnce();
    }, () => {
      if (token !== loadToken) return;
      audio.removeEventListener('playing', emitOnce);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      if (clipEl === audio) clipEl = null;
      // A stream we believed was CORS-readable can still fail: the edge cache
      // has served a foreign `Access-Control-Allow-Origin` before
      // (docs/MUSIC_STREAMING.md §1). Retry untapped — audible beats silent —
      // before dropping to a real fallback bed. Exactly one retry.
      if (playback?.analysable && !playback.noUntappedRetry) {
        const untapped = playClipElement(url, token, characterId, {
          crossOrigin: null,
          analysable: false,
          noUntappedRetry: true,
        }, startAtSec);
        if (untapped) return;
      }
      audio.pause();
      // 403 on an audio URL surfaces as "cannot play" (code 4): remember the
      // host so the next music press skips it instead of paying the silence.
      if (audio.error?.code === 4) noteDeadBed(url);
      // `startRealBedFallback` reports the failure to the room (and only it —
      // one honest voice per failed bed, whether it fell back or went silent).
      startRealBedFallback(characterId, { url, code: audio.error?.code, el: audio });
    });
    return true;
  } catch {
    return false;
  }
}

async function playClip(
  clip: PerformanceClip,
  token: number,
  characterId: string,
  startAtSec = 0,
): Promise<void> {
  const url = assetUrl(clip.file);
  primeLibraryBedPlayback();
  // J-229: iOS Safari drops transient tap activation across `await ac.resume()`,
  // `await fetch()` and `decodeAudioData()`. A native <audio> element can call
  // play() in the same call stack and stays audible even if the shared
  // WebAudio context is suspended/interrupted by the always-on mic. Use the
  // element path as primary on Apple touch; never leave a silent buffer start.
  if (isAppleTouchDevice()) {
    if (token !== loadToken) return;
    if (!playClipElement(url, token, characterId, { crossOrigin: null, analysable: false }, startAtSec)) {
      startRealBedFallback(characterId, { url });
    }
    return;
  }
  const ac = createDefaultAudioContext();
  if (!ac) {
    if (token !== loadToken) return;
    if (!playClipElement(url, token, characterId, undefined, startAtSec)) startRealBedFallback(characterId, { url });
    return;
  }
  try {
    try { await ac.resume(); } catch { /* gesture may still be required */ }
    // Suspended context → HTMLAudioElement (gesture-unlocked media path).
    if (ac.state !== 'running') {
      if (token !== loadToken) return;
      if (!playClipElement(url, token, characterId, undefined, startAtSec)) startRealBedFallback(characterId, { url });
      return;
    }
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    const raw = await res.arrayBuffer();
    if (token !== loadToken) return;
    const buffer = await ac.decodeAudioData(raw.slice(0));
    if (token !== loadToken) return;
    clipCtx = ac;
    const gain = ac.createGain();
    clipGain = gain;
    applyActiveClipGain();
    gain.connect(ac.destination);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    // Both songs and dance beds feed the analyser now: songs drive lips,
    // dance beds drive the live onset/BPM clock and beat accent.
    const an = ac.createAnalyser();
    an.fftSize = 256;
    src.connect(an);
    an.connect(gain);
    clipAnalyser = an;
    // BufferSource starts samples immediately — emit playing only after start().
    // Mouth follows the same gate: never flap before audible samples.
    clipBedAnchorCtxSec = ac.currentTime;
    markBedPlaybackAnchor(ac.currentTime);
    /**
     * A resume starts INSIDE the phrase. `start(0, offset)` skips into the
     * buffer; the anchor stays the moment of `start()`, so the offset the room
     * reports afterwards is the time SINCE the resume, which is what the next
     * interruption needs. The offset is wrapped by the clip's own duration (a
     * looped bed can legitimately be resumed past its end).
     */
    const dur = buffer.duration || 0;
    const from = startAtSec > 0 && dur > 0 ? startAtSec % dur : 0;
    src.start(0, from);
    clipSrc = src;
    attachLiveAnalyser(an);
    setKnownTempo(estimateBpm(clip.style));
    if (clip.kind === 'song') startSongMouth(an);
    emitLibraryClipPlaying(clip.id);
  } catch {
    if (token !== loadToken) return;
    if (clipCtx === ac) clipCtx = null;
    if (!playClipElement(url, token, characterId, undefined, startAtSec)) startRealBedFallback(characterId, { url });
  }
}

function streamDanceClip(
  stream: NonNullable<ReturnType<typeof pickStreamTrack>>,
): PerformanceClip {
  return {
    id: `stream:${stream.id}`,
    kind: 'dance',
    style: stream.style,
    file: stream.url,
    durationMs: stream.durationMs,
    volume: 'bgmVol',
    moods: ['happy', 'neutral'],
    langs: ['en', 'yue', 'zh', 'ja'],
    characters: [],
    labels: { en: stream.title, yue: stream.title, zh: stream.title, ja: stream.title },
    license: 'Mixkit-Free',
    credit: stream.credit,
    source: stream.source,
    // Mixkit previews were never verified CORS-readable: play untapped with
    // the known-tempo clock. Only the curated Jamendo catalog is analysable.
    analysable: false,
  };
}

export type LibraryPerfQuery = ClipQuery & {
  ms?: number;
  style?: MusicStyleId | string;
  /** Exact Mixkit/PD track from a select offer. */
  streamId?: string;
  /**
   * Owner 2026-12-08: a numbered "listen" row asks for MUSIC, not ambience.
   * A listen bed is foreground content like a sung performance, so it keeps
   * the dialogue level instead of the −14 dB background trim. Without this the
   * owner's music taps landed at 0.048 (−26 dBFS) — "no music playing".
   */
  listenFocus?: boolean;
};

/**
 * Bed hosts that already answered `MEDIA_ERR_SRC_NOT_SUPPORTED` in this session
 * — the browser's verdict on an HTTP 403 audio URL (code 4). The owner-pinned
 * Mixkit previews do exactly this every time (verified live 2026-11-25: 403 to
 * `<audio>`, 403 to `curl -I`), so a second music press must not burn another
 * failed request and a second of silence before reaching a bed that plays.
 * Only code 4 is remembered: a transient network failure (code 2) must not
 * blacklist a provider for the rest of the session.
 */
const deadBedHosts = new Set<string>();

function bedHostOf(url: string): string {
  try {
    const base = typeof window !== 'undefined' ? window.location.href : 'http://localhost/';
    return new URL(url, base).host;
  } catch {
    return '';
  }
}

function bedHostDead(url: string): boolean {
  const host = bedHostOf(url);
  return !!host && deadBedHosts.has(host);
}

function noteDeadBed(url: string): void {
  const host = bedHostOf(url);
  if (host) deadBedHosts.add(host);
}

/**
 * `amoji:music-bed-unavailable` — a music request that never became audible.
 *
 * Owner 2026-12-08: "the music button, I saw them, but no music or song
 * playing". The old path swallowed a dead provider: the element failed, a
 * different bed quietly replaced it, and the screen still claimed his track
 * was playing. A failure he cannot hear must at least be a failure he can
 * read, so the chat UI listens for this and says which track could not play.
 */
export const MUSIC_BED_UNAVAILABLE_EVENT = 'amoji:music-bed-unavailable';

export interface MusicBedUnavailableDetail {
  /** Asset the player tried, when known. */
  url?: string;
  /** `src-error` (provider/CORS/decode) or `exhausted` (no bed left). */
  reason: 'src-error' | 'exhausted';
  /** MediaError code, when the element reported one (4 = unsupported src). */
  code?: number;
  /**
   * J-227: on `src-error`, the catalogue label of the real stand-in bed that
   * will play next (e.g. "Jay"). Absent when nothing could be started.
   */
  fallbackTitle?: string;
}

function noteMusicBedUnavailable(detail: MusicBedUnavailableDetail): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(MUSIC_BED_UNAVAILABLE_EVENT, { detail }));
  } catch {
    /* non-DOM test stubs */
  }
}

/**
 * Resolve the streamed bed for a dance ask, in priority order:
 *   1. exact pick from a select chip (Mixkit catalogue, then keyless Jamendo);
 *   2. the owner's pinned Mixkit beds — his own picks always win;
 *   3. the keyless curated Jamendo catalog for styles the pinned pool cannot
 *      answer (jazz, lofi, hiphop, electronic, chill, ballad…), which used to
 *      fall back to a local CC0 clip;
 *   4. Mixkit style rotation.
 * Returns `null` when nothing applies; the caller then picks a CC0 clip.
 */
function resolveStreamBed(q: LibraryPerfQuery): PerformanceClip | null {
  const exact = streamTrackById(q.streamId);
  if (exact) return streamDanceClip(exact);
  const curatedExact = curatedMusicTrackById(q.streamId);
  if (curatedExact) return curatedMusicBed(curatedExact);
  const styleId = q.style as MusicStyleId | undefined;
  const owner = pickOwnerStreamTrack(styleId, q.n ?? 0);
  if (owner && !bedHostDead(owner.url)) return streamDanceClip(owner);
  const curated = curatedTrackForStyle(styleId, q.n ?? 0, q.mood);
  if (curated) {
    const bed = curatedMusicBed(curated);
    if (!bedHostDead(bed.file)) return bed;
  }
  const mixkit = styleId ? pickStreamTrack(styleId, q.n ?? 0) : null;
  return mixkit && !bedHostDead(mixkit.url) ? streamDanceClip(mixkit) : null;
}

/**
 * Resolve which library / stream clip would play — no audio side effects.
 * Same inputs as {@link startLibraryPerformance} so announce-then-play stays stable.
 */
export function resolveLibraryPerformance(q: LibraryPerfQuery): PerformanceClip {
  const ownerSong = pickOwnerSongClipId(q);
  const withOwner = ownerSong && !q.clipId ? { ...q, clipId: ownerSong } : q;
  if (withOwner.clipId) return pickPerformanceClip(withOwner);
  const stream = q.kind === 'dance' ? resolveStreamBed(withOwner) : null;
  if (stream) return stream;
  return pickPerformanceClip(withOwner);
}

/**
 * J-223: pick an auto-selected music/dance/song clip without repeating anything
 * already played this rotation cycle. Explicit rail/select picks carry an id and
 * skip this helper. When the whole candidate ring has been heard, `looped` is
 * true so the caller can start a fresh cycle cleanly.
 */
export function resolveFreshLibraryPerformance<T extends LibraryPerfQuery>(
  q: T,
  played?: Iterable<string>,
  maxBumps = 16,
): { query: T; clip: PerformanceClip; looped: boolean } {
  const seen = new Set(played ?? []);
  let query = q;
  let clip = resolveLibraryPerformance(query);
  if (!seen.has(clip.id)) return { query, clip, looped: false };
  for (let bump = 1; bump <= maxBumps; bump += 1) {
    const bumped = { ...query, n: (Number(query.n) || 0) + bump } as T;
    const candidate = resolveLibraryPerformance(bumped);
    if (!seen.has(candidate.id)) return { query: bumped, clip: candidate, looped: false };
  }
  // Every nearby candidate was already heard: wrap around to the next seed,
  // still avoiding a direct replay of the clip just played.
  const wrap = { ...query, n: (Number(query.n) || 0) + 1 } as T;
  const candidate = resolveLibraryPerformance(wrap);
  return { query: wrap, clip: candidate, looped: true };
}

/**
 * Play a premade song or dance bed from the library. When `style` is set and
 * a royalty-free stream URL exists, prefer that bed (HTMLAudioElement);
 * otherwise local CC0 clips. A dead provider degrades to another REAL bed —
 * never to the procedural band (see `startRealBedFallback`).
 */
export function startLibraryPerformance(
  q: ClipQuery & {
    ms: number;
    style?: MusicStyleId | string;
    streamId?: string;
    listenFocus?: boolean;
  },
): PerformanceClip {
  const ownerSong = pickOwnerSongClipId(q);
  const query = ownerSong && !q.clipId ? { ...q, clipId: ownerSong } : q;
  // Exact clip picks skip the stream bed path.
  if (!query.clipId) {
  const styleId = query.style as MusicStyleId | undefined;
  const synthetic = query.kind === 'dance' ? resolveStreamBed(query) : null;
  if (synthetic) {
    const holdMs = Math.max(query.ms, synthetic.durationMs + 600);
    // J-221: library songs/music are explicit foreground performance audio.
    if (isMasterMuted() || typeof window === 'undefined') return synthetic;
    if (clipId === synthetic.id && perfPreserve) {
      armPerformance(holdMs);
      // Already audible — re-emit so body dance can re-sync / extend hold.
      emitLibraryClipPlaying(synthetic.id);
      return synthetic;
    }
    haltPerformanceAudioOnly({ fadeOutSec: 0 });
    primeLibraryBedPlayback();
    perfPreserve = true;
    armBgmDuck();
    clipId = synthetic.id;
    clipKind = 'dance';
    clipStyle = synthetic.style;
    clipVolumeKey = query.listenFocus ? 'voiceVol' : 'bgmVol';
    clipBase = query.listenFocus ? CLIP_BASE_GAIN.song : CLIP_BASE_GAIN.dance;
    clipCharacter = query.characterId ?? STYLE_THEME_ID[styleId ?? 'default'] ?? 'default';
    armPerformance(holdMs);
    const token = ++loadToken;
    // Curated Jamendo beds hand their CORS verdict to the element so a
    // readable stream can drive the beat analyser; Mixkit stays untapped.
    if (!playClipElement(synthetic.file, token, clipCharacter, playbackForClip(synthetic))) {
      startRealBedFallback(clipCharacter, { url: synthetic.file });
    }
    return synthetic;
  }
  } // end !clipId stream path
  const clip = pickPerformanceClip(query);
  const holdMs = Math.max(query.ms, (clip.durationMs || 0) + 600);
  if (isMasterMuted() || typeof window === 'undefined') return clip;
  if (clipId === clip.id && perfPreserve) {
    armPerformance(holdMs);
    emitLibraryClipPlaying(clip.id);
    return clip;
  }
  haltPerformanceAudioOnly({ fadeOutSec: 0 });
  primeLibraryBedPlayback();
  perfPreserve = true;
  armBgmDuck();
  clipId = clip.id;
  clipKind = clip.kind === 'song' ? 'song' : 'dance';
  clipStyle = clip.style;
  // Owner 2026-12-08: a numbered "listen" tap is a request to HEAR that track,
  // so it is foreground content like a sung take (role `voiceVol`, no −14 dB
  // bed trim). As a background bed it sat at 0.3 × 0.8 × 0.2 = 0.048
  // (−26.4 dBFS) and the owner reported "no music playing". It still ducks
  // under her spoken lines via `duck`.
  clipVolumeKey = query.listenFocus ? 'voiceVol' : clip.volume;
  clipBase = query.listenFocus ? CLIP_BASE_GAIN.song : CLIP_BASE_GAIN[clip.kind];
  clipCharacter = query.characterId ?? 'default';
  armPerformance(holdMs);
  const token = ++loadToken;
  void playClip(clip, token, clipCharacter);
  return clip;
}

/**
 * THE SONG HE STOPPED — captured at the cut, replayed a little earlier.
 *
 * Owner (2026-12-14, verbatim): 「keep in storage that allow the user to say
 * continue the previous … stopped song or music, continue the music in the
 * stopped point」 and then 「we can resume a little bit earlier of the stopped
 * point」.
 *
 * `haltClip()` destroys the element and clears `clipId`, so the position was
 * unrecoverable before this: a stopped song could only ever be started again
 * from the top. This snapshot is taken BEFORE the cut, and
 * {@link resumeLibraryBedAt} replays the SAME clip from the rewound offset.
 */
export interface BedResumePoint {
  clipId: string;
  clipKind: 'song' | 'dance';
  style?: string;
  listenFocus?: boolean;
  /** Character the bed belonged to (resume must keep the same themed stage). */
  characterId: string;
}

export interface BedSnapshot extends BedResumePoint {
  /** Playback position at the cut, seconds (0 when nothing was audible). */
  offsetSec: number;
  /** The resolved clip at the moment of the cut (diagnostics / title). */
  clip: PerformanceClip;
}

/**
 * Re-resolve the exact clip a snapshot names. A streamed provider bed is
 * rebuilt from the catalogue; a library clip is looked up by id.
 *
 * Returns null when the id no longer resolves: `pickPerformanceClip` FALLS
 * BACK to a rotated pick for an unknown id (`pickPerformanceClip` → the whole
 * bank), so its answer is verified against the requested id. A pruned take must
 * never be silently replaced by a different song under 「繼續」.
 */
export function resolveResumableBed(point: BedResumePoint): PerformanceClip | null {
  return resolveBedClip(point.clipId, point.clipKind);
}

function resolveBedClip(clipId: string, clipKind: 'song' | 'dance'): PerformanceClip | null {
  try {
    if (clipId.startsWith('stream:')) {
      const id = clipId.slice('stream:'.length);
      const stream = streamTrackById(id);
      if (stream) return streamDanceClip(stream);
      const curated = curatedMusicTrackById(id);
      return curated ? curatedMusicBed(curated) : null;
    }
    const clip = pickPerformanceClip({ kind: clipKind, clipId });
    // The picker rotates when the id is unknown; only an id-preserving answer
    // is the clip that was playing.
    return clip && clip.id === clipId ? clip : null;
  } catch {
    return null;
  }
}

/**
 * What is on stage right now, or null. Reads live playback only — the same
 * facts `libraryBedPlaybackSec()` already reports, so a snapshot can never
 * describe a bed that is not sounding.
 */
export function snapshotPlayingBed(): BedSnapshot | null {
  if (typeof window === 'undefined' || !clipAudible || !clipId || !clipKind) return null;
  const offsetSec = libraryBedPlaybackSec();
  const listenFocus = clipVolumeKey === 'voiceVol';
  const clip = resolveBedClip(clipId, clipKind);
  if (!clip) return null;
  return {
    clipId,
    clipKind,
    offsetSec,
    style: clipStyle || undefined,
    listenFocus,
    characterId: clipCharacter,
    clip,
  };
}

/**
 * Play the stopped bed again from `startSec` — the SAME clip, seeked into the
 * track, never a fresh pick (owner: "continue the music in the stopped point").
 *
 * Takes the PERSISTABLE point (ids only, no object graph): the clip is
 * re-resolved from `lib/interrupted-turn.ts`'s stored record, which may have
 * survived a reload through `sessionStorage`. A clip that no longer resolves
 * returns false rather than substituting a different song.
 *
 * The hold is armed from the resume moment so the bed can outlive the ordinary
 * chat cleanup exactly as a first play does.
 */
export function resumeLibraryBedAt(point: BedResumePoint, startSec: number): boolean {
  if (typeof window === 'undefined') return false;
  if (isMasterMuted()) return false;
  const clip = resolveBedClip(point.clipId, point.clipKind);
  if (!clip?.file) return false;
  haltPerformanceAudioOnly({ fadeOutSec: 0 });
  primeLibraryBedPlayback();
  perfPreserve = true;
  armBgmDuck();
  clipId = clip.id;
  clipKind = clip.kind === 'song' ? 'song' : 'dance';
  clipStyle = point.style ?? clip.style;
  clipVolumeKey = point.listenFocus ? 'voiceVol' : clip.volume;
  clipBase = point.listenFocus ? CLIP_BASE_GAIN.song : CLIP_BASE_GAIN[clip.kind];
  clipCharacter = point.characterId || clipCharacter || 'default';
  // The resume restarts inside the phrase, so the hold only has to cover what
  // is LEFT of the track from `startSec` — the ordinary arm/expiry machinery
  // stays identical to a first play.
  const remainingMs = Math.max(1_000, (clip.durationMs || 0) - Math.max(0, startSec) * 1000);
  armPerformance(remainingMs + 600);
  const token = ++loadToken;
  const url = assetUrl(clip.file);
  // Streamed provider beds are HTMLAudioElement-only (never a buffer path).
  if (clip.id.startsWith('stream:')) {
    if (!playClipElement(url, token, clipCharacter, playbackForClip(clip), startSec)) {
      startRealBedFallback(clipCharacter, { url });
      return false;
    }
    return true;
  }
  void playClip(clip, token, clipCharacter, startSec);
  return true;
}

/**
 * Speech-start hook (called from lib/voice.ts just before a line is spoken).
 *
 * History: this used to be a no-op because an earlier 4.2 s auto-duck made
 * voice and BGM "fight each other". That was the wrong fix — the real problem
 * was a duck with no reliable speech signal behind it. The duck is now driven
 * by `isSpeaking()` (audio-driven `speakingUntil`, see lib/bgm-duck.ts), so it
 * lasts exactly as long as the line — clause gaps included — and releases
 * smoothly afterwards instead of timing out mid-sentence.
 *
 * `_amount`/`_ms` stay in the signature for the old call sites; the depth is
 * one shared constant (`BGM_DUCK_DB`) so every BGM path ducks by the same
 * amount.
 */
export function duckLibraryBed(_amount = 0.28, _ms = 4200): void {
  requestBgmDuck();
}

// Settings → Background sound: switching it OFF releases every live music
// source (graph, timers, element) on the same click — not just gain 0 — so a
// disabled background sound leaves no scheduler or decoder running. Opting
// back in only re-applies stored levels to anything still live; new ambience
// arms from the Settings close path / next backdrop, never from here.
if (typeof window !== 'undefined') {
  subscribeBackgroundSound((muted) => {
    try {
      // J-221: the ambient switch owns only background beds. Explicit
      // foreground performances (library songs/music, piano move, duet,
      // live ditty) keep sounding; unsolicited background band/piano stops.
      if (muted) {
        if (!bandForeground) haltBand();
        if (!pianoForeground) haltPiano();
      }
      applyBackgroundSoundMute();
    } catch { /* ignore */ }
  });
}
