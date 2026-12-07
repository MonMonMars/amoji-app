// Secondary bounce for a chest or torso punch. A damped spring on the bust
// bones (not the ribcage, shoulders, or hips): compress with the hit, rebound,
// then still. Soft breast pokes (Mon t765) keep bouncing longer and bigger.
//
// r2026-12-07.383 (J-046) — owner: "please work on the breast bouncing, make it
// bouncing more and secondly, sometimes the breast skeleton bounce to backward
// and stop at the back ward, which is super weird."
//
// Two systems touch the bust:
//   1. the model's authored VRM springBone chain ("Bust", stiffness/dragForce),
//      which produces the passive idle/clip sway; and
//   2. this file, which writes the poke bounce on top of it.
//
// The old poke write was an open-loop `rest × delta` against a rest snapshot
// taken once, never re-taken, with no bound on delta — so a rest captured at a
// displaced pose, or the same rotation re-applied to the tip child, could leave
// the chest outside its rest range with nothing to pull it back. Every number
// now lives in CHEST_SPRING and every write is |offset| <= MAX_SWING_RAD about
// the AUTHORED rest (`joint.reset()`), with a frame-counted rest-return escape
// hatch. All values are radians / seconds unless stated.

import * as THREE from 'three';

/**
 * Every chest-spring tunable. "More" / "less" is one number here, not a code
 * change:
 *   · PEAK_RAD / SOFT_PEAK_RAD — how far the bust swings on a tap (bigger).
 *   · DAMPING / SOFT_DAMPING — how fast it dies (smaller = more visible cycles).
 *   · OMEGA / SOFT_OMEGA — how fast it oscillates (bigger = more of a jiggle).
 *   · MAX_SWING_RAD — the hard, symmetric window around rest. Nothing this
 *     file writes, and nothing the model's own spring holds, may exceed it.
 *   · MAX_HOLD_FRAMES — a bone parked at/outside the window this many frames is
 *     snapped back to the authored rest (the "never stop backward" guarantee).
 *   · NATIVE_STIFFNESS_SCALE / NATIVE_DRAG_SCALE — gentle shaping of the
 *     model-authored bust spring only (more passive bounce while idle).
 */
export const CHEST_SPRING = {
  /** Normal chest/torso tap peak swing, radians (~29°). */
  PEAK_RAD: 0.5,
  /** Soft female breast tap peak swing, radians (~41°). */
  SOFT_PEAK_RAD: 0.72,
  /** Exponential damping rate for a normal tap, 1/s. */
  DAMPING: 2.9,
  /** Exponential damping rate for a soft breast tap, 1/s. */
  SOFT_DAMPING: 1.45,
  /** Angular frequency for a normal tap, rad/s. */
  OMEGA: 11,
  /** Angular frequency for a soft breast tap, rad/s. */
  SOFT_OMEGA: 10.2,
  /** Hard symmetric window around the authored rest, radians (~52°). */
  MAX_SWING_RAD: 0.9,
  /** Frames a bone may sit at/outside the window before it is reset. ~4 s @ 60 fps. */
  MAX_HOLD_FRAMES: 240,
  /** Torso taps are a smaller share of a chest tap. */
  TORSO_SCALE: 0.72,
  /** Tip bone share — kept small so the parent's rotation is not composed twice. */
  TIP_SCALE: 0.4,
  /** Side-to-side shake share of the pitch, so a poke reads as a jiggle. */
  YAW_SHARE: 0.3,
  /** Shaping of the model-authored bust spring (punch/tap bounce only; never hair/skirt). */
  NATIVE_STIFFNESS_SCALE: 0.75,
  NATIVE_DRAG_SCALE: 0.7,
} as const;

/** How long the spring is allowed to move, seconds (default chest/torso). */
export const CHEST_BOUNCE_SEC = 1.15;

/** Soft breast poke: sustained jiggle (Mon t765). */
export const SOFT_CHEST_BOUNCE_SEC = 2.45;

/** Hard symmetric clamp around rest — used by every write in this file. */
export function clampSwing(rad: number): number {
  const max = CHEST_SPRING.MAX_SWING_RAD;
  return rad > max ? max : rad < -max ? -max : rad;
}

