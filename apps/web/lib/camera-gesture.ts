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

/**
 * PC-only hold-to-pan arm. A mouse's primary button is the only thing that
 * may arm it: touch (and pen) always orbit on one pointer. An empty
 * `pointerType` (very old engines) is treated as "not a mouse" on purpose —
 * losing a desktop convenience is better than breaking the phone gesture.
 */
export function pointerMayArmPcPan(pointerType: string, button: number): boolean {
  return pointerType === 'mouse' && button === 0;
}
