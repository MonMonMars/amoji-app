/**
 * Owner 2026-11-29 — the side rule, redefined:
 *
 *   "the side poke become blended to front or back, side poke should blend to
 *    the other side"
 *
 * A side poke now recoils AWAY from the poked side, in the CHARACTER frame:
 * poke her left flank → she leans to her right. It is the same "recoil along
 * the punch" rule the front/back axis uses, so all four directions share one
 * convention. Two things are pinned here:
 *
 *   1. the side zone is wide enough that a flank a human calls "the side"
 *      resolves lateral — measured against the shipped VRM's torso
 *      (a ≈ 0.17 m half-width, b ≈ 0.13 m half-depth), not a feel number;
 *   2. the lateral lean direction and the axial (front/back) numbers. The
 *      axial half now takes the same mirror as the axial zones, so a side
 *      poke no longer blends into front/back.
 *
 * This file used to pin the R13 "lean toward the finger" rule (#409/#434).
 * The owner has since asked for the opposite; the old pin is superseded, not
 * "fixed to match a guess" — see lib/poke-hit.ts' convention header.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  classifyPoke,
  flipPokeFallToFingerSide,
  pokeBodyReaction,
} from '../lib/poke-hit';
import { pokeMotionFor, pokeMotionFall } from '../lib/poke-motion';
import { pokeSectionBodyReaction, resolvePokeSection } from '../lib/poke-zones';

const root = path.resolve(import.meta.dirname, '..');

// Seed-san bind-pose frame measured from public/models/seed-san.vrm.
// Left shoulder is +X and right is −X, so the character's right = screen-left
// (the camera sits on +Z): rightN = (−1, 0), forward = (0, +1).
const HIPS = { x: 0, y: 0.796, z: -0.034 };
const HEAD = { x: 0, y: 1.332, z: -0.012 };
const CHEST = { x: 0, y: 1.056, z: -0.009 };
const LEFT_SHOULDER = { x: 0.043, y: 1.266, z: 0.019 };
const RIGHT_SHOULDER = { x: -0.043, y: 1.266, z: 0.019 };
const CAMERA_RIGHT = { x: 1, z: 0 };
const CAMERA_DIST = 2.4;

// Torso ellipse sampled from the bind-pose vertex bands (see poke-hit.ts).
const HALF_WIDTH = 0.17;
const HALF_DEPTH = 0.13;

/** Front surface point of the torso ellipse at a given lateral offset. */
function torsoSurface(x: number, y = CHEST.y) {
  const t = Math.min(1, Math.abs(x) / HALF_WIDTH);
  const z = HIPS.z + HALF_DEPTH * Math.cos(Math.asin(t));
  return { x, y, z };
}

/** Ray from a camera 2.4 m in front of the chest toward the contact. */
function cameraRay(hit: { x: number; y: number; z: number }) {
  const dx = hit.x;
  const dz = hit.z - (CHEST.z + CAMERA_DIST);
  const len = Math.hypot(dx, dz);
  return { x: dx / len, y: 0, z: dz / len };
}

function classifyAt(hit: { x: number; y: number; z: number }) {
  return classifyPoke(hit, HIPS, HEAD, CHEST, LEFT_SHOULDER, RIGHT_SHOULDER, {
    rayDir: cameraRay(hit),
  });
}

/**
 * Exactly the CompanionCanvas conversion: classified poke → spec row → the
 * one fall pair in HER frame. A lateral zone takes the pure-lateral row, so
 * its axial component is exactly zero.
 */
function canvasFall(hit: { x: number; y: number; z: number }, _leanSide: number) {
  const cls = classifyAt(hit);
  const lateralOnly =
    cls.zone === 'side' || cls.zone === 'armL' || cls.zone === 'armR' || cls.zone === 'hand';
  const motion = pokeMotionFor(cls.direction, cls.sideSign, lateralOnly ? 'side' : 'other');
  const bodyFall = pokeMotionFall(motion);
  return { cls, fall: bodyFall, bodyFall };
}

