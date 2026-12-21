'use client';
// Procedural sound-effects + ambient-scene engine (r2026-10-04.82).
// Everything is synthesized live in WebAudio — no audio files, no network,
// no keys — the same philosophy as music.ts. Two layers:
//   AMBIENT — the backdrop gains a voice: rain patter + distant thunder on
//     the rainy-night scene, campfire crackle at the ember camp, wind and
//     birdsong over the meadow, open-air room tone under the stars… started
//     by the chat panel, keyed by background id, crossfaded on scene change.
//
// r-bgmfix: NO ambient element may be a pitched oscillator in the 40–120 Hz
// range. Owner report 2026-11-30: "the background hummmmmmmm sound is very
// annoying". The old `drone` bed was two unstopped sines at 110 Hz / 164.81 Hz
// (left connected for as long as the scene lived) and the old `hum` bed was
// 60 Hz + 120 Hz — literal mains hum. Both read as a mains drone, not as air.
// They are now broadband filtered noise (`air`, `street`) with a slow gain
// gust and no pitch at all. Same for thunder (was a 46 Hz sine) and crickets
// (was a 4300 Hz sine beep, the owner's "ding ding").
//   ONE-SHOTS — her body makes noise now: a boing on every hop, whoosh-thud
//     for kung fu, long chimes for tai chi, plucked notes for piano, a
//     little violin phrase, ice-cream munching, jogging footsteps, a glass
//     clink for the fine-dining toast — plus giggle trills when she laughs
//     and a soft boing when you poke her.
// r2026-10-05.102: voice-hold — see the block below; foley never rings over
//   a speak attempt anymore.
// Pure-data tables are exported for tests; every AudioContext touch is lazy
// so node selftests stay side-effect free. Master switch: localStorage
// 'amoji.sfx' = 'off' silences everything (a Settings toggle can call
// setSfxEnabled).

import type { MoveKind } from './moves';
import { createDefaultAudioContext } from './audio-output';
import { DEFAULT_VOLUME, isVolumeStep, volumeLinear } from './audio-levels';
import { isMasterMuted, subscribeMasterMute } from './master-mute';
import {
  backgroundSoundOnFactor, isBackgroundSoundMuted, subscribeBackgroundSound,
} from './background-sound';
import { subscribeBgmDuck, syncBgmDuck } from './bgm-duck';
import { isUiSoundsEnabled } from './ui-sound';

// ---------------------------------------------------------------------------
// pure data — node-testable
// ---------------------------------------------------------------------------

/** ambient elements a scene is built from (composed by the runtime below) */
export type AmbientElement =
  | 'rain' | 'thunder'   // rainy night
  | 'fire'               // campfire crackle
  | 'wind' | 'birds'     // meadows, blossom
  | 'crickets'           // warm evenings
  | 'air' | 'street'     // open-air room tone / distant city (was drone / hum)
  | 'bubbles';           // underwater

/**
 * Backdrop id → its ambient recipe (mirrors the SCENE_LINES keys).
 *
 * Every low layer here is NOISE, never a fixed-pitch tone: a steady sine in
 * the 40–120 Hz band is exactly what the owner hears as a hum.
 */
export const AMBIENT_MAP: Record<string, AmbientElement[]> = {
  void: ['air', 'crickets'],
  aurora: ['air', 'wind'],
  ember: ['fire', 'air'],
  sakura: ['wind', 'birds'],
  abyss: ['bubbles', 'air'],
  rain: ['rain', 'thunder'],
  sunset: ['air', 'crickets', 'birds'],
  meadow: ['wind', 'birds'],
  cloudsea: ['wind', 'air'],
  neon: ['street', 'wind'],
  snowmoon: ['wind', 'air'],
  galaxy: ['air'],
};
export const AMBIENT_DEFAULT: AmbientElement[] = ['air'];

/** moves the backing-track engine already covers — no one-shot on top */
export const MOVE_SFX_SKIP: MoveKind[] = ['dance', 'sing'];

// ---------------------------------------------------------------------------
// runtime (browser only; never touched in node tests)
// ---------------------------------------------------------------------------

let ac: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;
let unlockBound = false;

function ctx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ac) {
    ac = createDefaultAudioContext();
    if (!ac) return null;
    // autoplay policies start the context suspended — resume on the first
    // real gesture and on every later call, whichever comes first
    if (!unlockBound) {
      unlockBound = true;
      const kick = () => { if (ac && ac.state === 'suspended') void ac.resume().catch(() => undefined); };
      window.addEventListener('pointerdown', kick, { passive: true });
      window.addEventListener('keydown', kick, { passive: true });
    }
  }
  if (ac.state === 'suspended') void ac.resume().catch(() => undefined);
  return ac;
}

