import { describe, expect, it } from 'vitest';
import {
  advanceSoftFace,
  createSoftFaceState,
  softFacePose,
  setSoftFaceReaction,
  prefersReducedMotion,
  BLINK_REFRACTORY_MS,
  SOFT_FACE_EMOTIONS,
} from '../lib/soft-face';
import { layoutSoftFace, mouthLandmarks, softFaceBackingSize } from '../lib/soft-face';
import { createSoftFacePainter } from '../lib/soft-face';
import { FakeCtx } from './helpers/fake-ctx';

const STEP = 16;

function settle(hints: Record<string, number> | null, ms = 1400) {
  const state = createSoftFaceState();
  const input = { hints, voice: 0, status: 'idle' as const };
  for (let t = 0; t < ms; t += STEP) advanceSoftFace(state, input, STEP);
  return { state, pose: softFacePose(state) };
}

const LAYOUT = layoutSoftFace(300, 300);

describe('soft face — emotion → landmark mapping', () => {
  const neutral = settle(null);
  const happy = settle({ joy: 1 });
  const sad = settle({ sadness: 1 });
  const angry = settle({ anger: 1 });
  const surprised = settle({ surprise: 1 });

  const corners = (p: ReturnType<typeof softFacePose>) => mouthLandmarks(p, LAYOUT);

  it('joy lifts the mouth corners, squints the lids and warms the cheeks', () => {
    const n = corners(neutral.pose);
    const h = corners(happy.pose);
    expect(h.leftY).toBeLessThan(n.leftY - 2); // smaller y = lifted
    expect(h.rightY).toBeLessThan(n.rightY - 2);
    expect(happy.state.smile).toBeGreaterThan(neutral.state.smile + 0.4);
    expect(happy.state.lid).toBeLessThan(neutral.state.lid - 0.1);
    expect(happy.state.cheekLift).toBeGreaterThan(0.4);
    expect(happy.state.blush).toBeGreaterThan(neutral.state.blush + 0.1);
  });

  it('sadness pulls the corners down and lifts the inner brows', () => {
    const n = corners(neutral.pose);
    const s = corners(sad.pose);
    expect(s.leftY).toBeGreaterThan(n.leftY + 2);
    expect(sad.state.browTilt).toBeGreaterThan(0.5); // inner ends up
    expect(sad.state.smile).toBeLessThan(-0.3);
    expect(sad.state.gazeY).toBeGreaterThan(0.15); // eyes drift down
    expect(sad.state.lid).toBeLessThan(neutral.state.lid);
  });

  it('anger presses the brows down, narrows the lids and tightens the mouth', () => {
    const n = corners(neutral.pose);
    const a = corners(angry.pose);
    expect(angry.state.browTilt).toBeLessThan(-0.5); // inner ends down
    expect(angry.state.lid).toBeLessThan(neutral.state.lid - 0.2);
    expect(angry.state.pucker).toBeGreaterThan(0.15);
    expect(a.halfW).toBeLessThan(n.halfW); // tighter
    expect(angry.state.smile).toBeLessThan(0);
  });

  it('surprise opens the eyes and makes a small round mouth', () => {
    const n = corners(neutral.pose);
    const s = corners(surprised.pose);
    expect(surprised.state.lid).toBeGreaterThan(1.1);
    expect(surprised.state.browRaise).toBeGreaterThan(0.5);
    expect(s.aperture).toBeGreaterThan(n.aperture + 2);
    expect(s.halfW).toBeLessThan(n.halfW); // rounder, not wider
  });

  it('neutral is stable — no landmark wanders while nothing is felt', () => {
    const state = createSoftFaceState();
    const input = { hints: {}, voice: 0, status: 'idle' as const };
    const samples: Array<{ lid: number; smile: number; browTilt: number; pucker: number }> = [];
    for (let t = 0; t < 6000; t += STEP) {
      advanceSoftFace(state, input, STEP);
      if (t % 1000 === 0) {
        samples.push({ lid: state.lid, smile: state.smile, browTilt: state.browTilt, pucker: state.pucker });
      }
    }
    for (const sample of samples) {
      expect(sample.lid).toBeCloseTo(samples[0]!.lid, 6);
      expect(sample.smile).toBeCloseTo(samples[0]!.smile, 6);
      expect(sample.browTilt).toBeCloseTo(0, 6);
      expect(sample.pucker).toBeCloseTo(0, 6);
    }
    // Idle micro-saccades stay bounded and never become a stare at the edge.
    expect(Math.abs(state.pose.gazeX)).toBeLessThanOrEqual(0.17);
    expect(Math.abs(state.pose.gazeY)).toBeLessThanOrEqual(0.11);
  });

  it('every mapped mood is a real table row with a distinct signature', () => {
    for (const name of ['joy', 'sadness', 'anger', 'surprise']) {
      expect(SOFT_FACE_EMOTIONS[name], name).toBeTruthy();
    }
    expect(SOFT_FACE_EMOTIONS.joy!.smile).toBeGreaterThan(0);
    expect(SOFT_FACE_EMOTIONS.sadness!.smile).toBeLessThan(0);
    expect(SOFT_FACE_EMOTIONS.anger!.browTilt).toBeLessThan(0);
    expect(SOFT_FACE_EMOTIONS.surprise!.lid).toBeGreaterThan(1);
  });
});

