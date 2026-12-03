import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin } from '@pixiv/three-vrm';
import { clipFreesFeet, clipDrivesDanceLegs, clipKeepsAuthoredHipsY, pinPlantedClipTracks, sharedGroundY, FootPlanter } from '../lib/vrm/plant-feet';
import { createV1Avatar } from '../lib/vrm/avatar';
import { pokeBodyReaction } from '../lib/poke-hit';

describe('clipFreesFeet', () => {
  it('lets walk/jump and dance-with-music clips drive the legs', () => {
    expect(clipFreesFeet('Jump')).toBe(true);
    expect(clipFreesFeet('Walk')).toBe(true);
    expect(clipFreesFeet('Jog')).toBe(true);
    expect(clipFreesFeet('Run')).toBe(true);
    expect(clipFreesFeet('IdleNeutral')).toBe(false);
    expect(clipFreesFeet('IdleBreathCalm')).toBe(false);
    // Dance / music performances keep authored hip+leg keys for the beat.
    expect(clipFreesFeet('Dance')).toBe(true);
    expect(clipFreesFeet('lib_C61')).toBe(true);
    expect(clipFreesFeet('lib_C03')).toBe(true);
    expect(clipFreesFeet('lib_C112')).toBe(true);
    expect(clipFreesFeet('lib_C125')).toBe(true);
    expect(clipFreesFeet('lib_C121')).toBe(true);
    expect(clipFreesFeet('lib_C120')).toBe(true);
    // Rocketbox idles: only the two whose sole truly leaves the floor
    // (C188 25.4 cm, C191 15.3 cm ankle lift through the production rebase +
    // clip factory) hand hips+legs to the mixer. The other 22 stay within
    // 0.0–7.3 cm, a weight shift planting should pin rather than let slide.
    expect(clipFreesFeet('lib_C188')).toBe(true);
    expect(clipFreesFeet('lib_C191')).toBe(true);
    expect(clipFreesFeet('lib_C186')).toBe(false);
    expect(clipFreesFeet('lib_C187')).toBe(false);
    expect(clipFreesFeet('lib_C170')).toBe(false);
    expect(clipFreesFeet('lib_C185')).toBe(false);
    expect(clipDrivesDanceLegs('lib_C188')).toBe(false);
    // Rokoko dance B-sides. C144 is a SITTING dance: her feet are not on the
    // floor, so freeing hips/legs (instead of letting pinPlantedClipTracks
    // snap her to the standing rest pose) is what keeps the pose intact.
    expect(clipFreesFeet('lib_C115')).toBe(true);
    expect(clipFreesFeet('lib_C129')).toBe(true);
    expect(clipFreesFeet('lib_C144')).toBe(true);
    expect(clipFreesFeet('lib_C145')).toBe(true);
    expect(clipDrivesDanceLegs('lib_C144')).toBe(true);
    expect(clipDrivesDanceLegs('lib_C61')).toBe(true);
    expect(clipDrivesDanceLegs('Jump')).toBe(false);
    expect(clipFreesFeet(null)).toBe(false);
  });

  it('frees the KayKit walk/run/dash/jump/hop hips, keeps combat planted', () => {
    // Locomotion + jump carry their motion on the hips: a take-off arc that
    // plant-feet pins away is not a jump. Verified per clip on the source
    // (Run/Walk 2-6 cm bob, Dash 26 %, Hop 30 %, Jump 42 % of hip height).
    for (const id of ['lib_C130', 'lib_C131', 'lib_C132', 'lib_C133', 'lib_C139']) {
      expect(clipFreesFeet(id), id).toBe(true);
      expect(clipDrivesDanceLegs(id), id).toBe(false);
    }
    // Combat / pose / poke-touch stay planted: the 6-bone KayKit puppet has no
    // leg keys, so a free hip pivot would drag the feet through the floor.
    const planted = [
      'lib_C134', 'lib_C135', 'lib_C136', 'lib_C137', 'lib_C138',
      'lib_C140', 'lib_C141', 'lib_C142', 'lib_C143',
      'lib_C162', 'lib_C163',
    ];
    for (const id of planted) expect(clipFreesFeet(id), id).toBe(false);
  });

  it('keeps the seated dance on its authored hip height', () => {
    // C144 sits at ~60% of standing hip height; rebaseClipHips must not lift
    // it onto our standing rest (that would hang both soles ~32 cm in air).
    expect(clipKeepsAuthoredHipsY('lib_C144')).toBe(true);
    // Every standing / walking clip still lands its median on our rest height.
    expect(clipKeepsAuthoredHipsY('lib_C112')).toBe(false);
    expect(clipKeepsAuthoredHipsY('lib_C115')).toBe(false);
    expect(clipKeepsAuthoredHipsY('lib_C129')).toBe(false);
    expect(clipKeepsAuthoredHipsY('lib_C145')).toBe(false);
    expect(clipKeepsAuthoredHipsY('Walk')).toBe(false);
    expect(clipKeepsAuthoredHipsY(null)).toBe(false);
  });
});

