// J-131 (owner 2026-12-13) — procedural underwater scenes for the two swimming
// idle poses.
//
// Owner, verbatim:
//   「idle 1 and 2 is floating under water idle pose. Please make few underwater
//    background and add water bubble and fishes swimming around and use these
//    swimming idle pose.」
// Asked whether the art should be drawn in code or shipped as images, he chose
// PROCEDURAL: animated bubbles and drifting fish drawn in code, no image assets.
//
// WHAT THIS MODULE IS
// The whole scene as data + two pure functions: `stepUnderwater()` advances it,
// `drawUnderwater()` paints it. No DOM, no React, no timers — the component
// (`components/UnderwaterScene.tsx`) owns those, so every rule below is testable
// without a browser.
//
// PHONE BUDGET (60 fps)
//   • 22 bubbles + 6 fish + 26 motes + 3 light shafts = 57 shapes a frame,
//     which is a fraction of the existing `SceneFX` particle layer (46–90).
//   • ALL arrays are allocated once in `createUnderwaterScene()`. `step` and
//     `draw` mutate in place and never build an array, object or gradient per
//     frame; the two gradients are built once per resize.
//   • The layer is a plain 2D canvas at capped DPR — no WebGL context, no
//     shader, so entering the pose cannot cost a shader compile or lose a
//     context.
//
// VISUAL ONLY
// Nothing here reads or writes the skip/pose/camera state. It paints behind the
// character and is `pointer-events-none`.

import { idleRailClipIdAt } from './idle-rail-ship-set';

/**
 * The two rail numbers whose poses float: he named `1` and `2` as the swimming
 * idles. Derived through the ship set so a future re-order moves the gate with
 * the number he reads instead of silently painting water over a dance.
 */
export const UNDERWATER_IDLE_RAIL_NUMBERS: readonly number[] = [1, 2] as const;

export function underwaterIdleClipIds(): string[] {
  return UNDERWATER_IDLE_RAIL_NUMBERS
    .map((n) => idleRailClipIdAt(n))
    .filter((id): id is string => Boolean(id));
}

/** True when the clip on stage is one of the two swimming idles. */
export function isUnderwaterIdle(clipId: string | null | undefined): boolean {
  if (!clipId) return false;
  return underwaterIdleClipIds().includes(clipId);
}

export type UnderwaterSceneId = 'reef' | 'abyss';

interface ScenePalette {
  /** Full-frame tint drawn over the backdrop (rgba). */
  tint: string;
  /** Vertical water gradient: surface light → depth. */
  top: string;
  bottom: string;
  bubble: string;
  mote: string;
  fish: readonly string[];
  /** Crepuscular shafts, faint and warm at the reef, cold and narrow abyss. */
  shaft: string;
  fishSpeed: readonly [number, number];
}

/**
 * Two scenes, one per swimming pose: `1` is a bright shallow reef, `2` is the
 * deep cold abyss. `abyss` deliberately matches the palette of the painted
 * `bgAbyss` backdrop so the room does not fight the character.
 */
export const UNDERWATER_SCENES: Record<UnderwaterSceneId, ScenePalette> = {
  reef: {
    tint: 'rgba(8, 74, 96, 0.30)',
    top: 'rgba(56, 189, 248, 0.20)',
    bottom: 'rgba(4, 47, 74, 0.42)',
    bubble: 'rgba(224, 252, 255, 0.75)',
    mote: 'rgba(186, 230, 253, 0.42)',
    fish: ['245, 158, 11', '251, 146, 60', '125, 211, 252', '253, 224, 71'],
    shaft: 'rgba(186, 240, 255, 0.10)',
    fishSpeed: [14, 34],
  },
  abyss: {
    tint: 'rgba(6, 24, 58, 0.42)',
    top: 'rgba(30, 64, 175, 0.24)',
    bottom: 'rgba(2, 10, 32, 0.55)',
    bubble: 'rgba(191, 219, 254, 0.62)',
    mote: 'rgba(147, 197, 253, 0.30)',
    fish: ['56, 189, 248', '129, 140, 248', '45, 212, 191', '196, 181, 253'],
    shaft: 'rgba(147, 197, 253, 0.07)',
    fishSpeed: [8, 20],
  },
};

