import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  LOOK_Y_AIR_ABOVE_CROWN,
  LOOK_Y_MAX,
  LOOK_Y_MIN,
  ORBIT_DIST_MAX,
  ORBIT_DIST_MIN,
  PHI_HOME,
  PHI_MAX,
  PHI_MIN,
  lookCeilingFor,
} from '../lib/orbit-limits';

/** Clamp on main before the first widening. */
const PHI_MIN_PREV = 1.08;
const PHI_MAX_PREV = 2.55;
/** The stop that shipped before J-105 (2026-12-13). */
const PHI_MIN_JOINED = 0.25;

const EYE = Math.PI / 2;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

describe('chat VRM polar orbit', () => {
  it('opens further toward the crown and further toward the feet than the previous clamp', () => {
    expect(PHI_MIN).toBeLessThan(PHI_MIN_PREV);
    expect(PHI_MAX).toBeGreaterThan(PHI_MAX_PREV);
    expect(PHI_MAX - PHI_MIN).toBeGreaterThan(PHI_MAX_PREV - PHI_MIN_PREV);

    // ~28° above → ~84° above; ~56° below → ~76° below.
    expect(toDeg(EYE - PHI_MIN)).toBeGreaterThan(toDeg(EYE - PHI_MIN_PREV) + 40);
    expect(toDeg(PHI_MAX - EYE)).toBeGreaterThan(toDeg(PHI_MAX_PREV - EYE) + 15);
  });

  it('lets the DOWN drag reach overhead — the owner’s "camera higher" (J-105)', () => {
    // Owner 2026-12-13: 「allow me to drag the character lower which means the
    // camera higher to see more of her head」. The old stop left 14° of head
    // unreachable; the new one is inside 6° of straight up.
    expect(PHI_MIN).toBeLessThan(PHI_MIN_JOINED);
    expect(toDeg(PHI_MIN)).toBeLessThan(6);
    // Still off the pole: a drag can approach top-down without flipping.
    expect(PHI_MIN).toBeGreaterThan(0.05);
  });

  it('stays off both poles so lookAt cannot roll or flip the camera', () => {
    // The old check demanded `screen up .y > 0.2`, which is really `sin(phi)` —
    // a proxy that forbade any real overhead shot. The thing that actually
    // breaks at a pole is ROLL, and roll shows up in the screen-RIGHT axis: it
    // must stay horizontal (y = 0) at every polar angle. Measured here at both
    // stops, plus a finite, unit-length basis.
    const camera = new THREE.PerspectiveCamera();
    const target = new THREE.Vector3(0, 1.05, 0);
    const dist = 2.6;
    for (const phi of [PHI_MIN, PHI_MAX]) {
      camera.up.set(0, 1, 0);
      camera.position.set(
        target.x + dist * Math.sin(phi) * Math.sin(0),
        target.y + dist * Math.cos(phi),
        target.z + dist * Math.sin(phi) * Math.cos(0),
      );
      camera.lookAt(target);
      const screenRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const screenUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      expect(Math.abs(screenRight.y), `roll at phi ${phi}`).toBeLessThan(1e-9);
      // Screen up is a real direction, not a degenerate zero vector.
      expect(screenUp.length(), `up at phi ${phi}`).toBeCloseTo(1, 9);
      expect(Number.isFinite(camera.quaternion.w)).toBe(true);
    }
  });

  it('keeps the resting view and a level horizon inside the window', () => {
    expect(PHI_HOME).toBeGreaterThan(PHI_MIN);
    expect(PHI_HOME).toBeLessThan(PHI_MAX);
    expect(EYE).toBeGreaterThan(PHI_MIN);
    expect(EYE).toBeLessThan(PHI_MAX);
  });
});

describe('chat VRM pan window (the other half of the drag)', () => {
  it('reaches her crown so the character can be dragged LOW in the frame', () => {
    // Default rig: hips .796 / chest 1.057 / head bone 1.332, crown ≈ 1.56.
    const CROWN_Y = 1.332 + 0.23;
    expect(LOOK_Y_MAX).toBeGreaterThan(CROWN_Y);
    // It used to stop at 1.28 — above the resting aim by ~7 cm, which is why the
    // downward drag felt like a limit rather than a control.
    expect(LOOK_Y_MAX).toBeGreaterThan(1.28);
    expect(LOOK_Y_MAX - 1.28).toBeGreaterThan(0.25);
  });

  it('still cannot aim past her, and still reaches her knees', () => {
    // A ceiling far above the cast would let the room be dragged into empty air.
    expect(LOOK_Y_MAX).toBeLessThan(1.9);
    expect(LOOK_Y_MIN).toBeGreaterThan(0);
    expect(ORBIT_DIST_MIN).toBeLessThan(ORBIT_DIST_MAX);
  });

  it('raises the ceiling with the rig, and only then (J-118)', () => {
    // The resting aim is the FACE now, so a 2.03 m rig aims at ~1.7 m and a
    // 3.21 m rig at ~2.7 m. A flat 1.62 m clamp would yank both back onto the
    // chest and put the head off the top of the frame again — the owner's bug.
    expect(lookCeilingFor(null)).toBe(LOOK_Y_MAX);
    expect(lookCeilingFor(Number.NaN)).toBe(LOOK_Y_MAX);
    // A rig no taller than the default cast keeps exactly the J-105 window.
    expect(lookCeilingFor(1.55)).toBe(LOOK_Y_MAX);
    // THE exact guard for the shipped seed cast (its measured hair top is
    // 1.580 m, `measureVrmHead`): on that crown the ceiling must be the
    // constant BIT FOR BIT, not merely "at least" it. This is the line that
    // fails first if a later face-anchor change lowers LOOK_Y_MAX or lets the
    // per-rig rule shave the owner-approved J-105 window on the 1.6 m cast.
    expect(lookCeilingFor(1.58)).toBe(LOOK_Y_MAX);
    expect(lookCeilingFor(LOOK_Y_MAX - LOOK_Y_AIR_ABOVE_CROWN)).toBe(LOOK_Y_MAX);
    // A tall rig's ceiling clears its own face, with the same 4 cm of air.
    expect(lookCeilingFor(2.032)).toBeCloseTo(2.072, 6);
    expect(lookCeilingFor(3.209)).toBeCloseTo(3.249, 6);
    // …and a corrupt crown cannot open an unbounded pan into empty air.
    expect(lookCeilingFor(99)).toBe(3.6);
    // The constant itself never shrank: J-105's approved range is intact.
    expect(LOOK_Y_MAX).toBe(1.62);
    expect(LOOK_Y_AIR_ABOVE_CROWN).toBe(0.04);
  });
});

