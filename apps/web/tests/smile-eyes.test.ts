import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { VRM } from '@pixiv/three-vrm';
import { createV1Avatar } from '../lib/vrm/avatar';
import { BlinkClock } from '../lib/vrm/blink';
import {
  LAUGH_LID_MIN,
  applySmileFrame,
  buildSmileRig,
  emptySmileState,
  laughLidWeight,
  smileKindOf,
} from '../lib/vrm/smile-eyes';

// J-123 — owner: 「seems most of the time you have make all the character eyes
// half open … half open only when big big laughing … smile can open eye wide」.
// These specs use a synthetic VRoid-shaped morph set (Fcl_ALL_*, Fcl_EYE_*,
// Fcl_MTH_*, Fcl_BRW_*) so they pass with no want/ assets.

const MORPH_NAMES = [
  'Fcl_ALL_Neutral',
  'Fcl_ALL_Joy',
  'Fcl_ALL_Fun',
  'Fcl_EYE_Joy',
  'Fcl_EYE_Joy_L',
  'Fcl_EYE_Joy_R',
  'Fcl_EYE_Fun',
  'Fcl_EYE_Close',
  'Fcl_EYE_Close_L',
  'Fcl_EYE_Close_R',
  'Fcl_MTH_Joy',
  'Fcl_MTH_Fun',
  'Fcl_BRW_Joy',
  'Fcl_BRW_Fun',
  'Fcl_MTH_A',
] as const;

function makeFace(extraNames: readonly string[] = []) {
  const names = [...MORPH_NAMES, ...extraNames];
  const root = new THREE.Group();
  const mesh = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({ name: 'Face' }),
  );
  mesh.name = 'Face';
  mesh.morphTargetInfluences = names.map(() => 0);
  mesh.morphTargetDictionary = Object.fromEntries(names.map((n, i) => [n, i]));
  root.add(mesh);
  const at = (name: string): number => {
    const index = names.indexOf(name as (typeof MORPH_NAMES)[number]);
    return index < 0 ? NaN : mesh.morphTargetInfluences![index]!;
  };
  return { root, mesh, names, at };
}

describe('J-123 — a smile never closes the eyes', () => {
  it('applies joy as mouth + brow only; every eyelid channel stays at 0', () => {
    const face = makeFace();
    const rig = buildSmileRig(face.root);
    expect(rig.retargetable).toBe(true);

    const frame = applySmileFrame(rig, { joy: 1, fun: 0, laugh: 0 });

    // The smile itself moved.
    expect(face.at('Fcl_MTH_Joy')).toBe(1);
    expect(face.at('Fcl_BRW_Joy')).toBeCloseTo(0.85, 6);
    expect(frame.mouth).toBe(1);
    expect(frame.brow).toBeCloseTo(0.85, 6);
    // The preset that bundled the squint is untouched, and no lid channel moved.
    expect(face.at('Fcl_ALL_Joy')).toBe(0);
    expect(face.at('Fcl_EYE_Joy')).toBe(0);
    expect(face.at('Fcl_EYE_Joy_L')).toBe(0);
    expect(face.at('Fcl_EYE_Joy_R')).toBe(0);
    expect(face.at('Fcl_EYE_Close')).toBe(0);
    expect(frame.lid).toBe(0);
  });

  it('treats the relaxed→Fun alias as a smile too (the near-constant 0.2 Fun)', () => {
    const face = makeFace();
    const rig = buildSmileRig(face.root);
    applySmileFrame(rig, { joy: 0.9, fun: 0.2, laugh: 0 });

    expect(face.at('Fcl_MTH_Joy')).toBe(0.9);
    expect(face.at('Fcl_MTH_Fun')).toBe(0.2);
    expect(face.at('Fcl_BRW_Fun')).toBeCloseTo(0.17, 6);
    // This is the exact 0.2 that used to sit on the eye all day.
    expect(face.at('Fcl_EYE_Fun')).toBe(0);
    expect(face.at('Fcl_ALL_Fun')).toBe(0);
  });

  it('classifies only the smile presets', () => {
    expect(smileKindOf('happy')).toBe('joy');
    expect(smileKindOf('Joy')).toBe('joy');
    expect(smileKindOf('fun')).toBe('fun');
    expect(smileKindOf('relaxed')).toBe('fun');
    for (const other of ['angry', 'sad', 'surprised', 'blink', 'aa']) {
      expect(smileKindOf(other)).toBeNull();
    }
  });
});