/**
 * Which scene a rail number gets. 1 → bright reef, 2 → deep abyss; anything else
 * is not underwater at all (`isUnderwaterIdle` is the gate the caller uses).
 */
export function underwaterSceneForRailNumber(railNum: number): UnderwaterSceneId | null {
  if (!UNDERWATER_IDLE_RAIL_NUMBERS.includes(railNum)) return null;
  return railNum === 1 ? 'reef' : 'abyss';
}

export function underwaterSceneForClipId(clipId: string | null | undefined): UnderwaterSceneId | null {
  if (!clipId) return null;
  const clips = underwaterIdleClipIds();
  const i = clips.indexOf(clipId);
  if (i < 0) return null;
  return underwaterSceneForRailNumber(UNDERWATER_IDLE_RAIL_NUMBERS[i]!);
}

// ─── counts (the ledger quotes these) ────────────────────────────────────────

export const UNDERWATER_BUBBLE_COUNT = 22;
export const UNDERWATER_FISH_COUNT = 6;
export const UNDERWATER_MOTE_COUNT = 26;
export const UNDERWATER_SHAFT_COUNT = 3;

/** Fade in/out length. Long enough that entering the pose does not pop. */
export const UNDERWATER_FADE_MS = 900;
/** Below this the layer is invisible, so the loop can stop entirely. */
export const UNDERWATER_MIN_ALPHA = 0.004;

// ─── scene state ─────────────────────────────────────────────────────────────

export interface UnderwaterBubble {
  x: number;
  y: number;
  r: number;
  /** px per second, upward. */
  vy: number;
  phase: number;
  /** Horizontal wobble, px per second. */
  drift: number;
}

export interface UnderwaterFish {
  x: number;
  y: number;
  /** Body half-width in px. */
  size: number;
  /** px per second. */
  vx: number;
  phase: number;
  /** Vertical sway in px per second. */
  sway: number;
  /** Index into the palette's fish hue list. */
  hue: number;
  /** 0 = far (small, faint), 1 = near. */
  depth: number;
}

export interface UnderwaterMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
}

export interface UnderwaterScene {
  id: UnderwaterSceneId;
  w: number;
  h: number;
  t: number;
  bubbles: UnderwaterBubble[];
  fish: UnderwaterFish[];
  motes: UnderwaterMote[];
  /**
   * One `rgba(...)` fill per fish, built once with the fish. Alpha depends only
   * on `depth`, which never changes, so a frame needs no string building.
   */
  fishStyles: string[];
  /** Built once per resize; reused every frame. */
  surface: CanvasGradient | null;
  depth: CanvasGradient | null;
}

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/**
 * Allocate the scene ONCE. `w`/`h` are the CSS pixel size of the layer; a later
 * resize calls `resizeUnderwater`, which repositions the same objects rather
 * than replacing the arrays.
 */
export function createUnderwaterScene(id: UnderwaterSceneId, w: number, h: number): UnderwaterScene {
  const pal = UNDERWATER_SCENES[id];
  const width = Math.max(1, w);
  const height = Math.max(1, h);

  const bubbles: UnderwaterBubble[] = [];
  for (let i = 0; i < UNDERWATER_BUBBLE_COUNT; i += 1) {
    bubbles.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: rand(1.4, 4.6),
      vy: rand(9, 26),
      phase: Math.random() * Math.PI * 2,
      drift: rand(3, 11),
    });
  }

  const fish: UnderwaterFish[] = [];
  for (let i = 0; i < UNDERWATER_FISH_COUNT; i += 1) {
    const depth = i / Math.max(1, UNDERWATER_FISH_COUNT - 1);
    fish.push({
      x: Math.random() * width,
      y: rand(height * 0.12, height * 0.88),
      size: rand(5, 8) + depth * 7,
      vx: rand(pal.fishSpeed[0], pal.fishSpeed[1]) * (Math.random() < 0.5 ? -1 : 1),
      phase: Math.random() * Math.PI * 2,
      sway: rand(4, 12),
      hue: i % pal.fish.length,
      depth,
    });
  }

  const motes: UnderwaterMote[] = [];
  for (let i = 0; i < UNDERWATER_MOTE_COUNT; i += 1) {
    motes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: rand(0.5, 1.5),
      vx: rand(-5, 5),
      vy: rand(-7, -1),
    });
  }

  const fishStyles = fish.map(
    (f) => `rgba(${pal.fish[f.hue] ?? '255, 255, 255'}, ${0.35 + f.depth * 0.4})`,
  );

  return {
    id,
    w: width,
    h: height,
    t: 0,
    bubbles,
    fish,
    motes,
    fishStyles,
    surface: null,
    depth: null,
  };
}

