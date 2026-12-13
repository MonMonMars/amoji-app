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

/** "Imperceptible" on a bust bone: 0.005 rad ≈ 0.29°. */
const EPS = 0.005;

/** Peak absolute value of a sampled offset. */
function peak(fn: (t: number) => number, seconds: number): number {
  let max = 0;
  for (let t = 0; t <= seconds; t += 1 / 240) max = Math.max(max, Math.abs(fn(t)));
  return max;
}

/** Outward lobes (local maxima above noise) in a forward-only signal. */
function lobes(fn: (t: number) => number, seconds: number): number {
  const dt = 1 / 240;
  let prev = fn(0);
  let curr = fn(dt);
  let count = 0;
  for (let t = 2 * dt; t <= seconds; t += dt) {
    const next = fn(t);
    if (curr > prev && curr >= next && curr > 1e-4) count += 1;
    prev = curr;
    curr = next;
  }
  return count;
}

/** Time of the largest sample — pins how quickly the peak arrives. */
function argmax(fn: (t: number) => number, seconds: number): number {
  let best = -Infinity;
  let at = 0;
  for (let t = 0; t <= seconds; t += 1 / 240) {
    const v = fn(t);
    if (v > best) {
      best = v;
      at = t;
    }
  }
  return at;
}

/** Last time the signal is still above `eps`; after this it is imperceptible. */
function settleTime(fn: (t: number) => number, seconds: number): number {
  let last = 0;
  for (let t = 0; t < seconds; t += 1 / 240) if (Math.abs(fn(t)) > EPS) last = t;
  return last;
}

