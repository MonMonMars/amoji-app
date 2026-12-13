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
export const LOOK_Y_MAX = 1.62;
/** Lateral aim clamp (unchanged; she must not be panned off the side). */
export const LOOK_X_LIMIT = 0.9;
/** Pinch-zoom distance window (unchanged). */
export const ORBIT_DIST_MIN = 0.7;
export const ORBIT_DIST_MAX = 5;
