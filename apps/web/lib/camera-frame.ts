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
  /** World X of the head bone — the face is centred on THIS (J-118). */
  headX?: number;
  /**
   * World Y of the topmost point of the rig (hair included), measured from the
   * loaded model (J-118). Absent ⇒ the historic `HEAD_TOP_FROM_BONE_M` guess.
   * This is what lets a 3.2 m rig and a 1.1 m rig land their head on the SAME
   * screen point instead of a per-model constant.
   */
  crownY?: number;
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
// Numbers are MEASURED on the vendored default cast (`public/models/
// seed-san.vrm`, bind pose: hips 0.796 / chest 1.057 / head 1.332, hair top
// 1.580 → the crown is 0.248 m above the head bone), lens 35° vertical, home
// tilt PHI_HOME, aim 1.208 m, projected through a real PerspectiveCamera in
// tests/starview-framing.test.ts:
//   OLD  dist 2.15 m → frame 1.356 m tall, head = 17.0 % of it,
//                      crown (hair) 22 % from the top of frame
//   NEW  dist 1.518 m → frame 0.957 m tall, head = 24.0 % of it,
//                      crown 11 % from the top, i.e. 0.10 m of clear air
//   ⇒ 1.42× larger on screen (2.01× the area) — the owner's "now too far".
//   Neither the vertical framing nor the crop margin depends on the phone /
//   desktop aspect: this lens is vertical-FOV locked.
// Everything here is pure: no clock, no DOM, no scene.
// ---------------------------------------------------------------------------

/** Vertical FOV of the chat lens (CompanionCanvas PerspectiveCamera). */
export const CHAT_CAMERA_FOV = 35;

/** span → lens distance for the resting portrait (upperBodyHome used 3.25). */
export const CHAT_HOME_SPAN_FACTOR = 2.83;
/**
 * Never closer than this — the shortest shipped rig (a70, 1.14 m) would sit at
 * 1.11 m under the head-share rule and read as a speck-free head anyway; this
 * floor keeps the chibi's shoulders in shot. Deliberately BELOW the old 2.15 m
 * floor: the head-share rule is the real closeness limit now.
 */
export const CHAT_HOME_DIST_MIN = 1.4;
/**
 * Never further than this (odd root scales). Raised from 2.15 by J-118: the
 * distance is now derived from the MEASURED head, and the extremest rig on the
 * shipped CDN (a396-swagrazor, 3.21 m) needs 3.0 m to put its head on the same
 * screen point as everyone else. This is a sanity clamp, not the framing.
 */
export const CHAT_HOME_DIST_MAX = 3.2;
/**
 * THE ONE standard on-screen location of the face in the chat room.
 *
 * NDC y, +1 = top edge, 0 = vertical middle. Every character's resting camera
 * is solved so the CENTRE of its measured head lands exactly here, whatever
 * the rig's height. Owner 2026-12-13 (J-118, verbatim):
 *   「some characters are too tall, and their head always out of the screen.
 *     please make all character start up at the chart room, face and head
 *     center and middle in the standard location, make a head face location
 *     standard location in the chat room and every character face start at
 *     this location spot.」
 *
 * 0.30 = the face centre 35 % of the way down the frame: just above the middle,
 * with real air above the hair. The height of the head on screen stays the
 * same share (`CHAT_HEAD_FRAME_SHARE`), so a 1.14 m chibi and a 3.21 m rig are
 * framed as the same person looking at the same camera.
 */
export const HOME_FACE_ANCHOR_NDC_Y = 0.3;
/**
 * How much of the frame's HEIGHT one head occupies, measured head → crown.
 * 0.26 reproduces the shipped portrait (seed-san: 0.248 / 0.957 = 0.259), so
 * the default cast's head size does not change while the AIM is normalised.
 */
export const CHAT_HEAD_FRAME_SHARE = 0.26;
/** Where the face centre sits inside the measured head box (0 = bone, 1 = crown). */
export const HEAD_CENTRE_IN_HEAD = 0.5;
/**
 * Sanity floor for the hips in the resting shot (NDC y). The head-share rule
 * decides the distance; this only catches a rig whose torso is so long that the
 * shot would become a floating head. Real rigs land their hips at −0.95…−1.05,
 * well inside it, so it never shapes the normal cast.
 */
