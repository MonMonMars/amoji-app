// The poke is one event with three parts: the sound, the spoken line, and the
// recoil. These pin the two couplings that actually broke.
//
// 1. The SFX has to answer the zone that was hit, in a language the companion
//    speaks, and it has to finish inside the reaction window — a clip that
//    outlives the recoil keeps sounding after she has settled, which reads as
//    "the poke voice is wrong".
// 2. A side tap must swing the arms the same way at every camera angle. The
//    swing used to be signed by a value built from the camera's right vector,
//    so the same tap swung her arms backwards at one orbit angle and forwards
//    at another.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

import { mp3DurationSec } from '../lib/clip-duration';
import {
  POKE_REACTION_MS,
  pokeArmSideFromScreenPush,
  pokeBodyReaction,
  type TalkZone,
} from '../lib/poke-hit';
import {
  POKE_PREFETCH_ZONES,
  RECORDED_POKE_ZONE,
  pokeZoneClipPaths,
  recordedPokeClip,
} from '../lib/voice-clips';
import { criticalChatAudioPaths } from '../lib/early-audio-preload';
import {
  forgetCmaReactionPickCache,
  pokeReactionTake,
  resetCmaReactionPicks,
  resetWantedCmaReactionRotation,
} from '../lib/cma-reaction-gallery';
import { POKE_VOICE_DEFAULT_FAMILY } from '../lib/poke-speech';

const here = path.dirname(fileURLToPath(import.meta.url));
const GENDERS = ['female', 'male'] as const;
const ZONES = [
  'head', 'torso', 'chest', 'breast', 'side', 'back',
  'belly', 'butt', 'hand', 'hands', 'arm', 'armL', 'armR',
  'legs', 'legL', 'legR', 'foot', 'default',
] as const;

function publicFile(rel: string): string {
  return path.resolve(here, '../public', rel.slice(1));
}

function durationOf(rel: string): number {
  const sec = mp3DurationSec(readFileSync(publicFile(rel)));
  expect(sec, `unreadable mp3: ${rel}`).not.toBeNull();
  return sec!;
}

/** Wanted gallery is a user setting; the shipped defaults are the zone table. */
function withEmptyGallery<T>(fn: () => T): T {
  resetCmaReactionPicks();
  forgetCmaReactionPickCache();
  resetWantedCmaReactionRotation();
  try {
    return fn();
  } finally {
    resetCmaReactionPicks();
    forgetCmaReactionPickCache();
    resetWantedCmaReactionRotation();
  }
}

const REACTION_SEC = POKE_REACTION_MS / 1000;

