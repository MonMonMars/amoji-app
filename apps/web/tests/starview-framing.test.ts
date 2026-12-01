/**
 * r2026-12-01.341 — the watch-the-stars close-up (A) and the closer startup
 * framing (B).
 *
 * These are the pure numbers behind both shots: the named framings in
 * lib/camera-frame.ts, the eased enter/exit blend, the additive head tilt and
 * its sky-orientation mapping. No WebGL context, no React, no wall clock —
 * exactly the parts that can regress silently while the composition still
 * "looks fine" on one screen.
 *
 * Cropping is pinned by projecting hostile geometry (a generous head box, the
 * crown of the hair) through a REAL THREE.PerspectiveCamera configured exactly
 * the way CompanionCanvas.applyCamera configures it, at phone, small-phone and
 * desktop aspects. That is the closest this suite can get to "the head is not
 * cut off"; whether she *reads* as watching upward is a visual call that needs
 * a screen (see docs/PHONE_SMOKE.md).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  CHAT_CAMERA_FOV,
  CHAT_HOME_CROWN_MARGIN_M,
  CHAT_HOME_DIST_GUARD_MAX,
  CHAT_HOME_DIST_MIN,
  DEFAULT_CAMERA_HOME,
  HEAD_HALF_DEPTH_M,
  HEAD_TOP_FROM_BONE_M,
  STARGAZING_CAMERA,
  STARGAZING_DIST,
  STARGAZING_FOV,
  STARGAZING_HEAD_PITCH,
  STARGAZING_HEAD_PITCH_MAX,
  STARGAZING_HEAD_YAW_MAX,
  STARGAZING_LOOK_UP,
  STARGAZING_REF_ASPECT,
  STARGAZING_REF_HEAD_Y,
  STARGAZING_SIDE,
  STARGAZING_SKY_ALT_DEG_DEFAULT,
  STARGAZING_THETA,
  STARVIEW_EASE_MS,
  blendFraming,
  chatHome,
  defaultChatFraming,
  framingCameraPosition,
  sampleStarviewTween,
  skyAltitudeDeg,
  skyAzimuthDeg,
  startStarviewTween,
  stargazingFraming,
  stargazingHeadPitch,
  stargazingHeadPitchForSky,
  stargazingHeadYaw,
  upperBodyHome,
  wrapDeg,
  type CameraHome,
} from '../lib/camera-frame';
import { PHI_HOME } from '../lib/orbit-limits';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

/** Rough human head bone → chin, metres (the "how big is her head" unit). */
const HEAD_M = 0.23;

/** Reference cast used by upperBodyHome's own tuning. */
const REF_BONES = { hipsY: 0.95, chestY: 1.25, headY: 1.55 };
/** The resting distance every build before r341 shipped. */
const OLD_DEFAULT_DIST = 2.15;

/** iPhones portrait, iPhone SE portrait, a wide desktop window. */
const PHONE_ASPECT = 375 / 812;
const SMALL_PHONE_ASPECT = 375 / 667;
const DESKTOP_ASPECT = 1440 / 900;

const frameHeightAt = (dist: number, fovDeg = STARGAZING_FOV) =>
  2 * dist * Math.tan((fovDeg * Math.PI) / 360);

const halfWidthAt = (dist: number, aspect: number, fovDeg = STARGAZING_FOV) =>
  dist * Math.tan((fovDeg * Math.PI) / 360) * aspect;

// ---------------------------------------------------------------------------
// Camera harness — mirrors CompanionCanvas.applyCamera exactly:
//   camera.position = look + dist · (sinφ·sinθ, cosφ, sinφ·cosθ)
//   camera.lookAt(look)
// ---------------------------------------------------------------------------
function orbitCamera(home: CameraHome, aspect: number, theta = 0, phi = PHI_HOME) {
  const cam = new THREE.PerspectiveCamera(CHAT_CAMERA_FOV, aspect, 0.1, 20);
  cam.position.set(
    home.lookX + home.dist * Math.sin(phi) * Math.sin(theta),
    home.lookY + home.dist * Math.cos(phi),
    home.dist * Math.sin(phi) * Math.cos(theta),
  );
  cam.lookAt(home.lookX, home.lookY, 0);
  cam.updateMatrixWorld(true);
  return cam;
}

