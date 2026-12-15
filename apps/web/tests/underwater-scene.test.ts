/**
 * J-131 (owner 2026-12-13) — procedural underwater scenes for idle 1 and 2.
 *
 * Owner, verbatim:
 *   「idle 1 and 2 is floating under water idle pose. Please make few underwater
 *    background and add water bubble and fishes swimming around and use these
 *    swimming idle pose.」
 * Asked how the art should be made, he chose PROCEDURAL (drawn in code, no image
 * assets), so these tests pin the properties that make that affordable on a
 * phone: it only runs for the two swimming poses, it allocates once, it pauses
 * when hidden, and reduced motion gets a static frame.
 */
import { describe, expect, it } from 'vitest';

import { idleRailClipIdAt } from '../lib/idle-rail-ship-set';
import {
  createUnderwaterScene,
  drawUnderwater,
  isUnderwaterIdle,
  resizeUnderwater,
  stepUnderwater,
  UNDERWATER_BUBBLE_COUNT,
  UNDERWATER_FADE_MS,
  UNDERWATER_FISH_COUNT,
  UNDERWATER_IDLE_RAIL_NUMBERS,
  UNDERWATER_MIN_ALPHA,
  UNDERWATER_MOTE_COUNT,
  UNDERWATER_SHAFT_COUNT,
  underwaterFade,
  underwaterIdleClipIds,
  underwaterParticleCounts,
  underwaterRunMode,
  underwaterSceneForClipId,
  underwaterSceneForRailNumber,
} from '../lib/underwater';

describe('J-131 — water only for the two swimming poses', () => {
  it('derives the clips from rail 1 and rail 2, not from a copied list', () => {
    expect(UNDERWATER_IDLE_RAIL_NUMBERS).toEqual([1, 2]);
    expect(underwaterIdleClipIds()).toEqual([idleRailClipIdAt(1), idleRailClipIdAt(2)]);
    expect(underwaterIdleClipIds()).toEqual(['lib_C113', 'lib_C114']);
  });

  it('activates for 1 and 2 only', () => {
    expect(isUnderwaterIdle('lib_C113')).toBe(true);
    expect(isUnderwaterIdle('lib_C114')).toBe(true);
    // The other six survivors of the prune, and everything else, stay dry.
    for (const dry of ['TaDa', 'lib_C158', 'lib_C159', 'IdleRpmFStanding001', 'Bow']) {
      expect(isUnderwaterIdle(dry), dry).toBe(false);
    }
    expect(isUnderwaterIdle(null)).toBe(false);
    expect(isUnderwaterIdle(undefined)).toBe(false);
    expect(isUnderwaterIdle('')).toBe(false);
  });

  it('gives each swimming pose its own scene', () => {
    expect(underwaterSceneForRailNumber(1)).toBe('reef');
    expect(underwaterSceneForRailNumber(2)).toBe('abyss');
    expect(underwaterSceneForRailNumber(3)).toBeNull();
    expect(underwaterSceneForRailNumber(19)).toBeNull();
    expect(underwaterSceneForClipId('lib_C113')).toBe('reef');
    expect(underwaterSceneForClipId('lib_C114')).toBe('abyss');
    expect(underwaterSceneForClipId('Bow')).toBeNull();
  });
});

