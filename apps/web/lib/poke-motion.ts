// ===========================================================================
// POKE MOTION MODEL — the ONLY place a poke direction is turned into motion.
// ===========================================================================
// Owner 2026-11-29 (standing rules, verbatim):
//
//   "front poke = recoil backward, away from the viewer. Back poke = lean
//    forward, toward the viewer. 45° side poke is CURRENTLY GOOD — do not
//    break it. A pure side poke must lean LATERALLY to the OPPOSITE side,
//    laterally, NOT blending into the front/back pitch axis."
//
// Why this module exists
// ----------------------
// The previous implementations scattered the decision across three frames:
// `classifyPoke` worked in the character frame, `CompanionCanvas` blended the
// punch ray with the CAMERA's right axis and the finger's SCREEN side, and
// `V1Avatar` applied the result as an Euler delta in whatever frame the bone
// happened to be authored in. Each round of sign flipping fixed one model and
// broke another, because "screen-left" and "her right" are the same letter `x`
// in three different coordinate systems.
//
// This module removes the ambiguity:
//
//   1. `POKE_MOTION_SPEC` states, for all 8 poke directions, how the TOP of
//      the body travels along HER OWN axes — `axial` along her forward axis
//      (+ = the way she faces), `lateral` along her right axis (+ = her
//      right). It never mentions the camera, world X, or screen pixels.
//   2. `pokeMotionFor()` is the single conversion from a classified poke to a
//      motion intent. The only runtime input is `sideSign` — which side of
//      HER body the contact sits on (`classifyPoke().sideSign`).
//   3. `pokeMotionFall()` encodes that intent into the `fallX`/`fallZ` pair
//      `pokeBodyReaction()` consumes. The body reaction reads that pair as
//      HER frame, and the avatar applies it about HER axes, read from the
//      skeleton (see `worldAxisDelta` in lib/vrm/avatar.ts).
//
// There is no camera in this file, by construction. That is the fix for "it
// looked correct in a test and reversed itself on the phone": a change of
// model, camera orbit, or world rotation cannot reach these numbers.
//
// THE OWNER'S ASYMMETRY (deliberate, not an accident)
// ---------------------------------------------------
// A 45° diagonal keeps the lean it has had since r291 — the SHOULDER rotates
// toward the finger while the body recoils backward — because the owner has
// called that motion good in three separate reports. A pure 90° side poke is
// different: it has no depth component to absorb, so leaning into the finger
// reads as being *dragged* by the poke; the body must instead bend AWAY to
// stay balanced. Hence `lateralSense` below: `toward-contact` for the four
// diagonals, `away-from-contact` for the two pure side directions.
//
// If the owner ever asks for the diagonal to bend away as well, change
// `lateralSense` on those four rows. Nothing else moves.
// ===========================================================================

import type { PokeDirection } from './poke-hit';

/** Which rig channels a motion is allowed to drive. */
export type PokeChannel = 'pitch' | 'bend';

/**
 * Where the lateral component points. `toward-contact` = the top of the body
 * moves to the same side of her body as the contact; `away-from-contact` = the
 * opposite side. `none` = no lateral motion at all.
 */
export type LateralSense = 'none' | 'toward-contact' | 'away-from-contact';

export interface PokeMotionRow {
  /** The owner's rule, quoted so the table is self-explaining in review. */
  ownerRule: string;
  /**
   * Motion along HER forward axis. +1 = toward the way she faces (toward a
   * viewer standing in front of her), −1 = backward, away from that viewer.
   */
  axial: number;
  /**
   * Magnitude of the motion along HER right axis. The SIDE comes from
   * `lateralSense` + the contact's `sideSign`, because the same direction
   * label can be reached by a contact on either side after classification.
   */
  lateral: number;
  lateralSense: LateralSense;
  /**
   * The channels this direction is ALLOWED to move. A pure side poke lists
   * only `bend`, and `pokeMotionFall()` hands the body an exactly-zero axial
   * component, so a pitch leak is impossible rather than "small".
   */
  channels: readonly PokeChannel[];
}