describe('sharedGroundY', () => {
  it('uses the lower sole so both feet share one contact', () => {
    expect(sharedGroundY(0.04, 0)).toBe(0);
    expect(sharedGroundY(-0.01, 0.02)).toBe(-0.01);
  });
});

describe('pinPlantedClipTracks', () => {
  it('freezes hips and leg keys and leaves the spine alone', () => {
    const rest = new Map([
      ['hips', { q: new THREE.Quaternion(), p: new THREE.Vector3(0, 1, 0) }],
      ['leftFoot', { q: new THREE.Quaternion(), p: new THREE.Vector3(0, 0, 0) }],
    ]);
    const clip = new THREE.AnimationClip('idle', 1, [
      new THREE.VectorKeyframeTrack('hips.position', [0, 1], [0.4, 1.2, 0.3, 0.5, 1.4, 0.2]),
      new THREE.QuaternionKeyframeTrack('leftFoot.quaternion', [0], [0, 0, 0.3, 0.95]),
      new THREE.QuaternionKeyframeTrack('spine.quaternion', [0], [0.2, 0, 0, 0.98]),
    ]);
    pinPlantedClipTracks(clip, rest);
    expect(Array.from(clip.tracks[0]!.values)).toEqual([0, 1, 0, 0, 1, 0]);
    expect(clip.tracks[1]!.values[2]).toBe(0);
    expect(clip.tracks[2]!.values[0]).toBeCloseTo(0.2);
  });
});

function chain(side: 'left' | 'right', hips: THREE.Object3D, ankleDrop: number): Record<string, THREE.Object3D> {
  const sign = side === 'left' ? 1 : -1;
  const upper = new THREE.Object3D();
  upper.name = `${side}UpperLeg`;
  upper.position.set(0.12 * sign, 0, 0);
  const lower = new THREE.Object3D();
  lower.name = `${side}LowerLeg`;
  lower.position.set(0, -0.45, 0);
  const foot = new THREE.Object3D();
  foot.name = `${side}Foot`;
  foot.position.set(0, -0.45 + ankleDrop, 0);
  const toes = new THREE.Object3D();
  toes.name = `${side}Toes`;
  toes.position.set(0, -0.04, 0.08);
  foot.add(toes);
  lower.add(foot);
  upper.add(lower);
  hips.add(upper);
  return { [`${side}UpperLeg`]: upper, [`${side}LowerLeg`]: lower, [`${side}Foot`]: foot, [`${side}Toes`]: toes };
}

