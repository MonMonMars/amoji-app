'use client';
// Mouse-wheel input policy for the card rows (owner 2026-12-01: "allow PC
// scrolling on mouse to scroll the cards in character selection and
// background and voice. the middle scrolling on mouse to scroll the cards").
//
// On a desktop mouse the wheel is vertical, and both card surfaces used to
// ignore it: the overlapping fans (character / background / language) handed
// every vertical notch to the page scroller, and HScrollRow had no wheel
// handler at all, so a row only moved by chevron click.
//
// Policy:
//  * A notch belongs to the row while the row can still move that way. At the
//    first/last card (or the row's left/right end) it belongs to the page
//    again, so the board keeps scrolling — the row never traps the wheel.
//  * Fan steps accumulate and are rate-limited: one mouse notch is one card,
//    and a trackpad momentum tail cannot fly through the whole cast.
//  * Deltas are normalised to CSS pixels — browsers report wheel deltas in
//    pixels (deltaMode 0), lines (1) or pages (2) depending on the device.

/** Wheel travel that counts as one card step. */
export const WHEEL_STEP_THRESHOLD_PX = 48;
/** Minimum gap between two card steps (one notch = one card, no skipping). */
export const WHEEL_STEP_COOLDOWN_MS = 260;
/** Pause that ends a burst, so the next gesture starts accumulating from 0. */
export const WHEEL_GESTURE_IDLE_MS = 200;
/** Firefox reports wheel deltas in lines; 3 lines is one Windows notch. */
const WHEEL_LINE_PX = 16;
/** deltaMode 2 is "pages"; only very old devices send it. */
const WHEEL_PAGE_PX = 800;

export type WheelAxis = 'horizontal' | 'vertical' | 'none';

/** The fields of a WheelEvent this policy reads (a plain object works too). */
export type WheelLike = {
  deltaX?: number;
  deltaY?: number;
  deltaMode?: number;
  shiftKey?: boolean;
  ctrlKey?: boolean;
};

/** One wheel delta in CSS pixels, whatever unit the device reported. */
export function normalizeWheelDelta(delta: number, deltaMode = 0): number {
  if (!Number.isFinite(delta)) return 0;
  if (deltaMode === 1) return delta * WHEEL_LINE_PX;
  if (deltaMode === 2) return delta * WHEEL_PAGE_PX;
  return delta;
}

/**
 * Which way a wheel event intends to move. A trackpad sideways swipe (and
 * Chrome's shift+wheel) arrives on deltaX; Firefox sends shift+wheel on
 * deltaY, so shift counts as sideways too. Without shift this is exactly the
 * old fan rule: |deltaX| > |deltaY| is horizontal.
 */
export function wheelAxis(event: WheelLike): WheelAxis {
  const dx = event.deltaX ?? 0;
  const dy = event.deltaY ?? 0;
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return 'none';
  if (dx === 0 && dy === 0) return 'none';
  if (Math.abs(dx) > Math.abs(dy)) return 'horizontal';
  if (event.shiftKey && dy !== 0) return 'horizontal';
  return 'vertical';
}

/** Signed, pixel-normalised wheel delta along the event's dominant axis. */
export function wheelDelta(event: WheelLike): number {
  const dx = event.deltaX ?? 0;
  const dy = event.deltaY ?? 0;
  const axis = wheelAxis(event);
  if (axis === 'none') return 0;
  // Shift+wheel on Firefox: deltaX stays 0 and deltaY carries the sideways
  // intent, so the horizontal magnitude is whichever axis actually moved.
  const raw = axis === 'horizontal' ? (Math.abs(dx) >= Math.abs(dy) ? dx : dy) : dy;
  return normalizeWheelDelta(raw, event.deltaMode ?? 0);
}

export type WheelStep = -1 | 0 | 1;

export type WheelStepper = {
  /** Feed one normalised delta; -1/+1 is a step, 0 is accumulation/cooldown. */
  feed(delta: number, now: number): WheelStep;
  reset(): void;
};

/**
 * Turns a stream of wheel deltas into discrete steps.
 *
 * One 100px mouse notch clears the 48px threshold immediately and steps once.
 * For the cooldown that follows, deltas are dropped rather than queued, so a
 * fast flick or trackpad momentum cannot skip cards: at most one card per
 * 260ms, i.e. under four cards a second no matter how hard the wheel is spun.
 */