describe('poke SFX answers the zone that was hit', () => {
  it('ships every zone clip on disk, for both genders', () => {
    for (const gender of GENDERS) {
      for (const zone of ZONES) {
        const rel = recordedPokeClip(gender, zone);
        expect(rel.startsWith('/voice-clips/'), `${gender} ${zone}`).toBe(true);
        expect(() => readFileSync(publicFile(rel)), `${gender} ${zone} → ${rel}`).not.toThrow();
      }
    }
  });

  it('uses distinct clips for distinct zones, so a tap is not answered generically', () => {
    // Female keeps soft-vs-hard contrast across zones.
    const female = RECORDED_POKE_ZONE.female;
    const pairs: [string, string][] = [
      ['torso', 'chest'],
      ['head', 'legs'],
      ['belly', 'butt'],
    ];
    for (const [a, b] of pairs) {
      expect(female[a], `female ${a} vs ${b}`).not.toBe(female[b]);
    }
    expect(pokeZoneClipPaths('female').length).toBeGreaterThan(4);
    // Male ship-set is a single keeper (CMA00318) after owner #1–23 deletes.
    expect(pokeZoneClipPaths('male')).toEqual([
      '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
    ]);
  });

  it('finishes inside the poke reaction window, so sound and body settle together', () => {
    for (const gender of GENDERS) {
      const table = RECORDED_POKE_ZONE[gender];
      for (const [zone, rel] of Object.entries(table)) {
        const sec = durationOf(rel);
        expect(
          sec,
          `${gender} ${zone} plays ${rel} for ${sec.toFixed(2)}s but the body finishes in ${REACTION_SEC.toFixed(2)}s`,
        ).toBeLessThanOrEqual(REACTION_SEC);
      }
    }
  });

  it('never answers a poke in a language the companion does not speak', () => {
    // The male table was all `ja/...`, so an English or Cantonese companion
    // yelped in Japanese on every poke. Only language-neutral pools remain.
    const NEUTRAL = ['/voice-clips/universal/', '/voice-clips/cma-reaction/', '/voice-clips/en/'];
    for (const gender of GENDERS) {
      for (const [zone, rel] of Object.entries(RECORDED_POKE_ZONE[gender])) {
        const neutral = NEUTRAL.some((prefix) => rel.startsWith(prefix));
        expect(neutral, `${gender} ${zone} → ${rel} is language-specific`).toBe(true);
      }
    }
  });

  it('never answers a punch with a laugh, a sigh, or a question', () => {
    // These three were the actual regressions:
    //   · male torso  played a LAUGH (1.72s) — the one sound that inverts
    //     the meaning of a hit
    //   · female butt played a SIGH (1.12s) — bored, not reacting
    //   · female side played a 2.06s question ("huh?") that outlived the body
    // Short conversational takes that Mon tuned deliberately (smile on the
    // arms, hehe on the head) are left alone — they are a beat long, not wrong.
    const NOT_A_PUNCH_REACTION = /\/(laugh|sigh|huh)\w*\.mp3$/;
    for (const gender of GENDERS) {
      for (const [zone, rel] of Object.entries(RECORDED_POKE_ZONE[gender])) {
        expect(NOT_A_PUNCH_REACTION.test(rel), `${gender} ${zone} → ${rel}`).toBe(false);
      }
    }
  });

  it('plays the same clip every time the same zone is poked', () => {
    for (const zone of ['head', 'chest', 'belly', 'torso', 'side', 'back'] as const) {
      const first = recordedPokeClip('female', zone);
      for (let i = 0; i < 8; i++) {
        expect(recordedPokeClip('female', zone), `female ${zone} tap ${i}`).toBe(first);
      }
    }
    // Owner 2026-12-05 (J-036): one body-poke voice, so head and belly agree.
    expect(recordedPokeClip('female', 'head')).toBe(recordedPokeClip('female', 'belly'));
    expect(recordedPokeClip('female', 'torso')).toBe(recordedPokeClip('female', 'chest'));
  });

  it('wraps soft-vs-hard female poke zones from the CMA ship-set', () => {
    // Owner #1–23 map, except head/arms, which moved off the deleted chip 13
    // (`smile`, CMA00354) to chip 2 (`oh`, CMA00480) on 2026-12-07.
    expect(RECORDED_POKE_ZONE.female.chest).toContain('CMA00351');
    expect(RECORDED_POKE_ZONE.female.breast).toBe(RECORDED_POKE_ZONE.female.chest);
    expect(RECORDED_POKE_ZONE.female.head).toContain('CMA00480');
    expect(RECORDED_POKE_ZONE.female.head).not.toContain('CMA00354');
    expect(RECORDED_POKE_ZONE.female.head).not.toBe(RECORDED_POKE_ZONE.female.chest);
    expect(RECORDED_POKE_ZONE.female.belly).toContain('CMA00363');
    // J-137: the old `ha` take (CMA00350, deleted chip #10) is gone from the
    // fallback too, so nothing in this table can play a pruned poke voice.
    expect(RECORDED_POKE_ZONE.female.torso).toContain('CMA00365');
    expect(RECORDED_POKE_ZONE.male.default).toContain('CMA00318');
    expect(RECORDED_POKE_ZONE.male.torso).toBe(RECORDED_POKE_ZONE.male.chest);
    // Runtime poke paths must come from the EmotionClipRow / CMA ship-set.
    for (const gender of GENDERS) {
      for (const rel of Object.values(RECORDED_POKE_ZONE[gender])) {
        expect(rel.startsWith('/voice-clips/cma-reaction/'), rel).toBe(true);
      }
    }
  });
});

describe('poke audio is warm before the first tap', () => {
  it('prefetches the zones a body tap actually lands on, for both genders', () => {
    for (const gender of GENDERS) {
      const paths = criticalChatAudioPaths('yue', gender);
      for (const zone of POKE_PREFETCH_ZONES) {
        const expected = RECORDED_POKE_ZONE[gender][zone]!;
        expect(paths, `${gender} ${zone}`).toContain(expected);
      }
      // A background warm must never enqueue the same URL twice.
      expect(new Set(paths).size).toBe(paths.length);
    }
  });
});