function noise(c: AudioContext): AudioBuffer {
  if (!noiseBuf || noiseBuf.sampleRate !== c.sampleRate) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

export function sfxEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  if (isMasterMuted()) return false;
  try { return window.localStorage.getItem('amoji.sfx') !== 'off'; } catch { return true; }
}

export function setSfxEnabled(on: boolean): void {
  if (typeof window === 'undefined') return;
  try { window.localStorage.setItem('amoji.sfx', on ? 'on' : 'off'); } catch { /* ignore */ }
  if (!on) ambientStop();
}

/** true while an ambient scene bed is running */
export function ambientPlaying(): boolean {
  return current !== null;
}

// ---- shared BGM speech duck (lib/bgm-duck.ts) -------------------------------
// The ambient scene bed is a background path too: rain / fire / wind must get
// out of the way of her voice exactly like the music beds do. Level is the
// Settings → Background music step × the Background-sound mute switch × the
// shared duck factor.
//
// t-bgmrestore (owner report 2026-12-08): this bed used to read `sfxVol`, the
// "Sound effects" step — the slider that also owns the UI ding sounds. So the
// slider the owner naturally reached for (Background music) did nothing to the
// scene, and turning the effects down to kill the dings silenced the scene too
// (`sfxVol=20` → ≈ −40 dBFS air bed). It now follows `bgmVol` like every other
// background sink. The DEFAULT is unchanged: `bgmVol` and `sfxVol` both default
// to 80, so the approved "much quieter" bed still opens at exactly 0.8 linear.
// The ambient elements are already far below speech (element gains 0.014–0.085),
// so they take the duck but not the extra idle trim music beds get; the owner's
// "BGM too loud" report is about music, and dimming rain/wind further would
// make a chosen scene unreadable.
let ambientDuck = 1;
let ambientDuckUnsub: (() => void) | null = null;

/** Master level for the live ambient bed (0 when muted). */
function ambientLevel(step?: number): number {
  const stepLevel = typeof step === 'number'
    ? (isVolumeStep(step) ? step : DEFAULT_VOLUME) / 100
    : volumeLinear('bgmVol');
  return stepLevel * backgroundSoundOnFactor() * ambientDuck;
}

function armAmbientDuck(): void {
  ambientDuck = syncBgmDuck();
  if (!ambientDuckUnsub) {
    ambientDuckUnsub = subscribeBgmDuck((factor) => {
      ambientDuck = factor;
      applyAmbientMute();
    });
  }
}

function disarmAmbientDuck(): void {
  if (!ambientDuckUnsub) return;
  ambientDuckUnsub();
  ambientDuckUnsub = null;
}

/**
 * Re-apply the Settings → Background music step to the live ambient bed.
 * Lives here (not in `music.ts`) because the bed is built here; the Settings
 * sheet calls it beside `applyBgmLevel` for the one slider that now owns both
 * background layers. Cancels a scheduled fade first (see applyAmbientMute).
 */
export function applyAmbientBgmLevel(step?: number): void {
  if (!current || !ac) return;
  try {
    const gain = current.handle.master.gain;
    gain.cancelScheduledValues(ac.currentTime);
    gain.value = ambientLevel(step);
  } catch { /* closed */ }
}

// ---- r102: voice-hold — foley never rings over a speak attempt -------------
// Simon's report: a "bell" and "typing sounds" right when she tries to talk.
// Root cause: every speak() coincides with a movement trigger, and the
// movement foley from this module fired at full volume while all three TTS
// tiers were silently failing — the taichi temple-bowl chime and the twinkle
// ambient pings read as a "bell"; the crickets' 4300Hz ticks read as
// "typing". voice.ts holds the foley for one speak window around each
// attempt and releases it the instant any tier's audio actually starts.
let voiceHoldUntil = 0;
/** r102: suppress one-shots + ambient ticks for `ms` (default one speak window). */
export function sfxVoiceHold(ms = 12_000): void {
  voiceHoldUntil = Date.now() + ms;
}
/** r102: a tier's audio started — let the foley back in immediately. */
export function sfxVoiceRelease(): void {
  voiceHoldUntil = 0;
}
const voiceHeld = (): boolean => Date.now() < voiceHoldUntil;

