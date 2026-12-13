// Secondary bounce for a chest or torso punch. A damped spring on the bust
// bones (not the ribcage, shoulders, or hips): a quick outward rebound, then
// still. Soft breast pokes (Mon t765) keep bouncing a little longer and bigger.
//
// r2026-12-07.383 (J-046) — owner: "please work on the breast bouncing, make it
// bouncing more and secondly, sometimes the breast skeleton bounce to backward
// and stop at the back ward, which is super weird."
//
// r2026-12-12 (J-098) — owner, for the THIRD report, and he was right that the
// numbers alone were not it: "The breast bouncing too slow and last too long
// time. Please make it shake fast and slow down and stop. Whole process only
// few seconds." The real cause was not the envelope below — it was `collectBust`
// multiplying the rig's authored spring settings IN PLACE on every reset, and
// `resetChestBounce()` runs on every idle/clip change. Each change multiplied
// stiffness by 0.75 and dragForce by 0.7 AGAIN, so after ten idle swaps the
// bust chain was ~0.06× stiffness and ~0.03× drag: nearly undamped, very slow,
// and it never stopped. No poke-envelope value could fix that. The scaling is
// now idempotent (see `authoredSpring`), and the scales push the opposite way
// (stiffer + more drag) so the passive sway is quick and settles. The poke
// envelope is also faster: omega 17 / 16 rad/s and damping 8 / 6.5 1/s, so the
// whole event is 0.74 s normal / 0.98 s soft.
//
// r2026-12-11 (J-094) — owner reversed that tuning: "The breast now bounce too
// slow and too long lasting. The previous one is better. Normally bound very
// fast and stop soon. And should not bounce backwards." J-046 raised the peaks
// and lowered the damping (0.5 / 0.72 rad at 2.9 / 1.45 1/s), which is exactly
// the long tail he now rejects. The pre-J-046 feel is the baseline again —
// peaks 0.38 / 0.58 rad, the frequency he liked (11 / 10.2 rad/s) — with the
// damping pushed past even that version (4.4 / 3.0 vs 3.6 / 1.85 1/s), so it
// settles sooner than the one he called better.
//
// Backwards is now structurally impossible, not merely bounded. The old signal
// was a signed sine, so half of every cycle sat on the negative (backward) side
// of rest and MAX_SWING_RAD only capped how far back it could go. The poke
// signal below is a POSITIVE decaying envelope, PEAK·e^(-λt)·sin²(ωt): it can
// only push outward and return to rest, it never crosses zero. sin² rather than
// a sine clamped at zero is deliberate — max(0, sin) holds the bust dead still
// for half of every period and puts a corner at every crossing (reads as a
// stutter/tick), while sin² has value 0 AND slope 0 at each rest crossing, so
// every lobe is a smooth outward push that eases back. The lobes recur at π/ω,
// which is the cadence at which the old signed signal reached an extreme, so
// the motion still reads as a jiggle rather than one long one-way push.
// MAX_SWING_RAD and the hold guard stay as the safety net for the model's own
// spring and for hostile input.
//
// Two systems touch the bust:
//   1. the model's authored VRM springBone chain ("Bust", stiffness/dragForce),
//      which produces the passive idle/clip sway; and
//   2. this file, which writes the poke bounce on top of it.
//
// During an active poke the write below is absolute (authored rest × pitch ×
// yaw), so it replaces the authored spring's result on the bust bones for that
// frame: the visible poke is entirely this file. The native spring (and the
// NATIVE_* scales) only shapes the idle sway between pokes.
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
 *   · PEAK_RAD / SOFT_PEAK_RAD — the envelope a tap reaches; the visible peak is
 *     55–65 % of it (the envelope has already decayed by the first lobe).
 *   · DAMPING / SOFT_DAMPING — how fast it dies (bigger = settles sooner,
 *     fewer visible lobes; this is the lever the owner feels as "slow").
 *   · OMEGA / SOFT_OMEGA — how fast the lobes recur (bigger = more of a jiggle).
 *   · MAX_SWING_RAD — the hard clamp around rest, in BOTH directions, for the
 *     model's own spring and for hostile input. The poke signal never uses the
 *     backward half.
 *   · MAX_HOLD_FRAMES — a bone parked at/outside the clamp this many frames is
 *     snapped back to the authored rest (the "never stop backward" guarantee).
 *   · NATIVE_STIFFNESS_SCALE / NATIVE_DRAG_SCALE — gentle shaping of the
 *     model-authored bust spring only (idle sway; more passive bounce).
 */
