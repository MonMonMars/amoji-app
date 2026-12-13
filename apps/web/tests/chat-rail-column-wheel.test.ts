/**
 * Owner 2026-12-07 (Part B): the left idle and right poke rails are tall
 * columns with a hidden scrollbar. A PC wheel notch used to fall through to the
 * page, so the later chips were unreachable with a mouse.
 *
 * These tests pin the vertical sibling of the row policy — `columnWheelResult`
 * and `handleColumnWheel` — which is the SAME `wheelAxis` / `wheelDelta` code
 * the horizontal rows use. No second opinion on wheel intent.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { columnWheelResult, handleColumnWheel } from '../lib/wheel-nav';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

/** A 1200px column inside a 400px band: scrollTop runs 0..800. */
function column(scrollTop = 200) {
  return { scrollTop, scrollHeight: 1_200, clientHeight: 400, style: { scrollBehavior: '' } };
}

function wheel(event: Record<string, unknown> = {}) {
  return { preventDefault: vi.fn(), ...event };
}

describe('chat rail columns: vertical wheel scrolls them', () => {
  it('deltaY > 0 moves scrollTop down and consumes the notch', () => {
    const el = column(200);
    const event = wheel({ deltaY: 100, deltaMode: 0 });
    expect(handleColumnWheel(el, event)).toBe(true);
    expect(el.scrollTop).toBe(300);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    // Instant, so the next notch is not read mid-animation.
    expect(el.style.scrollBehavior).toBe('');
  });

  it('deltaY < 0 moves scrollTop up and consumes the notch', () => {
    const el = column(200);
    const event = wheel({ deltaY: -100, deltaMode: 0 });
    expect(handleColumnWheel(el, event)).toBe(true);
    expect(el.scrollTop).toBe(100);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
  });

  it('normalises a Firefox line-mode notch (3 lines = 48px)', () => {
    const el = column(200);
    expect(handleColumnWheel(el, wheel({ deltaY: 3, deltaMode: 1 }))).toBe(true);
    expect(el.scrollTop).toBe(248);
  });

  it('never scrolls past either end', () => {
    const nearBottom = column(780);
    expect(handleColumnWheel(nearBottom, wheel({ deltaY: 100 }))).toBe(true);
    expect(nearBottom.scrollTop).toBe(800);
    const nearTop = column(20);
    expect(handleColumnWheel(nearTop, wheel({ deltaY: -100 }))).toBe(true);
    expect(nearTop.scrollTop).toBe(0);
  });

  it('at either end the notch is NOT consumed, leaving it to the browser', () => {
    const bottom = column(800);
    const e1 = wheel({ deltaY: 100 });
    expect(handleColumnWheel(bottom, e1)).toBe(false);
    expect(e1.preventDefault).not.toHaveBeenCalled();

    const top = column(0);
    const e2 = wheel({ deltaY: -100 });
    expect(handleColumnWheel(top, e2)).toBe(false);
    expect(e2.preventDefault).not.toHaveBeenCalled();

    // The opposite direction at an end is still a real move.
    expect(handleColumnWheel(bottom, wheel({ deltaY: -100 }))).toBe(true);
    expect(handleColumnWheel(top, wheel({ deltaY: 100 }))).toBe(true);
  });

  it('leaves a sideways trackpad swipe, pinch zoom and a non-overflowing column native', () => {
    const el = column(200);
    expect(handleColumnWheel(el, wheel({ deltaX: 100 }))).toBe(false);
    expect(handleColumnWheel(el, wheel({ deltaY: 100, ctrlKey: true }))).toBe(false);
    const short = { scrollTop: 0, scrollHeight: 300, clientHeight: 400, style: { scrollBehavior: '' } };
    expect(handleColumnWheel(short, wheel({ deltaY: 100 }))).toBe(false);
    expect(el.scrollTop).toBe(200);
  });

  it('reports the clamped target without side effects', () => {
    expect(columnWheelResult(column(0), -50)).toEqual({ top: 0, consumed: false });
    expect(columnWheelResult(column(790), 50)).toEqual({ top: 800, consumed: true });
    expect(columnWheelResult(column(200), 0).consumed).toBe(false);
  });

  it('both chat columns are bound non-passively to the shared wheel rules', () => {
    const src = read('components/ChatIdlePokeRails.tsx');
    // Two columns, two effects, both non-passive so preventDefault works.
    expect(src).toContain('handleColumnWheel'); // poke rail
    expect(src).toContain('applyWheelNotch'); // pose rail (J-131 momentum)
    expect((src.match(/addEventListener\('wheel'/g) ?? [])).toHaveLength(2);
    expect((src.match(/\{ passive: false \}/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(src).toContain("removeEventListener('wheel'");
  });
});
