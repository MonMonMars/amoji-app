// Planted feet. Idle and other non-locomotion clips bend the knees while the
// hips stay at standing height, so both soles hover (and a hip sway drags
// them sideways). Unless a walk or jump clip is playing, the hips stay at
// their rest pose and both ankles are solved onto one shared ground height
// — the lower rest contact — so neither foot floats or slides.

import * as THREE from 'three';
import { makePokeAxes, worldAxisDelta, type PokeAxes } from './frame-axes';

/** Clips that are allowed to lift and step. Everything else stays planted. */
const LOCOMOTION_CLIP_IDS = new Set([
  'Jump',
  'Walk',
  'Jog',
  'Run',
  // Shapeweld Catwalk_Idle (#134, C196) is an in-place catwalk *walk* loop that
  // lives in the idle library. Idle rows are pinned to the rig rest pose and
  // ankle-solved to one ground point unless they are listed here, which
  // flattened the entire stride.
  'lib_C196',
]);

/**
 * Idle-rail martial forms (Rokoko tai chi / kata) — hips and legs must follow
 * the VRMA or the body only twitches the arms then plant-feet locks the pose.
 */
const MARTIAL_FLOW_CLIP_IDS = new Set([
  'lib_C120', // Rokoko martial kata
  'lib_C121', // Rokoko tai chi (demo-phase PH + idle rail #29)
]);

/**
 * Dance / music-listen performances with authored hip+leg keys.
 * Planting would freeze the legs so the body cannot move with the beat.
 */
const DANCE_LEG_CLIP_IDS = new Set([
  'Dance',
  'lib_C03',
  'lib_C09',
  'lib_C60',
  'lib_C61',
  'lib_C62',
  'lib_C110',
  'lib_C111',
  'lib_C112',
  'lib_C113',
  'lib_C114',
  'lib_C118',
  'lib_C119',
  'lib_C124',
  'lib_C125',
  'lib_C126',
  'lib_C127',
  // Rokoko perform bodies (owner 2026-12-01: "body and legs shaking" on the
  // music / song button). These three key hips + both legs deliberately
  // (HypeMan / DJ / DJ02 are the sing + disco bodies picked by
  // performance-motion), but they were missing here, so:
  //   * load-time `pinPlantedClipTracks` froze their hip/leg tracks, and
  //   * every frame `plantFeet(true)` copied the captured rest hips back over
  //     the mixer and re-solved both ankles while `unblendLegs()` re-fixed the
  //     thighs — two writers on the same bones at frame rate = the shake.
  'lib_C116',
  'lib_C117',
  'lib_C128',
  // Shapeweld genre bodies (r2026-12-02.355) — picked by performance-motion
  // (Samba / WaveDance / Uprock / Breakdance). All four are authored as
  // full-body dance with hip + both leg keys, so pinning them to the captured
  // standing rest would freeze the floorwork into arm-only flailing. Uprock
  // and Breakdance genuinely leave the ground, so planting is wrong there even
  // in principle. C160 ShapeweldBashful is deliberately NOT here: it is a
  // quiet bashful stand (catalogue `planted: true`) and keeps both soles down.
  'lib_C156',
  'lib_C157',
  'lib_C158',
  'lib_C159',
  // Rokoko dance B-sides (r2026-12-02.361). C144 is a SITTING club dance: her
  // feet are not on the floor, so it must FREE hips/legs as well —
  // pinPlantedClipTracks would snap her back onto the standing rest pose.
  'lib_C115',
  'lib_C129',
  'lib_C144',
  'lib_C145',
  // Owner picks 2026-12-05. C197 ClubDancer04Back is a standing club dance
  // (hips median 0.7448 vs 0.7956 rest, knees dip to 0.6624) and C198 is the
  // Quaternius UAL1 Dance_Loop (median 0.7711). Both are authored full-body
  // dances, so the mixer must own hips+legs or the legs freeze into arm sway.
  'lib_C197',
  'lib_C198',
]);

