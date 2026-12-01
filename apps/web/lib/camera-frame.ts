// Shared upper-body home framing for every cast member.
// Look-at sits between chest and head; distance scales with torso span
// so short and tall VRMs share the same normal portrait view.
// lookX tracks the torso so residual side-bend / off-center roots still
// frame the body (not empty stage). Double-tap reset must reuse the same
// per-cast dist - see CompanionCanvas homeDist.
//
// r341: `chatHome` below is the SHIPPED resting framing (closer than
// `upperBodyHome`, which stays as the historic reference + the far clamp the
// rails geometry was tuned against). The crop guard reads the home orbit tilt.
import { PHI_HOME } from './orbit-limits';

export interface BoneY {
  hipsY: number;
  chestY: number;
  headY: number;
  /** World X of hips; optional - defaults lookX to 0. */
  hipsX?: number;
  /** World X of chest/spine; blended with hipsX when both present. */
  chestX?: number;
}

export interface CameraHome {
  lookX: number;
  lookY: number;
  dist: number;
}

/** Default when bones are missing - matches the historic CompanionCanvas home. */
export const DEFAULT_CAMERA_HOME: CameraHome = { lookX: 0, lookY: 1.05, dist: 2.6 };

/**
 * Upper-body framing from hips / chest / head world Y (and optional X).
 * lookY - upper chest; dist keeps head-hips in a similar vertical FOV.
 * lookX - torso mid X, lightly clamped so a leaning cast stays centered.
 */
export function upperBodyHome(bones: BoneY): CameraHome {
  const span = Math.max(0.35, bones.headY - bones.hipsY);
  const chest = Number.isFinite(bones.chestY) ? bones.chestY : bones.hipsY + span * 0.55;
  const lookY = clamp(chest * 0.45 + bones.headY * 0.55, 0.75, 1.35);
  const dist = clamp(span * 3.25, 2.15, 3.45);
  const hx = Number.isFinite(bones.hipsX) ? (bones.hipsX as number) : 0;
  const cx = Number.isFinite(bones.chestX) ? (bones.chestX as number) : hx;
  const lookX = clamp(hx * 0.55 + cx * 0.45, -0.22, 0.22);
  return { lookX, lookY, dist };
}

// ---------------------------------------------------------------------------
// r2026-12-01.341: the RESTING chat framing is closer (owner: "please make the
// start up chat room character closer. now too far").
//
// `upperBodyHome` above is the historic portrait: dist = span·3.25 clamped to
// [2.15, 3.45], aimed at the upper chest. On a phone that reads as a figure
// standing across the room. This is the same cast-relative framing — same aim,
// same lens, same clamps shape — with a shorter lens distance, i.e. a
// half-body portrait. It is derived from the SAME bones, so a short rig and a
// tall rig keep the identical portrait and a tall rig cannot be cropped by a
// fixed metre value.
//
// Reference cast (hips 0.95 / chest 1.25 / head 1.55, span 0.60 m), lens 35°
// vertical, home tilt PHI_HOME (lens 0.07 m above the aim), aim clamped at
// 1.28 m by CompanionCanvas.applyCamera — measured by projecting through a
// real PerspectiveCamera (tests/starview-framing.test.ts):
//   OLD  dist 2.15 m → frame 1.356 m tall, hips→crown = 56 % of it,
//                      head = 17 % of it
//   NEW  dist 1.70 m → frame 1.072 m tall, hips→crown = 71 % of it,
//                      head = 21 % of it
//   ⇒ 1.27× larger on screen (1.60× the area); crown lands at 90 % of the
//     frame height with 0.10 m of clear air above the hair (the crop guard
//     below), hips still at 20 % — a half-body portrait, not a floating head.
//   Neither the vertical framing nor the crop margin depends on the phone /
//   desktop aspect: this lens is vertical-FOV locked.
// Everything here is pure: no clock, no DOM, no scene.
// ---------------------------------------------------------------------------

/** Vertical FOV of the chat lens (CompanionCanvas PerspectiveCamera). */
export const CHAT_CAMERA_FOV = 35;

/** span → lens distance for the resting portrait (upperBodyHome used 3.25). */
export const CHAT_HOME_SPAN_FACTOR = 2.83;
/** Never closer than this, whatever the bones claim (short rigs). */
export const CHAT_HOME_DIST_MIN = 1.6;
/** Never further than this (tall rigs / odd root scales). */
export const CHAT_HOME_DIST_MAX = 2.15;
/**
 * Aim ceiling. `CompanionCanvas.applyCamera` clamps the look target to
 * [0.12, 1.28], so anything above 1.28 would be silently squashed; capping it
 * here keeps the constant honest and leaves the top of frame open.
 */