export const CHAT_HIPS_NDC_FLOOR = -1.35;
/**
 * Lateral aim clamp for the resting shot. The face is centred, so this only
 * guards a rig whose root is genuinely off to the side (metres).
 */
export const CHAT_HOME_LOOK_X_LIMIT = 0.35;
/**
 * Aim ceiling for the RESTING chat framing — LEGACY, no longer applied.
 *
 * Before J-118 this capped the home aim at 1.28 m. That absolute cap (plus the
 * 2.15 m distance ceiling) is exactly why a tall rig's head left the frame: the
 * camera kept aiming at a 1.28 m chest while the head sat at 1.8–2.7 m. The
 * aim now comes from `HOME_FACE_ANCHOR_NDC_Y` and the measured head, and the
 * live drag window is `LOOK_Y_MAX` / `lookCeilingFor()` in `lib/orbit-limits.ts`.
 * Kept as the number the pre-J-118 framing used, so tests can still state what
 * changed instead of silently forgetting it.
 */
export const CHAT_HOME_LOOK_Y_MAX = 1.28;
/** Clear air wanted above the crown, metres (crop guard, pinned by tests). */
export const CHAT_HOME_CROWN_MARGIN_M = 0.1;
/**
 * Head bone → the crown of the SKULL, metres. MEASURED, not guessed: in
 * `public/models/seed-san.vrm` the head bone sits at y 1.332 and the head mesh
 * tops out at 1.559 (0.227), i.e. a VRM head is ~23 cm tall above its bone —
 * the earlier 0.155 guess was 7 cm optimistic and would have cropped a taller
 * rig. The hair reaches 1.580 (0.248); that extra 2 cm is absorbed by the
 * CHAT_HOME_CROWN_MARGIN_M of air above this box.
 * `tests/starview-framing.test.ts` re-measures the vendored VRM and fails if
 * this constant ever becomes optimistic again.
 */
export const HEAD_TOP_FROM_BONE_M = 0.23;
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
 * The measured height of the head (head bone → top of the hair), metres.
 * `crownY` comes from the loaded model; without it the historic skull estimate
 * is used so every caller predating J-118 still gets a sane number.
 */
export function headHeightFrom(bones: BoneY): number {
  const crown = Number.isFinite(bones.crownY as number)
    ? (bones.crownY as number)
    : bones.headY + HEAD_TOP_FROM_BONE_M;
  // Sanity window: a real head (hair included) is 0.12–0.55 m even on the
  // 3.2 m giant rig, so a rig carrying a prop above the hair cannot inflate the
  // measurement and shrink the character.
  return clamp(crown - bones.headY, 0.12, 0.55);
}

/** Where the face centre is, in world Y — half a measured head above the bone. */
export function faceCentreY(bones: BoneY): number {
  return bones.headY + headHeightFrom(bones) * HEAD_CENTRE_IN_HEAD;
}

/**
 * How far BELOW a point the aim must sit, as a fraction of the lens distance,
 * to land that point on NDC y = `anchor`.
 *
 * Exact orbit solve (`camera.lookAt` with world up, distance `d`, home tilt
 * `PHI_HOME`): a point `h` above the aim projects to
 *   ndc = (h·sinφ) / ((d − h·cosφ)·tanH)
 * and solving ndc = anchor for h/d gives this fraction. It depends only on the
 * anchor — not on the rig, the distance or the aspect.
 */
export function anchorAimFraction(anchor: number): number {
  const tanH = Math.tan(CHAT_HALF_FOV_RAD);
  const sinP = Math.sin(PHI_HOME);
  const cosP = Math.cos(PHI_HOME);
  return (anchor * tanH) / (sinP + anchor * tanH * cosP);
}

/** Aim (`.y`) that puts a point at `pointY` exactly on `anchor` NDC y. */
export function faceAnchorLookY(pointY: number, dist: number, anchor = HOME_FACE_ANCHOR_NDC_Y): number {
  return pointY - anchorAimFraction(anchor) * dist;
}

/**
 * The lens distance the head-share rule wants: one measured head occupies
 * `CHAT_HEAD_FRAME_SHARE` of the frame's height.
 */
