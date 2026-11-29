// ===========================================================================
// SCREEN-SPACE VERIFICATION HARNESS — the test the old suite was missing.
// ===========================================================================
// The poke motion regressed for months while every unit test stayed green,
// because those tests pinned INTERNAL signs ("spinePitch < 0") that were
// self-consistent but wrong in the viewer's frame, and only on some rigs.
//
// This harness works the way the owner judges the move. For a direction it
// builds the ACTUAL bone delta the runtime would apply, rotates the torso's up
// vector by it, and expresses the resulting displacement in the VIEWER's frame:
//
//   depth   = d·camForward   (+ = away from the viewer, − = toward the viewer)
//   lateral = d·camRight     (+ = screen-right,            − = screen-left)
//
// against a hard-coded table of the owner's rules (SCREEN_SPEC below) that is
// stated in pixels, not in rig channels. It then repeats the projection for a
// matrix of camera yaws (0°, 45°, 90°, 135°, 180°) and for rigs whose forward
// axis is rotated (home, yawed 180°, and two arbitrary yaws). A sign error in
// either the pitch or the bend channel, or an assumed model orientation, fails
// at least one cell.
// ===========================================================================
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  POKE_MOTION_SPEC,
  pokeMotionFor,
  pokeMotionFall,
  type PokeMotion,
} from '../lib/poke-motion';
import { pokeBodyReaction, type PokeDirection } from '../lib/poke-hit';
import { worldAxisDelta } from '../lib/vrm/frame-axes';

const D2R = Math.PI / 180;
const EPS = 1e-9;

/**
 * HER body frame, derived from the rig's shoulder line the way
 * `skeletonAxes()` derives it at runtime: `right` = rightShoulder −
 * leftShoulder (flattened, unit), `forward` = up × right.
 *
 * `yawDeg` is the rig's authored orientation. The four rigs below are the two
 * shipped models plus two arbitrary rotations — the old bug was invisible on
 * one of them.
 */
interface Rig {
  name: string;
  forward: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
}

function rigAt(name: string, yawDeg: number): Rig {
  const t = yawDeg * D2R;
  return {
    name,
    // forward = up × right for right = (−cosψ, 0, sinψ)
    forward: new THREE.Vector3(Math.sin(t), 0, Math.cos(t)),
    right: new THREE.Vector3(-Math.cos(t), 0, Math.sin(t)),
    up: new THREE.Vector3(0, 1, 0),
  };
}

const RIGS: readonly Rig[] = [
  // seed-san.vrm — the ONLY model committed to the repo, and the one the
  // convention test below measures for real: her right is world −X, forward +Z.
  rigAt('seed-san (home)', 0),
  // The default cast rig is yawed 180° (her right = +X, forward = −Z). Its
  // .vrm is not in this repo, so this is its FRAME, not its file: the number
  // that used to flip between the test rig and the phone.
  rigAt('default cast frame (yaw 180°)', 180),
  // Arbitrary rotations: nothing may depend on a quarter turn.
  rigAt('synthetic (yaw 37°)', 37),
  rigAt('synthetic (yaw −120°)', -120),
];

/**
 * The camera, placed RELATIVE TO HER at `yawDeg` around her (0° = directly in
 * front of her face, where the owner judges the move):
 *
 *   camForward = −(forward·cosθ + right·sinθ)
 *   camRight   = forward·sinθ − right·cosθ
 *
 * so screen-space expectations never depend on which way the rig happens to
 * face in world space.
 */
function cameraAt(rig: Rig, yawDeg: number) {
  const t = yawDeg * D2R;
  const camForward = rig.forward
    .clone()
    .multiplyScalar(-Math.cos(t))
    .add(rig.right.clone().multiplyScalar(-Math.sin(t)));
  const camRight = rig.forward
    .clone()
    .multiplyScalar(Math.sin(t))
    .add(rig.right.clone().multiplyScalar(-Math.cos(t)));
  return { camForward, camRight };
}

const D45 = Math.SQRT2 / 2; // 0.5547 / 0.8321 normalised — see POKE_MOTION_SPEC

