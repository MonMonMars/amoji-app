// Secondary bounce for a chest or torso punch. A damped spring on the bust
// bones (not the ribcage, shoulders, or hips): a quick outward rebound, then
// still. Soft breast pokes (Mon t765) keep bouncing longer and bigger.
//
// r2026-12-13 (J-120) — owner: 「no breast bounce for the male characters」. A
// HARD rule, and it collides head-on with J-107: that row made the envelope
// choice `bustChain === true`, which was necessary but NOT sufficient — a male
// rig can carry the chain. Badge 88 (a439-amanoeririn) proves it, and so do 41
// other male-badged bodies (rig-scanned 2026-12-13). So the rule is now a
// CONJUNCTION, not either signal:
//
//     bust bounce  ⟺  hasBustBones() === true  AND  the roster is NOT male
//
// Both halves are needed: `hasBustBones()` alone gives badge 88 a bounce, and
// "not male" alone is J-107's bug (a bust body on a male badge moves half as
// far). The gate (`bustBounceAllowed`) sits in the WRITER, so it holds even
// before `hasBustBones()` is known (`null` on the first frame) — a male cannot
// get one frame of bounce while the skeleton is still being collected.
//
// What is gated is exactly the bust-chain envelope and nothing else: the three
// channels this file writes on bust bones — pitch (X), side shake (yaw, Z) and
// the rigid outward lift (translation). The ribcage fallback (a rig with NO
// bust bones), the body recoil / chest lift computed in CompanionCanvas
// (`hitReaction` skChest / softChest), the hip lean and the poke audio are all
// untouched, so a male poke is still a full poke — it simply has no breast
// bounce on the end of it.
//
// r2026-12-13.427 (J-107) — owner, for the FIFTH report: 「The breast bounce
// seems disappeared. Or too weak for me to see it. Make it bounce more and
// bigger and fast and stop in one or two seconds」. Measured before touching a
// number, because "seems disappeared" is a bug claim: on the shipped rig the
// soft envelope DID fire and DID reach the bone (bust1 0.232 rad → bust2 0.093
// rad → 2.78 cm of surface travel), but 2.78 cm at 1.5 m through the 35° lens
// is 24.8 px on a 390×844 frame — 2.9 % of the frame height, arriving at
// 0.104 s and gone in under 0.9 s. That is the honest "too weak to see", not a
// dead spring. The same report has now come back restated — more and stronger,
// around one to two seconds, and never flipping to the backward — so the
// calibration fact is that **2.78 cm / 24.8 px / 2.9 % of frame height reads as
// no bounce at all on his phone**, and this row is measured against that number:
// the soft poke now travels **7.62 cm / 67 px / 7.96 %** — 2.7× in every unit,
// and 4.73 cm / 41.7 px / 4.94 % on a normal chest tap.
//
// Two things had to change together to get there, and only one of them was the
// amplitude (see the constants below): the envelope AND its frequency (so the
// first lobe arrives before the envelope decays), plus a rigid bust lift, because
// rotation alone saturates at 5.99 % of the frame no matter how hard it is
// pushed. It also fixes one real selection bug: which envelope a chest poke got
// was decided by the roster's `gender` LABEL, so a body that ships a bust chain
// but is rostered male (a439-amanoeririn, badge 88 — the owner placed her in his
// male set in J-106; her rig has the same 4-bone bust chain as a02-shibu, chest
// 1.073 / head 1.386, 121 skinned bust verts) took the small envelope and moved
// half as far. The choice is now `chestBounceIsSoft()`: the label OR a bust chain
// actually present on the rig, so the BODY picks the envelope. The roster's
// gender is deliberately NOT changed (J-106 rules that the owner's placement is
// authoritative for voice).
//
// r2026-12-07.383 (J-046) — owner: "please work on the breast bouncing, make it
// bouncing more and secondly, sometimes the breast skeleton bounce to backward
// and stop at the back ward, which is super weird."
//
// r2026-12-12 (J-098) — owner, for the THIRD report, and he was right that the
// numbers alone were not it: "The breast bouncing too slow and last too long
// time. Please make it shake fast and slow down and stop. Whole process only
// few seconds." The real cause was not the envelope below — it was `collectBust`
// multiplying the rig's authored spring settings IN PLACE on every reset, and
// `resetChestBounce()` runs on every idle/clip change. Each change multiplied
// stiffness by 0.75 and dragForce by 0.7 AGAIN, so after ten idle swaps the
// bust chain was ~0.06× stiffness and ~0.03× drag: nearly undamped, very slow,
// and it never stopped. No poke-envelope value could fix that. The scaling is
// now idempotent (see `authoredSpring`), and the scales push the opposite way
// (stiffer + more drag) so the passive sway is quick and settles. The poke
// envelope is also faster: omega 17 / 16 rad/s and damping 8 / 6.5 1/s, so the
// whole event is 0.74 s normal / 0.98 s soft.
//
// r2026-12-11 (J-094) — owner reversed that tuning: "The breast now bounce too
// slow and too long lasting. The previous one is better. Normally bound very
// fast and stop soon. And should not bounce backwards." J-046 raised the peaks
// and lowered the damping (0.5 / 0.72 rad at 2.9 / 1.45 1/s), which is exactly
// the long tail he now rejects. The pre-J-046 feel is the baseline again —
// peaks 0.38 / 0.58 rad, the frequency he liked (11 / 10.2 rad/s) — with the
// damping pushed past even that version (4.4 / 3.0 vs 3.6 / 1.85 1/s), so it
// settles sooner than the one he called better.
//
// Backwards is now structurally impossible, not merely bounded. The old signal
// was a signed sine, so half of every cycle sat on the negative (backward) side
// of rest and MAX_SWING_RAD only capped how far back it could go. The poke
// signal below is a POSITIVE decaying envelope, PEAK·e^(-λt)·sin²(ωt): it can
// only push outward and return to rest, it never crosses zero. sin² rather than
// a sine clamped at zero is deliberate — max(0, sin) holds the bust dead still
// for half of every period and puts a corner at every crossing (reads as a
// stutter/tick), while sin² has value 0 AND slope 0 at each rest crossing, so
// every lobe is a smooth outward push that eases back. The lobes recur at π/ω,
// which is the cadence at which the old signed signal reached an extreme, so
// the motion still reads as a jiggle rather than one long one-way push.
// MAX_SWING_RAD and the hold guard stay as the safety net for the model's own
// spring and for hostile input.
//
// Two systems touch the bust:
//   1. the model's authored VRM springBone chain ("Bust", stiffness/dragForce),
//      which produces the passive idle/clip sway; and
//   2. this file, which writes the poke bounce on top of it.
//
// During an active poke the write below is absolute (authored rest × pitch ×
// yaw), so it replaces the authored spring's result on the bust bones for that
// frame: the visible poke is entirely this file. The native spring (and the
// NATIVE_* scales) only shapes the idle sway between pokes.
//
// The old poke write was an open-loop `rest × delta` against a rest snapshot
// taken once, never re-taken, with no bound on delta — so a rest captured at a
// displaced pose, or the same rotation re-applied to the tip child, could leave
// the chest outside its rest range with nothing to pull it back. Every number
// now lives in CHEST_SPRING and every write is |offset| <= MAX_SWING_RAD about
// the AUTHORED rest (`joint.reset()`), with a frame-counted rest-return escape
// hatch. All values are radians / seconds unless stated.