describe('J-131 — the scene allocates once and never grows', () => {
  it('allocates its arrays once, with the documented counts', () => {
    const scene = createUnderwaterScene('reef', 390, 844);
    expect(scene.bubbles).toHaveLength(UNDERWATER_BUBBLE_COUNT);
    expect(scene.fish).toHaveLength(UNDERWATER_FISH_COUNT);
    expect(scene.motes).toHaveLength(UNDERWATER_MOTE_COUNT);
    expect(underwaterParticleCounts()).toEqual({
      bubbles: 22,
      fish: 6,
      motes: 26,
      shafts: 3,
      total: UNDERWATER_BUBBLE_COUNT + UNDERWATER_FISH_COUNT + UNDERWATER_MOTE_COUNT + UNDERWATER_SHAFT_COUNT,
    });
    expect(underwaterParticleCounts().total).toBe(57);
    expect(UNDERWATER_SHAFT_COUNT).toBe(3);
  });

  it('advances 600 frames without allocating, replacing or growing an array', () => {
    const scene = createUnderwaterScene('abyss', 375, 667);
    const bubbles = scene.bubbles;
    const fish = scene.fish;
    const motes = scene.motes;
    const firstBubble = scene.bubbles[0];
    for (let i = 0; i < 600; i += 1) stepUnderwater(scene, 1 / 60);
    // Same arrays, same object identities, same lengths: the render loop must
    // never build per-frame garbage.
    expect(scene.bubbles).toBe(bubbles);
    expect(scene.fish).toBe(fish);
    expect(scene.motes).toBe(motes);
    expect(scene.bubbles[0]).toBe(firstBubble);
    expect(scene.bubbles).toHaveLength(UNDERWATER_BUBBLE_COUNT);
    expect(scene.fish).toHaveLength(UNDERWATER_FISH_COUNT);
    expect(scene.motes).toHaveLength(UNDERWATER_MOTE_COUNT);
  });

  it('a resize repositions the same particles instead of rebuilding them', () => {
    const scene = createUnderwaterScene('reef', 390, 844);
    const bubbles = scene.bubbles;
    const fish = scene.fish;
    resizeUnderwater(scene, 195, 422);
    expect(scene.bubbles).toBe(bubbles);
    expect(scene.fish).toBe(fish);
    expect(scene.w).toBe(195);
    expect(scene.h).toBe(422);
    for (const b of scene.bubbles) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x).toBeLessThanOrEqual(195);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.y).toBeLessThanOrEqual(422);
    }
  });

  it('bubbles rise, fish travel, and both stay inside the layer', () => {
    const scene = createUnderwaterScene('reef', 400, 800);
    const b = scene.bubbles[0]!;
    const startY = b.y;
    const f = scene.fish[0]!;
    const startX = f.x;
    stepUnderwater(scene, 0.5);
    expect(b.y).toBeLessThan(startY);
    expect(f.x).not.toBe(startX);
    for (let i = 0; i < 2000; i += 1) {
      stepUnderwater(scene, 1 / 60);
      for (const bubble of scene.bubbles) {
        expect(bubble.y).toBeGreaterThan(-20);
        expect(bubble.y).toBeLessThan(800 + 20);
      }
      for (const one of scene.fish) {
        expect(one.y).toBeGreaterThanOrEqual(800 * 0.05);
        expect(one.y).toBeLessThanOrEqual(800 * 0.95);
      }
    }
  });

  it('a zero or negative delta changes nothing', () => {
    const scene = createUnderwaterScene('reef', 300, 600);
    const snapshot = JSON.stringify(scene.bubbles);
    stepUnderwater(scene, 0);
    stepUnderwater(scene, -1);
    expect(JSON.stringify(scene.bubbles)).toBe(snapshot);
  });
});

