/**
 * J-176 — decorative canvases are ambient, not gameplay.
 *
 * The voice orb (EmotionOrb) and scene particles (SceneFX) used to paint on
 * every display frame (60–120 Hz) beside the VRM WebGL loop, allocating
 * gradients and paths on the same main thread. Paint them on a ~30 fps
 * cadence instead; phone-class rooms already freeze the orb (J-187) and drop
 * SceneFX entirely (J-157).
 */
export const DECOR_FRAME_MS = 32;

/** True when a decorative loop should paint at `nowMs` given its last frame. */
export function decorFrameDue(nowMs: number, lastMs: number): boolean {
  if (!Number.isFinite(nowMs) || !Number.isFinite(lastMs)) return true;
  return nowMs - lastMs >= DECOR_FRAME_MS;
}
