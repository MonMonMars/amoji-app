import { describe, expect, it } from 'vitest';
import {
  IDLE_BACKOFF_STEP_MS,
  IDLE_GRACE_MS,
  IDLE_TALK_CAP_MS,
  IDLE_TALK_CEILING_MS,
  IDLE_TALK_FLOOR_MS,
  createIdleCadence,
  deferIdleLine,
  hasOpenModal,
  idleLineDue,
  idleTalkAllowed,
  idleTalkSuppressed,
  nextIdleLineAt,
  noteIdleInteraction,
  noteIdleSpoken,
  pickIdleTalkDelay,
  type IdleTalkEnvironment,
} from '../lib/idle-cadence';

const QUIET_ENV: IdleTalkEnvironment = {
  speaking: false,
  busy: false,
  hidden: false,
  modalOpen: false,
  musicPlaying: false,
  performance: false,
  factQuiet: false,
  micLive: false,
};

function seq(values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length]!;
}

describe('idle talk cadence — shipped constants', () => {
  it('is a 3–5 minute window with a 45 s grace and a 9 minute cap', () => {
    expect(IDLE_TALK_FLOOR_MS).toBe(180_000);
    expect(IDLE_TALK_CEILING_MS).toBe(300_000);
    expect(IDLE_GRACE_MS).toBe(45_000);
    expect(IDLE_BACKOFF_STEP_MS).toBe(90_000);
    expect(IDLE_TALK_CAP_MS).toBe(540_000);
    // Grace must be clearly below the floor (owner asked for 30–60 s).
    expect(IDLE_GRACE_MS).toBeLessThan(IDLE_TALK_FLOOR_MS / 3);
  });
});

describe('pickIdleTalkDelay — full jitter, backoff, cap', () => {
  it('never returns less than the 3 minute floor', () => {
    for (const r of [0, 0.0001, 0.25, 0.5, 0.75, 0.999, 1]) {
      const ms = pickIdleTalkDelay(() => r, 0);
      expect(ms).toBeGreaterThanOrEqual(IDLE_TALK_FLOOR_MS);
      expect(ms).toBeLessThanOrEqual(IDLE_TALK_CEILING_MS);
    }
  });

  it('is a uniform full-jitter draw, not a fixed interval', () => {
    const a = pickIdleTalkDelay(() => 0);
    const b = pickIdleTalkDelay(() => 1);
    const mid = pickIdleTalkDelay(() => 0.5);
    expect(a).toBe(IDLE_TALK_FLOOR_MS);
    expect(b).toBe(IDLE_TALK_CEILING_MS);
    expect(mid).toBe(240_000);
    // Many random draws must not collapse to one value.
    const draws = new Set<number>();
    const rand = seq([0.11, 0.87, 0.42, 0.63, 0.05]);
    for (let i = 0; i < 5; i++) draws.add(pickIdleTalkDelay(rand, 0));
    expect(draws.size).toBe(5);
  });

  it('ignores non-finite RNG output instead of producing NaN', () => {
    const ms = pickIdleTalkDelay(() => Number.NaN, 0);
    expect(Number.isFinite(ms)).toBe(true);
    expect(ms).toBe(IDLE_TALK_FLOOR_MS);
  });

  it('widens by one step per ignored line and holds at the cap', () => {
    const rng = () => 0.5; // 240 s base
    expect(pickIdleTalkDelay(rng, 0)).toBe(240_000);
    expect(pickIdleTalkDelay(rng, 1)).toBe(330_000);
    expect(pickIdleTalkDelay(rng, 2)).toBe(420_000);
    expect(pickIdleTalkDelay(rng, 3)).toBe(510_000);
    expect(pickIdleTalkDelay(rng, 4)).toBe(IDLE_TALK_CAP_MS); // 600 → capped 540
    expect(pickIdleTalkDelay(rng, 40)).toBe(IDLE_TALK_CAP_MS);
  });
});