/**
 * Locomotion / jump library clips (KayKit batch 2026-12-02). Their authored
 * motion lives on the hips (step bob, dash travel, take-off arc), so planting
 * would nail her to one spot and, for the jumps, cancel the airborne frames
 * entirely. Measured on the shipped VRMAs before wiring: Run hips bob 6 cm and
 * Walk 3 cm, DashFront carries 9 cm of forward hip travel with no vertical,
 * Hop rises 23 cm and Jump 33 cm. Sitting / rolling / lunging poses are
 * deliberately NOT here — see DEFERRED_DANCE_VRMA.md.
 */
const FREE_STEP_CLIP_IDS = new Set([
  'lib_C130', // KayKit jump
  'lib_C131', // KayKit hop
  'lib_C132', // KayKit run
  'lib_C133', // KayKit dash front
  'lib_C139', // KayKit walk
]);

/**
 * Rocketbox standing idles whose feet genuinely leave the floor. Measured on the
 * shipped VRMA through the production path (hips rebase + clip factory, sampled
 * every 0.1 s): 22 of the 24 keep the ankle within 0.0–7.3 cm of its rest height,
 * i.e. a weight shift that planting (one shared ground contact) should pin rather
 * than let slide. These two lift the sole 15.3 cm and 25.4 cm — a real step — so
 * the mixer must own their hips+legs; pinning them would freeze the step into a
 * statue, exactly the Shapeweld catwalk failure.
 */
const ROCKETBOX_STEP_CLIP_IDS = new Set([
  'lib_C188', // f_idle_neutral_07 — ankle lift 25.4 cm, foot travel 0.95 m
  'lib_C191', // m_idle_neutral_08 — ankle lift 15.3 cm, foot travel 0.72 m
]);

/** True when the mixer should own hips/legs (locomotion or dance-with-music). */
export function clipFreesFeet(clipId: string | null | undefined): boolean {
  if (!clipId) return false;
  return (
    LOCOMOTION_CLIP_IDS.has(clipId)
    || DANCE_LEG_CLIP_IDS.has(clipId)
    || MARTIAL_FLOW_CLIP_IDS.has(clipId)
    || FREE_STEP_CLIP_IDS.has(clipId)
    || ROCKETBOX_STEP_CLIP_IDS.has(clipId)
  );
}

/**
 * Idle-rail martial forms (Rokoko kata / tai chi). Exported so the chat pose
 * preview can label the groups honestly: C121 is a martial form, NOT a dance,
 * and must never be listed under a dance heading.
 */
export function isMartialFlowClip(clipId: string | null | undefined): boolean {
  return !!clipId && MARTIAL_FLOW_CLIP_IDS.has(clipId);
}

/** Dance / music clips that must keep leg motion for beat matching. */
export function clipDrivesDanceLegs(clipId: string | null | undefined): boolean {
  return !!clipId && DANCE_LEG_CLIP_IDS.has(clipId);
}

/**
 * Seated performances. The authored hips height IS the performance: C144 is a
 * club dancer sitting on a chair, and her hips median sits at ~60% of standing
 * height with both soles on the floor.
 *
 * `rebaseClipHips` re-anchors every freed clip's median hips Y onto OUR
 * standing rest height (so foreign-rig clips do not drop her at first talk).
 * For a seated clip that is a +0.32 m lift, and the feet come with it: measured
 * on seed-san, as-shipped C144 played with soles at 0.38 m against a 0.076 m
 * rest contact — visibly hovering over an invisible chair. These clips keep
 * their authored hips Y (the horizontal clamp and the knee-deep floor guard
 * still apply); every standing clip keeps the standing re-anchor.
 */
const SEATED_PERF_CLIP_IDS = new Set([
  'lib_C144', // Rokoko ClubDancer03Sitting
]);

