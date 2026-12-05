import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, type VRM } from '@pixiv/three-vrm';
import {
  VRMAnimationLoaderPlugin,
  createVRMAnimationClip,
  type VRMAnimation,
} from '@pixiv/three-vrm-animation';
import { boneNameFromTrack, clipFreesFeet } from '../lib/vrm/plant-feet';
import {
  MIN_REST_HIPS_Y,
  humanoidRestHipsY,
  saneRestHipsY,
  sanitizeClipHipsScale,
} from '../lib/vrm/vrma-hips-scale';

// Recorded 2026-11-23 against seed-san.vrm (VRM 1.0, humanoid hips Y
// 0.79557997). These 15 shipped .vrma files have a rest hips position whose Y
// is genuinely NEGATIVE (not merely near zero: no file is exactly 0 and no
// file is a small positive). The clip factory divides by it, so their
// hips-translation scale is negative: X/Z mirrored, Y inverted.
//
// restHipsPosition.y as parsed (15 dp):
//   Dance                    -0.272008627653122   scale -2.924833587
//   lib_C61                  -0.272008627653122   scale -2.924833587
//   lib_C62                  -0.272008627653122   scale -2.924833587
//   lib_C110                 -0.272008627653122   scale -2.924833587
//   lib_C127                 -0.272008627653122   scale -2.924833587
//   lib_C125                 -0.223816052079201   scale -3.554615331
//   lib_C126                 -0.223816052079201   scale -3.554615331
//   Sing                     -0.226163566112518   scale -3.517719426
//   IdleMixamoBreathing      -0.001923745415442   scale -413.557825071
//   IdleMixamoStanding       -0.001684514248083   scale -472.290436786
//   IdleMixamoIdle           -0.000830788420418   scale -957.620436741
//   IdleMixamoHappy          -0.000516790832603   scale -1539.462234638
//   lib_C116                 -3.948274718598840   scale -0.201500662
//   lib_C117                 -3.948274718598840   scale -0.201500662
//   lib_C128                 -3.948274718598840   scale -0.201500662
//
// Only the ten whose feet are freed reach the mixer with that scale
// (clipFreesFeet): the seven dance clips plus the three Rokoko perform bodies
// lib_C116/C117/C128. CompanionCanvas calls sanitizeClipHipsScale on every
// loaded VRMA before createVRMAnimationClip, so those ten play with scale 1
// instead of a mirrored/inverted hips travel. The other five stay pinned by
// pinPlantedClipTracks to the rig rest pose before playback: Sing and the four
// IdleMixamo idles.
const NEGATIVE_REST_HIPS: Record<string, number> = {
  'Dance.vrma': -0.272008627653122,
  'lib_C61.vrma': -0.272008627653122,
  'lib_C62.vrma': -0.272008627653122,
  'lib_C110.vrma': -0.272008627653122,
  'lib_C127.vrma': -0.272008627653122,
  'lib_C125.vrma': -0.223816052079201,
  'lib_C126.vrma': -0.223816052079201,
  'Sing.vrma': -0.226163566112518,
  'IdleMixamoBreathing.vrma': -0.001923745415442,
  'IdleMixamoStanding.vrma': -0.001684514248083,
  'IdleMixamoIdle.vrma': -0.000830788420418,
  'IdleMixamoHappy.vrma': -0.000516790832603,
  'lib_C116.vrma': -3.948274718598840,
  'lib_C117.vrma': -3.948274718598840,
  'lib_C128.vrma': -3.948274718598840,
};

/** The ten whose negative scale would reach the mixer if it were not repaired. */
const LIVE_BROKEN = [
  'Dance', 'lib_C61', 'lib_C62', 'lib_C110', 'lib_C125', 'lib_C126', 'lib_C127',
  // Owner 2026-12-01: these three key hips + legs on purpose (HypeMan / DJ /
  // DJ02 drive the music + song bodies) and are freed so the mixer owns them.
  'lib_C116', 'lib_C117', 'lib_C128',
];

const animPath = (file: string) =>
  fileURLToPath(new URL(`../public/models/anims/${file}`, import.meta.url));

