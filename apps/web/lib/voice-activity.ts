'use client';

import {
  VAD_END_MS,
  RECORDER_SETTLE_MS,
  RECORDER_TRAIL_MS,
  createUtterance,
  utteranceStep,
  type UtteranceState,
} from './mic-utterance';

export { VAD_END_MS, RECORDER_SETTLE_MS };
/**
 * VOICE ACTIVITY + BARGE-IN — two pure decisions, no device, no timers.
 *
 * WHY THIS FILE EXISTS (owner, 2026-12-09)
 * ----------------------------------------
 * 「How about the mic can always working whatever the character is talking or
 *  not. And the character stop talking if the user talk」
 *
 * That is full duplex, and it only becomes safe if the room can answer two
 * questions locally, from the level it is already analysing:
 *
 *   1. Is the user speaking NOW? (a segment boundary, not a turn boundary)
 *   2. She is talking and he just started — may she be cut mid-utterance?
 *
 * Both are pure functions over numbers so they can be tested without a phone
 * (Bible rule 16 — the precedent that finally fixed the microphone is a pure
 * state machine, `lib/mic-state.ts`).
 *
 * THE FLOOR IS RELATIVE ON PURPOSE. An absolute `MIC_SILENCE_RMS = 0.012`
 * armed on room tone and closed turns mid-sentence. Here the threshold is the
 * measured noise floor times a ratio, with an absolute floor beneath it, so a
 * noisy phone in a noisy room still needs a real voice to start a segment.
 */

/** How often the always-on loop reads a level frame. */
export const VAD_FRAME_MS = 100;

/** Consecutive frames over the threshold before a segment starts (~300 ms). */
export const VAD_START_FRAMES = 3;

/** Never let one segment grow past this; it is uploaded and a new one opens. */
export const VAD_SEGMENT_MAX_MS = 15_000;

/** The absolute floor: below this nothing is speech, whatever the room does. */
export const VAD_FLOOR_MIN = 0.006;

/** Speech must exceed the measured floor by this factor. */
export const VAD_FLOOR_RATIO = 2.2;

/** Floor tracking ease (per quiet frame). Slow, so it never chases a voice. */
export const VAD_FLOOR_EASE = 0.06;

/** Absolute ceiling for the tracked floor, so a loud room cannot deafen it. */
export const VAD_FLOOR_MAX = 0.09;

/**
 * J-228 — the floor learns ONLY from frames where the companion is silent.
 *
 * Owner 2026-12-28: 「It always has not reply at all. Just stay still or cannot
 * detect my voice after around few reply.」 When her TTS was audible, the mic
 * heard her speaker output. That echo is below `echoThreshold` (so `voiced` is
 * false), which made `vadStep` treat every 100 ms frame of her reply as a
 * "quiet frame" and ease `state.floor` toward the echo level. After a few
 * replies at ~0.05 RMS the floor climbed to VAD_FLOOR_MAX (0.09), raising the
 * speech bar to ~0.198 RMS — above normal conversational speech (0.02–0.08),
 * so the mic looked armed but could no longer detect his voice.
 *
 * The tracking policy is explicit: freeze while her output is audible OR while
 * the echo-guard beat is feeding 0, and never learn while a segment is open.
 * The single pure switch is `VadStepOptions.freezeFloor`; `mic-always-on.ts`
 * passes the measured state (speaking / inGuard), no second flag.
 */
export interface VadStepOptions {
  /** Companion output is audible (or in its echo guard): the floor must not move. */
  freezeFloor?: boolean;
}

/**
 * HER OWN VOICE IS NOT HIS (echo guard).
 *
 * With the capture held open while she speaks, the microphone hears her
 * playback. A fixed threshold cannot tell them apart, so during her audio the
 * bar is raised to a multiple of the level she is actually producing: only a
 * voice LOUDER than her own output can start a segment. This is what stops the
 * room from interrupting itself on every reply, and from uploading her voice to
 * Whisper as if it were his (a self-transcript loop).
 *
 * J-234 (Bible rule 16): the LIVE barge threshold is now
 * `bargeThreshold()` in `lib/barge-gate.ts` — 1.35x her measured bleed, capped
 * at `MAX_BARGE_BAR` so a guard beat that sampled the owner's own voice (or a
 * loud speakerphone) can never hold the bar above normal speech while she
 * talks. `ECHO_RATIO` / `echoThreshold()` remain the conservative 1.9x
 * pre-upload attribution bar (`attributableToPlayback`), not the barge bar.
 */
export const ECHO_RATIO = 1.9;

