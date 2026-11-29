/**
 * FRONT/BACK/SIDE POKE CONVENTION (owner 2026-11-26, redefined 2026-11-29)
 *
 *   "the side poke move is now in the correct blend direction, but at the same
 *    time you have flipped the front and back poke move direction, please
 *    reverse only the front and back direction."
 *
 *   "the side 45 degree poke move is good, but the front and back poke is
 *    reversed, and the side poke become blended to front or back, side poke
 *    should blend to the other side"
 *
 * The sign has been flipped back and forth several times, so this file pins the
 * whole chain numerically instead of a "looks right" number:
 *
 *   camera                 +Z, looking −Z            (CompanionCanvas.applyCamera, theta = 0)
 *   character-forward      +Z  → TOWARD the camera   (lib/vrm/avatar.ts calibrateFacing)
 *   classifyPoke.impulse   punch TRAVEL vector       (front hit travels −Z → −1)
 *   spinePitch > 0         chest +Z (toward camera)  (measured below on seed-san.vrm)
 *   spinePitch < 0         chest −Z (away from camera)
 *
 * RIG FRAME — why the sign kept "reversing" itself:
 *   the WORLD frame above is rig-independent, the BONE frame is not. The
 *   default cast rig (a01-shino) ships a normalized rig yawed 180° (local
 *   X = −worldX), so a raw local euler tipped the torso the other way. The
 *   additive channels are applied about world axes now (V1Avatar, see the
 *   "rig frame" describe below for the invariant that pins it).
 *
 * Desired behaviour:
 *   FRONT poke → she leans BACK, away from the camera  → spinePitch < 0
 *   BACK  poke → she leans FORWARD, toward the camera  → spinePitch > 0
 *   SIDE  poke → she leans to the OTHER side, no pitch → roll only
 *
 * `axialRecoilFall()` / `lateralPokeFall()` in lib/poke-hit.ts are the single
 * places that decide it; CompanionCanvas is their only call site. This test
 * drives the live canvas path end to end and measures the actual VRM skeleton,
 * so a hand-flip of either layer fails here.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin } from '@pixiv/three-vrm';
import {
  classifyPoke,
  directionFromAxes,
  type PokeClass,
} from '../lib/poke-hit';
import { pokeMotionFor, pokeMotionFall } from '../lib/poke-motion';
import { pokeSectionBodyReaction, resolvePokeSection } from '../lib/poke-zones';
import { createV1Avatar, worldAxisDelta, type Avatar } from '../lib/vrm/avatar';
import { makePokeAxes, skeletonAxes } from '../lib/vrm/frame-axes';

const root = path.resolve(import.meta.dirname, '..');

// Seed-san bind pose (same frame as poke-side-lean / poke-side-geometry):
// leftShoulder +X, rightShoulder −X → character-right = −X, forward = +Z.
const HIPS = { x: 0, y: 0.796, z: -0.034 };
const HEAD = { x: 0, y: 1.332, z: -0.012 };
const CHEST = { x: 0, y: 1.056, z: -0.009 };
const LEFT_SHOULDER = { x: 0.043, y: 1.266, z: 0.019 };
const RIGHT_SHOULDER = { x: -0.043, y: 1.266, z: 0.019 };
const HALF_DEPTH = 0.13;
const CAMERA_DIST = 2.4;

/** Home camera: on +Z at chest height. Behind her: on −Z. */
const CAMERA_FRONT = { x: 0, y: 1.05, z: HIPS.z + HALF_DEPTH + CAMERA_DIST };
const CAMERA_BACK = { x: 0, y: 1.05, z: HIPS.z - HALF_DEPTH - CAMERA_DIST };

const FRONT_CONTACT = { x: 0, y: 1.05, z: HIPS.z + HALF_DEPTH };
const BACK_CONTACT = { x: 0, y: 1.05, z: HIPS.z - HALF_DEPTH };

function cameraRay(hit: { x: number; y: number; z: number }, camera: typeof CAMERA_FRONT) {
  const dx = hit.x - camera.x;
  const dy = hit.y - camera.y;
  const dz = hit.z - camera.z;
  const len = Math.hypot(dx, dy, dz);
  return { x: dx / len, y: dy / len, z: dz / len };
}

