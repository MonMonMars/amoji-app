/**
 * Drag / scroll limits. `dragView` and `zoomView` are the only places that
 * decide what a gesture may do, so they are tested directly instead of through
 * a DOM.
 */
import { describe, expect, it } from 'vitest';
import {
  SKY_ALT_MAX,
  SKY_ALT_MIN,
  SKY_DEFAULT_VIEW,
  SKY_FOV_MAX,
  SKY_FOV_MIN,
  clampAltitude,
  clampFov,
  clampView,
  degreesPerPixel,
  dragView,
  pinchView,
  wrapAzimuth,
  zoomView,
} from '../lib/sky-view';

const W = 390;
const H = 844;
const PER_PX = SKY_DEFAULT_VIEW.fov / W; // portrait: the short axis sets the scale

describe('clamps', () => {
  it('keeps the view inside the visible dome', () => {
    expect(clampAltitude(-30)).toBe(SKY_ALT_MIN);
    expect(clampAltitude(0)).toBe(SKY_ALT_MIN);
    expect(clampAltitude(45)).toBe(45);
    expect(clampAltitude(120)).toBe(SKY_ALT_MAX);
  });

  it('keeps the zoom between the configured limits', () => {
    expect(clampFov(1)).toBe(SKY_FOV_MIN);
    expect(clampFov(500)).toBe(SKY_FOV_MAX);
    expect(clampFov(80)).toBe(80);
  });

  it('wraps the azimuth instead of clamping it', () => {
    expect(wrapAzimuth(370)).toBeCloseTo(10, 9);
    expect(wrapAzimuth(-10)).toBeCloseTo(350, 9);
    expect(wrapAzimuth(720)).toBe(0);
  });

  it('replaces NaN input with the default, and pins infinities to a limit', () => {
    expect(clampView({ az: Number.NaN, alt: Number.NaN, fov: Number.NaN })).toEqual(SKY_DEFAULT_VIEW);
    expect(clampView({ az: 180, alt: Number.POSITIVE_INFINITY, fov: 95 }).alt).toBe(SKY_ALT_MAX);
    expect(clampView({ az: 180, alt: 40, fov: Number.POSITIVE_INFINITY }).fov).toBe(SKY_FOV_MAX);
    expect(clampView({ az: 180, alt: Number.NEGATIVE_INFINITY, fov: 95 }).alt).toBe(SKY_ALT_MIN);
  });

  it('measures degrees per pixel on the shorter axis', () => {
    expect(degreesPerPixel(90, 200, 400)).toBeCloseTo(0.45, 9);
    expect(degreesPerPixel(90, 0, 400)).toBe(0);
  });
});

describe('drag pans the sky', () => {
  it('moves nothing for a zero-length drag', () => {
    expect(dragView(SKY_DEFAULT_VIEW, 0, 0, W, H)).toEqual(SKY_DEFAULT_VIEW);
  });

  it('lets the stars follow the finger (view centre moves the other way)', () => {
    const right = dragView(SKY_DEFAULT_VIEW, 100, 0, W, H);
    expect(right.az).toBeCloseTo(SKY_DEFAULT_VIEW.az - 100 * PER_PX, 9);
    expect(right.alt).toBe(SKY_DEFAULT_VIEW.alt);

    const down = dragView(SKY_DEFAULT_VIEW, 0, 100, W, H);
    expect(down.alt).toBeCloseTo(SKY_DEFAULT_VIEW.alt + 100 * PER_PX, 9);
    expect(down.az).toBe(SKY_DEFAULT_VIEW.az);
  });

  it('never flips past the horizon, however hard the drag', () => {
    const down = dragView(SKY_DEFAULT_VIEW, 0, 100_000, W, H);
    expect(down.alt).toBe(SKY_ALT_MAX);
    const up = dragView(SKY_DEFAULT_VIEW, 0, -100_000, W, H);
    expect(up.alt).toBe(SKY_ALT_MIN);
    for (const dy of [-5000, -1000, -1, 0, 1, 1000, 5000]) {
      const v = dragView(SKY_DEFAULT_VIEW, 0, dy, W, H);
      expect(v.alt).toBeGreaterThanOrEqual(SKY_ALT_MIN);
      expect(v.alt).toBeLessThanOrEqual(SKY_ALT_MAX);
    }
  });

  it('wraps a long horizontal drag back into 0..360', () => {
    const v = dragView(SKY_DEFAULT_VIEW, -10_000, 0, W, H);
    expect(v.az).toBeGreaterThanOrEqual(0);
    expect(v.az).toBeLessThan(360);
    expect(v.az).toBeCloseTo((SKY_DEFAULT_VIEW.az + 10_000 * PER_PX) % 360, 6);
  });

  it('ignores a broken pointer delta instead of writing NaN into the view', () => {
    expect(dragView(SKY_DEFAULT_VIEW, Number.NaN, 10, W, H)).toEqual(SKY_DEFAULT_VIEW);
  });
});

describe('scroll zooms the field of view', () => {
  it('zooms in on wheel-up and out on wheel-down', () => {
    const inwards = zoomView(SKY_DEFAULT_VIEW, -100);
    expect(inwards.changed).toBe(true);
    expect(inwards.view.fov).toBeCloseTo(SKY_DEFAULT_VIEW.fov * Math.exp(-0.12), 9);
    const outwards = zoomView(SKY_DEFAULT_VIEW, 100);
    expect(outwards.changed).toBe(true);
    expect(outwards.view.fov).toBeGreaterThan(SKY_DEFAULT_VIEW.fov);
  });

  it('stops at the limits and reports that nothing changed (so the page may scroll)', () => {
    const tightest = { ...SKY_DEFAULT_VIEW, fov: SKY_FOV_MIN };
    expect(zoomView(tightest, -100)).toEqual({ view: tightest, changed: false });

    const widest = { ...SKY_DEFAULT_VIEW, fov: SKY_FOV_MAX };
    expect(zoomView(widest, 100)).toEqual({ view: widest, changed: false });

    // Still able to move away from a limit.
    expect(zoomView(widest, -100).changed).toBe(true);
    expect(zoomView(tightest, 100).changed).toBe(true);
  });

  it('never returns a FOV outside the limits, even with absurd deltas', () => {
    expect(zoomView(SKY_DEFAULT_VIEW, -1e9).view.fov).toBe(SKY_FOV_MIN);
    expect(zoomView(SKY_DEFAULT_VIEW, 1e9).view.fov).toBe(SKY_FOV_MAX);
    expect(zoomView(SKY_DEFAULT_VIEW, 0).changed).toBe(false);
  });

  it('maps a pinch spread onto the FOV ratio', () => {
    const pinched = pinchView({ ...SKY_DEFAULT_VIEW, fov: 100 }, 100, 200);
    expect(pinched.changed).toBe(true);
    expect(pinched.view.fov).toBeCloseTo(50, 9);
    expect(pinchView(SKY_DEFAULT_VIEW, 0, 100).changed).toBe(false);
  });
});