/** Ignore the analyser for a moment after playback starts or the route changes. */
export const ECHO_GUARD_MS = 350;

/**
 * HER ECHO MUST NOT REACH THE RECOGNISER — the decision BEFORE the upload.
 *
 * The bar above already has to be cleared for a segment to open, and the echo
 * used here is the MINIMUM audible frame measured during the ignore beat.
 * (J-234 correction: that minimum is NOT immune to the owner's voice if he
 * talks through the whole beat — the live barge bar is therefore capped in
 * `lib/barge-gate.ts` instead of trusting the latch; see the owner report
 * there.) Her echo rises and falls with her syllables, so a louder syllable
 * can clear a bar set from a quieter one — and that segment used to be POSTed
 * to `/stt`, with only the returned transcript filtered by `isCompanionEcho`.
 * That uploads her voice off-device and relies on a remote round trip to
 * notice (J-078's recorded limit; retired in J-079).
 *
 * A real voice does not merely tip over the bar, it clears it with room to
 * spare. So a segment that opened while she was audible is treated as HER
 * PLAYBACK — and is not uploaded at all — unless its loudest frame reached the
 * bar by this factor. Local evidence only; no device, no network.
 */
export const VOICE_OVER_BAR_RATIO = 1.15;

/** What the engine measured while one segment was open. */
export interface SegmentEvidence {
  /** Her audio was audible when the segment opened. */
  duringCompanion: boolean;
  /** The bar (`echoThreshold`) the segment cleared when it opened. */
  barAtStart: number;
  /** The loudest frame measured inside the segment (0…1-ish). */
  peak: number;
  /**
   * The segment opened inside the post-playback-onset ignore window. The loop
   * feeds 0 into the VAD there, so this should be impossible; it is kept so a
   * shorter/adjusted guard can never silently reopen the upload.
   */
  startedInEchoGuard: boolean;
  /**
   * LOCAL SPEECH EVIDENCE for the upload gate (`lib/stt-guard.ts`): how many
   * frames while the segment was open cleared the speech bar, out of how many
   * were measured. A segment with `voicedFrames: 0` must never become a turn,
   * whatever a remote recogniser answers. Optional so older callers/tests that
   * only care about echo attribution keep compiling.
   */
  voicedFrames?: number;
  totalFrames?: number;
}

/**
 * Is this recorded segment attributable to her own playback? If so the caller
 * must NOT upload it — her voice may not leave the device on the strength of a
 * remote transcript filter.
 */
export function attributableToPlayback(e: SegmentEvidence): boolean {
  if (e.startedInEchoGuard) return true;
  if (!e.duringCompanion) return false;
  if (!Number.isFinite(e.peak) || !Number.isFinite(e.barAtStart) || e.barAtStart <= 0) return false;
  return e.peak < e.barAtStart * VOICE_OVER_BAR_RATIO;
}

export interface VadState {
  /** The tracked noise floor. */
  floor: number;
  /** Consecutive frames above the threshold. */
  above: number;
  /** When the current quiet run started, or null. */
  quietSince: number | null;
  /** Is a speech segment open? */
  inSpeech: boolean;
  /** When the open segment began. */
  speechStartAt: number | null;
  /** Utterance endpointer — `lib/mic-utterance.ts` (J-174). */
  utterance: UtteranceState;
}

export type VadEvent =
  | null
  | 'speech-start'
  /** J-198: quiet for settleMs — start the speculative final STT now. */
  | 'speech-settle'
  /** J-198: voice returned after settle — the same segment continues. */
  | 'speech-resume'
  | 'speech-end'
  | 'segment-max';

export interface VadStep {
  state: VadState;
  event: VadEvent;
  /** Was this frame over the threshold? */
  voiced: boolean;
  /** The threshold this frame was compared against. */
  threshold: number;
}

export function createVad(floor = VAD_FLOOR_MIN): VadState {
  return {
    floor,
    above: 0,
    quietSince: null,
    inSpeech: false,
    speechStartAt: null,
    utterance: createUtterance(),
  };
}

/** The threshold for this floor. Exported so the UI can show it honestly. */
export function vadThreshold(floor: number): number {
  return Math.max(VAD_FLOOR_MIN, floor * VAD_FLOOR_RATIO);
}

/**
 * The threshold while she is audible: her own output level sets the bar, so
 * echo cannot pass it. `playbackLevel` is the level she is producing right now
 * (the app knows what it is playing); 0 means she is silent.
 */
export function echoThreshold(floor: number, playbackLevel: number): number {
  const base = vadThreshold(floor);
  if (!Number.isFinite(playbackLevel) || playbackLevel <= 0) return base;
  return Math.max(base, playbackLevel * ECHO_RATIO);
}

