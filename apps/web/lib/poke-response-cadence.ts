/**
 * Spoken poke-response cadence.
 *
 * Owner 2026-12-06 (verbatim):
 *   "no need to have the poke response phase every time the user poke, may be
 *    around 5 pokes result one poke response phase. never one poke one
 *    response. around 5 continue poke result in one response phase. and it
 *    count again after 20 seconds."
 *
 * This governs ONLY the automatic spoken poke line — the `POKE_LINES` verbal
 * "phase" she says because she was body-poked. It does NOT govern:
 *   · the right-rail SFX chips the owner taps himself (each tap plays its
 *     recording immediately, every time, unthrottled);
 *   · the body recoil/motion (it still fires on every poke);
 *   · haptics or any visual feedback.
 *
 * Contract:
 *   · count poke events (body/zone pokes that could speak; a hand grab is
 *     already SFX-only and never counts);
 *   · pokes 1–4 of a run are SILENT; poke 5 speaks exactly once and the
 *     counter resets to 0 (so 6–9 are silent and 10 speaks again);
 *   · a run ends after 20_000 ms with no poke. The window is measured from the
 *     LAST POKE EVENT, so a silent poke refreshes it too;
 *   · in-memory session state only — nothing is persisted across reloads, and
 *     `resetPokeResponseCadence()` clears it when the chat room closes.
 */

/** How many poke events make one spoken response. */
export const POKE_RESPONSE_EVERY = 5;

/** Silence after the last poke event that ends the run. */
export const POKE_RESPONSE_RESET_MS = 20_000;

/** Pokes 1..4 of a run are silent; this is the response index. */
export const POKE_RESPONSE_SILENT_POKES = POKE_RESPONSE_EVERY - 1;

export interface PokeResponseCadenceState {
  /** Pokes counted in the current run, 0 .. POKE_RESPONSE_EVERY - 1. */
  count: number;
  /** Timestamp of the most recent counted poke (ms), or null for a new run. */
  lastPokeAt: number | null;
}

export const EMPTY_POKE_RESPONSE_CADENCE: Readonly<PokeResponseCadenceState> = Object.freeze({
  count: 0,
  lastPokeAt: null,
});

export interface PokeResponseCadenceStep {
  /** State after this poke event. */
  state: PokeResponseCadenceState;
  /** Whether THIS poke should emit its one spoken line. */
  speak: boolean;
}

/**
 * Pure decision for one poke event. It never reads a clock: `now` is injected,
 * so a test can step time without fake timers.
 *
 * Exactly 20_000 ms since the last poke ends the run (inclusive boundary);
 * 19_999 ms keeps it. A backwards clock is treated as a new run so a bogus
 * timestamp can only make a run shorter, never swallow the response.
 */
export function advancePokeResponseCadence(
  state: Readonly<PokeResponseCadenceState>,
  now: number,
): PokeResponseCadenceStep {
  const idleFor = state.lastPokeAt === null ? 0 : now - state.lastPokeAt;
  const runExpired = state.lastPokeAt !== null
    && (idleFor >= POKE_RESPONSE_RESET_MS || idleFor < 0);
  const count = (runExpired ? 0 : state.count) + 1;

  if (count >= POKE_RESPONSE_EVERY) {
    // This poke speaks; the next poke starts a fresh run.
    return { state: { count: 0, lastPokeAt: now }, speak: true };
  }
  return { state: { count, lastPokeAt: now }, speak: false };
}

/** One live session's state. Module memory only — never persisted. */
let sessionState: PokeResponseCadenceState = { ...EMPTY_POKE_RESPONSE_CADENCE };

/**
 * Record one eligible poke event at `now` and return whether it should speak.
 * Call this ONLY for a poke that could produce a spoken line; a rail chip tap
 * or a hand grab must not advance the cadence.
 */
export function shouldSpeakPokeResponse(now: number): boolean {
  const step = advancePokeResponseCadence(sessionState, now);
  sessionState = step.state;
  return step.speak;
}

/** Clear the run when leaving the chat room (and between tests). */
export function resetPokeResponseCadence(): void {
  sessionState = { ...EMPTY_POKE_RESPONSE_CADENCE };
}

/** Read-only snapshot, for diagnostics and tests. */
export function readPokeResponseCadence(): Readonly<PokeResponseCadenceState> {
  return { ...sessionState };
}
