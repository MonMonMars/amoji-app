/**
 * Owner report 2026-12-01 (PC, normal mouse with a middle wheel): "for the
 * cards selection, please allow PC scrolling on mouse to scroll the cards in
 * character selection and background and voice."
 *
 * On a desktop the wheel is vertical. The fans used to hand every vertical
 * notch to the page scroller, and HScrollRow had no wheel handler at all, so
 * only a trackpad swipe, shift+wheel or the chevrons ever moved a row.
 *
 * These tests pin the policy (lib/wheel-nav.ts) and the wiring that applies it
 * (ArcFan for character / background / language, HScrollRow for the strip
 * rows). Paging the board must still work at a row's ends — that is the
 * regression this file guards.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  createFanWheel,
  createWheelStepper,
  normalizeWheelDelta,
  rowWheelResult,
  WHEEL_STEP_COOLDOWN_MS,
  WHEEL_STEP_THRESHOLD_PX,
  wheelAxis,
  wheelDelta,
} from '../lib/wheel-nav';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

/** A Windows mouse notch: 100px, pixel deltaMode. */
const NOTCH = { deltaX: 0, deltaY: 100, deltaMode: 0 };

describe('wheel units and axis', () => {
  it('normalises lines and pages to CSS pixels', () => {
    expect(normalizeWheelDelta(100)).toBe(100);
    expect(normalizeWheelDelta(3, 1)).toBe(48);
    expect(normalizeWheelDelta(-3, 1)).toBe(-48);
    expect(normalizeWheelDelta(1, 2)).toBe(800);
  });

  it('reads vertical, horizontal and shift+wheel intent', () => {
    expect(wheelAxis({ deltaX: 0, deltaY: 100 })).toBe('vertical');
    expect(wheelAxis({ deltaX: 100, deltaY: 0 })).toBe('horizontal');
    expect(wheelAxis({ deltaX: 40, deltaY: 10 })).toBe('horizontal');
    expect(wheelAxis({ deltaX: 10, deltaY: 40 })).toBe('vertical');
    // Firefox sends shift+wheel on deltaY only.
    expect(wheelAxis({ deltaX: 0, deltaY: 100, shiftKey: true })).toBe('horizontal');
    expect(wheelAxis({})).toBe('none');
  });

  it('keeps the sign of the dominant axis', () => {
    expect(wheelDelta({ deltaY: 100 })).toBe(100);
    expect(wheelDelta({ deltaY: -100 })).toBe(-100);
    expect(wheelDelta({ deltaX: 100 })).toBe(100);
    expect(wheelDelta({ deltaY: 100, shiftKey: true })).toBe(100);
    expect(wheelDelta({ deltaY: -3, deltaMode: 1 })).toBe(-48);
  });
});

describe('one notch is one card (accumulation + cooldown)', () => {
  it('steps once for a single mouse notch and ignores the rest of the burst', () => {
    const stepper = createWheelStepper();
    expect(stepper.feed(NOTCH.deltaY, 1_000)).toBe(1);
    // The same physical notch can echo, and a spun wheel sends more notches.
    expect(stepper.feed(NOTCH.deltaY, 1_010)).toBe(0);
    expect(stepper.feed(NOTCH.deltaY, 1_050)).toBe(0);
    // After the cooldown one more notch is one more card.
    expect(stepper.feed(NOTCH.deltaY, 1_000 + WHEEL_STEP_COOLDOWN_MS + 1)).toBe(1);
  });

  it('accumulates small trackpad deltas up to the 48px threshold', () => {
    const stepper = createWheelStepper();
    expect(stepper.feed(24, 1_000)).toBe(0);
    expect(stepper.feed(23, 1_008)).toBe(0);
    expect(stepper.feed(2, 1_016)).toBe(1);
    expect(WHEEL_STEP_THRESHOLD_PX).toBe(48);
  });

  it('cannot fly through the cast on momentum (at most one card per cooldown)', () => {
    const stepper = createWheelStepper();
    const steppedAt: number[] = [];
    // A hard flick: a 24px delta every 16ms for 1.5s, then the tail stops.
    for (let ms = 0; ms < 1_500; ms += 16) {
      if (stepper.feed(24, 20_000 + ms) !== 0) steppedAt.push(ms);
    }
    expect(steppedAt.length).toBeGreaterThan(0);
    // The invariant is the gap, not the total: no two steps are closer than the
    // cooldown, so a momentum tail advances ~3.5 cards a second and never blurs
    // through the cast.
    for (let i = 1; i < steppedAt.length; i += 1) {
      expect(steppedAt[i]! - steppedAt[i - 1]!).toBeGreaterThanOrEqual(WHEEL_STEP_COOLDOWN_MS);
    }
    expect(steppedAt.length).toBeLessThanOrEqual(Math.floor(1_500 / WHEEL_STEP_COOLDOWN_MS) + 1);
  });

  it('a pause ends the burst, and reversing starts a fresh accumulation', () => {
    const stepper = createWheelStepper({ cooldownMs: 0 });
    expect(stepper.feed(30, 1_000)).toBe(0);
    // Reversal: the +30 does not combine with -30 into nothing.
    expect(stepper.feed(-30, 1_010)).toBe(0);
    expect(stepper.feed(-30, 1_020)).toBe(-1);
    // A long pause clears the half-step rather than carrying it.
    expect(stepper.feed(30, 5_000)).toBe(0);
    expect(stepper.feed(30, 5_010)).toBe(1);
  });
});