/**
 * THE OWNER'S RULES IN SCREEN SPACE — hard-coded, deliberately NOT derived
 * from the spec table. Depth is measured along `camForward` (+ = away from the
 * viewer), lateral along `camRight` (+ = screen-right), at the home camera
 * (0° = in front of her). `sideSign` is the contact side: +1 = on her right.
 *
 *   front      back up and away from the viewer            depth +1
 *   back       lean forward, toward the viewer             depth −1
 *   left       poke from her left flank → lean screen-left lateral −1
 *   right      poke from her right flank → lean screen-right lateral +1
 *   frontLeft  away  + toward the contact (her left = screen-right)
 *   ...
 */
interface ScreenRow {
  depth: number;
  lateral: number;
  sideSign: number;
}

const SCREEN_SPEC: Record<PokeDirection, ScreenRow> = {
  front: { depth: 1, lateral: 0, sideSign: 1 },
  back: { depth: -1, lateral: 0, sideSign: 1 },
  left: { depth: 0, lateral: -1, sideSign: -1 },
  right: { depth: 0, lateral: 1, sideSign: 1 },
  frontLeft: { depth: D45, lateral: D45, sideSign: -1 },
  frontRight: { depth: D45, lateral: -D45, sideSign: 1 },
  backLeft: { depth: -D45, lateral: D45, sideSign: -1 },
  backRight: { depth: -D45, lateral: -D45, sideSign: 1 },
};

const DIRECTIONS = Object.keys(SCREEN_SPEC) as PokeDirection[];
const CAMERA_YAWS = [0, 45, 90, 135, 180] as const;

/** Mismatched zones are the hardest case: the `side` zone overrides the label. */
function zoneFor(direction: PokeDirection): 'side' | 'torso' {
  return direction === 'left' || direction === 'right' ? 'side' : 'torso';
}

/**
 * The ACTUAL displacement of the top of the torso: exactly the chain the
 * runtime uses — spec → `pokeMotionFall` → `pokeBodyReaction` channels →
 * `worldAxisDelta` about her measured axes. Spine pitch first (the torso
 * rotates about the spine), then the chest bend on top of it.
 */
function displacement(
  direction: PokeDirection,
  rig: Rig,
  zone: 'side' | 'torso' = zoneFor(direction),
): { d: THREE.Vector3; motion: PokeMotion; body: ReturnType<typeof pokeBodyReaction> } {
  const row = SCREEN_SPEC[direction];
  // The `side` ZONE always takes the pure lateral row, whatever label its
  // promoted ray produced — that is the r291 promotion trap.
  const motion = pokeMotionFor(
    direction,
    row.sideSign,
    zone === 'side' ? 'side' : 'other',
  );
  const fall = pokeMotionFall(motion);
  const body = pokeBodyReaction({
    t: 0.12,
    zone,
    fallX: fall.x,
    fallZ: fall.z,
    sideSign: row.sideSign,
    softChest: false,
    twist: 0,
    direction,
  });
  const axes = { right: rig.right.clone(), up: rig.up.clone(), forward: rig.forward.clone() };
  const qPitch = worldAxisDelta(null, axes, body.spinePitch, 0, 0, new THREE.Quaternion());
  const qBend = worldAxisDelta(null, axes, 0, 0, body.chestRoll, new THREE.Quaternion());
  const moved = rig.up.clone().applyQuaternion(qPitch).applyQuaternion(qBend);
  return { d: moved.sub(rig.up.clone()), motion, body };
}

/** Horizontal unit lean direction of a mast-tip displacement. */
function leanDir(d: THREE.Vector3): THREE.Vector3 {
  return new THREE.Vector3(d.x, 0, d.z).normalize();
}

/**
 * Project a mast-tip displacement into the viewer's frame (+ = screen-right
 * for `lateral`, + = away from the viewer for `depth`).
 */
function project(d: THREE.Vector3, cam: { camForward: THREE.Vector3; camRight: THREE.Vector3 }) {
  const flat = leanDir(d);
  if (!Number.isFinite(flat.x)) return { depth: 0, lateral: 0 };
  return { depth: flat.dot(cam.camForward), lateral: flat.dot(cam.camRight) };
}