describe('J-123 — narrow lids only for a genuine big laugh', () => {
  it('is a high threshold, not every happy: nothing at or below the gate', () => {
    expect(LAUGH_LID_MIN).toBeGreaterThanOrEqual(0.5);
    expect(laughLidWeight(0)).toBe(0);
    expect(laughLidWeight(0.4)).toBe(0);
    expect(laughLidWeight(LAUGH_LID_MIN)).toBe(0);
    expect(laughLidWeight(0.8)).toBeGreaterThan(0);
    expect(laughLidWeight(1)).toBe(1);
  });

  it('a full laugh drives the authored Joy squint; a smile still keeps the mouth', () => {
    const face = makeFace();
    const rig = buildSmileRig(face.root);

    applySmileFrame(rig, { joy: 1, fun: 0, laugh: 0.5 });
    expect(face.at('Fcl_EYE_Joy')).toBe(0);
    expect(face.at('Fcl_MTH_Joy')).toBe(1);

    const frame = applySmileFrame(rig, { joy: 1, fun: 0, laugh: 1 });
    expect(frame.lid).toBe(1);
    expect(face.at('Fcl_EYE_Joy')).toBe(1);
    expect(face.at('Fcl_MTH_Joy')).toBe(1);
    // Blink's own channel is never written by the smile/laugh layer.
    expect(face.at('Fcl_EYE_Close')).toBe(0);
  });

  it('a rig with no component mouth morph is left on its authored preset', () => {
    const root = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
    mesh.morphTargetInfluences = [0, 0];
    mesh.morphTargetDictionary = { Fcl_ALL_Joy: 0, Fcl_EYE_Close: 1 };
    root.add(mesh);
    const rig = buildSmileRig(root);
    expect(rig.retargetable).toBe(false);
    expect(applySmileFrame(rig, { joy: 1, fun: 1, laugh: 1 })).toEqual({
      mouth: 0,
      brow: 0,
      lid: 0,
    });
  });
});

describe('J-123 — blinking keeps working while smiling', () => {
  it('the real BlinkClock still closes the lids over a simulated interval', () => {
    const face = makeFace();
    const rig = buildSmileRig(face.root);
    const blink = new BlinkClock(2.4, 5.0, 0.16, () => 0.5);
    const state = emptySmileState();
    state.joy = 1;

    let maxClose = 0;
    let blinks = 0;
    let down = false;
    // 20 s at 60 fps through the same seam the avatar runs: blink writes its
    // own Fcl_EYE_Close channel, the smile writes mouth/brow only.
    for (let i = 0; i < 1200; i++) {
      const close = Math.min(0.9, blink.update(1 / 60));
      face.mesh.morphTargetInfluences![face.names.indexOf('Fcl_EYE_Close')] = close;
      applySmileFrame(rig, state);
      maxClose = Math.max(maxClose, close);
      if (close >= 0.5 && !down) { down = true; blinks += 1; }
      if (close < 0.05) down = false;
      expect(face.at('Fcl_EYE_Joy')).toBe(0);
      expect(face.at('Fcl_MTH_Joy')).toBe(1);
    }

    expect(maxClose).toBeGreaterThan(0.5);
    expect(blinks).toBeGreaterThanOrEqual(2);
  });
});

// ─── avatar seam: the preset is held at 0 and the components are written ─────

type StubExpression = { expressionName: string; binds: { bindType: string }[] };