/** True when load-time hip rebasing must NOT lift the clip onto standing rest. */
export function clipKeepsAuthoredHipsY(clipId: string | null | undefined): boolean {
  return !!clipId && SEATED_PERF_CLIP_IDS.has(clipId);
}

/** One ground contact for both soles: the lower of the two rest heights. */
export function sharedGroundY(leftY: number, rightY: number): number {
  return Math.min(leftY, rightY);
}

export function boneNameFromTrack(trackName: string): string | null {
  const suffix = trackName.endsWith('.quaternion')
    ? '.quaternion'
    : trackName.endsWith('.position')
      ? '.position'
      : null;
  if (!suffix) return null;
  const path = trackName.slice(0, -suffix.length);
  if (path.includes('[') && path.endsWith(']')) {
    return path.slice(path.lastIndexOf('[') + 1, -1);
  }
  const dot = path.lastIndexOf('.');
  return dot >= 0 ? path.slice(dot + 1) : path;
}

export interface PlantRest {
  q: THREE.Quaternion;
  p: THREE.Vector3;
}

/**
 * Freeze hips + leg tracks on a non-locomotion clip so the mixer cannot
 * lift or slide the feet. Upper-body tracks are left untouched. Walk/jump
 * clips must not be passed here.
 */
export function pinPlantedClipTracks(
  clip: THREE.AnimationClip,
  rest: ReadonlyMap<string, PlantRest>,
): void {
  for (const track of clip.tracks) {
    const bone = boneNameFromTrack(track.name);
    if (!bone) continue;
    const spec = rest.get(bone);
    if (!spec) continue;
    const v = track.values;
    if (track.name.endsWith('.quaternion')) {
      for (let i = 0; i + 3 < v.length; i += 4) {
        v[i] = spec.q.x;
        v[i + 1] = spec.q.y;
        v[i + 2] = spec.q.z;
        v[i + 3] = spec.q.w;
      }
    } else if (track.name.endsWith('.position')) {
      for (let i = 0; i + 2 < v.length; i += 3) {
        v[i] = spec.p.x;
        v[i + 1] = spec.p.y;
        v[i + 2] = spec.p.z;
      }
    }
  }
}

const PLANT_BONE_NAMES = [
  'hips',
  'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'leftToes',
  'rightUpperLeg', 'rightLowerLeg', 'rightFoot', 'rightToes',
] as const;

export function collectPlantRest(
  getBone: (name: string) => THREE.Object3D | null,
): Map<string, PlantRest> {
  const out = new Map<string, PlantRest>();
  for (const name of PLANT_BONE_NAMES) {
    const node = getBone(name);
    if (!node) continue;
    out.set(node.name, { q: node.quaternion.clone(), p: node.position.clone() });
  }
  return out;
}

interface LegPlant {
  upper: THREE.Object3D;
  lower: THREE.Object3D;
  foot: THREE.Object3D;
  toes: THREE.Object3D | null;
  upperPos: THREE.Vector3;
  lowerPos: THREE.Vector3;
  footPos: THREE.Vector3;
  /** ankle at rest, in the inner node's local space, already snapped to the shared ground */
  ankleLocal: THREE.Vector3;
  footInInner: THREE.Quaternion;
  toesLocal: THREE.Quaternion | null;
}

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _kneeT = new THREE.Vector3();
const _have = new THREE.Vector3();
const _want = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _pw = new THREE.Quaternion();
const _delta = new THREE.Quaternion();
const _iq = new THREE.Quaternion();
const _fwd = new THREE.Vector3();
const _targetL = new THREE.Vector3();
const _targetR = new THREE.Vector3();
const _hipW = new THREE.Vector3();
/** Her body frame — supplied by the avatar, measured from its shoulder line. */
const _fallbackAxes = makePokeAxes();

/** Hip lean for a punch. Soles stay on the captured contact. */
export interface PlantLean {
  /** Rotation about HER right axis. + tips the hips along her forward axis. */
  pitch: number;
  /** Rotation about HER forward axis. + tips the hips along her right axis. */
  roll: number;
  /** Slide along HER right axis. */
  shiftX: number;
  /** Slide along HER forward axis. */
  shiftZ: number;
}

