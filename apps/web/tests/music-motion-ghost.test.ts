/**
 * Owner 2026-12-01 — pressing the music / song button:
 *   "the character hands rotate 360 slowly, Like ghost. and then body and legs
 *    shaking. I believe I have selected listen music and song singing movement
 *    for you long time ago."
 *
 * Three separate mechanisms are pinned here:
 *
 * 1. WRIST CRAWL. `applyIdleClipSoftening` adds a local euler nudge on top of
 *    the mixer each frame. The sing / DJ bodies (`lib_C116` HypeMan,
 *    `lib_C117` DJ, `lib_C128` DJ02) key only 10 bones — no hand, no forearm
 *    track — so nothing reset the wrist and the +0.02/+0.015 rad nudge stacked
 *    every frame (≈0.025 rad/frame → a full turn in 4–5 s at 60 fps).
 * 2. LEG / BODY SHAKE. Those same clips are performance bodies with authored
 *    hip + leg keys, but they were missing from `DANCE_LEG_CLIP_IDS`, so
 *    `pinPlantedClipTracks` froze their hip/leg tracks at load and
 *    `plantFeet(true)` copied the rest hips over the mixer every frame while
 *    `unblendLegs()` re-fixed the thighs. The idle path had the same fight
 *    because `feetFree` only consulted `perfClipId`, never the idle clip.
 * 3. OWNER PICKS. His 採用 was on the CLIP `IdleMixamoHappy` (curated sing
 *    rails), which never enabled a sing rail, so the sing body fell through to
 *    the hardcoded Rokoko shortlist he never picked.
 */
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';

import {
  applyIdleClipSoftening,
  idleArmRewriteAllowed,
} from '../lib/idle-stance-soften';
import { clampHandNoSpinBones, HAND_NO_SPIN_MAX_ANGLE } from '../lib/vrm/bone-joint-limits';
import { clipDrivesDanceLegs, clipFreesFeet } from '../lib/vrm/plant-feet';
import { bodyMotionSuppressed } from '../lib/idle-motion-cadence';
import { ownerDanceBodyPrefs, ownerSingBodyPrefs } from '../lib/owner-perf-body';
import { resolvePerfMotion } from '../lib/performance-motion';
import { resolveChatAutoIdle } from '../lib/chat-auto-idle';
import { forgetOwnerPickerDecisionCache } from '../lib/owner-picker-decisions';
import { forgetIdleEnabledCache, resetIdleEnabled } from '../lib/idle-enabled';
import { forgetOwnerPerfPicksCache, resetOwnerPerfPicks } from '../lib/owner-perf-picks';

/** The sing / DJ perform bodies that ship no hand and no forearm tracks. */
const HANDLESS_SING_BODIES = ['lib_C116', 'lib_C117', 'lib_C128'] as const;

const NUDGED_BONES = [
  'leftUpperArm', 'rightUpperArm',
  'leftLowerArm', 'rightLowerArm',
  'leftHand', 'rightHand',
] as const;

function rig() {
  const bones = new Map<string, THREE.Object3D>();
  for (const name of NUDGED_BONES) {
    const node = new THREE.Object3D();
    node.name = name;
    bones.set(name, node);
  }
  return {
    bones,
    getBone: (name: string) => bones.get(name) ?? null,
  };
}

function angleOf(q: THREE.Quaternion): number {
  return 2 * Math.acos(Math.min(1, Math.abs(q.w)));
}

function mockStorage() {
  const store = new Map<string, string>();
  (globalThis as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => store.clear(),
    key: () => null,
    get length() { return store.size; },
  };
  return store;
}

beforeEach(() => {
  mockStorage();
  forgetIdleEnabledCache();
  forgetOwnerPickerDecisionCache();
  forgetOwnerPerfPicksCache();
});

afterEach(() => {
  resetIdleEnabled();
  forgetIdleEnabledCache();
  forgetOwnerPickerDecisionCache();
});