function starCamera(aspect: number, headY = STARGAZING_REF_HEAD_Y) {
  const f = stargazingFraming(headY, aspect);
  const cam = new THREE.PerspectiveCamera(STARGAZING_FOV, aspect, 0.1, 20);
  const p = framingCameraPosition(f);
  cam.position.set(p.x, p.y, p.z);
  cam.lookAt(f.lookX, f.lookY, f.lookZ);
  cam.updateMatrixWorld(true);
  return cam;
}

const ndcOf = (cam: THREE.PerspectiveCamera, v: THREE.Vector3) =>
  v.clone().project(cam);

/**
 * Worst-case head silhouette for a side profile, as an ellipsoid around the
 * head bone, rotated by the stargazing chin-up pitch. Sampling the surface
 * beats a box: the box's far corner is empty space, the skull is round.
 */
function headEllipsoidNdc(
  cam: THREE.PerspectiveCamera,
  headBone: THREE.Vector3,
  pitch: number,
) {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    // Local circle in her sagittal plane: forward (z) by depth, up (y) by height.
    const z0 = Math.cos(a) * HEAD_HALF_DEPTH_M;
    const y0 = Math.sin(a) * HEAD_TOP_FROM_BONE_M;
    // Chin-up rotation about her right axis (world X for a +Z facing cast).
    const z = z0 * Math.cos(pitch) - y0 * Math.sin(pitch);
    const y = y0 * Math.cos(pitch) + z0 * Math.sin(pitch);
    const p = ndcOf(cam, new THREE.Vector3(headBone.x, headBone.y + y, headBone.z + z));
    out.push({ x: p.x, y: p.y });
  }
  return out;
}

const maxAbs = (ns: { x: number; y: number }[]) => ({
  x: Math.max(...ns.map((n) => Math.abs(n.x))),
  y: Math.max(...ns.map((n) => Math.abs(n.y))),
});

// ---------------------------------------------------------------------------
// A. Star-watching close-up
// ---------------------------------------------------------------------------
describe('stargazing framing (named constant)', () => {
  it('is a frozen, pure value', () => {
    expect(Object.isFrozen(STARGAZING_CAMERA)).toBe(true);
    // The reference constant is exactly what the function derives for the
    // reference phone / average head — no hidden second tuning table.
    expect(STARGAZING_CAMERA).toEqual(
      stargazingFraming(STARGAZING_REF_HEAD_Y, STARGAZING_REF_ASPECT),
    );
  });

  it('puts the lens beside her, level with her face, one short step away', () => {
    const cam = framingCameraPosition(STARGAZING_CAMERA);
    // Side view: the lens is a full stride out along her +X, not in front.
    expect(Math.abs(cam.x)).toBeGreaterThan(0.8);
    expect(Math.abs(cam.z - STARGAZING_CAMERA.lookZ)).toBeLessThan(0.02);
    expect(Math.abs(cam.x)).toBeGreaterThan(Math.abs(cam.z));
    // "Roughly level with her face" — polar angle ~= π/2.
    expect(Math.abs(cam.y - STARGAZING_CAMERA.lookY)).toBeLessThan(0.05);
    // Near head height (head bone + a hair), not a distant full-body shot.
    expect(Math.abs(cam.y - STARGAZING_REF_HEAD_Y)).toBeLessThan(0.12);
    expect(STARGAZING_DIST).toBeLessThanOrEqual(1.3);
    expect(STARGAZING_THETA).toBeCloseTo(Math.PI / 2);
  });

  it('makes her head genuinely big in frame — 1.5x the resting portrait', () => {
    const starShare = HEAD_M / frameHeightAt(STARGAZING_DIST);
    const restShare = HEAD_M / frameHeightAt(OLD_DEFAULT_DIST);
    // Concrete: ~30 % of the frame height at 1.2 m, vs ~17 % at the old 2.15 m.
    expect(starShare).toBeGreaterThan(0.28);
    expect(starShare).toBeLessThan(0.34);
    expect(starShare / restShare).toBeGreaterThan(1.5);
    // The aim is above the head bone, so her head sits LOW and the sky above
    // the shot stays open.
    expect(STARGAZING_CAMERA.lookY).toBeCloseTo(
      STARGAZING_REF_HEAD_Y + STARGAZING_LOOK_UP,
      6,
    );
  });

  it('places her off-centre — lookZ is a real side offset, not a rounding error', () => {
    // Camera sits at +X, so screen-right is −Z and a +Z look target drops her
    // onto the right of frame.
    expect(STARGAZING_CAMERA.lookZ).toBeGreaterThan(0);
    const halfW = halfWidthAt(STARGAZING_DIST, STARGAZING_REF_ASPECT);
    expect(STARGAZING_CAMERA.lookZ / halfW).toBeCloseTo(STARGAZING_SIDE);
    // Her head centre lands right of centre on BOTH a phone and a desktop
    // window: the offset is a fraction of the visible width, not a fixed metre.
    for (const aspect of [PHONE_ASPECT, DESKTOP_ASPECT]) {
      const f = stargazingFraming(STARGAZING_REF_HEAD_Y, aspect);
      expect(f.lookZ / halfWidthAt(STARGAZING_DIST, aspect)).toBeCloseTo(STARGAZING_SIDE);
      expect(STARGAZING_SIDE).toBeGreaterThan(0.12);
    }
    // …and it leaves open sky on the side she is facing (frame-left).
    const cam = starCamera(PHONE_ASPECT);
    const noseTip = ndcOf(
      cam,
      new THREE.Vector3(0, STARGAZING_REF_HEAD_Y, HEAD_HALF_DEPTH_M),
    );
    expect(noseTip.x).toBeLessThan(-0.35);
  });

  it('never crops her head at the close-up distance (phone + desktop)', () => {
    for (const aspect of [PHONE_ASPECT, SMALL_PHONE_ASPECT, DESKTOP_ASPECT]) {
      for (const pitch of [0, STARGAZING_HEAD_PITCH]) {
        const cam = starCamera(aspect);
        const box = maxAbs(
          headEllipsoidNdc(cam, new THREE.Vector3(0, STARGAZING_REF_HEAD_Y, 0), pitch),
        );
        const label = `aspect=${aspect.toFixed(3)} pitch=${pitch}`;
        expect(box.x, label).toBeLessThan(0.98);
        expect(box.y, label).toBeLessThan(0.98);
      }
    }
  });

  it('keeps short and tall cast uncropped too', () => {
    for (const headY of [1.3, 1.7, 1.9]) {
      for (const aspect of [PHONE_ASPECT, DESKTOP_ASPECT]) {
        const cam = starCamera(aspect, headY);
        const box = maxAbs(headEllipsoidNdc(cam, new THREE.Vector3(0, headY, 0), STARGAZING_HEAD_PITCH));
        const label = `headY=${headY} aspect=${aspect.toFixed(3)}`;
        expect(box.x, label).toBeLessThan(0.98);
        expect(box.y, label).toBeLessThan(0.98);
      }
    }
  });
});

