/**
 * Sky view state + the drag/zoom maths, kept pure so it can be tested without
 * a DOM. `sky-orientation.ts` is the shared store the camera agent reads; this
 * module is where the limits live.
 */

export interface SkyView {
  /** deg, 0..360, 0 = north, 90 = east */
  az: number;
  /** deg, 0..90 — the visible dome only; never below the horizon */
  alt: number;
  /** deg, total field of view of the shorter screen axis */
  fov: number;
}

/** Tightest zoom (a big, close sky). */
export const SKY_FOV_MIN = 25;
/** Widest zoom (most of the visible dome at once). */
export const SKY_FOV_MAX = 120;
/** The view centre may sit on the horizon, never below it. */
export const SKY_ALT_MIN = 0;
/** The view centre may sit at the zenith, never past it. */
export const SKY_ALT_MAX = 90;

/** Look up-and-slightly-south, wide enough to feel like the whole sky. */
export const SKY_DEFAULT_VIEW: SkyView = { az: 180, alt: 40, fov: 95 };

export function wrapAzimuth(az: number): number {
  if (!Number.isFinite(az)) return SKY_DEFAULT_VIEW.az;
  return ((az % 360) + 360) % 360;
}

/** NaN falls back to the default; ±Infinity is treated as "as far as allowed". */
export function clampAltitude(alt: number): number {
  if (Number.isNaN(alt)) return SKY_DEFAULT_VIEW.alt;
  return Math.min(SKY_ALT_MAX, Math.max(SKY_ALT_MIN, alt));
}

export function clampFov(fov: number): number {
  if (Number.isNaN(fov)) return SKY_DEFAULT_VIEW.fov;
  return Math.min(SKY_FOV_MAX, Math.max(SKY_FOV_MIN, fov));
}

export function clampView(view: SkyView): SkyView {
  return {
    az: wrapAzimuth(view.az),
    alt: clampAltitude(view.alt),
    fov: clampFov(view.fov),
  };
}

/**
 * Degrees of sky per screen pixel at the view centre. Using the *shorter* axis
 * keeps the sense of drag identical in portrait and landscape.
 */
export function degreesPerPixel(fov: number, width: number, height: number): number {
  const span = Math.min(width, height);
  if (!(span > 0)) return 0;
  return fov / span;
}

/**
 * Drag-to-pan, "grab the sky" convention: the stars follow the finger, so the
 * view centre moves the opposite way. Azimuth wraps; altitude clamps to the
 * dome so a flick can never tip the sky past the horizon or over the zenith.
 */
export function dragView(
  view: SkyView,
  dxPx: number,
  dyPx: number,
  width: number,
  height: number,
): SkyView {
  if (!Number.isFinite(dxPx) || !Number.isFinite(dyPx)) return clampView(view);
  const perPx = degreesPerPixel(view.fov, width, height);
  return clampView({
    az: view.az - dxPx * perPx,
    // dragging down moves the sky down, i.e. we are looking higher up
    alt: view.alt + dyPx * perPx,
    fov: view.fov,
  });
}

/** Wheel / trackpad zoom. Returns `changed: false` at the limits so the caller
 *  can let the wheel scroll the page instead of trapping it. */
export function zoomView(view: SkyView, deltaY: number): { view: SkyView; changed: boolean } {
  if (!Number.isFinite(deltaY) || deltaY === 0) return { view: clampView(view), changed: false };
  // ~1.13x per 100 px notch, and the same feel on a trackpad's small deltas
  const next = clampFov(view.fov * Math.exp(deltaY * 0.0012));
  const changed = Math.abs(next - view.fov) > 1e-6;
  return { view: clampView({ ...view, fov: next }), changed };
}

/** Pinch zoom: the finger spread ratio maps straight onto the FOV ratio. */
export function pinchView(view: SkyView, startDist: number, dist: number): { view: SkyView; changed: boolean } {
  if (!(startDist > 0) || !(dist > 0) || !Number.isFinite(dist)) return { view: clampView(view), changed: false };
  const next = clampFov(view.fov * (startDist / dist));
  return { view: clampView({ ...view, fov: next }), changed: Math.abs(next - view.fov) > 1e-6 };
}
