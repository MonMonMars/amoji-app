// Frame-budget instrumentation for the soft face.
//
// This is a real measurement, not a claim: it times state→params→draw on the
// recording context (JS work only — the browser's GPU compositing is not part
// of the frame budget) for 600 consecutive frames at 60 fps and reports mean,
// p95 and worst. The ASSERT is deliberately loose (4 ms mean on a loaded CI
// box) so it catches an allocation storm / per-frame gradient rebuild without
// flaking; the printed numbers are the useful output.
import { describe, expect, it } from 'vitest';
import {
  advanceSoftFace,
  createSoftFacePainter,
  createSoftFaceState,
  softFaceBackingSize,
} from '../lib/soft-face';
import { FakeCtx } from './helpers/fake-ctx';

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.round((p / 100) * (sorted.length - 1))));
  return sorted[i]!;
}

describe('soft face — frame budget', () => {
  it('state → params → draw stays inside a 60 fps frame at 420 px / 3× DPR', () => {
    const ctx = new FakeCtx();
    const painter = createSoftFacePainter(ctx.asContext());
    const size = softFaceBackingSize(420, 420, 3);
    expect(size.width).toBe(1260);
    painter.resize(size.width, size.height);

    const state = createSoftFaceState();
    const input = {
      hints: { joy: 0.4, excitement: 0.3 } as Record<string, number>,
      status: 'speaking' as 'idle' | 'speaking',
      voice: 0,
    };

    // Warm-up: JIT + first-touch of every path.
    for (let i = 0; i < 120; i++) {
      input.voice = 0.3;
      advanceSoftFace(state, input, 16);
      painter.draw(state, { backdrop: 'halo' });
    }

    const gradientsBefore = ctx.gradients;
    const times: number[] = [];
    for (let i = 0; i < 600; i++) {
      input.voice = 0.22 + 0.36 * (0.5 + 0.5 * Math.sin(i / 4));
      const t0 = performance.now();
      advanceSoftFace(state, input, 16);
      painter.draw(state, { backdrop: 'halo' });
      times.push(performance.now() - t0);
    }
    const sorted = [...times].sort((a, b) => a - b);
    const mean = times.reduce((a, b) => a + b, 0) / times.length;
    const p95 = percentile(sorted, 95);
    const worst = sorted[sorted.length - 1]!;
    const drawCallsPerFrame = ctx.calls / 600;

    // eslint-disable-next-line no-console
    console.log(
      `soft-face frame budget @420px/3x: mean ${mean.toFixed(3)} ms · p95 ${p95.toFixed(3)} ms · `
      + `worst ${worst.toFixed(3)} ms · ${drawCallsPerFrame.toFixed(0)} canvas calls/frame · `
      + `${ctx.gradients} gradients total`,
    );

    expect(mean).toBeLessThan(4);
    expect(p95).toBeLessThan(8);
    // No gradient churn: everything is built on resize.
    expect(ctx.gradients).toBe(gradientsBefore);
    // No large-area blur, ever.
    expect(ctx.shadowBlurWrites).toBe(0);
    expect(drawCallsPerFrame).toBeLessThan(400);
  });

  it('the pure state→params step alone is far below a frame', () => {
    const state = createSoftFaceState();
    const input = { hints: { joy: 0.7, sadness: 0.2 }, status: 'idle' as const, voice: 0.5 };
    const iterations = 100_000;
    // Warm-up.
    for (let i = 0; i < 2000; i++) advanceSoftFace(state, input, 16);
    const t0 = performance.now();
    for (let i = 0; i < iterations; i++) advanceSoftFace(state, input, 16);
    const ms = performance.now() - t0;
    const perFrame = ms / iterations;
    // eslint-disable-next-line no-console
    console.log(`soft-face params @${iterations} iters: ${perFrame.toFixed(4)} ms/frame`);
    expect(perFrame).toBeLessThan(0.05);
  });
});