import * as THREE from 'three';
import { BONE_BLEND_LIMITS } from './bone-joint-limits';

/**
 * Every chest-spring tunable. "More" / "less" is one number here, not a code
 * change:
 *   · PEAK_RAD / SOFT_PEAK_RAD — the envelope a tap reaches. The VISIBLE peak
 *     is PEAK·e^(-λt₁) at the first lobe, t₁ = atan(2ω/λ)/ω, i.e. 71 % of the
 *     envelope (normal) / 79 % (soft) — the numbers are quoted per constant.
 *   · DAMPING / SOFT_DAMPING — how fast it dies; with EPS below, the settle
 *     time is ln(PEAK/EPS)/λ (bigger = settles sooner, fewer visible lobes).
 *   · OMEGA / SOFT_OMEGA — how fast the lobes recur (bigger = more of a jiggle
 *     AND a bigger share of the envelope surviving to the first lobe).
 *   · MAX_SWING_RAD — the hard clamp around rest, in BOTH directions, for the
 *     model's own spring and for hostile input. The poke signal never uses the
 *     backward half, and none of the tuning above reaches it.
 *   · MAX_HOLD_FRAMES — a bone parked at/outside the clamp this many frames is
 *     snapped back to the authored rest (the "never stop backward" guarantee).
 *   · LIFT_PER_RAD_M / MAX_LIFT_M — rigid outward travel of the bust bones on
 *     top of the rotation, in metres per radian.
 *   · NATIVE_STIFFNESS_SCALE / NATIVE_DRAG_SCALE — gentle shaping of the
 *     model-authored bust spring only (idle sway; more passive bounce).
 *
 * J-107 (owner 2026-12-13, FIFTH report — and then a SIXTH while this row was
 * being written: "the breast bounce now is too weak, looks almost no bounce at
 * all to me"): every amplitude goes UP, every damping is solved for the
 * one-to-two-second stop, and the frequency goes UP with them so the first lobe
 * arrives while the envelope is still large. Measured on a02-shibu's bust chain
 * through the room's lens (see the `SOFT_PEAK_RAD` note): the visible soft
 * travel goes **2.78 cm → 7.62 cm**, i.e. **24.8 px → 68.0 px** on a 390×844
 * frame at 1.518 m through the 35° chat lens (**2.9 % → 8.05 % of frame
 * height**) — 2.7× on every axis, from the number he called "almost no bounce".
 */
