import { describe, expect, it, vi } from 'vitest';
import {
  STAGE_HEALTH_OK,
  STAGE_STALL_BEATS,
  attachStageRecovery,
  nextStageHealth,
} from '../lib/stage-health';
import { stageRecoveryCopy } from '../lib/stage-recovery-copy';

// Owner 2026-12-08: "連人物也會突然間消失" on iPhone Safari. The context can die
// with no event, so BOTH detectors are asserted here: the real events, and the
// frame heartbeat that catches the silent kill.

// `attachStageRecovery` only requires an EventTarget, and this suite runs in the
// node environment (vitest.config.ts). A bare EventTarget gives the real DOM
// dispatch + preventDefault semantics without needing jsdom.
const fakeCanvas = (): EventTarget => new EventTarget();

describe('attachStageRecovery (real event wiring)', () => {
  it('cancels the default loss so the context can be restored, and reports it', () => {
    const canvas = fakeCanvas();
    const onLost = vi.fn();
    const onRestored = vi.fn();
    const detach = attachStageRecovery(canvas, { onLost, onRestored });

    const event = new Event('webglcontextlost', { cancelable: true });
    canvas.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(onLost).toHaveBeenCalledTimes(1);
    expect(onRestored).not.toHaveBeenCalled();

    detach();
  });

  it('reports a restored context so the scene can be rebuilt', () => {
    const canvas = fakeCanvas();
    const onRestored = vi.fn();
    const detach = attachStageRecovery(canvas, { onLost: () => {}, onRestored });

    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(onRestored).toHaveBeenCalledTimes(1);

    detach();
  });

  it('stops listening after detach', () => {
    const canvas = fakeCanvas();
    const onLost = vi.fn();
    const detach = attachStageRecovery(canvas, { onLost, onRestored: () => {} });
    detach();

    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    expect(onLost).not.toHaveBeenCalled();
  });
});

describe('nextStageHealth (silent-kill heartbeat)', () => {
  const beat = (over: Partial<Parameters<typeof nextStageHealth>[1]> = {}) => ({
    frames: 10,
    previousFrames: 10,
    hidden: false,
    loopRunning: true,
    ...over,
  });

  it('flags a stall only after the configured number of frozen beats', () => {
    let state = STAGE_HEALTH_OK;
    for (let i = 1; i < STAGE_STALL_BEATS; i += 1) {
      const next = nextStageHealth(state, beat());
      expect(next.stalled).toBe(false);
      state = next;
    }
    expect(nextStageHealth(state, beat()).stalled).toBe(true);
  });

  it('treats a lost context as stalled immediately (no event needed)', () => {
    expect(nextStageHealth(STAGE_HEALTH_OK, beat({ contextLost: true })).stalled).toBe(true);
  });

  it('never flags while frames are advancing', () => {
    let state = STAGE_HEALTH_OK;
    for (let i = 0; i < 10; i += 1) {
      state = nextStageHealth(state, beat({ frames: 10 + i, previousFrames: 9 + i }));
      expect(state.stalled).toBe(false);
    }
    expect(state.misses).toBe(0);
  });

  it('does not flag a hidden tab or a deliberately stopped loop', () => {
    let state = STAGE_HEALTH_OK;
    for (let i = 0; i < 5; i += 1) {
      state = nextStageHealth(state, beat({ hidden: true }));
      state = nextStageHealth(state, beat({ loopRunning: false }));
    }
    expect(state.stalled).toBe(false);
    expect(state.misses).toBe(0);
  });

  it('clears a stall as soon as frames resume', () => {
    const stalled = nextStageHealth(STAGE_HEALTH_OK, beat({ contextLost: true }));
    expect(stalled.stalled).toBe(true);
    expect(nextStageHealth(stalled, beat({ frames: 11, previousFrames: 10 }))).toEqual({
      misses: 0,
      stalled: false,
    });
  });

  it('honours an explicit threshold', () => {
    let state = STAGE_HEALTH_OK;
    state = nextStageHealth(state, beat({ threshold: 1 }));
    expect(state.stalled).toBe(true);
  });
});

describe('stageRecoveryCopy', () => {
  it('speaks all four shipped languages and defaults to English', () => {
    for (const lang of ['en', 'yue', 'zh', 'ja'] as const) {
      const copy = stageRecoveryCopy(lang);
      expect(copy.title.length).toBeGreaterThan(0);
      expect(copy.action.length).toBeGreaterThan(0);
    }
    expect(stageRecoveryCopy('yue')).toEqual(stageRecoveryCopy('yue'));
    expect(stageRecoveryCopy('yue').action).not.toBe(stageRecoveryCopy('en').action);
    expect(stageRecoveryCopy(undefined)).toEqual(stageRecoveryCopy('en'));
    expect(stageRecoveryCopy('klingon')).toEqual(stageRecoveryCopy('en'));
  });
});