describe('stargazingFraming (pure function)', () => {
  it('is deterministic and never mutates its inputs', () => {
    const input = { headY: 1.48, aspect: 0.5 };
    const frozen = { ...input };
    const a = stargazingFraming(input.headY, input.aspect);
    const b = stargazingFraming(input.headY, input.aspect);
    expect(a).toEqual(b);
    expect(a).not.toBe(b);
    expect(input).toEqual(frozen);
  });

  it('tracks the cast head height instead of assuming one', () => {
    const short = stargazingFraming(1.3, 0.46);
    const tall = stargazingFraming(1.7, 0.46);
    expect(short.lookY).toBeLessThan(tall.lookY);
    // Same head-to-frame relationship on both rigs.
    expect(short.lookY - 1.3).toBeCloseTo(tall.lookY - 1.7);
    expect(short.dist).toBe(tall.dist);
  });

  it('keeps the side offset proportional to the visible width', () => {
    const portrait = stargazingFraming(1.45, 0.46);
    const wide = stargazingFraming(1.45, 1.6);
    expect(wide.lookZ).toBeGreaterThan(portrait.lookZ);
    expect(wide.lookY).toBe(portrait.lookY);
    expect(wide.lookZ / halfWidthAt(STARGAZING_DIST, 1.6)).toBeCloseTo(
      portrait.lookZ / halfWidthAt(STARGAZING_DIST, 0.46),
    );
  });

  it('falls back and clamps instead of producing NaN', () => {
    const noHead = stargazingFraming(Number.NaN, Number.NaN);
    expect(noHead).toEqual(STARGAZING_CAMERA);
    const junk = stargazingFraming(-99, -1);
    for (const v of Object.values(junk)) expect(Number.isFinite(v)).toBe(true);
    const absurd = stargazingFraming(99, 99);
    for (const v of Object.values(absurd)) expect(Number.isFinite(v)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// A2. The head follows the SKY, within hard clamps
// ---------------------------------------------------------------------------
describe('head pitch follows the sky orientation', () => {
  it('reads altitude from every field name the sky module might use', () => {
    expect(skyAltitudeDeg({ altitudeDeg: 42 })).toBe(42);
    expect(skyAltitudeDeg({ altitude: 42 })).toBe(42);
    expect(skyAltitudeDeg({ altDeg: 42 })).toBe(42);
    expect(skyAltitudeDeg({ centerAltitudeDeg: 42 })).toBe(42);
    // Nothing usable ⇒ null ⇒ the fallback pose, never a broken neck.
    expect(skyAltitudeDeg(null)).toBeNull();
    expect(skyAltitudeDeg(undefined)).toBeNull();
    expect(skyAltitudeDeg({})).toBeNull();
    expect(skyAltitudeDeg({ altitudeDeg: Number.NaN })).toBeNull();
    expect(skyAltitudeDeg({ altitudeDeg: '40' })).toBeNull();
    // Out-of-range numbers are clamped, not passed through.
    expect(skyAltitudeDeg({ altitudeDeg: 500 })).toBe(90);
    expect(skyAltitudeDeg({ altitudeDeg: -500 })).toBe(-90);
  });

  it('falls back to ~40 degrees above the horizon when no orientation exists', () => {
    expect(STARGAZING_SKY_ALT_DEG_DEFAULT).toBeGreaterThanOrEqual(35);
    expect(STARGAZING_SKY_ALT_DEG_DEFAULT).toBeLessThanOrEqual(45);
    // The fallback pose IS the shipped constant — one number, no second table.
    expect(stargazingHeadPitchForSky(null, 1, 0)).toBeCloseTo(STARGAZING_HEAD_PITCH, 6);
    expect(stargazingHeadPitch(1, 0)).toBeCloseTo(STARGAZING_HEAD_PITCH, 6);
    expect(stargazingHeadPitchForSky(undefined, 1, 0)).toBeCloseTo(STARGAZING_HEAD_PITCH, 6);
    expect(stargazingHeadPitchForSky(Number.NaN, 1, 0)).toBeCloseTo(STARGAZING_HEAD_PITCH, 6);
    // ~20.6° of neck: a chin-up, not a stare at the back of her skull.
    expect(STARGAZING_HEAD_PITCH).toBeLessThan(-0.25);
    expect(STARGAZING_HEAD_PITCH).toBeGreaterThan(-0.45);
  });

  it('tilts further up as the sky climbs, and never past its clamp', () => {
    let prev = 0;
    for (let alt = 0; alt <= 90; alt += 5) {
      const v = stargazingHeadPitchForSky(alt, 1, 0);
      expect(v).toBeLessThanOrEqual(prev + 1e-9);
      expect(v).toBeGreaterThanOrEqual(-STARGAZING_HEAD_PITCH_MAX);
      prev = v;
    }
    // Straight up pins the neck at its ceiling rather than snapping the skull
    // through her shoulders.
    expect(stargazingHeadPitchForSky(90, 1, 0)).toBeCloseTo(-STARGAZING_HEAD_PITCH_MAX, 6);
  });

  it('is exactly zero whenever the star scene is not running', () => {
    for (const alt of [null, 0, 40, 90]) {
      // Math.abs, not toBe(0): a ×0 blend can legitimately land on -0.
      expect(Math.abs(stargazingHeadPitchForSky(alt, 0, 1))).toBe(0);
      expect(Math.abs(stargazingHeadYaw(alt, 0, 0))).toBe(0);
    }
  });

  it('wraps yaw instead of accumulating a full turn', () => {
    expect(wrapDeg(370)).toBeCloseTo(10, 9);
    expect(wrapDeg(-190)).toBeCloseTo(170, 9);
    expect(wrapDeg(180)).toBeCloseTo(180, 9);
    expect(wrapDeg(-180)).toBeCloseTo(180, 9);
    expect(wrapDeg(Number.NaN)).toBe(0);
    // A full sweep of the sky can never spin her head round: the clamped
    // follow stays inside ±STARGAZING_HEAD_YAW_MAX no matter the input.
    for (let az = 0; az <= 3600; az += 7) {
      const yaw = stargazingHeadYaw(az, 0, 1);
      expect(Math.abs(yaw)).toBeLessThanOrEqual(STARGAZING_HEAD_YAW_MAX + 1e-9);
      expect(Number.isFinite(yaw)).toBe(true);
    }
    expect(stargazingHeadYaw(Number.NaN, 0, 1)).toBe(0);
    expect(skyAzimuthDeg({ azimuthDeg: 370 })).toBeCloseTo(10, 9);
    expect(skyAzimuthDeg({})).toBeNull();
  });

  it('does not accumulate over 10,000 frames (the ghost-spin guard)', () => {
    // Mirror avatar.applyClipHeadAdd exactly: the bone is REBUILT from its
    // base every frame (`base · delta`), never `+=`-ed. If that contract is
    // ever broken the angle grows without bound and the head sweeps a circle.
    const axis = new THREE.Vector3(1, 0, 0);
    const base = new THREE.Quaternion().setFromAxisAngle(axis, 0.05);
    const baseEuler = new THREE.Euler().setFromQuaternion(base, 'YXZ');
    const written = base.clone();
    const delta = new THREE.Quaternion();
    const euler = new THREE.Euler(0, 0, 0, 'YXZ');
    let sawFullBlend = false;
    let maxSeen = 0;

    for (let frame = 0; frame < 10_000; frame++) {
      // Enter, hold, exit, stay off, repeat — the worst case for a tween that
      // is sampled every frame.
      const t = frame * 16.7;
      const cycle = t % 6000;
      const blend = cycle < STARVIEW_EASE_MS
        ? cycle / STARVIEW_EASE_MS
        : cycle < 3000
          ? 1
          : cycle < 3000 + STARVIEW_EASE_MS
            ? 1 - (cycle - 3000) / STARVIEW_EASE_MS
            : 0;
      const breathe = Math.sin(t / 2600);
      // Sky altitude drifts the whole time, as it does under a live drag.
      const alt = 40 + 40 * Math.sin(t / 5000);
      const pitch = stargazingHeadPitchForSky(alt, blend, breathe);
      expect(Math.abs(pitch)).toBeLessThanOrEqual(STARGAZING_HEAD_PITCH_MAX);

      // Delta about her right axis, re-applied to a FRESH base.
      delta.setFromAxisAngle(axis, pitch);
      written.copy(base).multiply(delta);

      euler.setFromQuaternion(written, 'YXZ');
      const measured = Math.abs(euler.x - baseEuler.x);
      // THE invariant: one application per frame. `frames × offset` — the old
      // 360° crawl — would show up here on frame 2 and never come back down.
      expect(measured).toBeCloseTo(Math.abs(pitch), 6);
      maxSeen = Math.max(maxSeen, measured);

      if (blend === 1 && breathe > 0.99) sawFullBlend = true;
    }

    expect(sawFullBlend).toBe(true);
    expect(maxSeen).toBeLessThanOrEqual(STARGAZING_HEAD_PITCH_MAX + 1e-9); // a neck, not a turntable
  });
});

// ---------------------------------------------------------------------------
// B. The DEFAULT startup framing is closer (owner: "now too far")
// ---------------------------------------------------------------------------
describe('default startup framing is closer than before', () => {
  it('brings the reference cast from 2.15 m to ~1.70 m', () => {
    const home = defaultChatFraming(REF_BONES);
    const old = upperBodyHome(REF_BONES);
    expect(old.dist).toBeCloseTo(OLD_DEFAULT_DIST, 6);
    expect(home.dist).toBeCloseTo(1.7, 1);
    // Concrete: 1.27× bigger linearly, 1.60× the on-screen area.
    expect(OLD_DEFAULT_DIST / home.dist).toBeGreaterThan(1.25);
    expect(OLD_DEFAULT_DIST / home.dist).toBeLessThan(1.32);
    expect((OLD_DEFAULT_DIST / home.dist) ** 2).toBeGreaterThan(1.5);
    // The aim is unchanged (still the upper chest), so this is a lens distance
    // change and not a re-aim.
    expect(home.lookY).toBeCloseTo(1.28, 6);
    expect(home.lookX).toBeCloseTo(old.lookX, 6);
  });

  it('is closer for every cast, and never further than the old minimum', () => {
    for (const bones of [
      { hipsY: 0.85, chestY: 1.05, headY: 1.3 },
      REF_BONES,
      { hipsY: 1.0, chestY: 1.35, headY: 1.75 },
    ]) {
      const home = chatHome(bones);
      const old = upperBodyHome(bones);
      const label = `headY=${bones.headY}`;
      expect(home.dist, label).toBeLessThan(old.dist);
      expect(home.dist, label).toBeGreaterThanOrEqual(CHAT_HOME_DIST_MIN - 1e-9);
      // The artistic ceiling is CHAT_HOME_DIST_MAX; the crop guard is allowed
      // to go past it for an unusual rig (a cropped head is worse than a
      // slightly wide shot) but never past the historic far clamp.
      expect(home.dist, label).toBeLessThanOrEqual(CHAT_HOME_DIST_GUARD_MAX + 1e-9);
      expect(Number.isFinite(home.dist), label).toBe(true);
    }
  });

  it('never crops her head at the new distance (phone AND desktop)', () => {
    const home = chatHome(REF_BONES);
    for (const aspect of [PHONE_ASPECT, SMALL_PHONE_ASPECT, DESKTOP_ASPECT, 1]) {
      const cam = orbitCamera(home, aspect);
      // The very top of her hair, including the crop guard's own margin.
      const crown = ndcOf(cam, new THREE.Vector3(0, REF_BONES.headY + HEAD_TOP_FROM_BONE_M, 0));
      const crownWithAir = ndcOf(
        cam,
        new THREE.Vector3(0, REF_BONES.headY + HEAD_TOP_FROM_BONE_M + CHAT_HOME_CROWN_MARGIN_M, 0),
      );
      const label = `aspect=${aspect.toFixed(3)}`;
      expect(crown.y, label).toBeLessThan(0.9);
      // The guard's margin is real air on screen, not a number on paper.
      expect(crownWithAir.y, label).toBeLessThan(1.001);
      // Her hips stay inside the bottom of the frame: still a person, not a
      // floating head.
      const hips = ndcOf(cam, new THREE.Vector3(0, REF_BONES.hipsY, 0));
      expect(hips.y, label).toBeGreaterThan(-1);
    }
  });

  it('the crop guard pushes the lens out for an unusually tall rig', () => {
    const tall = { hipsY: 1.05, chestY: 1.4, headY: 1.85 };
    const home = chatHome(tall);
    const cam = orbitCamera(home, PHONE_ASPECT);
    const crown = ndcOf(cam, new THREE.Vector3(0, tall.headY + HEAD_TOP_FROM_BONE_M, 0));
    expect(crown.y).toBeLessThan(0.9);
    // …and the guard is what decided that, not the span factor.
    expect(home.dist).toBeGreaterThan((tall.headY - tall.hipsY) * 2.83 - 1e-9);
  });

  it('is what a reset returns to (double-tap, leave, QUIT)', () => {
    // The canvas stores chatHome().dist as homeDist and resetAnim/orbit both
    // aim at it; pin the numbers so a QUIT button has one target.
    const home = defaultChatFraming(REF_BONES);
    expect(home).toEqual(chatHome(REF_BONES));
    expect(Object.is(defaultChatFraming, chatHome)).toBe(true);
    // At home the lens is in FRONT of her (+Z) and above the aim, i.e. the
    // normal portrait — never the stargazing side-on pose.
    const cam = framingCameraPosition({
      theta: 0,
      phi: PHI_HOME,
      dist: home.dist,
      lookX: home.lookX,
      lookY: home.lookY,
      lookZ: 0,
    });
    expect(cam.z).toBeGreaterThan(1.5);
    expect(cam.x).toBeCloseTo(0, 6);
  });
});

// ---------------------------------------------------------------------------
// A and B must stay distinct shots
// ---------------------------------------------------------------------------
describe('the star close-up never touches the normal framing', () => {
  it('leaves DEFAULT_CAMERA_HOME and upperBodyHome exactly as they were', () => {
    const defaultBefore = { ...DEFAULT_CAMERA_HOME };
    const upperBefore = upperBodyHome(REF_BONES);

    // Everything the stargazing path can reach, called in anger.
    stargazingFraming(1.55, 0.46);
    framingCameraPosition(STARGAZING_CAMERA);
    blendFraming({ x: 0, y: 1.1, z: 2.6 }, { x: 0, y: 1.27, z: 0 }, STARGAZING_CAMERA, 1);
    sampleStarviewTween(startStarviewTween(0, 1, 0), 900);
    stargazingHeadPitchForSky(60, 1, 1);

    expect(DEFAULT_CAMERA_HOME).toEqual(defaultBefore);
    expect(upperBodyHome(REF_BONES)).toEqual(upperBefore);
  });

  it('is a genuinely different shot from the resting portrait', () => {
    const home = chatHome(REF_BONES);
    expect(STARGAZING_CAMERA.dist).not.toBeCloseTo(home.dist);
    expect(STARGAZING_CAMERA.lookY).toBeGreaterThan(home.lookY);
    // Side-on vs front-on.
    expect(Math.abs(framingCameraPosition(STARGAZING_CAMERA).x)).toBeGreaterThan(0.8);
    expect(framingCameraPosition({
      theta: 0, phi: PHI_HOME, dist: home.dist,
      lookX: home.lookX, lookY: home.lookY, lookZ: 0,
    }).x).toBeCloseTo(0, 6);
    // The star aim is a fraction of the visible width; the chat aim is centred.
    expect(STARGAZING_CAMERA.lookZ).toBeGreaterThan(0.01);
    expect(home.lookX).toBeCloseTo(0, 6);
  });
});

// ---------------------------------------------------------------------------
// Enter / exit, and the full return to normal framing
// ---------------------------------------------------------------------------
describe('stargazing enter / exit', () => {
  const orbitPosition = { x: 0, y: 1.12, z: 1.7 };
  const orbitLook = { x: 0, y: 1.28, z: 0 };

  /** One animation frame of the CompanionCanvas loop, minus the scene. */
  const step = (
    state: { blend: number; goal: number; tween: ReturnType<typeof startStarviewTween> | null },
    now: number,
    want: number,
  ) => {
    if (want !== state.goal) {
      state.goal = want;
      state.tween = startStarviewTween(state.blend, want, now, STARVIEW_EASE_MS);
    }
    if (state.tween) {
      state.blend = sampleStarviewTween(state.tween, now);
      if (now - state.tween.t0 >= state.tween.dur) {
        state.blend = state.tween.to;
        state.tween = null;
      }
    }
    return blendFraming(orbitPosition, orbitLook, STARGAZING_CAMERA, state.blend);
  };

  it('eases into the close-up and lands exactly on it', () => {
    const state = { blend: 0, goal: 0, tween: null as ReturnType<typeof startStarviewTween> | null };
    const first = step(state, 0, 1);
    // First frame is a nudge, not a cut.
    expect(state.blend).toBe(0);
    expect(first.position).toEqual(orbitPosition);

    const mid = step(state, STARVIEW_EASE_MS / 2, 1);
    expect(state.blend).toBeCloseTo(0.5);
    expect(mid.position.z).toBeLessThan(orbitPosition.z);
    expect(mid.position.z).toBeGreaterThan(framingCameraPosition(STARGAZING_CAMERA).z);

    step(state, STARVIEW_EASE_MS, 1);
    expect(state.blend).toBe(1);
    expect(state.tween).toBeNull();
    const landed = blendFraming(orbitPosition, orbitLook, STARGAZING_CAMERA, state.blend);
    const target = framingCameraPosition(STARGAZING_CAMERA);
    const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 10);
    close(landed.position.x, target.x);
    close(landed.position.y, target.y);
    close(landed.position.z, target.z);
    close(landed.look.x, STARGAZING_CAMERA.lookX);
    close(landed.look.y, STARGAZING_CAMERA.lookY);
    close(landed.look.z, STARGAZING_CAMERA.lookZ);
  });

  it('returns EXACTLY to the normal framing when the scene ends', () => {
    const state = { blend: 0, goal: 0, tween: null as ReturnType<typeof startStarviewTween> | null };
    // Enter fully…
    step(state, 0, 1);
    step(state, STARVIEW_EASE_MS, 1);
    expect(state.blend).toBe(1);
    // …then leave.
    step(state, STARVIEW_EASE_MS * 2, 0);
    step(state, STARVIEW_EASE_MS * 4, 0);
    expect(state.blend).toBe(0);
    expect(state.tween).toBeNull();
    const home = blendFraming(orbitPosition, orbitLook, STARGAZING_CAMERA, state.blend);
    // Byte-identical to the orbit pose the canvas computes at homeDist — that
    // is what "reset to the default framing" means for the QUIT path.
    expect(home.position).toEqual(orbitPosition);
    expect(home.look).toEqual(orbitLook);
  });

  it('converges back to home when the user leaves mid-transition', () => {
    const state = { blend: 0, goal: 0, tween: null as ReturnType<typeof startStarviewTween> | null };
    step(state, 0, 1);
    step(state, STARVIEW_EASE_MS * 0.5, 1);
    const strandedAt = state.blend;
    expect(strandedAt).toBeGreaterThan(0.1);
    expect(strandedAt).toBeLessThan(0.9);

    step(state, STARVIEW_EASE_MS * 0.55, 0);
    expect(state.blend).toBeLessThan(strandedAt);
    expect(state.tween).not.toBeNull();

    step(state, STARVIEW_EASE_MS * 1.5, 0);
    expect(state.blend).toBe(0);
    expect(state.tween).toBeNull();
  });

  it('starting again mid-transition never overshoots the goal', () => {
    const state = { blend: 0, goal: 0, tween: null as ReturnType<typeof startStarviewTween> | null };
    for (let frame = 0; frame < 400; frame++) {
      const now = frame * 16.7;
      // Flip the goal every ~300ms — the pathological in-and-out case.
      const want = Math.floor(now / 300) % 2;
      step(state, now, want);
      expect(state.blend).toBeGreaterThanOrEqual(0);
      expect(state.blend).toBeLessThanOrEqual(1);
    }
    let now = 400 * 16.7;
    for (let i = 0; i < 200; i++) {
      step(state, now, 0);
      now += 16.7;
    }
    expect(state.blend).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Poke hit zones after the camera move
// ---------------------------------------------------------------------------
describe('poke hit zones still line up at the new default framing', () => {
  it('is model-derived, not a fixed screen grid', () => {
    // The classifier takes WORLD points + bone positions only — no camera,
    // no distance, no pixels. So a closer lens moves the zones WITH her.
    const hitSrc = read('lib/poke-hit.ts');
    expect(hitSrc).toContain('export function classifyPoke(');
    expect(hitSrc).not.toContain('camera-frame');
    expect(hitSrc).not.toContain('PerspectiveCamera');
    expect(hitSrc).not.toContain('GRAB_PX');
    // The canvas picks the zone by raycasting her actual mesh.
    const canvasSrc = read('components/CompanionCanvas.tsx');
    expect(canvasSrc).toContain('raycaster.setFromCamera(ndc, camera)');
    expect(canvasSrc).toContain('raycaster.intersectObject(avatar.root, true)');
  });

  it('keeps every body tier on screen and separated at the new distance', () => {
    const home = chatHome(REF_BONES);
    for (const aspect of [PHONE_ASPECT, DESKTOP_ASPECT]) {
      const cam = orbitCamera(home, aspect);
      const px = (y: number) => ((y + 1) / 2) * 812;
      const head = ndcOf(cam, new THREE.Vector3(0, REF_BONES.headY, 0));
      const chest = ndcOf(cam, new THREE.Vector3(0, REF_BONES.chestY, 0));
      const hips = ndcOf(cam, new THREE.Vector3(0, REF_BONES.hipsY, 0));
      const label = `aspect=${aspect.toFixed(3)}`;
      for (const p of [head, chest, hips]) {
        expect(Math.abs(p.x), label).toBeLessThan(0.5);
        expect(Math.abs(p.y), label).toBeLessThan(1);
      }
      // Tier bands stay a comfortable tap apart (a phone tap target is ~44 px).
      expect(px(head.y) - px(chest.y), label).toBeGreaterThan(120);
      expect(px(chest.y) - px(hips.y), label).toBeGreaterThan(120);
    }
  });

  it('keeps the hand grab radius a full hand at the new distance', () => {
    // GRAB_PX is a screen-space radius around the projected hand bone, so it
    // is the one poke threshold whose MEANING changes with the lens. On the
    // old 2.15 m a 9 cm hand was ~45 px tall; at the new default it is ~68 px,
    // so the same 64 px radius still covers a whole hand (it used to cover
    // more than one, which is why nothing needs re-tuning).
    const home = chatHome(REF_BONES);
    const pxPerMetre = 812 / frameHeightAt(home.dist);
    const handPx = 0.09 * pxPerMetre;
    expect(handPx).toBeGreaterThan(56);
    expect(handPx).toBeLessThan(90);
    expect(read('components/CompanionCanvas.tsx')).toContain('const GRAB_PX = 64;');
  });
});