describe('poke recoil is the same gesture at every camera angle', () => {
  const CAMERA_RIGHTS = [
    { label: 'face-on', x: 1, z: 0 },
    { label: 'orbit 25', x: 0.906, z: 0.423 },
    { label: 'orbit 45', x: 0.707, z: -0.707 },
    { label: 'orbit 70', x: 0.342, z: 0.94 },
    { label: 'orbit 110', x: -0.342, z: 0.94 },
  ];

  /** Exactly what CompanionCanvas hands over on its lateral path (toward push). */
  function lateralFall(camRight: { x: number; z: number }, leanSide: number) {
    const n = Math.hypot(camRight.x, camRight.z);
    return { fallX: (camRight.x / n) * leanSide, fallZ: 0 };
  }

  /**
   * Character arm side for a screen lean when she faces the camera:
   * screen-left (−1) → character-right (+1). Under orbit the canvas uses
   * classifyPoke / screenArm; face-on tests use this flip.
   */
  const characterArmSide = pokeArmSideFromScreenPush;

  it('swings the near-side arm on the poked side, identically across the orbit', () => {
    const seen = new Map<string, { l: number; r: number }>();
    for (const cam of CAMERA_RIGHTS) {
      for (const leanSide of [1, -1] as const) {
        const { fallX, fallZ } = lateralFall(cam, leanSide);
        const armSide = characterArmSide(leanSide);
        const hit = pokeBodyReaction({
          t: 0.12,
          zone: 'side',
          fallX,
          fallZ,
          sideSign: armSide,
          softChest: false,
          twist: 0,
          direction: leanSide > 0 ? 'right' : 'left',
        });
        seen.set(`${cam.label}:${leanSide}`, { l: hit.lArmX, r: hit.rArmX });
      }
    }
    const rights = [...seen.entries()].filter(([k]) => k.endsWith(':1')).map(([, v]) => v);
    const lefts = [...seen.entries()].filter(([k]) => k.endsWith(':-1')).map(([, v]) => v);
    // One gesture per side, not one per orbit angle.
    for (const v of rights) expect(v).toEqual(rights[0]);
    for (const v of lefts) expect(v).toEqual(lefts[0]);
    // And the two sides are opposite swings of the same arm pair.
    expect(Math.sign(rights[0]!.l)).toBe(-Math.sign(lefts[0]!.l));
    expect(Math.sign(rights[0]!.r)).toBe(-Math.sign(lefts[0]!.r));
  });

  it('gives the poked side the full arm swing and the far arm the echo', () => {
    for (const cam of CAMERA_RIGHTS) {
      for (const leanSide of [1, -1] as const) {
        const { fallX, fallZ } = lateralFall(cam, leanSide);
        const armSide = characterArmSide(leanSide);
        const hit = pokeBodyReaction({
          t: 0.12, zone: 'side', fallX, fallZ, sideSign: armSide,
          softChest: false, twist: 0, direction: leanSide > 0 ? 'right' : 'left',
        });
        // Near arm = character arm on that screen side (screen-left → right arm).
        const near = armSide > 0 ? hit.rArmX : hit.lArmX;
        const far = armSide > 0 ? hit.lArmX : hit.rArmX;
        expect(Math.abs(near), cam.label).toBeGreaterThan(Math.abs(far));
      }
    }
  });

  it('ignores float noise in the forward component of a side tap', () => {
    const clean = pokeBodyReaction({
      t: 0.12, zone: 'side', fallX: 1, fallZ: 0, sideSign: 1,
      softChest: false, twist: 0, direction: 'right',
    });
    for (const noise of [1e-17, -1e-17, 1e-12, -1e-12]) {
      const noisy = pokeBodyReaction({
        t: 0.12, zone: 'side', fallX: 1, fallZ: noise, sideSign: 1,
        softChest: false, twist: 0, direction: 'right',
      });
      expect(noisy.lArmX, `fallZ=${noise}`).toBeCloseTo(clean.lArmX, 6);
      expect(noisy.rArmX, `fallZ=${noise}`).toBeCloseTo(clean.rArmX, 6);
    }
  });

  it('leaves a front or back poke driving the arms from its own axis', () => {
    const front = pokeBodyReaction({
      t: 0.12, zone: 'torso', fallX: 0, fallZ: -1, sideSign: 1,
      softChest: false, twist: 0, direction: 'front',
    });
    const back = pokeBodyReaction({
      t: 0.12, zone: 'torso', fallX: 0, fallZ: 1, sideSign: 1,
      softChest: false, twist: 0, direction: 'back',
    });
    // A front push swings the arms one way, a back push the other.
    expect(Math.sign(front.lArmX)).toBe(-Math.sign(back.lArmX));
    expect(Math.sign(front.rArmX)).toBe(-Math.sign(back.rArmX));
    // A front poke is symmetric: neither arm is singled out. (The right arm
    // carries a pre-existing 0.94 factor, so compare relative to the front.)
    expect(Math.abs(front.lArmX)).toBeCloseTo(Math.abs(front.rArmX) / 0.94, 1);
  });

  it('reaches the same recoil for a tap on either arm', () => {
    for (const zone of ['armL', 'armR'] as TalkZone[]) {
      const hit = pokeBodyReaction({
        t: 0.12, zone, fallX: 0, fallZ: -1, sideSign: zone === 'armR' ? 1 : -1,
        softChest: false, twist: 0, direction: 'front',
      });
      const struck = zone === 'armL' ? hit.lArmX : hit.rArmX;
      const other = zone === 'armL' ? hit.rArmX : hit.lArmX;
      expect(Math.abs(struck)).toBeGreaterThan(Math.abs(other));
    }
  });
});

