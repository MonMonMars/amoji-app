'use client';
/**
 * Utterance boundary — ONE endpointer model (J-173 rewrite, J-198 latency).
 *
 * The owner's `.479` / `.487` reports («only the first few words», slow, wrong
 * on later sentences) traced twice to the same owning layer: segment close after
 * a short clause pause (`VAD_END_MS` / `MIC_SILENCE_MS` / Web Speech endpoint)
 * living in three files with three knobs (J-164, J-154, listen.ts).
 *
 * Bible rule 16: after J-164 lengthened silence and `.487` still failed the same
 * row, stop patching milliseconds — this module is the single source of truth
 * for "has the user finished this utterance?" on every backend:
 *
 *   - iPhone always-on recorder → `trailMs: RECORDER_TRAIL_MS`, with an
 *     earlier `settleMs: RECORDER_SETTLE_MS` that starts the final STT upload
 *     while the commit barrel is still open (J-198).
 *   - tap / mic-session turn   → `trailMs: TURN_TRAIL_MS` (slightly shorter)
 *   - PC Web Speech continuous → `trailMs: RECOGNIZER_TRAIL_MS` (flush timer)
 *
 * J-225 — RULE 16 REWRITE OF THE CLOSE SEAM (after the .513/.535 returns).
 * Owner Pixel's live `.540` phone trace:
 *   mic#2 · tap→close 6994ms · rule:segment:spoke · ms:3369 · peak:1.000 ·
 *   voiced:15/31 · pcm:worklet · sttWait:1056ms · route:iPhone咪高風
 *
 * The J-198 two-stage close still left three gaps in the model itself:
 *   1. the close cut waited half a second of "settle" before Whisper started,
 *      so its RTT (≈1.75 s) stuck out 1.06 s after the 1.2 s commit;
 *   2. J-210's rolling partials kept firing through the trailing silence and
 *      raced the speculative final upload for the one iPhone socket/Worker;
 *   3. the always-on session armed only after the 3D model was ready, so a tap
 *      spent ~2.5 s before speech even started (the missing tap→close mass).
 *
 * This module is now the ONLY close model for the PCM/always-on path:
 *
 *   1. `settle` (the close cut) — ONE full quiet VAD frame (`settleMs`,
 *      100 ms = two consecutive quiet ticks): the clause is complete, the room
 *      starts the final `/stt` upload NOW. `isClosingUtterance()` tells the
 *      engine to stop provisional partials for the rest of the close.
 *   2. `resume` — voice returns before `trailMs`: the speculative cut is
 *      discarded, partials reopen, and the SAME segment continues (no split).
 *   3. `end` — quiet for `trailMs` (1 200 ms): commit the utterance; the final
 *      transcript reuses the close cut already in flight.
 *
 * The 1 200 ms trailing bound is the anti-cut clause guard only; it is not a
 * second STT barrier. PC Web Speech keeps its own 1 600 ms window untouched.
 */

/**
 * Always-on VAD: start the close cut after ONE full quiet VAD frame (two
 * consecutive 100 ms quiet ticks). Was 500 ms; the close cut must overlap as
 * much of the Whisper RTT as possible without firing on a single dropped frame.
 */
export const RECORDER_SETTLE_MS = 100;

/** Always-on VAD segment: commit silence (still longer than the 700 ms that cut clauses). */
export const RECORDER_TRAIL_MS = 1_200;

/** Tap-to-talk / mic-session silence window (tracks recorder, slightly tighter). */
export const TURN_TRAIL_MS = 1_000;

/** PC Web Speech: interim silence before `stop()` flushes pending words. */
export const RECOGNIZER_TRAIL_MS = 1_600;

export type UtterancePhase = 'idle' | 'open' | 'trailing';

export type UtteranceEvent = null | 'start' | 'settle' | 'resume' | 'end';

export interface UtteranceState {
  phase: UtterancePhase;
  quietSince: number | null;
  startedAt: number | null;
  /** Has this quiet run already emitted its speculative `settle` cut? */
  settleSent?: boolean;
}

export function createUtterance(): UtteranceState {
  return { phase: 'idle', quietSince: null, startedAt: null, settleSent: false };
}

/**
 * J-225: is this utterance in its close window (first quiet tick onwards)?
 * Provisional `/stt` partials belong to `open` speech only — once closing, the
 * close cut is the single final request and must not compete with partials.
 */
export function isClosingUtterance(state: UtteranceState | null | undefined): boolean {
  return Boolean(state && state.phase === 'trailing');
}

export interface UtteranceStep {
  state: UtteranceState;
  event: UtteranceEvent;
}

/**
 * Advance one frame. `voiced` is whether this frame counted as speech for the
 * caller's threshold; `maxMs` caps utterance length (segment max / turn ceiling).
 * `settleMs` (optional, 0 = off) emits one early `settle` during a quiet run so
 * a caller may start the final upload before the commit trail elapses. A voiced
 * frame after `settle` emits `resume`, cancelling that speculative cut.
 */
export function utteranceStep(
  state: UtteranceState,
  now: number,
  voiced: boolean,
  trailMs: number,
  maxMs: number,
  settleMs = 0,
): UtteranceStep {
  const trail = Math.max(200, trailMs);
  const cap = Math.max(trail + 100, maxMs);
  const settle = settleMs > 0 ? Math.min(settleMs, trail) : 0;
  const settleSent = Boolean(state.settleSent);

  if (voiced) {
    if (state.phase === 'idle') {
      return {
        state: { phase: 'open', quietSince: null, startedAt: now, settleSent: false },
        event: 'start',
      };
    }
    const startedAt = state.startedAt ?? now;
    if (now - startedAt >= cap) {
      return {
        state: { phase: 'idle', quietSince: null, startedAt: null, settleSent: false },
        event: 'end',
      };
    }
    if (state.phase === 'trailing' && settleSent) {
      // He did not finish: cancel the speculative cut and keep the one segment.
      return {
        state: { phase: 'open', quietSince: null, startedAt, settleSent: false },
        event: 'resume',
      };
    }
    return {
      state: { phase: 'open', quietSince: null, startedAt, settleSent: false },
      event: null,
    };
  }

  if (state.phase === 'idle') {
    return { state, event: null };
  }

  const startedAt = state.startedAt ?? now;
  if (now - startedAt >= cap) {
    return {
      state: { phase: 'idle', quietSince: null, startedAt: null, settleSent: false },
      event: 'end',
    };
  }

  const quietSince = state.quietSince ?? now;
  const quietMs = now - quietSince;
  if (quietMs >= trail) {
    return {
      state: { phase: 'idle', quietSince: null, startedAt: null, settleSent: false },
      event: 'end',
    };
  }
  if (settle > 0 && !settleSent && quietMs >= settle) {
    return {
      state: { phase: 'trailing', quietSince, startedAt, settleSent: true },
      event: 'settle',
    };
  }
  return {
    state: { phase: 'trailing', quietSince, startedAt, settleSent },
    event: null,
  };
}

/** Exported for tests and mic-state / listen imports — not a third knob. */
export const MIC_SILENCE_MS = TURN_TRAIL_MS;
export const VAD_END_MS = RECORDER_TRAIL_MS;
export const ENDPOINT_MS = RECOGNIZER_TRAIL_MS;
