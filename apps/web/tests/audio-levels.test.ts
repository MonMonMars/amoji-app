// lib/audio-levels.ts — the single volume contract (Settings sliders, 20…100).
//
// Two things must never regress:
//   • a level stored before the sliders existed (20/40/60/80/100) reads back as
//     that same number, so nobody's saved level moves on upgrade;
//   • corrupt input — including 0 — falls back to DEFAULT_VOLUME (80) and never
//     to 0. A 0 fallback would silently mute the whole app on a bad parse.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_VOLUME,
  VOLUME_MAX,
  VOLUME_MIN,
  VOLUME_STEPS,
  clampVolume,
  isVolumeStep,
  readVolume,
  volumeLinear,
} from '../lib/audio-levels';

const PREFS_KEY = 'amoji.prefs.v1';
const KEYS = ['sfxVol', 'bgmVol', 'voiceVol'] as const;

let raw: string | null = null;
const g = globalThis as { localStorage?: Storage };

beforeEach(() => {
  raw = null;
  g.localStorage = {
    getItem: (k: string) => (k === PREFS_KEY ? raw : null),
    setItem: () => { /* read-only here */ },
    removeItem: () => { raw = null; },
    clear: () => { raw = null; },
    key: () => null,
    length: 0,
  } as Storage;
});

afterEach(() => {
  delete g.localStorage;
});

const store = (prefs: Record<string, unknown>): void => { raw = JSON.stringify(prefs); };

describe('range contract', () => {
  it('exposes 20…100 with 80 as the default', () => {
    expect(VOLUME_MIN).toBe(20);
    expect(VOLUME_MAX).toBe(100);
    expect(DEFAULT_VOLUME).toBe(80);
    expect(isVolumeStep(DEFAULT_VOLUME)).toBe(true);
  });

  it('isVolumeStep accepts every integer in range and nothing else', () => {
    for (let n = VOLUME_MIN; n <= VOLUME_MAX; n++) expect(isVolumeStep(n)).toBe(true);
    for (const n of [19, 0, -1, 101, 1000, 73.5, NaN, Infinity, '73', null, undefined, {}, [], true]) {
      expect(isVolumeStep(n), String(n)).toBe(false);
    }
  });
});

describe('legacy stored steps read back unchanged', () => {
  it('every pre-slider preset keeps its exact value on every key', () => {
    for (const step of VOLUME_STEPS) {
      for (const key of KEYS) {
        store({ [key]: step });
        expect(readVolume(key), `${key}=${step}`).toBe(step);
        expect(volumeLinear(key)).toBeCloseTo(step / 100, 10);
      }
    }
  });

  it('a bare legacy blob without the newer keys still resolves per key', () => {
    store({ sfxVol: 20, bgmVol: 60, voiceVol: 100 });
    expect(readVolume('sfxVol')).toBe(20);
    expect(readVolume('bgmVol')).toBe(60);
    expect(readVolume('voiceVol')).toBe(100);
  });
});

describe('the slider produces values between the old presets', () => {
  it('keeps any in-range integer exactly', () => {
    for (const n of [21, 33, 49, 73, 86, 99]) {
      store({ voiceVol: n, bgmVol: n, sfxVol: n });
      for (const key of KEYS) expect(readVolume(key), `${key}=${n}`).toBe(n);
    }
  });
});

describe('corrupt input falls back to 80, never to 0', () => {
  const CORRUPT: unknown[] = [
    0,
    -1,
    -80,
    7,
    19,
    101,
    1000,
    73.5,
    20.4,
    NaN,
    Infinity,
    -Infinity,
    'loud',
    '',
    null,
    true,
    {},
    [],
    [80],
  ];

  it('every corrupt value resolves to DEFAULT_VOLUME on every key', () => {
    for (const bad of CORRUPT) {
      for (const key of KEYS) {
        store({ [key]: bad });
        const got = readVolume(key);
        expect(got, `${key}=${JSON.stringify(bad) ?? String(bad)}`).toBe(DEFAULT_VOLUME);
        expect(got).not.toBe(0);
        expect(volumeLinear(key)).toBeCloseTo(0.8, 10);
      }
    }
  });

  it('missing key, missing blob, broken JSON and no localStorage all resolve to 80', () => {
    store({ character: 'a01-shino' });
    expect(readVolume('voiceVol')).toBe(80);
    raw = null;
    expect(readVolume('voiceVol')).toBe(80);
    raw = '{ not json';
    expect(readVolume('voiceVol')).toBe(80);
    raw = 'null';
    expect(readVolume('voiceVol')).toBe(80);
    raw = '"80"';
    expect(readVolume('voiceVol')).toBe(80);
    delete g.localStorage;
    expect(readVolume('voiceVol')).toBe(80);
    expect(readVolume('bgmVol')).toBe(80);
    expect(readVolume('sfxVol')).toBe(80);
  });
});

describe('clampVolume — slider input to a storable level', () => {
  it('clamps out-of-range numbers into the slider range', () => {
    expect(clampVolume(0)).toBe(VOLUME_MIN);
    expect(clampVolume(-40)).toBe(VOLUME_MIN);
    expect(clampVolume(19)).toBe(20);
    expect(clampVolume(101)).toBe(VOLUME_MAX);
    expect(clampVolume(9999)).toBe(VOLUME_MAX);
  });

  it('rounds fractional drags to whole percent', () => {
    expect(clampVolume(73.4)).toBe(73);
    expect(clampVolume(73.5)).toBe(74);
    expect(clampVolume(20.2)).toBe(20);
    expect(clampVolume(99.7)).toBe(100);
  });

  it('never returns 0 or NaN for junk', () => {
    for (const bad of [NaN, Infinity, -Infinity, null, undefined, '', 'loud', {}, []]) {
      expect(clampVolume(bad), String(bad)).toBe(DEFAULT_VOLUME);
    }
    expect(clampVolume('55')).toBe(55);
  });

  it('agrees with isVolumeStep — a clamped value is always storable', () => {
    for (const n of [-10, 0, 19.4, 20, 55.5, 100, 100.6, 500, NaN]) {
      const v = clampVolume(n);
      expect(isVolumeStep(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(VOLUME_MIN);
      expect(v).toBeLessThanOrEqual(VOLUME_MAX);
    }
  });
});
