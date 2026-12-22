/**
 * The chat camera's pointer contract, in one place.
 *
 * Owner, 2026-12-05: "one finger rotate and two finger to drag" is the camera
 * control that was fine, and it was changed without being asked. So:
 *
 *   one pointer  → ORBIT around her (yaw/pitch)
 *   two pointers → PAN (translate the look target) + pinch zoom
 *
 * Nothing may run both on the same pointer. `CompanionCanvas.onPointerMove`
 * asks `resolveCameraGesture(pointers.size)` instead of testing the count
 * inline, so a future edit cannot quietly add a second single-pointer camera
 * move next to the orbit branch.
 *
 * The desktop "hold a blank area, then drag to pan" arm is a MOUSE gesture
 * (PC only). It must never arm for a touch or pen pointer — that is exactly
 * how a single finger could pan instead of orbiting. `pointerMayArmPcPan`
 * is the one gate for that.
 */

export type CameraGesture = 'none' | 'orbit' | 'pan';

/** Map the live pointer count to the ONE camera move it may drive. */
export function resolveCameraGesture(pointerCount: number): CameraGesture {
  if (pointerCount >= 2) return 'pan';
  if (pointerCount === 1) return 'orbit';
  return 'none';
}

/** Optional runtime signals for the PC hold-to-pan gate (browser only). */
export type PcPanGate = {
  /** Touch ellipse width in CSS px; mouse clicks stay ~0–1. */
  contactWidth?: number;
  /** `matchMedia('(pointer: coarse)').matches` on the primary pointer. */
  coarsePrimaryPointer?: boolean;
  /** `navigator.maxTouchPoints` when known. */
  maxTouchPoints?: number;
};

/**
 * PC-only hold-to-pan arm. A mouse's primary button is the only thing that
 * may arm it: touch (and pen) always orbit on one pointer. An empty
 * `pointerType` (very old engines) is treated as "not a mouse" on purpose —
 * losing a desktop convenience is better than breaking the phone gesture.
 *
 * Hybrid devices sometimes report a finger as `pointerType === 'mouse'` with a
 * wide contact — that must never arm hold-to-pan. A coarse primary pointer
 * (phones/tablets) is the same: one finger must orbit.
 */
export function pointerMayArmPcPan(
  pointerType: string,
  button: number,
  gate?: PcPanGate,
): boolean {
  return isPcMouseButton(pointerType, button, 0, gate);
}

/**
 * PC middle-button drag-to-pan (J-205; owner: "for PC, middle button to drag
 * the camera move"). Same mouse-only gate as hold-to-pan, but for the middle
 * button (`button === 1`) and with NO hold timer. It shares the coarse/hybrid
 * contact guard so a touch or pen pointer can never pan on one pointer.
 */
export function isMiddleMousePan(
  pointerType: string,
  button: number,
  gate?: PcPanGate,
): boolean {
  return isPcMouseButton(pointerType, button, 1, gate);
}

function isPcMouseButton(
  pointerType: string,
  button: number,
  expectedButton: number,
  gate?: PcPanGate,
): boolean {
  if (pointerType === 'touch' || pointerType === 'pen') return false;
  if (pointerType !== 'mouse' || button !== expectedButton) return false;
  if (gate?.coarsePrimaryPointer) return false;
  const mtp = gate?.maxTouchPoints ?? 0;
  const w = gate?.contactWidth ?? 0;
  if (mtp > 0 && w > 1) return false;
  return true;
}
