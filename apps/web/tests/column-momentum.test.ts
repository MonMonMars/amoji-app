/**
 * J-131 — the one long pose column must not stop dead on release.
 *
 * Owner asked for one scrollable list for the poses ("all buttons at the chat
 * room, all use one long scrollable list") and for it to scroll like a real
 * list. `lib/wheel-nav.ts` lands a notch and stops — right for a ten-chip poke
 * rail, wrong for a 146-row pose library. These tests pin the glide, the end
 * conditions, and the rule that a drag never selects a chip.
 *
 * This is NOT the cast board's momentum job (J-117): no shared code, no other
 * surface. It is the column that grew.
 */
import { describe, expect, it } from 'vitest';

import {
  applyWheelNotch,
  clampVelocity,
  COLUMN_MAX_VELOCITY,
  COLUMN_MIN_VELOCITY,
  COLUMN_MOMENTUM_DECAY,
  COLUMN_WHEEL_CARRY,
  gestureWasDrag,
  momentumFrame,
  TAP_SLOP_PX,
  velocityFromWheelDelta,
} from '../lib/column-momentum';

describe('J-131 — a wheel notch lands instantly, then glides', () => {
  it('lands the notch where the pointer expects', () => {
    const next = applyWheelNotch({ top: 100, velocity: 0, max: 4000 }, 120);
    expect(next.consumed).toBe(true);
    expect(next.top).toBe(220);
    expect(next.velocity).toBeGreaterThan(0);
  });

  it('carries velocity in the direction of the notch, capped', () => {
    expect(velocityFromWheelDelta(120)).toBeCloseTo(120 * COLUMN_WHEEL_CARRY, 10);
    expect(velocityFromWheelDelta(-120)).toBeCloseTo(-120 * COLUMN_WHEEL_CARRY, 10);
    expect(velocityFromWheelDelta(100_000)).toBe(COLUMN_MAX_VELOCITY);
    expect(velocityFromWheelDelta(-100_000)).toBe(-COLUMN_MAX_VELOCITY);
    expect(velocityFromWheelDelta(0)).toBe(0);
    expect(velocityFromWheelDelta(Number.NaN)).toBe(0);
  });

  it('hands the notch back to the page at either end', () => {
    // Already at the bottom, still scrolling down: not consumed, no glide.
    const atEnd = applyWheelNotch({ top: 1000, velocity: 0, max: 1000 }, 120);
    expect(atEnd.consumed).toBe(false);
    expect(atEnd.velocity).toBe(0);
    const atTop = applyWheelNotch({ top: 0, velocity: 0, max: 1000 }, -120);
    expect(atTop.consumed).toBe(false);
    // A column that cannot scroll at all never swallows the wheel.
    const fixed = applyWheelNotch({ top: 0, velocity: 0, max: 0 }, 120);
    expect(fixed.consumed).toBe(false);
  });

  it('does not glide when the notch lands exactly on an end', () => {
    const next = applyWheelNotch({ top: 950, velocity: 0, max: 1000 }, 400);
    expect(next.top).toBe(1000);
    expect(next.velocity).toBe(0);
  });
});

describe('J-131 — momentum decays to rest', () => {
  /** Total travel of a glide, frame by frame, until it stops. */
  function glideTravel(velocity: number, max = 100_000): { travel: number; frames: number } {
    let top = 0;
    let v = velocity;
    let frames = 0;
    for (let i = 0; i < 1000; i += 1) {
      const next = momentumFrame({ top, velocity: v, max }, 16);
      top = next.top;
      v = next.velocity;
      frames += 1;
      if (next.stopped) break;
    }
    return { travel: top, frames };
  }

  it('always comes to rest instead of creeping forever', () => {
    const { frames } = glideTravel(COLUMN_MAX_VELOCITY);
    expect(frames).toBeLessThan(600);
    expect(frames).toBeGreaterThan(5);
  });

  it('slows every frame and stops below the floor', () => {
    let state = { top: 0, velocity: COLUMN_MAX_VELOCITY, max: 100_000 };
    let previous = state.velocity;
    for (let i = 0; i < 50; i += 1) {
      const next = momentumFrame(state, 16);
      expect(Math.abs(next.velocity)).toBeLessThanOrEqual(Math.abs(previous));
      previous = next.velocity;
      state = { top: next.top, velocity: next.velocity, max: 100_000 };
      if (next.stopped) break;
    }
    let last = state.velocity;
    let stopped = false;
    for (let i = 0; i < 600; i += 1) {
      const next = momentumFrame({ top: state.top, velocity: last, max: 100_000 }, 16);
      state = { top: next.top, velocity: next.velocity, max: 100_000 };
      last = next.velocity;
      if (next.stopped) {
        stopped = true;
        break;
      }
    }
    expect(stopped).toBe(true);
    expect(last).toBe(0);
  });

  it('travels about v/k — a notch carries a beat, never a screen', () => {
    const { travel } = glideTravel(COLUMN_MAX_VELOCITY);
    // Continuous approximation of the exponential tail.
    const expected = COLUMN_MAX_VELOCITY / COLUMN_MOMENTUM_DECAY;
    expect(travel).toBeGreaterThan(expected * 0.5);
    expect(travel).toBeLessThan(expected * 1.2);
  });

  it('stops at the ends instead of overshooting the list', () => {
    const next = momentumFrame({ top: 990, velocity: 1.5, max: 1000 }, 16);
    expect(next.top).toBe(1000);
    expect(next.velocity).toBe(0);
    expect(next.stopped).toBe(true);
    const top = momentumFrame({ top: 4, velocity: -1.5, max: 1000 }, 16);
    expect(top.top).toBe(0);
    expect(top.stopped).toBe(true);
  });

  it('ignores a nonsense frame time', () => {
    const next = momentumFrame({ top: 10, velocity: 1, max: 1000 }, 0);
    expect(next.stopped).toBe(true);
    expect(next.top).toBe(10);
    const nan = momentumFrame({ top: 10, velocity: 1, max: 1000 }, Number.NaN);
    expect(nan.top).toBe(10);
    // A 5-second stall in a background tab must not teleport the list.
    const stall = momentumFrame({ top: 0, velocity: COLUMN_MAX_VELOCITY, max: 10_000 }, 5_000);
    expect(stall.top).toBeLessThanOrEqual(COLUMN_MAX_VELOCITY * 50 + 0.001);
  });

  it('clampVelocity is finite-safe', () => {
    expect(clampVelocity(Number.NaN)).toBe(0);
    expect(clampVelocity(Number.POSITIVE_INFINITY)).toBe(COLUMN_MAX_VELOCITY);
    expect(clampVelocity(-Number.POSITIVE_INFINITY)).toBe(-COLUMN_MAX_VELOCITY);
    expect(COLUMN_MIN_VELOCITY).toBeGreaterThan(0);
    expect(COLUMN_MIN_VELOCITY).toBeLessThan(COLUMN_MAX_VELOCITY);
  });
});

describe('J-131 — tap selects, drag scrolls', () => {
  it('treats a small wobble as a tap and a real move as a scroll', () => {
    expect(TAP_SLOP_PX).toBe(8);
    expect(gestureWasDrag(0, 0)).toBe(false);
    expect(gestureWasDrag(5, 5)).toBe(false);
    expect(gestureWasDrag(8, 0)).toBe(false);
    expect(gestureWasDrag(9, 0)).toBe(true);
    expect(gestureWasDrag(0, -30)).toBe(true);
    expect(gestureWasDrag(-40, 12)).toBe(true);
    expect(gestureWasDrag(Number.NaN, 0)).toBe(false);
  });
});