export function headShareDist(bones: BoneY): number {
  return headHeightFrom(bones) / (CHAT_HEAD_FRAME_SHARE * 2 * Math.tan(CHAT_HALF_FOV_RAD));
}

/**
 * The distance at which a point BELOW the face centre (`pointDelta` metres
 * below it) sits on NDC y = `anchor` (negative = toward the bottom edge).
 * Anchored to the same orbit solve as `anchorAimFraction`.
 */
function distForBelowPoint(pointDelta: number, anchor: number): number {
  if (!(pointDelta > 0)) return 0;
  const tanH = Math.tan(CHAT_HALF_FOV_RAD);
  const sinP = Math.sin(PHI_HOME);
  const cosP = Math.cos(PHI_HOME);
  // t = point − aim = H·d − below, and dd = anchor ⇒ t = d·M(anchor):
  const H = anchorAimFraction(HOME_FACE_ANCHOR_NDC_Y);
  const M = (anchor * tanH) / (sinP + anchor * tanH * cosP);
  return pointDelta / (H - M);
}

/**
 * The lens distance at which the hips sit on the frame's bottom guard line
 * (`CHAT_HIPS_NDC_FLOOR`). Not a framing rule of its own — a sanity guard so a
 * broken/hyper-long torso cannot turn the standard shot into a floating head.
 */
export function hipsFloorDist(bones: BoneY): number {
  const below = faceCentreY(bones) - bones.hipsY;
  return distForBelowPoint(below, CHAT_HIPS_NDC_FLOOR);
}

/**
 * The resting chat framing (the "startup" shot) — ONE standard face location
 * for every rig (owner J-118, see `HOME_FACE_ANCHOR_NDC_Y`).
 *
 * This is THE default the owner sees on entering chat and the pose the camera
 * must return to after a star scene, a minigame or a double-tap reset. The
 * star-stage QUIT button should call `defaultChatFraming(bones)` (below).
 *
 * The camera is a PURE FUNCTION of the measured rig:
 *   1. measure the head (head bone → crown; `crownY` comes from the model),
 *   2. `dist` so one head is `CHAT_HEAD_FRAME_SHARE` of the frame's height
 *      (a hips sanity guard, a floor and a ceiling are the only clamps),
 *   3. solve the aim so the face CENTRE lands exactly on `HOME_FACE_ANCHOR_NDC_Y`
 *      (and centre the face horizontally on the head bone).
 *
 * Why this replaces the old rule: the old aim was `min(torso aim, 1.28 m)` and
 * the distance was capped at 2.15 m, so a head at 1.8–2.7 m was aimed at a
 * 1.28 m chest and projected clean off the top of the frame. Nothing here is a
 * per-model constant — a 1.14 m chibi and a 3.21 m rig are solved separately
 * and land on the same screen point.
 *
 * Because the chat lens is a VERTICAL-FOV camera the vertical answer is the
 * same on a phone and on a wide window; the horizontal axis is never binding.
 */
export function chatHome(bones: BoneY): CameraHome {
  const dist = clamp(
    Math.max(headShareDist(bones), hipsFloorDist(bones)),
    CHAT_HOME_DIST_MIN,
    CHAT_HOME_DIST_MAX,
  );
  const lookY = faceAnchorLookY(faceCentreY(bones), dist);
  const hx = Number.isFinite(bones.headX as number)
    ? (bones.headX as number)
    : Number.isFinite(bones.chestX as number) && Number.isFinite(bones.hipsX as number)
      ? (bones.chestX as number) * 0.45 + (bones.hipsX as number) * 0.55
      : 0;
  const lookX = clamp(hx, -CHAT_HOME_LOOK_X_LIMIT, CHAT_HOME_LOOK_X_LIMIT);
  return { lookX, lookY, dist };
}

/**
 * THE default chat framing under the name a leaving surface should call.
 * Alias (not a copy) of `chatHome`, so the QUIT / exit path can never drift
 * from what the canvas actually uses on entry.
 */
export const defaultChatFraming = chatHome;