function classify(hit: { x: number; y: number; z: number }, camera: typeof CAMERA_FRONT) {
  return classifyPoke(hit, HIPS, HEAD, CHEST, LEFT_SHOULDER, RIGHT_SHOULDER, {
    rayDir: cameraRay(hit, camera),
  });
}

/**
 * Exactly the CompanionCanvas path for a centred tap: the spec row for the
 * classified direction → the ONE fall conversion → the tier reaction.
 */
function bodyFor(
  hit: { x: number; y: number; z: number },
  camera: typeof CAMERA_FRONT,
  t = 0.1,
) {
  const cls = classify(hit, camera);
  const motion = pokeMotionFor(cls.direction, cls.sideSign, cls.zone === 'side' ? 'side' : 'other');
  const bodyFall = pokeMotionFall(motion);
  const section = resolvePokeSection(cls.zone, cls.direction);
  const body = pokeSectionBodyReaction({
    t,
    section,
    hitZone: cls.zone,
    fallX: bodyFall.x,
    fallZ: bodyFall.z,
    sideSign: cls.sideSign,
    softChest: false,
    twist: 0,
  });
  return { cls, bodyFall, section, body };
}

async function loadAvatar(): Promise<Avatar> {
  const url = fileURLToPath(new URL('../public/models/seed-san.vrm', import.meta.url));
  const buf = readFileSync(url);
  (globalThis as { self?: unknown }).self ??= globalThis;
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const error = console.error;
  const warn = console.warn;
  console.error = () => {};
  console.warn = () => {};
  let gltf: Awaited<ReturnType<GLTFLoader['parseAsync']>>;
  try {
    gltf = await loader.parseAsync(
      buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
      '',
    );
  } finally {
    console.error = error;
    console.warn = warn;
  }
  return createV1Avatar(gltf.userData.vrm);
}

/** World z of the chest and head after the poke body is applied. */
function worldZ(avatar: Avatar, body: ReturnType<typeof bodyFor>['body']) {
  avatar.applyPose({
    headX: 0, headY: 0, headZ: 0,
    headPitchAdd: body.headX, headRollAdd: body.headZ,
    spineX: 0, chestX: 0,
    leftUpperArm: 1.1, rightUpperArm: 1.1,
    leftLowerArm: 0.3, rightLowerArm: 0.3,
    spineY: body.spineYaw, chestZ: body.chestRoll,
    lArmX: body.lArmX, rArmX: body.rArmX,
    lElbowZ: body.lElbowZ, rElbowZ: body.rElbowZ,
    spinePitchAdd: body.spinePitch, chestPitchAdd: body.chestPitch,
    lArmRaise: -body.lArmUp, rArmRaise: -body.rArmUp,
  });
  avatar.plantFeet(true, {
    pitch: body.hipPitch,
    roll: body.hipRoll,
    shiftX: body.hipShiftX,
    shiftZ: body.hipShiftZ,
  });
  avatar.update(0);
  const w = (name: string) => avatar.getBoneNode(name)!.getWorldPosition(new THREE.Vector3());
  return { chest: w('chest'), head: w('head') };
}

describe('poke frame convention (traced, not assumed)', () => {
  it('camera sits on +Z and the rig faces it: forward is +Z, right is −X', async () => {
    const avatar = await loadAvatar();
    avatar.update(0);
    const world = (n: string) => avatar.getBoneNode(n)!.getWorldPosition(new THREE.Vector3());
    const ls = world('leftShoulder');
    const rs = world('rightShoulder');
    // classifyPoke: right = rightShoulder − leftShoulder; forward = up × right.
    const right = rs.clone().sub(ls);
    right.y = 0;
    right.normalize();
    const forward = { x: right.z, z: -right.x };
    expect(right.x).toBeCloseTo(-1, 3); // character-right = −X (screen-left)
    expect(forward.z).toBeCloseTo(1, 3); // forward = +Z = toward the +Z camera
    // Bind-pose rest depths used by the front/back contacts below.
    expect(world('chest').z).toBeCloseTo(CHEST.z, 3);
  });
});