describe('cadence state machine', () => {
  it('first line cannot fire before the grace period or the floor', () => {
    const s = createIdleCadence(1_000_000, () => 0); // shortest possible draw
    expect(idleLineDue(s, 1_000_000)).toBe(false);
    expect(idleLineDue(s, 1_000_000 + IDLE_GRACE_MS - 1)).toBe(false);
    expect(idleLineDue(s, 1_000_000 + IDLE_TALK_FLOOR_MS - 1)).toBe(false);
    expect(idleLineDue(s, 1_000_000 + IDLE_TALK_FLOOR_MS)).toBe(true);
  });

  it('a user interaction pushes the next line out and clears backoff', () => {
    const t0 = 5_000_000;
    let s = createIdleCadence(t0, () => 0);
    // Pretend three idle lines went ignored.
    s = noteIdleSpoken(s, t0 + 180_000, { idle: true }, () => 0);
    s = noteIdleSpoken(s, t0 + 400_000, { idle: true }, () => 0);
    s = noteIdleSpoken(s, t0 + 800_000, { idle: true }, () => 0);
    expect(s.ignoredStreak).toBe(3);
    expect(s.pendingDelayMs).toBe(180_000 + 3 * IDLE_BACKOFF_STEP_MS);

    const poke = 900_000;
    s = noteIdleInteraction(s, poke, () => 1);
    expect(s.ignoredStreak).toBe(0);
    expect(s.lastInteractionAt).toBe(poke);
    expect(nextIdleLineAt(s)).toBe(poke + IDLE_TALK_CEILING_MS);
    expect(idleLineDue(s, poke + 60_000)).toBe(false);
    expect(idleLineDue(s, poke + IDLE_TALK_CEILING_MS - 1)).toBe(false);
    expect(idleLineDue(s, poke + IDLE_TALK_CEILING_MS)).toBe(true);
  });

  it('her own reply restarts the clock but does not add backoff', () => {
    let s = createIdleCadence(0, () => 0.5);
    s = noteIdleSpoken(s, 100_000, { idle: false }, () => 0.5);
    expect(s.ignoredStreak).toBe(0);
    expect(nextIdleLineAt(s)).toBe(100_000 + 240_000);
  });

  it('consecutive ignored idle lines widen the schedule', () => {
    let s = createIdleCadence(0, () => 0.5);
    const first = nextIdleLineAt(s) - s.anchorAt;
    s = noteIdleSpoken(s, 240_000, { idle: true }, () => 0.5);
    const second = nextIdleLineAt(s) - s.anchorAt;
    s = noteIdleSpoken(s, 240_000 + 330_000, { idle: true }, () => 0.5);
    const third = nextIdleLineAt(s) - s.anchorAt;
    expect(second).toBeGreaterThan(first);
    expect(third).toBeGreaterThan(second);
    expect(third).toBeLessThanOrEqual(IDLE_TALK_CAP_MS);
  });

  it('deferring a suppressed due moment starts a fresh interval', () => {
    const t0 = 0;
    let s = createIdleCadence(t0, () => 0);
    const due = nextIdleLineAt(s);
    expect(idleLineDue(s, due)).toBe(true);
    const now = due + 10_000;
    s = deferIdleLine(s, now, () => 0);
    expect(idleLineDue(s, now)).toBe(false);
    expect(nextIdleLineAt(s)).toBe(now + IDLE_TALK_FLOOR_MS);
  });

  it('never fires early, and a corrupt anchor cannot throw or fire', () => {
    const s = createIdleCadence(0, () => 0.5);
    expect(nextIdleLineAt(s)).toBe(240_000);
    expect(idleLineDue(s, 239_999)).toBe(false);
    expect(idleLineDue(s, 240_000)).toBe(true);
    const broken = { ...s, anchorAt: Number.NaN };
    expect(() => idleLineDue(broken, 0)).not.toThrow();
    expect(idleLineDue(broken, 0)).toBe(false);
  });
});

describe('idle talk suppression', () => {
  it('allows a line only when due and nothing else owns the room', () => {
    const s = createIdleCadence(0, () => 0.5);
    expect(idleTalkAllowed(s, 240_000, QUIET_ENV)).toBe(true);
    expect(idleTalkAllowed(s, 239_999, QUIET_ENV)).toBe(false);
  });

  it.each([
    'speaking',
    'busy',
    'hidden',
    'modalOpen',
    'musicPlaying',
    'performance',
    'factQuiet',
    'micLive',
  ] as const)('suppresses while %s', (flag) => {
    const env: IdleTalkEnvironment = { ...QUIET_ENV, [flag]: true };
    expect(idleTalkSuppressed(env)).toBe(true);
    expect(idleTalkAllowed(createIdleCadence(0, () => 0.5), 900_000, env)).toBe(false);
  });

  it('detects an open aria-modal dialog without wiring every sheet', () => {
    const none = { querySelector: () => null };
    const modal = { querySelector: () => ({}) };
    expect(hasOpenModal(none)).toBe(false);
    expect(hasOpenModal(null)).toBe(false);
    expect(hasOpenModal(modal)).toBe(true);
    expect(hasOpenModal(undefined)).toBe(false);
    expect(hasOpenModal({ querySelector: () => { throw new Error('detached'); } })).toBe(false);
  });
});
