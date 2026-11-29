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
  axialRecoilFall,
  classifyPoke,
  directionFromAxes,
  lateralPokeFall,
  lateralRecoilFall,
  type PokeClass,
} from '../lib/poke-hit';
import { pokeSectionBodyReaction, resolvePokeSection } from '../lib/poke-zones';
import { createV1Avatar, worldAddDelta, type Avatar } from '../lib/vrm/avatar';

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
 * Exactly the CompanionCanvas path for a centred tap: the fall starts as the
 * punch travel, then the single axial decision, then the tier reaction.
 * (A centred tap takes the `cls.impulse` branch: no finger-offset blend.)
 */
function bodyFor(
  hit: { x: number; y: number; z: number },
  camera: typeof CAMERA_FRONT,
  t = 0.1,
) {
  const cls = classify(hit, camera);
  const bodyFall = axialRecoilFall({ x: cls.impulse.x, z: cls.impulse.z }, cls.zone);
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

  it('is a single sign on Z: same magnitude, opposite sign, whatever the zone', () => {
    for (const zone of ['chest', 'torso', 'belly', 'back', 'butt', 'head', 'armL', 'legR'] as const) {
      expect(axialRecoilFall({ x: 0.2, z: -0.98 }, zone)).toEqual({ x: 0.2, z: 0.98 });
      expect(axialRecoilFall({ x: -0.2, z: 0.98 }, zone)).toEqual({ x: -0.2, z: -0.98 });
    }
  });
});

describe('lateral / side behaviour', () => {
  it('EVERY zone mirrors the axial travel — `side` is no longer exempt', () => {
    // The old `side` exemption returned the raw travel, which gave a flank
    // tap the OPPOSITE axial sign from the axial zones: it pitched her
    // toward the camera instead of away (owner 2026-11-29: "the side poke
    // become blended to front or back"). One rule for every zone now.
    const flank = { x: 0.85, z: -0.53 };
    expect(axialRecoilFall(flank, 'side')).toEqual({ x: 0.85, z: 0.53 });
    for (const zone of ['chest', 'back', 'torso', 'belly', 'butt', 'head', 'side', 'armL'] as const) {
      expect(axialRecoilFall({ x: 0.25, z: -0.7 }, zone)).toEqual({ x: 0.25, z: 0.7 });
    }
  });

  it('the side recipe keeps a readable lateral lean', () => {
    // A left-flank poke (sideSign −1) recoils to her RIGHT: rightN = (−1, 0).
    const recoil = lateralRecoilFall({ x: -1, z: 0 }, -1);
    expect(recoil.x).toBeCloseTo(-1, 12); // her right = −X
    const bodyFall = axialRecoilFall(recoil, 'side');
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
    expect(Math.abs(sideBody.spinePitch)).toBeLessThan(1e-12);
  });

  it('the lateral lean is a reflection-free pass-through on the X axis', () => {
    const front = axialRecoilFall({ x: -0.4, z: -0.9 }, 'chest');
    expect(front.x).toBe(-0.4);
    expect(front.z).toBe(0.9);
  });
});