describe('fan: a plain vertical wheel steps the cards', () => {
  const fan = () => createFanWheel();

  it('wheel down selects the next card, wheel up the previous one', () => {
    const down = fan().decide({ ...NOTCH, index: 5, count: 10, now: 1_000 });
    expect(down).toEqual({ step: 1, consume: true });
    const up = fan().decide({ ...NOTCH, deltaY: -100, index: 5, count: 10, now: 1_000 });
    expect(up).toEqual({ step: -1, consume: true });
  });

  it('steps exactly one card per notch, never several', () => {
    const policy = fan();
    let index = 4;
    let now = 1_000;
    const steps: number[] = [];
    // Three notches but only 60ms apart: one card at most per 260ms.
    for (let notch = 0; notch < 3; notch += 1) {
      const decision = policy.decide({ ...NOTCH, index, count: 10, now });
      index += decision.step;
      if (decision.step !== 0) steps.push(index);
      now += 60;
    }
    expect(steps).toEqual([5]);
    // The fan still owns the burst, so the page does not scroll underneath it.
    expect(policy.decide({ ...NOTCH, index, count: 10, now: now + 10 }).consume).toBe(true);
  });

  it('hands the notch to the page at the first and last card', () => {
    const first = fan().decide({ ...NOTCH, deltaY: -100, index: 0, count: 10, now: 1_000 });
    expect(first).toEqual({ step: 0, consume: false });
    const last = fan().decide({ ...NOTCH, index: 9, count: 10, now: 1_000 });
    expect(last).toEqual({ step: 0, consume: false });
  });

  it('still steps at an end when the wheel points into the ring', () => {
    expect(fan().decide({ ...NOTCH, index: 0, count: 10, now: 1_000 })).toEqual({ step: 1, consume: true });
    expect(fan().decide({ ...NOTCH, deltaY: -100, index: 9, count: 10, now: 1_000 })).toEqual({
      step: -1,
      consume: true,
    });
  });

  it('a hand-off clears the cooldown so coming back is one notch, one card', () => {
    const policy = fan();
    expect(policy.decide({ ...NOTCH, index: 5, count: 10, now: 1_000 }).step).toBe(1);
    // Page scrolls at the ring's end…
    expect(policy.decide({ ...NOTCH, index: 9, count: 10, now: 1_010 })).toEqual({ step: 0, consume: false });
    // …then the very next notch back into the ring steps immediately.
    expect(policy.decide({ ...NOTCH, deltaY: -100, index: 9, count: 10, now: 1_020 }).step).toBe(-1);
  });

  it('keeps the sideways path: trackpad swipe and shift+wheel still step', () => {
    // Scrolling further right (deltaX > 0) reveals the next cards; a swipe that
    // pulls content back to the right is the previous card. This is exactly the
    // direction the pre-wheel fan used, so trackpad habits are unchanged.
    expect(fan().decide({ deltaX: 100, deltaY: 0, index: 5, count: 10, now: 1_000 })).toEqual({
      step: 1,
      consume: true,
    });
    expect(fan().decide({ deltaX: -100, deltaY: 0, index: 5, count: 10, now: 1_000 })).toEqual({
      step: -1,
      consume: true,
    });
    expect(
      fan().decide({ deltaX: 0, deltaY: -100, shiftKey: true, index: 5, count: 10, now: 1_000 }),
    ).toEqual({ step: -1, consume: true });
  });

  it('reads line-mode wheels (Firefox) as one notch', () => {
    expect(fan().decide({ deltaY: 3, deltaMode: 1, index: 5, count: 10, now: 1_000 })).toEqual({
      step: 1,
      consume: true,
    });
  });

  it('never steals pinch zoom', () => {
    expect(fan().decide({ ...NOTCH, ctrlKey: true, index: 5, count: 10, now: 1_000 })).toEqual({
      step: 0,
      consume: false,
    });
  });

  it('ignores a still wheel', () => {
    expect(fan().decide({ deltaX: 0, deltaY: 0, index: 5, count: 10, now: 1_000 })).toEqual({
      step: 0,
      consume: false,
    });
  });
});

