/**
 * FULL-DUPLEX BARGE GATE — the ONE model of "can the owner's voice pass her
 * own speaker bleed while she talks?" (Bible rule 16).
 *
 * OWNER REPORT (Pixel, 2026-12-30, verbatim):
 *   "and once it talks, I cannot stop her talking even I said anything, may be
 *    mic disable or something. as I said, normally I can stop her when I talk,
 *    and she will continue her words or reply for my new topic. you can learn
 *    the process from CHAT GPT or GROK CHAT. etc."
 *
 * THE FAILURE CLASS (J-228 + J-231 seam)
 * --------------------------------------
 * `mic-always-on.ts` measured her speaker bleed during a 350 ms guard beat and
 * latched `min(guard frames)` into a sticky `echoLevel`, then raised the speech
 * bar to `echoLevel * ECHO_RATIO (1.9)` for the WHOLE reply. The comment said
 * "his own voice inside that beat cannot raise it against himself" — untrue:
 * the MINIMUM of frames that are all his voice IS his voice. J-228 re-armed
 * that guard on every real TTS audio start (`companionAudioSeq`, one per
 * sentence), so whenever he started talking at/over her sentence boundary the
 * guard sampled HIM (say 0.08 RMS), latched 0.08 and set the bar to 0.152 RMS —
 * above normal conversational speech (0.02-0.08) and almost all loud speech.
 * While he kept talking the J-231 release (`raw < base` for 700 ms) could never
 * fire either, because his own speech is above the base bar. The mic was
 * literally still capturing but mathematically deaf: no barge-in, ever, until
 * she finished. That is exactly "once it talks, I cannot stop her talking even
 * I said anything".
 *
 * THE MODEL
 * ---------
 * Two thresholds, because two different mistakes are being prevented:
 *
 *   1. Barge threshold (`bargeThreshold`): sensitive. It uses a lower ratio
 *      (1.35x her measured bleed) and is CAPPED at `MAX_BARGE_BAR` (0.07 RMS),
 *      a normal speaking level. However loud the guard latch was poisoned by
 *      the owner's own voice, a normal-to-loud spoken interruption (>= 0.07)
 *      ALWAYS clears it and starts a barge. Her steady bleed (0.05 in the
 *      shipped guards) stays below its bar (0.0675), so she does not
 *      self-interrupt on a constant speaker leak.
 *   2. Echo-attribution bar (`echoAttributionThreshold`): conservative. The
 *      pre-upload decision (J-079) still uses the 1.9x bar, so a segment that
 *      merely tipped over the barge bar by a hair is still treated as her
 *      playback and not uploaded. A genuinely loud voice clears both.
 *
 * Guard sampling ignores room tone at/below the base bar: a silent TTS fetch
 * gap can no longer teach the gate a near-zero "bleed" (which used to leave the
 * bare floor bar and let her own audio self-barge), and it still only ever
 * takes a minimum, so a loud frame cannot raise the estimate. J-231's 700 ms
 * release is preserved: sustained room tone below the base bar releases the
 * latch so a stale guard can never leave the mic deaf.
 *
 * Pure numbers in, numbers out: no audio, no timers, no DOM (Bible rule 16).
 */

import { VAD_FLOOR_MIN, VAD_FRAME_MS } from './voice-activity';

/**
 * Her measured speaker bleed raises the barge bar by this factor only.
 * 1.35 lets a voice meaningfully above his bleed interrupt her without letting
 * her own steady leak (same level) pass the bar.
 */
export const ECHO_BARGE_RATIO = 1.35;

/**
 * Hard ceiling for the barge bar, in RMS (same scale as `vadThreshold`).
 * Normal conversational speech is ~0.02-0.08 RMS; a guard poisoned by the
 * owner's voice at 0.08-0.2 must never hold the bar above what a spoken
 * interruption can reach. Her own steady bleed below 0.07 stays under it.
 */
export const MAX_BARGE_BAR = 0.07;

/**
 * The conservative echo-attribution multiplier (J-079) — unchanged on purpose:
 * a segment that only grazed the barge bar is still "her playback" for upload.
 */
export const ECHO_ATTRIB_RATIO = 1.9;

/**
 * J-231: sustained room tone (below the base bar) while `speaking` is true
 * releases a latched echo estimate after this long.
 */
export const ECHO_SILENCE_RELEASE_MS = 700;