describe('FootPlanter', () => {
  it('puts both feet back on one ground height after a hip slide and a knee bend', () => {
    const inner = new THREE.Group();
    const hips = new THREE.Object3D();
    hips.name = 'hips';
    hips.position.set(0, 0.9, 0);
    inner.add(hips);
    const bones: Record<string, THREE.Object3D> = { hips, ...chain('left', hips, 0), ...chain('right', hips, 0.03) };
    inner.updateMatrixWorld(true);
    const planter = new FootPlanter();
    planter.capture(inner, (name) => bones[name] ?? null);

    const leftRest = bones.leftFoot!.getWorldPosition(new THREE.Vector3());
    const rightRest = bones.rightFoot!.getWorldPosition(new THREE.Vector3());
    const ground = Math.min(leftRest.y, rightRest.y);

    hips.position.y += 0.12;
    hips.position.x += 0.2;
    bones.leftUpperLeg!.rotation.x = 0.5;
    bones.rightUpperLeg!.rotation.x = -0.35;
    inner.updateMatrixWorld(true);
    const liftedL = bones.leftFoot!.getWorldPosition(new THREE.Vector3());
    const liftedR = bones.rightFoot!.getWorldPosition(new THREE.Vector3());
    expect(liftedL.y).toBeGreaterThan(ground + 0.02);
    expect(liftedR.y).toBeGreaterThan(ground + 0.02);

    planter.apply();
    inner.updateMatrixWorld(true);
    const left = bones.leftFoot!.getWorldPosition(new THREE.Vector3());
    const right = bones.rightFoot!.getWorldPosition(new THREE.Vector3());
    expect(left.y).toBeCloseTo(ground, 2);
    expect(right.y).toBeCloseTo(ground, 2);
    expect(left.y).toBeCloseTo(right.y, 2);
    expect(left.x).toBeCloseTo(leftRest.x, 2);
    expect(right.x).toBeCloseTo(rightRest.x, 2);
    expect(hips.position.x).toBeCloseTo(0, 5);
  });

  it('leans the hips with a punch while both soles stay on the contact', () => {
    const inner = new THREE.Group();
    const hips = new THREE.Object3D();
    hips.name = 'hips';
    hips.position.set(0, 0.9, 0);
    inner.add(hips);
    const bones: Record<string, THREE.Object3D> = { hips, ...chain('left', hips, 0), ...chain('right', hips, 0) };
    inner.updateMatrixWorld(true);
    const planter = new FootPlanter();
    planter.capture(inner, (name) => bones[name] ?? null);
    const leftRest = bones.leftFoot!.getWorldPosition(new THREE.Vector3());
    const rightRest = bones.rightFoot!.getWorldPosition(new THREE.Vector3());
    const upperRest = bones.leftUpperLeg!.quaternion.clone();

    planter.apply({ pitch: 0.4, roll: 0.15, shiftX: 0.04, shiftZ: -0.03 });
    inner.updateMatrixWorld(true);
    const left = bones.leftFoot!.getWorldPosition(new THREE.Vector3());
    const right = bones.rightFoot!.getWorldPosition(new THREE.Vector3());
    expect(left.y).toBeCloseTo(leftRest.y, 2);
    expect(right.y).toBeCloseTo(rightRest.y, 2);
    expect(left.x).toBeCloseTo(leftRest.x, 2);
    expect(right.x).toBeCloseTo(rightRest.x, 2);
    expect(left.z).toBeCloseTo(leftRest.z, 2);
    expect(right.z).toBeCloseTo(rightRest.z, 2);
    expect(bones.leftUpperLeg!.quaternion.angleTo(upperRest)).toBeGreaterThan(0.05);
  });

  it('clearLean restores hips without fighting foot IK (stuck poke lean)', () => {
    const inner = new THREE.Group();
    const hips = new THREE.Object3D();
    hips.name = 'hips';
    hips.position.set(0, 0.9, 0);
    inner.add(hips);
    const bones: Record<string, THREE.Object3D> = { hips, ...chain('left', hips, 0), ...chain('right', hips, 0) };
    inner.updateMatrixWorld(true);
    const planter = new FootPlanter();
    planter.capture(inner, (name) => bones[name] ?? null);
    const restQ = hips.quaternion.clone();
    planter.apply({ pitch: 0.35, roll: 0.2, shiftX: 0.05, shiftZ: -0.02 });
    expect(hips.quaternion.angleTo(restQ)).toBeGreaterThan(0.1);
    planter.clearLean();
    expect(hips.quaternion.angleTo(restQ)).toBeLessThan(1e-6);
    expect(hips.position.x).toBeCloseTo(0, 5);
    expect(hips.position.y).toBeCloseTo(0.9, 5);
  });
});