/** Pitch offset for a chest poke. Negative first (yield), then rebound. */
export function chestBouncePitch(tSec: number): number {
  if (!(tSec > 0) || tSec >= CHEST_BOUNCE_SEC) return 0;
  const damp = Math.exp(-tSec * CHEST_SPRING.DAMPING);
  const pitch = -CHEST_SPRING.PEAK_RAD * damp * Math.sin(tSec * CHEST_SPRING.OMEGA);
  return pitch === 0 ? 0 : clampSwing(pitch);
}

/**
 * Soft breast spring: bigger amplitude, slower damp, more cycles so the
 * bounce keeps reading after the tiny body recoil has settled.
 */
export function softChestBouncePitch(tSec: number): number {
  if (!(tSec > 0) || tSec >= SOFT_CHEST_BOUNCE_SEC) return 0;
  const damp = Math.exp(-tSec * CHEST_SPRING.SOFT_DAMPING);
  const pitch = -CHEST_SPRING.SOFT_PEAK_RAD * damp * Math.sin(tSec * CHEST_SPRING.SOFT_OMEGA);
  return pitch === 0 ? 0 : clampSwing(pitch);
}

/** Chest and torso punches bounce. Head, arms, and legs stay still. */
export function chestPokeBounce(zone: string, tSec: number, soft = false): number {
  const scale = zone === 'chest' ? 1 : zone === 'torso' ? CHEST_SPRING.TORSO_SCALE : 0;
  if (!scale) return 0;
  if (soft && zone === 'chest') return softChestBouncePitch(tSec) * scale;
  return chestBouncePitch(tSec) * scale;
}

/** Secondary bust bones only — not the chest/upper-chest ribcage. */
export function isBustBoneName(name: string): boolean {
  if (/skirt|hair|tail|coat|ribbon/i.test(name)) return false;
  // `*_end` nodes are leaf markers, not skinned bones — rotating them does
  // nothing useful and used to take a full share of the rotation.
  if (/_end$/i.test(name)) return false;
  return /bust|breast/i.test(name);
}

/**
 * When a rig has no bust bones, approximate bounce on chest / upper-chest
 * (smaller scale so the ribcage does not look broken).
 */
export function isChestFallbackBoneName(name: string): boolean {
  if (/skirt|hair|tail|coat|ribbon|bust|breast/i.test(name)) return false;
  return /upperchest|upper_chest|(^|_)(c_)?chest$/i.test(name);
}

/** Left and right jiggle in opposite directions so a poke reads as a shake. */
export function bustSideSign(name: string): number {
  if (/(^|_)(l|left)(_|$)|_l_bust|leftbust|bust_l/i.test(name)) return 1;
  if (/(^|_)(r|right)(_|$)|_r_bust|rightbust|bust_r/i.test(name)) return -1;
  return 1;
}

/** Tip bones follow with a smaller share so the motion does not compound. */
export function bustBounceScale(name: string): number {
  return /2$/i.test(name) ? CHEST_SPRING.TIP_SCALE : 1;
}

const _restInv = new THREE.Quaternion();
const _delta = new THREE.Quaternion();
const _clamped = new THREE.Quaternion();
const _axis = new THREE.Vector3();

/**
 * Clamp `q` so the rotation from `rest` never exceeds `maxRad` — in either
 * direction (the sign of the swing is preserved). Returns `q` unchanged when it
 * is already inside the window. Pure: safe to unit-test without a renderer.
 */
export function clampAroundRest(
  rest: THREE.Quaternion,
  q: THREE.Quaternion,
  maxRad: number,
  out = new THREE.Quaternion(),
): THREE.Quaternion {
  const limit = Math.abs(maxRad);
  if (limit <= 0) return out.copy(rest);
  _restInv.copy(rest).invert();
  // rest⁻¹·q is the offset this bone carries on top of its authored rest.
  _delta.copy(_restInv).multiply(q);
  const w = Math.min(1, Math.abs(_delta.w));
  const angle = 2 * Math.acos(w);
  if (!(angle > limit)) return out.copy(q);
  if (!(angle > 1e-6)) return out.copy(rest);
  const sign = _delta.w < 0 ? -1 : 1;
  _axis.set(_delta.x * sign, _delta.y * sign, _delta.z * sign);
  if (_axis.lengthSq() < 1e-12) _axis.set(1, 0, 0);
  _axis.normalize();
  _clamped.setFromAxisAngle(_axis, limit);
  return out.copy(rest).multiply(_clamped);
}