export function createWheelStepper({
  threshold = WHEEL_STEP_THRESHOLD_PX,
  cooldownMs = WHEEL_STEP_COOLDOWN_MS,
  idleMs = WHEEL_GESTURE_IDLE_MS,
}: { threshold?: number; cooldownMs?: number; idleMs?: number } = {}): WheelStepper {
  let accumulated = 0;
  let lastAt = Number.NEGATIVE_INFINITY;
  let coolingUntil = Number.NEGATIVE_INFINITY;

  return {
    feed(delta, now) {
      if (!Number.isFinite(delta) || delta === 0) return 0;
      // A pause ends the burst: the next gesture starts from zero.
      if (now - lastAt > idleMs) accumulated = 0;
      lastAt = now;
      if (now < coolingUntil) {
        accumulated = 0;
        return 0;
      }
      // Reversing direction mid-gesture starts a fresh accumulation.
      if (accumulated !== 0 && Math.sign(accumulated) !== Math.sign(delta)) accumulated = 0;
      accumulated += delta;
      if (Math.abs(accumulated) < threshold) return 0;
      const step: WheelStep = accumulated > 0 ? 1 : -1;
      accumulated = 0;
      coolingUntil = now + cooldownMs;
      return step;
    },
    reset() {
      accumulated = 0;
      lastAt = Number.NEGATIVE_INFINITY;
      coolingUntil = Number.NEGATIVE_INFINITY;
    },
  };
}

export type FanWheelInput = WheelLike & {
  /** Index of the selected card in the fan. */
  index: number;
  /** Number of cards in the fan. */
  count: number;
  now: number;
};

export type FanWheelDecision = {
  /** Card step to apply: -1 previous, +1 next, 0 nothing (accumulating). */
  step: WheelStep;
  /**
   * True when the fan owns this notch and the caller must preventDefault() so
   * the page does not scroll as well. False means the notch belongs to the
   * page: leave the event untouched.
   */
  consume: boolean;
};

export type FanWheel = {
  decide(input: FanWheelInput): FanWheelDecision;
  reset(): void;
};

/**
 * ArcFan's wheel policy. A plain vertical wheel steps the ring exactly the way
 * a sideways trackpad swipe always has; at the first/last card the notch is
 * handed back to the page so the board still scrolls.
 */
export function createFanWheel(options?: {
  threshold?: number;
  cooldownMs?: number;
  idleMs?: number;
}): FanWheel {
  const stepper = createWheelStepper(options);
  return {
    decide(input) {
      // Ctrl+wheel is pinch zoom, never a card step.
      if (input.ctrlKey) return { step: 0, consume: false };
      const delta = wheelDelta(input);
      if (delta === 0) return { step: 0, consume: false };
      const next = input.index + (delta > 0 ? 1 : -1);
      if (next < 0 || next >= input.count) {
        // Ring end (first card + wheel up, last card + wheel down): the page
        // takes this notch — never preventDefault here.
        stepper.reset();
        return { step: 0, consume: false };
      }
      return { step: stepper.feed(delta, input.now), consume: true };
    },
    reset() {
      stepper.reset();
    },
  };
}

export type RowBox = {
  scrollLeft: number;
  scrollWidth: number;
  clientWidth: number;
};

/**
 * Where a wheel notch should move a horizontal row, and whether the row can
 * still take it. `consumed: false` at either end means the notch belongs to
 * the page again, so the page keeps scrolling.
 */
export function rowWheelResult(box: RowBox, delta: number): { left: number; consumed: boolean } {
  const max = Math.max(0, box.scrollWidth - box.clientWidth);
  if (max <= 0 || !Number.isFinite(delta) || delta === 0) {
    return { left: box.scrollLeft, consumed: false };
  }
  const left = Math.min(max, Math.max(0, box.scrollLeft + delta));
  // A sub-half-pixel move means the row is already at that end.
  return { left, consumed: Math.abs(left - box.scrollLeft) >= 0.5 };
}

/** The scroll box a row wheel handler needs, plus the smooth-scroll style it toggles. */
export type RowWheelTarget = RowBox & {
  style: { scrollBehavior: string };
};

