/**
 * The shared orientation contract the 3D camera reads. If this file's
 * behaviour changes, docs/SKY_CATALOGUE.md must say so.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SKY_ORIENTATION_DEFAULT,
  getSkyOrientation,
  getSkyOrientationServerSnapshot,
  resetSkyOrientation,
  setSkyOrientation,
  subscribeSkyOrientation,
} from '../lib/sky-orientation';
import { SKY_DEFAULT_VIEW, SKY_FOV_MAX, SKY_FOV_MIN } from '../lib/sky-view';

beforeEach(() => {
  resetSkyOrientation();
});

describe('sky orientation default', () => {
  it('starts looking up ~40 degrees, before anything has ever rendered', () => {
    expect(SKY_ORIENTATION_DEFAULT).toEqual({ az: SKY_DEFAULT_VIEW.az, alt: SKY_DEFAULT_VIEW.alt, fov: SKY_DEFAULT_VIEW.fov });
    expect(SKY_ORIENTATION_DEFAULT.alt).toBeGreaterThanOrEqual(35);
    expect(SKY_ORIENTATION_DEFAULT.alt).toBeLessThanOrEqual(45);
    expect(getSkyOrientation()).toEqual(SKY_ORIENTATION_DEFAULT);
    expect(getSkyOrientationServerSnapshot()).toEqual(SKY_ORIENTATION_DEFAULT);
  });

  it('is frozen so a consumer cannot mutate the shared value', () => {
    expect(Object.isFrozen(SKY_ORIENTATION_DEFAULT)).toBe(true);
  });
});

describe('sky orientation get / set', () => {
  it('merges a partial patch and keeps the rest', () => {
    const next = setSkyOrientation({ az: 200 });
    expect(next).toEqual({ az: 200, alt: SKY_ORIENTATION_DEFAULT.alt, fov: SKY_ORIENTATION_DEFAULT.fov });
    expect(getSkyOrientation()).toEqual(next);
  });

  it('clamps whatever a caller passes in', () => {
    expect(setSkyOrientation({ alt: 400 }).alt).toBe(90);
    expect(setSkyOrientation({ alt: -20 }).alt).toBe(0);
    expect(setSkyOrientation({ fov: 1 }).fov).toBe(SKY_FOV_MIN);
    expect(setSkyOrientation({ fov: 999 }).fov).toBe(SKY_FOV_MAX);
    expect(setSkyOrientation({ az: 370 }).az).toBeCloseTo(10, 9);
  });

  it('returns the current value without notifying when nothing changed', () => {
    const fn = vi.fn();
    const off = subscribeSkyOrientation(fn);
    setSkyOrientation({ az: 123 });
    fn.mockClear();
    setSkyOrientation({ az: 123 });
    expect(fn).not.toHaveBeenCalled();
    off();
  });
});

describe('sky orientation subscribe', () => {
  it('notifies every subscriber once per real change and can unsubscribe', () => {
    const a = vi.fn();
    const b = vi.fn();
    const offA = subscribeSkyOrientation(a);
    const offB = subscribeSkyOrientation(b);

    setSkyOrientation({ alt: 55 });
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
    expect(a.mock.calls[0]![0]).toEqual({ az: 180, alt: 55, fov: 95 });

    offA();
    setSkyOrientation({ fov: 60 });
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(2);
    offB();
  });

  it('survives a listener that throws', () => {
    const bad = vi.fn(() => {
      throw new Error('boom');
    });
    const good = vi.fn();
    const offBad = subscribeSkyOrientation(bad);
    const offGood = subscribeSkyOrientation(good);
    expect(() => setSkyOrientation({ alt: 60 })).not.toThrow();
    expect(good).toHaveBeenCalledTimes(1);
    offBad();
    offGood();
  });

  it('resets back to the default and tells subscribers', () => {
    setSkyOrientation({ az: 10, alt: 80, fov: 30 });
    const fn = vi.fn();
    const off = subscribeSkyOrientation(fn);
    expect(resetSkyOrientation()).toEqual(SKY_ORIENTATION_DEFAULT);
    expect(fn).toHaveBeenCalledWith(SKY_ORIENTATION_DEFAULT);
    off();
  });
});