export const CHAT_HOME_LOOK_Y_MAX = 1.28;
/** Clear air wanted above the crown, metres (crop guard, pinned by tests). */
export const CHAT_HOME_CROWN_MARGIN_M = 0.1;
/**
 * Head bone → the very top of the head INCLUDING hair, metres. This is the
 * crop-guard box, deliberately generous: the crown of a VRM head sits ~0.12 m
 * above the head bone and a bun / long fringe adds a little more.
 */
export const HEAD_TOP_FROM_BONE_M = 0.155;
/**
 * Half a head front-to-back including hair, metres. Used by the side-profile
 * crop guard: the stargazing lens must keep the whole skull inside the frame,
 * so the widest thing in a profile is depth, not shoulder width.
 */
export const HEAD_HALF_DEPTH_M = 0.13;

/** Frame half-angle of the chat lens, radians (vertical FOV). */
const CHAT_HALF_FOV_RAD = (CHAT_CAMERA_FOV * Math.PI) / 360;
/** Hard ceiling for the crop guard — past this the rig is not human-shaped. */
export const CHAT_HOME_DIST_GUARD_MAX = 3.45;

/**
 * The nearest lens distance at which `topY` still fits under the top of frame
 * with `CHAT_HOME_CROWN_MARGIN_M` of air above it, for an aim at `lookY`.
 * 0 when the aim is already above the crown (nothing to guard).
 *
 * Exact for the home pose, not an estimate: at home the lens sits `PHI_HOME`
 * from straight-up, so it is a few centimetres ABOVE the aim and looking
 * slightly down — which lowers the top edge and eats headroom. Solving the
 * projection with the home tilt is what keeps this a real guard instead of a
 * number that is 2 % too optimistic.
 */
export function cropSafeChatDist(lookY: number, topY: number): number {
  const h = topY + CHAT_HOME_CROWN_MARGIN_M - lookY;
  if (!Number.isFinite(h) || h <= 0) return 0;
  const c = Math.cos(PHI_HOME);
  return h * ((1 - c * c) / Math.tan(CHAT_HALF_FOV_RAD) + c);
}

/**
 * The resting chat framing (the "startup" shot). Aim and X are taken straight
 * from `upperBodyHome` so those can never drift apart; only the lens distance
 * (and the aim ceiling above the pan clamp) are tightened.
 *
 * This is THE default the owner sees on entering chat and the pose the camera
 * must return to after a star scene, a minigame or a double-tap reset. The
 * star-stage QUIT button should call `defaultChatFraming(bones)` (below).
 *
 * CROP GUARD (owner constraint: "no bad cropping"): the tighter portrait is
 * only allowed while the whole head still fits with real air above it. The
 * guard is exact for the vertical axis, and because the chat lens is a
 * VERTICAL-FOV camera the answer is the same on a phone (0.46) and on a wide
 * desktop window — the horizontal axis is never the binding one here.
 */
export function chatHome(bones: BoneY): CameraHome {
  const base = upperBodyHome(bones);
  const span = Math.max(0.35, bones.headY - bones.hipsY);
  const lookY = Math.min(base.lookY, CHAT_HOME_LOOK_Y_MAX);
  const portrait = clamp(span * CHAT_HOME_SPAN_FACTOR, CHAT_HOME_DIST_MIN, CHAT_HOME_DIST_MAX);
  const guard = clamp(
    cropSafeChatDist(lookY, bones.headY + HEAD_TOP_FROM_BONE_M),
    0,
    CHAT_HOME_DIST_GUARD_MAX,
  );
  return { lookX: base.lookX, lookY, dist: Math.max(portrait, guard) };
}

/**
 * THE default chat framing under the name a leaving surface should call.
 * Alias (not a copy) of `chatHome`, so the QUIT / exit path can never drift
 * from what the canvas actually uses on entry.
 */
export const defaultChatFraming = chatHome;

// ---------------------------------------------------------------------------
// r334 stargazing close-up (owner: "big head side view watching upward, right
// next to you on your side").
//
// This is a SEPARATE, named framing — the chat home above and `upperBodyHome`
// are untouched by it, so chat / preview / thumbs keep exactly the portrait
// framing they have always had. Everything here is pure: no clock, no DOM, no
// scene. The canvas owns the timing and the blend.
//
// Geometry, in the same orbit space CompanionCanvas already uses:
//   camera.position = look + dist · (sinφ·sinθ, cosφ, sinφ·cosθ)
// `theta = +π/2` puts the lens on her LEFT side (+X). She faces +Z
// (avatar.ts calibrateFacing), so in that shot her nose points to
// frame-LEFT and her profile reads across the open sky. `lookZ > 0` shifts
// the aim to her +Z side, which drops her onto the frame-RIGHT (screen
// right = −Z for a camera sitting at +X). Height and side offsets are
// expressed relative to the head bone and to the live FOV/aspect, so the
// same framing holds on a phone and on a wide window.
// ---------------------------------------------------------------------------