describe('CompanionCanvas wiring', () => {
  it('decides the axial sign once, at the section-reaction call', () => {
    const canvas = readFileSync(path.join(root, 'components/CompanionCanvas.tsx'), 'utf8');
    expect(canvas).toMatch(/axialRecoilFall\s*\(/);
    expect(canvas).toMatch(/fallX:\s*bodyFall\.x/);
    expect(canvas).toMatch(/fallZ:\s*bodyFall\.z/);
    // The reaction must receive the mirrored vector, not the raw travel.
    expect(canvas).not.toMatch(/fallZ:\s*pokeFallDir\.z/);
    // Labels/voices read the raw travel vector (classification stays put).
    const labelAt = canvas.indexOf('pokeDirection = directionFromAxes(');
    const signAt = canvas.indexOf('const bodyFall = axialRecoilFall(');
    expect(labelAt).toBeGreaterThan(0);
    expect(signAt).toBeGreaterThan(labelAt);
    // The lateral fall comes from the character frame, not the camera's axes.
    expect(canvas).toMatch(/lateralPokeFall\(cls\.impulse, cls\.right, cls\.sideSign\)/);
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

/** Exactly the canvas path for a lateral poke: character-frame recoil, then
 *  the single axial decision, then the tier reaction. */
function lateralBodyFor(
  hit: { x: number; y: number; z: number },
  camera: { x: number; y: number; z: number },
  t = 0.12,
) {
  const cls = classify(hit, camera);
  const fall = lateralPokeFall(cls.impulse, cls.right, cls.sideSign);
  const bodyFall = axialRecoilFall(fall, cls.zone);
  const pokeDirection = directionFromAxes(fall, cls.forward, cls.right);
  const section = resolvePokeSection(cls.zone, pokeDirection);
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
  return { cls, fall, bodyFall, section, body };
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
  it('45° left flank (her left, +X) leans toward her RIGHT and backward', async () => {
    const hit = torsoSurface(0.12);
    const { cls, fall, body } = lateralBodyFor(hit, CAMERA_FRONT);
    expect(cls.zone).toBe('side');
    expect(cls.sideSign).toBe(-1); // contact on her LEFT
    // Recoil: −X = her right = AWAY from the poked flank.
    expect(fall.x).toBeLessThan(-0.5);
    expect(body.chestRoll).toBeGreaterThan(0.5);
    expect(body.spinePitch).toBeLessThan(0); // backward, away from camera

    const avatar = await loadAvatar();
    avatar.update(0);
    const restChest = avatar.getBoneNode('chest')!.getWorldPosition(new THREE.Vector3());
    const restHead = avatar.getBoneNode('head')!.getWorldPosition(new THREE.Vector3());
    const posed = worldChestHead(avatar, body);
    expect(posed.chest.x).toBeLessThan(restChest.x - 0.01); // toward her right
    expect(posed.head.x).toBeLessThan(restHead.x - 0.1);
    expect(posed.chest.z).toBeLessThan(restChest.z); // and backward
  });

  it('45° right flank (her right, −X) is the exact mirror', async () => {
    const hit = torsoSurface(-0.12);
    const { cls, fall, body } = lateralBodyFor(hit, CAMERA_FRONT);
    expect(cls.zone).toBe('side');
    expect(cls.sideSign).toBe(1); // contact on her RIGHT
    expect(fall.x).toBeGreaterThan(0.5); // toward her LEFT = away
    expect(body.chestRoll).toBeLessThan(-0.5);
    expect(body.spinePitch).toBeLessThan(0);

    const avatar = await loadAvatar();
    avatar.update(0);
    const restChest = avatar.getBoneNode('chest')!.getWorldPosition(new THREE.Vector3());
    const restHead = avatar.getBoneNode('head')!.getWorldPosition(new THREE.Vector3());
    const posed = worldChestHead(avatar, body);
    expect(posed.chest.x).toBeGreaterThan(restChest.x + 0.01);
    expect(posed.head.x).toBeGreaterThan(restHead.x + 0.1);
    expect(posed.chest.z).toBeLessThan(restChest.z);
  });

  it('pure 90° side view: lateral only, ZERO front/back pitch', async () => {
    // Camera orbited onto her left flank, contact on the surface facing it.
    const camera = { x: HALF_WIDTH + CAMERA_DIST, y: 1.05, z: HIPS.z };
    const hit = { x: HALF_WIDTH, y: 1.05, z: HIPS.z };
    const { cls, fall, body } = lateralBodyFor(hit, camera);
    expect(cls.zone).toBe('side');
    // The ray is lateral, so the fall is lateral: no axial leak at all.
    expect(fall.x).toBeLessThan(-0.9);
    expect(fall.z).toBeCloseTo(0, 12);
    expect(body.spinePitch).toBeCloseTo(0, 12);
    expect(body.chestPitch).toBeCloseTo(0, 12);
    expect(body.hipPitch).toBeCloseTo(0, 12);
    expect(body.headX).toBeCloseTo(0, 12);
    expect(body.chestRoll).toBeGreaterThan(0.6);

    const avatar = await loadAvatar();
    avatar.update(0);
    const restChest = avatar.getBoneNode('chest')!.getWorldPosition(new THREE.Vector3());
    const restHead = avatar.getBoneNode('head')!.getWorldPosition(new THREE.Vector3());
    const posed = worldChestHead(avatar, body);
    expect(posed.chest.x).toBeLessThan(restChest.x - 0.01);
    expect(posed.head.x).toBeLessThan(restHead.x - 0.1);
    // Not one millimetre of depth travel: the old camera-space lean put this
    // poke entirely into the front/back channel. (float noise from the
    // matrix update is ~1e-6.)
    expect(Math.abs(posed.chest.z - restChest.z)).toBeLessThan(1e-5);
    expect(Math.abs(posed.head.z - restHead.z)).toBeLessThan(1e-5);
  });
});

describe('rig frame: additive rotations are WORLD-axis', () => {
  // The regression that made this bug recur. The default cast rig (a01-shino)
  // ships a normalized rig yawed 180° vs seed-san, so a local euler flipped
  // the pitch. Measured, not assumed:
  //   seed-san  local X = +worldX, local Z = +worldZ
  //   a01-shino local X = −worldX, local Z = −worldZ
  it('a parent yawed 180° applies the SAME world rotation', () => {
    const x = 0.35, y = -0.2, z = 0.5;
    const world = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'XYZ'));
    for (const yaw of [0, Math.PI, 0.7, -2.4, Math.PI / 2, -Math.PI / 3]) {
      const parent = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      const delta = worldAddDelta(parent, x, y, z, new THREE.Quaternion());
      // parent · delta must equal world · parent: the bone's world
      // orientation is premultiplied by the SAME world rotation every time.
      const got = parent.clone().multiply(delta);
      const want = world.clone().multiply(parent);
      expect(got.angleTo(want), `yaw ${yaw}`).toBeLessThan(1e-6);
    }
  });

  it('the VRM 1.0 additive paths use the world helper, not a raw euler', () => {
    const src = readFileSync(path.join(root, 'lib/vrm/avatar.ts'), 'utf8');
    // two call sites (stable add + clip head add) plus the exported helper
    expect(src.match(/worldAddDelta\(/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
    // the old local-space application must not come back
    expect(src).not.toMatch(/node\.quaternion\.copy\(slot\.base\)\.multiply\(/);
    expect(src).not.toMatch(/node\.quaternion\.copy\(this\.headAddBaseQ\)\.multiply\(/);
    // the hips lean is world-axis too
    const feet = readFileSync(path.join(root, 'lib/vrm/plant-feet.ts'), 'utf8');
    expect(feet).toMatch(/getWorldQuaternion\(_leanP\)/);
    expect(feet).not.toMatch(/hips\.quaternion\.multiply\(_q\)/);
  });
});