/** Per-reply echo-gate memory. Reset when she is silent. */
export interface BargeGateState {
  /** Measured speaker bleed (0 = unmeasured). Only lowered by guard frames. */
  bleed: number;
  /** Consecutive room-tone frames while speaking (J-231 release). */
  silentWhileSpeakingMs: number;
}

export interface BargeGateFrame {
  /** Her output (TTS / queued line) owns the speaker right now. */
  speaking: boolean;
  /** Inside the post-playback-onset / route-change ignore beat. */
  inGuard: boolean;
  /** Microphone RMS this frame. */
  raw: number;
  /** Base speech bar from the tracked room floor (`vadThreshold(floor)`). */
  baseBar: number;
  /** Optional known playback level (tests / audio graph); 0 when unknown. */
  playbackLevel?: number;
  /** Frame length in ms (default 100). */
  frameMs?: number;
}

export interface BargeGateDecision {
  state: BargeGateState;
  /** Threshold the VAD/barge compares this frame against. */
  threshold: number;
  /** Conservative bar recorded as segment evidence for the upload decision. */
  attributionThreshold: number;
}

export function createBargeGate(): BargeGateState {
  return { bleed: 0, silentWhileSpeakingMs: 0 };
}

/**
 * The sensitive barge threshold: never above `MAX_BARGE_BAR`, never below the
 * room's own base bar.
 */
export function bargeThreshold(baseBar: number, playbackLevel: number): number {
  const base = Number.isFinite(baseBar) && baseBar > 0 ? baseBar : VAD_FLOOR_MIN;
  const playback = Number.isFinite(playbackLevel) && playbackLevel > 0 ? playbackLevel : 0;
  if (playback <= 0) return base;
  return Math.max(base, Math.min(MAX_BARGE_BAR, playback * ECHO_BARGE_RATIO));
}

/**
 * The conservative pre-upload echo bar (J-079) — unchanged 1.9x multiplier so
 * `attributableToPlayback` keeps treating a boundary-riding segment as echo.
 */
export function echoAttributionThreshold(baseBar: number, playbackLevel: number): number {
  const base = Number.isFinite(baseBar) && baseBar > 0 ? baseBar : VAD_FLOOR_MIN;
  const playback = Number.isFinite(playbackLevel) && playbackLevel > 0 ? playbackLevel : 0;
  if (playback <= 0) return base;
  return Math.max(base, playback * ECHO_ATTRIB_RATIO);
}

/** Advance the gate one 100 ms frame. Pure. */
export function stepBargeGate(state: BargeGateState, frame: BargeGateFrame): BargeGateDecision {
  const frameMs = frame.frameMs && frame.frameMs > 0 ? frame.frameMs : VAD_FRAME_MS;
  const raw = Number.isFinite(frame.raw) ? Math.max(0, frame.raw) : 0;
  const base = Number.isFinite(frame.baseBar) && frame.baseBar > 0 ? frame.baseBar : VAD_FLOOR_MIN;

  if (!frame.speaking) {
    return {
      state: { bleed: 0, silentWhileSpeakingMs: 0 },
      threshold: base,
      attributionThreshold: base,
    };
  }

  if (frame.inGuard) {
    // Measure her bleed with the microphone that will hear it. Room tone at or
    // below the base bar is not bleed (a silent TTS fetch gap must not set a
    // near-zero latch that lets her audio self-barge later). The MINIMUM of
    // audible guard frames means a louder frame can never raise the estimate.
    const bleed = raw > base
      ? (state.bleed === 0 ? raw : Math.min(state.bleed, raw))
      : state.bleed;
    return {
      state: { bleed, silentWhileSpeakingMs: 0 },
      threshold: base,
      attributionThreshold: base,
    };
  }

  let silent = state.silentWhileSpeakingMs;
  let bleed = state.bleed;
  if (raw < base) {
    silent += frameMs;
    if (silent >= ECHO_SILENCE_RELEASE_MS) bleed = 0;
  } else {
    silent = 0;
  }

  const playbackLevel = Math.max(0, frame.playbackLevel ?? 0, bleed);
  return {
    state: { bleed, silentWhileSpeakingMs: silent },
    threshold: bargeThreshold(base, playbackLevel),
    attributionThreshold: echoAttributionThreshold(base, playbackLevel),
  };
}