function aimBoneAt(bone: THREE.Object3D, child: THREE.Object3D, targetWorld: THREE.Vector3): void {
  bone.updateMatrixWorld(true);
  bone.getWorldPosition(_vA);
  child.getWorldPosition(_vB);
  _have.copy(_vB).sub(_vA);
  _want.copy(targetWorld).sub(_vA);
  if (_have.lengthSq() < 1e-12 || _want.lengthSq() < 1e-12) return;
  _have.normalize();
  _want.normalize();
  if (_have.dot(_want) > 0.999999) return;
  _delta.setFromUnitVectors(_have, _want);
  const parent = bone.parent;
  if (parent) {
    parent.getWorldQuaternion(_pw);
    _q.copy(_pw).invert().multiply(_delta).multiply(_pw);
    bone.quaternion.premultiply(_q);
  } else {
    bone.quaternion.premultiply(_delta);
  }
  bone.updateMatrixWorld(true);
}

function solveLeg(
  upper: THREE.Object3D,
  lower: THREE.Object3D,
  foot: THREE.Object3D,
  target: THREE.Vector3,
  forward: THREE.Vector3,
): void {
  upper.updateMatrixWorld(true);
  const hip = upper.getWorldPosition(_vA);
  const knee = lower.getWorldPosition(_vB);
  const ankle = foot.getWorldPosition(_vC);
  const len1 = hip.distanceTo(knee);
  const len2 = knee.distanceTo(ankle);
  if (len1 < 1e-5 || len2 < 1e-5) return;
  const raw = hip.distanceTo(target);
  const dist = Math.min(Math.max(raw, Math.abs(len1 - len2) + 1e-4), len1 + len2 - 1e-4);
  _dir.copy(target).sub(hip);
  if (_dir.lengthSq() < 1e-12) return;
  _dir.normalize();

  _pole.copy(knee).sub(hip);
  const along = _dir.dot(_pole);
  _pole.addScaledVector(_dir, -along);
  if (_pole.lengthSq() < 1e-8) {
    _pole.copy(forward);
    _pole.addScaledVector(_dir, -_pole.dot(_dir));
    if (_pole.lengthSq() < 1e-8) _pole.set(1, 0, 0);
  }
  _pole.normalize();

  const cosHip = THREE.MathUtils.clamp(
    (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist),
    -1,
    1,
  );
  const sinHip = Math.sqrt(Math.max(0, 1 - cosHip * cosHip));
  _kneeT.copy(hip).addScaledVector(_dir, cosHip * len1).addScaledVector(_pole, sinHip * len1);
  aimBoneAt(upper, lower, _kneeT);
  aimBoneAt(lower, foot, target);
}

function restoreFoot(inner: THREE.Object3D, leg: LegPlant): void {
  inner.getWorldQuaternion(_iq);
  _delta.copy(_iq).multiply(leg.footInInner);
  const parent = leg.foot.parent;
  if (parent) {
    parent.updateMatrixWorld(true);
    parent.getWorldQuaternion(_pw);
    leg.foot.quaternion.copy(_pw).invert().multiply(_delta);
  }
  if (leg.toes && leg.toesLocal) leg.toes.quaternion.copy(leg.toesLocal);
}



/** Cos-space floor along side-outward. Below = thigh adducted into the body. */
export const THIGH_MIN_OUTWARD = 0.06;
/**
 * Ceiling for the measured floor. ~9.2° out from vertical still reads as a
 * natural stance, so the clamp never asks for more than that.
 */
export const THIGH_MAX_OUTWARD = 0.16;
/** Thigh length the base floor was tuned against (metres). */
export const THIGH_REF_LEN = 0.36;
/** Only unblend when the thigh roughly hangs (dir.y below this). */
export const THIGH_GATE_Y = -0.2;