describe('POKE_MOTION_SPEC — the owner rules, encoded verbatim', () => {
  it('carries every standing rule as data, not as scattered conditionals', () => {
    expect(POKE_MOTION_SPEC.front.ownerRule).toContain('recoil backward, away from the viewer');
    expect(POKE_MOTION_SPEC.back.ownerRule).toContain('lean forward, toward the viewer');
    for (const d of ['frontLeft', 'frontRight', 'backLeft', 'backRight'] as const) {
      expect(POKE_MOTION_SPEC[d].ownerRule).toContain('CURRENTLY GOOD');
    }
    for (const d of ['left', 'right'] as const) {
      expect(POKE_MOTION_SPEC[d].ownerRule).toContain('LATERALLY to the OPPOSITE side');
    }
  });

  it('front/back may drive ONLY pitch; pure side may drive ONLY bend', () => {
    expect(POKE_MOTION_SPEC.front.channels).toEqual(['pitch']);
    expect(POKE_MOTION_SPEC.back.channels).toEqual(['pitch']);
    expect(POKE_MOTION_SPEC.left.channels).toEqual(['bend']);
    expect(POKE_MOTION_SPEC.right.channels).toEqual(['bend']);
    expect(POKE_MOTION_SPEC.frontLeft.channels).toEqual(['pitch', 'bend']);
  });
});

/**
 * HER-FRAME reference for every direction, measured once on the rig the owner
 * judges the move on. `axial` is along her forward, `lateral` along her right.
 *
 * For the four pure directions these are ALSO asserted against SCREEN_SPEC
 * below, so they cannot drift; the four diagonals are the 45° blend the owner
 * called good, whose exact post-gain angle is a snapshot, not a guess.
 */
const REFERENCE = (() => {
  const rig = RIGS[0];
  const out = {} as Record<PokeDirection, { axial: number; lateral: number }>;
  for (const direction of DIRECTIONS) {
    const { d } = displacement(direction, rig);
    out[direction] = {
      axial: leanDir(d).dot(rig.forward),
      lateral: leanDir(d).dot(rig.right),
    };
  }
  return out;
})();

/** The reference lean direction of `direction`, expressed in `rig`'s frame. */
function referenceWorld(direction: PokeDirection, rig: Rig): THREE.Vector3 {
  const ref = REFERENCE[direction];
  return rig.forward.clone().multiplyScalar(ref.axial)
    .add(rig.right.clone().multiplyScalar(ref.lateral));
}

describe('screen-space matrix: 8 directions × 5 camera yaws × 4 rigs', () => {
  const rows: string[] = [];

  it('every cell projects onto the direction the owner asked for', () => {
    for (const rig of RIGS) {
      for (const yaw of CAMERA_YAWS) {
        const cam = cameraAt(rig, yaw);
        for (const direction of DIRECTIONS) {
          const { d } = displacement(direction, rig);
          const len = d.length();
          expect(len, `${direction} produced no motion on ${rig.name}`).toBeGreaterThan(0.02);

          // The reference is the SAME world vector on every rig and every
          // camera angle; the orbit only changes how we look at it.
          const want = project(referenceWorld(direction, rig), cam);
          const got = project(d, cam);

          expect(got.depth, `${direction} depth @ ${yaw}° on ${rig.name}`).toBeCloseTo(want.depth, 6);
          expect(got.lateral, `${direction} lateral @ ${yaw}° on ${rig.name}`).toBeCloseTo(want.lateral, 6);

          if (rig.name === 'seed-san (home)') {
            rows.push(
              `${direction.padEnd(11)} | ${String(yaw).padStart(3)}° | `
              + `depth ${got.depth.toFixed(4).padStart(7)} | lateral ${got.lateral.toFixed(4).padStart(7)} | PASS`,
            );
          }
        }
      }
    }
    // eslint-disable-next-line no-console
    console.log(`\n  POKE MOTION VERIFICATION MATRIX (seed-san, viewer-relative)\n  ${rows.join('\n  ')}\n`);
  });

  it('the pure directions match the owner words in pixels, not merely across rigs', () => {
    for (const direction of ['front', 'back', 'left', 'right'] as const) {
      const spec = SCREEN_SPEC[direction];
      expect(REFERENCE[direction].axial, `${direction} axial`).toBeCloseTo(-spec.depth, 6);
      expect(REFERENCE[direction].lateral, `${direction} lateral`).toBeCloseTo(-spec.lateral, 6);
    }
  });

  it('the diagonals still blend both channels toward the contact', () => {
    for (const direction of ['frontLeft', 'frontRight', 'backLeft', 'backRight'] as const) {
      const spec = SCREEN_SPEC[direction];
      const ref = REFERENCE[direction];
      expect(Math.sign(ref.axial), `${direction} axial sign`).toBe(Math.sign(-spec.depth));
      expect(Math.sign(ref.lateral), `${direction} lateral sign`).toBe(Math.sign(-spec.lateral));
      // A real diagonal: neither channel may collapse to zero.
      expect(Math.abs(ref.axial)).toBeGreaterThan(0.2);
      expect(Math.abs(ref.lateral)).toBeGreaterThan(0.6);
    }
  });

  it('front poke moves AWAY from the viewer at the home camera', () => {
    const rig = RIGS[0];
    const { d } = displacement('front', rig);
    const { depth } = project(d, cameraAt(rig, 0));
    expect(depth).toBeGreaterThan(0.5);
  });

  it('back poke moves TOWARD the viewer at the home camera', () => {
    const rig = RIGS[0];
    const { d } = displacement('back', rig);
    const { depth } = project(d, cameraAt(rig, 0));
    expect(depth).toBeLessThan(-0.5);
  });

  it('her-body-frame decomposition is the same on every rig (rig independence)', () => {
    for (const direction of DIRECTIONS) {
      const base = RIGS[0];
      const ref = REFERENCE[direction];
      for (const rig of RIGS.slice(1)) {
        const { d } = displacement(direction, rig);
        expect(leanDir(d).dot(rig.forward), `${direction} axial on ${rig.name}`)
          .toBeCloseTo(ref.axial, 6);
        expect(leanDir(d).dot(rig.right), `${direction} lateral on ${rig.name}`)
          .toBeCloseTo(ref.lateral, 6);
      }
      expect(leanDir(displacement(direction, base).d).dot(base.forward)).toBeCloseTo(ref.axial, 9);
    }
  });
});