// ---- low-level one-shot helpers ---------------------------------------------

interface ToneOpts {
  freq: number; at: number; dur: number; vol: number;
  wave?: OscillatorType; slideTo?: number; attack?: number;
}

function tone(c: AudioContext, dest: AudioNode, o: ToneOpts): void {
  const vol = o.vol * volumeLinear('sfxVol');
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.wave ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, o.at);
  if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, o.at + o.dur);
  const atk = o.attack ?? 0.012;
  g.gain.setValueAtTime(0, o.at);
  g.gain.linearRampToValueAtTime(vol, o.at + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, o.at + o.dur);
  osc.connect(g);
  g.connect(dest);
  osc.start(o.at);
  osc.stop(o.at + o.dur + 0.05);
}

interface BurstOpts {
  at: number; dur: number; vol: number;
  type?: BiquadFilterType; f0: number; f1?: number; q?: number;
  /** fade-in seconds (default 0.012). A distant rumble needs a slow swell. */
  attack?: number;
}

function burst(c: AudioContext, dest: AudioNode, o: BurstOpts): void {
  const vol = o.vol * volumeLinear('sfxVol');
  const s = c.createBufferSource();
  s.buffer = noise(c);
  s.loop = true;
  const f = c.createBiquadFilter();
  f.type = o.type ?? 'bandpass';
  f.frequency.setValueAtTime(o.f0, o.at);
  if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, o.at + o.dur);
  f.Q.value = o.q ?? 1;
  const g = c.createGain();
  g.gain.setValueAtTime(0, o.at);
  g.gain.linearRampToValueAtTime(vol, o.at + (o.attack ?? 0.012));
  g.gain.exponentialRampToValueAtTime(0.0001, o.at + o.dur);
  s.connect(f);
  f.connect(g);
  g.connect(dest);
  s.start(o.at);
  s.stop(o.at + o.dur + 0.05);
}

// ---- one-shots keyed off her body -------------------------------------------

