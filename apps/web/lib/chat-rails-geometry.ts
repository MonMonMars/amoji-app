// Geometry for the two chat-room trigger rails (owner 2026-11-30).
//
// Owner: "while I select the button, you have blocked the view of the character
// … make the button one by one showing at the chat room, using very small
// number buttons, at the chat room left side or right side empty space".
//
// WHY A PURE MODULE: the stage host in `CompanionCanvas.tsx` is
// `absolute inset-0` (full-bleed), so its DOM rect is the whole viewport and a
// rect-vs-rect test against it would be meaningless. The thing that must stay
// uncovered is the PROJECTED CHARACTER COLUMN. That column is derivable from
// the camera the canvas actually uses, so this module owns that derivation and
// the rails are positioned from the same numbers:
//
//   CompanionCanvas.tsx: PerspectiveCamera(35°)  (vertical FOV)
//   lib/camera-frame.ts: dist = clamp(span * 3.25, 2.15, 3.45)
//                        → the nearest the camera ever gets is 2.15 m
//   visible height at 2.15 m = 2 * 2.15 * tan(35° / 2) ≈ 1.356 m
//   a relaxed standing arm span is taken as 0.48 m (worst case for an idle)
//
//   projected px width = (0.48 / 1.356) * viewportHeight ≈ 0.354 * height
//
// Note it does not depend on viewport width: the framing is vertical-FOV
// locked, so a taller phone shows the same metres larger in pixels. Centred on
// the torso, that gives the column below. Everything is in CSS px.

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** True when two rects share any area. Touching edges do not count. */
export function rectsIntersect(a: Rect, b: Rect): boolean {
  return (
    a.left < b.left + b.width &&
    b.left < a.left + a.width &&
    a.top < b.top + b.height &&
    b.top < a.top + a.height
  );
}

/**
 * Rail metrics, mirrored by the component's inline CSS.
 * `hit*` is the honest tap target (≥ 44 px at 375 px and wider, ~40 px on very
 * narrow phones); `chip*` is the visible numbered chip the owner sees.
 */
export const CHAT_RAIL_METRICS = {
  hitMin: 40,
  hitMax: 44,
  /** ~44 / 375 * 100 — clamps to 44 px from 375 px up. */
  hitVw: 11.74,
  chipMin: 20,
  chipMax: 22,
  /** ~22 / 375 * 100 — clamps to 22 px from 375 px up. */
  chipVw: 5.87,
  /** Space kept clear above the rails for the status plate / top bar. */
  topClearPx: 72,
  /** Space kept clear below the rails for the mic orb + input row. */
  bottomClearPx: 136,
} as const;

/**
 * Height of the composer's hero-mic row above the safe bottom, in CSS px.
 *
 * Mirrored from `ChatPanel.tsx`, which is the only place it is rendered:
 *   root `px-4 pb-4`      → 16 px of padding under the row
 *   hero button `h-20 w-20` → the 80 px orb
 * so the orb's top edge is 96 px above `env(safe-area-inset-bottom)`.
 *
 * WHY IT IS HERE: the owner's dead-mic report needed the question "is anything
 * sitting on top of the button?" answered with numbers, not a hunch. The rails
 * and the dense strips are positioned from `bottomClearPx`; this constant lets a
 * test state — and keep — the fact that they stop 40 px ABOVE the orb instead of
 * overlapping it (`tests/chat-mic-not-covered.test.ts`).
 */
export const MIC_ROW_CLEAR_PX = 96;

/** Camera constants the projected column is derived from. */
const FOV_DEG = 35;
/** Lower clamp of `upperBodyHome()` distance — the closest the camera gets. */
const NEAREST_HOME_DIST_M = 2.15;
/** Relaxed standing idle arm span; not a dance / arms-out pose. */
const IDLE_ARM_SPAN_M = 0.48;

const VISIBLE_HEIGHT_M = 2 * NEAREST_HOME_DIST_M * Math.tan((FOV_DEG * Math.PI) / 360);

export function railHitPx(width: number): number {
  const v = (CHAT_RAIL_METRICS.hitVw / 100) * width;
  return Math.min(CHAT_RAIL_METRICS.hitMax, Math.max(CHAT_RAIL_METRICS.hitMin, v));
}

export function railChipPx(width: number): number {
  const v = (CHAT_RAIL_METRICS.chipVw / 100) * width;
  return Math.min(CHAT_RAIL_METRICS.chipMax, Math.max(CHAT_RAIL_METRICS.chipMin, v));
}