describe('front/back lean: away from the camera on the front, toward it on the back', () => {
  it('a FRONT chest poke travels −Z and leans her BACK, away from the camera', async () => {
    const { cls, bodyFall, body } = bodyFor(FRONT_CONTACT, CAMERA_FRONT);
    // Classification is untouched: front label + voice slot, travel −Z.
    expect(cls.zone).toBe('chest');
    expect(cls.direction).toBe('front');
    expect(cls.impulse.z).toBeCloseTo(-1, 2);
    // THE decision: the axial component handed to the body is mirrored.
    expect(bodyFall.z).toBeCloseTo(1, 6);
    expect(bodyFall.x).toBeCloseTo(0, 6);
    // Negative = chest toward −Z = away from a camera at +Z.
    expect(body.spinePitch).toBeLessThan(-0.25);
    expect(body.chestPitch).toBeLessThan(0);
    expect(body.headX).toBeLessThan(0);
    // Mirror of the r291-pinned section number (0.341 toward → −0.341 away).
    expect(body.spinePitch).toBeCloseTo(-0.341, 2);

    const avatar = await loadAvatar();
    avatar.update(0);
    const rest = avatar.getBoneNode('chest')!.getWorldPosition(new THREE.Vector3());
    const posed = worldZ(avatar, body);
    expect(posed.chest.z).toBeLessThan(rest.z - 0.02);
    expect(posed.head.z).toBeLessThan(-0.06);
  });

  it('a BACK poke travels +Z and leans her FORWARD, toward the camera', async () => {
    const { cls, bodyFall, body } = bodyFor(BACK_CONTACT, CAMERA_BACK);
    expect(cls.zone).toBe('back');
    expect(cls.direction).toBe('back');
    expect(cls.impulse.z).toBeCloseTo(1, 2);
    expect(bodyFall.z).toBeCloseTo(-1, 6);
    // Positive = chest toward +Z = toward the camera.
    expect(body.spinePitch).toBeGreaterThan(0.3);
    expect(body.chestPitch).toBeGreaterThan(0);
    expect(body.headX).toBeGreaterThan(0);

    const avatar = await loadAvatar();
    avatar.update(0);
    const rest = avatar.getBoneNode('chest')!.getWorldPosition(new THREE.Vector3());
    const posed = worldZ(avatar, body);
    expect(posed.chest.z).toBeGreaterThan(rest.z + 0.02);
    expect(posed.head.z).toBeGreaterThan(0.06);
  });

  /**
   * THE owner invariant (2026-11-26): "the front and back should mirror the poke
   * move." A front poke and a back poke are one movement reflected through her
   * lateral (XY) plane — same amplitude, same spring shape, opposite forward
   * sign. Asserting a hard-coded sign only (the old test) let the two sides
   * drift apart by ~20% in magnitude on a separately tuned recipe.
   *
   * Axial components (forward/back pitch + Z shift + arm swing) must negate;
   * lateral and guard components (roll, yaw, X shift, elbows) must be equal —
   * the arms are in the same guard, they just swing the other way.
   */
  it('is an exact mirror at every point of the punch: axial negates, lateral holds', () => {
    const axial = ['spinePitch', 'chestPitch', 'headX', 'hipPitch', 'hipShiftZ', 'lArmX', 'rArmX'] as const;
    const lateral = ['spineYaw', 'chestRoll', 'headZ', 'hipRoll', 'hipShiftX', 'lElbowZ', 'rElbowZ', 'lArmUp', 'rArmUp'] as const;
    for (const t of [0, 0.05, 0.1, 0.2, 0.35, 0.5, 0.55, 0.8, 1, 1.2]) {
      const front = bodyFor(FRONT_CONTACT, CAMERA_FRONT, t).body;
      const back = bodyFor(BACK_CONTACT, CAMERA_BACK, t).body;
      for (const key of axial) {
        // Same magnitude, opposite sign — exact, not "close enough at 2dp".
        expect(front[key], `${key} t=${t}`).toBeCloseTo(-back[key], 12);
        expect(Math.abs(front[key]), `${key} magnitude t=${t}`).toBeCloseTo(Math.abs(back[key]), 12);
      }
      for (const key of lateral) {
        expect(front[key], `${key} t=${t}`).toBeCloseTo(back[key], 12);
      }
    }
  });

  it('is a mirror in the rig too: the chest and head travel equal and opposite on Z', async () => {
    const avatar = await loadAvatar();
    avatar.update(0);
    const restChest = avatar.getBoneNode('chest')!.getWorldPosition(new THREE.Vector3());
    const restHead = avatar.getBoneNode('head')!.getWorldPosition(new THREE.Vector3());
    // Sign is only meaningful inside the punch (by t≈0.35 the rebound has
    // already crossed the rest pose); the mirror sum holds at every sample.
    for (const t of [0.05, 0.1, 0.2, 0.35]) {
      const front = worldZ(avatar, bodyFor(FRONT_CONTACT, CAMERA_FRONT, t).body);
      const back = worldZ(avatar, bodyFor(BACK_CONTACT, CAMERA_BACK, t).body);
      const frontDz = front.chest.z - restChest.z;
      const backDz = back.chest.z - restChest.z;
      if (t <= 0.2) {
        expect(frontDz, `chest z t=${t}`).toBeLessThan(0);
        expect(backDz, `chest z t=${t}`).toBeGreaterThan(0);
      }
      // Chest: the two displacements cancel to a fraction of a millimetre.
      expect(Math.abs(frontDz + backDz), `chest mirror t=${t}`).toBeLessThan(0.001);
      const frontHeadDz = front.head.z - restHead.z;
      const backHeadDz = back.head.z - restHead.z;
      expect(Math.sign(frontHeadDz), `head sign t=${t}`).toBe(-Math.sign(backHeadDz));
      // Head: same travel to within ~3% — the rig's rest chain (neck/head bone
      // offsets) is not Z-symmetric, so the accumulated rotations leave under a
      // centimetre of residual on a 1.3 m avatar. The old recipes differed by 20%.
      expect(
        Math.abs(frontHeadDz + backHeadDz),
        `head mirror t=${t}`,
      ).toBeLessThan(Math.abs(frontHeadDz) * 0.05 + 0.001);
    }
  });

  it('front/back carry no lateral component, and no zone can change them', () => {
    const front = pokeMotionFall(pokeMotionFor('front', 1));
    expect(front.z).toBe(1);
    expect(Math.abs(front.x)).toBe(0);
    const back = pokeMotionFall(pokeMotionFor('back', -1));
    expect(back.z).toBe(-1);
    expect(Math.abs(back.x)).toBe(0);
    // The `side` hint only redirects a LATERAL contact to the pure-side row;
    // an axial direction is unaffected, and `sideSign` is irrelevant to it.
    for (const sign of [-1, 1]) {
      expect(pokeMotionFall(pokeMotionFor('front', sign, 'other'))).toEqual(front);
      expect(pokeMotionFall(pokeMotionFor('back', sign, 'other'))).toEqual(back);
    }
  });
});