function clampFloor(value: number): number {
  if (!Number.isFinite(value)) return VAD_FLOOR_MIN;
  return Math.min(VAD_FLOOR_MAX, Math.max(0.0005, value));
}

/**
 * Advance one frame. `rms` is 0…1-ish, the same scale `mic-session.ts` already
 * measures with `getFloatTimeDomainData`.
 */
export function vadStep(
  state: VadState,
  now: number,
  rms: number,
  thresholdOverride?: number,
  opts?: VadStepOptions,
): VadStep {
  const level = Number.isFinite(rms) ? Math.max(0, rms) : 0;
  const threshold = Number.isFinite(thresholdOverride) && (thresholdOverride ?? 0) > 0
    ? Math.max(VAD_FLOOR_MIN, thresholdOverride as number)
    : vadThreshold(state.floor);
  const voiced = level >= threshold;

  if (voiced) {
    const above = state.above + 1;
    if (state.inSpeech) {
      const u = utteranceStep(
        state.utterance,
        now,
        true,
        RECORDER_TRAIL_MS,
        VAD_SEGMENT_MAX_MS,
        RECORDER_SETTLE_MS,
      );
      if (u.event === 'end') {
        const startedAt = state.speechStartAt ?? now;
        const hitMax = now - startedAt >= VAD_SEGMENT_MAX_MS;
        return {
          state: {
            ...state,
            above: 0,
            quietSince: null,
            inSpeech: false,
            speechStartAt: null,
            utterance: createUtterance(),
          },
          event: hitMax ? 'segment-max' : 'speech-end',
          voiced,
          threshold,
        };
      }
      return {
        state: { ...state, above: 0, quietSince: null, utterance: u.state },
        event: u.event === 'resume' ? 'speech-resume' : null,
        voiced,
        threshold,
      };
    }
    if (above >= VAD_START_FRAMES) {
      const u = utteranceStep(
        createUtterance(),
        now,
        true,
        RECORDER_TRAIL_MS,
        VAD_SEGMENT_MAX_MS,
        RECORDER_SETTLE_MS,
      );
      return {
        state: {
          ...state,
          above,
          quietSince: null,
          inSpeech: true,
          speechStartAt: now,
          utterance: u.state,
        },
        event: 'speech-start',
        voiced,
        threshold,
      };
    }
    return { state: { ...state, above, quietSince: null }, event: null, voiced, threshold };
  }

  // Quiet frame: the ONLY place the floor may move — never while a segment is
  // open (his voice) and never while her output / echo guard owns the frame
  // (J-228: her speaker bleed used to ratchet the floor until the mic went
  // deaf after a few replies). Frozen frames leave the floor exactly as it was.
  const frozen = Boolean(opts?.freezeFloor);
  const floor = state.inSpeech || frozen
    ? state.floor
    : clampFloor(state.floor + (level - state.floor) * VAD_FLOOR_EASE);

  if (!state.inSpeech) {
    return { state: { ...state, floor, above: 0, quietSince: null }, event: null, voiced, threshold };
  }

  const u = utteranceStep(
    state.utterance,
    now,
    false,
    RECORDER_TRAIL_MS,
    VAD_SEGMENT_MAX_MS,
    RECORDER_SETTLE_MS,
  );
  if (u.event === 'end') {
    const startedAt = state.speechStartAt ?? now;
    const hitMax = now - startedAt >= VAD_SEGMENT_MAX_MS;
    return {
      state: {
        floor,
        above: 0,
        quietSince: null,
        inSpeech: false,
        speechStartAt: null,
        utterance: createUtterance(),
      },
      event: hitMax ? 'segment-max' : 'speech-end',
      voiced,
      threshold,
    };
  }
  const quietSince = state.quietSince ?? now;
  return {
    state: { ...state, floor, above: 0, quietSince, utterance: u.state },
    event: u.event === 'settle' ? 'speech-settle' : null,
    voiced,
    threshold,
  };
}

/**
 * BARGE-IN — the owner's own rule: 「the character stop talking if the user
 * talk」. Only a NEW speech segment interrupts; a mid-segment frame or her own
 * echo must not. `speaking` is her audible TTS / queued line at this instant.
 */
export function shouldBargeIn(event: VadEvent, speaking: boolean): boolean {
  return event === 'speech-start' && speaking;
}

/** Does this event close an open segment (and therefore have audio to send)? */
export function closesSegment(event: VadEvent): boolean {
  return event === 'speech-end' || event === 'segment-max';
}