interface SpringSettings {
  stiffness?: number;
  dragForce?: number;
}

interface SpringJoint {
  bone: THREE.Object3D;
  reset(): void;
  settings?: SpringSettings;
}

interface BustEntry {
  bone: THREE.Object3D;
  rest: THREE.Quaternion;
  scale: number;
  /** True only for bust/breast bones (the symmetric window applies here). */
  secondary: boolean;
  joint: SpringJoint | null;
}

const _pitchQ = new THREE.Quaternion();
const _yawQ = new THREE.Quaternion();
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);
const _scratch = new THREE.Quaternion();

export class ChestBounce {
  private bones: BustEntry[] | null = null;
  private wasActive = false;
  /** Consecutive active frames; a caller stuck above zero cannot hold forever. */
  private activeFrames = 0;
  /** Frames each bone has spent at/outside the symmetric window. */
  private holdFrames: number[] = [];
  /** Set when the hold guard fired; cleared once the caller passes 0 again. */
  private blockedUntilZero = false;

  /**
   * Drop the cached rest. Call on a character or clip change (the next `apply`
   * re-captures the authored rest and re-seeds the spring tails).
   */
  reset(): void {
    this.bones = null;
    this.wasActive = false;
    this.activeFrames = 0;
    this.holdFrames = [];
    this.blockedUntilZero = false;
  }

  apply(
    root: THREE.Object3D,
    pitch: number,
    joints?: Iterable<SpringJoint> | null,
  ): void {
    if (!this.bones) this.bones = collectBust(root, joints);
    const raw = Number.isFinite(pitch) ? pitch : 0;
    const p = clampSwing(raw);
    const active = Math.abs(p) > 1e-6;
    let wrote = false;

    if (!active) this.blockedUntilZero = false;

    if (active && !this.blockedUntilZero) {
      this.activeFrames += 1;
      // A caller that keeps a non-zero pitch past a full soft window is sick;
      // restore rest rather than park the chest outside its range.
      if (this.activeFrames > CHEST_SPRING.MAX_HOLD_FRAMES) {
        this.blockedUntilZero = true;
        this.restoreAll();
        wrote = true;
      } else {
        for (const entry of this.bones) {
          _pitchQ.setFromAxisAngle(_axisX, p * entry.scale);
          _yawQ.setFromAxisAngle(
            _axisZ,
            p * entry.scale * CHEST_SPRING.YAW_SHARE * bustSideSign(entry.bone.name),
          );
          // Absolute write from the AUTHORED rest — never an accumulation.
          entry.bone.quaternion.copy(entry.rest).multiply(_pitchQ).multiply(_yawQ);
          // Pitching and yawing are two rotations, so the compound angle can
          // exceed the pitch alone. Bound the total deviation, not the inputs.
          if (entry.secondary) {
            clampAroundRest(entry.rest, entry.bone.quaternion, CHEST_SPRING.MAX_SWING_RAD, _scratch);
            entry.bone.quaternion.copy(_scratch);
          }
          entry.bone.updateMatrix();
          entry.bone.updateWorldMatrix(false, true);
        }
        wrote = true;
      }
    } else {
      this.activeFrames = 0;
      if (this.wasActive) {
        this.restoreAll();
        wrote = true;
      }
      // Even when idle, bound whatever the model's own spring has done: a
      // fast clip impulse or a collider trap may not leave a bone past rest.
      if (this.enforceWindow()) wrote = true;
    }

    if (wrote) {
      // The skeleton matrices were baked in vrm.update() before this write.
      root.traverse((node) => {
        const mesh = node as THREE.SkinnedMesh;
        if (mesh.isSkinnedMesh) mesh.skeleton.update();
      });
    }
    if (this.wasActive && !active) {
      // Hand the bones back to the spring simulation at their authored rest.
      for (const entry of this.bones) entry.joint?.reset();
    }
    this.wasActive = active;
  }