/**
 * Outward floor for one rig, from its own thigh length.
 *
 * THIGH_MIN_OUTWARD is a DIRECTION COSINE, so the notch it buys is an ANGLE
 * times the thigh length. One constant therefore means a different stance on
 * every cast: 0.06 opens ~21 mm on the 0.353 m thigh it was tuned against, but
 * only ~8 mm on char 27's 0.134 m thigh (still reads as fused) and ~32 mm on
 * char 3's 0.527 m thigh (already open enough, so nothing is gained there).
 * That mismatch is why the correction looked right on average-height cast and
 * thin on the short-legged ones.
 *
 * Scale by length so every rig gets a comparable ABSOLUTE notch. Only an
 * under-provisioned rig is raised: for a thigh at or above THIGH_REF_LEN the
 * floor stays exactly the tuned base, so cast that already reads correctly is
 * untouched, and THIGH_MAX_OUTWARD bounds the ask on chibi rigs.
 */
export function thighFloorFor(thighLen: number): number {
  if (!Number.isFinite(thighLen) || thighLen <= 1e-4) return THIGH_MIN_OUTWARD;
  const scaled = THIGH_MIN_OUTWARD * (THIGH_REF_LEN / thighLen);
  if (scaled <= THIGH_MIN_OUTWARD) return THIGH_MIN_OUTWARD;
  return scaled >= THIGH_MAX_OUTWARD ? THIGH_MAX_OUTWARD : scaled;
}

const _thA = new THREE.Vector3();
const _thB = new THREE.Vector3();
const _thD = new THREE.Vector3();
const _thLP = new THREE.Vector3();
const _thRP = new THREE.Vector3();
const _thOut = new THREE.Vector3();
const _thFix = new THREE.Vector3();
const _thQF = new THREE.Quaternion();
const _thQP = new THREE.Quaternion();
const _thQW = new THREE.Quaternion();

/**
 * Side-outward component of a thigh direction.
 * hipLine = leftUpper -> rightUpper; sideOut points away from the midline.
 */
export function thighOutwardComponent(
  thighDir: THREE.Vector3,
  leftUpperPos: THREE.Vector3,
  rightUpperPos: THREE.Vector3,
  left: boolean,
): number {
  _thOut.subVectors(rightUpperPos, leftUpperPos);
  if (_thOut.lengthSq() < 1e-10) return 0;
  _thOut.normalize();
  if (left) _thOut.negate();
  return thighDir.dot(_thOut);
}

/**
 * Floor a hanging upper-leg's outward swing so the thigh cannot fold into
 * the pelvis/torso (Mon: blended legs and body). Raised/folded legs
 * (dir.y >= THIGH_GATE_Y) keep full freedom. Mirror of shoulder adduction
 * clamp, but side-aware so left and right both open away from midline.
 *
 * `minOutward` is the outward floor; pass thighFloorFor(thighLen) so the
 * notch scales with the rig instead of shrinking on short legs.
 */
export function clampThighAdduction(
  upper: THREE.Object3D,
  lower: THREE.Object3D,
  leftUpper: THREE.Object3D,
  rightUpper: THREE.Object3D,
  left: boolean,
  minOutward: number = THIGH_MIN_OUTWARD,
): boolean {
  const a = upper.getWorldPosition(_thA);
  const b = lower.getWorldPosition(_thB);
  const d = _thD.subVectors(b, a);
  if (d.lengthSq() < 1e-10) return false;
  d.normalize();
  if (d.y >= THIGH_GATE_Y) return false;
  const lp = leftUpper.getWorldPosition(_thLP);
  const rp = rightUpper.getWorldPosition(_thRP);
  const outD = thighOutwardComponent(d, lp, rp, left);
  if (outD >= minOutward) return false;
  _thOut.subVectors(rp, lp);
  if (_thOut.lengthSq() < 1e-10) return false;
  _thOut.normalize();
  if (left) _thOut.negate();
  const dFix = _thFix.copy(d).addScaledVector(_thOut, minOutward - outD).normalize();
  _thQF.setFromUnitVectors(d, dFix);
  if (!upper.parent) return false;
  const parentW = upper.parent.getWorldQuaternion(_thQP);
  const world = upper.getWorldQuaternion(_thQW);
  // W' = qFix * W  =>  local = parentW^-1 * qFix * W
  upper.quaternion.copy(parentW.invert()).multiply(_thQF).multiply(world);
  return true;
}

