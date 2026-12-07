import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin } from '@pixiv/three-vrm';
import {
  chestBouncePitch,
  softChestBouncePitch,
  chestPokeBounce,
  isBustBoneName,
  isChestFallbackBoneName,
  clampSwing,
  clampAroundRest,
  ChestBounce,
  CHEST_BOUNCE_SEC,
  SOFT_CHEST_BOUNCE_SEC,
  CHEST_SPRING,
} from '../lib/vrm/chest-bounce';
import { createV1Avatar } from '../lib/vrm/avatar';

/** Peak absolute value of a sampled offset. */
function peak(fn: (t: number) => number, seconds: number): number {
  let max = 0;
  for (let t = 0; t <= seconds; t += 1 / 240) max = Math.max(max, Math.abs(fn(t)));
  return max;
}

/** Quaternion angle in radians between two rotations. */
const angle = (a: THREE.Quaternion, b: THREE.Quaternion) => a.angleTo(b);

describe('chest spring naming', () => {
  it('only names secondary bust bones', () => {
    expect(isBustBoneName('J_Sec_L_Bust1')).toBe(true);
    expect(isBustBoneName('J_Sec_R_Bust2')).toBe(true);
    expect(isBustBoneName('J_Bip_C_Chest')).toBe(false);
    expect(isBustBoneName('J_Bip_C_UpperChest')).toBe(false);
    expect(isBustBoneName('J_Sec_L_Bust2_end')).toBe(false);
    expect(isBustBoneName('hips')).toBe(false);
    expect(isBustBoneName('hairBustBack')).toBe(false);
    expect(isChestFallbackBoneName('J_Bip_C_UpperChest')).toBe(true);
    expect(isChestFallbackBoneName('J_Bip_C_Chest')).toBe(true);
    expect(isChestFallbackBoneName('J_Sec_L_Bust1')).toBe(false);
  });
});

describe('chest spring signal', () => {
  it('is off for every non-chest zone and for zero/negative time', () => {
    expect(chestPokeBounce('head', 0.12)).toBe(0);
    expect(chestPokeBounce('side', 0.12)).toBe(0);
    expect(chestPokeBounce('armL', 0.12)).toBe(0);
    expect(chestPokeBounce('legR', 0.12)).toBe(0);
    expect(chestBouncePitch(0)).toBe(0);
    expect(chestBouncePitch(-1)).toBe(0);
    expect(softChestBouncePitch(0)).toBe(0);
    expect(softChestBouncePitch(-1)).toBe(0);
    expect(chestBouncePitch(CHEST_BOUNCE_SEC + 0.01)).toBe(0);
    expect(softChestBouncePitch(SOFT_CHEST_BOUNCE_SEC + 0.01)).toBe(0);
  });

  it('starts negative (yield) and rebounds positive', () => {
    expect(chestBouncePitch(0.08)).toBeLessThan(0);
    expect(chestPokeBounce('torso', 0.08)).toBeLessThan(0);
    let rebound = false;
    for (let t = 0.02; t <= CHEST_BOUNCE_SEC; t += 0.02) {
      if (chestBouncePitch(t) > 0.01) rebound = true;
    }
    expect(rebound).toBe(true);
  });

  it('swings measurably more than the old 0.38 / 0.58 peaks', () => {
    // Pre-J-046 signal peaks measured on the same analytic shape: ~0.227 rad
    // (hard) and ~0.436 rad (soft). The new peak must beat those clearly — a
    // measurable assertion, not a vibe.
    const hard = peak(chestBouncePitch, CHEST_BOUNCE_SEC);
    const soft = peak(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC);
    expect(hard).toBeGreaterThan(0.227 * 1.15);
    expect(soft).toBeGreaterThan(0.436 * 1.15);
    expect(soft).toBeGreaterThan(hard);
  });

  it('never exceeds the symmetric limit, forward or backward', () => {
    for (let t = 0; t <= CHEST_BOUNCE_SEC; t += 1 / 240) {
      const p = chestBouncePitch(t);
      expect(p).toBeLessThanOrEqual(CHEST_SPRING.MAX_SWING_RAD);
      expect(p).toBeGreaterThanOrEqual(-CHEST_SPRING.MAX_SWING_RAD);
    }
    let back = 0;
    for (let t = 0; t <= SOFT_CHEST_BOUNCE_SEC; t += 1 / 240) {
      const p = softChestBouncePitch(t);
      expect(Math.abs(p)).toBeLessThanOrEqual(CHEST_SPRING.MAX_SWING_RAD);
      back = Math.min(back, p);
    }
    // The backward extreme itself is inside the window.
    expect(Math.abs(back)).toBeLessThanOrEqual(CHEST_SPRING.MAX_SWING_RAD);
  });

  it('a step impulse returns to rest within N frames and stays there', () => {
    // 60 fps sample of a soft (longest) impulse: by the end of the window the
    // offset must be numerically at rest, and after it exactly zero.
    const frames = Math.ceil(SOFT_CHEST_BOUNCE_SEC * 60);
    let last = 0;
    for (let i = 0; i <= frames; i += 1) last = Math.abs(softChestBouncePitch(i / 60));
    expect(last).toBeLessThan(0.01);
    expect(softChestBouncePitch((frames + 1) / 60)).toBe(0);
    expect(softChestBouncePitch(SOFT_CHEST_BOUNCE_SEC)).toBeCloseTo(0, 10);
    // And it genuinely oscillates more than the old damping did.
    let crossings = 0;
    let prev = softChestBouncePitch(0.05);
    for (let t = 0.07; t <= SOFT_CHEST_BOUNCE_SEC; t += 0.03) {
      const p = softChestBouncePitch(t);
      if (prev < 0 && p > 0) crossings += 1;
      if (prev > 0 && p < 0) crossings += 1;
      prev = p;
    }
    expect(crossings).toBeGreaterThanOrEqual(3);
  });

  it('clamps a hostile impulse to the symmetric window', () => {
    expect(clampSwing(10)).toBe(CHEST_SPRING.MAX_SWING_RAD);
    expect(clampSwing(-10)).toBe(-CHEST_SPRING.MAX_SWING_RAD);
    expect(clampSwing(0.1)).toBe(0.1);
  });
});