describe('HScrollRow: a vertical wheel scrolls the strip sideways', () => {
  const box = { scrollLeft: 200, scrollWidth: 1_200, clientWidth: 600 };

  it('moves scrollLeft by the notch and consumes the gesture', () => {
    expect(rowWheelResult(box, 100)).toEqual({ left: 300, consumed: true });
    expect(rowWheelResult(box, -100)).toEqual({ left: 100, consumed: true });
  });

  it('stops at the strip ends instead of over-scrolling', () => {
    const nearRight = { scrollLeft: 580, scrollWidth: 1_200, clientWidth: 600 };
    expect(rowWheelResult(nearRight, 100)).toEqual({ left: 600, consumed: true });
  });

  it('hands the notch back to the page at either end', () => {
    const right = { scrollLeft: 600, scrollWidth: 1_200, clientWidth: 600 };
    expect(rowWheelResult(right, 100)).toEqual({ left: 600, consumed: false });
    const left = { scrollLeft: 0, scrollWidth: 1_200, clientWidth: 600 };
    expect(rowWheelResult(left, -100)).toEqual({ left: 0, consumed: false });
    // …but the row still takes a notch that points back into it.
    expect(rowWheelResult(right, -100)).toEqual({ left: 500, consumed: true });
  });

  it('does not consume when there is nothing to scroll', () => {
    expect(rowWheelResult({ scrollLeft: 0, scrollWidth: 600, clientWidth: 600 }, 100)).toEqual({
      left: 0,
      consumed: false,
    });
    expect(rowWheelResult(box, 0)).toEqual({ left: 200, consumed: false });
  });
});

describe('wiring: the rows consume only what they use', () => {
  const fan = read('components/ArcFan.tsx');
  const row = read('components/HScrollRow.tsx');

  it('ArcFan listens with passive:false and calls preventDefault after the hand-off', () => {
    expect(fan).toContain('createFanWheel');
    expect(fan).toContain("el.addEventListener('wheel', onWheel, { passive: false })");
    const block = fan.slice(fan.indexOf('const onWheel'), fan.indexOf("el.addEventListener('wheel'"));
    const handOff = block.indexOf('if (!decision.consume)');
    const prevent = block.indexOf('event.preventDefault()');
    expect(handOff).toBeGreaterThan(-1);
    expect(prevent).toBeGreaterThan(handOff);
    // The old blanket gate that handed EVERY vertical notch to the page (so a
    // mouse could never move the cards) must not come back. The fan takes the
    // notch while it can still step, and only the ring's ends fall through.
    expect(fan).not.toContain('verticalScrollParent');
    // Wheel still selects only; it must never greet.
    expect(block).toContain('onSelect(item.id)');
    expect(block).not.toContain('onConfirm');
  });

  it('HScrollRow maps the wheel onto scrollLeft and only then prevents the page', () => {
    expect(row).toContain('rowWheelResult');
    expect(row).toContain('wheelDelta(event)');
    expect(row).toContain('setScrollLeftInstant(el, result.left)');
    expect(row).toContain("el.addEventListener('wheel', onWheel, { passive: false })");
    const block = row.slice(row.indexOf('const onWheel'), row.indexOf("el.addEventListener('wheel'"));
    const guard = block.indexOf('if (!result.consumed) return');
    const prevent = block.indexOf('event.preventDefault()');
    expect(guard).toBeGreaterThan(-1);
    expect(prevent).toBeGreaterThan(guard);
  });

  it('HScrollRow leaves a sideways trackpad swipe to native momentum', () => {
    // The strip already scrolls natively on deltaX. Taking that gesture would
    // replace the browser's inertia with instant jumps, so only the vertical
    // notch (which the row used to ignore entirely) is handled here.
    const block = row.slice(row.indexOf('const onWheel'), row.indexOf("el.addEventListener('wheel'"));
    const axisGate = block.indexOf("wheelAxis(event) !== 'vertical'");
    const prevent = block.indexOf('event.preventDefault()');
    expect(axisGate).toBeGreaterThan(-1);
    expect(prevent).toBeGreaterThan(axisGate);
    // …and the gate really means "native": a horizontal event exits before the
    // row computes any scrollLeft at all.
    expect(wheelAxis({ deltaX: 100, deltaY: 0 })).toBe('horizontal');
    expect(wheelAxis({ deltaY: 100 })).toBe('vertical');
  });

  it('leaves keyboard arrows and a11y untouched', () => {
    expect(fan).toContain('go(indexRef.current - 1, { focus: true })');
    expect(fan).toContain('go(indexRef.current + 1, { focus: true })');
    expect(fan).toContain('aria-pressed={active}');
    expect(fan).toContain('role="group"');
    expect(row).toContain("event.key === 'ArrowLeft'");
    expect(row).toContain("event.key === 'ArrowRight'");
    expect(row).toContain('aria-label={ariaLabel}');
  });
});