/** The lens does not change — 35mm-equivalent vertical FOV (CompanionCanvas). */
export const STARGAZING_FOV = CHAT_CAMERA_FOV;

/** Azimuth: the lens sits on her +X side → a true profile, nose to frame-left. */
export const STARGAZING_THETA = Math.PI / 2;
/** Polar angle from +Y: 1.56 rad is within ~1° of level with the look target. */
export const STARGAZING_PHI = 1.56;
/**
 * Short lens distance — head-and-shoulders, not a portrait-from-the-room.
 * r341 correction: 0.9 m with a 0.4 side offset put the crown of her head
 * ~1 % of the frame *past* the right edge (head half-width is ~61 % of the
 * half-frame at that distance).
 *
 * r341 final: 1.2 m. A profile is as wide as the head is DEEP, and on a phone
 * (aspect 0.46) that depth is what fills the frame, not the shoulders. At
 * 1.2 m the half-frame is 0.174 m wide, the head box (HEAD_HALF_DEPTH_M, hair
 * included) spans ~77 % of the frame width, and the 0.16 side offset still
 * leaves ~7 % of margin at the right edge — the whole skull stays inside.
 * Vertically the head is ~30 % of a 0.757 m frame (the resting chat shot is
 * 17 %), so it reads as a close-up while the top third stays open sky.
 */
export const STARGAZING_DIST = 1.2;
/** Aim above the head bone so her head sits low and the sky above stays open. */
export const STARGAZING_LOOK_UP = 0.07;
/**
 * Side offset, as a fraction of the frame's horizontal half-width. Puts her
 * head centre at 58 % of the frame width, leaving the LEFT ~20 % as open sky —
 * the direction her profile is looking — while keeping the back of her head
 * off the right edge. See HEAD_HALF_DEPTH_M for the box this is pinned against.
 */
export const STARGAZING_SIDE = 0.16;
/** Fallback head height / aspect for the pre-mount and test path. */
export const STARGAZING_REF_HEAD_Y = 1.45;
export const STARGAZING_REF_ASPECT = 0.46;

/**
 * Sustained upward head tilt for the watch-the-stars pose, radians.
 * NEGATIVE is up on our additive axis (frame-axes.ts: pitch > 0 leans the
 * top of the body forward), ≈20.6° of neck — a calm "watching the sky" chin-up,
 * not a stare at the back of her skull.
 *
 * This is exactly `stargazingHeadPitchForSky(STARGAZING_SKY_ALT_DEG_DEFAULT)`:
 * the fallback pose and the "no orientation yet" pose are the same number, by
 * construction, so there is no second tuning table to drift.
 */
export const STARGAZING_HEAD_PITCH = -0.36;
/** Hard ceiling for that additive channel — it can never travel past this. */
export const STARGAZING_HEAD_PITCH_MAX = 0.55;
/** Slow breath across the tilt so the pose is alive, never a frozen stare. */
export const STARGAZING_HEAD_BREATHE = 0.02;
/** Enter / exit ease — gentle, no snap into the pose. */
export const STARVIEW_EASE_MS = 1700;

// ---------------------------------------------------------------------------
// r341: the head follows the SKY, not a hard-coded angle.
//
// `apps/web/lib/sky-orientation.ts` (owned by the sky/stage agent) publishes
// the current view orientation: centre azimuth, altitude, FOV, plus get /
// subscribe. This module consumes it READ-ONLY and purely: the canvas hands in
// whatever numbers it has and gets back a bounded neck angle. Nothing here
// imports the module, so this file keeps working when it is absent, and no
// import path can break the build while that module is still in flight.
//
// ASSUMED CONTRACT (state it in the PR; the sky owner may correct it):
//   · `altitudeDeg` — degrees above the horizon of the view centre, 0 = level,
//     90 = straight up. Field aliases accepted: `altitude`, `altDeg`.
//   · `azimuthDeg`  — degrees around +Y, 0 = her facing (+Z, avatar.ts
//     calibrateFacing). Field aliases: `azimuth`, `azDeg`.
//   · absent / null / NaN (no observer has dragged yet, or the module is not
//     installed) ⇒ the fallback pose, not a level stare.
// ---------------------------------------------------------------------------