/** Projected width of a standing idle, in CSS px, for a given viewport height. */
export function characterColumnWidthPx(height: number): number {
  return (IDLE_ARM_SPAN_M / VISIBLE_HEIGHT_M) * height;
}

// ── Dense library columns (owner 2026-12-08) ────────────────────────────────
//
// Owner: "Keep them but show all the buttons outside on the chat room. And show
// them with number." The pose library is 146 rows, so it cannot be a second
// 44 px rail column — there is no second margin. These two strips sit INBOARD of
// the shipped rails, in the air between the arm span and her torso, and they are
// capped so they can never reach her body: the width is derived from the torso
// half-width, the rail width and the gap, not chosen by eye.
//
// Sideways the silhouette is not the arm span (dances open the arms through that
// air) but the TORSO, so that is the rect this module guards against.

/** Shoulder width, metres — the part of her a strip must never cross. */
export const TORSO_WIDTH_M = 0.34;
/** Gap between a rail column and its dense strip. */
export const DENSE_RAIL_GAP_PX = 4;
/** Widest a dense strip is allowed to get, even on a desktop. */
export const DENSE_RAIL_MAX_PX = 40;
/** `48px` = widest rail (44) + gap (4). Conservative on narrow phones. */
export const DENSE_RAIL_LEFT_PX = CHAT_RAIL_METRICS.hitMax + DENSE_RAIL_GAP_PX;
/**
 * Half the torso, as a fraction of viewport height: `0.34 / 1.356 / 2`.
 * Used both here and in the component's CSS, so they cannot drift apart.
 */
export const TORSO_HALF_VH = (TORSO_WIDTH_M / VISIBLE_HEIGHT_M / 2) * 100;

/** Projected torso width in CSS px for a viewport height. */
export function torsoColumnWidthPx(height: number): number {
  return (TORSO_WIDTH_M / VISIBLE_HEIGHT_M) * height;
}

/** The rect her body occupies — the area a dense strip must never enter. */
export function torsoColumnRect(width: number, height: number): Rect {
  const w = Math.min(width, torsoColumnWidthPx(height));
  return { left: (width - w) / 2, top: 0, width: w, height };
}

/**
 * Available width for one dense strip: from just inboard of the rail up to the
 * torso edge, capped at `DENSE_RAIL_MAX_PX`. Zero when the phone leaves no
 * honest room (the component hides the strip below `DENSE_RAIL_MIN_PX`).
 */
export function denseRailWidthPx(width: number, height: number): number {
  const room = (width - torsoColumnWidthPx(height)) / 2 - DENSE_RAIL_LEFT_PX;
  return Math.max(0, Math.min(DENSE_RAIL_MAX_PX, room));
}

/** The CSS the component applies, built from the constants above. */
export const DENSE_RAIL_WIDTH_CSS =
  `min(${DENSE_RAIL_MAX_PX}px, max(0px, calc(50vw - ${TORSO_HALF_VH.toFixed(4)}vh - ${DENSE_RAIL_LEFT_PX}px)))`;

export interface ChatDenseRailLayout {
  /** Available strip width (may be 0 — then no strip is rendered). */
  widthPx: number;
  columnTop: number;
  columnHeight: number;
  leftDense: Rect;
  rightDense: Rect;
  /** Her body — the strips are placed to stay outside this. */
  torsoColumn: Rect;
  /** The 2D face card — strips are hidden entirely on a face-only companion. */
  faceColumn: Rect;
}

/**
 * Dense-strip placement for one viewport. The component applies the same
 * numbers (CSS `min/max/calc` from the constants), so a test here is a test of
 * the real placement.
 */
export function chatDenseRailLayout({
  width,
  height,
  safeTop = 0,
  safeBottom = 0,
  safeLeft = 0,
  safeRight = 0,
}: ChatRailLayoutInput): ChatDenseRailLayout {
  const columnTop = Math.min(height, safeTop + CHAT_RAIL_METRICS.topClearPx);
  const columnBottom = Math.max(columnTop, height - safeBottom - CHAT_RAIL_METRICS.bottomClearPx);
  const columnHeight = columnBottom - columnTop;
  const torsoColumn = torsoColumnRect(width, height);
  // The width that fits between the rail and her torso on THIS viewport.
  const room = torsoColumn.left - (safeLeft + DENSE_RAIL_LEFT_PX);
  const widthPx = Math.max(0, Math.min(DENSE_RAIL_MAX_PX, room));
  const leftDense: Rect = { left: safeLeft + DENSE_RAIL_LEFT_PX, top: columnTop, width: widthPx, height: columnHeight };
  const rightDense: Rect = {
    left: width - safeRight - DENSE_RAIL_LEFT_PX - widthPx,
    top: columnTop,
    width: widthPx,
    height: columnHeight,
  };
  return {
    widthPx,
    columnTop,
    columnHeight,
    leftDense,
    rightDense,
    torsoColumn,
    faceColumn: faceColumnRect(width, height),
  };
}