describe('soft face — lipsync', () => {
  it('silence is a closed mouth and amplitude opens it monotonically', () => {
    const state = createSoftFaceState();
    const voice = (v: number) => ({ hints: {}, voice: v, status: 'idle' as const });

    advanceSoftFace(state, voice(0), STEP);
    expect(state.mouthOpen).toBe(0);
    expect(softFacePose(state).aperture).toBe(0);

    const samples: number[] = [];
    for (const level of [0.2, 0.55, 0.9]) {
      for (let i = 0; i < 12; i++) advanceSoftFace(state, voice(level), STEP);
      samples.push(state.mouthOpen);
    }
    expect(samples[0]!).toBeGreaterThan(0.01);
    expect(samples[1]!).toBeGreaterThan(samples[0]!);
    expect(samples[2]!).toBeGreaterThan(samples[1]!);
  });

  it('closes within one frame of silence', () => {
    const state = createSoftFaceState();
    for (let i = 0; i < 20; i++) advanceSoftFace(state, { hints: {}, voice: 0.8 }, STEP);
    expect(state.mouthOpen).toBeGreaterThan(0.5);
    advanceSoftFace(state, { hints: {}, voice: 0 }, STEP);
    expect(state.mouthOpen).toBe(0);
    expect(softFacePose(state).aperture).toBe(0);
  });

  it('a posed "oh" (surprise) survives silence; neutral silence does not', () => {
    const surprise = settle({ surprise: 1 });
    expect(mouthLandmarks(surprise.pose, LAYOUT).aperture).toBeGreaterThan(1);
    expect(surprise.pose.mouthRound).toBeGreaterThan(0.4);
    const neutral = settle(null);
    expect(neutral.pose.aperture).toBe(0);
  });
});

describe('soft face — blink', () => {
  it('runs a full close → open cycle', () => {
    const state = createSoftFaceState();
    let startedAt = -1;
    let closed = 0;
    let reopened = false;
    let previous = 0;
    for (let t = 0; t < 8000; t += STEP) {
      advanceSoftFace(state, { hints: {}, voice: 0 }, STEP);
      if (state.blinkCount > previous) {
        previous = state.blinkCount;
        startedAt = state.time;
      }
      if (startedAt >= 0) {
        closed = Math.max(closed, state.blinkFactor);
        if (state.blinkFactor >= 0.98) expect(state.pose.lid).toBeLessThan(0.05);
        if (closed >= 0.98 && state.blinkFactor === 0 && state.time - startedAt > 100) reopened = true;
      }
    }
    expect(previous).toBeGreaterThanOrEqual(1);
    expect(closed).toBeGreaterThanOrEqual(0.98);
    expect(reopened).toBe(true);
  });

  it('never double-blinks inside the refractory window', () => {
    const state = createSoftFaceState();
    const starts: number[] = [];
    let previous = 0;
    let forced = false;
    for (let t = 0; t < 20_000; t += STEP) {
      advanceSoftFace(state, { hints: {}, voice: 0 }, STEP);
      if (state.blinkCount > previous) {
        previous = state.blinkCount;
        starts.push(state.time);
        if (!forced) {
          forced = true;
          // Force a trigger inside the refractory window: it must be swallowed.
          state.nextBlinkAt = state.time + 1;
          advanceSoftFace(state, { hints: {}, voice: 0 }, STEP);
          expect(state.blinkCount).toBe(previous);
          expect(state.time - state.lastBlinkAt).toBeLessThan(BLINK_REFRACTORY_MS);
          // Restore a natural schedule so the gap assertions below are meaningful.
          state.nextBlinkAt = state.time + 3000;
        }
      }
    }
    expect(starts.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < starts.length; i++) {
      expect(starts[i]! - starts[i - 1]!).toBeGreaterThanOrEqual(2000);
    }
  });
});