describe('lateral / side behaviour', () => {
  it('a pure side poke never touches the axial channel', () => {
    // The old `side` exemption handed the raw punch travel to the body, so a
    // flank tap kept the axial half and pitched her toward the camera
    // (owner 2026-11-29: "the side poke become blended to front or back").
    // Now the spec row lists ONLY `bend`, so the axial half is exact zero.
    for (const direction of ['left', 'right'] as const) {
      for (const sign of [-1, 1]) {
        const fall = pokeMotionFall(pokeMotionFor(direction, sign, 'side'));
        expect(Math.abs(fall.z)).toBe(0);
        expect(Math.abs(fall.x)).toBe(1);
      }
    }
  });

  it('the side recipe keeps a readable lateral lean', () => {
    // A left-flank poke (sideSign −1) recoils to her RIGHT.
    const bodyFall = pokeMotionFall(pokeMotionFor('left', -1, 'side'));
    expect(bodyFall.x).toBeCloseTo(-1, 12); // away from her left flank
    const sideBody = pokeSectionBodyReaction({
      t: 0.12,
      section: resolvePokeSection('side', 'left'),
      hitZone: 'side',
      fallX: bodyFall.x,
      fallZ: bodyFall.z,
      sideSign: -1,
      softChest: false,
      twist: 0,
    });
    // Positive chestRoll tips toward her right (world −X): away from her
    // left flank, i.e. "the other side".
    expect(sideBody.chestRoll).toBeGreaterThan(0.6);
    expect(sideBody.headZ).toBeGreaterThan(0.03);
    expect(Math.abs(sideBody.spinePitch)).toBe(0);
  });

  it('the lateral channel is a plain pass-through of the spec row', () => {
    // fall.x = −lateral, so the sign of the spec's lateral intent survives.
    const motion = pokeMotionFor('right', 1, 'side');
    expect(motion.lateral).toBe(-1); // contact on her right → lean her left
    expect(pokeMotionFall(motion).x).toBe(1);
  });
});

