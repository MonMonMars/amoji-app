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
 * J-198 — TWO-STAGE CLOSE INSTEAD OF ONE LONG TAIL.
 * Owner Pixel's live `.512` phone trace:
 *   mic#2 · tap→close 10312ms · rule:segment:spoke · ms:4586 · peak:0.379 ·
 *   voiced:20/47 · pcm:worklet
 * `ms:4586` included the old 1 800 ms trailing silence, and Whisper only
 * STARTED after that silence ended. The model below separates:
 *
 *   1. `settle` — quiet for `settleMs` (500 ms): the clause is very likely
 *      finished and the room may start the final `/stt` upload now;
 *   2. `resume` — voice returns before `trailMs`: the speculative cut is
 *      discarded and the SAME segment continues (no mid-sentence split);
 *   3. `end` — quiet for `trailMs` (1 200 ms): commit the utterance.
 *
 * Whisper latency therefore overlaps the tail instead of queueing behind it,
 * while 1 200 ms (not the old 700 ms) still protects a real clause pause. PC
 * Web Speech keeps its own 1 600 ms window untouched.
 */

/** Always-on VAD: start the speculative final STT after this quiet gap. */
export const RECORDER_SETTLE_MS = 500;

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