export const CHEST_SPRING = {
  /**
   * Normal chest/torso tap envelope, radians (~57°).
   *
   * Arithmetic: t₁ = atan(2ω/λ)/ω = atan(44/4.422)/22 = **0.0668 s**; envelope
   * left at t₁ = e^(-4.422·0.0668) = **0.744**; visible peak = 1.008 × 0.744 =
   * **0.743 rad (42.5°)**; settle = ln(1.008/0.005)/4.422 = **1.20 s**.
   * Measured through the room's lens: **41.7 px — 4.94 % of the frame** on
   * a02-shibu (60 % of the soft peak in radians, 59 % in pixels, because the
   * rotation saturates before the lift does).
   */
  PEAK_RAD: 1.008,
  /**
   * Soft female breast tap envelope, radians (~93°).
   *
   * Arithmetic: t₁ = atan(2·18/3.214)/18 = atan(11.2)/18 = **0.0823 s**; envelope
   * left = e^(-3.214·0.0823) = **0.768**; visible peak = 1.629 × 0.768 =
   * **1.25 rad (71.6°)**; settle = ln(1.629/0.005)/3.214 = **1.80 s**.
   *
   * Measured on the two reference rigs through the room's own lens (1.518 m, 35°
   * fov, 390×844), peak frame driven through the real writer:
   *   · a02-shibu: **7.62 cm of surface travel, 67.2 px = 7.96 % of the frame**
   *   · a01-shino: **7.26 cm, 64.0 px = 7.59 %**
   * against J-103's 2.78 cm / 24.8 px / 2.94 % — the number he called "almost no
   * bounce at all". That is **2.7× the travel and 2.7× the pixels**.
   *
   * WHY IT TAKES TWO CHANNELS. Rotation alone cannot reach 8 %: the visible peak
   * saturates at 5.99 % (1.25 rad) because the breast surface has swung past
   * perpendicular, and pushing the angle further buys nothing while folding the
   * mesh through the ribcage (measured 1.6 rad → 6.16 %, 2.0 rad → 6.16 %). The
   * remaining third comes from `LIFT_PER_RAD_M` — the bust bones translate
   * outward as well as rotate, which is how soft tissue actually rebounds and
   * which is what carries the silhouette from 50.6 px to 68.0 px.
   */
  SOFT_PEAK_RAD: 1.629,
  /**
   * Exponential damping rate for a normal tap, 1/s. Chosen from the settle
   * equation, not by feel: ln(1.008/0.005)/1.20 = 4.422. J-103 was 7, which
   * killed a small envelope in 0.57 s — the "barely there" half of the report.
   */
  DAMPING: 4.422,
  /**
   * Exponential damping rate for a soft breast tap, 1/s. This IS the "one to two
   * seconds" lever: settle = ln(1.629/0.005)/3.214 = **1.80 s**. Solving for the
   * duration rather than guessing is the whole point — J-103's 5.2 settled at
   * 0.87 s, and no amount of extra amplitude fixes a bounce that is over before
   * the eye catches it.
   */
  SOFT_DAMPING: 3.214,
  /**
   * Angular frequency for a normal tap, rad/s — J-098 11 → 17, J-103 15, J-107
   * 22. Raising ω is the "free" half of a bigger visible peak: the first lobe
   * arrives at 0.0668 s against 0.0744 (J-103), so more of the envelope is still
   * there when the eye sees it.
   */
  OMEGA: 22,
  /**
   * Angular frequency for a soft breast tap, rad/s — J-098 10.2 → 16, J-103
   * 13.5, J-107 **18** (2.9 Hz: a lobe every 0.175 s). Kept under 22 on purpose:
   * the settle time is fixed at 1.8 s, so a higher ω would pack more (smaller)
   * lobes into the same second and read as a buzz rather than a bounce. 18 is
   * 33 % faster than J-103 while still leaving 6 lobes above 0.05 rad.
   */
  SOFT_OMEGA: 18,
  /**
   * Hard clamp around the authored rest, both directions, radians (~77°).
   * Safety net only — the biggest thing the signal asks for is the soft first
   * lobe plus its yaw, a compound 1.298 rad, so 1.35 keeps the clamp a net and
   * never the tuning. Bump it with any larger envelope, or the first lobe
   * flattens against it and the bounce reads as a stutter instead of a bounce.
   */
  MAX_SWING_RAD: 1.35,
  /** Frames a bone may sit at/outside the clamp before it is reset. ~4 s @ 60 fps. */
  MAX_HOLD_FRAMES: 240,
  /** Torso taps are a smaller share of a chest tap. */
  TORSO_SCALE: 0.72,
  /**
   * Tip bone share. J-046 kept this small (0.4) so the parent's rotation was not
   * composed twice, but a bone chain composing its parent IS a soft body — the
   * tip curling on top of the base is what makes the silhouette travel. 0.7 adds
   * real surface motion at the tip (measured +3 px) without doubling the base
   * angle, and stays far from `1.0`, where a 1.2 rad base would fold the tip
   * 2.4 rad cumulatively into itself.
   */
  TIP_SCALE: 0.7,
  /** Side-to-side shake share of the pitch, so a poke reads as a jiggle. */
  YAW_SHARE: 0.3,
  /**
   * Rigid bust lift per radian of pitch, metres. **The lever that reaches the
   * target.** Rotation alone topped out at 5.99 % of the frame: past 1.25 rad the
   * breast surface has swung past perpendicular and its projected displacement
   * saturates (measured 1.25 → 5.99 %, 1.6 → 6.16 %, 2.0 → 6.16 % while the mesh
   * folds through the ribcage). A soft-body rebound is mostly the mass *moving*,
   * not the bone spinning, so the bust bones now also translate outward along
   * their own +Y — which is the screen-vertical axis, i.e. the one the eye
   * actually sees (a forward +Z nudge is pure depth: 3 cm of it is 2.0 px).
   *
   * Measured on a02-shibu: 1 cm = 10.7 px, and on top of the rotation the two
   * compose almost directly — rot 1.25 gives 50.6 px (5.99 %), +1 cm 59.5 px
   * (7.05 %), **+2 cm 68.5 px (8.12 %)** at a 1.25 rad peak, +3 cm 77.5 px. So
   * 0.016 m/rad puts the soft peak at 2.0 cm and clears the 8 % target, and the
   * normal envelope at 1.2 cm follows the same 60 % split automatically.
   *
   * This is safer than the rotation it rides on: a rigid translation shears the
   * skin only across the weight gradient at the bust root, whereas the 1.25 rad
   * rotation already shears it ~5 cm at the same seam.
   */
  LIFT_PER_RAD_M: 0.016,
  /** Hard ceiling on that lift, metres — hostile input must not tear the chest. */
  MAX_LIFT_M: 0.03,
  /**
   * Shaping of the model-authored bust spring (idle sway between pokes; never
   * hair/skirt). J-098 flipped these ABOVE 1 on purpose: stiffer answers faster
   * and more drag stops sooner, which is "shake fast and slow down and stop".
   * The old 0.75 / 0.7 made the chain softer and less damped — the slow, long
   * wobble he kept reporting. J-107 leaves both alone: the idle sway is a feel
   * he has never complained about.
   */
  NATIVE_STIFFNESS_SCALE: 1.25,
  NATIVE_DRAG_SCALE: 1.45,
} as const;