/**
 * THE SPEC. Screen-space statement is the home view — the camera on +Z looking
 * at her, which is where the owner judges the move — and the rig channels are
 * what actually carries it.
 *
 *   | direction   | top of body moves                       | channels      |
 *   |-------------|-----------------------------------------|---------------|
 *   | front       | backward, away from the viewer          | pitch −       |
 *   | back        | forward, toward the viewer              | pitch +       |
 *   | left        | laterally toward HER RIGHT (screen-l)   | bend +        |
 *   | right       | laterally toward HER LEFT (screen-r)    | bend −        |
 *   | frontLeft   | backward + toward her left (45°)        | pitch − bend −|
 *   | frontRight  | backward + toward her right (45°)       | pitch − bend +|
 *   | backLeft    | forward  + toward her left (45°)        | pitch + bend −|
 *   | backRight   | forward  + toward her right (45°)       | pitch + bend +|
 *
 * "left"/"right" name the side the punch came FROM (`directionFromOctant`):
 * `left` = a poke from her left flank, so the contact sits on her left and she
 * leans to her right. With the home camera her left is screen-right, so the
 * lean is screen-left — the opposite side, as the owner asked.
 */
/**
 * The pure 90° row, shared by both flanks. `zone === 'side'` selects it no
 * matter which octant the ray was promoted to: r291's promotion turns a
 * depth-dominated flank ray into `frontLeft`/`frontRight`, and keying the spec
 * off that label is exactly how a pure side poke used to arrive on the pitch
 * channel. The ZONE is the fact; the octant label is an artefact of the ray.
 */
const PURE_SIDE: PokeMotionRow = {
  ownerRule: 'pure side poke leans LATERALLY to the OPPOSITE side, zero pitch',
  axial: 0,
  lateral: 1,
  lateralSense: 'away-from-contact',
  channels: ['bend'],
};

export const POKE_MOTION_SPEC: Readonly<Record<PokeDirection, PokeMotionRow>> = {
  front: {
    ownerRule: 'front poke = recoil backward, away from the viewer',
    axial: -1,
    lateral: 0,
    lateralSense: 'none',
    channels: ['pitch'],
  },
  back: {
    ownerRule: 'back poke = lean forward, toward the viewer',
    axial: 1,
    lateral: 0,
    lateralSense: 'none',
    channels: ['pitch'],
  },
  left: PURE_SIDE,
  right: PURE_SIDE,
  // 45° diagonals: the owner-approved blend. The 0.55 / 0.85 ratio is the
  // shipped r291 blend (the ray's axial weight over the finger-side lateral
  // weight) frozen as a spec row, so the motion the owner called good cannot
  // drift when the blending code around it changes. Normalised on use.
  frontLeft: {
    ownerRule: '45° side poke is CURRENTLY GOOD — do not break it',
    axial: -0.55,
    lateral: 0.85,
    lateralSense: 'toward-contact',
    channels: ['pitch', 'bend'],
  },
  frontRight: {
    ownerRule: '45° side poke is CURRENTLY GOOD — do not break it',
    axial: -0.55,
    lateral: 0.85,
    lateralSense: 'toward-contact',
    channels: ['pitch', 'bend'],
  },
  backLeft: {
    ownerRule: '45° side poke is CURRENTLY GOOD — do not break it',
    axial: 0.55,
    lateral: 0.85,
    lateralSense: 'toward-contact',
    channels: ['pitch', 'bend'],
  },
  backRight: {
    ownerRule: '45° side poke is CURRENTLY GOOD — do not break it',
    axial: 0.55,
    lateral: 0.85,
    lateralSense: 'toward-contact',
    channels: ['pitch', 'bend'],
  },
};

/**
 * A motion intent in HER frame, unit length in the XZ (lean) plane.
 * `axial` is along her forward axis, `lateral` along her right axis.
 */
