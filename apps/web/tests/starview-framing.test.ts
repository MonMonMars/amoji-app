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
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  CHAT_CAMERA_FOV,
  CHAT_HIPS_NDC_FLOOR,
  CHAT_HOME_CROWN_MARGIN_M,
  CHAT_HOME_DIST_GUARD_MAX,
  CHAT_HOME_DIST_MAX,
  CHAT_HOME_DIST_MIN,
  CHAT_HOME_LOOK_Y_MAX,
  CHAT_HOME_SPAN_FACTOR,
  DEFAULT_CAMERA_HOME,
  HEAD_HALF_DEPTH_M,
  HEAD_TOP_FROM_BONE_M,
  HOME_FACE_ANCHOR_NDC_Y,
  STARGAZING_CAMERA,
  STARGAZING_DIST,
  STARGAZING_FOV,
  STARGAZING_HEAD_EDGE,
  STARGAZING_HEAD_PITCH,
  STARGAZING_HEAD_PITCH_MAX,
  STARGAZING_HEAD_YAW_MAX,
  STARGAZING_LOOK_UP,
  STARGAZING_REF_ASPECT,
  STARGAZING_REF_HEAD_Y,
  STARGAZING_SIDE,
  STARGAZING_SIDE_MAX,
  STARGAZING_SKY_ALT_DEG_DEFAULT,
  STARGAZING_THETA,
  STARVIEW_EASE_MS,
  blendFraming,
  chatHome,
  cropSafeChatDist,
  defaultChatFraming,
  defaultChatPose,
  faceCentreY,
  framingCameraPosition,
  sampleStarviewTween,
  skyAltitudeDeg,
  skyAzimuthDeg,
  startStarviewTween,
  stargazingFraming,
  stargazingHeadPitch,
  stargazingHeadPitchForSky,
  stargazingHeadYaw,
  stargazingSide,
  upperBodyHome,
  wrapDeg,
  type CameraHome,
} from '../lib/camera-frame';
import { LOOK_Y_AIR_ABOVE_CROWN, LOOK_Y_MAX, LOOK_Y_MIN, PHI_HOME, lookCeilingFor } from '../lib/orbit-limits';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

/** Rough human head bone → chin, metres (the "how big is her head" unit). */
const HEAD_M = 0.23;

/** Reference cast used by upperBodyHome's own tuning. */
const REF_BONES = { hipsY: 0.95, chestY: 1.25, headY: 1.55 };
/**
 * THE SHIPPED DEFAULT CAST, measured in bind pose from
 * `public/models/seed-san.vrm` (see `measureVrmHead`): hips 0.796, chest
 * 1.057, head bone 1.332, hair top 1.580. This is the rig the owner sees when
 * the chat room opens, so the "closer startup" numbers are pinned to it.
 */
const SEED_BONES = { hipsY: 0.7956, chestY: 1.0565, headY: 1.332 };
/** Hair top above the head bone on that same cast, metres. */
const SEED_CROWN_M = 0.248;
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

/**
 * Half a head BONE → crown, metres, for the stargazing crop ellipsoid.
 * Deliberately NOT HEAD_TOP_FROM_BONE_M: that constant is the *default chat*
 * crop guard, which sits on top of the hair of a much shorter-standing cast.
 */
const HEAD_HALF_HEIGHT_M = 0.115;

// ---------------------------------------------------------------------------
// Bind-pose measurement of the vendored VRM, so the crop guard is pinned to a
// REAL head instead of a guess. Reads the GLB JSON chunk only (no WebGL, no
// three-vrm): node TRS world matrices + the POSITION accessor bounds of every
// mesh. Good enough for "how far above the head bone does this cast's hair
// reach", which is all the guard needs.
// ---------------------------------------------------------------------------
type Mat4 = number[];