export const CHEST_SPRING = {
  /** Normal chest/torso tap envelope, radians (~29°). */
  PEAK_RAD: 0.5,
  /**
   * Soft female breast tap envelope, radians (~57°).
   *
   * J-103 (owner 2026-12-13): 「The Brest bounds too little now. Cannot mention
   * it. Make it bound bigger.」 J-098 had pulled the envelope down to 0.62 while
   * making it FAST — the speed he asked for, but the visible peak (55–65 % of
   * the envelope at the first lobe) fell to ~0.35 rad, which reads as barely
   * moving. The speed is the part he liked, so the frequency keeps the J-098
   * character and only the AMPLITUDE goes back up.
   */
  SOFT_PEAK_RAD: 1.0,
  /**
   * Exponential damping rate for a normal tap, 1/s. J-098 raised this from 3.6
   * (pre-J-046) → 4.4 → 8: the envelope is gone in about half a second, which
   * is the "shake fast then stop" he asked for. J-103 relaxed it slightly (7) so
   * the bigger peak survives its first lobe instead of being damped away.
   */
  DAMPING: 7,
  /** Exponential damping rate for a soft breast tap, 1/s (J-103: 6.5 → 5.2). */
  SOFT_DAMPING: 5.2,
  /** Angular frequency for a normal tap, rad/s — J-098 11 → 17, J-103 15. */
  OMEGA: 15,
  /** Angular frequency for a soft breast tap, rad/s — J-098 10.2 → 16, J-103 13.5. */
  SOFT_OMEGA: 13.5,
  /** Hard clamp around the authored rest, both directions, radians (~52°). Safety net only. */
  MAX_SWING_RAD: 0.9,
  /** Frames a bone may sit at/outside the clamp before it is reset. ~4 s @ 60 fps. */
  MAX_HOLD_FRAMES: 240,
  /** Torso taps are a smaller share of a chest tap. */
  TORSO_SCALE: 0.72,
  /** Tip bone share — kept small so the parent's rotation is not composed twice. */
  TIP_SCALE: 0.4,
  /** Side-to-side shake share of the pitch, so a poke reads as a jiggle. */
  YAW_SHARE: 0.3,
  /**
   * Shaping of the model-authored bust spring (idle sway between pokes; never
   * hair/skirt). J-098 flipped these ABOVE 1 on purpose: stiffer answers faster
   * and more drag stops sooner, which is "shake fast and slow down and stop".
   * The old 0.75 / 0.7 made the chain softer and less damped — the slow, long
   * wobble he kept reporting.
   */
  NATIVE_STIFFNESS_SCALE: 1.25,
  NATIVE_DRAG_SCALE: 1.45,
} as const;

/**
 * How long the normal poke is allowed to move, seconds. 4π/15 (J-103) is two
 * full sin² periods: the window closes on a zero of the signal, so the bust is
 * already back at rest when it ends and the cutoff cannot snap.
 */
export const CHEST_BOUNCE_SEC = 0.8378;

/**
 * Soft breast poke, seconds. 5π/13.5 (J-103) — one lobe more than a normal tap
 * and still closing exactly at rest, just over a second.
 */
export const SOFT_CHEST_BOUNCE_SEC = 1.1636;

/**
 * Hard clamp around rest, both directions — the safety net for hostile input
 * and the model's own passive spring. The poke signal is forward-only, so it
 * never uses the negative half.
 */
export function clampSwing(rad: number): number {
  const max = CHEST_SPRING.MAX_SWING_RAD;
  return rad > max ? max : rad < -max ? -max : rad;
}

/**
 * Pitch offset for a chest poke. Forward-only: a positive decaying envelope.
 *
 * `sin²` gives repeated outward lobes that always return to rest and never
 * cross it, so the bust cannot swing backwards past rest. It still reads as a
 * jiggle because the envelope pushes outward again for 3 lobes (normal) / 4
 * (soft) at the old extreme-to-extreme cadence, and the per-side yaw below
 * makes left/right answer in opposite directions.
 */