/** The J-046 shape (ABS of its signed sine), so the old tail can be compared. */
function j046Pitch(peakRad: number, damping: number, omega: number, window: number) {
  return (t: number) =>
    t <= 0 || t >= window ? 0 : Math.abs(peakRad * Math.exp(-damping * t) * Math.sin(omega * t));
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

  it('is forward-only: every sample of a full bounce is outward, never backward', () => {
    // J-094: no initial backward yield, no negative half — the first motion is
    // outward and the signal never crosses rest.
    expect(chestBouncePitch(0.08)).toBeGreaterThan(0);
    expect(softChestBouncePitch(0.08)).toBeGreaterThan(0);
    expect(chestPokeBounce('torso', 0.08)).toBeGreaterThan(0);
    for (let t = 0; t <= CHEST_BOUNCE_SEC; t += 1 / 240) {
      expect(chestBouncePitch(t)).toBeGreaterThanOrEqual(0);
      expect(chestPokeBounce('torso', t)).toBeGreaterThanOrEqual(0);
    }
    for (let t = 0; t <= SOFT_CHEST_BOUNCE_SEC; t += 1 / 240) {
      expect(softChestBouncePitch(t)).toBeGreaterThanOrEqual(0);
    }
    // Still a multi-lobe bounce, not one dead push.
    expect(lobes(chestBouncePitch, CHEST_BOUNCE_SEC)).toBeGreaterThanOrEqual(2);
    expect(lobes(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC)).toBeGreaterThanOrEqual(3);
  });

  it('is big enough to read, and still keeps the bust inside its rest clamp', () => {
    // J-103 (owner 2026-12-13): 「The Brest bounds too little now. Cannot
    // mention it. Make it bound bigger.」 J-098's fast 0.62 envelope only ever
    // reached ~0.33 rad at its first lobe — fast but barely visible. The
    // numbers below pin BOTH halves of the new contract: clearly bigger than
    // J-098, and still under the 0.9 rad rest clamp so nothing can swing out
    // of the rig. Measured: 0.2402 rad normal, 0.5461 rad soft.
    const hard = peak(chestBouncePitch, CHEST_BOUNCE_SEC);
    const soft = peak(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC);
    expect(hard).toBeGreaterThan(0.22);
    expect(hard).toBeLessThanOrEqual(0.28);
    expect(soft).toBeGreaterThan(0.5);
    expect(soft).toBeLessThanOrEqual(0.62);
    // The breast tap must be unmistakably bigger than a neutral chest poke.
    expect(soft / hard).toBeGreaterThan(2);
    // Still arrives fast — the speed J-098 got right is not traded away.
    expect(argmax(chestBouncePitch, CHEST_BOUNCE_SEC)).toBeLessThan(0.15);
    expect(argmax(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC)).toBeLessThan(0.15);
    expect(soft).toBeLessThan(CHEST_SPRING.MAX_SWING_RAD);
  });

  it('is never negative and stays inside the rest clamp', () => {
    for (let t = 0; t <= CHEST_BOUNCE_SEC; t += 1 / 240) {
      const p = chestBouncePitch(t);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(CHEST_SPRING.MAX_SWING_RAD);
    }
    for (let t = 0; t <= SOFT_CHEST_BOUNCE_SEC; t += 1 / 240) {
      const p = softChestBouncePitch(t);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(CHEST_SPRING.MAX_SWING_RAD);
    }
  });

  it('is imperceptible well before the window ends and exactly at rest after', () => {
    // Normal: nothing above EPS after 0.80 s, and the window (0.857 s) closes
    // at exactly zero. Soft: nothing above EPS after 1.19 s, closing at 1.232 s.
    for (let t = 0.8; t < CHEST_BOUNCE_SEC; t += 1 / 240) {
      expect(chestBouncePitch(t)).toBeLessThan(EPS);
    }
    for (let t = 1.19; t < SOFT_CHEST_BOUNCE_SEC; t += 1 / 240) {
      expect(softChestBouncePitch(t)).toBeLessThan(EPS);
    }
    // Stated times the owner would feel: normal is long over by 1.0 s, soft by
    // 1.5 s — both exactly at rest, not merely small.
    expect(chestBouncePitch(1.0)).toBe(0);
    expect(softChestBouncePitch(1.5)).toBe(0);
    expect(chestBouncePitch(CHEST_BOUNCE_SEC)).toBe(0);
    expect(softChestBouncePitch(SOFT_CHEST_BOUNCE_SEC)).toBe(0);
    // The window ends ON a zero of the poke, so the cutoff cannot snap the
    // bust back: the last active sample is already at rest.
    expect(chestBouncePitch(CHEST_BOUNCE_SEC - 1e-4)).toBeLessThan(1e-3);
    expect(softChestBouncePitch(SOFT_CHEST_BOUNCE_SEC - 1e-4)).toBeLessThan(1e-3);
    // 60 fps step sampling: no frame in the last ~40 ms is above EPS, and the
    // first frame past the window is exactly 0 (no residual frame-to-frame pop).
    const frames = Math.ceil(SOFT_CHEST_BOUNCE_SEC * 60);
    for (let i = frames - 3; i <= frames; i += 1) {
      expect(softChestBouncePitch(i / 60)).toBeLessThan(0.01);
    }
    expect(softChestBouncePitch((frames + 1) / 60)).toBe(0);
  });

  it('settles sooner than the J-046 tuning, under a second for a normal tap', () => {
    const normal = settleTime(chestBouncePitch, CHEST_BOUNCE_SEC + 0.05);
    const soft = settleTime(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC + 0.05);
    const j046Normal = settleTime(j046Pitch(0.5, 2.9, 11, 1.15), 1.2);
    const j046Soft = settleTime(j046Pitch(0.72, 1.45, 10.2, 2.45), 2.5);
    // Measured: ~0.79 s (was ~1.10 s in J-046, ~0.99 s pre-J-046) and
    // ~1.18 s soft (was ~2.41 s). Both ends are asserted, not just the max.
    expect(normal).toBeLessThan(1.0);
    expect(normal).toBeLessThan(j046Normal);
    expect(soft).toBeLessThan(1.25);
    expect(soft).toBeLessThan(j046Soft);
  });

  it('clamps a hostile impulse to the rest clamp', () => {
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
  it('shapes the native spring from the AUTHORED values on every reset (J-098)', () => {
    // The owner reported "too slow / lasts too long" three times because the
    // numbers could not fix this: collectBust() multiplied the LIVE settings in
    // place, and CompanionCanvas calls resetChestBounce() on every idle/clip
    // change, so each swap multiplied again (0.75^n stiffness, 0.7^n drag).
    // After a handful of idle swaps the chain was nearly undamped — slow, and
    // it never stopped. This runs on a synthetic joint, so it also covers CI
    // where the VRM fixture is absent.
    const root = new THREE.Group();
    const { bone, joint } = fakeJointBone('J_Sec_L_Bust1', new THREE.Quaternion());
    root.add(bone);
    const bounce = new ChestBounce();
    bounce.apply(root, 0, [joint]);
    const stiffness = joint.settings.stiffness;
    const drag = joint.settings.dragForce;
    expect(stiffness).toBeCloseTo(0.75 * CHEST_SPRING.NATIVE_STIFFNESS_SCALE, 6);
    expect(drag).toBeCloseTo(0.05 * CHEST_SPRING.NATIVE_DRAG_SCALE, 6);

    // Ten idle swaps, exactly as the chat room drives it.
    for (let i = 0; i < 10; i += 1) {
      bounce.reset();
      bounce.apply(root, 0, [joint]);
    }
    expect(joint.settings.stiffness).toBeCloseTo(stiffness, 6);
    expect(joint.settings.dragForce).toBeCloseTo(drag, 6);
  });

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

  it('writes only the outward half of a full bounce (normal and soft)', () => {
    const root = new THREE.Group();
    const { bone, joint, authored } = fakeJointBone('J_Sec_L_Bust1', new THREE.Quaternion());
    root.add(bone);
    const bounce = new ChestBounce();
    let moved = false;
    for (const [fn, window, soft] of [
      [chestBouncePitch, CHEST_BOUNCE_SEC, false],
      [softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC, true],
    ] as const) {
      for (let t = 0; t < window; t += 1 / 60) {
        const pitch = soft ? chestPokeBounce('chest', t, true) : chestPokeBounce('chest', t);
        expect(pitch).toBeGreaterThanOrEqual(0);
        expect(fn(t)).toBeGreaterThanOrEqual(0);
        bounce.apply(root, pitch, [joint]);
        const delta = authored.clone().invert().multiply(bone.quaternion);
        // Pitch is about +X here; a backward (negative) write would show as a
        // negative X component in the offset from rest.
        expect(delta.x).toBeGreaterThanOrEqual(-1e-9);
        if (angle(bone.quaternion, authored) > 0.01) moved = true;
      }
      bounce.apply(root, 0, [joint]);
      expect(angle(bone.quaternion, authored)).toBeLessThan(1e-9);
    }
    expect(moved).toBe(true);
  });

  it('pins a negative caller input to rest instead of writing it', () => {
    const root = new THREE.Group();
    const { bone, joint, authored } = fakeJointBone('J_Sec_L_Bust1', new THREE.Quaternion());
    root.add(bone);
    const bounce = new ChestBounce();
    bounce.apply(root, 0, [joint]);
    for (let i = 0; i < 120; i += 1) {
      bounce.apply(root, -0.4, [joint]);
      expect(angle(bone.quaternion, authored)).toBeLessThan(1e-9);
    }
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
    // Held at the clamp: the guard snaps a parked bone back to rest.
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

    // Same rig: compare peak displacements against the old pre-J-046 signal
    // (signed, pinned to rest here, so its peak magnitude is what matters).
    // J-103 reversed the "must not be bigger" half of this pin: the owner asked
    // for MORE movement, so the new envelope must now be visibly bigger than
    // the old one — while still bounded, never a rig-breaking swing.
    const oldPeakT = Math.PI / (2 * 11);
    const oldPitchAtPeak = 0.38 * Math.exp(-oldPeakT * 3.6) * Math.sin(oldPeakT * 11);
    avatar.applyChestBounce(oldPitchAtPeak);
    const oldPeakMoved = world(tip!).distanceTo(tipRest);
    avatar.applyChestBounce(0);

    // The new signal is outward from the first frame (positive), not a
    // backward yield.
    expect(chestPokeBounce('chest', 0.08)).toBeGreaterThan(0);
    const newPeakT = argmax(chestBouncePitch, CHEST_BOUNCE_SEC); // measured, ~0.125 s
    avatar.applyChestBounce(chestPokeBounce('chest', newPeakT));
    const newPeakMoved = world(tip!).distanceTo(tipRest);
    expect(oldPeakMoved).toBeGreaterThan(0);
    expect(newPeakMoved).toBeGreaterThan(0.005);
    // Bigger than the pre-J-046 motion the owner called "better", but bounded:
    // a chest poke can never travel like a rag-doll.
    expect(newPeakMoved).toBeGreaterThan(oldPeakMoved);
    expect(newPeakMoved).toBeLessThanOrEqual(oldPeakMoved * 1.35);
    expect(newPeakMoved).toBeLessThan(0.12);

    expect(world(left).y).toBeCloseTo(footL, 4);
    expect(world(right).y).toBeCloseTo(footR, 4);
    avatar.applyChestBounce(0);
    expect(world(tip!).distanceTo(tipRest)).toBeLessThan(0.0005);
  });

  it.skipIf(!existsSync(BUST_FIXTURE))('shapes the native spring from the AUTHORED values on every reset (J-098)', async () => {
    // The owner reported "too slow / lasts too long" three times because the
    // numbers could not fix this: `collectBust` multiplied the LIVE settings in
    // place, and CompanionCanvas calls resetChestBounce() on every idle/clip
    // change, so each swap multiplied again (0.75^n stiffness, 0.7^n drag).
    // After a handful of idle swaps the bust chain was nearly undamped — slow,
    // and it never stopped. Scaling must be idempotent across resets.
    const buf = readFileSync(BUST_FIXTURE);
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

    const joints = [...vrm.springBoneManager!.joints] as unknown as Array<{
      bone: THREE.Object3D;
      settings: { stiffness: number; dragForce: number };
    }>;
    const bustJoint = joints.find((j) => j.bone.name === 'J_Sec_L_Bust1')!;

    avatar.applyChestBounce(0);
    const firstStiffness = bustJoint.settings.stiffness;
    const firstDrag = bustJoint.settings.dragForce;
    expect(firstStiffness).toBeCloseTo(0.75 * CHEST_SPRING.NATIVE_STIFFNESS_SCALE, 6);
    expect(firstDrag).toBeCloseTo(0.05 * CHEST_SPRING.NATIVE_DRAG_SCALE, 6);

    // Ten idle swaps, exactly as the chat room drives it.
    for (let i = 0; i < 10; i += 1) {
      avatar.resetChestBounce();
      avatar.applyChestBounce(0);
    }
    expect(bustJoint.settings.stiffness).toBeCloseTo(firstStiffness, 6);
    expect(bustJoint.settings.dragForce).toBeCloseTo(firstDrag, 6);
    // And it has not drifted towards the dead, undamped spring that caused it.
    expect(bustJoint.settings.stiffness).toBeGreaterThan(0.1);
    expect(bustJoint.settings.dragForce).toBeGreaterThan(0.01);
  });
});