describe('clampAroundRest (pure)', () => {
  const x = new THREE.Vector3(1, 0, 0);
  const rest = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.4);

  it('leaves an in-window rotation untouched', () => {
    const q = rest.clone().multiply(new THREE.Quaternion().setFromAxisAngle(x, 0.3));
    const out = clampAroundRest(rest, q, 0.9);
    expect(out.angleTo(q)).toBeLessThan(1e-6);
  });

  it('bounds a backward overshoot and keeps its sign', () => {
    const backward = rest.clone().multiply(new THREE.Quaternion().setFromAxisAngle(x, -1.5));
    const out = clampAroundRest(rest, backward, 0.9);
    expect(angle(rest, out)).toBeCloseTo(0.9, 5);
    // Still on the backward side of rest (the sign was not flipped).
    const delta = rest.clone().invert().multiply(out);
    expect(delta.x).toBeLessThan(0);
  });

  it('bounds a forward overshoot and keeps its sign', () => {
    const forward = rest.clone().multiply(new THREE.Quaternion().setFromAxisAngle(x, 1.5));
    const out = clampAroundRest(rest, forward, 0.9);
    expect(angle(rest, out)).toBeCloseTo(0.9, 5);
    const delta = rest.clone().invert().multiply(out);
    expect(delta.x).toBeGreaterThan(0);
  });

  it('returns rest for a zero window', () => {
    const q = rest.clone().multiply(new THREE.Quaternion().setFromAxisAngle(x, 0.5));
    expect(clampAroundRest(rest, q, 0).angleTo(rest)).toBeLessThan(1e-9);
  });
});

/** A bone with a fake spring joint whose authored rest is known. */
function fakeJointBone(name: string, authored: THREE.Quaternion) {
  const bone = new THREE.Object3D();
  bone.name = name;
  let resets = 0;
  const joint = {
    bone,
    settings: { stiffness: 0.75, dragForce: 0.05 },
    reset() {
      resets += 1;
      bone.quaternion.copy(authored);
    },
    get resets() {
      return resets;
    },
  };
  return { bone, joint, authored };
}