export function chestBouncePitch(tSec: number): number {
  if (!(tSec > 0) || tSec >= CHEST_BOUNCE_SEC) return 0;
  const damp = Math.exp(-tSec * CHEST_SPRING.DAMPING);
  const s = Math.sin(tSec * CHEST_SPRING.OMEGA);
  const pitch = CHEST_SPRING.PEAK_RAD * damp * s * s;
  return pitch === 0 ? 0 : clampSwing(pitch);
}

/**
 * Soft breast spring: more amplitude and one more lobe than a normal tap, but
 * still forward-only (`sin²`) and damped to be imperceptible by ~1.18 s instead
 * of the old 2.45 s tail.
 */
export function softChestBouncePitch(tSec: number): number {
  if (!(tSec > 0) || tSec >= SOFT_CHEST_BOUNCE_SEC) return 0;
  const damp = Math.exp(-tSec * CHEST_SPRING.SOFT_DAMPING);
  const s = Math.sin(tSec * CHEST_SPRING.SOFT_OMEGA);
  const pitch = CHEST_SPRING.SOFT_PEAK_RAD * damp * s * s;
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
  /** True only for bust/breast bones (the rest clamp applies here). */
  secondary: boolean;
  joint: SpringJoint | null;
}

const _pitchQ = new THREE.Quaternion();const _yawQ = new THREE.Quaternion();
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);
const _scratch = new THREE.Quaternion();

export class ChestBounce {
  private bones: BustEntry[] | null = null;
  private wasActive = false;
  /** Consecutive active frames; a caller stuck above zero cannot hold forever. */
  private activeFrames = 0;
  /** Frames each bone has spent at/outside the rest clamp. */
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
    // Forward-only write: a negative caller input is pinned to rest, never
    // allowed to swing the bust backward. The clamp still caps a hostile
    // positive impulse.
    const p = Math.max(0, clampSwing(raw));
    const active = p > 1e-6;
    let wrote = false;

    if (!active) this.blockedUntilZero = false;

    if (active && !this.blockedUntilZero) {
      this.activeFrames += 1;
      // A caller that keeps a non-zero pitch past the hold budget is sick;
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
   * Rest clamp for the MODEL's spring. Only secondary bust bones are clamped —
   * the chest fallback (a humanoid bone a clip legitimately rotates) is left
   * alone. Returns true when a bone was written.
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

/**
 * J-098: the rig's AUTHORED spring settings, captured the first time a joint is
 * seen. `collectBust` runs again after every reset (i.e. every idle/clip
 * change), so scaling the live values in place compounded them — the bust chain
 * got softer and less damped on every pose change until it wobbled slowly and
 * never stopped. Keyed by the joint object, which outlives the reset.
 */
const authoredSpring = new WeakMap<SpringJoint, { stiffness?: number; dragForce?: number }>();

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
  // skirt or tail. Bounded by the rest clamp above.
  //
  // J-098: this used to multiply the LIVE settings in place, and collectBust()
  // runs again on every ChestBounce.reset() — which CompanionCanvas calls on
  // every idle/clip change. So each change multiplied again (0.75^n stiffness,
  // 0.7^n drag): after ten idle swaps the bust chain was ~6 % stiffness and
  // ~3 % drag, i.e. nearly undamped and very slow, and it never settled. That
  // is the "too slow / lasts too long" the owner kept reporting no matter what
  // the poke envelope did. Scale ONCE from the authored values, remembered per
  // joint, so repeated collection is idempotent.
  for (const entry of out) {
    const joint = entry.joint;
    const settings = joint?.settings;
    if (!joint || !settings) continue;
    let authored = authoredSpring.get(joint);
    if (!authored) {
      authored = { stiffness: settings.stiffness, dragForce: settings.dragForce };
      authoredSpring.set(joint, authored);
    }
    if (typeof authored.stiffness === 'number') {
      settings.stiffness = authored.stiffness * CHEST_SPRING.NATIVE_STIFFNESS_SCALE;
    }
    if (typeof authored.dragForce === 'number') {
      settings.dragForce = authored.dragForce * CHEST_SPRING.NATIVE_DRAG_SCALE;
    }
  }
  return out;
}