describe('seed VRM planted feet', () => {
  it('drops a knee-bent hover so both raw soles share the rest ground', async () => {
    const url = fileURLToPath(new URL('../public/models/seed-san.vrm', import.meta.url));
    const buf = readFileSync(url);
    (globalThis as { self?: unknown }).self ??= globalThis;
    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));
    // Node has no image decoder; the skeleton is what this test measures.
    const error = console.error;
    const warn = console.warn;
    console.error = () => {};
    console.warn = () => {};
    let gltf: Awaited<ReturnType<GLTFLoader['parseAsync']>>;
    try {
      gltf = await loader.parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
    } finally {
      console.error = error;
      console.warn = warn;
    }
    const vrm = gltf.userData.vrm;
    const avatar = createV1Avatar(vrm);
    avatar.root.updateMatrixWorld(true);
    const world = (node: THREE.Object3D) => node.getWorldPosition(new THREE.Vector3());
    const left = vrm.humanoid.getRawBoneNode('leftFoot');
    const right = vrm.humanoid.getRawBoneNode('rightFoot');
    avatar.update(0);
    const restL = world(left);
    const restR = world(right);
    const ground = Math.min(restL.y, restR.y);

    const hips = avatar.getBoneNode('hips')!;
    const lU = avatar.getBoneNode('leftUpperLeg')!;
    const rU = avatar.getBoneNode('rightUpperLeg')!;
    const lL = avatar.getBoneNode('leftLowerLeg')!;
    const rL = avatar.getBoneNode('rightLowerLeg')!;
    hips.position.y += 0.06;
    hips.position.x += 0.15;
    lU.rotation.x = 0.55;
    rU.rotation.x = 0.4;
    lL.rotation.x = 0.45;
    rL.rotation.x = 0.3;
    avatar.update(0);
    const hoverL = world(left).y;
    const hoverR = world(right).y;
    expect(hoverL).toBeGreaterThan(ground + 0.02);
    expect(hoverR).toBeGreaterThan(ground + 0.02);

    avatar.plantFeet(true);
    avatar.update(0);
    const plantedL = world(left);
    const plantedR = world(right);
    expect(Math.abs(plantedL.y - plantedR.y)).toBeLessThan(0.01);
    expect(plantedL.y).toBeCloseTo(ground, 2);
    expect(plantedR.y).toBeCloseTo(ground, 2);
    expect(plantedL.x).toBeCloseTo(restL.x, 2);
    expect(plantedR.x).toBeCloseTo(restR.x, 2);
  });

  it('takes a torso punch without flipping or sliding the soles', async () => {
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
      gltf = await loader.parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
    } finally {
      console.error = error;
      console.warn = warn;
    }
    const vrm = gltf.userData.vrm;
    const avatar = createV1Avatar(vrm);
    avatar.update(0);
    const world = (node: THREE.Object3D) => node.getWorldPosition(new THREE.Vector3());
    const left = vrm.humanoid.getRawBoneNode('leftFoot');
    const right = vrm.humanoid.getRawBoneNode('rightFoot');
    const restL = world(left);
    const restR = world(right);
    const spine = avatar.getBoneNode('spine')!;
    const restSpine = spine.quaternion.clone();
    const hit = pokeBodyReaction({
      t: 0.1, zone: 'torso', fallX: 0.15, fallZ: -1, sideSign: 1, softChest: false, twist: 0, direction: 'front',
    });
    avatar.applyPose({
      headX: 0, headY: 0, headZ: 0,
      headPitchAdd: hit.headX, headRollAdd: hit.headZ,
      spineX: 0, chestX: 0,
      leftUpperArm: 1.1, rightUpperArm: 1.1,
      leftLowerArm: 0.3, rightLowerArm: 0.3,
      spineY: hit.spineYaw, chestZ: hit.chestRoll,
      lArmX: hit.lArmX, rArmX: hit.rArmX,
      lElbowZ: hit.lElbowZ, rElbowZ: hit.rElbowZ,
      spinePitchAdd: hit.spinePitch, chestPitchAdd: hit.chestPitch,
      lArmRaise: -hit.lArmUp, rArmRaise: -hit.rArmUp,
    });
    avatar.plantFeet(true, {
      pitch: hit.hipPitch, roll: hit.hipRoll, shiftX: hit.hipShiftX, shiftZ: hit.hipShiftZ,
    });
    avatar.update(0);
    const spineAngle = spine.quaternion.angleTo(restSpine);
    expect(spineAngle).toBeGreaterThan(0.35);
    expect(spineAngle).toBeLessThan(1.5);
    const plantedL = world(left);
    const plantedR = world(right);
    expect(plantedL.y).toBeCloseTo(restL.y, 2);
    expect(plantedR.y).toBeCloseTo(restR.y, 2);
    expect(plantedL.x).toBeCloseTo(restL.x, 2);
    expect(plantedR.x).toBeCloseTo(restR.x, 2);
    expect(plantedL.z).toBeCloseTo(restL.z, 2);
    expect(plantedR.z).toBeCloseTo(restR.z, 2);
  });
});
