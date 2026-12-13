import { describe, expect, it } from 'vitest';
import {
  classifyPoke,
  pokeBodyReaction,
  pokePunch,
  breastCoverEnvelope,
  screenSideSign,
  screenPointerSideSign,
  lateralFallTowardScreenSide,
  clientPointInElementLocal,
  ndcPointInElementLocal,
  armZoneFromScreen,
  pokeArmSideFromScreenPush,
} from '../lib/poke-hit';

const hips = { x: 0, y: 1, z: 0 };
const head = { x: 0, y: 1.6, z: 0 };
const chest = { x: 0, y: 1.3, z: 0.02 };
const left = { x: -0.2, y: 1.4, z: 0 };
const right = { x: 0.2, y: 1.4, z: 0 };

describe('classifyPoke', () => {
  it('names front head, chest, side, and back', () => {
    // Shoulders along +X → forward is −Z, so a front tap sits in front of the body.
    expect(classifyPoke({ x: 0, y: 1.62, z: -0.2 }, hips, head, chest, left, right).zone).toBe('head');
    expect(classifyPoke({ x: 0, y: 1.28, z: -0.25 }, hips, head, chest, left, right).zone).toBe('chest');
    expect(classifyPoke({ x: 0.4, y: 1.2, z: 0 }, hips, head, chest, left, right).zone).toBe('side');
    expect(classifyPoke({ x: 0, y: 1.2, z: 0.3 }, hips, head, chest, left, right).zone).toBe('back');
  });

  it('keeps the chest BAND when the side qualifier wins the label (J-121)', () => {
    // The bug this pins: the outboard half of a breast is further from the
    // centre line than it is forward, so `zone` has to resolve it to `side` —
    // which is correct for the LEAN (she rocks away from the side you touched)
    // but made `chestPokeBounce` return 0, so those taps produced no bounce at
    // all. Measured by casting the room's ray through every screen pixel that
    // lands on a02-shibu's bust: 58.4 % of the visible breast was in this
    // bucket (a01-shino 59.7 %). Amplitude could never fix it — the signal was
    // zero, not small. `chestBand` is height + front half only, so the bounce
    // can reach the whole breast while `zone` stays untouched.
    const outboard = classifyPoke({ x: 0.09, y: 1.28, z: -0.1 }, hips, head, chest, left, right);
    expect(outboard.zone).toBe('side'); // the lean still sees a side poke…
    expect(outboard.chestBand).toBe(true); // …but the bust bounce must fire

    // A hip-height flank tap is NOT chest band: it must not lift the bust.
    expect(classifyPoke({ x: 0.45, y: 1.1, z: 0 }, hips, head, chest, left, right).chestBand).toBe(false);
    // Nor is a rear contact, or the neck/head band above the chest.
    expect(classifyPoke({ x: 0.09, y: 1.28, z: 0.25 }, hips, head, chest, left, right).chestBand).toBe(false);
    expect(classifyPoke({ x: 0, y: 1.5, z: -0.2 }, hips, head, chest, left, right).chestBand).toBe(false);
    // A centred front chest tap is band AND label, as before.
    const centred = classifyPoke({ x: 0, y: 1.28, z: -0.25 }, hips, head, chest, left, right);
    expect(centred.zone).toBe('chest');
    expect(centred.chestBand).toBe(true);
  });

  it('pushes away from the contact on the ground plane', () => {
    const front = classifyPoke({ x: 0, y: 1.05, z: -0.3 }, hips, head, chest, left, right);
    expect(front.zone).toBe('torso');
    expect(front.impulse.z).toBeGreaterThan(0);
    expect(front.direction).toBe('front');
  });

  it('names the side the punch came from', () => {
    expect(classifyPoke({ x: 0.4, y: 1.2, z: 0 }, hips, head, chest, left, right).direction).toBe('right');
    expect(classifyPoke({ x: -0.4, y: 1.2, z: 0 }, hips, head, chest, left, right).direction).toBe('left');
    expect(classifyPoke({ x: 0, y: 1.2, z: 0.3 }, hips, head, chest, left, right).direction).toBe('back');
  });

  it('follows the poke ray (then normal) and picks arms, belly, and legs when the contact is there', () => {
    // Prefer rayDir: punch continues through. Front ray from +Z → impulse −Z
    // on a calibrated +Z-facing model; this synthetic frame still uses L=-X/R=+X.
    const punched = classifyPoke(
      { x: 0, y: 1.28, z: -0.2 },
      hips, head, chest, left, right,
      { normal: { x: 0, y: 0, z: -1 }, rayDir: { x: 0, y: 0, z: 1 } },
    );
    expect(punched.zone).toBe('chest');
    expect(punched.impulse.z).toBeGreaterThan(0.9);
    expect(punched.direction).toBe('front');

    const byNormal = classifyPoke(
      { x: 0, y: 1.28, z: -0.2 },
      hips, head, chest, left, right,
      { normal: { x: 0, y: 0, z: -1 } },
    );
    expect(byNormal.impulse.z).toBeGreaterThan(0.9);

    const arm = classifyPoke(
      { x: -0.45, y: 1.05, z: -0.05 },
      hips, head, chest, left, right,
      { leftArm: { x: -0.42, y: 1.02, z: 0 }, rightArm: { x: 0.42, y: 1.02, z: 0 } },
    );
    expect(arm.zone).toBe('armL');

    const belly = classifyPoke(
      { x: 0, y: 1.08, z: -0.12 },
      hips, head, chest, left, right,
      { belly: { x: 0, y: 1.08, z: -0.02 } },
    );
    expect(belly.zone).toBe('belly');

    const leg = classifyPoke(
      { x: 0.16, y: 0.45, z: -0.05 },
      hips, head, chest, left, right,
      { rightLeg: { x: 0.14, y: 0.48, z: 0 }, leftLeg: { x: -0.14, y: 0.48, z: 0 } },
    );
    expect(leg.zone).toBe('legR');
  });
});

