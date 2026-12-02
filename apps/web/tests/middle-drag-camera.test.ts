import { beforeEach, describe, expect, it } from 'vitest';
import {
  applyOrbitDragDelta,
  attachMiddleDragOrbit,
  ORBIT_PITCH_PER_PX,
  type OrbitDragTarget,
  type OrbitDragHost,
  type OrbitState,
} from '../lib/camera-orbit-drag';
import { PHI_HOME, PHI_MAX, PHI_MIN } from '../lib/orbit-limits';

type Handler = (event: Event) => void;

class FakeTarget {
  readonly listeners = new Map<string, Handler[]>();
  captured: number[] = [];
  released: number[] = [];

  addEventListener(type: string, listener: Handler) {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }

  removeEventListener(type: string, listener: Handler) {
    const list = this.listeners.get(type) ?? [];
    this.listeners.set(
      type,
      list.filter((fn) => fn !== listener),
    );
  }

  setPointerCapture(id: number) {
    this.captured.push(id);
  }

  releasePointerCapture(id: number) {
    this.released.push(id);
  }

  dispatch(
    type: string,
    init: { button?: number; pointerId?: number; clientX?: number; clientY?: number } = {},
  ): { defaultPrevented: boolean } {
    const event = {
      type,
      button: init.button ?? 0,
      pointerId: init.pointerId ?? 1,
      clientX: init.clientX ?? 0,
      clientY: init.clientY ?? 0,
      defaultPrevented: false,
      preventDefault() {
        event.defaultPrevented = true;
      },
    };
    for (const fn of [...(this.listeners.get(type) ?? [])]) {
      fn(event as unknown as Event);
    }
    return event;
  }

  has(type: string) {
    return (this.listeners.get(type) ?? []).length > 0;
  }
}

const HOME: OrbitState = { theta: 0, phi: PHI_HOME, dist: 2.6 };

function setup() {
  const host = new FakeTarget();
  const win = new FakeTarget();
  const orbit: OrbitState = { ...HOME };
  let changes = 0;
  let starts = 0;
  const detach = attachMiddleDragOrbit({
    host: host as unknown as OrbitDragHost,
    win: win as unknown as OrbitDragTarget,
    orbit,
    onChange: () => { changes += 1; },
    onStart: () => { starts += 1; },
  });
  return { host, win, orbit, detach, changes: () => changes, starts: () => starts };
}

