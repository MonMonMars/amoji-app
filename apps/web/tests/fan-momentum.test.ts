/**
 * J-117 (owner 2026-12-13): "for the character selection page, for all the
 * cards, it stop right away when I scrolling, please make it keep scrolling
 * and slow down and stop … you can scrool again."
 *
 * The rail (`components/ArcFan.tsx`) is a transform pager, not a native scroll
 * container, so it cannot borrow the platform's inertia. The physics lives in
 * `lib/fan-momentum.ts` and the gesture policy in `lib/arc-fan-input.ts`; these
 * tests pin both, plus the wiring invariants that keep the rail native-friendly
 * (vertical page panning untouched, no preventDefault, no per-frame commit).
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  FAN_MOMENTUM,
  clampPosition,
  grabGlide,
  liftVelocity,
  settleIndex,
  startGlide,
  stepGlide,
  type FanGlide,
} from '../lib/fan-momentum';
import { FAN_TAP_SLOP, fanDragClaim, fanWasDrag } from '../lib/arc-fan-input';

const here = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(here, rel), 'utf8');
const fan = read('../components/ArcFan.tsx');

const DT = 16;
const COUNT = 96;

/** Run frames until rest (or the guard), returning the frame history. */
function runGlide(start: FanGlide, count = COUNT, guardMs = 5000) {
  const frames: FanGlide[] = [start];
  let ms = 0;
  let g = start;
  while (g.phase !== 'rest' && ms < guardMs) {
    g = stepGlide(g, DT, count);
    ms += DT;
    frames.push(g);
  }
  return { frames, ms, last: g };
}

describe('release = glide, decelerate, stop (J-117)', () => {
  it('a lift starts a coast that keeps moving after the finger leaves', () => {
    const start = startGlide(10, 0.02, COUNT);
    expect(start.phase).toBe('coast');
    expect(start.velocity).toBeCloseTo(0.02, 12);
    const afterOne = stepGlide(start, DT, COUNT);
    expect(afterOne.pos).toBeGreaterThan(start.pos);
    expect(afterOne.phase).toBe('coast');
  });

  it('decelerates monotonically and reaches rest in a bounded time', () => {
    const { frames, ms, last } = runGlide(startGlide(10, 0.02, COUNT));
    const coast = frames.filter((f) => f.phase === 'coast');
    expect(coast.length).toBeGreaterThan(10);
    for (let i = 1; i < coast.length; i += 1) {
      expect(coast[i]!.pos).toBeGreaterThan(coast[i - 1]!.pos);
      const v = Math.abs(coast[i]!.velocity);
      expect(v).toBeLessThan(Math.abs(coast[i - 1]!.velocity));
    }
    // Coast + snap, both bounded — never "gliding forever".
    expect(ms).toBeLessThanOrEqual(FAN_MOMENTUM.maxGlideMs + FAN_MOMENTUM.snapMs);
    expect(frames.some((f) => f.phase === 'snap')).toBe(true);
    // Rest is an exact card slot, so there is nothing left to buzz between.
    expect(last.phase).toBe('rest');
    expect(last.velocity).toBe(0);
    expect(last.pos).toBe(Math.round(last.pos));
  });

  it('throw strength decides the distance (roughly v₀ × tau)', () => {
    const soft = runGlide(startGlide(10, 0.006, COUNT)).last.pos - 10;
    const hard = runGlide(startGlide(10, 0.024, COUNT)).last.pos - 10;
    expect(soft).toBeGreaterThan(1);
    expect(hard).toBeGreaterThan(soft * 2.5);
    // Exponential decay: distance ≈ v₀·tau (6.4 cards at the default tau).
    expect(hard).toBeGreaterThan(5);
    expect(hard).toBeLessThan(9);
  });

  it('rest is genuinely at rest (stepping again does not oscillate)', () => {
    const { last } = runGlide(startGlide(10, 0.02, COUNT));
    const again = stepGlide(last, DT, COUNT);
    expect(again).toBe(last);
    expect(again.pos).toBe(last.pos);
  });

  it('a throw too slow to carry settles without animating a long crawl', () => {
    const start = startGlide(10.2, 0.0001, COUNT);
    expect(start.phase).toBe('snap');
    const { frames, ms } = runGlide(start);
    expect(ms).toBeLessThanOrEqual(FAN_MOMENTUM.snapMs + 2 * DT);
    expect(frames[frames.length - 1]!.pos).toBe(10);
  });

  it('a tap (zero velocity, already on a slot) rests immediately', () => {
    expect(startGlide(10, 0, COUNT).phase).toBe('rest');
  });
});