describe('CompanionCanvas wiring', () => {
  it('converts once, through the spec table, and never re-derives a sign', () => {
    const canvas = readFileSync(path.join(root, 'components/CompanionCanvas.tsx'), 'utf8');
    // The motion comes from the spec table through the single conversion.
    expect(canvas).toMatch(/pokeMotionFor\(/);
    expect(canvas).toMatch(/const bodyFall = pokeMotionFall\(pokeMotion\);?/);
    expect(canvas).toMatch(/fallX:\s*bodyFall\.x/);
    expect(canvas).toMatch(/fallZ:\s*bodyFall\.z/);
    // The reaction must receive the converted pair, not the raw travel.
    expect(canvas).not.toMatch(/fallZ:\s*pokeFallDir\.z/);
    // The old per-axis helpers are gone: one boundary, not three.
    expect(canvas).not.toMatch(/axialRecoilFall|lateralPokeFall/);
    // Labels/voices still read the raw travel (classification stays put).
    const labelAt = canvas.indexOf('pokeDirection = directionFromAxes(');
    const motionAt = canvas.indexOf('pokeMotion = pokeMotionFor(');
    expect(labelAt).toBeGreaterThan(0);
    expect(motionAt).toBeGreaterThan(labelAt);
  });
});

// ---------------------------------------------------------------------------
// Owner 2026-11-29 acceptance table, measured on the VRM skeleton
//
//   | Poke location            | Expected lean                          |
//   |--------------------------|----------------------------------------|
//   | Front (toward viewer)    | backward, away from camera             |
//   | Back (behind character)  | forward, toward camera                 |
//   | Side 45° left            | AWAY → toward her right                |
//   | Side 45° right           | AWAY → toward her left                 |
//   | Pure side 90°            | lateral to the opposite side, no pitch |
//
// "Left" is her LEFT (+X on this rig), which is SCREEN-RIGHT with the camera
// on +Z. The world measurements are what the owner sees; the body fields are
// what the engine asks for.
// ---------------------------------------------------------------------------

const HALF_WIDTH = 0.17;

/** Front surface point of the torso ellipse at a lateral offset. */
function torsoSurface(x: number, y = CHEST.y) {
  const t = Math.min(1, Math.abs(x) / HALF_WIDTH);
  return { x, y, z: HIPS.z + HALF_DEPTH * Math.cos(Math.asin(t)) };
}

/** Exactly the canvas path for a lateral poke: the spec row (pure-side for a
 *  flank contact), the one conversion, then the tier reaction. */
function lateralBodyFor(
  hit: { x: number; y: number; z: number },
  camera: { x: number; y: number; z: number },
  t = 0.12,
) {
  const cls = classify(hit, camera);
  const motion = pokeMotionFor(
    cls.direction,
    cls.sideSign,
    cls.zone === 'side' || cls.zone === 'armL' || cls.zone === 'armR' || cls.zone === 'hand'
      ? 'side'
      : 'other',
  );
  const bodyFall = pokeMotionFall(motion);
  const section = resolvePokeSection(cls.zone, cls.direction);
  const body = pokeSectionBodyReaction({
    t,
    section,
    hitZone: cls.zone,
    fallX: bodyFall.x,
    fallZ: bodyFall.z,
    sideSign: cls.sideSign,
    softChest: false,
    twist: 0,
  });
  return { cls, motion, bodyFall, section, body };
}

/** World chest + head position after the poke body is applied. */
function worldChestHead(avatar: Avatar, body: ReturnType<typeof lateralBodyFor>['body']) {
  avatar.applyPose({
    headX: 0, headY: 0, headZ: 0,
    headPitchAdd: body.headX, headRollAdd: body.headZ,
    spineX: 0, chestX: 0,
    leftUpperArm: 1.1, rightUpperArm: 1.1,
    leftLowerArm: 0.3, rightLowerArm: 0.3,
    spineY: body.spineYaw, chestZ: body.chestRoll,
    lArmX: body.lArmX, rArmX: body.rArmX,
    lElbowZ: body.lElbowZ, rElbowZ: body.rElbowZ,
    spinePitchAdd: body.spinePitch, chestPitchAdd: body.chestPitch,
    lArmRaise: -body.lArmUp, rArmRaise: -body.rArmUp,
  });
  avatar.plantFeet(true, {
    pitch: body.hipPitch,
    roll: body.hipRoll,
    shiftX: body.hipShiftX,
    shiftZ: body.hipShiftZ,
  });
  avatar.update(0);
  const w = (name: string) => avatar.getBoneNode(name)!.getWorldPosition(new THREE.Vector3());
  return { chest: w('chest'), head: w('head') };
}

describe('owner acceptance table: side pokes recoil to the other side', () => {
  it('45° left flank (her left, +X) leans toward her RIGHT, lateral only', async () => {
    const hit = torsoSurface(0.12);
    const { cls, bodyFall, body } = lateralBodyFor(hit, CAMERA_FRONT);
    expect(cls.zone).toBe('side');
    expect(cls.sideSign).toBe(-1); // contact on her LEFT
    // Recoil: −X = her right = AWAY from the poked flank.
    expect(bodyFall.x).toBeLessThan(-0.5);
    expect(body.chestRoll).toBeGreaterThan(0.5);
    // Owner's standing rule: a side poke leans LATERALLY, no pitch at all.
    expect(Math.abs(body.spinePitch)).toBe(0);
    expect(Math.abs(body.chestPitch)).toBe(0);

    const avatar = await loadAvatar();
    avatar.update(0);
    const restChest = avatar.getBoneNode('chest')!.getWorldPosition(new THREE.Vector3());
    const restHead = avatar.getBoneNode('head')!.getWorldPosition(new THREE.Vector3());
    const posed = worldChestHead(avatar, body);
    expect(posed.chest.x).toBeLessThan(restChest.x - 0.01); // toward her right
    expect(posed.head.x).toBeLessThan(restHead.x - 0.1);
  });

  it('45° right flank (her right, −X) is the exact mirror', async () => {
    const hit = torsoSurface(-0.12);
    const { cls, bodyFall, body } = lateralBodyFor(hit, CAMERA_FRONT);
    expect(cls.zone).toBe('side');
    expect(cls.sideSign).toBe(1); // contact on her RIGHT
    expect(bodyFall.x).toBeGreaterThan(0.5); // toward her LEFT = away
    expect(body.chestRoll).toBeLessThan(-0.5);
    expect(Math.abs(body.spinePitch)).toBe(0);

    const avatar = await loadAvatar();
    avatar.update(0);
    const restChest = avatar.getBoneNode('chest')!.getWorldPosition(new THREE.Vector3());
    const restHead = avatar.getBoneNode('head')!.getWorldPosition(new THREE.Vector3());
    const posed = worldChestHead(avatar, body);
    expect(posed.chest.x).toBeGreaterThan(restChest.x + 0.01);
    expect(posed.head.x).toBeGreaterThan(restHead.x + 0.1);
  });

  it('pure 90° side view: lateral only, ZERO front/back pitch', async () => {
    // Camera orbited onto her left flank, contact on the surface facing it.
    const camera = { x: HALF_WIDTH + CAMERA_DIST, y: 1.05, z: HIPS.z };
    const hit = { x: HALF_WIDTH, y: 1.05, z: HIPS.z };
    const { cls, bodyFall, body } = lateralBodyFor(hit, camera);
    expect(cls.zone).toBe('side');
    // The spec row is lateral: no axial leak at all.
    expect(bodyFall.x).toBeLessThan(-0.9);
    expect(Math.abs(bodyFall.z)).toBe(0);
    expect(Math.abs(body.spinePitch)).toBe(0);
    expect(Math.abs(body.chestPitch)).toBe(0);
    expect(Math.abs(body.hipPitch)).toBe(0);
    expect(Math.abs(body.headX)).toBe(0);
    expect(body.chestRoll).toBeGreaterThan(0.6);

    const avatar = await loadAvatar();
    avatar.update(0);
    const restChest = avatar.getBoneNode('chest')!.getWorldPosition(new THREE.Vector3());
    const restHead = avatar.getBoneNode('head')!.getWorldPosition(new THREE.Vector3());
    const posed = worldChestHead(avatar, body);
    expect(posed.chest.x).toBeLessThan(restChest.x - 0.01);
    expect(posed.head.x).toBeLessThan(restHead.x - 0.1);
    // Lateral, not front/back: the head travels an order of magnitude further
    // sideways than it does in depth. The old camera-space lean put this poke
    // entirely into the front/back channel, where that ratio was inverted.
    // (The pitch channels above are the exact-zero invariant; this is the
    // rig-level sanity check, and it is robust to the pelvis IK's few mm.)
    const dxHead = Math.abs(posed.head.x - restHead.x);
    const dzHead = Math.abs(posed.head.z - restHead.z);
    expect(dxHead).toBeGreaterThan(dzHead * 10);
  });
});

describe('rig frame: additive rotations follow HER axes, whatever the rig yaw', () => {
  // The regression that made this bug recur. The default cast rig (a01-shino)
  // ships a normalized rig yawed 180° vs seed-san, so a raw local euler (and
  // even a WORLD-axis euler) pitched her the other way on half the cast.
  // Measured, not assumed:
  //   seed-san  her right = −worldX, forward = +worldZ
  //   a01-shino her right = +worldX, forward = −worldZ
  it('a rig yawed by ψ applies the same rotation in HER frame', () => {
    const home = makePokeAxes(); // right −X, forward +Z
    const axesFor = (yaw: number) => {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      const axes = makePokeAxes();
      axes.right.applyQuaternion(q);
      axes.forward.applyQuaternion(q);
      return axes;
    };
    const pitch = 0.35, yaw = -0.2, bend = 0.5;
    const homeDelta = worldAxisDelta(null, home, pitch, yaw, bend, new THREE.Quaternion());
    for (const rigYaw of [0, Math.PI, 0.7, -2.4, Math.PI / 2, -Math.PI / 3]) {
      const parent = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rigYaw);
      const delta = worldAxisDelta(parent, axesFor(rigYaw), pitch, yaw, bend, new THREE.Quaternion());
      // parent · delta is the bone's world orientation after the additive.
      const got = parent.clone().multiply(delta);
      // Her frame was yawed with the parent, so her motion is the home motion
      // conjugated by that yaw: R(ψ)·R_home·R(ψ)⁻¹ · parent = R(ψ)·R_home.
      const want = new THREE.Quaternion()
        .setFromAxisAngle(new THREE.Vector3(0, 1, 0), rigYaw)
        .multiply(homeDelta);
      expect(got.angleTo(want), `rig yaw ${rigYaw}`).toBeLessThan(1e-6);
    }
  });

  it('the VRM 1.0 additive paths rotate about measured axes, not a raw euler', () => {
    const src = readFileSync(path.join(root, 'lib/vrm/avatar.ts'), 'utf8');
    // two call sites (stable add + clip head add) plus the exported helper
    expect(src.match(/worldAxisDelta\(/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
    // the skeleton must be measured, not assumed
    expect(src).toMatch(/skeletonAxes\(/);
    // the old local-space application must not come back
    expect(src).not.toMatch(/node\.quaternion\.copy\(slot\.base\)\.multiply\(/);
    expect(src).not.toMatch(/node\.quaternion\.copy\(this\.headAddBaseQ\)\.multiply\(/);
    // the hips lean is axis-based too
    const feet = readFileSync(path.join(root, 'lib/vrm/plant-feet.ts'), 'utf8');
    expect(feet).toMatch(/worldAxisDelta\(/);
    expect(feet).not.toMatch(/hips\.quaternion\.multiply\(_q\)/);
  });
});
