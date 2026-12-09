// One stance per reply — the pose lane's answer to the owner's 2026-12-09
// phone report: 「And the Chinese keep jumping its idle pose.」
//
// While a Cantonese / Mandarin line is being voiced the body must HOLD the
// stance it entered the reply with. Automatic stance writers (the room's
// content-idle prop, the Thinking stand, the quiet idle rotation) used to
// apply the moment their request landed — which is mid-sentence, because the
// reply pipeline hands them over as each sentence starts speaking. The owner
// sees the body snap between stands while she talks.
//
// This module is the decision seam, deliberately pure: the canvas asks
// "may this stance change land now?", and while speech owns the body the
// latest request is PARKED. At the reply boundary (the line queue drains)
// the parked request is applied once, so a new reply still gets its stance
// and the idle rail still works.
//
// Deliberate changes never wait:
//   • `owner`    — the idle rail / pose preview the owner picked himself.
//   • `gesture`  — a poke / laugh / hand-drag body reaction.
// Only `automatic` requests are held. A gesture is a boundary the owner can
// see and asked for; a content-idle suggestion is not.

export type PoseRequestSource = 'automatic' | 'gesture' | 'owner';

export type PoseHoldReason = 'applied' | 'same-clip' | 'held-for-speech';

export interface PoseHoldState {
  /** Newest automatic stance parked until the line ends, or null. */
  pendingClipId: string | null;
  /** When the first request of this parked run arrived (ms clock of the caller). */
  heldSince: number | null;
  /** How many automatic requests have been parked since the last apply. */
  deferredCount: number;
}

export interface PoseHoldContext {
  /** Her line is audible, or a line is playing/queued behind it. */
  speechOwned: boolean;
  /** The stance the body is on right now (null before entry). */
  currentClipId: string | null;
  /** Caller's monotonic ms clock (performance.now()); kept explicit for tests. */
  now: number;
}

export interface PoseHoldDecision {
  apply: boolean;
  /** Stance to play when `apply`; null otherwise. */
  clipId: string | null;
  reason: PoseHoldReason;
  /** True when the request was parked instead of applied. */
  deferred: boolean;
  /** True the first time a clip joins the parked run (one trace beat per clip). */
  firstHold: boolean;
  /** The state to carry into the next frame. */
  state: PoseHoldState;
}

export function createPoseHold(): PoseHoldState {
  return { pendingClipId: null, heldSince: null, deferredCount: 0 };
}

function applied(state: PoseHoldState, clipId: string): PoseHoldDecision {
  return {
    apply: true,
    clipId,
    reason: 'applied',
    deferred: false,
    firstHold: false,
    state: { pendingClipId: null, heldSince: null, deferredCount: 0 },
  };
}

/**
 * Decide one stance request. `source` is what the caller knows: an owner pick,
 * a gesture reaction, or an automatic suggestion from the room.
 */
export function requestPoseChange(
  state: PoseHoldState,
  request: { clipId: string | null | undefined; source: PoseRequestSource },
  ctx: PoseHoldContext,
): PoseHoldDecision {
  const clipId = request.clipId ?? '';
  if (!clipId) {
    return { apply: false, clipId: null, reason: 'same-clip', deferred: false, firstHold: false, state };
  }
  if (ctx.currentClipId === clipId) {
    // Asking for the stance already on stage settles any parked run: the
    // body is already where the room wanted it.
    return {
      apply: false,
      clipId: null,
      reason: 'same-clip',
      deferred: false,
      firstHold: false,
      state: { pendingClipId: null, heldSince: null, deferredCount: 0 },
    };
  }
  if (request.source !== 'automatic') {
    return applied(state, clipId);
  }
  if (!ctx.speechOwned) {
    return applied(state, clipId);
  }
  // Same clip re-asked on a later frame (the prop holds one value for the
  // whole reply): keep the parked run, do not count or re-stamp it.
  if (state.pendingClipId === clipId) {
    return {
      apply: false,
      clipId: null,
      reason: 'held-for-speech',
      deferred: true,
      firstHold: false,
      state,
    };
  }
  return {
    apply: false,
    clipId: null,
    reason: 'held-for-speech',
    deferred: true,
    firstHold: true,
    state: {
      pendingClipId: clipId,
      heldSince: state.heldSince ?? ctx.now,
      deferredCount: state.deferredCount + 1,
    },
  };
}

/**
 * The reply boundary. Applies the newest parked stance once the line queue is
 * empty; returns null while she is still speaking (nothing changes mid-line).
 */
export function flushPoseHold(
  state: PoseHoldState,
  ctx: { speechOwned: boolean; currentClipId: string | null },
): { state: PoseHoldState; applyClipId: string | null } {
  if (ctx.speechOwned) return { state, applyClipId: null };
  const pending = state.pendingClipId;
  if (!pending) return { state, applyClipId: null };
  const clear: PoseHoldState = { pendingClipId: null, heldSince: null, deferredCount: 0 };
  if (pending === ctx.currentClipId) return { state: clear, applyClipId: null };
  return { state: clear, applyClipId: pending };
}

/** How long the parked stance has been waiting, in ms (0 when none is parked). */
export function poseHeldForMs(state: PoseHoldState, now: number): number {
  if (state.heldSince === null) return 0;
  const held = now - state.heldSince;
  return Number.isFinite(held) && held > 0 ? held : 0;
}

// ---- phone trace ----------------------------------------------------------
// Same idea as `lib/mic-diag`: no UI, just the last few actual stance changes
// on `window.__amojiPoseTrace`, so the next owner report can say how many
// times the body moved during one reply and what moved it — instead of the
// lane guessing again.

export interface PoseTraceEntry {
  at: number;
  from: string | null;
  to: string;
  /** What asked for the change (a perf/move, the reply boundary, the rail...). */
  source: string;
  /** How long an automatic request had been parked before it landed. */
  heldMs: number;
}

export interface PoseTrace {
  entries: PoseTraceEntry[];
  /** Total stance changes since load. */
  changes: number;
  /** Total automatic requests parked for speech. */
  held: number;
}

export function createPoseTrace(): PoseTrace {
  return { entries: [], changes: 0, held: 0 };
}

export function recordPoseChange(
  trace: PoseTrace,
  entry: PoseTraceEntry,
  cap = 24,
): PoseTrace {
  trace.entries.push(entry);
  if (trace.entries.length > cap) trace.entries.splice(0, trace.entries.length - cap);
  trace.changes += 1;
  return trace;
}

export function recordPoseHold(trace: PoseTrace): PoseTrace {
  trace.held += 1;
  return trace;
}
