import { describe, expect, it } from 'vitest';
import {
  PHONE_CLIP_SLOTS,
  PHONE_MAX_PIXEL_RATIO,
  clipLoadSlots,
  deviceProfileFrom,
  isPhoneClass,
  readDeviceProfile,
  stageAntialias,
  stagePixelRatio,
} from '../lib/render-budget';

// Owner 2026-12-08: iPhone Safari loses the character; PC is perfect. The cap
// must apply to a real phone and must NOT change a single desktop value.

const iPhone = deviceProfileFrom({
  devicePixelRatio: 3,
  coarsePointer: true,
  maxTouchPoints: 5,
  screenWidth: 390,
  screenHeight: 844,
});

const iPad = deviceProfileFrom({
  devicePixelRatio: 2,
  coarsePointer: true,
  maxTouchPoints: 5,
  screenWidth: 1024,
  screenHeight: 1366,
});

// Windows laptop with a touchscreen, 200% scaling, mouse/trackpad attached:
// the PRIMARY pointer is fine, which is what a desktop reports.
const pcTouchLaptop = deviceProfileFrom({
  devicePixelRatio: 2,
  coarsePointer: false,
  maxTouchPoints: 10,
  screenWidth: 1440,
  screenHeight: 960,
});

const pcRetina = deviceProfileFrom({
  devicePixelRatio: 2,
  coarsePointer: false,
  maxTouchPoints: 0,
  screenWidth: 1512,
  screenHeight: 982,
});

const pcPlain = deviceProfileFrom({
  devicePixelRatio: 1,
  coarsePointer: false,
  maxTouchPoints: 0,
  screenWidth: 1920,
  screenHeight: 1080,
});

describe('phone-class detection', () => {
  it('treats a 3x touch phone and a 2x touch tablet as phone-class', () => {
    expect(isPhoneClass(iPhone)).toBe(true);
    expect(isPhoneClass(iPad)).toBe(true);
  });

  it('never treats a mouse-driven PC as phone-class', () => {
    expect(isPhoneClass(pcRetina)).toBe(false);
    expect(isPhoneClass(pcPlain)).toBe(false);
    expect(isPhoneClass(pcTouchLaptop)).toBe(false);
  });

  it('requires a real touch surface, not just a coarse pointer', () => {
    const noTouch = deviceProfileFrom({ devicePixelRatio: 3, coarsePointer: true, maxTouchPoints: 0 });
    expect(isPhoneClass(noTouch)).toBe(false);
  });

  it('does not cap a 1x device even with touch', () => {
    const cheapPhone = deviceProfileFrom({ devicePixelRatio: 1, coarsePointer: true, maxTouchPoints: 5 });
    expect(isPhoneClass(cheapPhone)).toBe(false);
  });
});

describe('stagePixelRatio', () => {
  it('caps the 3x iPhone at the phone ratio (9x -> ~2.25x the 1x buffer area)', () => {
    expect(stagePixelRatio(iPhone)).toBe(PHONE_MAX_PIXEL_RATIO);
    // 3.0 -> 1.5 is 4x fewer pixels, not an arbitrary shave.
    expect((3 / stagePixelRatio(iPhone)) ** 2).toBe(4);
  });

  it('caps a 2x tablet at the same ratio', () => {
    expect(stagePixelRatio(iPad)).toBe(PHONE_MAX_PIXEL_RATIO);
  });

  it('returns the reported DPR on every desktop profile, unchanged', () => {
    expect(stagePixelRatio(pcRetina)).toBe(2);
    expect(stagePixelRatio(pcPlain)).toBe(1);
    expect(stagePixelRatio(pcTouchLaptop)).toBe(2);
  });

  it('falls back to 1 when the browser reports no ratio', () => {
    expect(stagePixelRatio(deviceProfileFrom({}))).toBe(1);
  });
});

describe('stageAntialias', () => {
  it('turns MSAA off on phones and keeps it on for desktops', () => {
    expect(stageAntialias(iPhone)).toBe(false);
    expect(stageAntialias(iPad)).toBe(false);
    expect(stageAntialias(pcRetina)).toBe(true);
    expect(stageAntialias(pcPlain)).toBe(true);
    expect(stageAntialias(pcTouchLaptop)).toBe(true);
  });
});

describe('clipLoadSlots', () => {
  it('bounds the phone fan-out', () => {
    expect(clipLoadSlots(iPhone)).toBe(PHONE_CLIP_SLOTS);
    expect(clipLoadSlots(iPad)).toBe(PHONE_CLIP_SLOTS);
  });

  it('keeps the desktop fan-out unbounded (byte-identical to before)', () => {
    expect(clipLoadSlots(pcRetina)).toBe(Number.POSITIVE_INFINITY);
    expect(clipLoadSlots(pcPlain)).toBe(Number.POSITIVE_INFINITY);
  });
});

describe('readDeviceProfile', () => {
  it('reads a live window without throwing', () => {
    const profile = readDeviceProfile();
    expect(profile.devicePixelRatio).toBeGreaterThan(0);
    expect(typeof profile.coarsePointer).toBe('boolean');
  });

  it('returns a 1x desktop profile when there is no window (SSR)', () => {
    expect(readDeviceProfile(undefined)).toEqual({
      devicePixelRatio: 1,
      coarsePointer: false,
      maxTouchPoints: 0,
      screenMinCssPx: 0,
    });
  });

  it('records the smallest screen dimension from the numbers it was given', () => {
    expect(iPhone.screenMinCssPx).toBe(390);
    expect(deviceProfileFrom({ screenWidth: 0, screenHeight: 720 }).screenMinCssPx).toBe(720);
  });
});