/**
 * Move a horizontal row instantly. The row uses CSS `scroll-behavior: smooth`
 * for its chevrons, but a wheel notch must land where the fingers expect it —
 * reading `scrollLeft` mid-animation would also make consecutive notches
 * under-advance.
 */
export function setScrollLeftInstant(el: RowWheelTarget, left: number) {
  const previous = el.style.scrollBehavior;
  el.style.scrollBehavior = 'auto';
  el.scrollLeft = left;
  el.style.scrollBehavior = previous;
}

/**
 * Apply the row wheel policy to one event: a plain vertical notch moves the
 * row sideways and is consumed; a sideways trackpad swipe, pinch zoom, or a
 * notch the row cannot use is left to the browser.
 *
 * Returns true only when the event was consumed (and `preventDefault` called),
 * so the page scrolls again the moment the row reaches either end.
 *
 * This is the same policy `HScrollRow` wires inline for the card strips; the
 * demo phrase rail above the chat composer uses it through this helper so a
 * PC mouse can reach the later chips too (owner 2026-12-07).
 */
export function handleRowWheel(
  el: RowWheelTarget,
  event: WheelLike & { preventDefault(): void },
): boolean {
  if (event.ctrlKey) return false; // pinch zoom is not a scroll
  if (wheelAxis(event) !== 'vertical') return false; // native trackpad momentum stays
  const result = rowWheelResult(el, wheelDelta(event));
  if (!result.consumed) return false; // at an end: the page keeps scrolling
  event.preventDefault();
  setScrollLeftInstant(el, result.left);
  return true;
}

// ─── Vertical siblings (chat rails, owner 2026-12-07) ────────────────────────
//
// Owner: "just simply show them all at the left and I scroll up down to select
// … same to the voice in the right side". The left idle rail and the right poke
// rail are tall columns with a hidden scrollbar; on a desktop a wheel notch went
// to the page instead of the column. This is the SAME policy as the rows, only
// on the vertical axis — one shared implementation, not a second opinion.

export type ColumnBox = {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
};

/**
 * Where a wheel notch should move a vertical column, and whether the column can
 * still take it. `consumed: false` at either end means this handler does not
 * `preventDefault`, so the browser's own chaining rules decide what happens next
 * — the column is never trapped by our code.
 */
export function columnWheelResult(
  box: ColumnBox,
  delta: number,
): { top: number; consumed: boolean } {
  const max = Math.max(0, box.scrollHeight - box.clientHeight);
  if (max <= 0 || !Number.isFinite(delta) || delta === 0) {
    return { top: box.scrollTop, consumed: false };
  }
  const top = Math.min(max, Math.max(0, box.scrollTop + delta));
  // A sub-half-pixel move means the column is already at that end.
  return { top, consumed: Math.abs(top - box.scrollTop) >= 0.5 };
}

/** The scroll box a column wheel handler needs, plus the style it toggles. */
export type ColumnWheelTarget = ColumnBox & {
  style: { scrollBehavior: string };
};

/** Move a vertical column instantly — a notch must land where the finger expects. */
export function setScrollTopInstant(el: ColumnWheelTarget, top: number) {
  const previous = el.style.scrollBehavior;
  el.style.scrollBehavior = 'auto';
  el.scrollTop = top;
  el.style.scrollBehavior = previous;
}

/**
 * Apply the column wheel policy to one event. A plain vertical notch scrolls
 * the column and is consumed; at either end it is left to the browser (the
 * columns keep the shipped `overscroll-contain`, so chaining stays native and
 * the page never rubber-bands from a rail). A sideways trackpad swipe and pinch
 * zoom are always native.
 *
 * Returns true only when the event was consumed (and `preventDefault` called).
 */
export function handleColumnWheel(
  el: ColumnWheelTarget,
  event: WheelLike & { preventDefault(): void },
): boolean {
  if (event.ctrlKey) return false; // pinch zoom is not a scroll
  if (wheelAxis(event) !== 'vertical') return false; // sideways stays native
  const result = columnWheelResult(el, wheelDelta(event));
  if (!result.consumed) return false; // at an end: the page keeps scrolling
  event.preventDefault();
  setScrollTopInstant(el, result.top);
  return true;
}