describe('side zone width (VRM geometry)', () => {
  it('classifies a half-width flank as side, not front or back', () => {
    // 85 mm = half of the 170 mm torso half-width, still on the visible front
    // surface (z ≈ +0.079 m in front of the hips bone).
    // Direction = where the poke came FROM, in the directionFromOctant
    // convention: this contact is on her RIGHT (s > 0), so it is front-RIGHT.
    const halfFlank = classifyAt(torsoSurface(-HALF_WIDTH / 2));
    expect(halfFlank.zone).toBe('side');
    expect(halfFlank.direction).toBe('frontRight');

    const midFlank = classifyAt(torsoSurface(-0.075));
    expect(midFlank.zone).toBe('side');
    expect(['frontRight', 'right', 'backRight']).toContain(midFlank.direction);

    // A dead-centre tap is still a chest/front poke, not a side one.
    const centre = classifyAt(torsoSurface(0));
    expect(centre.zone).toBe('chest');
    expect(centre.direction).toBe('front');

    // Well inside the flank (35% of the half-width) stays axial.
    const inner = classifyAt(torsoSurface(-0.06));
    expect(inner.zone).not.toBe('side');
  });

  it('widens the old 0.9 ratio without collapsing the dead-centre guard', () => {
    // Owner case: x = 75 mm, front-surface f ≈ 117 mm. The old ratio called
    // this front (0.075 < 0.9 × 0.117); the geometry ratio calls it side.
    const hit = torsoSurface(-0.075);
    const f = hit.z - HIPS.z;
    expect(Math.abs(hit.x)).toBeLessThan(0.9 * f);
    expect(Math.abs(hit.x)).toBeGreaterThan(0.55 * f);
    expect(classifyAt(hit).zone).toBe('side');
    // 40 mm of dead centre remains the minimum lateral offset.
    expect(classifyAt(torsoSurface(-0.03)).zone).not.toBe('side');
  });

  it('mirrors the side zone on the other flank', () => {
    const right = classifyAt(torsoSurface(HALF_WIDTH / 2));
    expect(right.zone).toBe('side');
    // World +X is her LEFT, so this is a poke from her front-left.
    expect(right.direction).toBe('frontLeft');
    expect(right.sideSign).toBe(-1);
  });

  it('promotes a depth-dominated ray octant to the contact diagonal', () => {
    // The camera ray for a flank tap is almost pure −Z (front); the lateral
    // octant has to come from the contact offset, or labels/voices read front.
    // The contact offset carries the side of the BODY she was poked on, and
    // the octant convention says a poke from her front-right lands on her
    // right (s > 0). r291 had this reversed and played the other side's voice.
    const cls = classifyAt(torsoSurface(-0.15));
    expect(cls.impulse.z).toBeLessThan(-0.99);
    expect(Math.abs(cls.impulse.x)).toBeLessThan(0.1);
    expect(cls.direction).toBe('frontRight');
    expect(cls.zone).toBe('side');
  });
});