/** Reposition (never reallocate) for a new layer size. */
export function resizeUnderwater(scene: UnderwaterScene, w: number, h: number): void {
  const width = Math.max(1, w);
  const height = Math.max(1, h);
  if (width === scene.w && height === scene.h) return;
  const sx = width / scene.w;
  const sy = height / scene.h;
  for (const b of scene.bubbles) {
    b.x *= sx;
    b.y *= sy;
  }
  for (const f of scene.fish) {
    f.x *= sx;
    f.y *= sy;
  }
  for (const m of scene.motes) {
    m.x *= sx;
    m.y *= sy;
  }
  scene.w = width;
  scene.h = height;
  scene.surface = null;
  scene.depth = null;
}

/**
 * Advance the scene by `dt` seconds. Mutates in place: no allocation, no array
 * growth, no garbage. `dt` is clamped by the caller (the component caps it at
 * 50 ms like `SceneFX` does) so a backgrounded tab cannot teleport the fish.
 */
export function stepUnderwater(scene: UnderwaterScene, dt: number): void {
  if (!(dt > 0)) return;
  scene.t += dt;
  const { w, h } = scene;

  for (const b of scene.bubbles) {
    b.phase += dt * 1.6;
    b.y -= b.vy * dt;
    b.x += Math.sin(b.phase) * b.drift * dt;
    if (b.y < -b.r * 2) {
      b.y = h + b.r * 2;
      b.x = Math.random() * w;
    } else if (b.x < -8) b.x = w + 8;
    else if (b.x > w + 8) b.x = -8;
  }

  for (const f of scene.fish) {
    f.phase += dt * (0.7 + f.depth * 0.5);
    f.x += f.vx * dt;
    f.y += Math.sin(f.phase) * f.sway * dt;
    const margin = f.size * 3;
    if (f.vx > 0 && f.x > w + margin) f.x = -margin;
    else if (f.vx < 0 && f.x < -margin) f.x = w + margin;
    if (f.y < h * 0.06) f.y = h * 0.06;
    else if (f.y > h * 0.94) f.y = h * 0.94;
  }

  for (const m of scene.motes) {
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    if (m.y < -4) {
      m.y = h + 4;
      m.x = Math.random() * w;
    }
    if (m.x < -4) m.x = w + 4;
    else if (m.x > w + 4) m.x = -4;
  }
}

/**
 * Paint the scene at `alpha` (0…1). Gradients are cached on the scene and
 * rebuilt only when its size changed, so a frame allocates nothing.
 */