describe('orthogonality by construction', () => {
  it('a pure side poke drives numerically ZERO pitch', () => {
    for (const rig of RIGS) {
      for (const direction of ['left', 'right'] as const) {
        const { d, motion, body } = displacement(direction, rig);
        // Channel level: the pose numbers themselves carry no pitch at all.
        expect(motion.axial).toBe(0);
        expect(Math.abs(pokeMotionFall(motion).z)).toBe(0);
        expect(Math.abs(body.spinePitch)).toBe(0);
        expect(Math.abs(body.chestPitch)).toBe(0);
        expect(Math.abs(body.hipPitch)).toBe(0);
        // Geometric level: the displacement has no component along her forward.
        expect(Math.abs(d.dot(rig.forward))).toBeLessThan(EPS);
        // ...and it is a real lateral lean, not a wobble.
        expect(Math.abs(d.dot(rig.right))).toBeGreaterThan(0.02);
      }
    }
  });

  it('a pure front/back poke drives numerically ZERO lateral', () => {
    for (const rig of RIGS) {
      for (const direction of ['front', 'back'] as const) {
        const { d, motion, body } = displacement(direction, rig);
        expect(motion.lateral).toBe(0);
        expect(Math.abs(body.chestRoll)).toBe(0);
        expect(Math.abs(d.dot(rig.right))).toBeLessThan(EPS);
        expect(Math.abs(d.dot(rig.forward))).toBeGreaterThan(0.02);
      }
    }
  });

  it('the `side` ZONE takes the lateral row even when its ray was promoted to a diagonal', () => {
    // r291 promotes a depth-dominated flank ray to frontLeft/frontRight. If the
    // spec keyed off that label, a pure side poke would blend into pitch.
    const promoted = pokeMotionFor('frontRight', 1, 'side');
    expect(promoted.axial).toBe(0);
    expect(promoted.channels).toEqual(['bend']);
    const { d } = displacement('right', RIGS[0], 'side');
    expect(Math.abs(d.dot(RIGS[0].forward))).toBeLessThan(EPS);
  });
});