// three's FileLoader reports progress through ProgressEvent; the Node test
// environment has none. Browsers always do, so this is test-only.
if (!('ProgressEvent' in globalThis)) {
  (globalThis as unknown as Record<string, unknown>).ProgressEvent = class {
    type: string;
    lengthComputable = false;
    loaded = 0;
    total = 0;
    constructor(type: string, init: Record<string, unknown> = {}) {
      this.type = type;
      Object.assign(this, init);
    }
  };
}

async function silently<T>(fn: () => T | Promise<T>): Promise<T> {
  const error = console.error;
  const warn = console.warn;
  console.error = () => {};
  console.warn = () => {};
  try {
    return await fn();
  } finally {
    console.error = error;
    console.warn = warn;
  }
}

async function parseAnim(file: string): Promise<VRMAnimation> {
  const buf = readFileSync(animPath(file));
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMAnimationLoaderPlugin(parser));
  const gltf = await silently(() =>
    loader.parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), ''),
  );
  const anims = (gltf.userData as { vrmAnimations?: VRMAnimation[] }).vrmAnimations;
  expect(anims?.length).toBeGreaterThan(0);
  return anims![0]!;
}

function hipsTrackValues(clip: { tracks: { name: string; values: ArrayLike<number> }[] }) {
  const track = clip.tracks.find((t) => t.name.endsWith('.position'));
  expect(track).toBeTruthy();
  return track!.values;
}

function yValues(values: ArrayLike<number>): number[] {
  const out: number[] = [];
  for (let i = 1; i < values.length; i += 3) out.push(values[i]!);
  return out;
}

/** Least-squares slope of ys against xs. */
function slope(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  const mx = xs.slice(0, n).reduce((a, b) => a + b, 0) / n;
  const my = ys.slice(0, n).reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i]! - mx) * (ys[i]! - my);
    den += (xs[i]! - mx) ** 2;
  }
  return num / den;
}

const span = (ys: number[]) => Math.max(...ys) - Math.min(...ys);

let vrm: VRM;
let humanoidY: number;

beforeAll(async () => {
  const buf = readFileSync(fileURLToPath(new URL('../public/models/seed-san.vrm', import.meta.url)));
  (globalThis as { self?: unknown }).self ??= globalThis;
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  // Node has no image decoder; the skeleton is what these assertions need.
  const gltf = await silently(() =>
    loader.parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), ''),
  );
  vrm = (gltf.userData as { vrm: VRM }).vrm;
  vrm.scene.updateMatrixWorld(true);
  humanoidY = humanoidRestHipsY(vrm.humanoid);
  expect(humanoidY).toBeGreaterThan(0.1);
});