/**
 * The default chat shot as a CAMERA POSE (world position + world look target),
 * for a surface that owns its own camera — the star stage's QUIT button, a
 * minigame exit, a test. Exactly the pose `CompanionCanvas.applyCamera` builds
 * from `homeDist` + `HOME.theta` + `PHI_HOME` after `chatHome`, so resetting a
 * camera to this is indistinguishable from leaving chat and coming back.
 */
export function defaultChatPose(bones: BoneY): { position: Vec3; look: Vec3 } {
  const home = chatHome(bones);
  return {
    position: framingCameraPosition({
      theta: 0,
      phi: PHI_HOME,
      dist: home.dist,
      lookX: home.lookX,
      lookY: home.lookY,
      lookZ: 0,
    }),
    look: { x: home.lookX, y: home.lookY, z: 0 },
  };
}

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
 * r345 final: 1.2 m. A profile is as wide as the head is DEEP, and on a phone
 * (aspect 0.46) that depth is what fills the frame, not the shoulders. At
 * 1.2 m the half-frame is 0.174 m wide, the head box (HEAD_HALF_DEPTH_M, hair
 * included) spans ~75 % of the frame width, so the skull's trailing edge is
 * pinned at 90 % of the half-width (see STARGAZING_HEAD_EDGE) — the whole
 * skull stays inside with margin at every aspect.
 * Vertically the head is ~30 % of a 0.757 m frame (the resting chat shot is
 * 17 %), so it reads as a close-up while the top third stays open sky.
 */
export const STARGAZING_DIST = 1.2;
/** Aim above the head bone so her head sits low and the sky above stays open. */
export const STARGAZING_LOOK_UP = 0.07;
/**
 * Side offset FLOOR, as a fraction of the frame's horizontal half-width.
 * 0.16 puts her head centre at 58 % of the frame width — which is as far
 * toward the side as a 1.2 m close-up CAN go on a phone, because a profile is
 * as wide as the skull is deep (HEAD_HALF_DEPTH_M) and on a 0.46 aspect that
 * depth already fills ~75 % of the frame width. See `stargazingSide`.
 */
export const STARGAZING_SIDE = 0.16;
/**
 * Side offset CEILING, fraction of the half-width (head centre ≤ 81 % of the
 * frame width). On a wide window the same head is a smaller share of the
 * width, so she can sit properly in the side third instead of "just right of
 * centre" — without ever running into the right edge on an ultrawide.
 */
export const STARGAZING_SIDE_MAX = 0.62;
/**
 * Where the TRAILING edge of her skull (hair included) is allowed to reach,
 * as an NDC x (1 = frame edge). This is the composition rule the owner asked
 * for — "right next to you, on your side" — expressed as a hard edge instead
 * of a magic centre: place the head as far to the side as this edge allows.
 */
export const STARGAZING_HEAD_EDGE = 0.9;

/**
 * Side offset for a given aspect: push her head into the side third until the
 * back of her skull reaches STARGAZING_HEAD_EDGE, then stop; never closer to
 * centre than STARGAZING_SIDE.
 *
 *   phone 0.46   → 0.16 (58 % of width, edge-limited: the whole skull is
 *                        already 75 % of the frame width at 1.2 m)
 *   small 0.56   → 0.29 (64 %)
 *   desktop 1.6  → 0.62 (81 %, the ceiling)
 *
 * Pure. `lookZ = stargazingSide(a) · halfWidthAt(a)`, which is exactly the
 * NDC x of her head centre because the camera sits on her +X side.
 */
export function stargazingSide(aspect: number): number {
  const a = Number.isFinite(aspect) && aspect > 0 ? clamp(aspect, 0.35, 2.4) : STARGAZING_REF_ASPECT;
  const halfW = STARGAZING_DIST * Math.tan((STARGAZING_FOV * Math.PI) / 360) * a;
  const edgeLimited = STARGAZING_HEAD_EDGE - HEAD_HALF_DEPTH_M / halfW;
  return clamp(edgeLimited, STARGAZING_SIDE, STARGAZING_SIDE_MAX);
}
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
    // Side third, edge-anchored: the skull's trailing edge stops at
    // STARGAZING_HEAD_EDGE on every screen, so a phone gets the tightest
    // safe side placement and a desktop gets a true side third.
    lookZ: halfW * stargazingSide(a),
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