describe('lateral lean recoils away from the poked side', () => {
  it('screen-left tap leans to her right (numeric fields, not just a difference)', () => {
    const { cls, fall, bodyFall } = canvasFall(torsoSurface(-0.15), -1);
    expect(cls.zone).toBe('side');
    // A screen-left contact is her RIGHT flank; the body leaves toward her
    // LEFT = world +X = screen-right. That is "the other side".
    expect(fall.x).toBeCloseTo(1, 12);
    // Pure side: the axial half is EXACTLY zero, never a front/back blend.
    expect(Math.abs(bodyFall.z)).toBe(0);

    const section = resolvePokeSection('side', cls.direction);
    // Screen-left is character-RIGHT face-on → a front-right poke.
    expect(section.angle).toBe('frontRight');
    const body = pokeSectionBodyReaction({
      t: 0.12,
      section,
      hitZone: 'side',
      fallX: bodyFall.x,
      fallZ: bodyFall.z,
      sideSign: cls.sideSign,
      softChest: false,
      twist: 0,
    });
    // Positive chestRoll = world +Z rotation = top toward −X = screen-left.
    // The screen-left tap recoils screen-RIGHT, so the roll is negative.
    expect(body.chestRoll).toBeLessThan(-0.6);
    expect(body.headZ).toBeLessThan(-0.03);
    expect(body.hipRoll).toBeLessThan(-0.12);
    expect(body.hipShiftX).toBeGreaterThan(0);
    // Zero pitch: a pure side poke must not blend into the front/back axis.
    expect(Math.abs(body.spinePitch)).toBe(0);
    expect(Math.abs(body.chestPitch)).toBe(0);
    // Near arm is the character-right arm (the poked flank, screen-left).
    expect(Math.abs(body.rArmX)).toBeGreaterThan(Math.abs(body.lArmX));
    expect(Math.abs(body.rArmX)).toBeGreaterThan(0.8);
  });

  it('screen-right tap is the exact mirror', () => {
    const { cls, fall, bodyFall } = canvasFall(torsoSurface(0.15), 1);
    expect(cls.zone).toBe('side');
    expect(fall.x).toBeCloseTo(-1, 12);

    const section = resolvePokeSection('side', cls.direction);
    // Screen-right is character-LEFT face-on → a front-left poke.
    expect(section.angle).toBe('frontLeft');
    const body = pokeSectionBodyReaction({
      t: 0.12,
      section,
      hitZone: 'side',
      fallX: bodyFall.x,
      fallZ: bodyFall.z,
      sideSign: cls.sideSign,
      softChest: false,
      twist: 0,
    });
    expect(body.chestRoll).toBeGreaterThan(0.6);
    expect(body.headZ).toBeGreaterThan(0.03);
    expect(body.hipRoll).toBeGreaterThan(0.12);
    expect(body.hipShiftX).toBeLessThan(0);
    expect(Math.abs(body.spinePitch)).toBe(0);
    expect(Math.abs(body.lArmX)).toBeGreaterThan(Math.abs(body.rArmX));
    expect(Math.abs(body.lArmX)).toBeGreaterThan(0.8);

    // Same gesture, mirrored: not merely an opposite sign on one field.
    const left = canvasFall(torsoSurface(-0.15), -1);
    const leftBody = pokeSectionBodyReaction({
      t: 0.12,
      section: resolvePokeSection('side', left.cls.direction),
      hitZone: 'side',
      fallX: left.bodyFall.x,
      fallZ: left.bodyFall.z,
      sideSign: left.cls.sideSign,
      softChest: false,
      twist: 0,
    });
    expect(body.chestRoll).toBeCloseTo(-leftBody.chestRoll, 6);
    expect(body.headZ).toBeCloseTo(-leftBody.headZ, 6);
    expect(body.spinePitch).toBeCloseTo(leftBody.spinePitch, 6);
  });

  it('a pure side view has ZERO pitch: no front/back blend at all', () => {
    // Camera orbited 90° onto her flank: the ray is lateral, so the recoil
    // is lateral and the axial channels must stay exactly at zero. This is
    // the row the owner is complaining about ("side poke become blended to
    // front or back").
    const motion = pokeMotionFor('left', -1, 'side');
    const bodyFall = pokeMotionFall(motion);
    expect(bodyFall.z).toBe(0);
    const body = pokeSectionBodyReaction({
      t: 0.12,
      section: resolvePokeSection('side', 'left'),
      hitZone: 'side',
      fallX: bodyFall.x,
      fallZ: bodyFall.z,
      sideSign: -1,
      softChest: false,
      twist: 0,
    });
    expect(body.spinePitch).toBeCloseTo(0, 12);
    expect(body.chestPitch).toBeCloseTo(0, 12);
    expect(body.hipPitch).toBeCloseTo(0, 12);
    expect(body.headX).toBeCloseTo(0, 12);
    expect(Math.abs(body.chestRoll)).toBeGreaterThan(0.6);
  });

  it('the finger-side anchor survives for AXIAL pokes only', () => {
    // A ray/normal/frame that hands an axial fall a +X lateral on a
    // screen-left tap must not lean her right. The axial component survives.
    const inverted = { x: 0.6, z: -0.8 };
    const fixed = flipPokeFallToFingerSide(inverted, CAMERA_RIGHT, -1);
    expect(fixed.x).toBeCloseTo(-0.6, 12);
    expect(fixed.z).toBeCloseTo(-0.8, 12);
    expect(Math.hypot(fixed.x, fixed.z)).toBeCloseTo(1, 12);

    // Already-correct sign is a no-op in both directions.
    expect(flipPokeFallToFingerSide(inverted, CAMERA_RIGHT, 1)).toEqual(inverted);
    expect(flipPokeFallToFingerSide(fixed, CAMERA_RIGHT, -1)).toEqual(fixed);

    const body = (fall: { x: number; z: number }) => pokeBodyReaction({
      t: 0.12, zone: 'side', fallX: fall.x, fallZ: fall.z, sideSign: 1,
      softChest: false, twist: 0, direction: 'left',
    });
    const wrong = body(inverted);
    const right = body(fixed);
    // Lateral flips...
    expect(Math.sign(right.chestRoll)).toBe(-Math.sign(wrong.chestRoll));
    expect(Math.sign(right.headZ)).toBe(-Math.sign(wrong.headZ));
    expect(Math.sign(right.hipShiftX)).toBe(-Math.sign(wrong.hipShiftX));
    // ...and the axial lean is identical (front/back untouched).
    expect(right.spinePitch).toBeCloseTo(wrong.spinePitch, 12);
    expect(right.chestPitch).toBeCloseTo(wrong.chestPitch, 12);
    expect(right.headX).toBeCloseTo(wrong.headX, 12);
    expect(right.hipPitch).toBeCloseTo(wrong.hipPitch, 12);
    expect(right.hipShiftZ).toBeCloseTo(wrong.hipShiftZ, 12);
  });
});