describe('poke reaction clock', () => {
  afterEach(() => resetCmaReactionPicks());

  it('is one shared window the SFX budget is measured against', () => {
    expect(POKE_REACTION_MS).toBeGreaterThan(0);
    // The impulse is fully settled by the end of the window.
    const tail = pokeBodyReaction({
      t: 1, zone: 'torso', fallX: 0, fallZ: -1, sideSign: 1,
      softChest: false, twist: 0, direction: 'front',
    });
    expect(Math.abs(tail.spinePitch)).toBeLessThan(0.15);
  });

  it('answers chip 2 (`oh`) when no gallery pick exists', () => {
    const femaleOh = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'female')!;
    const maleOh = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'male')!;
    expect(withEmptyGallery(() => recordedPokeClip('female', 'chest'))).toContain(femaleOh.file);
    expect(withEmptyGallery(() => recordedPokeClip('male', 'chest'))).toContain(maleOh.file);
  });

  it('ChatPanel keeps poke off persisted chat history', () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const panel = readFileSync(path.join(here, '../components/ChatPanel.tsx'), 'utf8');
    const pokeBlock = panel.slice(
      panel.indexOf('const lastPokeRef = useRef(pokeCount)'),
      panel.indexOf('const lastHandRef = useRef(handHoldCount)'),
    );
    const page = readFileSync(path.join(here, '../app/chat/page.tsx'), 'utf8');
    expect(page).toContain('playPokeBurst');
    expect(pokeBlock).not.toContain('setHistory');
  });

  it('ChatPanel poke uses playPokeBurst only — no parallel chat utterance feed', () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const panel = readFileSync(path.join(here, '../components/ChatPanel.tsx'), 'utf8');
    const pokeBlock = panel.slice(
      panel.indexOf('const lastPokeRef = useRef(pokeCount)'),
      panel.indexOf('const lastHandRef = useRef(handHoldCount)'),
    );
    const page = readFileSync(path.join(here, '../app/chat/page.tsx'), 'utf8');
    expect(page).toContain('playPokeBurst');
    expect(pokeBlock).not.toContain('playPokeBurst');
    expect(pokeBlock).not.toContain('feedUtterance');
    expect(pokeBlock).not.toContain('notifySpeaking');
    expect(pokeBlock).not.toMatch(/\bspeak\s*\(/);
    expect(pokeBlock).not.toMatch(/\bsayLocal\s*\(/);
    expect(pokeBlock).not.toMatch(/pokeReactionLine|pokeSectionPlaceholderLine/);

    const voice = readFileSync(path.join(here, '../lib/voice.ts'), 'utf8');
    const burst = voice.slice(
      voice.indexOf('export function playPokeBurst'),
      voice.indexOf('export function playLaughBurst'),
    );
    expect(burst).toMatch(/\bspeak\s*\(/);
    // Spoken lines come from the hand-written bank, never from the personality
    // template (that path truncated to a bare body-part noun — the nonsense).
    expect(burst).toContain('pokeSpeechLine');
    expect(burst).not.toContain('profilePokeLine');
    expect(burst).toContain('playVoiceClip');

    const clip = readFileSync(path.join(here, '../lib/play-voice-clip.ts'), 'utf8');
    expect(clip).toContain('noteSpeechStarted');
    expect(clip).toContain('followAudioElement');
  });

  it('the canvas reads the shared window instead of hard-coding its own', () => {
    // The window lives in two files: poke-hit owns POKE_REACTION_MS (which the
    // SFX budget is measured against), and CompanionCanvas drives the recoil.
    // They were duplicated as a literal 1200, so editing one silently desynced
    // the other — which is how a 2.06s clip ended up playing over a 1.2s recoil.
    const here = path.dirname(fileURLToPath(import.meta.url));
    const canvas = readFileSync(path.join(here, '../components/CompanionCanvas.tsx'), 'utf8');
    expect(canvas).toContain('POKE_REACTION_MS');
    expect(canvas).toMatch(/const POKE_MS = POKE_REACTION_MS;/);
    // No stray literal window left behind.
    expect(canvas).not.toMatch(/const POKE_MS = \d+;/);
  });
});