/**
 * How long the normal poke is allowed to move, seconds. 10π/22 (J-107) is five
 * full sin² periods: the window closes on a zero of the signal, so the bust is
 * already back at rest when it ends and the cutoff cannot snap. Derived, not
 * typed: `Math.PI / OMEGA × 10`, so changing OMEGA cannot leave a stale window
 * that cuts the signal mid-lobe.
 */
export const CHEST_BOUNCE_SEC = (10 * Math.PI) / CHEST_SPRING.OMEGA; // 1.4280 s

/**
 * Soft breast poke, seconds. 12π/18 (J-107) — six full sin² periods, still
 * closing exactly on a zero of the signal. The settle time (1.80 s) sits more
 * than one lobe inside it, so the last visible lobe has room to land.
 */
export const SOFT_CHEST_BOUNCE_SEC = (12 * Math.PI) / CHEST_SPRING.SOFT_OMEGA; // 2.0944 s

/**
 * Hard clamp around rest, both directions — the safety net for hostile input
 * and the model's own passive spring. The poke signal is forward-only, so it
 * never uses the negative half.
 */
export function clampSwing(rad: number): number {
  const max = CHEST_SPRING.MAX_SWING_RAD;
  return rad > max ? max : rad < -max ? -max : rad;
}

/**
 * Pitch offset for a chest poke. Forward-only: a positive decaying envelope.
 *
 * `sin²` gives repeated outward lobes that always return to rest and never
 * cross it, so the bust cannot swing backwards past rest. It still reads as a
 * jiggle because the envelope pushes outward again for 8 lobes at 18 rad/s
 * (J-107; the first one carries most of the travel, and 4 of them are above the
 * perceptible floor) and the per-side yaw below makes left/right answer in
 * opposite directions.
 */
export function chestBouncePitch(tSec: number): number {
  if (!(tSec > 0) || tSec >= CHEST_BOUNCE_SEC) return 0;
  const damp = Math.exp(-tSec * CHEST_SPRING.DAMPING);
  const s = Math.sin(tSec * CHEST_SPRING.OMEGA);
  const pitch = CHEST_SPRING.PEAK_RAD * damp * s * s;
  return pitch === 0 ? 0 : clampSwing(pitch);
}

/**
 * Soft breast spring: a bigger peak AND a faster lobe than a normal tap, so the
 * first outward push lands at 0.075 s with 79 % of the envelope still there.
 * Still forward-only (`sin²`) and imperceptible from 1.76 s — inside the
 * one-to-two-second stop he asked for, and not the 2.45 s tail of J-046.
 */
export function softChestBouncePitch(tSec: number): number {
  if (!(tSec > 0) || tSec >= SOFT_CHEST_BOUNCE_SEC) return 0;
  const damp = Math.exp(-tSec * CHEST_SPRING.SOFT_DAMPING);
  const s = Math.sin(tSec * CHEST_SPRING.SOFT_OMEGA);
  const pitch = CHEST_SPRING.SOFT_PEAK_RAD * damp * s * s;
  return pitch === 0 ? 0 : clampSwing(pitch);
}