/** Unblend both thighs when hanging into the body. Returns sides fixed. */
export function applyThighUnblend(
  getBone: (name: string) => THREE.Object3D | null,
): number {
  const lu = getBone('leftUpperLeg');
  const ru = getBone('rightUpperLeg');
  const ll = getBone('leftLowerLeg');
  const rl = getBone('rightLowerLeg');
  if (!lu || !ru || !ll || !rl) return 0;
  // Scale the floor by this rig's own thigh length (see thighFloorFor).
  const floor = thighFloorFor(lu.getWorldPosition(_thA).distanceTo(ll.getWorldPosition(_thB)));
  let n = 0;
  if (clampThighAdduction(lu, ll, lu, ru, true, floor)) n += 1;
  if (clampThighAdduction(ru, rl, lu, ru, false, floor)) n += 1;
  return n;
}

export class FootPlanter {
  private inner: THREE.Object3D | null = null;
  private hips: THREE.Object3D | null = null;
  private hipsPos = new THREE.Vector3();
  private hipsQuat = new THREE.Quaternion();
  private left: LegPlant | null = null;
  private right: LegPlant | null = null;
  ready = false;

  capture(inner: THREE.Object3D, getBone: (name: string) => THREE.Object3D | null): void {
    this.inner = inner;
    const hips = getBone('hips');
    if (!hips) {
      this.ready = false;
      return;
    }
    inner.updateMatrixWorld(true);
    this.hips = hips;
    this.hipsPos.copy(hips.position);
    this.hipsQuat.copy(hips.quaternion);
    this.left = this.captureLeg(inner, getBone, 'left');
    this.right = this.captureLeg(inner, getBone, 'right');
    if (this.left && this.right) {
      const y = sharedGroundY(this.left.ankleLocal.y, this.right.ankleLocal.y);
      this.left.ankleLocal.y = y;
      this.right.ankleLocal.y = y;
    }
    this.ready = true;
  }

  private captureLeg(
    inner: THREE.Object3D,
    getBone: (name: string) => THREE.Object3D | null,
    side: 'left' | 'right',
  ): LegPlant | null {
    const upper = getBone(`${side}UpperLeg`);
    const lower = getBone(`${side}LowerLeg`);
    const foot = getBone(`${side}Foot`);
    if (!upper || !lower || !foot) return null;
    const toes = getBone(`${side}Toes`);
    inner.getWorldQuaternion(_iq);
    foot.getWorldQuaternion(_delta);
    const ankleLocal = foot.getWorldPosition(_vA).clone();
    inner.worldToLocal(ankleLocal);
    return {
      upper,
      lower,
      foot,
      toes,
      upperPos: upper.position.clone(),
      lowerPos: lower.position.clone(),
      footPos: foot.position.clone(),
      ankleLocal,
      footInInner: _iq.clone().invert().multiply(_delta),
      toesLocal: toes ? toes.quaternion.clone() : null,
    };
  }

  /**
   * Restore captured hips pose without foot IK. Use when poke lean must
   * clear during an idle A→B glide (full plantFeet would fight the mixer).
   */
  clearLean(): void {
    if (!this.ready || !this.hips) return;
    this.hips.position.copy(this.hipsPos);
    this.hips.quaternion.copy(this.hipsQuat);
  }

