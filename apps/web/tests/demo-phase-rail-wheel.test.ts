/**
 * Owner report 2026-12-07 (PC): "the phase buttons at the chat room over the
 * text box, please allow PC mouse scroll to scroll them, Like the characters
 * cards".
 *
 * The demo phrase rail above the chat composer is a horizontal scroller with
 * pointer drag for touch, but a desktop mouse wheel did nothing over it (or
 * scrolled the page), so the later chips were unreachable from a PC. These
 * tests pin the shared `handleRowWheel` policy — the same one `HScrollRow`
 * applies inline to the card strips — and the rail's non-passive wiring.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { handleRowWheel } from '../lib/wheel-nav';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

/** A 1200px row inside a 600px viewport: scrollLeft runs 0..600. */
function row(scrollLeft = 200) {
  return { scrollLeft, scrollWidth: 1_200, clientWidth: 600, style: { scrollBehavior: '' } };
}

function wheel(event: Record<string, unknown> = {}) {
  return { preventDefault: vi.fn(), ...event };
}

describe('demo phase rail: vertical wheel scrolls the rail sideways', () => {
  it('deltaY > 0 moves scrollLeft right and consumes the notch', () => {
    const el = row(200);
    const event = wheel({ deltaY: 100, deltaMode: 0 });
    expect(handleRowWheel(el, event)).toBe(true);
    expect(el.scrollLeft).toBe(300);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
  });

  it('deltaY < 0 moves scrollLeft left and consumes the notch', () => {
    const el = row(200);
    const event = wheel({ deltaY: -100, deltaMode: 0 });
    expect(handleRowWheel(el, event)).toBe(true);
    expect(el.scrollLeft).toBe(100);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
  });

  it('normalises a Firefox line-mode notch (3 lines = 48px)', () => {
    const el = row(200);
    expect(handleRowWheel(el, wheel({ deltaY: 3, deltaMode: 1 }))).toBe(true);
    expect(el.scrollLeft).toBe(248);
  });

  it('never scrolls past either end', () => {
    const nearRight = row(580);
    expect(handleRowWheel(nearRight, wheel({ deltaY: 100 }))).toBe(true);
    expect(nearRight.scrollLeft).toBe(600);
    const nearLeft = row(20);
    expect(handleRowWheel(nearLeft, wheel({ deltaY: -100 }))).toBe(true);
    expect(nearLeft.scrollLeft).toBe(0);
  });
});

describe('demo phase rail: the page takes over at the ends', () => {
  it('at the right end a further deltaY > 0 does not preventDefault', () => {
    const el = row(600);
    const event = wheel({ deltaY: 100 });
    expect(handleRowWheel(el, event)).toBe(false);
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(el.scrollLeft).toBe(600);
  });

  it('at the left end a further deltaY < 0 does not preventDefault', () => {
    const el = row(0);
    const event = wheel({ deltaY: -100 });
    expect(handleRowWheel(el, event)).toBe(false);
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(el.scrollLeft).toBe(0);
  });

  it('still consumes a notch that points back into the rail from an end', () => {
    const el = row(600);
    const event = wheel({ deltaY: -100 });
    expect(handleRowWheel(el, event)).toBe(true);
    expect(el.scrollLeft).toBe(500);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
  });

  it('does not consume when the rail has nothing to scroll', () => {
    const el = { scrollLeft: 0, scrollWidth: 600, clientWidth: 600, style: { scrollBehavior: '' } };
    const event = wheel({ deltaY: 100 });
    expect(handleRowWheel(el, event)).toBe(false);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });
});

describe('demo phase rail: trackpad + pinch are left native', () => {
  it('a sideways deltaX gesture is untouched (momentum preserved)', () => {
    const el = row(200);
    const event = wheel({ deltaX: 100, deltaY: 0 });
    expect(handleRowWheel(el, event)).toBe(false);
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(el.scrollLeft).toBe(200);
  });

  it('ctrl+wheel pinch zoom is untouched', () => {
    const el = row(200);
    const event = wheel({ deltaY: 100, ctrlKey: true });
    expect(handleRowWheel(el, event)).toBe(false);
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(el.scrollLeft).toBe(200);
  });
});

describe('demo phase rail: wiring and a11y are unchanged', () => {
  const rail = read('components/DemoPhaseRail.tsx');

  it('listens with passive:false and removes the listener', () => {
    expect(rail).toContain('handleRowWheel');
    expect(rail).toContain("el.addEventListener('wheel', onWheel, { passive: false })");
    expect(rail).toContain("el.removeEventListener('wheel', onWheel)");
  });

  it('keeps touch swipe + pointer drag exactly as before', () => {
    expect(rail).toContain('touch-action:pan-x');
    expect(rail).toContain('-webkit-overflow-scrolling:touch');
    expect(rail).toContain('onPointerDown');
    expect(rail).toContain('onPointerMove');
    expect(rail).toContain('onPointerUp');
    expect(rail).toContain('setPointerCapture');
  });

  it('keeps the same roles, labels and test id', () => {
    expect(rail).toContain('data-testid="demo-phase-rail"');
    expect(rail).toContain('role="group"');
    expect(rail).toContain('role="list"');
    expect(rail).toContain('aria-label={RAIL_ARIA[L] ?? RAIL_ARIA.en}');
    expect(rail).toContain("aria-label={t(uiLang, 'scrollLeft')}");
    expect(rail).toContain("aria-label={t(uiLang, 'scrollRight')}");
    // No focus/keyboard change: the rail gained no tab stop of its own.
    expect(rail).not.toMatch(/ref=\{railRef\}[\s\S]{0,200}tabIndex/);
  });
});