describe('ChestBounce writer', () => {
  it('is a no-op at zero input and never drifts over many frames', () => {
    const root = new THREE.Group();
    const { bone, joint } = fakeJointBone('J_Sec_L_Bust1', new THREE.Quaternion());
    root.add(bone);
    const bounce = new ChestBounce();
    bounce.apply(root, 0, [joint]);
    const rest = bone.quaternion.clone();
    for (let i = 0; i < 20000; i += 1) bounce.apply(root, 0, [joint]);
    expect(angle(bone.quaternion, rest)).toBe(0);
  });

  it('a step impulse returns exactly to rest', () => {
    const root = new THREE.Group();
    const { bone, joint, authored } = fakeJointBone('J_Sec_L_Bust1', new THREE.Quaternion());
    root.add(bone);
    const bounce = new ChestBounce();
    for (let t = 0; t < CHEST_BOUNCE_SEC; t += 1 / 60) {
      bounce.apply(root, chestPokeBounce('chest', t), [joint]);
      expect(angle(bone.quaternion, authored)).toBeLessThanOrEqual(
        CHEST_SPRING.MAX_SWING_RAD + 1e-6,
      );
    }
    bounce.apply(root, 0, [joint]);
    expect(angle(bone.quaternion, authored)).toBeLessThan(1e-9);
  });

  it('a hostile (fast-clip-sized) impulse cannot leave a permanent offset', () => {
    const root = new THREE.Group();
    const { bone, joint, authored } = fakeJointBone('J_Sec_L_Bust1', new THREE.Quaternion());
    root.add(bone);
    const bounce = new ChestBounce();
    bounce.apply(root, 0, [joint]); // capture rest
    bounce.apply(root, 9.5, [joint]); // way past any sane clip
    expect(angle(bone.quaternion, authored)).toBeLessThanOrEqual(
      CHEST_SPRING.MAX_SWING_RAD + 1e-6,
    );
    bounce.apply(root, 0, [joint]);
    for (let i = 0; i < 120; i += 1) bounce.apply(root, 0, [joint]);
    expect(angle(bone.quaternion, authored)).toBeLessThan(1e-9);
  });

  it('a caller stuck above zero is forced back to rest', () => {
    const root = new THREE.Group();
    const { bone, joint, authored } = fakeJointBone('J_Sec_L_Bust1', new THREE.Quaternion());
    root.add(bone);
    const bounce = new ChestBounce();
    for (let i = 0; i <= CHEST_SPRING.MAX_HOLD_FRAMES + 2; i += 1) {
      bounce.apply(root, 0.4, [joint]);
    }
    expect(angle(bone.quaternion, authored)).toBeLessThan(1e-9);
    // Still blocked until the caller reports zero…
    bounce.apply(root, 0.4, [joint]);
    expect(angle(bone.quaternion, authored)).toBeLessThan(1e-9);
    // …then it works again.
    bounce.apply(root, 0, [joint]);
    bounce.apply(root, 0.3, [joint]);
    expect(angle(bone.quaternion, authored)).toBeGreaterThan(0.1);
  });

  it('captures the AUTHORED rest, not the displaced live pose', () => {
    const root = new THREE.Group();
    const authored = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.8);
    const { bone, joint } = fakeJointBone('J_Sec_L_Bust1', authored);
    root.add(bone);
    // Live pose already carries a spring offset when the writer first runs.
    bone.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.2);
    const bounce = new ChestBounce();
    bounce.apply(root, 0, [joint]);
    expect(angle(bone.quaternion, authored)).toBeLessThan(1e-9);
    bounce.apply(root, 0.4, [joint]);
    bounce.apply(root, 0, [joint]);
    expect(angle(bone.quaternion, authored)).toBeLessThan(1e-9);
  });

  it('re-captures rest on reset() instead of inheriting the old offset', () => {
    const root = new THREE.Group();
    const bone = new THREE.Object3D();
    bone.name = 'J_Sec_L_Bust1';
    root.add(bone);
    const bounce = new ChestBounce();
    bounce.apply(root, 0);
    const restA = bone.quaternion.clone();
    // A clip moves the bone's rest (no spring joint on this fake rig).
    const restB = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.6);
    bone.quaternion.copy(restB);
    bounce.reset();
    bounce.apply(root, 0);
    bounce.apply(root, 0.3);
    bounce.apply(root, 0);
    expect(angle(bone.quaternion, restB)).toBeLessThan(1e-9);
    expect(angle(bone.quaternion, restA)).toBeGreaterThan(0.3);
  });

  it('bounds the model spring when idle and snaps a parked bone back', () => {
    const root = new THREE.Group();
    const bone = new THREE.Object3D();
    bone.name = 'J_Sec_R_Bust2';
    root.add(bone);
    const bounce = new ChestBounce();
    bounce.apply(root, 0); // rest = identity
    // A collider trap / fast clip leaves the bone 1.4 rad backward.
    bone.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -1.4);
    bounce.apply(root, 0);
    expect(angle(bone.quaternion, new THREE.Quaternion())).toBeCloseTo(
      CHEST_SPRING.MAX_SWING_RAD,
      5,
    );
    // Held at the window: the guard snaps a parked bone back to rest.
    let snapped = false;
    for (let i = 0; i <= CHEST_SPRING.MAX_HOLD_FRAMES + 1; i += 1) {
      bone.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -1.4);
      bounce.apply(root, 0);
      if (angle(bone.quaternion, new THREE.Quaternion()) < 1e-9) snapped = true;
    }
    expect(snapped).toBe(true);
  });

  it('does not touch hair or skirt chains', () => {
    const root = new THREE.Group();
    const hair = new THREE.Object3D();
    hair.name = 'J_Sec_L_Hair1';
    const bust = new THREE.Object3D();
    bust.name = 'J_Sec_L_Bust1';
    root.add(hair, bust);
    const bounce = new ChestBounce();
    bounce.apply(root, 0);
    hair.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -1.4);
    bounce.apply(root, 0);
    expect(angle(hair.quaternion, new THREE.Quaternion())).toBeCloseTo(1.4, 5);
  });
});

