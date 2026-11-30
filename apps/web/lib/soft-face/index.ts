// Soft face — public surface of the original 2D illustrated face renderer.
//
// Consumers only need:
//   createSoftFaceState / advanceSoftFace / createSoftFacePainter
//   layoutSoftFace (pure geometry) / softFaceBackingSize (buffer sizing)
//
// Nothing here reads or writes packages/robot-face. The existing LED-matrix
// face keeps rendering through @amoji/robot-face untouched.

export {
  advanceSoftFace,
  blendEmotionTargets,
  createSoftFaceState,
  resolveSoftFaceTargets,
  setSoftFaceReaction,
  softFaceNoise,
  softFacePose,
  writePose,
  SOFT_FACE_EMOTIONS,
  SOFT_FACE_NEUTRAL,
  SOFT_FACE_STATUS,
  SILENCE_FLOOR,
  BLINK_CLOSE_MS,
  BLINK_HOLD_MS,
  BLINK_OPEN_MS,
  BLINK_REFRACTORY_MS,
  BLINK_MIN_GAP_MS,
  BLINK_MAX_GAP_MS,
} from './params';
export type {
  SoftFaceInput,
  SoftFacePose,
  SoftFaceState,
  SoftFaceStatus,
  SoftFaceTargets,
} from './params';

export { layoutSoftFace, mouthLandmarks, softFaceBackingSize } from './layout';
export type { MouthLandmarks, SoftFaceLayout } from './layout';

export { createSoftFacePainter } from './painter';
export type { SoftFacePainter, SoftFacePaintOptions } from './painter';

export { prefersReducedMotion, watchReducedMotion } from './motion';