export function drawUnderwater(
  ctx: CanvasRenderingContext2D,
  scene: UnderwaterScene,
  alpha: number,
): void {
  if (alpha <= UNDERWATER_MIN_ALPHA) return;
  const pal = UNDERWATER_SCENES[scene.id];
  const { w, h } = scene;

  ctx.globalAlpha = alpha;
  ctx.fillStyle = pal.tint;
  ctx.fillRect(0, 0, w, h);

  if (!scene.surface) {
    const surface = ctx.createLinearGradient(0, 0, 0, h);
    surface.addColorStop(0, pal.top);
    surface.addColorStop(1, pal.bottom);
    scene.surface = surface;
  }
  if (!scene.depth) {
    const depth = ctx.createLinearGradient(w, 0, w * 0.15, 0);
    depth.addColorStop(0, 'rgba(0,0,0,0.22)');
    depth.addColorStop(0.55, 'rgba(0,0,0,0.06)');
    depth.addColorStop(1, 'rgba(0,0,0,0)');
    scene.depth = depth;
  }
  ctx.fillStyle = scene.surface!;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = scene.depth!;
  ctx.fillRect(0, 0, w, h);

  // Light shafts: three slow, wide bands leaning left.
  ctx.strokeStyle = pal.shaft;
  ctx.lineWidth = Math.max(10, w * 0.07);
  for (let i = 0; i < UNDERWATER_SHAFT_COUNT; i += 1) {
    const sway = Math.sin(scene.t * 0.22 + i * 1.9) * w * 0.04;
    const x = ((i + 0.5) / UNDERWATER_SHAFT_COUNT) * w + sway;
    ctx.beginPath();
    ctx.moveTo(x, -h * 0.05);
    ctx.lineTo(x + w * 0.16, h * 1.05);
    ctx.stroke();
  }

  // Particulate.
  ctx.fillStyle = pal.mote;
  for (const m of scene.motes) {
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fish: body + tail, drawn with plain maths (no transform stack). The fill
  // string was built once with the fish, so a frame allocates nothing.
  for (let i = 0; i < scene.fish.length; i += 1) {
    const f = scene.fish[i]!;
    const dir = f.vx >= 0 ? 1 : -1;
    const bodyX = f.size;
    const bodyY = f.size * 0.52;
    ctx.fillStyle = scene.fishStyles[i] ?? pal.bubble;
    ctx.beginPath();
    ctx.ellipse(f.x, f.y, bodyX, bodyY, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    const tail = f.size * 1.5;
    ctx.moveTo(f.x - dir * bodyX * 0.85, f.y);
    ctx.lineTo(f.x - dir * tail, f.y - bodyY * 0.8);
    ctx.lineTo(f.x - dir * tail, f.y + bodyY * 0.8);
    ctx.closePath();
    ctx.fill();
  }

  // Bubbles: hollow, with a wet highlight.
  ctx.strokeStyle = pal.bubble;
  ctx.lineWidth = 1;
  for (const b of scene.bubbles) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.35, Math.max(0.4, b.r * 0.28), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
}

// ─── lifecycle predicates ────────────────────────────────────────────────────

export type UnderwaterRunMode = 'off' | 'still' | 'animate';

/**
 * Whether the layer should do anything at all.
 *   • off     — the pose is not a swimming one, or the tab is hidden;
 *   • still   — `prefers-reduced-motion`: one static frame, no animation;
 *   • animate — the normal case.
 */
export function underwaterRunMode(input: {
  active: boolean;
  hidden: boolean;
  reducedMotion: boolean;
  /** J-157 chat-room slim: freeze fish/bubbles on phone-class devices. */
  slim?: boolean;
}): UnderwaterRunMode {
  if (!input.active || input.hidden) return 'off';
  return input.reducedMotion || input.slim ? 'still' : 'animate';
}

/** Move the layer's opacity one frame toward `target` (0 or 1). */
export function underwaterFade(opacity: number, target: 0 | 1, dtMs: number): number {
  if (!Number.isFinite(dtMs) || dtMs <= 0) return opacity;
  const step = Math.min(1, dtMs / UNDERWATER_FADE_MS);
  const next = opacity + (target > opacity ? step : -step);
  return Math.min(1, Math.max(0, next));
}

/** Counts, for the ledger and the tests — never spare copies of the scene. */
export function underwaterParticleCounts(): {
  bubbles: number;
  fish: number;
  motes: number;
  shafts: number;
  total: number;
} {
  return {
    bubbles: UNDERWATER_BUBBLE_COUNT,
    fish: UNDERWATER_FISH_COUNT,
    motes: UNDERWATER_MOTE_COUNT,
    shafts: UNDERWATER_SHAFT_COUNT,
    total:
      UNDERWATER_BUBBLE_COUNT + UNDERWATER_FISH_COUNT + UNDERWATER_MOTE_COUNT + UNDERWATER_SHAFT_COUNT,
  };
}
