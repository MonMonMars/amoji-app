import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin } from '@pixiv/three-vrm';
import {
  chestBouncePitch,
  softChestBouncePitch,
  chestPokeBounce,
  chestBounceIsSoft,
  bustBounceAllowed,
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
import { BONE_BLEND_LIMITS } from '../lib/vrm/bone-joint-limits';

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

/**
 * J-107: settle time derived from the constants ALONE — ln(PEAK / EPS) / λ. This
 * is the analytic crossing of the perceptual floor, computed fresh from
 * CHEST_SPRING so a future retune cannot pass on a hardcoded number, and so the
 * one-to-two-second contract is checked against the model rather than a sampler.
 */
function settleFromConstants(peakRad: number, damping: number): number {
  return Math.log(peakRad / EPS) / damping;
}

/** Time the first (largest) lobe arrives: atan(2ω/λ)/ω. */
function firstLobeTime(omega: number, damping: number): number {
  return Math.atan((2 * omega) / damping) / omega;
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

describe('which envelope a chest poke takes (J-107, corrected by J-120)', () => {
  // Regression at the seam that caused the "disappeared" report. The choice used
  // to be `zone === 'chest' && gender === 'female'` in CompanionCanvas, i.e. the
  // roster LABEL decided the physics. a439-amanoeririn (badge 88) is rostered
  // male on the owner's instruction (J-106) but her rig ships a real bust chain,
  // so she took the 0.5 normal envelope and moved exactly half as far.
  it('gives the soft envelope to a female chest poke (unchanged)', () => {
    for (const bustChain of [true, false, null] as const) {
      expect(chestBounceIsSoft('chest', { female: true, male: false, bustChain })).toBe(true);
    }
  });

  it('gives the soft envelope to a NON-MALE body that has a bust chain', () => {
    expect(chestBounceIsSoft('chest', { female: false, male: false, bustChain: true })).toBe(true);
  });

  // J-120 — the owner's hard rule: 「no breast bounce for the male characters」.
  // J-107's `bustChain === true` was NECESSARY BUT NOT SUFFICIENT: 42 rostered
  // male bodies ship the chain (badge 88 is only the one he happened to poke),
  // so neither signal may decide alone. The rule is the conjunction.
  it('NEVER gives a male a bust bounce, whatever his rig ships', () => {
    for (const bustChain of [true, false, null] as const) {
      expect(chestBounceIsSoft('chest', { female: false, male: true, bustChain })).toBe(false);
    }
    // The writer's own gate is the same conjunction, stated once:
    expect(bustBounceAllowed({ male: true, bustChain: true })).toBe(false);
    // …and the two halves are each load-bearing, so a future "simplification"
    // to either signal alone fails here.
    expect(bustBounceAllowed({ male: false, bustChain: true })).toBe(true);
    expect(bustBounceAllowed({ male: false, bustChain: null })).toBe(false);
    expect(bustBounceAllowed({ male: false, bustChain: false })).toBe(false);
  });

  it('keeps the normal envelope for a body with no bust chain (unaffected either way)', () => {
    // The ribcage fallback is a chest recoil, not a breast bounce: J-120 does
    // not touch it, so a no-bust rig behaves exactly as it did under J-107 —
    // for both labels.
    expect(chestBounceIsSoft('chest', { female: false, male: false, bustChain: false })).toBe(false);
    expect(chestBounceIsSoft('chest', { female: false, male: false, bustChain: null })).toBe(false);
    expect(chestBounceIsSoft('chest', { female: false, male: true, bustChain: false })).toBe(false);
    // Before the skeleton is collected only the label is known — fall back to
    // the old behaviour rather than guessing a bust chain into existence.
    expect(chestBounceIsSoft('chest', { female: false, male: false, bustChain: null })).toBe(false);
  });

  it('never lifts the envelope for a non-chest zone', () => {
    for (const zone of ['torso', 'head', 'side', 'back', 'belly', 'butt', 'armL', 'legR', 'hand']) {
      expect(chestBounceIsSoft(zone, { female: true, male: false, bustChain: true })).toBe(false);
      expect(chestBounceIsSoft(zone, { female: false, male: true, bustChain: true })).toBe(false);
    }
  });

  it('picks the envelope the owner can actually see', () => {
    // J-103's peaks were what he reported as "almost no bounce at all" twice.
    // Routing a bust-chain body to the normal path is exactly what halved the
    // travel on badge 88, so the gap between the two paths must stay large AND
    // both have to be well clear of the baseline he rejected.
    const soft = peak(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC);
    const normal = peak(chestBouncePitch, CHEST_BOUNCE_SEC);
    expect(soft).toBeGreaterThan(0.5662 * 2);
    expect(normal).toBeGreaterThan(0.2533 * 2.5);
    expect(soft / normal).toBeGreaterThan(1.5);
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
    // J-107 (owner 2026-12-13, reported twice): "seems disappeared … make it
    // bounce more and bigger", then restated — more and stronger, around one to
    // two seconds, never flipping backward. J-103's numbers only reached 0.253
    // rad normal / 0.566 rad soft — 2.9 % of a phone frame of surface travel,
    // which is literally "almost no bounce". Measured now: 0.743 rad normal
    // (4.73 cm / 41.7 px / 4.94 % of the frame), 1.240 rad soft (7.62 cm /
    // 67.2 px / 7.96 %).
    const hard = peak(chestBouncePitch, CHEST_BOUNCE_SEC);
    const soft = peak(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC);
    expect(hard).toBeGreaterThan(0.70);
    expect(hard).toBeLessThanOrEqual(0.78);
    expect(soft).toBeGreaterThan(1.20);
    expect(soft).toBeLessThanOrEqual(1.28);
    // A future "cleanup" must not silently halve it again: the visible peak has
    // to stay at least twice the J-103 baseline he called invisible.
    expect(hard).toBeGreaterThan(0.2533 * 2.5);
    expect(soft).toBeGreaterThan(0.5662 * 2);
    // The split he asked for: the normal tap is ~55–65 % of the breast poke.
    expect(hard / soft).toBeGreaterThanOrEqual(0.55);
    expect(hard / soft).toBeLessThanOrEqual(0.65);
    // Still arrives fast — the speed J-098 got right is not traded away, and
    // J-107 is FASTER than J-103 (0.067 / 0.083 s vs 0.088 / 0.104 s).
    expect(argmax(chestBouncePitch, CHEST_BOUNCE_SEC)).toBeLessThan(0.09);
    expect(argmax(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC)).toBeLessThan(0.10);
    // The clamp is a safety net, never the tuning: the biggest thing the signal
    // asks for (soft lobe + its yaw, a compound rotation) stays clear of it.
    const compound = 2 * Math.acos(
      Math.cos(soft / 2) * Math.cos((soft * CHEST_SPRING.YAW_SHARE) / 2),
    );
    expect(compound).toBeLessThan(CHEST_SPRING.MAX_SWING_RAD);
    expect(compound).toBeLessThanOrEqual(CHEST_SPRING.MAX_SWING_RAD * 0.97);
    expect(soft).toBeLessThan(CHEST_SPRING.MAX_SWING_RAD);
  });

  it('settles inside the owner\'s one-to-two-second window, from the constants', () => {
    // J-107: "… and stop in one or two seconds". Both envelopes must land in
    // 1.0–2.0 s, computed from PEAK/λ/EPS (see settleFromConstants) rather than
    // sampled, so the contract is a property of the model and a retune cannot
    // silently walk out of it.
    const normal = settleFromConstants(CHEST_SPRING.PEAK_RAD, CHEST_SPRING.DAMPING);
    const soft = settleFromConstants(CHEST_SPRING.SOFT_PEAK_RAD, CHEST_SPRING.SOFT_DAMPING);
    for (const t of [normal, soft]) {
      expect(t).toBeGreaterThanOrEqual(1.0);
      expect(t).toBeLessThanOrEqual(2.0);
    }
    // Aimed, not merely inside the box: ≈1.2 s normal / ≈1.8 s soft.
    expect(normal).toBeCloseTo(1.2, 1);
    expect(soft).toBeCloseTo(1.8, 1);
    // The sampler agrees with the analytic crossing: it can only stop EARLIER,
    // and never by more than the gap between two lobes (below EPS in between).
    const sampledNormal = settleTime(chestBouncePitch, CHEST_BOUNCE_SEC + 0.05);
    const sampledSoft = settleTime(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC + 0.05);
    expect(sampledNormal).toBeLessThanOrEqual(normal);
    expect(sampledSoft).toBeLessThanOrEqual(soft);
    expect(normal - sampledNormal).toBeLessThan(Math.PI / CHEST_SPRING.OMEGA);
    expect(soft - sampledSoft).toBeLessThan(Math.PI / CHEST_SPRING.SOFT_OMEGA);
    // The window must outlast the settle, or the cutoff would land while the
    // bust is still visibly moving. (How much margin is not a taste question:
    // see the integer-lobe check below, which is what actually prevents a snap.)
    expect(CHEST_BOUNCE_SEC).toBeGreaterThan(normal);
    expect(SOFT_CHEST_BOUNCE_SEC).toBeGreaterThan(soft);
    // …and the window is a WHOLE number of lobes (π/ω each), so it closes on a
    // zero of sin² with zero slope — that, not an arbitrary margin, is what
    // keeps the cutoff from snapping the bust back. Asserted structurally so a
    // future OMEGA retune cannot leave a fractional window behind.
    const lobesInWindow = CHEST_BOUNCE_SEC / (Math.PI / CHEST_SPRING.OMEGA);
    const softLobesInWindow = SOFT_CHEST_BOUNCE_SEC / (Math.PI / CHEST_SPRING.SOFT_OMEGA);
    expect(lobesInWindow).toBeCloseTo(Math.round(lobesInWindow), 9);
    expect(softLobesInWindow).toBeCloseTo(Math.round(softLobesInWindow), 9);
    expect(Math.round(lobesInWindow)).toBeGreaterThanOrEqual(4);
    expect(Math.round(softLobesInWindow)).toBeGreaterThanOrEqual(4);
    // First lobe timing comes from the constants too, and it is the "fast" half:
    expect(argmax(chestBouncePitch, CHEST_BOUNCE_SEC)).toBeCloseTo(
      firstLobeTime(CHEST_SPRING.OMEGA, CHEST_SPRING.DAMPING), 2,
    );
    expect(argmax(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC)).toBeCloseTo(
      firstLobeTime(CHEST_SPRING.SOFT_OMEGA, CHEST_SPRING.SOFT_DAMPING), 2,
    );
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
    // Normal: nothing above EPS after 1.25 s, and the window (10π/22 = 1.428 s)
    // closes at exactly zero. Soft: nothing above EPS after 1.85 s, closing at
    // 12π/18 = 2.094 s.
    for (let t = 1.25; t < CHEST_BOUNCE_SEC; t += 1 / 240) {
      expect(chestBouncePitch(t)).toBeLessThan(EPS);
    }
    for (let t = 1.85; t < SOFT_CHEST_BOUNCE_SEC; t += 1 / 240) {
      expect(softChestBouncePitch(t)).toBeLessThan(EPS);
    }
    // Stated times the owner would feel: normal is over by 1.5 s, soft by 2.1 s
    // — both exactly at rest, not merely small. J-107 moved these out from
    // 1.0 / 1.5 s because he now asks for one-to-two seconds, not "half a
    // second"; the 2.45 s J-046 tail is still far away.
    expect(chestBouncePitch(1.5)).toBe(0);
    expect(softChestBouncePitch(2.1)).toBe(0);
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

  it('still ends far sooner than the J-046 tail the owner rejected', () => {
    // J-094's contract was "the tail is gone"; J-107 keeps it. The J-094 test
    // also pinned "under a second for a normal tap", which J-107 deliberately
    // reverses: the owner now asks for a bounce that lasts one to two seconds,
    // so that half of the old pin is replaced by the window assertion above and
    // is NOT silently loosened to a magic number here. What must still hold is
    // that neither path returns to the multi-second J-046 wobble.
    const soft = settleTime(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC + 0.05);
    const j046Soft = settleTime(j046Pitch(0.72, 1.45, 10.2, 2.45), 2.5);
    const j046Normal = settleTime(j046Pitch(0.5, 2.9, 11, 1.15), 1.2);
    // Measured ~1.67 s soft against J-046's ~2.41 s.
    expect(soft).toBeLessThan(j046Soft);
    expect(soft).toBeLessThan(2.0);
    // The normal tap is longer than J-046's ~1.14 s by design (one clear bounce
    // instead of a half-second twitch) and still inside his two-second box.
    expect(settleTime(chestBouncePitch, CHEST_BOUNCE_SEC + 0.05)).toBeLessThan(2.0);
    expect(j046Normal).toBeLessThan(1.2);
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

  it('lifts the bust outward on the same envelope, and puts it back (J-107)', () => {
    // The rotation alone saturates at 5.99 % of a 390×844 frame; the owner called
    // that "almost no bounce at all". The remaining third of the target comes
    // from rigid outward travel of the bust bones, so that channel is pinned
    // here: it follows the signal, it is bust-only, and it is EXACTLY restored.
    const root = new THREE.Group();
    const { bone, joint } = fakeJointBone('J_Sec_L_Bust1', new THREE.Quaternion());
    root.add(bone);
    const restPos = bone.position.clone();
    const bounce = new ChestBounce();
    bounce.apply(root, 0, [joint]);
    expect(bone.position.distanceTo(restPos)).toBe(0);

    const soft = peak(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC);
    const t = argmax(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC);
    bounce.apply(root, chestPokeBounce('chest', t, true), [joint]);
    const lift = bone.position.distanceTo(restPos);
    expect(lift).toBeGreaterThan(0.01);
    expect(lift).toBeLessThanOrEqual(CHEST_SPRING.MAX_LIFT_M + 1e-9);
    // Proportional to the pitch, i.e. derived from one number rather than a
    // second tuning: 0.016 m per radian.
    expect(lift).toBeCloseTo(soft * CHEST_SPRING.LIFT_PER_RAD_M, 3);

    // A hostile impulse cannot tear the chest, and zero input returns it exactly.
    bounce.apply(root, 100, [joint]);
    expect(bone.position.distanceTo(restPos)).toBeLessThanOrEqual(CHEST_SPRING.MAX_LIFT_M + 1e-9);
    bounce.apply(root, 0, [joint]);
    expect(bone.position.distanceTo(restPos)).toBe(0);
  });

  it('never bakes a lift into the next rest on an idle change (J-098 bug class)', () => {
    // reset() is called on every idle/clip change. If the lifted position were
    // captured as the new rest, twenty idle changes would walk the bust off the
    // ribcage — the translation twin of the J-098 compounding bug.
    const root = new THREE.Group();
    const { bone, joint } = fakeJointBone('J_Sec_L_Bust1', new THREE.Quaternion());
    root.add(bone);
    const restPos = bone.position.clone();
    const bounce = new ChestBounce();
    bounce.apply(root, 0, [joint]);
    const t = argmax(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC);
    for (let i = 0; i < 20; i += 1) {
      bounce.apply(root, chestPokeBounce('chest', t, true), [joint]);
      bounce.reset();
    }
    bounce.apply(root, 0, [joint]);
    expect(bone.position.distanceTo(restPos)).toBe(0);
    // And the rest it re-captures is still the authored one.
    bounce.apply(root, chestPokeBounce('chest', t, true), [joint]);
    expect(bone.position.distanceTo(restPos)).toBeLessThanOrEqual(CHEST_SPRING.MAX_LIFT_M + 1e-9);
  });

  it('restores the lift even when the bust bones carry no spring joint', () => {
    const root = new THREE.Group();
    const bone = new THREE.Object3D();
    bone.name = 'J_Sec_L_Bust1';
    root.add(bone);
    const restPos = bone.position.clone();
    const bounce = new ChestBounce();
    bounce.apply(root, 0);
    const t = argmax(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC);
    bounce.apply(root, chestPokeBounce('chest', t, true));
    expect(bone.position.distanceTo(restPos)).toBeGreaterThan(0.01);
    bounce.apply(root, 0);
    expect(bone.position.distanceTo(restPos)).toBe(0);
  });

  it('does not translate the ribcage fallback — only a real bust chain', () => {    // Moving a humanoid chest bone would raise the whole torso off the legs.
    const root = new THREE.Group();
    const { bone, joint } = fakeJointBone('J_Bip_C_Chest', new THREE.Quaternion());
    root.add(bone);
    const restPos = bone.position.clone();
    const bounce = new ChestBounce();
    const t = argmax(chestBouncePitch, CHEST_BOUNCE_SEC);
    bounce.apply(root, chestPokeBounce('chest', t), [joint]);
    expect(bone.position.distanceTo(restPos)).toBe(0);
  });

  it('writes only the outward half of a full bounce (normal and soft)', () => {    const root = new THREE.Group();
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

  it('reports whether the rig really ships a bust chain (J-107)', () => {
    const bare = new THREE.Group();
    const chest = new THREE.Object3D();
    chest.name = 'chest';
    bare.add(chest);
    const a = new ChestBounce();
    // Nothing collected yet: unknown, not "no" — the caller falls back to the
    // roster label rather than guessing.
    expect(a.hasBustBones()).toBeNull();
    a.apply(bare, 0);
    expect(a.hasBustBones()).toBe(false);

    const busted = new THREE.Group();
    const bust = new THREE.Object3D();
    bust.name = 'J_Sec_L_Bust1';
    busted.add(bust);
    const b = new ChestBounce();
    b.apply(busted, 0);
    expect(b.hasBustBones()).toBe(true);
    // A reset drops the cache, so the answer is unknown again until the next
    // apply — a character swap must not carry the previous body's answer.
    b.reset();
    expect(b.hasBustBones()).toBeNull();
  });

  it('bounds the no-bust ribcage fallback to its documented joint limit (J-107)', () => {
    // The bigger soft envelope is sized for a bust chain. On a rig without one
    // the write lands on the ribcage at a 0.4 / 0.55 share, which at the new
    // peak would tip the chest ~21° — past the humanoid range the rest of the
    // engine allows — so those bones are capped by bone-joint-limits.ts instead
    // of by MAX_SWING_RAD.
    const root = new THREE.Group();
    const chest = new THREE.Object3D();
    chest.name = 'chest';
    const upper = new THREE.Object3D();
    upper.name = 'upperChest';
    root.add(chest, upper);
    const bounce = new ChestBounce();
    bounce.apply(root, 0);
    expect(bounce.hasBustBones()).toBe(false);

    const ceiling = (key: 'chest' | 'upperChest') =>
      Math.max(Math.abs(BONE_BLEND_LIMITS[key]!.x[0]), Math.abs(BONE_BLEND_LIMITS[key]!.x[1]));
    const softPeak = peak(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC);
    // The clamp has to be doing real work, or this test proves nothing.
    expect(softPeak * 0.4).toBeGreaterThan(ceiling('chest'));
    expect(softPeak * 0.55).toBeGreaterThan(ceiling('upperChest'));

    bounce.apply(root, softPeak);
    const euler = new THREE.Euler();
    const pitchOf = (o: THREE.Object3D) => Math.abs(euler.setFromQuaternion(o.quaternion, 'YXZ').x);
    expect(pitchOf(chest)).toBeLessThanOrEqual(ceiling('chest') + 1e-6);
    expect(pitchOf(upper)).toBeLessThanOrEqual(ceiling('upperChest') + 1e-6);
    // A bust-bone rig is NOT capped this way — it keeps the full envelope.
    const root2 = new THREE.Group();
    const bust = new THREE.Object3D();
    bust.name = 'J_Sec_L_Bust1';
    root2.add(bust);
    const b2 = new ChestBounce();
    b2.apply(root2, 0);
    b2.apply(root2, softPeak);
    expect(angle(bust.quaternion, new THREE.Quaternion())).toBeGreaterThan(0.9);
  });
});

// Fixture: any rig with real J_Sec_L_Bust1/J_Sec_L_Bust2 bones. It used to be
// cast/kitagawa.vrm, which was deleted with the rest of the non-CC0 cast; every
// VRoid sample rig in want/ carries the same bust bones, so a02-shibu (CC0)
// stands in. The want/ files are gitignored, so the spec is skipped when the
// local tree has not downloaded them.
const BUST_FIXTURE = fileURLToPath(new URL('../public/models/want/a02-shibu.vrm', import.meta.url));

// ─── J-120: the male gate, against the REAL roster and REAL rigs ──────────────
//
// The owner's hard rule is 「no breast bounce for the male characters」. The
// guard therefore may not be tested with a hand-passed `{ male: true }` stub
// alone: the whole point is that the gender comes from the roster and the bust
// chain comes from the rig's skeleton. These specs read both.
const WANT_DIR = fileURLToPath(new URL('../public/models/want', import.meta.url));
const MALE_BUST_FIXTURE = path.join(WANT_DIR, 'a439-amanoeririn.vrm');
const NO_BUST_FIXTURE = path.join(WANT_DIR, 'a03-fumiriya.vrm');

const ROSTER = JSON.parse(
  readFileSync(fileURLToPath(new URL('../lib/want-roster.json', import.meta.url)), 'utf8'),
) as {
  characters: { id: string; gender: 'female' | 'male'; retired?: boolean; castNo?: number }[];
};

/** The roster's own gender for an id — the field the room reads, not a copy. */
function rosterGender(id: string): 'female' | 'male' {
  const row = ROSTER.characters.find((c) => c.id === id);
  if (!row) throw new Error(`no roster row for ${id}`);
  return row.gender;
}

/** Load a real VRM the way the room does. */
async function loadAvatar(file: string) {
  const buf = readFileSync(file);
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
  const vrm = gltf.userData.vrm;
  return { vrm, avatar: createV1Avatar(vrm) };
}

/** Every bust/breast node on a loaded rig, by the shipped naming rule. */
function bustNodes(root: THREE.Object3D): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (isBustBoneName(o.name)) out.push(o);
  });
  return out;
}

describe('J-120 — the male gate', () => {
  it('refuses the bust-chain envelope for every live male row in the real roster', () => {
    const liveMale = ROSTER.characters.filter((c) => !c.retired && c.gender === 'male');
    // Non-vacuity: if the roster ever loses its male rows this stops testing
    // anything, so pin a floor rather than a passing zero.
    expect(liveMale.length).toBeGreaterThan(30);
    for (const row of liveMale) {
      // "Even if his rig ships a bust chain" — the only other input there is.
      expect(bustBounceAllowed({ male: row.gender === 'male', bustChain: true })).toBe(false);
      expect(
        chestBounceIsSoft('chest', { female: false, male: true, bustChain: true }),
      ).toBe(false);
    }
    // Badge 88 is the body that exposed the J-107 bug and the one he placed in
    // his male set; it must be on the refused side, not the soft side.
    expect(rosterGender('a439-amanoeririn')).toBe('male');
    expect(ROSTER.characters.find((c) => c.id === 'a439-amanoeririn')?.castNo).toBe(88);
  });

  // The real-rig spec below is the honest one, but the `want/` VRMs are
  // gitignored, so on CI (and this worktree) it skips. This synthetic twin runs
  // everywhere and is the one that would fail if the gate were removed: a male
  // stage with a real bust chain must stay byte-identical to rest, while the
  // same writer on a female stage still moves.
  it('a male stage with a bust bone writes ZERO, and the same rig as female still moves', () => {
    const root = new THREE.Group();
    const { bone, joint } = fakeJointBone('J_Sec_L_Bust1', new THREE.Quaternion());
    root.add(bone);
    const bounce = new ChestBounce();
    bounce.apply(root, 0, [joint], { male: true }); // collect + latch label
    expect(bounce.hasBustBones()).toBe(true);
    const restPos = bone.position.clone();
    const t = argmax(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC);

    // Every frame of the soft window, driven through the real writer.
    for (let s = 0; s <= SOFT_CHEST_BOUNCE_SEC; s += 1 / 60) {
      bounce.apply(root, chestPokeBounce('chest', s, true), [joint], { male: true });
      expect(bone.quaternion.angleTo(new THREE.Quaternion())).toBe(0);
      expect(bone.position.distanceTo(restPos)).toBe(0);
    }

    // Same writer, same bone, roster label female: the envelope is alive, so the
    // zero above is the GATE and not a dead channel.
    bounce.reset();
    bounce.apply(root, 0, [joint], { male: false });
    bounce.apply(root, chestPokeBounce('chest', t, true), [joint], { male: false });
    expect(bone.quaternion.angleTo(new THREE.Quaternion())).toBeGreaterThan(0.05);
  });

  it.skipIf(!existsSync(MALE_BUST_FIXTURE))(
    'a MALE rig that ships bust bones produces ZERO bust displacement (badge 88)',
    async () => {
      const { vrm, avatar } = await loadAvatar(MALE_BUST_FIXTURE);
      avatar.update(0);
      const stage = { male: rosterGender('a439-amanoeririn') === 'male' };
      expect(stage.male).toBe(true);
      avatar.applyChestBounce(0, stage); // collect the skeleton
      // The rig really does have the chain — otherwise this test would prove
      // nothing at all (the failure mode J-107 was written for).
      expect(avatar.hasBustChain()).toBe(true);

      const busts = bustNodes(vrm.scene);
      expect(busts.length).toBeGreaterThanOrEqual(2);
      const restPos = busts.map((b) => b.getWorldPosition(new THREE.Vector3()));
      const restQ = busts.map((b) => b.quaternion.clone());

      // The whole soft window, at 60 fps, driven through the real writer.
      for (let t = 0; t <= SOFT_CHEST_BOUNCE_SEC; t += 1 / 60) {
        avatar.applyChestBounce(chestPokeBounce('chest', t, true), stage);
        busts.forEach((b, i) => {
          // All three channels: rotation (pitch + yaw) and the rigid lift.
          expect(b.quaternion.angleTo(restQ[i])).toBe(0);
          expect(b.getWorldPosition(new THREE.Vector3()).distanceTo(restPos[i])).toBe(0);
        });
      }
      avatar.applyChestBounce(0, stage);
      busts.forEach((b, i) => {
        expect(b.quaternion.angleTo(restQ[i])).toBe(0);
        expect(b.getWorldPosition(new THREE.Vector3()).distanceTo(restPos[i])).toBe(0);
      });
    },
    60_000,
  );

  it.skipIf(!existsSync(BUST_FIXTURE))(
    'a FEMALE rig with the same bust chain still bounces',
    async () => {
      const { vrm, avatar } = await loadAvatar(BUST_FIXTURE);
      avatar.update(0);
      const stage = { male: rosterGender('a02-shibu') === 'male' };
      expect(stage.male).toBe(false);
      avatar.applyChestBounce(0, stage);
      expect(avatar.hasBustChain()).toBe(true);

      const busts = bustNodes(vrm.scene);
      const restPos = busts.map((b) => b.getWorldPosition(new THREE.Vector3()));
      const t = argmax(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC);
      avatar.applyChestBounce(chestPokeBounce('chest', t, true), stage);
      const moved = Math.max(
        ...busts.map((b, i) =>
          b.getWorldPosition(new THREE.Vector3()).distanceTo(restPos[i]),
        ),
      );
      // J-107's measured surface travel is 7.62 cm on this rig; the pin only has
      // to prove the gate did not take it away.
      expect(moved).toBeGreaterThan(0.02);
      avatar.applyChestBounce(0, stage);
      busts.forEach((b, i) => {
        expect(b.getWorldPosition(new THREE.Vector3()).distanceTo(restPos[i])).toBeLessThan(0.0005);
      });
    },
    60_000,
  );

  it.skipIf(!existsSync(NO_BUST_FIXTURE))(
    'a rig with NO bust bones is unaffected either way — the chest recoil survives',
    async () => {
      const { vrm, avatar } = await loadAvatar(NO_BUST_FIXTURE);
      avatar.update(0);
      // a03-fumiriya is rostered male: this is the "male, no bust chain" case,
      // which must keep the ribcage fallback rather than losing all motion.
      expect(rosterGender('a03-fumiriya')).toBe('male');
      avatar.applyChestBounce(0, { male: true });
      expect(avatar.hasBustChain()).toBe(false);

      const chest = vrm.scene.getObjectByName('J_Bip_C_Chest');
      const upper = vrm.scene.getObjectByName('J_Bip_C_UpperChest');
      expect(chest ?? upper).toBeTruthy();
      const targets = [chest, upper].filter(Boolean) as THREE.Object3D[];
      const rest = targets.map((b) => b.quaternion.clone());
      const t = argmax(softChestBouncePitch, SOFT_CHEST_BOUNCE_SEC);

      const written = (male: boolean) => {
        avatar.applyChestBounce(chestPokeBounce('chest', t, true), { male });
        return targets.map((b) => b.quaternion.clone());
      };
      const asMale = written(true);
      const asFemale = written(false);
      // Identical either way: with no bust chain there is no bust envelope to
      // gate, so J-120 changes nothing on this body (float noise only).
      asMale.forEach((q, i) => expect(q.angleTo(asFemale[i])).toBeLessThan(1e-6));
      // …and the chest lift is still there (not silently disabled with it).
      expect(Math.max(...asMale.map((q, i) => q.angleTo(rest[i])))).toBeGreaterThan(0.1);
      avatar.applyChestBounce(0, { male: true });
    },
    60_000,
  );
});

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
    // J-107 reverses the "at most 1.35× the old motion" half of this pin on
    // purpose: the owner's fifth report is that the bounce is "too weak for me
    // to see", so the envelope must now be clearly bigger than the pre-J-046
    // motion he once called "better" — while the absolute rail below still
    // forbids anything rag-doll shaped.
    expect(newPeakMoved).toBeGreaterThan(oldPeakMoved * 1.5);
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
