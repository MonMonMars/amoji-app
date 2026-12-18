'use client';
/**
 * Utterance boundary — ONE endpointer model (J-173 rewrite).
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
 *   - iPhone always-on recorder → `trailMs: RECORDER_TRAIL_MS`
 *   - tap / mic-session turn   → `trailMs: TURN_TRAIL_MS` (slightly shorter)
 *   - PC Web Speech continuous → `trailMs: RECOGNIZER_TRAIL_MS` (flush timer)
 *
 * `lib/voice-activity.ts` still owns echo threshold and barge-in; it delegates
 * quiet-duration close to `utteranceStep` here. J-163 full mic/voice rewrite
 * stays a separate row — this replaces only the endpointer seam.
 */

/** Always-on VAD segment: Cantonese mid-breath needs headroom without 2.4 s lag. */
export const RECORDER_TRAIL_MS = 1_800;

/** Tap-to-talk / mic-session silence window (tracks recorder, slightly tighter). */
export const TURN_TRAIL_MS = 1_500;

/** PC Web Speech: interim silence before `stop()` flushes pending words. */
export const RECOGNIZER_TRAIL_MS = 1_600;

export type UtterancePhase = 'idle' | 'open' | 'trailing';

export type UtteranceEvent = null | 'start' | 'end';

export interface UtteranceState {
  phase: UtterancePhase;
  quietSince: number | null;
  startedAt: number | null;
}

export function createUtterance(): UtteranceState {
  return { phase: 'idle', quietSince: null, startedAt: null };
}

export interface UtteranceStep {
  state: UtteranceState;
  event: UtteranceEvent;
}

/**
 * Advance one frame. `voiced` is whether this frame counted as speech for the
 * caller's threshold; `maxMs` caps utterance length (segment max / turn ceiling).
 */
export function utteranceStep(
  state: UtteranceState,
  now: number,
  voiced: boolean,
  trailMs: number,
  maxMs: number,
): UtteranceStep {
  const trail = Math.max(200, trailMs);
  const cap = Math.max(trail + 100, maxMs);

  if (voiced) {
    if (state.phase === 'idle') {
      return {
        state: { phase: 'open', quietSince: null, startedAt: now },
        event: 'start',
      };
    }
    const startedAt = state.startedAt ?? now;
    if (now - startedAt >= cap) {
      return {
        state: { phase: 'idle', quietSince: null, startedAt: null },
        event: 'end',
      };
    }
    return {
      state: { phase: 'open', quietSince: null, startedAt },
      event: null,
    };
  }

  if (state.phase === 'idle') {
    return { state, event: null };
  }

  const startedAt = state.startedAt ?? now;
  if (now - startedAt >= cap) {
    return {
      state: { phase: 'idle', quietSince: null, startedAt: null },
      event: 'end',
    };
  }

  const quietSince = state.quietSince ?? now;
  if (now - quietSince >= trail) {
    return {
      state: { phase: 'idle', quietSince: null, startedAt: null },
      event: 'end',
    };
  }
  return {
    state: { phase: 'trailing', quietSince, startedAt },
    event: null,
  };
}

/** Exported for tests and mic-state / listen imports — not a third knob. */
export const MIC_SILENCE_MS = TURN_TRAIL_MS;
export const VAD_END_MS = RECORDER_TRAIL_MS;
export const ENDPOINT_MS = RECOGNIZER_TRAIL_MS;