describe('VRMA rest hips scale', () => {
  it('records the 15 negative rest hips Y values and repairs their scale', async () => {
    for (const [file, expected] of Object.entries(NEGATIVE_REST_HIPS)) {
      const anim = await parseAnim(file);
      // Genuinely negative — not "approximately zero": no small positive,
      // no exact zero.
      expect(anim.restHipsPosition.y).toBeLessThan(0);
      expect(anim.restHipsPosition.y).toBeCloseTo(expected, 9);

      const rawScale = humanoidY / anim.restHipsPosition.y;
      expect(rawScale).toBeLessThan(0); // the bug: mirrored / inverted hips

      expect(sanitizeClipHipsScale(anim, humanoidY)).toBe(true);
      expect(humanoidY / anim.restHipsPosition.y).toBeCloseTo(1, 9);
    }
  }, 30_000);

  it('classifies 10 of the 15 as reaching the mixer and 5 as pinned', () => {
    // plant-feet.ts clipFreesFeet: dance / perform clips keep authored hip+leg
    // keys, everything else is pinned to the rig rest pose after clip creation.
    const freed = Object.keys(NEGATIVE_REST_HIPS)
      .map((f) => f.replace(/\.vrma$/, ''))
      .filter((id) => clipFreesFeet(id));
    expect(freed.sort()).toEqual([...LIVE_BROKEN].sort());
    expect(freed).toHaveLength(10);
  });

  it('never changes a healthy clip: byte-identical output', async () => {
    // IdleBreathCalm restY 0.90568335 -> scale 0.878430602 (control).
    expect(saneRestHipsY(0.905683350000000, humanoidY)).toBe(0.905683350000000);

    const a = await parseAnim('IdleBreathCalm.vrma');
    const b = await parseAnim('IdleBreathCalm.vrma');
    expect(a.restHipsPosition.y).toBeGreaterThan(MIN_REST_HIPS_Y);
    expect(sanitizeClipHipsScale(b, humanoidY)).toBe(false);

    const clipA = await silently(() => createVRMAnimationClip(a, vrm));
    const clipB = await silently(() => createVRMAnimationClip(b, vrm));
    expect(clipB.tracks.length).toBe(clipA.tracks.length);
    for (let i = 0; i < clipA.tracks.length; i++) {
      expect(clipB.tracks[i]!.name).toBe(clipA.tracks[i]!.name);
      expect(Array.from(clipB.tracks[i]!.values)).toEqual(Array.from(clipA.tracks[i]!.values));
    }
  });

  it('plays Dance hips travel right-side up (was scale -2.9248)', async () => {
    const before = await parseAnim('Dance.vrma');
    const rawY = yValues(before.humanoidTracks.translation.get('hips')!.values);

    const brokenY = yValues(
      hipsTrackValues(await silently(() => createVRMAnimationClip(before, vrm))),
    );
    // raw * humanoidY / restY with a negative restY: authored ups play as downs.
    expect(slope(rawY, brokenY)).toBeCloseTo(-2.9248, 3);

    const after = await parseAnim('Dance.vrma');
    expect(sanitizeClipHipsScale(after, humanoidY)).toBe(true);
    const fixedY = yValues(
      hipsTrackValues(await silently(() => createVRMAnimationClip(after, vrm))),
    );
    expect(slope(rawY, fixedY)).toBeCloseTo(1, 6);
    // Authored vertical travel is preserved (9.07 cm peak-to-peak), where the
    // broken scale gave 26.55 cm of inverted bob.
    expect(span(fixedY)).toBeCloseTo(span(rawY), 6);
    expect(span(fixedY)).toBeCloseTo(0.0907, 3);
  });

  it('keeps a healthy dance clip untouched (lib_C112 control)', async () => {
    const anim = await parseAnim('lib_C112.vrma');
    // restY 0.939969429238097 -> scale 0.846389197, positive.
    expect(anim.restHipsPosition.y).toBeCloseTo(0.939969429238097, 9);
    expect(sanitizeClipHipsScale(anim, humanoidY)).toBe(false);
    expect(humanoidY / anim.restHipsPosition.y).toBeCloseTo(0.846389197, 8);
  });

  it('imports the Shapeweld catwalk as a freed walk, not a pinned stand (lib_C196)', async () => {
    // Imported 2026-12-02 as #134 / C196 from C161_Shapeweld_CatwalkIdle.vrma.
    // The C161 in the source filename is the free-library gallery's own C161
    // (the repo's C161 is the retired IdleUAL2Phone row), so the clip takes the
    // next free code instead. Rest hips are healthy like the lib_C112 control,
    // so the clip factory sees a positive scale and no mirroring/inversion.
    const anim = await parseAnim('lib_C196.vrma');
    expect(anim.restHipsPosition.y).toBeGreaterThan(MIN_REST_HIPS_Y);
    expect(sanitizeClipHipsScale(anim, humanoidY)).toBe(false);
    expect(humanoidY / anim.restHipsPosition.y).toBeGreaterThan(0);

    const clip = await silently(() => createVRMAnimationClip(anim, vrm));
    expect(clip.tracks.length).toBeGreaterThan(0);

    // This is a WALK, not a standing pose, so it must be freed from the
    // rest-pose plant — unlike the two standing Shapeweld idles from the same
    // folder. pinPlantedClipTracks would overwrite every leg key with the rig
    // rest quaternion and plantFeet would solve both ankles onto one spot, so
    // the stride only survives because clipFreesFeet exempts it.
    expect(clipFreesFeet('lib_C196')).toBe(true);
    expect(clipFreesFeet('lib_C160')).toBe(false);
    expect(clipFreesFeet('lib_C164')).toBe(false);
    expect(clipFreesFeet('lib_C165')).toBe(false);

    // In-place catwalk: the hips bob a few millimetres, they do not cross the
    // room, so it stays usable as an idle on a stationary avatar.
    const hips = yValues(hipsTrackValues(clip));
    expect(hips.length).toBeGreaterThan(0);
    expect(span(hips)).toBeLessThan(0.05);

    // The stride itself: both legs keep authored rotation keys.
    const legTracks = clip.tracks.filter((t) => {
      const bone = boneNameFromTrack(t.name);
      // seed-san is VRM 1.0, so the factory emits humanoid normalized names
      // (Normalized_thighL / shinL / footL / toeL), not J_Bip_* UpperLeg names.
      return !!bone && /(thigh|shin|foot|toe)/i.test(bone);
    });
    expect(legTracks.length).toBeGreaterThanOrEqual(6);
  });
  // The #135–150 KayKit-gap batch: 14 six-bone-puppet clips retargeted onto a
  // Mixamo humanoid and 2 Quaternius UAL1 DEF clips exported direct. They are
  // authored by the same generator, so a single guard covers them: no repair,
  // upright rest hips, and the vertical travel must survive the clip factory.
  describe('KayKit gap batch (#135–#150)', () => {
    const BATCH = [
      'lib_C130', 'lib_C131', 'lib_C132', 'lib_C133', 'lib_C139',
      'lib_C134', 'lib_C135', 'lib_C136', 'lib_C137', 'lib_C138',
      'lib_C140', 'lib_C141', 'lib_C142', 'lib_C143',
      'lib_C162', 'lib_C163',
    ];

    it('parses with upright rest hips that need no scale repair', async () => {
      for (const id of BATCH) {
        const anim = await parseAnim(`${id}.vrma`);
        expect(anim.restHipsPosition.y, id).toBeGreaterThan(MIN_REST_HIPS_Y);
        expect(anim.restHipsPosition.y, id).toBeLessThan(1.6);
        // Positive, near 1: no mirroring, no 100x blow-up.
        expect(humanoidY / anim.restHipsPosition.y, id).toBeGreaterThan(0.5);
        expect(humanoidY / anim.restHipsPosition.y, id).toBeLessThan(1.5);
        expect(sanitizeClipHipsScale(anim, humanoidY), id).toBe(false);
      }
    }, 60_000);

    it('keeps the jump airborne: hips rise and the median sits on the ground', async () => {
      for (const [id, minRise] of [['lib_C130', 0.2], ['lib_C131', 0.12]] as const) {
        const anim = await parseAnim(`${id}.vrma`);
        const ys = hipsTrackValues(
          await silently(() => createVRMAnimationClip(anim, vrm)),
        );
        const yy = yValues(ys);
        expect(span(yy), id).toBeGreaterThan(minRise);
        // rebaseClipHips anchors the median to the rest pose: a take-off whose
        // median were mid-air would sink through the floor on landing.
        const sorted = [...yy].sort((a, b) => a - b);
        const median = sorted[Math.floor(sorted.length / 2)]!;
        expect(median - Math.min(...yy), id).toBeLessThan(0.06);
      }
    }, 30_000);
  });

  // 2026-12-05 owner picks. C118/C119 are re-converts of the old shifted
  // Sam auto-assign (16-node map); C197 ClubDancer04Back and C198 UAL1
  // Dance_Loop are new. All four are standing dances whose hips+legs must
  // reach the mixer, so clipFreesFeet has to keep them out of the plant.
  it('keeps the 2026-12-05 owner dances healthy and feet-free', async () => {
    const files = ['lib_C118.vrma', 'lib_C119.vrma', 'lib_C197.vrma', 'lib_C198.vrma'];
    for (const file of files) {
      const anim = await parseAnim(file);
      expect(anim.restHipsPosition.y, file).toBeGreaterThan(MIN_REST_HIPS_Y);
      expect(anim.restHipsPosition.y, file).toBeLessThan(1.6);
      // Positive, near 1: no mirrored / inverted hips travel.
      expect(humanoidY / anim.restHipsPosition.y, file).toBeGreaterThan(0.5);
      expect(humanoidY / anim.restHipsPosition.y, file).toBeLessThan(1.5);
      expect(sanitizeClipHipsScale(anim, humanoidY), file).toBe(false);

      const clip = await silently(() => createVRMAnimationClip(anim, vrm));
      const quats = clip.tracks.filter((t) => t.name.endsWith('.quaternion'));
      const positions = clip.tracks.filter((t) => t.name.endsWith('.position'));
      // The Sam re-exports carry the full 23-node chain (21 keyed tracks);
      // the old shifted map emitted only 15-16 rotation tracks.
      expect(quats.length, file).toBeGreaterThanOrEqual(20);
      expect(positions.length, file).toBeGreaterThanOrEqual(1);
      expect(clipFreesFeet(file.replace(/\.vrma$/, '')), file).toBe(true);
    }
  }, 120_000);

  // r2026-12-02.361: C115 (Mixamo rig) + C129/C144/C145 (Sam rig, explicit
  // humanoid map). All four land on our rest height, so the sanitize guard is
  // a no-op and the positive scale reaches the mixer untouched.
  it('keeps the Rokoko dance B-sides healthy (C115/C129/C144/C145)', async () => {    const files = ['lib_C115.vrma', 'lib_C129.vrma', 'lib_C144.vrma', 'lib_C145.vrma'];
    for (const file of files) {
      const anim = await parseAnim(file);
      expect(anim.restHipsPosition.y, file).toBeGreaterThan(MIN_REST_HIPS_Y);
      // C115 matches the C112 control exactly; the Sam rig differs at 1e-8.
      expect(anim.restHipsPosition.y, file).toBeCloseTo(0.9399694, 6);
      expect(sanitizeClipHipsScale(anim, humanoidY), file).toBe(false);
      expect(humanoidY / anim.restHipsPosition.y, file).toBeCloseTo(0.8463892, 6);

      const clip = await silently(() => createVRMAnimationClip(anim, vrm));
      const quats = clip.tracks.filter((t) => t.name.endsWith('.quaternion'));
      const positions = clip.tracks.filter((t) => t.name.endsWith('.position'));
      // Full-body map. The Sam rig's shifted auto-assign emitted only 15
      // rotation tracks (no chest/neck/shoulders/toes), so this guards a
      // re-export that silently drops back to it.
      expect(quats.length, file).toBeGreaterThanOrEqual(20);
      // rebaseClipHips can only rebase a hips track that exists.
      expect(positions.length, file).toBeGreaterThanOrEqual(1);
      // ...and the hips/leg tracks must actually reach the mixer.
      expect(clipFreesFeet(file.replace(/\.vrma$/, '')), file).toBe(true);
    }
  }, 60_000);

  // r2026-12-02.361: C144 is a SITTING dance. rebaseClipHips normally
  // re-anchors a freed clip's median hips Y onto our standing rest height
  // (0.7956 on seed-san). For C144 that is +0.32 m and both soles hang in air.
  // CompanionCanvas passes clipKeepsAuthoredHipsY(src.id) so the authored
  // sitting height survives; this pins the data that decision depends on.
  it('keeps the sitting dance (C144) on its authored hip height', async () => {
    const anim = await parseAnim('lib_C144.vrma');
    const clip = await silently(() => createVRMAnimationClip(anim, vrm));
    const hips = clip.tracks.find((t) => t.name.endsWith('.position'))!;
    const ys = yValues(hips.values).sort((a, b) => a - b);
    const median = ys[Math.floor(ys.length / 2)]!;

    // Authored sitting height: ~60% of our standing hips (0.480 vs 0.7956).
    expect(median).toBeCloseTo(0.480, 2);
    expect(median).toBeLessThan(humanoidY * 0.65);
    // The standing re-anchor would lift her 31 cm off the chair-freed height.
    expect(humanoidY - median).toBeGreaterThan(0.3);
    // Standing siblings are authored near rest: the exception must stay narrow.
    for (const file of ['lib_C112.vrma', 'lib_C129.vrma', 'lib_C145.vrma']) {
      const other = await parseAnim(file);
      const otherClip = await silently(() => createVRMAnimationClip(other, vrm));
      const otherYs = yValues(otherClip.tracks.find((t) => t.name.endsWith('.position'))!.values)
        .sort((a, b) => a - b);
      expect(otherYs[Math.floor(otherYs.length / 2)]!, file).toBeGreaterThan(humanoidY * 0.9);
    }
  }, 60_000);
});