// Fixture: any rig with real J_Sec_L_Bust1/J_Sec_L_Bust2 bones. It used to be
// cast/kitagawa.vrm, which was deleted with the rest of the non-CC0 cast; every
// VRoid sample rig in want/ carries the same bust bones, so a02-shibu (CC0)
// stands in. The want/ files are gitignored, so the spec is skipped when the
// local tree has not downloaded them.
const BUST_FIXTURE = fileURLToPath(new URL('../public/models/want/a02-shibu.vrm', import.meta.url));

describe('bust spring on a real rig', () => {
  it.skipIf(!existsSync(BUST_FIXTURE))('springs the bust and leaves both feet on the ground', async () => {
    const url = BUST_FIXTURE;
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
    let bust: THREE.Object3D | null = null;
    let tip: THREE.Object3D | null = null;
    vrm.scene.traverse((o: THREE.Object3D) => {
      if (o.name === 'J_Sec_L_Bust1') bust = o;
      if (o.name === 'J_Sec_L_Bust2') tip = o;
    });
    expect(bust).not.toBeNull();
    expect(tip).not.toBeNull();
    const left = vrm.humanoid.getRawBoneNode('leftFoot')!;
    const right = vrm.humanoid.getRawBoneNode('rightFoot')!;
    const footL = world(left).y;
    const footR = world(right).y;
    const tipRest = world(tip!);
    avatar.plantFeet(true);

    // The authored "Bust" chain is shaped (stiffness/drag), but only for bust.
    // The first apply captures the bust chain and shapes its native spring.
    avatar.applyChestBounce(0);
    const joints = [...vrm.springBoneManager!.joints] as unknown as Array<{
      bone: THREE.Object3D;
      settings: { stiffness: number; dragForce: number };
    }>;
    const bustJoint = joints.find((j) => j.bone.name === 'J_Sec_L_Bust1')!;
    expect(bustJoint.settings.stiffness).toBeCloseTo(0.75 * CHEST_SPRING.NATIVE_STIFFNESS_SCALE, 6);
    expect(bustJoint.settings.dragForce).toBeCloseTo(0.05 * CHEST_SPRING.NATIVE_DRAG_SCALE, 6);

    // Same rig, same instant: the old pre-J-046 signal vs the new one.
    const t = 0.08;
    const oldPitch = -0.38 * Math.exp(-t * 3.6) * Math.sin(t * 11);
    avatar.applyChestBounce(oldPitch);
    const oldMoved = world(tip!).distanceTo(tipRest);
    avatar.applyChestBounce(0);
    avatar.applyChestBounce(chestPokeBounce('chest', t));
    const newMoved = world(tip!).distanceTo(tipRest);
    expect(newMoved).toBeGreaterThan(oldMoved * 1.15);
    expect(newMoved).toBeLessThan(0.12);

    expect(world(left).y).toBeCloseTo(footL, 4);
    expect(world(right).y).toBeCloseTo(footR, 4);
    avatar.applyChestBounce(0);
    expect(world(tip!).distanceTo(tipRest)).toBeLessThan(0.0005);
  });
});