  /** Put every tracked bone back on its authored rest. */
  private restoreAll(): void {
    if (!this.bones) return;
    for (const entry of this.bones) {
      entry.bone.quaternion.copy(entry.rest);
      entry.bone.updateMatrix();
      entry.bone.updateWorldMatrix(false, true);
    }
    this.activeFrames = 0;
    this.holdFrames = this.bones.map(() => 0);
  }

  /**
   * Symmetric window guard for the MODEL's spring. Only secondary bust bones
   * are clamped — the chest fallback (a humanoid bone a clip legitimately
   * rotates) is left alone. Returns true when a bone was written.
   */
  private enforceWindow(): boolean {
    if (!this.bones) return false;
    let wrote = false;
    for (let i = 0; i < this.bones.length; i += 1) {
      const entry = this.bones[i];
      if (!entry.secondary) continue;
      const angle = entry.rest.angleTo(entry.bone.quaternion);
      if (angle > CHEST_SPRING.MAX_SWING_RAD + 1e-4) {
        clampAroundRest(entry.rest, entry.bone.quaternion, CHEST_SPRING.MAX_SWING_RAD, _scratch);
        entry.bone.quaternion.copy(_scratch);
        entry.bone.updateMatrix();
        entry.bone.updateWorldMatrix(false, true);
        wrote = true;
        this.holdFrames[i] = (this.holdFrames[i] ?? 0) + 1;
      } else {
        this.holdFrames[i] = 0;
      }
      if ((this.holdFrames[i] ?? 0) > CHEST_SPRING.MAX_HOLD_FRAMES) {
        // Parked: re-seed the spring tail and snap to the authored rest.
        entry.joint?.reset();
        entry.bone.quaternion.copy(entry.rest);
        entry.bone.updateMatrix();
        entry.bone.updateWorldMatrix(false, true);
        wrote = true;
        this.holdFrames[i] = 0;
      }
    }
    return wrote;
  }
}

function collectBust(root: THREE.Object3D, joints?: Iterable<SpringJoint> | null): BustEntry[] {
  const byBone = new Map<THREE.Object3D, SpringJoint>();
  if (joints) {
    for (const joint of joints) byBone.set(joint.bone, joint);
  }
  // A joint's reset() is the only way to read the AUTHORED rest (the live
  // pose may already carry a spring or poke offset). Matrices must be current
  // for reset() to seed its world-space tail correctly.
  root.updateMatrixWorld(true);
  const out: BustEntry[] = [];
  root.traverse((node) => {
    if (!isBustBoneName(node.name)) return;
    const joint = byBone.get(node) ?? null;
    if (joint) joint.reset();
    out.push({
      bone: node,
      rest: node.quaternion.clone(),
      scale: bustBounceScale(node.name),
      secondary: true,
      joint,
    });
  });
  // No bust bones: approximate with chest / upper-chest (Mon t765).
  if (out.length === 0) {
    root.traverse((node) => {
      if (!isChestFallbackBoneName(node.name)) return;
      out.push({
        bone: node,
        rest: node.quaternion.clone(),
        scale: /upper/i.test(node.name) ? 0.55 : 0.4,
        secondary: false,
        joint: byBone.get(node) ?? null,
      });
    });
    return out;
  }
  // More passive bounce while idle/dancing — bust chains only, never hair,
  // skirt or tail. Bounded by the symmetric window above.
  for (const entry of out) {
    const settings = entry.joint?.settings;
    if (!settings) continue;
    if (typeof settings.stiffness === 'number') {
      settings.stiffness *= CHEST_SPRING.NATIVE_STIFFNESS_SCALE;
    }
    if (typeof settings.dragForce === 'number') {
      settings.dragForce *= CHEST_SPRING.NATIVE_DRAG_SCALE;
    }
  }
  return out;
}