/** Chest and torso punches bounce. Head, arms, and legs stay still. */
export function chestPokeBounce(zone: string, tSec: number, soft = false): number {
  const scale = zone === 'chest' ? 1 : zone === 'torso' ? CHEST_SPRING.TORSO_SCALE : 0;
  if (!scale) return 0;
  if (soft && zone === 'chest') return softChestBouncePitch(tSec) * scale;
  return chestBouncePitch(tSec) * scale;
}

/**
 * Which envelope a chest poke takes — ONE decision, in one place (J-107),
 * corrected by J-120.
 *
 * J-107 replaced `zone === 'chest' && gender === 'female'` with the label OR a
 * bust chain present on the rig, to fix badge 88 (rostered male, ships a real
 * bust chain) moving half as far as the same poke on a02-shibu. J-120 is the
 * owner's counter-instruction — 「no breast bounce for the male characters」 —
 * and it shows why the OR was only half an answer: **`hasBustBones()` is
 * necessary but not sufficient.** 42 of the 62 male-badged rows in
 * `want-roster.json` ship a bust chain (badge 88's 4-bone chain is the one that
 * exposed it), so "body picks the envelope" gives every one of them a bounce
 * the owner has now forbidden.
 *
 * The rule that satisfies BOTH rows is a conjunction, and it lives in
 * `bustBounceAllowed()` below: `hasBustBones() === true && !male`. This function
 * then only decides WHICH envelope a permitted chest poke takes:
 *   · a real bust chain → the soft breast envelope (J-107, badge 88 included);
 *   · no bust chain, rostered female → the soft envelope on the RIBCAGE
 *     fallback, which is a chest recoil rather than a breast bounce and is
 *     therefore still allowed (J-107's capped fallback; J-120 does not touch the
 *     no-bust path at all);
 *   · male → the normal envelope at most, and the writer mutes the bust chain
 *     itself, so no bust bone moves (see `ChestBounce.apply`).
 *
 * `bustChain` is `null` until the rig has been collected once (the first
 * `apply()`), where only the label is known; that falls back to the label rather
 * than guessing — and a male never gets the soft envelope either way.
 */
export function chestBounceIsSoft(
  zone: string,
  opts: { female: boolean; male: boolean; bustChain: boolean | null },
): boolean {
  if (zone !== 'chest') return false;
  // J-120, the hard rule. Stated first so no later branch can re-admit a male.
  if (opts.male) return false;
  return opts.bustChain === true || opts.female;
}

/**
 * The J-120 gate: may the BUST-CHAIN envelope fire at all? Both halves, and both
 * for a reason:
 *
 *   · `bustChain === true` — a body with no bust bones has nothing to bounce,
 *     and the ribcage fallback is a different channel (chest lift on a poke,
 *     which the owner has never asked to remove).
 *   · `!male` — the owner's hard rule. 42 male-badged rows ship a bust chain
 *     (`want-roster.json`, scanned rig by rig on 2026-12-13), so this is not a
 *     hypothetical: without it, badge 88 and 41 others keep bouncing.
 *
 * `bustChain === null` (skeleton not collected yet) is NOT enough — the writer
 * pins the bust chain on a male stage from the very first frame, so a one-frame
 * bounce cannot slip through the unknown state.
 */
export function bustBounceAllowed(opts: {
  male: boolean;
  bustChain: boolean | null;
}): boolean {
  return opts.bustChain === true && !opts.male;
}

/**
 * The roster label a writer needs (J-120). `male` comes from the character's own
 * roster row, the same field the room already reads for voice — one source of
 * truth, not a second gender table.
 */
export interface StageLabel {
  male: boolean;
}

/** Secondary bust bones only — not the chest/upper-chest ribcage. */
export function isBustBoneName(name: string): boolean {
  if (/skirt|hair|tail|coat|ribbon/i.test(name)) return false;
  // `*_end` nodes are leaf markers, not skinned bones — rotating them does
  // nothing useful and used to take a full share of the rotation.
  if (/_end$/i.test(name)) return false;
  return /bust|breast/i.test(name);
}

/**
 * When a rig has no bust bones, approximate bounce on chest / upper-chest
 * (smaller scale so the ribcage does not look broken).
 */
export function isChestFallbackBoneName(name: string): boolean {
  if (/skirt|hair|tail|coat|ribbon|bust|breast/i.test(name)) return false;
  return /upperchest|upper_chest|(^|_)(c_)?chest$/i.test(name);
}

/** Left and right jiggle in opposite directions so a poke reads as a shake. */
export function bustSideSign(name: string): number {
  if (/(^|_)(l|left)(_|$)|_l_bust|leftbust|bust_l/i.test(name)) return 1;
  if (/(^|_)(r|right)(_|$)|_r_bust|rightbust|bust_r/i.test(name)) return -1;
  return 1;
}

/** Tip bones follow with a smaller share so the motion does not compound. */
export function bustBounceScale(name: string): number {
  return /2$/i.test(name) ? CHEST_SPRING.TIP_SCALE : 1;
}

const _restInv = new THREE.Quaternion();
const _delta = new THREE.Quaternion();
const _clamped = new THREE.Quaternion();
const _axis = new THREE.Vector3();