function measureVrmHead(glbPath: string): {
  headY: number;
  hipsY: number;
  crown: number;
  crownAboveHead: number;
  skullAboveHead: number;
} {
  const buf = readFileSync(glbPath);
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
  const nodes: any[] = gltf.nodes ?? [];
  const ident: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const mul = (a: Mat4, b: Mat4): Mat4 => {
    const o = new Array(16).fill(0) as Mat4;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
        o[c * 4 + r] = s;
      }
    }
    return o;
  };
  const local = (n: any): Mat4 => {
    if (n.matrix) return n.matrix.slice();
    const t = n.translation ?? [0, 0, 0];
    const q = n.rotation ?? [0, 0, 0, 1];
    const s = n.scale ?? [1, 1, 1];
    const [x, y, z, w] = q;
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2;
    const yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    return [
      (1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0,
      (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0,
      (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0,
      t[0], t[1], t[2], 1,
    ];
  };
  const parent = new Map<number, number>();
  nodes.forEach((n, i) => (n.children ?? []).forEach((c: number) => parent.set(c, i)));
  const world = new Map<number, Mat4>();
  const worldOf = (i: number): Mat4 => {
    const hit = world.get(i);
    if (hit) return hit;
    const p = parent.has(i) ? worldOf(parent.get(i)!) : ident;
    const m = mul(p, local(nodes[i]));
    world.set(i, m);
    return m;
  };
  const humanoid =
    gltf.extensions?.VRMC_vrm?.humanoid?.humanBones ??
    gltf.extensions?.VRM?.humanoid?.humanBones;
  const boneNode = (key: string): number | undefined => {
    if (!humanoid) return undefined;
    if (Array.isArray(humanoid)) return humanoid.find((b: any) => b.bone === key)?.node;
    return humanoid[key]?.node;
  };
  const headIdx = boneNode('head')!;
  const hipsIdx = boneNode('hips')!;
  const headY = worldOf(headIdx)[13];
  // Highest POSITION corner in world Y, split head-mesh vs everything (hair).
  let crown = -Infinity;
  let skull = -Infinity;
  nodes.forEach((n, i) => {
    if (n.mesh === undefined) return;
    const m = worldOf(i);
    for (const prim of gltf.meshes[n.mesh].primitives ?? []) {
      const acc = gltf.accessors?.[prim.attributes?.POSITION];
      if (!acc?.min || !acc?.max) continue;
      const [x0, y0, z0] = acc.min;
      const [x1, y1, z1] = acc.max;
      for (const x of [x0, x1]) {
        for (const y of [y0, y1]) {
          for (const z of [z0, z1]) {
            const wy = m[1] * x + m[5] * y + m[9] * z + m[13];
            crown = Math.max(crown, wy);
            if (String(n.name).toLowerCase().includes('head')) skull = Math.max(skull, wy);
          }
        }
      }
    }
  });
  return {
    headY,
    hipsY: worldOf(hipsIdx)[13],
    crown,
    crownAboveHead: crown - headY,
    skullAboveHead: (Number.isFinite(skull) ? skull : crown) - headY,
  };
}

// ---------------------------------------------------------------------------
// Camera harness — mirrors CompanionCanvas.applyCamera exactly:
//   camera.position = look + dist · (sinφ·sinθ, cosφ, sinφ·cosθ)
//   camera.lookAt(look)
// ---------------------------------------------------------------------------
function orbitCamera(
  home: CameraHome,
  aspect: number,
  theta = 0,
  phi = PHI_HOME,
  aimCeiling = LOOK_Y_MAX,
) {
  const cam = new THREE.PerspectiveCamera(CHAT_CAMERA_FOV, aspect, 0.1, 20);
  // Same clamps as CompanionCanvas.applyCamera (window in lib/orbit-limits.ts).
  // `aimCeiling` lets the historic framing comparisons below clamp exactly like
  // the HOME path (CHAT_HOME_LOOK_Y_MAX) instead of the wider drag window.
  const lookY = Math.min(Math.max(home.lookY, LOOK_Y_MIN), aimCeiling);
  cam.position.set(
    home.lookX + home.dist * Math.sin(phi) * Math.sin(theta),
    lookY + home.dist * Math.cos(phi),
    home.dist * Math.sin(phi) * Math.cos(theta),
  );
  cam.lookAt(home.lookX, lookY, 0);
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
    const y0 = Math.sin(a) * HEAD_HALF_HEIGHT_M;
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

  it('places her in the side third — edge-anchored, never centred', () => {
    // Camera sits at +X, so screen-right is −Z and a +Z look target drops her
    // onto the right of frame.
    expect(STARGAZING_CAMERA.lookZ).toBeGreaterThan(0);
    const halfW = halfWidthAt(STARGAZING_DIST, STARGAZING_REF_ASPECT);
    expect(STARGAZING_CAMERA.lookZ / halfW).toBeCloseTo(STARGAZING_SIDE);
    // The phone is the primary device and it is EDGE-limited: at 1.2 m her
    // skull already spans ~75 % of the width, so 58 % is the furthest right
    // a whole head can sit there. That is the floor, not a preference.
    expect(stargazingSide(PHONE_ASPECT)).toBeCloseTo(STARGAZING_SIDE);
    for (const aspect of [PHONE_ASPECT, SMALL_PHONE_ASPECT, DESKTOP_ASPECT, 1]) {
      const f = stargazingFraming(STARGAZING_REF_HEAD_Y, aspect);
      const hw = halfWidthAt(STARGAZING_DIST, aspect);
      const side = stargazingSide(aspect);
      // Head centre, as a fraction of the frame width.
      const centre = 0.5 + (f.lookZ / hw) / 2;
      const label = `aspect=${aspect.toFixed(3)}`;
      expect(f.lookZ / hw, label).toBeCloseTo(side);
      // A side third on both devices — never the middle of the frame.
      expect(centre, label).toBeGreaterThan(0.55);
      expect(centre, label).toBeLessThan(0.85);
      // The back of her skull (hair included) still clears the right edge.
      const trailing = side + HEAD_HALF_DEPTH_M / hw;
      expect(trailing, label).toBeLessThanOrEqual(STARGAZING_HEAD_EDGE + 0.05);
      expect(trailing, label).toBeLessThan(1);
    }
    // A wider window lets her sit further into the side third; an ultrawide
    // stops at the composition ceiling instead of drifting off-frame.
    expect(stargazingSide(DESKTOP_ASPECT)).toBeGreaterThan(stargazingSide(PHONE_ASPECT));
    expect(stargazingSide(1)).toBeGreaterThan(stargazingSide(SMALL_PHONE_ASPECT));
    expect(stargazingSide(3)).toBeCloseTo(STARGAZING_SIDE_MAX);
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

  it('moves her into the side third as the frame widens, and stops at the edge', () => {
    const portrait = stargazingFraming(1.45, 0.46);
    const wide = stargazingFraming(1.45, 1.6);
    expect(wide.lookZ).toBeGreaterThan(portrait.lookZ);
    // Head height in frame is vertical-FOV locked: nothing about the aim on
    // the vertical axis may change with the window shape.
    expect(wide.lookY).toBe(portrait.lookY);
    // Her head centre stays at the same FRACTION of the width it can afford:
    // floor on a phone, the ceiling on a wide window.
    expect(portrait.lookZ / halfWidthAt(STARGAZING_DIST, 0.46)).toBeCloseTo(STARGAZING_SIDE);
    expect(wide.lookZ / halfWidthAt(STARGAZING_DIST, 1.6)).toBeCloseTo(STARGAZING_SIDE_MAX);
    // The offset is a fraction of the visible width, not a fixed metre.
    expect(wide.lookZ).toBeGreaterThan(4 * portrait.lookZ);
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
// B. THE resting shot: one face anchor for the whole cast (J-118)
//
// Owner 2026-12-13 (verbatim): 「some characters are too tall, and their head
// always out of the screen. please make all character start up at the chart
// room, face and head center and middle in the standard location, make a head
// face location standard location in the chat room and every character face
// start at this location spot.」
//
// The cause was two absolute numbers: the aim was capped at 1.28 m and the lens
// at 2.15 m, so a head at 1.8–2.7 m was framed as if it were at 1.3 m. The fix
// is one normalised screen point (`HOME_FACE_ANCHOR_NDC_Y`) that the camera is
// SOLVED for, per rig, from the MEASURED head.
// ---------------------------------------------------------------------------

/**
 * Real rigs, measured 2026-12-13 from the cast CDN VRMs (GLB JSON chunk: node
 * TRS world matrices for the humanoid bones + the POSITION bounds of every
 * mesh, hair included). These are the heights the owner actually scrolls past:
 * 1.14 m chibi → 3.21 m giant. Keep them when editing; they are the "short,
 * medium, tall" triple the fix is judged on.
 */
const MEASURED_RIGS = [
  { id: 'a70-vtuber-aihina-sample (shortest, 1.14 m)', hipsY: 0.602, chestY: 0.731, headY: 0.961, crownY: 1.143 },
  { id: 'a01-shino (default, 1.65 m)', hipsY: 0.935, chestY: 1.102, headY: 1.417, crownY: 1.645 },
  { id: 'a439-amanoeririn (badge 88, 1.61 m)', hipsY: 0.908, chestY: 1.073, headY: 1.386, crownY: 1.612 },
  { id: 'a417-iliya (1.97 m)', hipsY: 1.123, chestY: 1.373, headY: 1.747, crownY: 1.972 },
  { id: 'a407-salzyouth (tall, 2.03 m)', hipsY: 1.157, chestY: 1.371, headY: 1.795, crownY: 2.032 },
  { id: 'a396-swagrazor (giant, 3.21 m)', hipsY: 1.722, chestY: 2.054, headY: 2.731, crownY: 3.209 },
] as const;

/**
 * The PRE-J-118 resting framing, frozen here so the owner's bug stays a test
 * instead of a memory: aim = torso aim capped at 1.28 m, distance = span-based
 * portrait with a 2.15 m ceiling and a crown crop guard. Do not "fix" this
 * function — it is the control group.
 */
function preJ118ChatHome(bones: { hipsY: number; chestY: number; headY: number }) {
  const base = upperBodyHome(bones);
  const span = Math.max(0.35, bones.headY - bones.hipsY);
  const lookY = Math.min(base.lookY, CHAT_HOME_LOOK_Y_MAX);
  const portrait = Math.min(
    Math.max(span * CHAT_HOME_SPAN_FACTOR, CHAT_HOME_DIST_MIN),
    CHAT_HOME_DIST_MAX,
  );
  const guard = Math.min(
    Math.max(cropSafeChatDist(lookY, bones.headY + HEAD_TOP_FROM_BONE_M), 0),
    CHAT_HOME_DIST_GUARD_MAX,
  );
  const ceiling = Math.min(base.dist, CHAT_HOME_DIST_GUARD_MAX);
  const dist = Math.min(Math.max(Math.max(portrait, guard), 0), ceiling);
  return { lookX: base.lookX, lookY, dist };
}

describe('resting framing: ONE face anchor for every rig (J-118)', () => {
  it('lands the face centre on HOME_FACE_ANCHOR_NDC_Y for short, default, tall and giant rigs', () => {
    for (const rig of MEASURED_RIGS) {
      const home = chatHome(rig);
      for (const aspect of [PHONE_ASPECT, DESKTOP_ASPECT]) {
        const cam = orbitCamera(home, aspect, 0, PHI_HOME, lookCeilingFor(rig.crownY));
        const face = ndcOf(cam, new THREE.Vector3(0, faceCentreY(rig), 0));
        // Tight: the solve is exact, so this is a 1e-9 property with a
        // generous 1e-3 tolerance for the float path through lookAt/project.
        expect(face.y, `${rig.id} aspect=${aspect.toFixed(3)}`).toBeCloseTo(
          HOME_FACE_ANCHOR_NDC_Y,
          3,
        );
        // Horizontal: the face is centred, not pushed to a side third.
        expect(Math.abs(face.x), rig.id).toBeLessThan(0.05);
      }
    }
    // The anchor is a documented, owner-visible intent: face just above middle.
    expect(HOME_FACE_ANCHOR_NDC_Y).toBeGreaterThan(0.15);
    expect(HOME_FACE_ANCHOR_NDC_Y).toBeLessThan(0.4);
  });

  it('pins the owner bug: the OLD framing put tall heads off the top of the screen', () => {
    // These old numbers are what the owner saw; the new ones are the fix. If
    // someone reverts to the old rule, the anchor test above fails FIRST and
    // this test explains why.
    for (const rig of MEASURED_RIGS) {
      const before = preJ118ChatHome(rig);
      const beforeCam = orbitCamera(before, PHONE_ASPECT, 0, PHI_HOME, LOOK_Y_MAX);
      const oldCrown = ndcOf(beforeCam, new THREE.Vector3(0, rig.crownY, 0)).y;
      const oldFace = ndcOf(beforeCam, new THREE.Vector3(0, faceCentreY(rig), 0)).y;

      const after = chatHome(rig);
      const afterCam = orbitCamera(after, PHONE_ASPECT, 0, PHI_HOME, lookCeilingFor(rig.crownY));
      const newCrown = ndcOf(afterCam, new THREE.Vector3(0, rig.crownY, 0)).y;

      if (rig.headY > 1.7) {
        // A 2.03 m / 3.21 m rig's hair was projected ABOVE the top edge.
        expect(oldCrown, rig.id).toBeGreaterThan(0.9);
        expect(oldFace, rig.id).toBeGreaterThan(0.8);
      }
      // …and the old shot was never on the anchor either (that was the second
      // half of the complaint: the face was not in a standard place at all).
      expect(Math.abs(oldFace - HOME_FACE_ANCHOR_NDC_Y), rig.id).toBeGreaterThan(0.1);
      // Every rig now keeps its whole head with air above the hair.
      expect(newCrown, rig.id).toBeLessThan(0.62);
    }
  });

  it('tall rig has headroom and the short rig is not a speck', () => {
    for (const rig of MEASURED_RIGS) {
      const home = chatHome(rig);
      const headH = rig.crownY - rig.headY;
      const share = headH / (2 * home.dist * Math.tan((CHAT_CAMERA_FOV * Math.PI) / 360));
      // One head stays a readable share of the frame: NOT a speck…
      expect(share, rig.id).toBeGreaterThan(0.18);
      // …and not a wall of face either.
      expect(share, rig.id).toBeLessThan(0.31);
      // Hair fully inside the frame with at least ~19 % of the height above it.
      const cam = orbitCamera(home, PHONE_ASPECT, 0, PHI_HOME, lookCeilingFor(rig.crownY));
      const crown = ndcOf(cam, new THREE.Vector3(0, rig.crownY, 0)).y;
      expect(1 - crown, rig.id).toBeGreaterThan(0.18);
      // Distance stays in the sanity window (no absurd push-back on a giant).
      expect(home.dist, rig.id).toBeGreaterThanOrEqual(CHAT_HOME_DIST_MIN - 1e-9);
      expect(home.dist, rig.id).toBeLessThanOrEqual(CHAT_HOME_DIST_MAX + 1e-9);
    }
  });

  it('the home aim is inside the live pan window for every rig (J-105 range intact)', () => {
    for (const rig of MEASURED_RIGS) {
      const home = chatHome(rig);
      // CompanionCanvas clamps target.y to [LOOK_Y_MIN, lookCeilingFor(crown)].
      // If the ceiling were the flat 1.62 m constant, a tall rig's home aim
      // would be clamped back onto its chest and its head would leave the frame
      // again — the exact bug. The ceiling must follow the measured crown.
      expect(home.lookY, rig.id).toBeGreaterThanOrEqual(LOOK_Y_MIN);
      expect(home.lookY, rig.id).toBeLessThanOrEqual(lookCeilingFor(rig.crownY) + 1e-9);
      // J-105's floor never shrinks: the default cast keeps its 1.62 m ceiling.
      expect(lookCeilingFor(rig.crownY), rig.id).toBeGreaterThanOrEqual(LOOK_Y_MAX - 1e-9);
    }
    // The default 1.6 m cast is untouched by the per-rig ceiling: the constant
    // is the floor, so a SHORTER rig keeps exactly the J-105 window and a
    // slightly taller one only gains the few cm above its own hair.
    expect(lookCeilingFor(null)).toBe(LOOK_Y_MAX);
    expect(lookCeilingFor(1.5)).toBe(LOOK_Y_MAX);
    expect(lookCeilingFor(1.645)).toBeCloseTo(1.645 + LOOK_Y_AIR_ABOVE_CROWN, 6);
    expect(lookCeilingFor(1.645) - LOOK_Y_MAX).toBeLessThan(0.1);
  });

  it('brings the SHIPPED default cast closer than the pre-J-105 2.15 m shot', () => {
    // a01-shino is DEFAULT_PREFS.character; measured head 0.229 m, so the
    // head-share rule wants 1.397 m and the distance floor rounds it up.
    const shino = MEASURED_RIGS.find((r) => r.id.startsWith('a01-shino'))!;
    const home = defaultChatFraming(shino);
    const old = upperBodyHome(shino);
    expect(old.dist).toBeCloseTo(OLD_DEFAULT_DIST, 6);
    expect(home.dist).toBeCloseTo(1.4, 2);
    // Closer than the 2.15 m shot the owner called "too far", by ~1.5×.
    expect(OLD_DEFAULT_DIST / home.dist).toBeGreaterThan(1.5);
    // Aim is the FACE, not the upper chest: higher than the old torso aim and
    // above the old 1.28 m aim ceiling.
    const face = faceCentreY(shino);
    expect(home.lookY).toBeGreaterThan(old.lookY);
    expect(home.lookY).toBeGreaterThan(CHAT_HOME_LOOK_Y_MAX);
    expect(home.lookY).toBeLessThan(face);
    // Face centred, not offset.
    expect(home.lookX).toBeCloseTo(0, 6);
  });

  it('never crops the head of the SHIPPED cast (phone AND desktop)', () => {
    const rig = MEASURED_RIGS.find((r) => r.id.startsWith('a01-shino'))!;
    const home = chatHome(rig);
    for (const aspect of [PHONE_ASPECT, SMALL_PHONE_ASPECT, DESKTOP_ASPECT, 1]) {
      const cam = orbitCamera(home, aspect, 0, PHI_HOME, lookCeilingFor(rig.crownY));
      const label = `aspect=${aspect.toFixed(3)}`;
      // Real air above the hair, on the phone and on a wide window.
      const crown = ndcOf(cam, new THREE.Vector3(0, rig.crownY, 0));
      expect(crown.y, label).toBeLessThan(0.9);
      expect(1 - crown.y, label).toBeGreaterThan(0.12);
      // Chest inside the frame: still a person, not a floating head.
      const chest = ndcOf(cam, new THREE.Vector3(0, rig.chestY, 0));
      expect(chest.y, label).toBeGreaterThan(-1);
      // The hips are allowed to sit just past the bottom edge: moving the face
      // to the standard (lower) point on a portrait-length lens can only keep
      // head-torso, not the thighs. The guard is what must hold — never further
      // below the frame than CHAT_HIPS_NDC_FLOOR.
      const hips = ndcOf(cam, new THREE.Vector3(0, rig.hipsY, 0));
      expect(hips.y, label).toBeGreaterThan(CHAT_HIPS_NDC_FLOOR - 1e-6);
      // …and her whole head is inside the WIDTH too (the phone is narrow).
      const earL = ndcOf(cam, new THREE.Vector3(-0.11, rig.headY, 0));
      const earR = ndcOf(cam, new THREE.Vector3(0.11, rig.headY, 0));
      expect(Math.abs(earL.x), label).toBeLessThan(0.9);
      expect(Math.abs(earR.x), label).toBeLessThan(0.9);
    }
  });

  it('never moves the lens FURTHER than the pre-J-118 portrait for any normal rig', () => {
    for (const bones of [
      { hipsY: 0.75, chestY: 0.95, headY: 1.2 },
      SEED_BONES,
      REF_BONES,
      { hipsY: 1.0, chestY: 1.35, headY: 1.75 },
      { hipsY: 1.1, chestY: 1.45, headY: 1.95 },
    ]) {
      const home = chatHome(bones);
      // Pre-J-118 distance for the same rig (the 2.15 m capped portrait).
      const before = preJ118ChatHome(bones);
      const label = `headY=${bones.headY}`;
      expect(home.dist, label).toBeLessThanOrEqual(before.dist + 1e-9);
      expect(home.dist, label).toBeGreaterThanOrEqual(CHAT_HOME_DIST_MIN - 1e-9);
      expect(home.dist, label).toBeLessThanOrEqual(CHAT_HOME_DIST_MAX + 1e-9);
      expect(Number.isFinite(home.dist), label).toBe(true);
      // Every rig below the old aim cap gets a genuinely closer shot.
      if (bones.headY <= 1.6) expect(home.dist, label).toBeLessThan(before.dist);
    }
  });

  it('is what a reset returns to (double-tap, leave, QUIT)', () => {
    // The canvas stores chatHome().dist as homeDist and resetAnim/orbit both
    // aim at it; pin the numbers so a QUIT button has one target.
    const home = defaultChatFraming(SEED_BONES);
    expect(home).toEqual(chatHome(SEED_BONES));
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
    expect(cam.z).toBeGreaterThan(1.3);
    expect(cam.x).toBeCloseTo(0, 6);
  });

  it('exports a camera POSE any other stage can reset to', () => {
    const pose = defaultChatPose(SEED_BONES);
    const home = defaultChatFraming(SEED_BONES);
    // Byte-for-byte the pose CompanionCanvas.applyCamera builds at home…
    const cam = orbitCamera(home, PHONE_ASPECT);
    expect(pose.position.x).toBeCloseTo(cam.position.x, 9);
    expect(pose.position.y).toBeCloseTo(cam.position.y, 9);
    expect(pose.position.z).toBeCloseTo(cam.position.z, 9);
    expect(pose.look).toEqual({ x: home.lookX, y: home.lookY, z: 0 });
    // …which is the ordinary front-on portrait, NOT the star close-up.
    expect(pose.position.z).toBeGreaterThan(1.3);
    expect(pose.position.x).toBeCloseTo(0, 9);
    expect(pose.position.x).not.toBeCloseTo(framingCameraPosition(STARGAZING_CAMERA).x, 1);
  });

  it('the crop-guard box matches the vendored VRM (skipped if not shipped)', () => {
    const glb = join(web, 'public/models/seed-san.vrm');
    if (!existsSync(glb)) {
      // Open-source builds do not vendor the sample model — nothing to pin.
      expect(HEAD_TOP_FROM_BONE_M).toBeGreaterThan(0.2);
      return;
    }
    const measured = measureVrmHead(glb);
    // The guard must never be more optimistic than the real skull/hair.
    expect(measured.crownAboveHead).toBeGreaterThanOrEqual(HEAD_TOP_FROM_BONE_M - 0.001);
    expect(measured.skullAboveHead).toBeGreaterThanOrEqual(HEAD_TOP_FROM_BONE_M - 0.06);
    expect(measured.crownAboveHead - HEAD_TOP_FROM_BONE_M).toBeLessThanOrEqual(
      CHAT_HOME_CROWN_MARGIN_M,
    );
    // …and the measured bones are the ones this suite frames.
    expect(measured.headY).toBeCloseTo(SEED_BONES.headY, 2);
    expect(measured.hipsY).toBeCloseTo(SEED_BONES.hipsY, 2);
    // J-118: framing the REAL vendored head (its measured crown, not the 0.23 m
    // guess) puts that head's face centre on the one standard anchor.
    const real = {
      hipsY: measured.hipsY,
      chestY: SEED_BONES.chestY,
      headY: measured.headY,
      crownY: measured.crown,
    };
    const cam = orbitCamera(chatHome(real), PHONE_ASPECT);
    const face = ndcOf(cam, new THREE.Vector3(0, faceCentreY(real), 0));
    expect(face.y).toBeCloseTo(HOME_FACE_ANCHOR_NDC_Y, 3);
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
    // J-118: the resting aim is now the FACE (≈1.53 m on the reference rig),
    // so "the star aim is numerically higher" is no longer the distinction.
    // They stay distinct as SHOTS: the star one is a side close-up whose
    // framing is absolute, while the resting one is solved from the face
    // anchor. Pin that they are within a head of each other yet never equal.
    expect(Math.abs(STARGAZING_CAMERA.lookY - home.lookY)).toBeLessThan(0.25);
    expect(STARGAZING_CAMERA.lookY).not.toBeCloseTo(home.lookY, 3);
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
    // Halfway in (the tween is still travelling)…
    step(state, STARVIEW_EASE_MS * 0.5, 1);
    const strandedAt = state.blend;
    expect(strandedAt).toBeGreaterThan(0.1);
    expect(strandedAt).toBeLessThan(0.9);

    // …then leave. The new tween restarts FROM the current value…
    const leaveAt = STARVIEW_EASE_MS * 0.5;
    step(state, leaveAt, 0);
    expect(state.blend).toBeCloseTo(strandedAt, 6);
    // …and is already walking back a third of the way later.
    step(state, leaveAt + STARVIEW_EASE_MS * 0.34, 0);
    expect(state.blend).toBeLessThan(strandedAt);
    expect(state.tween).not.toBeNull();

    step(state, leaveAt + STARVIEW_EASE_MS, 0);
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
    // No 3D camera, no projection: the tier bands are world-space heights
    // relative to the hips/chest/head bones. (`cameraRightXZ` is only the
    // camera's ORIENTATION, flattened to XZ to pick the poke octant; it is
    // passed in as plain numbers and cannot change with distance.)
    expect(hitSrc).not.toMatch(/from 'three'/);
    expect(hitSrc).not.toContain('PerspectiveCamera(');
    expect(hitSrc).not.toContain('project(');
    expect(hitSrc).not.toContain('camera-frame');
    // The canvas picks the zone by raycasting her actual mesh.
    const canvasSrc = read('components/CompanionCanvas.tsx');
    expect(canvasSrc).toContain('raycaster.setFromCamera(ndc, camera)');
    expect(canvasSrc).toContain('raycaster.intersectObject(avatar.root, true)');
    // …and the only screen-space poke number (the hand grab radius) is a fixed
    // number of CSS pixels around the PROJECTED hand bone, so it tracks the
    // hand wherever the lens puts it.
    expect(canvasSrc).toContain('const GRAB_PX = 64;');
    expect(canvasSrc).toContain('handScreen');
  });

  it('keeps the head and chest tiers on screen and every tier a tap apart', () => {
    const home = chatHome(REF_BONES);
    for (const aspect of [PHONE_ASPECT, DESKTOP_ASPECT]) {
      const cam = orbitCamera(home, aspect);
      const px = (y: number) => ((y + 1) / 2) * 812;
      const head = ndcOf(cam, new THREE.Vector3(0, REF_BONES.headY, 0));
      const chest = ndcOf(cam, new THREE.Vector3(0, REF_BONES.chestY, 0));
      const hips = ndcOf(cam, new THREE.Vector3(0, REF_BONES.hipsY, 0));
      const label = `aspect=${aspect.toFixed(3)}`;
      // J-118: the face anchor sits lower in the frame, so the head and chest
      // are the tiers guaranteed on screen; the hips may sit just past the
      // bottom edge (a portrait, not a full-body shot) but never past the
      // guard line.
      for (const p of [head, chest]) {
        expect(Math.abs(p.x), label).toBeLessThan(0.5);
        expect(Math.abs(p.y), label).toBeLessThan(1);
      }
      expect(hips.y, label).toBeGreaterThan(CHAT_HIPS_NDC_FLOOR - 1e-6);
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

// ---------------------------------------------------------------------------
// Wiring — the pure numbers are useless if the chat page never asks for them
// ---------------------------------------------------------------------------
describe('the chat surfaces are wired to these framings', () => {
  const canvasSrc = read('components/CompanionCanvas.tsx');
  const pageSrc = read('app/chat/page.tsx');

  it('the canvas uses chatHome as its home and stargazingFraming for the star shot', () => {
    // One home, one star shot — no inline orbit maths for either.
    expect(canvasSrc).toContain('chatHome({');
    expect(canvasSrc).not.toContain('upperBodyHome({');
    expect(canvasSrc).toContain('measureStarCamera');
    expect(canvasSrc).toContain('stargazingFraming(');
    // The star pose is only absolute while its blend is running.
    expect(canvasSrc).toContain('const wantStar = !gameView && stargazingRef.current ? 1 : 0;');
    expect(canvasSrc).toContain('blendFraming(');
    // A minigame owns the camera outright: the star blend may never fight it.
    expect(canvasSrc).toContain('if (!gameView) applyCamera();');
  });

  it('only follows the sky through the read-only orientation prop', () => {
    expect(canvasSrc).toContain('skyOrientationRef.current');
    expect(canvasSrc).toContain('skyAltitudeDeg(sky)');
    expect(canvasSrc).toContain('skyAzimuthDeg(sky)');
    // Never a hard-coded neck angle in the canvas: the pitch comes from the
    // pure helper (which owns the fallback), so one place decides it.
    expect(canvasSrc).not.toMatch(/headPitchAdd:\s*-?\d/);
    // The pitch is a pure function of the sky altitude + blend + breath.
    expect(canvasSrc).toContain('stargazingHeadPitchForSky(');
    // And the sky module itself is NOT created here — the sky agent owns it.
    expect(read('lib/camera-frame.ts')).not.toContain("from './sky-orientation'");
  });

  it('the chat page drives `stargazing` from the watch-the-stars moment', () => {
    expect(pageSrc).toContain('stargazing={watchingStars}');
    // r2026-12-01.347: the moment now opens the star GAME SCREEN, so the sky is
    // mounted by `StarStage` instead of directly by the page. The sky still
    // takes its one `active` signal from the same moment, which is what this
    // test is actually pinning (the backdrop inside the stage keeps its
    // `active` contract) — the mount moved, the wiring did not.
    expect(pageSrc).toContain('<StarStage');
    expect(pageSrc).toContain('active={starScene}');
    expect(read('components/StarStage.tsx')).toContain('<WatchingStarsBackdrop active />');
    // …and the moment is ended by the bed clip ending, not by a second timer.
    expect(read('components/ChatPanel.tsx')).toContain('onWatchingStarsActive?.(false)');
  });
});