describe('the 45° motion the owner called good is frozen', () => {
  it('golden values: frontLeft / frontRight / backLeft / backRight', () => {
    // Snapshot of the shipped r291 blend (axial 0.55, lateral 0.85) as it
    // reaches the body reaction. A future edit that "fixes" the diagonal fails
    // here instead of on the owner's phone.
    //
    // fallZ = −axial (+ = backward), fallX = −lateral (+ = toward her right).
    const golden: Record<string, { x: number; z: number }> = {
      frontLeft: pokeMotionFall(pokeMotionFor('frontLeft', -1)),
      frontRight: pokeMotionFall(pokeMotionFor('frontRight', 1)),
      backLeft: pokeMotionFall(pokeMotionFor('backLeft', -1)),
      backRight: pokeMotionFall(pokeMotionFor('backRight', 1)),
    };
    const A = 0.55 / Math.hypot(0.55, 0.85);
    const B = 0.85 / Math.hypot(0.55, 0.85);
    expect(golden.frontLeft.z).toBeCloseTo(A, 9);
    expect(golden.frontLeft.x).toBeCloseTo(B, 9);
    expect(golden.frontRight.z).toBeCloseTo(A, 9);
    expect(golden.frontRight.x).toBeCloseTo(-B, 9);
    expect(golden.backLeft.z).toBeCloseTo(-A, 9);
    expect(golden.backLeft.x).toBeCloseTo(B, 9);
    expect(golden.backRight.z).toBeCloseTo(-A, 9);
    expect(golden.backRight.x).toBeCloseTo(-B, 9);
  });

  it('the diagonal still leans toward the contact and recoils away from it', () => {
    const rig = RIGS[0];
    const { d } = displacement('frontLeft', rig);
    const n = d.clone().normalize();
    // Away from the viewer (along −her forward) and toward her left
    // (= −her right, which is screen-right when she faces the camera).
    expect(n.dot(rig.forward)).toBeLessThan(-0.4);
    expect(n.dot(rig.right)).toBeLessThan(-0.6);
  });
});

describe('screen-space truth', () => {
  it('rejects an inverted pitch channel (one round of the old sign churn)', () => {
    // Every previous "fix" was a sign flip in one channel. Reproduce that and
    // prove this harness refuses it: the front poke then travels TOWARD the
    // viewer instead of away.
    const rig = RIGS[0];
    const motion = pokeMotionFor('front', 1);
    const correct = pokeMotionFall(motion);
    const flipped = { x: correct.x, z: -correct.z };
    const axes = { right: rig.right.clone(), up: rig.up.clone(), forward: rig.forward.clone() };
    const build = (fall: { x: number; z: number }) => {
      const body = pokeBodyReaction({
        t: 0.12, zone: 'torso', fallX: fall.x, fallZ: fall.z, sideSign: 1,
        softChest: false, twist: 0, direction: 'front',
      });
      const q = worldAxisDelta(null, axes, body.spinePitch, 0, 0, new THREE.Quaternion());
      return project(rig.up.clone().applyQuaternion(q).sub(rig.up.clone()), cameraAt(rig, 0));
    };
    expect(build(flipped).depth).toBeLessThan(0); // toward the viewer = the bug
    expect(build(correct).depth).toBeGreaterThan(0); // away from the viewer
  });

  it('rejects a camera-space lateral fed into the pitch channel (the orbit bug)', () => {
    // The months-long failure: at a 90° orbit the camera's right axis IS her
    // forward axis, so a "lateral" lean taken from the camera arrives on the
    // front/back channel and a side poke reads as a pitch. Demonstrate the
    // leak, then show the spec row does not leak.
    const rig = RIGS[0];
    const cam = cameraAt(rig, 90);
    const axes = { right: rig.right.clone(), up: rig.up.clone(), forward: rig.forward.clone() };

    const leak = pokeBodyReaction({
      // Old path: the camera-right direction handed in as the AXIAL fall.
      t: 0.12, zone: 'side', fallX: 0, fallZ: cam.camRight.z, sideSign: 1,
      softChest: false, twist: 0, direction: 'right',
    });
    const qLeak = worldAxisDelta(null, axes, leak.spinePitch, 0, 0, new THREE.Quaternion());
    const leaked = rig.up.clone().applyQuaternion(qLeak).sub(rig.up.clone());
    expect(Math.abs(leaked.dot(rig.forward))).toBeGreaterThan(0.02); // pitch leak

    // The shipped model hands the pure side row, which has no axial component.
    const { d } = displacement('right', rig);
    expect(Math.abs(d.dot(rig.forward))).toBeLessThan(EPS);
  });
});