describe('bounds are respected — no fling past the first/last card', () => {
  it('cannot coast below the first card', () => {
    const { frames, last } = runGlide(startGlide(0, -0.02, COUNT));
    for (const f of frames) expect(f.pos).toBeGreaterThanOrEqual(0);
    expect(last.pos).toBe(0);
    expect(last.phase).toBe('rest');
  });

  it('cannot coast past the last card', () => {
    const { frames, last } = runGlide(startGlide(COUNT - 1, 0.02, COUNT));
    for (const f of frames) expect(f.pos).toBeLessThanOrEqual(COUNT - 1);
    expect(last.pos).toBe(COUNT - 1);
    expect(last.phase).toBe('rest');
  });

  it('clamps and settles rather than rubber-banding', () => {
    const hit = stepGlide(startGlide(COUNT - 1, 0.02, COUNT), 32, COUNT);
    expect(hit.pos).toBe(COUNT - 1);
    // The clamp ends the coast immediately; no velocity is left to overshoot.
    expect(hit.velocity).toBe(0);
  });

  it('a single-card ring never moves', () => {
    expect(clampPosition(5, 1)).toBe(0);
    expect(settleIndex(0.9, 1)).toBe(0);
    expect(startGlide(0, 0.02, 1).pos).toBe(0);
  });
});

describe('re-grab catches the glide (and a new flick replaces, never adds)', () => {
  it('grabbing drops the carried velocity and freezes the position', () => {
    const { frames } = runGlide(startGlide(10, 0.02, COUNT));
    const mid = frames[8]!;
    expect(mid.phase).toBe('coast');
    const grabbed = grabGlide(mid, COUNT);
    expect(grabbed.velocity).toBe(0);
    expect(grabbed.pos).toBeCloseTo(mid.pos, 12);
    // A held finger does not drift — stepping a grab is a no-op.
    const held = stepGlide(grabbed, DT, COUNT);
    expect(held.pos).toBe(grabbed.pos);
    expect(held.velocity).toBe(0);
  });

  it('a new flick starts from the caught position with its own velocity', () => {
    const coast = runGlide(startGlide(10, 0.02, COUNT)).frames[8]!;
    const grabbed = grabGlide(coast, COUNT);
    const relifted = startGlide(grabbed.pos, 0.012, COUNT);
    expect(relifted.pos).toBeCloseTo(grabbed.pos, 12);
    // Replaces the 0.02 it was coasting at — it does not add up to 0.032.
    expect(relifted.velocity).toBeCloseTo(0.012, 12);
  });
});

describe('lift velocity comes from the finger, not from stale motion', () => {
  it('carries a fast leftward swipe forward', () => {
    const samples = [
      { x: 300, t: 0 },
      { x: 260, t: 20 },
      { x: 220, t: 40 },
    ];
    // 2 px/ms over a 100 px card = 0.02 cards/ms.
    expect(liftVelocity(samples, 100, 45)).toBeCloseTo(0.02, 10);
  });

  it('carries a rightward swipe backward', () => {
    const samples = [
      { x: 100, t: 0 },
      { x: 180, t: 40 },
    ];
    expect(liftVelocity(samples, 100, 45)).toBeCloseTo(-0.02, 10);
  });

  it('a finger that paused before lifting does not fling', () => {
    const samples = [
      { x: 300, t: 0 },
      { x: 100, t: 40 },
    ];
    expect(liftVelocity(samples, 100, 500)).toBe(0);
  });

  it('a vertical scroll (no sideways travel) never coasts the rail', () => {
    const samples = [
      { x: 200, t: 0 },
      { x: 200, t: 20 },
      { x: 201, t: 40 },
    ];
    const v = liftVelocity(samples, 100, 45);
    // 1 px of drift over 40 ms is far below the rest threshold: no glide.
    expect(Math.abs(v)).toBeLessThan(FAN_MOMENTUM.restVelocity);
    expect(startGlide(10, v, COUNT).phase).not.toBe('coast');
  });

  it('only the trailing window counts — an old fast sample is not averaged in', () => {
    const samples = [
      { x: 0, t: 0 },
      { x: 400, t: 100 },
      { x: 401, t: 110 },
    ];
    // Last 90 ms: 1 px over 10 ms = 0.1 px/ms, not the 4 px/ms of the old leg.
    expect(liftVelocity(samples, 100, 110)).toBeCloseTo(-0.001, 10);
  });

  it('clamps a violent flick to the ceiling', () => {
    const samples = [
      { x: 400, t: 0 },
      { x: 0, t: 10 },
    ];
    expect(liftVelocity(samples, 50, 12)).toBe(FAN_MOMENTUM.maxVelocity);
  });

  it('degrades safely on an empty/invalid gesture', () => {
    expect(liftVelocity([], 100, 0)).toBe(0);
    expect(liftVelocity([{ x: 0, t: 0 }], 100, 0)).toBe(0);
    expect(liftVelocity([{ x: 0, t: 0 }, { x: 10, t: 10 }], 0, 12)).toBe(0);
    expect(liftVelocity([{ x: 0, t: 0 }, { x: Number.NaN, t: 10 }], 100, 12)).toBe(0);
  });
});

