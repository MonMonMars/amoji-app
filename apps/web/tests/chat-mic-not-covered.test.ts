/**
 * NOTHING IS ON TOP OF THE MIC (owner 2026-12-08, iPhone Safari, `.385`).
 *
 * Owner: 「連按那個mic 的按鈕也按不到，microphone的按鈕完全是死的」 — the chat
 * room's mic button was completely dead on his phone. Before changing behaviour
 * this had to be answered: is an overlay stealing the tap?
 *
 * Answer, measured on the live build at iPhone viewports (390×844, 375×667,
 * 320×568) with `document.elementFromPoint` across the orb's whole box: the
 * topmost hit at every sample point is the orb's own `<canvas>`/`<button>`, and
 * `elementsFromPoint` lists the composer above the canvas, above every rail.
 * No overlay is on top — the tap really reaches the handler, and the dead end
 * was the recorder-handle wedge (`lib/mic-tap.ts`, pinned by
 * `tests/mic-tap-dead-button.test.ts`).
 *
 * This file keeps that property numeric, so a future rail/strip change cannot
 * quietly park a tap target on the orb. The rails and strips are positioned
 * from `CHAT_RAIL_METRICS.bottomClearPx`; the orb's top edge sits
 * `MIC_ROW_CLEAR_PX` above the safe bottom. Every band must end above it.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  CHAT_RAIL_METRICS,
  MIC_ROW_CLEAR_PX,
  chatDenseRailLayout,
  chatRailLayout,
  rectsIntersect,
  type Rect,
} from '../lib/chat-rails-geometry';

/**
 * The hero mic's rect, derived the same way `ChatPanel` lays it out:
 * `absolute inset-x-0 bottom-0` band, `px-4 pb-4`, then the 80 px orb.
 */
function micRowRect({
  width,
  height,
  safeBottom = 0,
  safeLeft = 0,
}: {
  width: number;
  height: number;
  safeBottom?: number;
  safeLeft?: number;
}): Rect {
  const size = 80;
  const bottom = height - safeBottom - 16;
  return { left: safeLeft + 16, top: bottom - size, width: size, height: size };
}

/** Real iPhone/Android/desktop viewport shapes, with and without home insets. */
const VIEWPORTS = [
  { name: 'iPhone 16 Pro', width: 402, height: 874, safeTop: 62, safeBottom: 34 },
  { name: 'iPhone 14/15', width: 390, height: 844, safeTop: 47, safeBottom: 34 },
  { name: 'iPhone 13 mini', width: 375, height: 812, safeTop: 50, safeBottom: 34 },
  { name: 'iPhone SE', width: 375, height: 667, safeTop: 20, safeBottom: 0 },
  { name: 'iPhone 5s (smallest)', width: 320, height: 568, safeTop: 20, safeBottom: 0 },
  { name: 'iPhone SE landscape', width: 667, height: 375, safeTop: 0, safeBottom: 21 },
  { name: 'Pixel 7', width: 412, height: 915, safeTop: 24, safeBottom: 0 },
  { name: 'desktop', width: 1280, height: 900, safeTop: 0, safeBottom: 0 },
] as const;

describe('the hero mic is never under a rail or a dense strip', () => {
  for (const viewport of VIEWPORTS) {
    it(`${viewport.name} (${viewport.width}×${viewport.height})`, () => {
      const mic = micRowRect(viewport);
      const rails = chatRailLayout(viewport);
      const dense = chatDenseRailLayout(viewport);

      // Sanity: the orb is fully on screen — a tap can reach it at all.
      expect(mic.left).toBeGreaterThanOrEqual(0);
      expect(mic.top).toBeGreaterThanOrEqual(0);
      expect(mic.left + mic.width).toBeLessThanOrEqual(viewport.width + 0.001);
      expect(mic.top + mic.height).toBeLessThanOrEqual(viewport.height + 0.001);

      // The rail band and the dense strips end ABOVE the orb's top edge. Their
      // scroll content overflows, but `overflow-y-auto` clips it — nothing past
      // the band is hit-testable.
      expect(rails.leftHit.top + rails.leftHit.height).toBeLessThanOrEqual(mic.top);
      expect(rails.rightHit.top + rails.rightHit.height).toBeLessThanOrEqual(mic.top);
      if (dense.widthPx >= 1) {
        expect(dense.leftDense.top + dense.leftDense.height).toBeLessThanOrEqual(mic.top);
        expect(dense.rightDense.top + dense.rightDense.height).toBeLessThanOrEqual(mic.top);
        // Belt and braces: no intersection even if a band is later re-tuned.
        expect(rectsIntersect(dense.leftDense, mic)).toBe(false);
        expect(rectsIntersect(dense.rightDense, mic)).toBe(false);
      }
      expect(rectsIntersect(rails.leftHit, mic)).toBe(false);
      expect(rectsIntersect(rails.rightHit, mic)).toBe(false);
    });
  }

  it('the clear margin the rails leave for the orb is real, not incidental', () => {
    // 136 px of clear space vs the orb's 96 px row: 40 px of daylight. Lowering
    // `bottomClearPx` under `MIC_ROW_CLEAR_PX` would put a rail over the orb.
    expect(CHAT_RAIL_METRICS.bottomClearPx).toBeGreaterThan(MIC_ROW_CLEAR_PX);
  });

  it('the orb geometry mirrored here still matches ChatPanel', () => {
    // `MIC_ROW_CLEAR_PX` is only honest while the composer uses these classes:
    // `pb-4` (16 px) under the row and an `h-20 w-20` (80 px) orb.
    const src = readFileSync(join(__dirname, '..', 'components/ChatPanel.tsx'), 'utf8');
    expect(src).toContain('pointer-events-auto relative mx-auto flex w-full max-w-2xl flex-col items-center gap-1.5 px-4 pb-4');
    expect(src).toContain('h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full');
    expect(MIC_ROW_CLEAR_PX).toBe(16 + 80);
  });
});
