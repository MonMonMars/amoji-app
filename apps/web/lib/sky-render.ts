/**
 * Canvas painter for the real star field. Pure helpers (colour, radius,
 * horizon runs) live up top so they can be tested without a canvas.
 *
 * The background gradient is CSS behind the canvas; this only paints stars and
 * the horizon, on a transparent surface.
 */
import type { SkyPoint } from './sky-catalogue';

/**
 * B-V colour index -> a star tint, following the usual spectral-class ramp
 * (blue-white O/B -> white A/F -> yellow-white G -> orange K -> red M).
 * These are display choices, not photometry.
 */
export function starColor(bv: number): string {
  if (!Number.isFinite(bv)) return '#f6f5ff';
  if (bv < -0.1) return '#9db4ff';
  if (bv < 0.15) return '#aabfff';
  if (bv < 0.35) return '#c8d8ff';
  if (bv < 0.6) return '#e4ecff';
  if (bv < 0.85) return '#f6f5ff';
  if (bv < 1.1) return '#fff4e8';
  if (bv < 1.4) return '#ffd9b2';
  if (bv < 1.7) return '#ffc98a';
  return '#ffb46b';
}

/** Dot radius in CSS pixels: bright stars are bigger, and zooming in grows all. */
export function starRadius(mag: number, fov: number): number {
  const zoom = Math.pow(95 / Math.max(25, Math.min(120, fov)), 0.45);
  const base = 0.55 + Math.max(0, 5.5 - mag) * 0.34;
  return Math.max(0.45, base * zoom);
}

/** Alpha ramp so magnitude 5 stars stay a whisper instead of a polka dot. */
export function starAlpha(mag: number): number {
  return Math.max(0.38, Math.min(1, 0.38 + (5 - mag) * 0.12));
}

export interface HorizonSample {
  x: number;
  y: number;
  visible: boolean;
}

/**
 * Split projected horizon samples into contiguous visible polylines, so the
 * skyline never draws a straight chord across the whole screen when the
 * horizon passes behind the viewer.
 */
export function horizonRuns(samples: readonly HorizonSample[]): Array<Array<{ x: number; y: number }>> {
  const runs: Array<Array<{ x: number; y: number }>> = [];
  let run: Array<{ x: number; y: number }> = [];
  for (const s of samples) {
    if (s.visible) {
      run.push({ x: s.x, y: s.y });
    } else if (run.length) {
      if (run.length > 1) runs.push(run);
      run = [];
    }
  }
  if (run.length > 1) runs.push(run);
  return runs;
}

export interface SkyFrame {
  width: number;
  height: number;
  fov: number;
  points: readonly SkyPoint[];
  horizon: readonly HorizonSample[];
}

export function drawSky(ctx: CanvasRenderingContext2D, frame: SkyFrame): void {
  const { width, height, points } = frame;
  ctx.clearRect(0, 0, width, height);

  // Horizon: a thin, cool line where the ground begins. Drawn first so stars
  // just above it stay legible.
  for (const run of horizonRuns(frame.horizon)) {
    ctx.beginPath();
    ctx.moveTo(run[0]!.x, run[0]!.y);
    for (let i = 1; i < run.length; i++) ctx.lineTo(run[i]!.x, run[i]!.y);
    ctx.strokeStyle = 'rgba(120, 148, 214, 0.30)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Bright stars get a soft halo; the rest are plain dots.
  for (const p of points) {
    const r = starRadius(p.mag, frame.fov);
    if (p.mag <= 1.6) {
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.6);
      glow.addColorStop(0, hexToRgba(starColor(p.bv), 0.30));
      glow.addColorStop(1, hexToRgba(starColor(p.bv), 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = hexToRgba(starColor(p.bv), starAlpha(p.mag));
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** '#rrggbb' + alpha -> 'rgba(...)'. Kept local so the painter has no deps. */
export function hexToRgba(hex: string, alpha: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  const a = Math.max(0, Math.min(1, alpha));
  if (!m) return `rgba(246, 245, 255, ${a})`;
  const n = Number.parseInt(m[1]!, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