describe('pokeBodyReaction', () => {
  const zones = ['head', 'torso', 'chest', 'side', 'back', 'armL', 'armR', 'belly', 'butt', 'hand', 'legL', 'legR', 'foot'] as const;

  it('never translates the root', () => {
    for (const zone of zones) {
      const hit = pokeBodyReaction({
        t: 0.15,
        zone,
        fallX: 0.2,
        fallZ: -0.98,
        sideSign: 1,
        softChest: zone === 'chest',
        twist: 0.08,
      });
      expect(hit.rootX).toBe(0);
      expect(hit.rootY).toBe(0);
      expect(hit.rootZ).toBe(0);
    }
  });

  it('keeps a head poke on the head and a torso poke on the spine', () => {
    const head = pokeBodyReaction({ t: 0.2, zone: 'head', fallX: 0, fallZ: -1, sideSign: 1, softChest: false, twist: 0.06 });
    const torso = pokeBodyReaction({ t: 0.2, zone: 'torso', fallX: 0, fallZ: -1, sideSign: 1, softChest: false, twist: 0.06 });
    expect(Math.abs(head.headX)).toBeGreaterThan(Math.abs(head.spinePitch));
    expect(head.spinePitch).toBe(0);
    expect(head.chestPitch).toBe(0);
    expect(head.lArmX).toBe(0);
    expect(head.rArmX).toBe(0);
    expect(Math.abs(torso.spinePitch)).toBeGreaterThan(0);
    expect(Math.abs(torso.lArmX)).toBeGreaterThan(0);
  });

  it('tips toward the poke on the axial axis (R13) and flips when the impulse flips', () => {
    // Owner 2026-11-23: "just simply flip it backward to forward". fallZ is
    // still the poke DIRECTION (front hit = −1); the lean follows it, so a
    // front poke flexes her forward and a back poke arches her back.
    const front = pokeBodyReaction({ t: 0.2, zone: 'torso', fallX: 0, fallZ: -1, sideSign: 1, softChest: false, twist: 0 });
    const back = pokeBodyReaction({ t: 0.2, zone: 'torso', fallX: 0, fallZ: 1, sideSign: 1, softChest: false, twist: 0 });
    expect(front.spinePitch).toBeGreaterThan(0);
    expect(back.spinePitch).toBeLessThan(0);
    expect(front.headX).toBeGreaterThan(0);
    expect(back.headX).toBeLessThan(0);
    const left = pokeBodyReaction({ t: 0.2, zone: 'side', fallX: -1, fallZ: 0, sideSign: -1, softChest: false, twist: 0 });
    const right = pokeBodyReaction({ t: 0.2, zone: 'side', fallX: 1, fallZ: 0, sideSign: 1, softChest: false, twist: 0 });
    expect(left.chestRoll).toBeGreaterThan(0);
    expect(right.chestRoll).toBeLessThan(0);
    const headLeft = pokeBodyReaction({ t: 0.2, zone: 'head', fallX: -1, fallZ: 0, sideSign: -1, softChest: false, twist: 0 });
    expect(headLeft.spinePitch).toBe(0);
    expect(headLeft.headZ).not.toBe(0);
    expect(headLeft.lArmX).toBe(0);
  });

  it('pins the numeric front/back axial lean so the flip cannot silently revert', () => {
    // Owner-reported inversion (2026-11-23) — "all the poke movement, just
    // move to the opposite side, just simply flip it backward to forward,
    // forward to backward". These are the exact numbers after the flip:
    // t = 0.1 inside the punch window, centered torso hit.
    // Positive spinePitch / headX = a forward flex (moves.ts "lean into the
    // run"), so a FRONT poke (fallZ −1) must be positive.
    const front = pokeBodyReaction({
      t: 0.1, zone: 'torso', fallX: 0, fallZ: -1, sideSign: 1, softChest: false, twist: 0, direction: 'front',
    });
    const back = pokeBodyReaction({
      t: 0.1, zone: 'torso', fallX: 0, fallZ: 1, sideSign: 1, softChest: false, twist: 0, direction: 'back',
    });
    expect(front.spinePitch).toBeCloseTo(0.6527, 3);
    expect(front.headX).toBeCloseTo(0.1795, 3);
    expect(front.hipPitch).toBeCloseTo(0.3916, 3);
    // Owner 2026-11-26 ("the front and back should mirror the poke move"):
    // the back lean is the front lean negated, not a second, quieter recipe.
    // These used to be −0.6500 / −0.1369 — close enough to pass a 2-decimal sum
    // while the two leans still differed by 20% in magnitude and in spring shape.
    expect(back.spinePitch).toBeCloseTo(-front.spinePitch, 12);
    expect(back.headX).toBeCloseTo(-front.headX, 12);
    expect(back.hipPitch).toBeCloseTo(-front.hipPitch, 12);
  });

  it('leans the chest toward a side impulse without moving the root', () => {
    const side = pokeBodyReaction({ t: 0.2, zone: 'side', fallX: 1, fallZ: 0, sideSign: 1, softChest: false, twist: 0.1 });
    expect(side.chestRoll).not.toBe(0);
    expect(Math.abs(side.rArmX)).toBeGreaterThan(Math.abs(side.lArmX));
  });

  it('hits like a punch: big at impact, a rebound, then small, and never inverts', () => {
    expect(pokePunch(0.1, 'body')).toBeGreaterThan(0.7);
    expect(pokePunch(0.55, 'body')).toBeLessThan(0);
    expect(Math.abs(pokePunch(1, 'body'))).toBeLessThan(0.12);
    const impact = pokeBodyReaction({ t: 0.1, zone: 'torso', fallX: 0, fallZ: -1, sideSign: 1, softChest: false, twist: 0, direction: 'front' });
    // Front poke → forward flex (toward the finger); see AXIAL_TOWARD_POKE.
    expect(impact.spinePitch).toBeGreaterThan(0.45);
    expect(Math.abs(impact.hipPitch)).toBeGreaterThan(0.25);
    expect(impact.hipShiftZ).not.toBe(0);
    const recover = pokeBodyReaction({ t: 0.55, zone: 'torso', fallX: 0, fallZ: -1, sideSign: 1, softChest: false, twist: 0, direction: 'front' });
    expect(recover.spinePitch).toBeLessThan(0);
    const settle = pokeBodyReaction({ t: 1, zone: 'torso', fallX: 0, fallZ: -1, sideSign: 1, softChest: false, twist: 0, direction: 'front' });
    expect(Math.abs(settle.spinePitch)).toBeLessThan(Math.abs(impact.spinePitch) * 0.25);

    const angles = ['spinePitch', 'chestPitch', 'spineYaw', 'chestRoll', 'headX', 'headZ', 'hipPitch', 'hipRoll', 'lArmX', 'rArmX', 'lElbowZ', 'rElbowZ', 'lArmUp', 'rArmUp'] as const;
    for (const zone of zones) {
      for (const t of [0.08, 0.2, 0.45, 0.7, 1]) {
        const hit = pokeBodyReaction({ t, zone, fallX: 0.4, fallZ: -0.9, sideSign: -1, softChest: true, twist: 0.12, direction: 'left' });
        for (const key of angles) expect(Math.abs(hit[key])).toBeLessThan(1.2);
        expect(Math.abs(hit.hipShiftX)).toBeLessThanOrEqual(0.055);
        expect(Math.abs(hit.hipShiftZ)).toBeLessThanOrEqual(0.055);
      }
    }
  });

  it('keeps a head poke on the head and gives arms and legs their own shape', () => {
    const head = pokeBodyReaction({ t: 0.1, zone: 'head', fallX: 0.2, fallZ: -1, sideSign: 1, softChest: false, twist: 0, direction: 'front' });
    expect(head.spinePitch).toBe(0);
    expect(head.hipPitch).toBe(0);
    expect(head.lArmX).toBe(0);
    expect(Math.abs(head.headX)).toBeGreaterThan(0.5);

    const leftArm = pokeBodyReaction({ t: 0.12, zone: 'armL', fallX: -0.2, fallZ: -1, sideSign: -1, softChest: false, twist: 0, direction: 'front' });
    const rightArm = pokeBodyReaction({ t: 0.12, zone: 'armR', fallX: 0.2, fallZ: -1, sideSign: 1, softChest: false, twist: 0, direction: 'front' });
    expect(Math.abs(leftArm.lArmX)).toBeGreaterThan(Math.abs(leftArm.rArmX));
    expect(Math.abs(rightArm.rArmX)).toBeGreaterThan(Math.abs(rightArm.lArmX));
    expect(Math.abs(leftArm.lElbowZ)).not.toBeCloseTo(Math.abs(rightArm.rElbowZ), 2);

    const leg = pokeBodyReaction({ t: 0.12, zone: 'legL', fallX: -0.3, fallZ: -0.9, sideSign: -1, softChest: false, twist: 0, direction: 'front' });
    expect(Math.abs(leg.hipPitch)).toBeGreaterThan(Math.abs(leg.chestPitch));
    expect(leg.rootY).toBe(0);

    const front = pokeBodyReaction({ t: 0.12, zone: 'chest', fallX: 0, fallZ: -1, sideSign: 1, softChest: true, twist: 0, direction: 'front' });
    const side = pokeBodyReaction({ t: 0.12, zone: 'chest', fallX: 1, fallZ: 0, sideSign: 1, softChest: true, twist: 0, direction: 'right' });
    expect(Math.abs(front.chestPitch)).toBeGreaterThan(Math.abs(side.chestPitch));
    expect(Math.abs(side.chestRoll)).toBeGreaterThan(Math.abs(front.chestRoll));
  });


  it('soft breast poke: tiny body recoil, incomplete cover arms, feet planted (Mon t765)', () => {
    expect(breastCoverEnvelope(0)).toBe(0);
    expect(breastCoverEnvelope(0.1)).toBeGreaterThan(0);
    expect(breastCoverEnvelope(0.1)).toBeLessThan(0.55);
    expect(breastCoverEnvelope(0.3)).toBeCloseTo(0.55, 5);
    expect(breastCoverEnvelope(0.7)).toBeGreaterThan(0);
    expect(breastCoverEnvelope(0.7)).toBeLessThan(0.55);
    expect(breastCoverEnvelope(1)).toBe(0);

    const soft = pokeBodyReaction({
      t: 0.28, zone: 'chest', fallX: 0, fallZ: -1, sideSign: 1, softChest: true, twist: 0.05, direction: 'front',
    });
    // Tiny body hit-back vs a normal (non-soft) chest poke.
    const hard = pokeBodyReaction({
      t: 0.28, zone: 'chest', fallX: 0, fallZ: -1, sideSign: 1, softChest: false, twist: 0.05, direction: 'front',
    });
    expect(Math.abs(soft.spinePitch)).toBeLessThan(Math.abs(hard.spinePitch) * 0.35);
    expect(Math.abs(soft.chestPitch)).toBeLessThan(Math.abs(hard.chestPitch) * 0.35);
    expect(Math.abs(soft.hipShiftX) + Math.abs(soft.hipShiftZ)).toBe(0);
    // Arms raised mid-cover (lArmUp negative => raise), both sides, elbows bent.
    expect(soft.lArmUp).toBeLessThan(0);
    expect(soft.rArmUp).toBeLessThan(0);
    expect(Math.abs(soft.lArmUp)).toBeGreaterThan(0.15);
    expect(Math.abs(soft.lArmUp)).toBeLessThan(0.35); // incomplete — not a full cover
    expect(soft.lElbowZ).toBeGreaterThan(0.15);
    expect(soft.rElbowZ).toBeGreaterThan(0.15);

    // Mid-hold then ease: at late t arms smaller than peak hold.
    const hold = pokeBodyReaction({
      t: 0.3, zone: 'chest', fallX: 0, fallZ: -1, sideSign: 1, softChest: true, twist: 0, direction: 'front',
    });
    const ease = pokeBodyReaction({
      t: 0.75, zone: 'chest', fallX: 0, fallZ: -1, sideSign: 1, softChest: true, twist: 0, direction: 'front',
    });
    expect(Math.abs(ease.lArmUp)).toBeLessThan(Math.abs(hold.lArmUp));
  });

  it('keeps belly local (spine, tiny hip, no shift) and butt counter-spined with feet planted', () => {
    const belly = pokeBodyReaction({
      t: 0.15, zone: 'belly', fallX: 0, fallZ: -1, sideSign: 1, softChest: false, twist: 0.05, direction: 'front',
    });
    expect(Math.abs(belly.spinePitch)).toBeGreaterThan(Math.abs(belly.hipPitch));
    expect(Math.abs(belly.hipShiftX) + Math.abs(belly.hipShiftZ)).toBe(0);
    expect(Math.abs(belly.hipPitch)).toBeLessThan(0.08);
    // Belly follows the axial rule too (front poke → abdomen forward): spine
    // pitch is positive, and the head counters the other way for balance.
    expect(belly.spinePitch).toBeGreaterThan(0);
    expect(belly.headX).toBeLessThan(0);

    const butt = pokeBodyReaction({
      t: 0.15, zone: 'butt', fallX: 0, fallZ: 1, sideSign: 1, softChest: false, twist: 0.05, direction: 'back',
    });
    expect(butt.hipPitch).toBeLessThan(0);
    expect(butt.spinePitch).toBeGreaterThan(0);
    expect(Math.abs(butt.hipShiftX) + Math.abs(butt.hipShiftZ)).toBe(0);
  });

  it('raises both hands to almost the same height (J-103)', () => {
    // Owner 2026-12-13: 「The right hand of the character rises higher than her
    // left hand. I prefer almost the same high.」 The raise and the elbow bend
    // are the two channels that decide where a hand ends up, and both used to
    // carry the recipe's skew at full strength in opposite proportions.
    const zones = ['head', 'chest', 'torso', 'side', 'belly', 'butt', 'legL', 'legR'] as const;
    for (const zone of zones) {
      for (const t of [0.08, 0.14, 0.22, 0.34]) {
        const hit = pokeBodyReaction({
          t, zone, fallX: 0.6, fallZ: -0.8, sideSign: 1, softChest: false, twist: 0.1, direction: 'frontRight',
        });
        // Both hands within a tenth of the pair's own scale — "almost the same".
        const raiseGap = Math.abs(hit.lArmUp - hit.rArmUp);
        const elbowGap = Math.abs(hit.lElbowZ - hit.rElbowZ);
        const scale = Math.max(Math.abs(hit.lArmUp), Math.abs(hit.rArmUp), 0.05);
        expect(raiseGap / scale, `${zone} t=${t} raise`).toBeLessThan(0.2);
        expect(elbowGap, `${zone} t=${t} elbow`).toBeLessThan(0.06);
      }
    }
    // The residual is real but small: the pair is NOT bit-identical (a machine-
    // mirrored flinch reads as mechanical), and it never inverts to a large gap.
    const hit = pokeBodyReaction({
      t: 0.14, zone: 'chest', fallX: 0.6, fallZ: -0.8, sideSign: 1, softChest: false, twist: 0.1, direction: 'frontRight',
    });
    expect(hit.lArmUp).not.toBe(hit.rArmUp);
    expect(Math.abs(hit.lArmUp - hit.rArmUp)).toBeLessThan(0.03);
  });

  it('still lifts the POKED arm more than the other one', () => {
    // J-103 must not flatten the poked-limb answer: which arm answers is a
    // different question from how high the two hands sit.
    const leftArm = pokeBodyReaction({ t: 0.12, zone: 'armL', fallX: -0.2, fallZ: -1, sideSign: -1, softChest: false, twist: 0, direction: 'front' });
    const rightArm = pokeBodyReaction({ t: 0.12, zone: 'armR', fallX: 0.2, fallZ: -1, sideSign: 1, softChest: false, twist: 0, direction: 'front' });
    expect(Math.abs(leftArm.lArmX)).toBeGreaterThan(Math.abs(leftArm.rArmX) * 2);
    expect(Math.abs(rightArm.rArmX)).toBeGreaterThan(Math.abs(rightArm.lArmX) * 2);
  });

});