/** a movement performance now comes with its own foley — call for every triggerMove */
export function playMoveSfx(kind: MoveKind): void {
  if (MOVE_SFX_SKIP.includes(kind)) return; // the music engine carries these
  if (voiceHeld()) return; // r102: never ring foley over a speak attempt
  const c = ctx();
  if (!c || !sfxEnabled()) return;
  const t = c.currentTime + 0.02;
  const out = c.destination;
  switch (kind) {
    case 'jump': {
      // cartoon boing: fast rise, long settle
      tone(c, out, { freq: 170, slideTo: 540, at: t, dur: 0.13, vol: 0.13, wave: 'triangle' });
      tone(c, out, { freq: 540, slideTo: 210, at: t + 0.13, dur: 0.22, vol: 0.11, wave: 'triangle' });
      tone(c, out, { freq: 90, slideTo: 60, at: t + 0.02, dur: 0.12, vol: 0.12 });
      break;
    }
    case 'kungfu': {
      // two cloth whooshes, each with a padded impact thud
      burst(c, out, { at: t, dur: 0.22, vol: 0.16, f0: 420, f1: 1700, q: 1.4 });
      tone(c, out, { freq: 95, slideTo: 55, at: t + 0.09, dur: 0.16, vol: 0.16 });
      burst(c, out, { at: t + 0.3, dur: 0.24, vol: 0.15, f0: 1600, f1: 320, q: 1.4 });
      tone(c, out, { freq: 88, slideTo: 50, at: t + 0.39, dur: 0.16, vol: 0.15 });
      break;
    }
    case 'taichi': {
      // a slow temple-bowl swell per flow
      tone(c, out, { freq: 264, at: t, dur: 2.0, vol: 0.06, attack: 0.5 });
      tone(c, out, { freq: 396, at: t + 0.1, dur: 1.9, vol: 0.028, attack: 0.5 });
      tone(c, out, { freq: 528, at: t + 0.2, dur: 1.8, vol: 0.02, attack: 0.6 });
      break;
    }
    case 'violin': {
      // a short bowed phrase — sawtooth with a soft fifth under it
      const base = 587.33; // D5
      const phrase = [0, 3, 5, 4];
      phrase.forEach((semi, i) => {
        const f = base * Math.pow(2, semi / 12);
        tone(c, out, { freq: f, at: t + i * 0.3, dur: 0.34, vol: 0.055, wave: 'sawtooth', attack: 0.05 });
        tone(c, out, { freq: f * 1.5, at: t + i * 0.3, dur: 0.3, vol: 0.018, wave: 'sine', attack: 0.05 });
      });
      break;
    }
    case 'piano': {
      // five bright plucks walking up a pentatonic
      const base = 523.25; // C5
      [0, 2, 4, 7, 9].forEach((semi, i) => {
        tone(c, out, { freq: base * Math.pow(2, semi / 12), at: t + i * 0.13, dur: 0.55, vol: 0.08, wave: 'triangle' });
      });
      break;
    }
    case 'dine': {
      // a crystal toast: glass clink + high sparkle
      tone(c, out, { freq: 2093, at: t, dur: 0.5, vol: 0.05 });
      tone(c, out, { freq: 2637, at: t, dur: 0.4, vol: 0.035 });
      tone(c, out, { freq: 3520, at: t, dur: 0.28, vol: 0.02 });
      burst(c, out, { at: t, dur: 0.03, vol: 0.05, type: 'highpass', f0: 6000 });
      break;
    }
    case 'eat': {
      // happy munching — four quick crunchy bites
      [0, 0.24, 0.52, 0.72].forEach((dt, i) => {
        burst(c, out, { at: t + dt, dur: 0.07, vol: 0.08 - i * 0.008, f0: 640 + Math.random() * 320, q: 2.5 });
      });
      tone(c, out, { freq: 700, slideTo: 900, at: t + 0.9, dur: 0.12, vol: 0.04, wave: 'triangle' }); // satisfied mmm
      break;
    }
    case 'jog': {
      // soft footfalls on the spot, four strides
      for (let i = 0; i < 8; i++) {
        tone(c, out, { freq: i % 2 ? 105 : 92, slideTo: 62, at: t + i * 0.27, dur: 0.09, vol: 0.06 });
      }
      break;
    }
    case 'yoga': {
      // one long calm breath-chime
      tone(c, out, { freq: 392, at: t, dur: 2.4, vol: 0.05, attack: 0.9 });
      tone(c, out, { freq: 587, at: t + 0.2, dur: 2.2, vol: 0.02, attack: 1.0 });
      break;
    }
    case 'stretch': {
      // three light joint pops, playful
      [330, 392, 350].forEach((f, i) => {
        tone(c, out, { freq: f, at: t + i * 0.32, dur: 0.07, vol: 0.05, wave: 'triangle' });
      });
      break;
    }
    default:
      break;
  }
}

/** a quiet two-note chuckle — a high triangle trill read as a broken giggle */

/** Resume the shared SFX AudioContext after master unmute (t719). */
export function resumeSfxContext(): void {
  const c = ctx();
  if (!c) return;
  try {
    // t719: always resume after mute — state may already be running yet output dead
    void c.resume().catch(() => undefined);
  } catch { /* ignore */ }
}

// t719 residual: resume inside unmute click (CustomEvent), before async import.
// t-bgmfix: on MUTE, tear the ambient bed down on this same tick. master-mute's
// silenceAllOutputs() would get there too, but only after dynamic imports; a
// muted bed that keeps humming for a second is exactly what the owner reported.
//
// t-bgmrestore (owner report 2026-12-08): tearing the bed down on mute and only
// resuming the AudioContext on unmute left the scene SILENT until the owner
// changed backdrop or re-entered the room. Unmute now rebuilds the very bed
// mute removed — with the CURRENT backdrop id, and only if one was running.
if (typeof window !== 'undefined') {
  subscribeMasterMute((muted) => {
    if (!muted) {
      try { resumeSfxContext(); } catch { /* ignore */ }
      try { restoreAmbientAfterMute(); } catch { /* ignore */ }
      return;
    }
    // Keep `wantedScene`: this stop is temporary, unlike ambientStop().
    try { teardownAmbientBed(); } catch { /* ignore */ }
  });
}

export function playLaughSfx(): void {
  // t786: reaction laugh SFX always allowed �X hold only blocks movement foley.
  const c = ctx();
  if (!c || !sfxEnabled()) return;
  const t = c.currentTime + 0.02;
  const out = c.destination;
  const notes = [392, 330];
  notes.forEach((f, i) => {
    tone(c, out, { freq: f, slideTo: f * 0.94, at: t + i * 0.11, dur: 0.09, vol: 0.03, wave: 'sine' });
  });
}

/** Gap that keeps two UI clicks from stacking into a chord. */
export const UI_CLICK_GAP_MS = 70;

