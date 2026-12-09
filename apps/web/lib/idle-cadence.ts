// Unprompted idle-talk cadence — a pure state machine, no timers, no DOM.
//
// OWNER DECISION 2026-11-30: idle chatter was "too demanding and annoying".
// She may still move (see idle-motion-cadence.ts) but she must speak far less:
//
//   · every idle line is spaced by a FULL-jitter draw inside a 3–5 minute
//     window (uniform, not a fixed 4:00 and not ±5%),
//   · each consecutive line that the user ignores widens the next draw by
//     IDLE_BACKOFF_STEP_MS, bounded by IDLE_TALK_CAP_MS,
//   · any real interaction (poke, hand drag, chat message, mic tap) restarts
//     the clock and clears the backoff,
//   · her own spoken line also restarts the clock (never two lines back to
//     back) but does NOT clear backoff — only the user does that.
//
// A 3-minute floor has to hold across the whole room, so every other
// unprompted-speech path (open-phase ability brief, "still there", soft
// closer) is scheduled from these same constants — see ChatPanel's idle
// effect and lib/open-phase.ts.

/** Shortest gap between two unprompted idle lines (3 min). */
export const IDLE_TALK_FLOOR_MS = 180_000;

/** Longest un-backed-off gap (5 min) — the other end of the jitter window. */
export const IDLE_TALK_CEILING_MS = 300_000;

/** Quiet grace after any user interaction. Must stay well under the floor. */
export const IDLE_GRACE_MS = 45_000;

/** Each ignored line widens the next gap by this much (90 s). */
export const IDLE_BACKOFF_STEP_MS = 90_000;

/** Hard cap once she has been ignored repeatedly (9 min). */
export const IDLE_TALK_CAP_MS = 540_000;

/** How often the room polls the cadence (cheap; not a speech interval). */
export const IDLE_TALK_POLL_MS = 2_000;

/** RNG returning [0,1). Injectable so tests can pin the jitter. */
export type IdleRng = () => number;

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

/**
 * Delay before the next unprompted line.
 *
 * Full jitter: uniform in [floor, ceiling]. Backoff is additive per ignored
 * line and then clamped to the cap, so a walked-away user is spoken to less
 * and less — never more.
 */
export function pickIdleTalkDelay(rng: IdleRng, ignoredStreak = 0): number {
  const span = IDLE_TALK_CEILING_MS - IDLE_TALK_FLOOR_MS;
  const base = IDLE_TALK_FLOOR_MS + clamp01(rng()) * span;
  const streak = Number.isFinite(ignoredStreak) ? Math.max(0, Math.floor(ignoredStreak)) : 0;
  const grown = base + streak * IDLE_BACKOFF_STEP_MS;
  return Math.min(IDLE_TALK_CAP_MS, Math.max(IDLE_TALK_FLOOR_MS, grown));
}

export interface IdleCadenceState {
  /** Anchor the current cycle counts from (last line, or last interaction). */
  anchorAt: number;
  /** Consecutive idle lines the user has ignored. */
  ignoredStreak: number;
  /** Delay drawn for the current cycle — fixed until it fires. */
  pendingDelayMs: number;
  /** Last time the user did something (poke / drag / chat / mic). */
  lastInteractionAt: number;
}

export function createIdleCadence(now: number, rng: IdleRng = Math.random): IdleCadenceState {
  return {
    anchorAt: now,
    ignoredStreak: 0,
    pendingDelayMs: pickIdleTalkDelay(rng, 0),
    lastInteractionAt: now,
  };
}

/** Earliest legal moment for the next line: interval AND post-interaction grace. */
export function nextIdleLineAt(state: IdleCadenceState): number {
  const interval = Math.max(IDLE_GRACE_MS, state.pendingDelayMs);
  return state.anchorAt + interval;
}

export function idleLineDue(state: IdleCadenceState, now: number): boolean {
  return now >= nextIdleLineAt(state);
}

/** The user did something: restart the clock and forget the backoff. */
export function noteIdleInteraction(
  state: IdleCadenceState,
  now: number,
  rng: IdleRng = Math.random,
): IdleCadenceState {
  return {
    anchorAt: now,
    ignoredStreak: 0,
    pendingDelayMs: pickIdleTalkDelay(rng, 0),
    lastInteractionAt: now,
  };
}