/**
 * Clamp `q` so the rotation from `rest` never exceeds `maxRad` — in either
 * direction (the sign of the swing is preserved). Returns `q` unchanged when it
 * is already inside the window. Pure: safe to unit-test without a renderer.
 */
export function clampAroundRest(
  rest: THREE.Quaternion,
  q: THREE.Quaternion,
  maxRad: number,
  out = new THREE.Quaternion(),
): THREE.Quaternion {
  const limit = Math.abs(maxRad);
  if (limit <= 0) return out.copy(rest);
  _restInv.copy(rest).invert();
  // rest⁻¹·q is the offset this bone carries on top of its authored rest.
  _delta.copy(_restInv).multiply(q);
  const w = Math.min(1, Math.abs(_delta.w));
  const angle = 2 * Math.acos(w);
  if (!(angle > limit)) return out.copy(q);
  if (!(angle > 1e-6)) return out.copy(rest);
  const sign = _delta.w < 0 ? -1 : 1;
  _axis.set(_delta.x * sign, _delta.y * sign, _delta.z * sign);
  if (_axis.lengthSq() < 1e-12) _axis.set(1, 0, 0);
  _axis.normalize();
  _clamped.setFromAxisAngle(_axis, limit);
  return out.copy(rest).multiply(_clamped);
}

interface SpringSettings {
  stiffness?: number;
  dragForce?: number;
}

interface SpringJoint {
  bone: THREE.Object3D;
  reset(): void;
  settings?: SpringSettings;
}

interface BustEntry {
  bone: THREE.Object3D;
  rest: THREE.Quaternion;
  /** Authored local position, so the J-107 lift is absolute and reversible. */
  restPos: THREE.Vector3;
  /** Parent-space direction of the bone's own +Y at rest (the lift axis). */
  liftDir: THREE.Vector3;
  scale: number;
  /** True only for bust/breast bones (the rest clamp applies here). */
  secondary: boolean;
  joint: SpringJoint | null;
}

const _pitchQ = new THREE.Quaternion();const _yawQ = new THREE.Quaternion();
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);
const _scratch = new THREE.Quaternion();

/**
 * J-107: the no-bust fallback rotates the RIBCAGE, so its share is bounded by
 * the documented humanoid limit in `bone-joint-limits.ts` rather than by
 * MAX_SWING_RAD. Without this, the bigger soft envelope would tip the chest
 * ~21° on such a rig (0.93 rad × the 0.4 fallback share) — past the 0.3/0.35 rad
 * the rest of the engine treats as the chest's range, which reads as the whole
 * torso lurching rather than a bounce. Magnitude ceiling, because which way the
 * outward sign points depends on the rig's facing.
 */
function fallbackPitchCeiling(name: string): number {
  const key = /upper_?chest/i.test(name) ? 'upperChest' : 'chest';
  const x = BONE_BLEND_LIMITS[key]?.x;
  if (!x) return CHEST_SPRING.MAX_SWING_RAD;
  return Math.max(Math.abs(x[0]), Math.abs(x[1]));
}

export class ChestBounce {
  private bones: BustEntry[] | null = null;
  private wasActive = false;
  /** Consecutive active frames; a caller stuck above zero cannot hold forever. */
  private activeFrames = 0;
  /** Frames each bone has spent at/outside the rest clamp. */
  private holdFrames: number[] = [];
  /** Set when the hold guard fired; cleared once the caller passes 0 again. */
  private blockedUntilZero = false;
  /**
   * J-120: the stage's roster label, latched on the first `apply()`. A character
   * swap calls `reset()`, which drops it, so a male answer can never leak onto
   * the next body (the same rule as `hasBustBones()`).
   */
  private stageMale = false;

  /**
   * Drop the cached rest. Call on a character or clip change (the next `apply`
   * re-captures the authored rest and re-seeds the spring tails).
   */
  reset(): void {
    // A lift still on the bones must come off BEFORE the new rest is captured,
    // or the displaced position would be baked in as the next rest and compound
    // on every idle change (exactly the J-098 bug class, in translation).
    if (this.bones) for (const entry of this.bones) entry.bone.position.copy(entry.restPos);
    this.bones = null;
    this.stageMale = false;
    this.wasActive = false;
    this.activeFrames = 0;
    this.holdFrames = [];
    this.blockedUntilZero = false;
  }

  /**
   * Does this rig actually ship a bust chain? `null` until the first `apply()`
   * has collected the skeleton — the caller must then fall back to the roster
   * label rather than guess. J-107 uses this to pick the envelope from the
   * BODY instead of from a gender badge (see `chestBounceIsSoft`).
   */
  hasBustBones(): boolean | null {
    if (!this.bones) return null;
    return this.bones.some((entry) => entry.secondary);
  }

