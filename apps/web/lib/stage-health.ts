// The 3D stage's own health, independent of three.js.
//
// iOS Safari can kill a tab's WebGL context and NOT reliably fire
// `webglcontextlost` — the owner's symptom is "the character suddenly
// disappears" with a perfectly alive page around her. Two independent
// detectors live here, both pure so they are testable in jsdom:
//
//   attachStageRecovery — the real events, when they do fire. `preventDefault`
//     on loss is what lets the context be RESTORED instead of discarded.
//   nextStageHealth — a frame heartbeat. If the loop is scheduled, the page is
//     visible, and N beats pass with the frame counter frozen, the stage is
//     dead whether or not an event ever arrived.

export const STAGE_STALL_BEATS = 3;

export interface StageHealthState {
  /** Consecutive beats with no new frame. */
  misses: number;
  stalled: boolean;
}

export const STAGE_HEALTH_OK: StageHealthState = { misses: 0, stalled: false };

export interface StageBeat {
  /** Frames presented since the loop started. */
  frames: number;
  /** The same counter at the previous beat. */
  previousFrames: number;
  /** `document.hidden` — a background tab is not stalled, it is asleep. */
  hidden: boolean;
  /** Is a frame actually scheduled (raf id non-zero)? */
  loopRunning: boolean;
  /** `gl.isContextLost()` — the definitive signal, when it is readable. */
  contextLost?: boolean;
  /** Beats required before declaring a stall. */
  threshold?: number;
}

export function nextStageHealth(state: StageHealthState, beat: StageBeat): StageHealthState {
  const threshold = Math.max(1, Math.floor(beat.threshold ?? STAGE_STALL_BEATS));
  // The context itself is gone: no event needed, no frame can arrive.
  if (beat.contextLost === true) return { misses: threshold, stalled: true };
  // A hidden tab, or a loop that deliberately stopped, proves nothing.
  if (beat.hidden || !beat.loopRunning) return { misses: 0, stalled: false };
  if (beat.frames > beat.previousFrames) return { misses: 0, stalled: false };
  const misses = state.misses + 1;
  return { misses, stalled: misses >= threshold };
}

export interface StageRecoveryHandlers {
  /** The context went away. Stop drawing; tell the owner. */
  onLost: () => void;
  /** The browser gave it back. Rebuild the scene. */
  onRestored: () => void;
}

/**
 * Wire `webglcontextlost` / `webglcontextrestored` on the drawing canvas.
 * Returns a detach function. three.js installs its own loss listener too;
 * both `preventDefault()` calls are idempotent and needed — without them the
 * browser discards the context permanently and only a page reload recovers.
 */
export function attachStageRecovery(
  canvas: EventTarget,
  handlers: StageRecoveryHandlers,
): () => void {
  const onLost = (event: Event) => {
    event.preventDefault();
    handlers.onLost();
  };
  const onRestored = () => {
    handlers.onRestored();
  };
  canvas.addEventListener('webglcontextlost', onLost as EventListener, false);
  canvas.addEventListener('webglcontextrestored', onRestored as EventListener, false);
  return () => {
    canvas.removeEventListener('webglcontextlost', onLost as EventListener, false);
    canvas.removeEventListener('webglcontextrestored', onRestored as EventListener, false);
  };
}