describe('wrist crawl on a body with no hand track (owner: "hands rotate 360, like ghost")', () => {
  it('runs the arm rules on the sing bodies (they are not calm stands)', () => {
    for (const id of HANDLESS_SING_BODIES) {
      expect(idleArmRewriteAllowed(id)).toBe(true);
    }
  });

  it('never compounds the wrist nudge when the mixer does not rewrite the bone', () => {
    const { bones, getBone } = rig();
    const hand = bones.get('leftHand')!;

    // Frame 1 — the mixer's write (identity) is the base, the nudge applies.
    applyIdleClipSoftening(getBone, 'lib_C116');
    const once = hand.quaternion.clone();
    const singleNudge = angleOf(once);
    expect(singleNudge).toBeGreaterThan(0.01);
    expect(singleNudge).toBeLessThan(0.05); // one frame of soften, not a turn

    // 10 s at 60 fps with a clip that keys no wrist at all.
    for (let frame = 0; frame < 600; frame += 1) applyIdleClipSoftening(getBone, 'lib_C116');

    // A 360 crawl accumulates ~15 rad here; the guarded nudge stays put.
    expect(hand.quaternion.angleTo(once)).toBeLessThan(1e-6);
    expect(angleOf(hand.quaternion)).toBeLessThan(0.05);
  });

  it('still nudges every frame while the clip actually keys the wrist', () => {
    const { bones, getBone } = rig();
    const hand = bones.get('leftHand')!;
    const samples: number[] = [];
    for (let frame = 0; frame < 240; frame += 1) {
      hand.quaternion.identity(); // what AnimationMixer does to a keyed bone
      applyIdleClipSoftening(getBone, 'lib_C116');
      samples.push(angleOf(hand.quaternion));
    }
    // Every frame ends on the same bounded offset — no drift, no growth.
    expect(new Set(samples.map((a) => a.toFixed(6))).size).toBe(1);
    expect(samples[0]!).toBeLessThan(0.05);
  });

  it('applies every rule for one bone inside a single pass (excited idle)', () => {
    const { bones, getBone } = rig();
    const lower = bones.get('leftLowerArm')!;
    // DEFAULT x 0.08 + CLIP x 0.12 at the stiff-clip gain 1.04, same axis.
    // The anti-crawl guard is cross-FRAME; it must not drop the clip rule.
    applyIdleClipSoftening(getBone, 'IdleMixamoExcited');
    expect(angleOf(lower.quaternion)).toBeCloseTo(0.208, 3);
  });

  it('hard-caps a wrist that some other writer spun past 149°', () => {
    const bones = new Map<string, THREE.Object3D>();
    for (const name of ['leftHand', 'rightHand']) {
      const node = new THREE.Object3D();
      node.name = name;
      bones.set(name, node);
    }
    const left = bones.get('leftHand')!;
    left.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 3.0);

    clampHandNoSpinBones((name) => bones.get(name) ?? null);

    expect(angleOf(left.quaternion)).toBeLessThanOrEqual(HAND_NO_SPIN_MAX_ANGLE + 1e-6);
    expect(angleOf(left.quaternion)).toBeGreaterThan(HAND_NO_SPIN_MAX_ANGLE - 1e-3);
  });

  it('leaves a normal wrist pose alone', () => {
    const bones = new Map<string, THREE.Object3D>();
    const left = new THREE.Object3D();
    left.name = 'leftHand';
    bones.set('leftHand', left);
    left.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.5);
    const before = left.quaternion.clone();

    clampHandNoSpinBones((name) => bones.get(name) ?? null);

    expect(left.quaternion.angleTo(before)).toBeLessThan(1e-6);
  });
});