export interface PokeMotion {
  axial: number;
  lateral: number;
  /** The channels this motion is permitted to drive — see PokeMotionRow. */
  channels: readonly PokeChannel[];
  direction: PokeDirection;
}

const POKE_MOTION_TABLE = POKE_MOTION_SPEC;

export type PokeZoneHint = 'side' | 'other';

/**
 * Which spec row a poke takes. The `side` ZONE (a contact on the flank, where
 * lateral offset dominates depth) always takes the pure lateral row, even when
 * r291's promotion labelled its ray `frontLeft`/`frontRight`. Every other zone
 * takes the row for its classified direction.
 */
export function pokeMotionSpecRow(
  direction: PokeDirection,
  zoneHint: PokeZoneHint = 'other',
): PokeMotionRow {
  if (zoneHint === 'side') return PURE_SIDE;
  return POKE_MOTION_TABLE[direction];
}

/**
 * THE single conversion: classified poke → motion intent.
 *
 * `sideSign` is `classifyPoke().sideSign`: +1 when the contact sits on her
 * RIGHT, −1 when it sits on her LEFT. It is the only per-poke input besides
 * the direction label, and it is measured from the skeleton, not the camera.
 */
export function pokeMotionFor(
  direction: PokeDirection,
  sideSign: number,
  zoneHint: PokeZoneHint = 'other',
): PokeMotion {
  const row = pokeMotionSpecRow(direction, zoneHint);
  const side = sideSign >= 0 ? 1 : -1;
  const lateralSign = row.lateralSense === 'toward-contact'
    ? side
    : row.lateralSense === 'away-from-contact'
      ? -side
      : 0;
  // A direction may never drive a channel its spec row does not list. This is
  // the "side poke must not blend into pitch" invariant, enforced in data.
  const axial = row.channels.includes('pitch') ? row.axial : 0;
  const lateral = row.channels.includes('bend') ? row.lateral * lateralSign : 0;
  const len = Math.hypot(axial, lateral);
  if (len < 1e-9) {
    return { axial: 0, lateral: 0, channels: row.channels, direction };
  }
  return {
    axial: axial / len,
    lateral: lateral / len,
    channels: row.channels,
    direction,
  };
}

/**
 * Encode a motion intent for `pokeBodyReaction()`, which takes `fallX` /
 * `fallZ` in HER frame:
 *
 *   az   = −fallZ, and `spinePitch = az·gain·punch`, so
 *        fallZ = −axial  →  a front poke (axial −1) gives spinePitch < 0
 *        → the top of the body tips BACKWARD, away from a viewer in front.
 *   chestRoll = −fallX·gain, and bend > 0 tips toward +right, so
 *        fallX = −lateral  →  +lateral (her right) gives chestRoll > 0 →
 *        the top of the body tips toward HER RIGHT.
 *
 * so the encoding is a plain sign pair, decided here and nowhere else:
 *
 *   fallZ = −axial      (front: axial −1 → fallZ +1 → spinePitch < 0 → away)
 *   fallX = −lateral    (left flank: lateral +1 (her right) → she leans to her
 *                       right, away from the contact)
 *
 * THIS is the only frame conversion in the poke path. The canvas calls it; the
 * reaction consumes its output; the avatar applies it about HER axes read from
 * the skeleton. No caller may re-derive a sign.
 */
export function pokeMotionFall(motion: PokeMotion): { x: number; z: number } {
  return { x: motion.lateral === 0 ? 0 : -motion.lateral, z: motion.axial === 0 ? 0 : -motion.axial };
}

/**
 * The same intent as a WORLD XZ direction, given her axes. Used by the
 * verification harness (screen-space projection) and by tests — never by the
 * runtime path, which stays in her frame end to end.
 */
export function pokeMotionWorld(
  motion: PokeMotion,
  forward: { x: number; z: number },
  right: { x: number; z: number },
): { x: number; z: number } {
  return {
    x: forward.x * motion.axial + right.x * motion.lateral,
    z: forward.z * motion.axial + right.z * motion.lateral,
  };
}