/**
 * Next time a click may start. Null when `now` is still inside the previous
 * click, so a second press does not layer another tick.
 */
export function nextUiClickAt(now: number, busyUntil: number, gap = UI_CLICK_GAP_MS): number | null {
  if (now < busyUntil) return null;
  return now + gap;
}

let uiClickBusyUntil = 0;

/**
 * One short UI tick for a button press. OFF BY DEFAULT: the owner asked for
 * the app's "ding ding" to stop, and a tick on every press was part of it.
 * `lib/ui-sound.ts` owns the opt-in switch; Mute All still silences it via
 * `sfxEnabled()`. Foley voice-hold does not apply — a tap is the user's
 * gesture, not movement noise over a speak.
 * A press that lands while the tick is still playing is dropped.
 */
export function playUiClick(): void {
  if (typeof window === 'undefined' || !sfxEnabled()) return;
  if (!isUiSoundsEnabled()) return;
  const now = Date.now();
  const until = nextUiClickAt(now, uiClickBusyUntil);
  if (until === null) return;
  const c = ctx();
  if (!c) return;
  uiClickBusyUntil = until;
  const t = c.currentTime;
  const out = c.destination;
  tone(c, out, { freq: 920, slideTo: 540, at: t, dur: 0.042, vol: 0.055, wave: 'sine', attack: 0.003 });
  burst(c, out, { at: t, dur: 0.016, vol: 0.018, type: 'highpass', f0: 2800, q: 0.7 });
}

/** a short low tap when you poke her — no rising squeak over the spoken laugh */
export function playPokeSfx(): void {
  // t786: user-gesture poke must not die behind a failed-speak hold.
  const c = ctx();
  if (!c || !sfxEnabled()) return;
  const t = c.currentTime + 0.02;
  const out = c.destination;
  tone(c, out, { freq: 150, slideTo: 70, at: t, dur: 0.06, vol: 0.045, wave: 'sine' });
  burst(c, out, { at: t, dur: 0.03, vol: 0.025, f0: 240, q: 0.7 });
}

// ---- ambient scene beds ------------------------------------------------------

interface AmbientHandle {
  master: GainNode;
  /** Stop scheduling new crackles/chirps (fade-out keeps the already-playing sources). */
  stopScheduling: () => void;
  teardown: () => void;
}

let current: { scene: string; handle: AmbientHandle } | null = null;

// t-bgmrestore: the bed is REMEMBERED even while it cannot sound.
//   • Mute All tears the bed down (owner 2026-11-30 "all sound stops") but must
//     give it back on unmute (owner 2026-12-08), so the stop keeps the id.
//   • The Settings sheet silences the room, and a backdrop tapped INSIDE the
//     sheet must not start a bed underneath it; the hold blocks starts until
//     the sheet closes, then the newest id is what comes back.
// `wantedScene` is therefore "the current backdrop id", independent of whether
// a bed is currently audible.
let wantedScene: string | null = null;
/** Settings-sheet silence: block every ambient restart until the sheet closes. */
let ambientHeldBySettings = false;

/**
 * Start the ambient bed for a backdrop. Re-calling with the same id is a
 * no-op; a different id crossfades. Safe to call before any user gesture
 * (the context resumes itself on the first tap/keypress).
 *
 * Owner 2026-12-21: background sound is OFF by default. While disabled this is
 * a complete no-op BEFORE any AudioContext, noise buffer, node or timer exists
 * — no auto-play attempt, no decoding, no scheduled ticks.
 *
 * While Mute All is on or the Settings sheet holds the room, the request is
 * REMEMBERED instead of started — the bed the owner asked for is the bed that
 * returns when the reason for silence goes away.
 */