describe('screenSideSign', () => {
  const hips = { x: 0, y: 1, z: 0 };
  // Camera looking down -Z: world +X is screen-right.
  const camRight = { x: 1, z: 0 };

  it('signs the hit relative to camera right, not character right', () => {
    expect(screenSideSign({ x: 0.3, y: 1.2, z: 0 }, hips, camRight)).toBe(1);
    expect(screenSideSign({ x: -0.3, y: 1.2, z: 0 }, hips, camRight)).toBe(-1);
  });

  it('tracks orbit: camera right along -Z uses world Z, not character X', () => {
    // Camera on +X looking at origin: world right ≈ -Z.
    const orbitRight = { x: 0, z: -1 };
    expect(screenSideSign({ x: 0, y: 1.2, z: -0.3 }, hips, orbitRight)).toBe(1);
    expect(screenSideSign({ x: 0, y: 1.2, z: 0.3 }, hips, orbitRight)).toBe(-1);
    // Same world +X hit that was "character right" face-on is neutral on this axis.
    expect(screenSideSign({ x: 0.3, y: 1.2, z: 0 }, hips, orbitRight)).toBe(1);
  });
});

describe('pokeArmSideFromScreenPush', () => {
  it('flips screen push side for character near-arm flinch (face-on)', () => {
    expect(pokeArmSideFromScreenPush(-1)).toBe(1);
    expect(pokeArmSideFromScreenPush(1)).toBe(-1);
  });
});