describe('J-131 — pausing, reduced motion and the fade', () => {
  it('is off when the pose is not active, and off while the tab is hidden', () => {
    expect(underwaterRunMode({ active: false, hidden: false, reducedMotion: false })).toBe('off');
    expect(underwaterRunMode({ active: false, hidden: true, reducedMotion: false })).toBe('off');
    // Hidden tab: no rAF work at all, even though the pose is still active.
    expect(underwaterRunMode({ active: true, hidden: true, reducedMotion: false })).toBe('off');
  });

  it('still animates normally, and is a static frame under reduced motion', () => {
    expect(underwaterRunMode({ active: true, hidden: false, reducedMotion: false })).toBe('animate');
    expect(underwaterRunMode({ active: true, hidden: false, reducedMotion: true })).toBe('still');
  });

  it('J-157 slim freezes motion the same way reduced-motion does', () => {
    expect(
      underwaterRunMode({
        active: true,
        hidden: false,
        reducedMotion: false,
        slim: true,
      }),
    ).toBe('still');
  });

  it('fades in over ~0.9 s and out again, never popping', () => {
    expect(UNDERWATER_FADE_MS).toBe(900);
    let a = 0;
    let frames = 0;
    while (a < 1 && frames < 200) {
      a = underwaterFade(a, 1, 16);
      frames += 1;
    }
    expect(a).toBe(1);
    // 900 ms at 16 ms a frame is ~57 frames — visible glide, under a second.
    expect(frames).toBeGreaterThan(50);
    expect(frames).toBeLessThan(65);

    let b = 1;
    let outFrames = 0;
    while (b > 0 && outFrames < 200) {
      b = underwaterFade(b, 0, 16);
      outFrames += 1;
    }
    expect(b).toBe(0);
    expect(outFrames).toBeGreaterThan(50);
  });

  it('clamps and ignores a nonsense frame time', () => {
    expect(underwaterFade(0.5, 1, 0)).toBe(0.5);
    expect(underwaterFade(0.5, 1, Number.NaN)).toBe(0.5);
    expect(underwaterFade(0.99, 1, 10_000)).toBe(1);
    expect(underwaterFade(0.01, 0, 10_000)).toBe(0);
    expect(underwaterFade(0, 0, 16)).toBe(0);
  });
});

/** Minimal 2D context stub — counts work so "no per-frame allocation" is checkable. */
function stubCtx() {
  const counts = { gradients: 0, arc: 0, ellipse: 0, fill: 0, stroke: 0, fillRect: 0 };
  const gradient = { addColorStop: () => undefined };
  const ctx = {
    globalAlpha: 1,
    fillStyle: '' as unknown,
    strokeStyle: '' as unknown,
    lineWidth: 1,
    createLinearGradient: () => {
      counts.gradients += 1;
      return gradient;
    },
    fillRect: () => {
      counts.fillRect += 1;
    },
    beginPath: () => undefined,
    closePath: () => undefined,
    moveTo: () => undefined,
    lineTo: () => undefined,
    arc: () => {
      counts.arc += 1;
    },
    ellipse: () => {
      counts.ellipse += 1;
    },
    fill: () => {
      counts.fill += 1;
    },
    stroke: () => {
      counts.stroke += 1;
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, counts };
}

describe('J-131 — the paint costs 57 shapes and builds its gradients once', () => {
  it('draws every particle and caches the two gradients', () => {
    const scene = createUnderwaterScene('reef', 390, 844);
    const { ctx, counts } = stubCtx();
    drawUnderwater(ctx, scene, 1);
    const first = { ...counts };
    // 22 bubbles (x2 arcs: ring + highlight) + 6 fish ellipses + 26 motes.
    expect(first.arc).toBe(UNDERWATER_BUBBLE_COUNT * 2 + UNDERWATER_MOTE_COUNT);
    expect(first.ellipse).toBe(UNDERWATER_FISH_COUNT);
    expect(first.gradients).toBe(2);
    expect(first.fillRect).toBeGreaterThanOrEqual(3);

    drawUnderwater(ctx, scene, 1);
    // A second frame allocates NOTHING new: gradients are cached on the scene.
    expect(counts.gradients).toBe(2);
    expect(counts.arc).toBe(first.arc * 2);
  });

  it('does no work at all when it is effectively invisible', () => {
    const scene = createUnderwaterScene('abyss', 390, 844);
    const { ctx, counts } = stubCtx();
    drawUnderwater(ctx, scene, UNDERWATER_MIN_ALPHA);
    drawUnderwater(ctx, scene, 0);
    expect(counts).toEqual({ gradients: 0, arc: 0, ellipse: 0, fill: 0, stroke: 0, fillRect: 0 });
  });
});