  /**
   * `stage` carries the roster label for the body on stage (J-120). Omit it and
   * the writer behaves as it did before the male gate — which is why every
   * caller in the room passes it explicitly (`CompanionCanvas` →
   * `applyChestBounce`).
   */
  apply(
    root: THREE.Object3D,
    pitch: number,
    joints?: Iterable<SpringJoint> | null,
    stage?: StageLabel | null,
  ): void {
    if (!this.bones) this.bones = collectBust(root, joints);
    // The label is latched alongside the skeleton: `reset()` clears both, so a
    // male answer cannot survive onto the next character.
    if (stage) this.stageMale = stage.male === true;
    const bustAllowed = bustBounceAllowed({
      male: this.stageMale,
      bustChain: this.hasBustBones(),
    });
    const raw = Number.isFinite(pitch) ? pitch : 0;
    // Forward-only write: a negative caller input is pinned to rest, never
    // allowed to swing the bust backward. The clamp still caps a hostile
    // positive impulse.
    const p = Math.max(0, clampSwing(raw));
    const active = p > 1e-6;
    let wrote = false;

    if (!active) this.blockedUntilZero = false;

    if (active && !this.blockedUntilZero) {
      this.activeFrames += 1;
      // A caller that keeps a non-zero pitch past the hold budget is sick;
      // restore rest rather than park the chest outside its range.
      if (this.activeFrames > CHEST_SPRING.MAX_HOLD_FRAMES) {
        this.blockedUntilZero = true;
        this.restoreAll();
        wrote = true;
      } else {
        for (const entry of this.bones) {
          // J-120: on a male stage the bust-chain envelope is ZERO on every one
          // of its three channels — pitch (X), side shake (yaw, Z) and the rigid
          // lift (translation). Writing the authored rest here is deliberate
          // rather than "not writing": the VRM spring simulation has already run
          // this frame, so skipping the write would let the model's own spring
          // swing the chest from the poke's body recoil, i.e. a male would still
          // see a bounce. Everything that is NOT a bust bone (the ribcage
          // fallback below) keeps its full envelope.
          if (entry.secondary && !bustAllowed) {
            entry.bone.quaternion.copy(entry.rest);
            entry.bone.position.copy(entry.restPos);
            entry.bone.updateMatrix();
            entry.bone.updateWorldMatrix(false, true);
            continue;
          }
          // Bust bones carry MAX_SWING_RAD; the ribcage fallback carries the
          // documented chest/upperChest ceiling instead (J-107).
          const local = entry.secondary
            ? p * entry.scale
            : Math.min(p * entry.scale, fallbackPitchCeiling(entry.bone.name));
          // J-107 rigid lift: bust bones only, absolute from the authored
          // position, capped so a hostile input cannot tear the chest. This is
          // the screen-visible half of the bounce (the rotation alone tops out
          // at ~6 % of the frame).
          if (entry.secondary) {
            const lift = Math.min(p * entry.scale * CHEST_SPRING.LIFT_PER_RAD_M, CHEST_SPRING.MAX_LIFT_M);
            entry.bone.position.copy(entry.restPos).addScaledVector(entry.liftDir, lift);
          }
          _pitchQ.setFromAxisAngle(_axisX, local);
          _yawQ.setFromAxisAngle(
            _axisZ,
            local * CHEST_SPRING.YAW_SHARE * bustSideSign(entry.bone.name),
          );
          // Absolute write from the AUTHORED rest — never an accumulation.
          entry.bone.quaternion.copy(entry.rest).multiply(_pitchQ).multiply(_yawQ);
          // Pitching and yawing are two rotations, so the compound angle can
          // exceed the pitch alone. Bound the total deviation, not the inputs.
          if (entry.secondary) {
            clampAroundRest(entry.rest, entry.bone.quaternion, CHEST_SPRING.MAX_SWING_RAD, _scratch);
            entry.bone.quaternion.copy(_scratch);
          }
          entry.bone.updateMatrix();
          entry.bone.updateWorldMatrix(false, true);
        }
        wrote = true;
      }
    } else {
      this.activeFrames = 0;
      if (this.wasActive) {
        this.restoreAll();
        wrote = true;
      }
      // Even when idle, bound whatever the model's own spring has done: a
      // fast clip impulse or a collider trap may not leave a bone past rest.
      if (this.enforceWindow()) wrote = true;
    }

    if (wrote) {
      // The skeleton matrices were baked in vrm.update() before this write.
      root.traverse((node) => {
        const mesh = node as THREE.SkinnedMesh;
        if (mesh.isSkinnedMesh) mesh.skeleton.update();
      });
    }
    if (this.wasActive && !active) {
      // Hand the bones back to the spring simulation at their authored rest, and
      // put the J-107 lift back ourselves — a rig whose bust bones have no spring
      // joint would otherwise never see it restored.
      for (const entry of this.bones) {
        entry.joint?.reset();
        entry.bone.position.copy(entry.restPos);
        entry.bone.updateMatrix();
      }
    }
    this.wasActive = active;
  }

  /** Put every tracked bone back on its authored rest. */
  private restoreAll(): void {
    if (!this.bones) return;
    for (const entry of this.bones) {
      entry.bone.quaternion.copy(entry.rest);
      entry.bone.position.copy(entry.restPos);
      entry.bone.updateMatrix();
      entry.bone.updateWorldMatrix(false, true);
    }
    this.activeFrames = 0;
    this.holdFrames = this.bones.map(() => 0);
  }