describe('screenPointerSideSign + lateralFallTowardScreenSide', () => {
  it('signs the finger relative to hips on screen', () => {
    expect(screenPointerSideSign(100, 200)).toBe(-1);
    expect(screenPointerSideSign(250, 200)).toBe(1);
    expect(screenPointerSideSign(200, 200)).toBe(1);
  });

  it('builds same-side fall: left push -> -X face-on (Owner R13)', () => {
    const leftPush = lateralFallTowardScreenSide({ x: 1, z: 0 }, -1);
    expect(leftPush.x).toBeCloseTo(-1);
    expect(leftPush.z).toBeCloseTo(0);
    const rightPush = lateralFallTowardScreenSide({ x: 1, z: 0 }, 1);
    expect(rightPush.x).toBeCloseTo(1);
    const orbitLeftPush = lateralFallTowardScreenSide({ x: 0, z: -1 }, -1);
    expect(orbitLeftPush.x).toBeCloseTo(0);
    expect(orbitLeftPush.z).toBeCloseTo(1);
  });

  it('maps pointer + NDC into the same layout-local box after aspect change', () => {
    // Landscape-ish layout vs a taller visual AABB (orientation mismatch case).
    const rect = { left: 10, top: 20, width: 400, height: 200 };
    const layoutW = 800;
    const layoutH = 400;
    const ptr = clientPointInElementLocal(10 + 100, 20 + 50, layoutW, layoutH, rect);
    expect(ptr.x).toBeCloseTo((100 / 400) * 800);
    expect(ptr.y).toBeCloseTo((50 / 200) * 400);
    // Hips at NDC (−0.5, 0) → left of center in the same layout box.
    const hips = ndcPointInElementLocal(-0.5, 0, layoutW, layoutH);
    expect(hips.x).toBeCloseTo(200);
    expect(screenPointerSideSign(ptr.x, hips.x)).toBe(1);
  });
});

describe('armZoneFromScreen', () => {
  it('picks the arm nearer the tap in screen space', () => {
    expect(armZoneFromScreen(100, 200, { x: 90, y: 200 }, { x: 300, y: 200 })).toBe('armL');
    expect(armZoneFromScreen(310, 200, { x: 90, y: 200 }, { x: 300, y: 200 })).toBe('armR');
  });

  it('returns null when neither arm has a screen point', () => {
    expect(armZoneFromScreen(100, 100, null, undefined)).toBeNull();
  });

  it('falls back to the single available arm', () => {
    expect(armZoneFromScreen(0, 0, { x: 10, y: 10 }, null)).toBe('armL');
    expect(armZoneFromScreen(0, 0, null, { x: 10, y: 10 })).toBe('armR');
  });
});
