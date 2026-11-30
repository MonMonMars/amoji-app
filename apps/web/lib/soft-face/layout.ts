// Soft face — geometry derived from the actual drawing buffer.
//
// THE aspect-ratio rule: every radius is a multiple of `s = min(w, h)`.
// The buffer is sized from the canvas CSS box (see `softFaceBackingSize`), so
// the buffer→CSS transform is uniform and a circle stays a circle at 1:1, 3:4,
// 4:3 and 9:16. An earlier face attempt assumed a square box and produced oval
// pupils; that class of bug is measured numerically in
// tests/soft-face.test.ts (layout radii + recorded draw extents).

export interface SoftFaceLayout {
  w: number;
  h: number;
  /** The uniform scale everything is derived from. */
  s: number;
  cx: number;
  cy: number;
  headCx: number;
  headCy: number;
  headRx: number;
  headRy: number;
  foreheadY: number;
  chinY: number;
  eyeY: number;
  eyeDx: number;
  eyeHalfW: number;
  eyeHalfH: number;
  irisR: number;
  pupilR: number;
  browY: number;
  browHalfW: number;
  noseY: number;
  mouthY: number;
  mouthHalfW: number;
  lipThickness: number;
  cheekY: number;
  cheekDx: number;
  cheekRx: number;
  cheekRy: number;
  hairRx: number;
  hairRy: number;
  hairCy: number;
}

/**
 * Backing-store size for a CSS box. Keeps the buffer aspect equal to the box
 * aspect (within one device pixel) and caps DPR at 3 so a 3× phone stays sharp
 * without a 4× buffer on a desktop monitor.
 */
export function softFaceBackingSize(
  cssWidth: number,
  cssHeight: number,
  dpr: number,
): { width: number; height: number; dpr: number } {
  const ratio = Math.max(1, Math.min(3, Number.isFinite(dpr) ? dpr : 1));
  const w = Math.max(1, Number.isFinite(cssWidth) && cssWidth > 0 ? cssWidth : 1);
  const h = Math.max(1, Number.isFinite(cssHeight) && cssHeight > 0 ? cssHeight : 1);
  return {
    width: Math.max(1, Math.round(w * ratio)),
    height: Math.max(1, Math.round(h * ratio)),
    dpr: ratio,
  };
}

/** Callers that care about allocation pass a reusable `out` (the painter does). */
export function layoutSoftFace(w: number, h: number, out?: SoftFaceLayout): SoftFaceLayout {
  const width = Math.max(1, Number.isFinite(w) ? w : 1);
  const height = Math.max(1, Number.isFinite(h) ? h : 1);
  const s = Math.min(width, height);
  const target = out ?? ({} as SoftFaceLayout);
  target.w = width;
  target.h = height;
  target.s = s;
  target.cx = width / 2;
  target.cy = height / 2;
  target.headCx = width / 2;
  target.headCy = height / 2 - s * 0.015;
  target.headRx = s * 0.222;
  target.headRy = s * 0.282;
  target.foreheadY = target.headCy - target.headRy;
  target.chinY = target.headCy + target.headRy * 0.94;
  target.eyeY = target.headCy - s * 0.012;
  target.eyeDx = s * 0.098;
  target.eyeHalfW = s * 0.068;
  target.eyeHalfH = s * 0.046;
  target.irisR = s * 0.0325;
  target.pupilR = s * 0.0145;
  target.browY = target.eyeY - s * 0.085;
  target.browHalfW = s * 0.062;
  target.noseY = target.headCy + s * 0.086;
  target.mouthY = target.headCy + s * 0.178;
  target.mouthHalfW = s * 0.062;
  target.lipThickness = s * 0.019;
  target.cheekY = target.headCy + s * 0.062;
  target.cheekDx = s * 0.132;
  target.cheekRx = s * 0.06;
  target.cheekRy = s * 0.034;
  target.hairRx = s * 0.262;
  target.hairRy = s * 0.315;
  target.hairCy = target.headCy - s * 0.028;
  return target;
}

export interface MouthLandmarks {
  /** Corner positions after the smile pull. Higher on screen = smaller y. */
  leftX: number;
  leftY: number;
  rightX: number;
  rightY: number;
  centerX: number;
  centerY: number;
  /** Half-width after pucker/viseme narrowing. */
  halfW: number;
  /** Visible aperture height (px). */
  aperture: number;
  /** 0 wide … 1 round. */
  round: number;
}

/** Mouth landmarks in pixels — the same numbers the painter strokes. */
export function mouthLandmarks(
  pose: { smile: number; aperture: number; mouthRound: number; mouthWidth: number },
  layout: SoftFaceLayout,
  out?: MouthLandmarks,
): MouthLandmarks {
  const s = layout.s;
  const target = out ?? ({} as MouthLandmarks);
  const round = Math.max(0, Math.min(1, pose.mouthRound));
  const halfW = layout.mouthHalfW * pose.mouthWidth * (1 - 0.34 * round);
  const cornerLift = pose.smile * s * 0.03;
  target.leftX = layout.cx - halfW;
  target.rightX = layout.cx + halfW;
  target.leftY = layout.mouthY - cornerLift;
  target.rightY = layout.mouthY - cornerLift;
  target.centerX = layout.cx;
  // The lip seam dips down on a smile and rises on a frown.
  target.centerY = layout.mouthY + pose.smile * s * 0.012;
  target.halfW = halfW;
  target.aperture = pose.aperture * s * (0.075 + 0.03 * round);
  target.round = round;
  return target;
}