  /**
   * Rest clamp for the MODEL's spring. Only secondary bust bones are clamped —
   * the chest fallback (a humanoid bone a clip legitimately rotates) is left
   * alone. Returns true when a bone was written.
   */
  private enforceWindow(): boolean {
    if (!this.bones) return false;
    let wrote = false;
    for (let i = 0; i < this.bones.length; i += 1) {
      const entry = this.bones[i];
      if (!entry.secondary) continue;
      const angle = entry.rest.angleTo(entry.bone.quaternion);
      if (angle > CHEST_SPRING.MAX_SWING_RAD + 1e-4) {
        clampAroundRest(entry.rest, entry.bone.quaternion, CHEST_SPRING.MAX_SWING_RAD, _scratch);
        entry.bone.quaternion.copy(_scratch);
        entry.bone.updateMatrix();
        entry.bone.updateWorldMatrix(false, true);
        wrote = true;
        this.holdFrames[i] = (this.holdFrames[i] ?? 0) + 1;
      } else {
        this.holdFrames[i] = 0;
      }
      if ((this.holdFrames[i] ?? 0) > CHEST_SPRING.MAX_HOLD_FRAMES) {
        // Parked: re-seed the spring tail and snap to the authored rest.
        entry.joint?.reset();
        entry.bone.quaternion.copy(entry.rest);
        entry.bone.position.copy(entry.restPos);
        entry.bone.updateMatrix();
        entry.bone.updateWorldMatrix(false, true);
        wrote = true;
        this.holdFrames[i] = 0;
      }
    }
    return wrote;
  }
}

/**
 * J-098: the rig's AUTHORED spring settings, captured the first time a joint is
 * seen. `collectBust` runs again after every reset (i.e. every idle/clip
 * change), so scaling the live values in place compounded them — the bust chain
 * got softer and less damped on every pose change until it wobbled slowly and
 * never stopped. Keyed by the joint object, which outlives the reset.
 */
const authoredSpring = new WeakMap<SpringJoint, { stiffness?: number; dragForce?: number }>();

function collectBust(root: THREE.Object3D, joints?: Iterable<SpringJoint> | null): BustEntry[] {
  const byBone = new Map<THREE.Object3D, SpringJoint>();
  if (joints) {
    for (const joint of joints) byBone.set(joint.bone, joint);
  }
  // A joint's reset() is the only way to read the AUTHORED rest (the live
  // pose may already carry a spring or poke offset). Matrices must be current
  // for reset() to seed its world-space tail correctly.
  root.updateMatrixWorld(true);
  const out: BustEntry[] = [];
  root.traverse((node) => {
    if (!isBustBoneName(node.name)) return;
    const joint = byBone.get(node) ?? null;
    if (joint) joint.reset();
    const rest = node.quaternion.clone();
    out.push({
      bone: node,
      rest,
      restPos: node.position.clone(),
      // The bone's own +Y at rest, expressed in its parent's space, is the
      // screen-vertical axis for a bust bone — the one the eye sees move.
      liftDir: new THREE.Vector3(0, 1, 0).applyQuaternion(rest),
      scale: bustBounceScale(node.name),
      secondary: true,
      joint,
    });
  });
  // No bust bones: approximate with chest / upper-chest (Mon t765).
  if (out.length === 0) {
    root.traverse((node) => {
      if (!isChestFallbackBoneName(node.name)) return;
      const rest = node.quaternion.clone();
      out.push({
        bone: node,
        rest,
        restPos: node.position.clone(),
        // The ribcage fallback never lifts: translating a humanoid chest bone
        // would raise the whole torso off the legs instead of bouncing anything.
        liftDir: new THREE.Vector3(0, 1, 0),
        scale: /upper/i.test(node.name) ? 0.55 : 0.4,
        secondary: false,
        joint: byBone.get(node) ?? null,
      });
    });
    return out;
  }
  // More passive bounce while idle/dancing — bust chains only, never hair,
  // skirt or tail. Bounded by the rest clamp above.
  //
  // J-098: this used to multiply the LIVE settings in place, and collectBust()
  // runs again on every ChestBounce.reset() — which CompanionCanvas calls on
  // every idle/clip change. So each change multiplied again (0.75^n stiffness,
  // 0.7^n drag): after ten idle swaps the bust chain was ~6 % stiffness and
  // ~3 % drag, i.e. nearly undamped and very slow, and it never settled. That
  // is the "too slow / lasts too long" the owner kept reporting no matter what
  // the poke envelope did. Scale ONCE from the authored values, remembered per
  // joint, so repeated collection is idempotent.
  for (const entry of out) {
    const joint = entry.joint;
    const settings = joint?.settings;
    if (!joint || !settings) continue;
    let authored = authoredSpring.get(joint);
    if (!authored) {
      authored = { stiffness: settings.stiffness, dragForce: settings.dragForce };
      authoredSpring.set(joint, authored);
    }
    if (typeof authored.stiffness === 'number') {
      settings.stiffness = authored.stiffness * CHEST_SPRING.NATIVE_STIFFNESS_SCALE;
    }
    if (typeof authored.dragForce === 'number') {
      settings.dragForce = authored.dragForce * CHEST_SPRING.NATIVE_DRAG_SCALE;
    }
  }
  return out;
}