/** Fallback sky altitude when no orientation is published: 40° above level. */
export const STARGAZING_SKY_ALT_DEG_DEFAULT = 40;
/**
 * Neck tilt at 0° altitude (radians) — you still lift your chin a little when
 * you watch a horizon, and it keeps the mapping continuous into the fallback.
 */
export const STARGAZING_SKY_PITCH_BASE = 0.06;
/** Extra neck tilt per degree of sky altitude (radians/degree). */
export const STARGAZING_SKY_PITCH_PER_DEG = 0.0075;
/** Head yaw ceiling for the sky-azimuth follow (radians, ~29°). */
export const STARGAZING_HEAD_YAW_MAX = 0.5;
/** Fraction of the azimuth offset the head actually turns (gentle, not a snap). */
export const STARGAZING_SKY_YAW_GAIN = 0.5;

function finite(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function pick(raw: unknown, keys: readonly string[]): number | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  for (const k of keys) {
    const v = finite(rec[k]);
    if (v !== null) return v;
  }
  return null;
}

/**
 * Sky altitude in degrees from whatever the sky module published, or null when
 * there is nothing usable. Defensive because the shape is cross-agent: a
 * missing module, a pre-drag state, a string, a NaN or a different field name
 * all have to end in "null ⇒ fallback" rather than a broken neck.
 */
export function skyAltitudeDeg(raw: unknown): number | null {
  const v = pick(raw, ['altitudeDeg', 'altitude', 'altDeg', 'centerAltitudeDeg']);
  return v === null ? null : clamp(v, -90, 90);
}

/** Sky azimuth in degrees (0 = her facing), or null when unknown. */
export function skyAzimuthDeg(raw: unknown): number | null {
  const v = pick(raw, ['azimuthDeg', 'azimuth', 'azDeg', 'centerAzimuthDeg']);
  return v === null ? null : wrapDeg(v);
}

/** Wrap degrees into (−180, 180]. Explicit, so nothing can grow unbounded. */
export function wrapDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  let d = deg % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d;
}

/**
 * Neck pitch for a sky altitude, radians (negative = chin up).
 * `altitudeDeg = null` ⇒ STARGAZING_SKY_ALT_DEG_DEFAULT (40°), which is
 * exactly STARGAZING_HEAD_PITCH. Bounded by construction: a pure function of
 * the 0..1 blend and a ±1 breath, clamped to STARGAZING_HEAD_PITCH_MAX, so it
 * can never accumulate across frames (the bone layer rebuilds its own base).
 */
export function stargazingHeadPitchForSky(
  altitudeDeg: number | null | undefined,
  blend: number,
  breathe = 0,
): number {
  const alt = finite(altitudeDeg);
  const deg = alt === null ? STARGAZING_SKY_ALT_DEG_DEFAULT : clamp(alt, -90, 90);
  const b = clamp(Number.isFinite(blend) ? blend : 0, 0, 1);
  const wave = clamp(Number.isFinite(breathe) ? breathe : 0, -1, 1) * STARGAZING_HEAD_BREATHE;
  const pose = -(STARGAZING_SKY_PITCH_BASE + STARGAZING_SKY_PITCH_PER_DEG * deg);
  return clamp((pose + wave) * b, -STARGAZING_HEAD_PITCH_MAX, 0);
}

/**
 * Head yaw toward the sky's centre azimuth, radians, relative to her facing.
 * `azimuthDeg = null` ⇒ 0 (the safe fallback: she keeps her profile, which is
 * the shot the owner asked for). Clamped to ±STARGAZING_HEAD_YAW_MAX ~ ±29°,
 * so a wildly different azimuth convention can never spin her head around.
 */