/** Narrower than this the numbers stop being readable: hide, keep the trigger. */
export const DENSE_RAIL_MIN_PX = 26;

export interface ChatRailLayoutInput {
  width: number;
  height: number;
  safeTop?: number;
  safeBottom?: number;
  safeLeft?: number;
  safeRight?: number;
}

export interface ChatRailLayout {
  /** Tap-target edge length (≥ 44 px at 375 px and wider). */
  hitPx: number;
  /** Visible numbered chip edge length ("very small"). */
  chipPx: number;
  /** Scroll container's vertical band. */
  columnTop: number;
  columnHeight: number;
  /** Tap columns, flush to the viewport edges (respecting safe-area insets). */
  leftHit: Rect;
  rightHit: Rect;
  /** Visible chips, centred inside their tap columns. */
  leftChip: Rect;
  rightChip: Rect;
  /** Projected standing idle — the area the rails must never cover. */
  characterColumn: Rect;
}

/**
 * Rail geometry for one viewport. The component applies the same numbers via
 * inline styles, so a test on this function is a test of the real placement.
 */
export function chatRailLayout({
  width,
  height,
  safeTop = 0,
  safeBottom = 0,
  safeLeft = 0,
  safeRight = 0,
}: ChatRailLayoutInput): ChatRailLayout {
  const hitPx = railHitPx(width);
  const chipPx = railChipPx(width);
  const columnTop = Math.min(height, safeTop + CHAT_RAIL_METRICS.topClearPx);
  const columnBottom = Math.max(columnTop, height - safeBottom - CHAT_RAIL_METRICS.bottomClearPx);
  const columnHeight = columnBottom - columnTop;

  const leftHit: Rect = { left: safeLeft, top: columnTop, width: hitPx, height: columnHeight };
  const rightHit: Rect = {
    left: width - safeRight - hitPx,
    top: columnTop,
    width: hitPx,
    height: columnHeight,
  };
  const inset = (hitPx - chipPx) / 2;
  const leftChip: Rect = {
    left: leftHit.left + inset,
    top: columnTop,
    width: chipPx,
    height: columnHeight,
  };
  const rightChip: Rect = {
    left: rightHit.left + inset,
    top: columnTop,
    width: chipPx,
    height: columnHeight,
  };

  const charWidth = Math.min(width, characterColumnWidthPx(height));
  const characterColumn: Rect = {
    left: (width - charWidth) / 2,
    top: 0,
    width: charWidth,
    height,
  };

  return {
    hitPx,
    chipPx,
    columnTop,
    columnHeight,
    leftHit,
    rightHit,
    leftChip,
    rightChip,
    characterColumn,
  };
}

// ── 2D face (Pixel / Mira) ──────────────────────────────────────────────────
//
// The face2d canvas is NOT camera-projected; it is a fixed CSS box on a wide
// layout (`w-[min(calc(100vw-6rem),26rem)] h-[min(56vh,26rem)]`, centred). The
// 3D derivation above would be meaningless here, so the face box is derived
// directly from those class values.
//
// Owner history: he has twice reported UI covering the character. At the old
// `86vw` width the face reached to 27 px from each edge on a 390 px phone — a
// 44 px rail column overlapped it by ~17 px. The box now leaves a 48 px gutter
// on each side (`6rem` total = 2 × 48), which is wider than the tap column at
// every phone width: 48 px gutter vs 44 px hit (40 px at 320 px).

/** Gutter kept clear on EACH side of the 2D face box (px). Mirrors `6rem`. */
export const FACE_RAIL_GUTTER_PX = 48;
/** `26rem` — the same max the face wrappers use. */
export const FACE_BOX_MAX_PX = 416;
/** `56vh` — the same height cap the face wrappers use. */
export const FACE_BOX_HEIGHT_VH = 0.56;

/** The rect the 2D face actually occupies, for one viewport. */
export function faceColumnRect(width: number, height: number): Rect {
  const w = Math.max(0, Math.min(width - 2 * FACE_RAIL_GUTTER_PX, FACE_BOX_MAX_PX));
  const h = Math.max(0, Math.min(height * FACE_BOX_HEIGHT_VH, FACE_BOX_MAX_PX));
  return {
    left: (width - w) / 2,
    top: (height - h) / 2,
    width: w,
    height: h,
  };
}