describe('body / leg shake: the sing bodies must own their hips and legs', () => {
  it('frees the feet for HypeMan / DJ / DJ02', () => {
    for (const id of HANDLESS_SING_BODIES) {
      expect(clipFreesFeet(id)).toBe(true);
      expect(clipDrivesDanceLegs(id)).toBe(true);
    }
  });

  it('keeps calm stands planted', () => {
    const calm = ['IdleQuaterniusHuman', 'IdleMixamoIdle', 'IdleMixamoStanding'];
    for (const id of calm) {
      expect(clipFreesFeet(id)).toBe(false);
    }
  });

  it('canvas lets the idle clip (not only perfClipId) own the feet', () => {
    const canvas = readFileSync(resolve(__dirname, '../components/CompanionCanvas.tsx'), 'utf8');
    // A dance body played as the idle has no perfAction; consulting only
    // perfClipId planted it and re-solved the legs against the mixer.
    expect(canvas).toMatch(
      /clipFreesFeet\(perfClipId\)\s*\|\|\s*clipFreesFeet\(idleClipId\)/,
    );
    // ... and the standing-idle arm rewrites must not stack on that body.
    expect(canvas).toContain('perfBodyIdle');
    expect(canvas).toMatch(/!perfBodyIdle/);
  });
});

describe('one writer: the quiet body cadence yields during a performance', () => {
  it('suppresses on a music bed or a performance body', () => {
    expect(bodyMotionSuppressed({ musicPlaying: true })).toBe(true);
    expect(bodyMotionSuppressed({ performance: true })).toBe(true);
    expect(bodyMotionSuppressed({ speaking: true })).toBe(true);
    expect(bodyMotionSuppressed({ busy: true })).toBe(true);
    expect(bodyMotionSuppressed({ hidden: true })).toBe(true);
    expect(bodyMotionSuppressed({ modalOpen: true })).toBe(true);
  });

  it('is off for a plain quiet room (music off ⇒ idle motion still shifts)', () => {
    expect(bodyMotionSuppressed({})).toBe(false);
    expect(bodyMotionSuppressed({
      speaking: false,
      busy: false,
      hidden: false,
      modalOpen: false,
      musicPlaying: false,
      performance: false,
    })).toBe(false);
  });

  it('the ChatPanel quiet-motion timer consults it before handing over a clip', () => {
    const panel = readFileSync(resolve(__dirname, '../components/ChatPanel.tsx'), 'utf8');
    const timer = panel.slice(panel.indexOf('Quiet-period BODY motion'));
    expect(timer).toContain('bodyMotionSuppressed(');
    expect(timer).toMatch(/musicPlaying:\s*musicPlaying\(\)\s*\|\|\s*isLibraryClipAudible\(\)/);
    // The yield must happen BEFORE the cadence hands the canvas a new clip.
    expect(timer.indexOf('bodyMotionSuppressed('))
      .toBeLessThan(timer.indexOf('onAutoIdleRef.current?.(next)'));
  });
});

describe('owner sing / dance body picks are actually consumed', () => {
  it('reads the owner clip-level 採用 (IdleMixamoHappy) as his sing body', () => {
    expect(ownerSingBodyPrefs()).toContain('IdleMixamoHappy');
  });

  it('does not invent a dance body he never ticked', () => {
    // No dance-category 採用 and no dance rail enabled ⇒ composition is empty,
    // so the curated shortlist stays in charge (never a silent pin).
    expect(ownerDanceBodyPrefs()).toEqual([]);
  });

  it('the sing performance profile leads with his pick, not lib_C116', () => {
    const profile = resolvePerfMotion(
      { id: 'sing-test', kind: 'song', style: 'soft ballad' },
      { ownerSingClips: ownerSingBodyPrefs() },
    );
    expect(profile.preferredClipIds[0]).toBe('IdleMixamoHappy');
    expect(profile.preferredClipIds[0]).not.toBe('lib_C116');
  });

  it('a sing ask pins his pick as the body', () => {
    const clip = resolveChatAutoIdle({ userText: '唱首歌', assistantText: '好，我來唱。' });
    expect(clip).toBe('IdleMixamoHappy');
  });
});