describe('tap still selects, drag does not (the classic inertia bug)', () => {
  it('a few pixels of wander is still a tap', () => {
    expect(fanWasDrag(0)).toBe(false);
    expect(fanWasDrag(FAN_TAP_SLOP)).toBe(false);
    expect(fanWasDrag(4)).toBe(false);
  });

  it('real travel is a drag', () => {
    expect(fanWasDrag(FAN_TAP_SLOP + 1)).toBe(true);
    expect(fanWasDrag(80)).toBe(true);
  });

  it('axis claim is small, and a vertical scroll stays the page’s', () => {
    expect(fanDragClaim(4, 3)).toBe('none'); // undecided
    expect(fanDragClaim(9, 2)).toBe('x'); // sideways pan
    expect(fanDragClaim(2, 9)).toBe('y'); // page scroll wins
    expect(fanDragClaim(30, 400)).toBe('y');
    expect(fanDragClaim(60, 60)).toBe('none'); // diagonal: claims nothing
  });

  it('the click handler is gated by the drag flag, so a drag cannot select', () => {
    const click = fan.slice(fan.indexOf('onClick={() =>'), fan.indexOf('className={`fx-press ui-card'));
    expect(click).toContain('if (suppress.current) return;');
    // The drag flag is only set from real travel.
    const up = fan.slice(fan.indexOf('const onPointerUp'), fan.indexOf('const cardClass'));
    expect(up).toContain('if (dragged) markDrag();');
    expect(fan.slice(up.indexOf('const dragged'))).toContain('fanWasDrag(g.travel)');
  });
});

describe('the rail stays native-friendly (why hand-rolled, and what it must not break)', () => {
  it('leaves vertical page panning to the browser', () => {
    // `touch-action: pan-y` is what lets the board scroll natively; the fan
    // only takes sideways gestures. A `touch-none` here would trap the page.
    expect(fan).toContain('touch-pan-y');
    expect(fan).not.toContain('touch-none');
  });

  it('never preventDefaults the pointer/touch path', () => {
    const gesture = fan.slice(fan.indexOf('const onPointerDown'), fan.indexOf('const cardClass'));
    // An actual call, not the word: the comment above states the policy.
    expect(gesture).not.toMatch(/preventDefault\s*\(/);
    expect(gesture).not.toContain('touchmove');
  });

  it('commits selection once at rest, not per animation frame', () => {
    const tick = fan.slice(fan.indexOf('const tick = ()'), fan.indexOf('const stopGlide'));
    expect(tick).not.toContain('onSelect');
    expect(tick).not.toContain('onConfirm');
    // The hover/prefetch path is not driven per frame either.
    expect(tick).not.toContain('onHoverChange');
    // …and the rest commit goes through onSelect only.
    const commit = fan.slice(fan.indexOf('const commitRest'), fan.indexOf('const tick = ()'));
    expect(commit).toContain('selectRef.current(item.id)');
    expect(commit).not.toContain('onConfirm');
  });

  it('is hand-rolled because no native scroller is involved', () => {
    // If this ever becomes a real scroll container, delete the physics and use
    // native inertia instead (see the header of lib/fan-momentum.ts).
    expect(fan).not.toContain('overflow-x-auto');
    expect(fan).toContain('translateX');
    expect(fan).toContain('startGlide');
  });

  it('a tap wins over a glide that is still settling', () => {
    const click = fan.slice(fan.indexOf('onClick={() =>'), fan.indexOf('className={`fx-press ui-card'));
    expect(click).toContain('stopGlide()');
  });

  it('a touch during a glide re-grabs instead of adding speed', () => {
    const down = fan.slice(fan.indexOf('const onPointerDown'), fan.indexOf('const onPointerMove'));
    expect(down).toContain('grabGlide(');
    expect(down).toContain('stopGlide()');
  });
});