describe('front/back axial numbers: front pinned, back is its exact mirror', () => {
  it('centre front/back axial numbers are unchanged', () => {
    // The same expectations as poke-hit.test.ts — duplicated so a lateral
    // change that touches the axial path fails here too.
    const front = pokeBodyReaction({
      t: 0.1, zone: 'torso',
      fallX: pokeMotionFall(pokeMotionFor('front', 1)).x,
      fallZ: pokeMotionFall(pokeMotionFor('front', 1)).z,
      sideSign: 1, softChest: false, twist: 0, direction: 'front',
    });
    const back = pokeBodyReaction({
      t: 0.1, zone: 'torso',
      fallX: pokeMotionFall(pokeMotionFor('back', 1)).x,
      fallZ: pokeMotionFall(pokeMotionFor('back', 1)).z,
      sideSign: 1, softChest: false, twist: 0, direction: 'back',
    });
    // spinePitch < 0 = the chest travels backward, away from a viewer in front.
    expect(front.spinePitch).toBeCloseTo(-0.6527, 3);
    expect(front.headX).toBeCloseTo(-0.1795, 3);
    expect(front.hipPitch).toBeCloseTo(-0.3916, 3);
    // Owner 2026-11-26: the back lean is the front lean negated (was −0.6500 /
    // −0.1369 — a separately-tuned, quieter back recipe, i.e. not a mirror).
    expect(back.spinePitch).toBeCloseTo(-front.spinePitch, 12);
    expect(back.headX).toBeCloseTo(-front.headX, 12);
  });

  it('the finger-side anchor is a no-op on a centred front/back fall', () => {
    for (const leanSide of [-1, 1]) {
      expect(flipPokeFallToFingerSide({ x: 0, z: -1 }, CAMERA_RIGHT, leanSide))
        .toEqual({ x: 0, z: -1 });
      expect(flipPokeFallToFingerSide({ x: 0, z: 1 }, CAMERA_RIGHT, leanSide))
        .toEqual({ x: 0, z: 1 });
    }
  });

  it('a front chest poke through the section path keeps its axial numbers', () => {
    const { fall } = canvasFall(torsoSurface(0), 1);
    expect(fall.x).toBeCloseTo(0, 12);
    expect(fall.z).toBeCloseTo(1, 12);
    const body = pokeSectionBodyReaction({
      t: 0.1,
      section: resolvePokeSection('chest', 'front'),
      hitZone: 'chest',
      fallX: fall.x,
      fallZ: fall.z,
      sideSign: 1,
      softChest: false,
      twist: 0,
    });
    // Pinned r290 section-path output (shoulder_chest band scale), mirrored
    // by the one conversion: spinePitch < 0 = chest away from the viewer.
    expect(body.spinePitch).toBeCloseTo(-0.341, 3);
    expect(body.chestPitch).toBeCloseTo(-0.5847, 3);
    expect(body.headX).toBeCloseTo(-0.0408, 3);
    expect(body.hipPitch).toBeCloseTo(-0.0997, 3);
    expect(body.chestRoll).toBeCloseTo(0, 12);
  });
});

describe('CompanionCanvas wiring', () => {
  it('builds the lateral fall in the character frame and anchors only axial pokes', () => {
    const canvas = readFileSync(path.join(root, 'components/CompanionCanvas.tsx'), 'utf8');
    expect(canvas).toMatch(/lateralFallTowardScreenSide\s*\(/);
    expect(canvas).toMatch(/screenPointerSideSign\s*\(/);
    expect(canvas).toMatch(/directionFromAxes/);
    // MOTION comes from the spec table, through the ONE conversion, and the
    // canvas never re-derives a sign from the camera or the finger.
    expect(canvas).toMatch(/pokeMotionFor\(/);
    expect(canvas).toMatch(/pokeMotionFall\(/);
    expect(canvas).not.toMatch(/axialRecoilFall|lateralPokeFall/);
    // The camera-space finger anchor may only touch the label vector.
    const anchorAt = canvas.indexOf('flipPokeFallToFingerSide(pokeFallDir');
    expect(anchorAt).toBeGreaterThan(0);
    const motionAt = canvas.indexOf('pokeMotionFall(pokeMotion)');
    expect(motionAt).toBeGreaterThan(anchorAt);
  });
});