  /**
   * Put both ankles on the shared ground contact. A punch lean may pitch
   * and slide the hips; the soles stay on the captured point. No-op when
   * not captured.
   */
  apply(lean?: PlantLean, axes: PokeAxes = _fallbackAxes): void {
    if (!this.ready || !this.inner || !this.hips) return;
    const inner = this.inner;
    const hips = this.hips;
    hips.position.copy(this.hipsPos);
    hips.quaternion.copy(this.hipsQuat);
    if (lean && (lean.shiftX || lean.shiftZ)) {
      hips.updateMatrixWorld(true);
      hips.getWorldPosition(_hipW);
      // Shift along HER axes (her right / her forward), not world X/Z: a
      // world-X slide pushes her sideways on screen only while she faces +Z.
      _hipW.x += axes.right.x * lean.shiftX + axes.forward.x * lean.shiftZ;
      _hipW.z += axes.right.z * lean.shiftX + axes.forward.z * lean.shiftZ;
      if (hips.parent) {
        hips.parent.worldToLocal(_hipW);
        hips.position.copy(_hipW);
      }
    }
    if (lean && (lean.pitch || lean.roll)) {
      // About HER axes, conjugated into the hips' parent frame. A local euler
      // rolls/pitches the hips the OPPOSITE way on a rig whose normalized
      // frame is yawed 180° (a01-shino), and a world-axis euler is only right
      // while she faces world +Z. See lib/vrm/frame-axes.ts.
      hips.parent?.getWorldQuaternion(_pw);
      const delta = worldAxisDelta(
        hips.parent ? _pw : null,
        axes,
        lean.pitch,
        0,
        lean.roll,
        _q,
      );
      hips.quaternion.copy(delta).multiply(this.hipsQuat);
    }
    const legs = [this.left, this.right];
    for (const leg of legs) {
      if (!leg) continue;
      leg.upper.position.copy(leg.upperPos);
      leg.lower.position.copy(leg.lowerPos);
      leg.foot.position.copy(leg.footPos);
    }
    inner.updateMatrixWorld(true);
    inner.getWorldQuaternion(_iq);
    _fwd.set(0, 0, 1).applyQuaternion(_iq);
    const targetL = this.left ? inner.localToWorld(_targetL.copy(this.left.ankleLocal)) : null;
    const targetR = this.right ? inner.localToWorld(_targetR.copy(this.right.ankleLocal)) : null;
    if (targetL && targetR) {
      const y = sharedGroundY(targetL.y, targetR.y);
      targetL.y = y;
      targetR.y = y;
    }
    const solve = () => {
      if (this.left && targetL) solveLeg(this.left.upper, this.left.lower, this.left.foot, targetL, _fwd);
      if (this.right && targetR) solveLeg(this.right.upper, this.right.lower, this.right.foot, targetR, _fwd);
    };
    solve();
    // If a straight leg still cannot reach the shared floor, drop the hips
    // (world up only) and solve again so the other foot bends instead of hovering.
    let excess = 0;
    const measure = (leg: LegPlant | null, target: THREE.Vector3 | null) => {
      if (!leg || !target) return;
      const hip = leg.upper.getWorldPosition(_hipW);
      const knee = leg.lower.getWorldPosition(_vB);
      const ankle = leg.foot.getWorldPosition(_vC);
      const horiz = Math.hypot(target.x - hip.x, target.z - hip.z);
      const reach = hip.distanceTo(knee) + knee.distanceTo(ankle);
      if (horiz < reach - 1e-3 && ankle.y > target.y + 0.003) {
        excess = Math.max(excess, ankle.y - target.y);
      }
    };
    measure(this.left, targetL);
    measure(this.right, targetR);
    if (excess > 0) {
      hips.getWorldPosition(_hipW);
      _hipW.y -= Math.min(excess, 0.25);
      hips.parent?.worldToLocal(_hipW);
      hips.position.copy(_hipW);
      hips.updateMatrixWorld(true);
      solve();
    }
    if (this.left) restoreFoot(inner, this.left);
    if (this.right) restoreFoot(inner, this.right);
  }
}
