import { describe, expect, it } from 'vitest';
import { createLoadPool } from '../lib/load-pool';

// CompanionCanvas starts 153 idle clips + the performance pack on entry. The
// pool is the phone brake: N in flight, next one starts when one settles.

describe('createLoadPool', () => {
  it('never exceeds the slot count and starts every item exactly once', () => {
    const items = ['a', 'b', 'c', 'd', 'e', 'f'];
    const started: string[] = [];
    const pending: Array<() => void> = [];
    let inFlight = 0;
    let peak = 0;

    createLoadPool(items, 2, (item, settle) => {
      started.push(item);
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      pending.push(() => {
        inFlight -= 1;
        settle();
      });
    });

    expect(started).toEqual(['a', 'b']);
    expect(peak).toBe(2);

    // Settle them one at a time; the next queued item starts each time.
    while (pending.length) {
      pending.shift()!();
    }

    expect(peak).toBe(2);
    expect([...started].sort()).toEqual([...items].sort());
    expect(started.length).toBe(items.length);
  });

  it('keeps the caller order so the first idle clip still starts the mixer', () => {
    const items = ['IdleBreathCalm', 'StandardIdle', 'LookAround', 'lib_C04', 'Dance'];
    const started: string[] = [];
    const settles: Array<() => void> = [];
    createLoadPool(items, 3, (item, settle) => {
      started.push(item);
      settles.push(settle);
    });
    expect(started).toEqual(['IdleBreathCalm', 'StandardIdle', 'LookAround']);
    settles.shift()!();
    expect(started[3]).toBe('lib_C04');
  });

  it('with Infinity starts everything at once (desktop behaviour, unchanged)', () => {
    const items = Array.from({ length: 10 }, (_, i) => i);
    const started: number[] = [];
    createLoadPool(items, Number.POSITIVE_INFINITY, (item, settle) => {
      started.push(item);
      settle();
    });
    expect(started).toEqual(items);
  });

  it('treats a zero/negative slot count as one (never deadlocks)', () => {
    const items = [1, 2, 3];
    const started: number[] = [];
    createLoadPool(items, 0, (item, settle) => {
      started.push(item);
      settle();
    });
    expect(started).toEqual([1, 2, 3]);
  });

  it('stop handing out slots after cancel, without settling in-flight items', () => {
    const items = ['a', 'b', 'c', 'd'];
    const started: string[] = [];
    const settles: Array<() => void> = [];
    const pool = createLoadPool(items, 2, (item, settle) => {
      started.push(item);
      settles.push(settle);
    });

    pool.cancel();
    settles.shift()!(); // an in-flight item finishing must not start 'c'
    expect(started).toEqual(['a', 'b']);
  });
});
