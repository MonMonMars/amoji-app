/**
 * Desktop camera orbit: hold the mouse's middle / scroll-wheel button and
 * drag to orbit the chat-room camera, the same way one finger drags on
 * iPhone (CompanionCanvas' `p.moved > 6` branch).
 *
 * The delta math is shared, not copied: `applyOrbitDragDelta` is the single
 * place that turns a pointer delta into theta / phi, and both the touch
 * branch and the middle-button drag call it. Phi is clamped to the same
 * lib/orbit-limits window the camera has always used, so a long drag can
 * never flip over her head or through the floor, and repeated drags cannot
 * accumulate past the window (the "slow ghost rotation" failure mode).
 */
import { PHI_MAX, PHI_MIN } from './orbit-limits';

/** Same gains as the one-finger touch orbit - PC and iPhone must not drift. */
export const ORBIT_YAW_PER_PX = 0.006;
export const ORBIT_PITCH_PER_PX = 0.005;

export interface OrbitState {
  theta: number;
  phi: number;
  dist: number;
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/**
 * Apply a drag delta (CSS px) to the orbit state. Pitch is clamped to the
 * polar window; yaw wraps instead of growing without bound. Returns the same
 * object for convenience.
 */
export function applyOrbitDragDelta(orbit: OrbitState, dx: number, dy: number): OrbitState {
  // Wrap yaw to (-pi, pi] so a very long session cannot lose float precision.
  // Camera placement only uses sin/cos(theta), so wrapping is visually a no-op.
  orbit.theta = Math.atan2(
    Math.sin(orbit.theta - dx * ORBIT_YAW_PER_PX),
    Math.cos(orbit.theta - dx * ORBIT_YAW_PER_PX),
  );
  // Drag up (dy < 0) raises phi - the camera drops and tilts UP at her;
  // drag down tilts DOWN. Identical sign convention to the touch orbit.
  orbit.phi = clamp(orbit.phi - dy * ORBIT_PITCH_PER_PX, PHI_MIN, PHI_MAX);
  return orbit;
}

/** The bits of a PointerEvent the drag needs (tests supply plain objects). */
export interface OrbitDragPointerEvent {
  type?: string;
  button?: number;
  pointerId?: number;
  clientX: number;
  clientY: number;
  preventDefault(): void;
}

type DragListener = (event: Event) => void;

/** The bits of an element / window the drag needs. */
export interface OrbitDragTarget {
  addEventListener(
    type: string,
    listener: DragListener,
    options?: boolean | AddEventListenerOptions,
  ): void;
  removeEventListener(
    type: string,
    listener: DragListener,
    options?: boolean | AddEventListenerOptions,
  ): void;
}

export interface OrbitDragHost extends OrbitDragTarget {
  setPointerCapture?(pointerId: number): void;
  releasePointerCapture?(pointerId: number): void;
}

export interface MiddleDragOrbitOptions {
  /** Canvas host element that receives the pointer sequence. */
  host: OrbitDragHost;
  /** Live orbit state, mutated in place (shared with the touch path). */
  orbit: OrbitState;
  /** Called after every applied delta (CompanionCanvas passes applyCamera). */
  onChange: () => void;
  /** Called once when a middle-button drag begins (cancel camera reset). */
  onStart?: () => void;
  /** Window for the blur safety net; defaults to globalThis.window. */
  win?: OrbitDragTarget | null;
}

const MIDDLE_BUTTON = 1;

/**
 * Wire middle-button drag-to-orbit onto `host`. Returns a detach function.
 *
 * - `pointerdown` (button 1) starts the drag, calls preventDefault (which
 *   suppresses Chrome/Windows autoscroll and the compat mousedown) and takes
 *   pointer capture so the drag survives the cursor leaving the canvas.
 * - `pointermove` applies the delta through applyOrbitDragDelta.
 * - `pointerup` / `pointercancel` / window blur ends it, so the camera can
 *   never get stuck orbiting.
 * - `mousedown` / `auxclick` for button 1 are also cancelled as a belt-and-
 *   braces guard against the autoscroll puck and paste-on-middle-click.
 */
export function attachMiddleDragOrbit({
  host,
  orbit,
  onChange,
  onStart,
  win,
}: MiddleDragOrbitOptions): () => void {
  let drag: { id: number; x: number; y: number } | null = null;

  const release = () => {
    const id = drag?.id;
    drag = null;
    if (id !== undefined) {
      try {
        host.releasePointerCapture?.(id);
      } catch {
        /* element already gone */
      }
    }
  };

  const onPointerDown = (event: Event) => {
    const e = event as unknown as OrbitDragPointerEvent;
    if (e.button !== MIDDLE_BUTTON) return;
    // Kill autoscroll + the compat mouse events at the source.
    e.preventDefault();
    const id = e.pointerId ?? 0;
    drag = { id, x: e.clientX, y: e.clientY };
    try {
      host.setPointerCapture?.(id);
    } catch {
      /* capture unsupported / element detached */
    }
    onStart?.();
  };

  const onPointerMove = (event: Event) => {
    if (!drag) return;
    const e = event as unknown as OrbitDragPointerEvent;
    if (e.pointerId !== undefined && e.pointerId !== drag.id) return;
    e.preventDefault();
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (dx === 0 && dy === 0) return;
    applyOrbitDragDelta(orbit, dx, dy);
    onChange();
  };

  const onPointerUp = (event: Event) => {
    if (!drag) return;
    const e = event as unknown as OrbitDragPointerEvent;
    if (e.pointerId !== undefined && e.pointerId !== drag.id) return;
    release();
  };

  const onMouseDown = (event: Event) => {
    const e = event as unknown as OrbitDragPointerEvent;
    if (e.button === MIDDLE_BUTTON) e.preventDefault();
  };

  const onAuxClick = (event: Event) => {
    const e = event as unknown as OrbitDragPointerEvent;
    if (e.button === MIDDLE_BUTTON) e.preventDefault();
  };

  const onBlur = () => release();

  const winTarget: OrbitDragTarget | null =
    win ?? (typeof window !== 'undefined' ? (window as unknown as OrbitDragTarget) : null);

  host.addEventListener('pointerdown', onPointerDown);
  host.addEventListener('pointermove', onPointerMove);
  host.addEventListener('pointerup', onPointerUp);
  host.addEventListener('pointercancel', onPointerUp);
  host.addEventListener('mousedown', onMouseDown, true);
  host.addEventListener('auxclick', onAuxClick);
  winTarget?.addEventListener('blur', onBlur);

  return () => {
    release();
    host.removeEventListener('pointerdown', onPointerDown);
    host.removeEventListener('pointermove', onPointerMove);
    host.removeEventListener('pointerup', onPointerUp);
    host.removeEventListener('pointercancel', onPointerUp);
    host.removeEventListener('mousedown', onMouseDown, true);
    host.removeEventListener('auxclick', onAuxClick);
    winTarget?.removeEventListener('blur', onBlur);
  };
}