export function ambientStart(sceneId: string): void {
  if (typeof window === 'undefined') return;
  if (isBackgroundSoundMuted()) return;
  wantedScene = sceneId;
  if (!sfxEnabled() || ambientHeldBySettings) return;
  const c = ctx();
  if (!c) return;
  if (current && current.scene === sceneId) return;
  teardownAmbientBed();
  armAmbientDuck();
  const master = c.createGain();
  master.gain.setValueAtTime(0, c.currentTime);
  master.gain.linearRampToValueAtTime(
    ambientLevel(),
    c.currentTime + 2.5,
  );
  master.connect(c.destination);
  const timers: ReturnType<typeof setTimeout>[] = [];
  /**
   * Every long-lived source in this bed. `teardown` STOPS them, not just
   * disconnects: a looped BufferSource or a running OscillatorNode that is
   * merely unplugged still occupies the render quantum and still counts as
   * running audio. This is what makes "off" mean off.
   */
  const sources: AudioScheduledSourceNode[] = [];
  const track = (n: AudioScheduledSourceNode): void => { sources.push(n); };
  const dead = { v: false };
  /** schedule fn once after a random delay in [min,max] ms */
  const later = (minMs: number, maxMs: number, fn: () => void): void => {
    const id = setTimeout(() => {
      if (dead.v || voiceHeld() || isBackgroundSoundMuted()) return;
      fn();
    }, minMs + Math.random() * (maxMs - minMs));
    timers.push(id);
  };
  /** schedule fn on a repeating random cadence in [min,max] ms */
  const every = (minMs: number, maxMs: number, fn: () => void): void => {
    const loop = (): void => {
      const id = setTimeout(() => {
        if (dead.v) return;
        if (!voiceHeld() && !isBackgroundSoundMuted()) fn();
        loop();
      }, minMs + Math.random() * (maxMs - minMs));
      timers.push(id);
    };
    loop();
  };
  const elements = AMBIENT_MAP[sceneId] ?? AMBIENT_DEFAULT;
  for (const el of elements) buildElement(c, master, el, every, later, track);
  current = {
    scene: sceneId,
    handle: {
      master,
      stopScheduling: () => {
        dead.v = true;
        timers.forEach(clearTimeout);
        timers.length = 0;
      },
      teardown: () => {
        dead.v = true;
        timers.forEach(clearTimeout);
        timers.length = 0;
        for (const src of sources) {
          try { src.stop(); } catch { /* already stopped */ }
        }
        sources.length = 0;
        try { master.disconnect(); } catch { /* already gone */ }
      },
    },
  };
}

/**
 * Fade the current bed out and release it (~1s). Instant when muted.
 * This is the HARD stop: the remembered backdrop is forgotten, so nothing can
 * resurrect the bed (leaving the room, turning SFX off). Mute All and the
 * Settings hold use {@link teardownAmbientBed}/{@link holdAmbientForSettings},
 * which keep the id so the scene can come back.
 *
 * It does NOT end a Settings hold: the chat panel's own `backgroundId` effect
 * runs cleanup (`ambientStop`) then start on every backdrop change, and if that
 * stop cleared the hold, a backdrop tapped inside the sheet would start sound
 * underneath it. The hold belongs to the sheet's open/close lifecycle
 * (`holdAmbientForSettings` / `releaseAmbientHold`).
 */
export function ambientStop(): void {
  wantedScene = null;
  teardownAmbientBed();
}

/**
 * The Settings sheet is open: silence the bed and refuse restarts until it
 * closes. Keeps `wantedScene` so a backdrop tapped inside the sheet is the one
 * restored on close (it may differ from the bed that was playing on open).
 */
export function holdAmbientForSettings(): void {
  ambientHeldBySettings = true;
  teardownAmbientBed();
}

/** The Settings sheet closed: allow ambient restarts again. */
export function releaseAmbientHold(): void {
  ambientHeldBySettings = false;
}

/**
 * Rebuild the bed Mute All / Background sound removed, with the CURRENT
 * backdrop id. Does nothing when no bed was running when mute was pressed
 * (`wantedScene` null) — unmute must never start a scene the owner did not
 * have, and it stays silent while background sound is disabled.
 */
function restoreAmbientAfterMute(): void {
  if (!wantedScene || ambientHeldBySettings || isBackgroundSoundMuted()) return;
  ambientStart(wantedScene);
}

/** Fade the live bed out and release it, WITHOUT forgetting which scene it was. */
function teardownAmbientBed(): void {
  if (!current) return;
  const { handle } = current;
  current = null;
  disarmAmbientDuck();
  const c = ac;
  if (!c) { handle.teardown(); return; }
  // Mute All / Background-sound-off: a 1 s fade is still 1 s of sound the
  // owner asked to stop. Kill it on the same tick; only an unmuted stop
  // (scene change, unmount) keeps the gentle fade.
  const silent = isMasterMuted() || isBackgroundSoundMuted();
  if (silent) {
    try {
      handle.master.gain.cancelScheduledValues(c.currentTime);
      handle.master.gain.setValueAtTime(0, c.currentTime);
    } catch { /* context closed */ }
    handle.teardown();
    return;
  }
  // No NEW sources/timers while fading: the bed is over, only the already
  // playing sources need the 1 s gain tail before release.
  handle.stopScheduling();
  try {
    handle.master.gain.cancelScheduledValues(c.currentTime);
    handle.master.gain.setValueAtTime(handle.master.gain.value, c.currentTime);
    handle.master.gain.linearRampToValueAtTime(0, c.currentTime + 1.0);
  } catch { /* context closed */ }
  setTimeout(() => handle.teardown(), 1200);
}