describe('middle-button drag camera orbit', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  it('starts on button 1, captures the pointer and cancels the default (autoscroll)', () => {
    const down = ctx.host.dispatch('pointerdown', { button: 1, pointerId: 7, clientX: 200, clientY: 200 });
    expect(down.defaultPrevented).toBe(true);
    expect(ctx.host.captured).toEqual([7]);
    expect(ctx.starts()).toBe(1);
  });

  it('drag up tilts the camera up (phi rises) and requests preventDefault', () => {
    ctx.host.dispatch('pointerdown', { button: 1, pointerId: 7, clientX: 200, clientY: 200 });
    const move = ctx.host.dispatch('pointermove', { pointerId: 7, clientX: 200, clientY: 160 });
    expect(move.defaultPrevented).toBe(true);
    // 40 px up = 40 * 0.005 rad = 0.2 rad higher polar angle (camera looks up).
    expect(ctx.orbit.phi).toBeCloseTo(PHI_HOME + 40 * ORBIT_PITCH_PER_PX, 6);
    expect(ctx.changes()).toBe(1);
  });

  it('drag down tilts the camera down (phi falls)', () => {
    ctx.host.dispatch('pointerdown', { button: 1, pointerId: 7, clientX: 200, clientY: 200 });
    ctx.host.dispatch('pointermove', { pointerId: 7, clientX: 200, clientY: 240 });
    expect(ctx.orbit.phi).toBeCloseTo(PHI_HOME - 40 * ORBIT_PITCH_PER_PX, 6);
  });

  it('left-drag input is untouched: button 0 neither starts nor moves the camera', () => {
    const down = ctx.host.dispatch('pointerdown', { button: 0, pointerId: 3, clientX: 200, clientY: 200 });
    expect(down.defaultPrevented).toBe(false);
    expect(ctx.host.captured).toEqual([]);
    ctx.host.dispatch('pointermove', { pointerId: 3, clientX: 200, clientY: 100 });
    expect(ctx.orbit.phi).toBe(PHI_HOME);
    expect(ctx.changes()).toBe(0);
  });

  it('stops applying deltas after pointerup', () => {
    ctx.host.dispatch('pointerdown', { button: 1, pointerId: 7, clientX: 200, clientY: 200 });
    ctx.host.dispatch('pointermove', { pointerId: 7, clientX: 200, clientY: 180 });
    const afterDrag = ctx.orbit.phi;
    ctx.host.dispatch('pointerup', { pointerId: 7, clientX: 200, clientY: 180 });
    ctx.host.dispatch('pointermove', { pointerId: 7, clientX: 200, clientY: 400 });
    expect(ctx.orbit.phi).toBe(afterDrag);
    expect(ctx.host.released).toEqual([7]);
    expect(ctx.changes()).toBe(1);
  });

  it('stops orbiting when the window blurs mid-drag', () => {
    ctx.host.dispatch('pointerdown', { button: 1, pointerId: 7, clientX: 200, clientY: 200 });
    ctx.host.dispatch('pointermove', { pointerId: 7, clientX: 200, clientY: 190 });
    const afterDrag = ctx.orbit.phi;
    ctx.win.dispatch('blur');
    ctx.host.dispatch('pointermove', { pointerId: 7, clientX: 200, clientY: 400 });
    expect(ctx.orbit.phi).toBe(afterDrag);
  });

  it('clamps pitch at both stops for a huge delta and never accumulates past the window', () => {
    ctx.host.dispatch('pointerdown', { button: 1, pointerId: 7, clientX: 0, clientY: 0 });
    ctx.host.dispatch('pointermove', { pointerId: 7, clientX: 0, clientY: -100000 });
    expect(ctx.orbit.phi).toBe(PHI_MAX);
    for (let i = 0; i < 50; i += 1) {
      ctx.host.dispatch('pointermove', { pointerId: 7, clientX: 0, clientY: 0 });
      ctx.host.dispatch('pointermove', { pointerId: 7, clientX: 0, clientY: -100000 });
    }
    expect(ctx.orbit.phi).toBe(PHI_MAX);

    ctx.host.dispatch('pointermove', { pointerId: 7, clientX: 0, clientY: 1000000 });
    expect(ctx.orbit.phi).toBe(PHI_MIN);
  });

  it('suppresses auxclick paste-on-middle-click but leaves other buttons alone', () => {
    expect(ctx.host.dispatch('auxclick', { button: 1 }).defaultPrevented).toBe(true);
    expect(ctx.host.dispatch('auxclick', { button: 2 }).defaultPrevented).toBe(false);
  });

  it('does not consume wheel events (zoom stays with the chat canvas)', () => {
    expect(ctx.host.has('wheel')).toBe(false);
  });

  it('detach removes every listener and ends the drag', () => {
    ctx.host.dispatch('pointerdown', { button: 1, pointerId: 7, clientX: 0, clientY: 0 });
    ctx.detach();
    const before = ctx.orbit.phi;
    ctx.host.dispatch('pointermove', { pointerId: 7, clientX: 0, clientY: 500 });
    expect(ctx.orbit.phi).toBe(before);
    expect(ctx.host.has('pointerdown')).toBe(false);
  });

  it('the pure delta helper is what the drag uses', () => {
    const orbit: OrbitState = { ...HOME };
    const out = applyOrbitDragDelta(orbit, 12, -20);
    expect(out).toBe(orbit);
    expect(orbit.phi).toBeCloseTo(PHI_HOME + 20 * ORBIT_PITCH_PER_PX, 6);
    expect(orbit.theta).toBeLessThan(0);
  });
});