describe('soft face — aspect ratio', () => {
  const aspects: Array<[number, number]> = [
    [300, 300],
    [300, 400],
    [400, 300],
    [225, 400],
  ];

  it('derives every radius from min(w, h), so circles stay circular', () => {
    const base = layoutSoftFace(300, 300);
    for (const [w, h] of aspects) {
      const L = layoutSoftFace(w, h);
      const s = Math.min(w, h);
      expect(L.s).toBeCloseTo(s, 10);
      expect(L.irisR).toBeCloseTo(base.irisR * (s / 300), 10);
      expect(L.pupilR).toBeCloseTo(base.pupilR * (s / 300), 10);
      expect(L.eyeHalfW).toBeCloseTo(base.eyeHalfW * (s / 300), 10);
      expect(L.headRx).toBeCloseTo(base.headRx * (s / 300), 10);
      expect(L.eyeDx).toBeCloseTo(base.eyeDx * (s / 300), 10);
      expect(L.headCx).toBeCloseTo(w / 2, 10);
      expect(L.headCy).toBeCloseTo(h / 2 - s * 0.015, 10);
    }
  });

  it('keeps the backing-store aspect equal to the CSS box', () => {
    for (const [w, h] of aspects) {
      const size = softFaceBackingSize(w, h, 3);
      expect(size.dpr).toBe(3);
      const bufferAspect = size.width / size.height;
      const boxAspect = w / h;
      expect(Math.abs(bufferAspect - boxAspect) / boxAspect).toBeLessThan(0.01);
    }
    // DPR cap: a 4× desktop monitor must not quadruple the buffer.
    expect(softFaceBackingSize(400, 400, 4).width).toBe(1200);
  });

  it('draws iris and pupil as circles under the real buffer→CSS transform', () => {
    for (const [w, h] of aspects) {
      const ctx = new FakeCtx();
      const painter = createSoftFacePainter(ctx.asContext());
      const size = softFaceBackingSize(w, h, 3);
      painter.resize(size.width, size.height);
      const state = createSoftFaceState();
      advanceSoftFace(state, { hints: { joy: 1 }, voice: 0 }, STEP);
      ctx.reset();
      painter.draw(state, { backdrop: 'halo' });

      const L = painter.layout;
      const iris = ctx.arcs.filter((a) => Math.abs(a.r - L.irisR) < 1e-9);
      const pupil = ctx.arcs.filter((a) => Math.abs(a.r - L.pupilR) < 1e-9);
      expect(iris.length).toBe(2);
      expect(pupil.length).toBe(2);
      const scaleX = w / size.width;
      const scaleY = h / size.height;
      for (const arc of [...iris, ...pupil]) {
        const cssW = arc.r * 2 * scaleX;
        const cssH = arc.r * 2 * scaleY;
        expect(Math.abs(cssW - cssH)).toBeLessThan(0.01);
      }
    }
  });
});

describe('soft face — reduced motion', () => {
  it('reads prefers-reduced-motion from matchMedia', () => {
    const g = globalThis as { matchMedia?: (q: string) => unknown };
    const previous = g.matchMedia;
    g.matchMedia = (query: string) => ({
      matches: query.includes('reduce'),
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    try {
      expect(prefersReducedMotion()).toBe(true);
      g.matchMedia = () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} });
      expect(prefersReducedMotion()).toBe(false);
    } finally {
      g.matchMedia = previous;
    }
  });

  it('has no saccades, no bob drift and only instantaneous blinks', () => {
    const state = createSoftFaceState();
    const input = { hints: {}, voice: 0, status: 'idle' as const, reducedMotion: true };
    const factors = new Set<number>();
    for (let t = 0; t < 6000; t += STEP) {
      advanceSoftFace(state, input, STEP);
      factors.add(state.blinkFactor);
      expect(state.saccadeCount).toBe(0);
      expect(state.saccadeX).toBe(0);
      expect(state.saccadeY).toBe(0);
    }
    expect(state.blinkCount).toBeGreaterThanOrEqual(1);
    for (const f of factors) expect([0, 1]).toContain(f);
  });

  it('normal motion does saccade at rest', () => {
    const state = createSoftFaceState();
    for (let t = 0; t < 6000; t += STEP) {
      advanceSoftFace(state, { hints: {}, voice: 0 }, STEP);
    }
    expect(state.saccadeCount).toBeGreaterThanOrEqual(2);
    expect(Math.abs(state.saccadeX) + Math.abs(state.saccadeY)).toBeGreaterThan(0);
  });
});

describe('soft face — reactions', () => {
  it('a poke reaction takes over, then releases', () => {
    const state = createSoftFaceState();
    advanceSoftFace(state, { hints: {}, voice: 0 }, STEP);
    setSoftFaceReaction(state, 'surprise', 1, 400);
    for (let t = 0; t < 300; t += STEP) advanceSoftFace(state, { hints: { joy: 1 }, voice: 0 }, STEP);
    expect(state.lid).toBeGreaterThan(1.05);
    for (let t = 0; t < 1400; t += STEP) advanceSoftFace(state, { hints: { joy: 1 }, voice: 0 }, STEP);
    expect(state.lid).toBeLessThan(0.9);
  });
});