/**
 * Settings → Background sound and the speech duck: silence the live ambient
 * bed now, bring it back at the stored Background-music step, or ride the
 * shared duck factor while she speaks. Muting background sound tears the bed
 * down (sources + timers gone); an opted-in remember-scene can rebuild it.
 */
export function applyAmbientMute(): void {
  if (!current || !ac) return;
  try {
    // ambientLevel() folds in the mute switch (0) AND the shared speech duck,
    // so the same writer serves both the toggle and lib/bgm-duck.ts.
    //
    // t-bgmrestore (D2): a new bed fades in over 2.5 s. Writing `.value` alone
    // left that ramp scheduled, so a duck (or the mute toggle) that landed
    // mid-fade was yanked back up to the fade target a tick later. Cancel the
    // scheduled automation before snapping to the new level.
    const gain = current.handle.master.gain;
    gain.cancelScheduledValues(ac.currentTime);
    gain.value = ambientLevel();
  } catch { /* closed */ }
}

/** Diagnostic: the live ambient master gain (0 when idle or muted). */
export function ambientGainSnapshot(): number {
  if (!current) return 0;
  try { return current.handle.master.gain.value; } catch { return 0; }
}

/** Diagnostic: the backdrop the bed is playing (null when silent). */
export function ambientSceneId(): string | null {
  return current?.scene ?? null;
}

/** Diagnostic: the backdrop the app asked for, even while it cannot sound. */
export function ambientWantedSceneId(): string | null {
  return wantedScene;
}

// Settings → Background sound: muting stops the bed (sources + timers gone,
// not just gain 0); opting back in restores a bed that was already running.
if (typeof window !== 'undefined') {
  subscribeBackgroundSound((muted) => {
    try {
      if (muted) teardownAmbientBed();
      else restoreAmbientAfterMute();
      applyAmbientMute();
    } catch { /* ignore */ }
  });
}

type EveryFn = (minMs: number, maxMs: number, fn: () => void) => void;
type LaterFn = (minMs: number, maxMs: number, fn: () => void) => void;
type TrackFn = (n: AudioScheduledSourceNode) => void;