export function stargazingHeadYaw(
  azimuthDeg: number | null | undefined,
  facingDeg: number,
  blend: number,
): number {
  const az = finite(azimuthDeg);
  if (az === null) return 0;
  const b = clamp(Number.isFinite(blend) ? blend : 0, 0, 1);
  const off = (wrapDeg(az - (Number.isFinite(facingDeg) ? facingDeg : 0)) * Math.PI) / 180;
  return clamp(off * STARGAZING_SKY_YAW_GAIN * b, -STARGAZING_HEAD_YAW_MAX, STARGAZING_HEAD_YAW_MAX);
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** A camera pose expressed the way CompanionCanvas' orbit state is. */
export interface CameraFraming {
  theta: number;
  phi: number;
  dist: number;
  lookX: number;
  lookY: number;
  lookZ: number;
}

/** Eased 0..1 blend driving both the camera move and the head tilt. */
export interface StarviewTween {
  from: number;
  to: number;
  t0: number;
  dur: number;
}

/**
 * The stargazing framing for a measured head height and a live aspect.
 * Pure: same inputs ⇒ same output, no mutation, no clock.
 */
export function stargazingFraming(
  headY?: number | null,
  aspect?: number | null,
): CameraFraming {
  const hy = Number.isFinite(headY as number)
    ? clamp(headY as number, 0.9, 1.9)
    : STARGAZING_REF_HEAD_Y;
  const a = Number.isFinite(aspect as number) && (aspect as number) > 0
    ? clamp(aspect as number, 0.35, 2.4)
    : STARGAZING_REF_ASPECT;
  // Half the width the lens actually sees at STARGAZING_DIST.
  const halfW = STARGAZING_DIST * Math.tan((STARGAZING_FOV * Math.PI) / 360) * a;
  return {
    theta: STARGAZING_THETA,
    phi: STARGAZING_PHI,
    dist: STARGAZING_DIST,
    lookX: 0,
    // Sitting above the head bone pulls her head below the frame centre and
    // keeps the upper-left of the frame as open sky for the star layer.
    lookY: clamp(hy + STARGAZING_LOOK_UP, 0.5, 2.2),
    lookZ: halfW * STARGAZING_SIDE,
  };
}

/** The reference framing (phone portrait, average cast head). Frozen. */
export const STARGAZING_CAMERA: CameraFraming = Object.freeze(stargazingFraming());

/** Orbit-space camera position for a framing — same maths as CompanionCanvas. */
export function framingCameraPosition(f: CameraFraming): Vec3 {
  const sp = Math.sin(f.phi);
  return {
    x: f.lookX + f.dist * sp * Math.sin(f.theta),
    y: f.lookY + f.dist * Math.cos(f.phi),
    z: f.lookZ + f.dist * sp * Math.cos(f.theta),
  };
}

/**
 * Blend the live orbit pose toward the stargazing pose.
 * `blend = 0` returns the orbit pose EXACTLY (normal chat is byte-identical),
 * `blend = 1` is the full close-up, and everything between is the ease — so
 * leaving mid-transition converges instead of stranding the camera.
 */
export function blendFraming(
  orbitPosition: Vec3,
  orbitLook: Vec3,
  star: CameraFraming,
  blend: number,
): { position: Vec3; look: Vec3 } {
  const b = clamp(Number.isFinite(blend) ? blend : 0, 0, 1);
  if (b <= 0) {
    return {
      position: { x: orbitPosition.x, y: orbitPosition.y, z: orbitPosition.z },
      look: { x: orbitLook.x, y: orbitLook.y, z: orbitLook.z },
    };
  }
  const cam = framingCameraPosition(star);
  const mix = (from: number, to: number) => from + (to - from) * b;
  return {
    position: {
      x: mix(orbitPosition.x, cam.x),
      y: mix(orbitPosition.y, cam.y),
      z: mix(orbitPosition.z, cam.z),
    },
    look: {
      x: mix(orbitLook.x, star.lookX),
      y: mix(orbitLook.y, star.lookY),
      z: mix(orbitLook.z, star.lookZ),
    },
  };
}

/**
 * Start (or re-start) the stargazing ease from wherever the blend is right
 * now. Re-starting — rather than stacking a second tween — is what keeps a
 * leave-mid-enter clean: the new tween begins at the current value and always
 * lands on its goal.
 */
export function startStarviewTween(
  current: number,
  to: number,
  t0: number,
  dur = STARVIEW_EASE_MS,
): StarviewTween {
  return {
    from: clamp(Number.isFinite(current) ? current : 0, 0, 1),
    to: to > 0 ? 1 : 0,
    t0,
    dur: Math.max(1, dur),
  };
}

/** Smoothstep — the pose starts and stops with zero velocity, no snap. */
export function sampleStarviewTween(tween: StarviewTween, now: number): number {
  const p = clamp((now - tween.t0) / tween.dur, 0, 1);
  const e = p * p * (3 - 2 * p);
  return tween.from + (tween.to - tween.from) * e;
}

/**
 * The additive head pitch for the stargazing pose with NO sky orientation
 * (the fallback the owner asked for: "looking up ~35-45 degrees").
 * Bounded by construction: it is a function of the 0..1 blend and a ±1 breath,
 * so it can never accumulate across frames (the bone layer re-applies it from
 * its own base; nothing here is ever `+=`-ed onto a quaternion).
 */
export function stargazingHeadPitch(blend: number, breathe = 0): number {
  return stargazingHeadPitchForSky(null, blend, breathe);
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
