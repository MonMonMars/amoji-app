// Her body frame, measured from the skeleton — never assumed.
//
// Poke motion is authored in HER frame (`lib/poke-motion.ts`): pitch about her
// right axis, bend about her forward axis. Turning that into a bone delta needs
// those two axes in world space, and the only trustworthy source is the rig
// itself: the shoulder line has defined "right" since the first poke
// classifier, and forward is `up × right`.
//
// The old code applied the additive channels about WORLD X/Z and relied on
// `calibrateFacing()` having yawed the model to face +Z. That is true at rest
// but not while a clip turns her, and it is one assumption away from the
// "correct in the test, reversed on the phone" failure: a VRM 1.0 normalized
// rig inherits the model's authored orientation, so the same local Euler tips
// different rigs opposite ways. `worldAxisDelta` conjugates a rotation about
// HER axes into the bone's parent frame, which is rig-independent by
// construction.
import * as THREE from 'three';

export interface PokeAxes {
  /** Her right: rightShoulder − leftShoulder, flattened to XZ, unit length. */
  right: THREE.Vector3;
  /** World up. */
  up: THREE.Vector3;
  /** Her forward: up × right — the way she faces. */
  forward: THREE.Vector3;
}

const _ls = new THREE.Vector3();
const _rs = new THREE.Vector3();
const _worldQ = new THREE.Quaternion();
const _parentInv = new THREE.Quaternion();
const _axisQ = new THREE.Quaternion();

/** The calibrated home frame, used only when the skeleton has no shoulder line. */
export function homePokeAxes(out: PokeAxes): PokeAxes {
  out.right.set(-1, 0, 0);
  out.up.set(0, 1, 0);
  out.forward.set(0, 0, 1);
  return out;
}

export function makePokeAxes(): PokeAxes {
  return {
    right: new THREE.Vector3(-1, 0, 0),
    up: new THREE.Vector3(0, 1, 0),
    forward: new THREE.Vector3(0, 0, 1),
  };
}

/**
 * Measure her frame from the two shoulder bones. Falls back to the calibrated
 * home frame (forward +Z, her right −X) when the rig has no usable shoulder
 * line, which is the only case where the old world-axis assumption applies.
 */
export function skeletonAxes(
  leftShoulder: THREE.Object3D | null | undefined,
  rightShoulder: THREE.Object3D | null | undefined,
  out: PokeAxes,
): PokeAxes {
  if (leftShoulder && rightShoulder) {
    leftShoulder.getWorldPosition(_ls);
    rightShoulder.getWorldPosition(_rs);
    out.right.copy(_rs).sub(_ls);
    out.right.y = 0;
    if (out.right.lengthSq() > 1e-10) {
      out.right.normalize();
      out.up.set(0, 1, 0);
      out.forward.copy(out.up).cross(out.right);
      out.forward.y = 0;
      out.forward.normalize();
      return out;
    }
  }
  return homePokeAxes(out);
}

/**
 * Compose a world-space rotation about HER axes and return it in the bone's
 * parent frame:
 *
 *   local = parentWorld⁻¹ · (pitch→right · yaw→up · bend→forward) · parentWorld
 *
 * Applying that as `bone.quaternion = local · base` rotates the bone about her
 * own axes, whatever the rig's authored orientation or current world rotation.
 *
 * Sign semantics (pinned by tests/poke-motion-screen-space):
 *   pitch > 0 → the top of the body moves along +forward  (a forward lean)
 *   bend  > 0 → the top of the body moves along +right    (her side of the
 *               body the shoulder line calls right)
 *   yaw   > 0 → a turn to her left (right-hand rule about +up)
 *
 * NOTE the pitch axis is her LEFT (`−right`). That is not a typo: the channels
 * predate this module and every tuned number in the poke/laugh/idle additive
 * layer means "pitch > 0 = lean forward". Rotating about `+right` instead
 * would flip the visible sign of all of them, which is exactly the kind of
 * whole-system sign change that made this bug churn for months.
 */
export function worldAxisDelta(
  parentWorld: THREE.Quaternion | null,
  axes: PokeAxes,
  pitch: number,
  yaw: number,
  bend: number,
  out: THREE.Quaternion,
): THREE.Quaternion {
  out.identity();
  if (pitch) {
    // About her LEFT axis (see the sign semantics above).
    _axisQ.setFromAxisAngle(axes.right, -pitch);
    out.multiply(_axisQ);
  }
  if (yaw) {
    _axisQ.setFromAxisAngle(axes.up, yaw);
    out.multiply(_axisQ);
  }
  if (bend) {
    _axisQ.setFromAxisAngle(axes.forward, bend);
    out.multiply(_axisQ);
  }
  if (!parentWorld) return out;
  _worldQ.copy(out);
  _parentInv.copy(parentWorld).invert();
  return out.copy(_parentInv).multiply(_worldQ).multiply(parentWorld);
}