const STUB_BINDS: Record<string, readonly string[]> = {
  happy: ['Fcl_ALL_Joy'],
  fun: ['Fcl_ALL_Fun'],
  blink: ['Fcl_EYE_Close'],
  blinkLeft: ['Fcl_EYE_Close_L'],
  blinkRight: ['Fcl_EYE_Close_R'],
  aa: ['Fcl_MTH_A'],
};

function makeStubVrm() {
  const face = makeFace();
  const values = new Map<string, number>();
  const expressions: StubExpression[] = Object.keys(STUB_BINDS).map((name) => ({
    expressionName: name,
    binds: [],
  }));

  const write = (name: string, value: number) => {
    for (const morph of STUB_BINDS[name.toLowerCase()] ?? []) {
      const index = face.names.indexOf(morph as never);
      if (index >= 0) face.mesh.morphTargetInfluences![index] = value;
    }
  };

  const em = {
    expressions,
    setValue(name: string, value: number) {
      values.set(name, value);
    },
    getValue(name: string) {
      return values.get(name) ?? 0;
    },
    /** Mimic three-vrm: clear every bound channel, then apply live weights. */
    update() {
      for (const name of Object.keys(STUB_BINDS)) write(name, 0);
      for (const [name, value] of values) write(name, value);
    },
  };

  const vrm = {
    scene: face.root,
    humanoid: {
      getNormalizedBoneNode: () => null,
      getRawBoneNode: () => null,
    },
    expressionManager: em,
    lookAt: {
      autoUpdate: true,
      yaw: 0,
      pitch: 0,
      target: null,
      reset() { this.yaw = 0; this.pitch = 0; },
      update() { /* no-op */ },
    },
    update: () => em.update(),
  } as unknown as VRM;

  return { face, vrm, em };
}

describe('J-123 — the avatar seam', () => {
  it('holds the Joy preset at 0 and writes the component smile instead', () => {
    const { face, vrm, em } = makeStubVrm();
    const avatar = createV1Avatar(vrm);

    avatar.setExpression('happy', 1);
    avatar.update(1 / 60);

    expect(em.getValue('happy')).toBe(0);
    expect(face.at('Fcl_ALL_Joy')).toBe(0);
    expect(face.at('Fcl_EYE_Joy')).toBe(0);
    expect(face.at('Fcl_MTH_Joy')).toBe(1);
    expect(face.at('Fcl_BRW_Joy')).toBeCloseTo(0.85, 6);
  });

  it('a direct/clip write to the preset cannot reintroduce the squint', () => {
    const { face, vrm, em } = makeStubVrm();
    const avatar = createV1Avatar(vrm);

    em.setValue('happy', 1); // e.g. a VRMA expression track
    avatar.update(1 / 60);

    expect(em.getValue('happy')).toBe(0);
    expect(face.at('Fcl_ALL_Joy')).toBe(0);
    expect(face.at('Fcl_EYE_Joy')).toBe(0);
  });

  it('the laugh level is the only lid signal, and it is thresholded', () => {
    const { face, vrm } = makeStubVrm();
    const avatar = createV1Avatar(vrm);

    avatar.setExpression('happy', 1);
    avatar.setLaughLevel(0.4);
    avatar.update(1 / 60);
    expect(face.at('Fcl_EYE_Joy')).toBe(0);

    avatar.setLaughLevel(1);
    avatar.update(1 / 60);
    expect(face.at('Fcl_EYE_Joy')).toBe(1);
    expect(face.at('Fcl_MTH_Joy')).toBe(1);
  });

  it('blinks through the avatar update while a smile is held', () => {
    const { face, vrm } = makeStubVrm();
    const avatar = createV1Avatar(vrm);
    avatar.setExpression('happy', 1);

    let maxClose = 0;
    for (let i = 0; i < 1200; i++) {
      avatar.update(1 / 60);
      maxClose = Math.max(maxClose, face.at('Fcl_EYE_Close'));
      expect(face.at('Fcl_EYE_Joy')).toBe(0);
      expect(face.at('Fcl_MTH_Joy')).toBe(1);
    }
    expect(maxClose).toBeGreaterThan(0.5);
  });
});