function buildElement(
  c: AudioContext,
  dest: AudioNode,
  el: string,
  every: EveryFn,
  later: LaterFn,
  track: TrackFn,
): void {
  const R = Math.random;
  switch (el) {
    case 'wind': {
      // gusting band-passed noise, breathing slowly
      const s = c.createBufferSource();
      s.buffer = noise(c); s.loop = true;
      const f = c.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 480; f.Q.value = 0.7;
      const g = c.createGain(); g.gain.value = 0.045;
      const lfo = c.createOscillator(); lfo.frequency.value = 0.08;
      const lfoG = c.createGain(); lfoG.gain.value = 260;
      lfo.connect(lfoG); lfoG.connect(f.frequency);
      s.connect(f); f.connect(g); g.connect(dest);
      s.start(); lfo.start();
      track(s); track(lfo);
      break;
    }
    case 'air': {
      // Open-air room tone: broadband noise, gently low-passed, with a slow
      // gust swelling its level. Deliberately NO oscillator in the audio band:
      // the old bed was two unstopped sines at 110 Hz / 164.81 Hz, which is
      // exactly the `hummmmmmmm` the owner reported. The only oscillator here
      // is a 0.06 Hz gain LFO (17 s swell) — far below hearing, inaudible as
      // a pitch, and it modulates loudness only, never frequency.
      const s = c.createBufferSource();
      s.buffer = noise(c); s.loop = true;
      const f = c.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 380; f.Q.value = 0.2;
      const g = c.createGain(); g.gain.value = 0.05;
      const gust = c.createOscillator(); gust.frequency.value = 0.06;
      const gustG = c.createGain(); gustG.gain.value = 0.016;
      gust.connect(gustG); gustG.connect(g.gain);
      s.connect(f); f.connect(g); g.connect(dest);
      s.start(); gust.start();
      track(s); track(gust);
      break;
    }
    case 'rain': {
      // steady patter: soft low-passed wash + a faint high hiss
      const mk = (type: BiquadFilterType, freq: number, vol: number): void => {
        const s = c.createBufferSource();
        s.buffer = noise(c); s.loop = true;
        const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq;
        const g = c.createGain(); g.gain.value = vol;
        s.connect(f); f.connect(g); g.connect(dest); s.start();
        track(s);
      };
      mk('lowpass', 1300, 0.085);
      mk('highpass', 4200, 0.014);
      break;
    }
    case 'street': {
      // Distant city: traffic rumble that swells, plus a faint mid-air layer
      // for "far away cars". Broadband noise only — the previous version was
      // 60 Hz + 120 Hz sines, i.e. literal mains hum. Each layer gets its own
      // slow gain swell so it reads as a street, not a held note.
      const mk = (type: BiquadFilterType, freq: number, vol: number, q: number): void => {
        const s = c.createBufferSource();
        s.buffer = noise(c); s.loop = true;
        const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
        const g = c.createGain(); g.gain.value = vol;
        const swell = c.createOscillator();
        swell.frequency.value = 0.06 + R() * 0.05; // 10–17 s swell, inaudible
        const swellG = c.createGain(); swellG.gain.value = vol * 0.55;
        swell.connect(swellG); swellG.connect(g.gain);
        s.connect(f); f.connect(g); g.connect(dest);
        s.start(); swell.start();
        track(s); track(swell);
      };
      mk('lowpass', 180, 0.028, 0.4);
      mk('bandpass', 900, 0.008, 0.5);
      break;
    }
    case 'thunder': {
      // a distant roll every so often, never a clap overhead. Low-passed noise
      // with a slow swell — a 46 Hz sine (the old version) is in the same band
      // as the hum and reads as one.
      later(12_000, 30_000, () => {
        burst(c, dest, { at: c.currentTime, dur: 3.2, vol: 0.16, type: 'lowpass', f0: 120, q: 0.4, attack: 0.9 });
        burst(c, dest, { at: c.currentTime + 0.4, dur: 2.4, vol: 0.07, type: 'lowpass', f0: 210, q: 0.5, attack: 0.7 });
      });
      break;
    }
    case 'fire': {
      // restless crackle — tiny irregular pops
      every(70, 240, () => {
        burst(c, dest, { at: c.currentTime, dur: 0.02 + R() * 0.035, vol: 0.014 + R() * 0.04, type: 'highpass', f0: 1600 + R() * 1800 });
      });
      break;
    }
    case 'birds': {
      // sparse songbirds, each a little two-or-three-note chirp
      every(2_800, 8_500, () => {
        const t = c.currentTime;
        const f0 = 2200 + R() * 1100;
        const n = 2 + Math.floor(R() * 2);
        for (let i = 0; i < n; i++) {
          tone(c, dest, { freq: f0 * (1 + R() * 0.12), slideTo: f0 * 0.82, at: t + i * 0.11, dur: 0.07 + R() * 0.04, vol: 0.04 });
        }
      });
      break;
    }
    case 'crickets': {
      // Insect chirps are band-passed NOISE, not a sine beep. The old version
      // fired three 4300 Hz sines every ~0.9 s — a continuous high tick the
      // owner heard as "always some ding ding sound". Same pitch band, but
      // noisy and rarer, so it reads as a cricket instead of a notification.
      every(1_400, 2_600, () => {
        const t = c.currentTime;
        const f0 = 3_600 + R() * 900;
        for (let i = 0; i < 2; i++) {
          burst(c, dest, { at: t + i * 0.09, dur: 0.05, vol: 0.05, f0, q: 9, attack: 0.006 });
        }
      });
      break;
    }
    case 'bubbles': {
      // slow buoyant blips rising through the water column
      every(800, 2_800, () => {
        tone(c, dest, { freq: 230 + R() * 120, slideTo: 480 + R() * 260, at: c.currentTime, dur: 0.2, vol: 0.032 });
      });
      break;
    }
    case 'drone':
    case 'hum':
    case 'twinkle': {
      // Retired on purpose (owner 2026-11-30: the hum and the ding ding).
      // Kept as an explicit no-op so an older stored scene recipe that still
      // names one of these cannot resurrect a pitched bed. Never add an
      // oscillator here — see the header comment.
      break;
    }
    default:
      break;
  }
}