/**
 * She spoke while the user was quiet: restart the clock AND widen the next
 * gap. `idle` is false for a reply to the user — that still restarts the
 * clock but must never trigger backoff.
 */
export function noteIdleSpoken(
  state: IdleCadenceState,
  now: number,
  opts: { idle: boolean },
  rng: IdleRng = Math.random,
): IdleCadenceState {
  const streak = opts.idle ? state.ignoredStreak + 1 : 0;
  return {
    anchorAt: now,
    ignoredStreak: streak,
    pendingDelayMs: pickIdleTalkDelay(rng, streak),
    lastInteractionAt: state.lastInteractionAt,
  };
}

/**
 * A suppression window (song, hidden tab, modal) swallowed the due moment.
 * Start a fresh full interval instead of firing the instant it lifts.
 */
export function deferIdleLine(
  state: IdleCadenceState,
  now: number,
  rng: IdleRng = Math.random,
): IdleCadenceState {
  return {
    ...state,
    anchorAt: now,
    pendingDelayMs: pickIdleTalkDelay(rng, state.ignoredStreak),
  };
}

export interface IdleTalkEnvironment {
  /** Her TTS is audible right now. */
  speaking: boolean;
  /** A reply / performance / mini-game owns the room. */
  busy: boolean;
  /** `document.visibilityState === 'hidden'`. */
  hidden: boolean;
  /** Any `role="dialog" aria-modal="true"` is open (settings, pickers). */
  modalOpen: boolean;
  /** A music / song bed is audible or scheduled. */
  musicPlaying: boolean;
  /** Dance / sing / performance body on stage. */
  performance: boolean;
  /** A live fact read just finished — idle chatter stays quiet. */
  factQuiet: boolean;
  /**
   * THE USER IS HOLDING THE MICROPHONE RIGHT NOW (`isMicLive` / a recorder
   * turn that has opened or is opening).
   *
   * WHY THIS TERM EXISTS (owner, 2026-12-09)
   * ----------------------------------------
   * 「the character start idle talking and jam the mic button again and the pop
   * up comes again … the mic button never working」
   *
   * iOS gives a page ONE exclusive audio session. This gate decided whether she
   * may speak unprompted but had no idea a capture was live, so an idle line
   * could start while the user was recording. On iOS that playback reconfigures
   * the session out from under the `MediaRecorder` track: the capture dies, the
   * mic failure surface appears, the button jams, and the next tap repeats it
   * the moment another idle line is due. Desktop audio is not exclusive, which
   * is exactly why the owner sees this only on a phone.
   *
   * Required (not optional) so every construction site must state it and a
   * future refactor cannot silently drop it (M-5).
   */
  micLive: boolean;
}

/** Pure gate: true when an unprompted line must stay unspoken. */
export function idleTalkSuppressed(env: IdleTalkEnvironment): boolean {
  return (
    env.speaking
    || env.busy
    || env.hidden
    || env.modalOpen
    || env.musicPlaying
    || env.performance
    || env.factQuiet
    // NEVER speak over a live capture: on iOS she would take the exclusive
    // audio session and kill the microphone mid-turn.
    || env.micLive
  );
}

/** Both together: due AND allowed. */
export function idleTalkAllowed(
  state: IdleCadenceState,
  now: number,
  env: IdleTalkEnvironment,
): boolean {
  return !idleTalkSuppressed(env) && idleLineDue(state, now);
}

// No countdown/remaining-time helper lives here on purpose: owner 2026-11-30
// cancelled the idle countdown UI, so only the cadence gates remain.

/** Minimal document surface so tests can pass a stub (no jsdom needed). */
export interface QueryableDocument {
  querySelector(selectors: string): unknown;
}

/**
 * True while any modal dialog is mounted. Settings, the idle picker and the
 * mini-game picker all render `role="dialog" aria-modal="true"`, so one query
 * covers every panel without wiring each sheet into the scheduler.
 */
export function hasOpenModal(doc: QueryableDocument | null | undefined): boolean {
  if (!doc) return false;
  try {
    return !!doc.querySelector('[role="dialog"][aria-modal="true"]');
  } catch {
    return false;
  }
}
