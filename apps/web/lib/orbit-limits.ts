/**
 * Chat VRM orbit + pan window. Phi is the polar angle from straight up (+Y).
 * Theta is not clamped here — yaw stays a full 360°.
 *
 * camera.lookAt uses world +Y as up, so phi must stay off 0 and π or the
 * view rolls upside-down. `orbit-limits.test.ts` proves the roll by MEASURING
 * the projected screen-up vector at both stops, instead of trusting a magic
 * clearance number.
 *
 * Previous windows:
 *   · original:        PHI_MIN 1.08 (~28° above eye level), PHI_MAX 2.55 (~56° below)
 *   · joined 2026-12:  PHI_MIN 0.25 (~76° above),         PHI_MAX π−0.25 (~76° below)
 *   · this window:     PHI_MIN 0.10 (~84° above — a true overhead shot looking
 *                      down on her crown), PHI_MAX π−0.25 unchanged.
 *
 * Owner 2026-12-13 (verbatim): 「I can see you have cameras drag limits. Please
 * allow me to drag the character lower which means the camera higher to see
 * more of her head.」 Dragging the character DOWN raises the camera, and the
 * drag used to stop at 0.25 rad — 14° short of straight overhead — so the last
 * of the head was never reachable by dragging. The stop is now 5.7° from the
 * pole: close enough to read as "above her head", still far enough that
 * `lookAt` cannot gimbal-flip (the screen-up vector stays at 0.995).
 */
export const PHI_MIN = 0.1;
export const PHI_MAX = Math.PI - 0.25;

/** Resting polar angle (CompanionCanvas HOME). Must sit inside the window. */
export const PHI_HOME = 1.53;

/**
 * The look-target clamps — the OTHER half of the same drag window.
 *
 * A vertical drag with a long press (or two fingers) PANS the aim instead of
 * orbiting, which is how the character is moved up or down in the frame. Its
 * ceiling used to be 1.28 m — barely above the resting aim of ~1.21 m — so the
 * pan was effectively one centimetre deep and a downward drag of the character
 * stopped immediately. That is the "drag limit" the owner hit.
 *
 * The ceiling is now the CROWN of the default cast (head bone 1.332 + 0.23 m
 * of skull ≈ 1.56, plus 6 cm of air): aiming at the crown puts her whole head
 * at the centre of the frame with her body below it, i.e. the character sits
 * visibly LOWER on the phone — exactly "see more of her head". It is still a
 * clamp, not a free pan: aiming past her head would let the room be dragged
 * into empty air with no character in it.
 */
export const LOOK_Y_MIN = 0.12;
/**
 * Aim ceiling for the 1.6 m default cast. Rigs of other heights need their own
 * ceiling — use `lookCeilingFor(crownY)`; this stays the floor of that rule so
 * the owner-approved J-105 window never shrinks on the default cast.
 */
export const LOOK_Y_MAX = 1.62;
/**
 * Air above the measured crown that the pan may still aim into, metres (J-118).
 * Same 4 cm the 1.62 m ceiling gives the 1.58 m crown of the default cast.
 */
export const LOOK_Y_AIR_ABOVE_CROWN = 0.04;
/**
 * This rig's pan ceiling: the higher of the 1.6 m-cast constant and just above
 * ITS OWN crown. J-118: a 3.2 m rig's face centre sits at 2.97 m, so a fixed
 * 1.62 m ceiling clamped the camera back onto its chest and put the head back
 * off the top of the frame — the exact bug the owner reported. Capped at the
 * lens' sanity limit so a corrupt rig cannot aim into the void.
 */
export function lookCeilingFor(crownY: number | null | undefined): number {
  if (crownY == null || !Number.isFinite(crownY)) return LOOK_Y_MAX;
  return Math.min(3.6, Math.max(LOOK_Y_MAX, crownY + LOOK_Y_AIR_ABOVE_CROWN));
}
/** Lateral aim clamp (unchanged; she must not be panned off the side). */
export const LOOK_X_LIMIT = 0.9;
/** Pinch-zoom distance window (unchanged). */
export const ORBIT_DIST_MIN = 0.7;
export const ORBIT_DIST_MAX = 5;
