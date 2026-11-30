// Soft face — Canvas 2D painter.
//
// Original art, drawn from geometry only: no image assets, no web fonts, no
// npm dependency, no filter/shadowBlur on large areas. Gradients are built once
// per buffer size (resize) and reused for every frame; paths are rebuilt into
// the context (no retained arrays), so a steady frame allocates nothing except
// the numbers the engine already produced.
//
// The painter never schedules a frame. The component owns the single rAF loop.

import { writePose, type SoftFacePose, type SoftFaceState } from './params';
import {
  layoutSoftFace,
  mouthLandmarks,
  type MouthLandmarks,
  type SoftFaceLayout,
} from './layout';

const TAU = Math.PI * 2;

export interface SoftFacePaintOptions {
  /** `halo` for the live stage, `card` for a picker thumbnail, `none` for tests. */
  backdrop?: 'none' | 'halo' | 'card';
}

interface Gradients {
  skin: CanvasGradient;
  hair: CanvasGradient;
  sclera: CanvasGradient;
  lips: CanvasGradient;
  cavity: CanvasGradient;
  cheek: CanvasGradient;
  halo: CanvasGradient | null;
  card: CanvasGradient | null;
}

export interface SoftFacePainter {
  readonly layout: SoftFaceLayout;
  /** Rebuild the size-dependent gradients. Call when the backing store changes. */
  resize(width: number, height: number): void;
  /** Draw one frame from the current state (advances nothing). */
  draw(state: SoftFaceState, options?: SoftFacePaintOptions): void;
}

const SKIN_TOP = '#fce6d6';
const SKIN_MID = '#f7d5c0';
const SKIN_LOW = '#eec2aa';
const SKIN_EDGE = 'rgba(196,132,112,0.32)';
const HAIR_TOP = '#4a332f';
const HAIR_LOW = '#241817';
const HAIR_SOLID = '#3a2725';
const LASH = '#2b1a18';
const IRIS = '#6b4432';
const IRIS_RING = 'rgba(48,27,19,0.85)';
const PUPIL = '#241512';
const LIP_TOP = '#d47d78';
const LIP_LOW = '#b95a5f';
const TEETH = 'rgba(255,247,240,0.92)';
const TONGUE = 'rgba(178,80,88,0.82)';

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, TAU);
}

export function createSoftFacePainter(ctx: CanvasRenderingContext2D): SoftFacePainter {
  const layout = {} as SoftFaceLayout;
  layoutSoftFace(1, 1, layout);
  const mouth: MouthLandmarks = {
    leftX: 0, leftY: 0, rightX: 0, rightY: 0,
    centerX: 0, centerY: 0, halfW: 0, aperture: 0, round: 0,
  };
  let gradients: Gradients | null = null;

  function resize(width: number, height: number): void {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    layoutSoftFace(w, h, layout);
    const L = layout;
    const skin = ctx.createLinearGradient(0, L.foreheadY, 0, L.chinY);
    skin.addColorStop(0, SKIN_TOP);
    skin.addColorStop(0.52, SKIN_MID);
    skin.addColorStop(1, SKIN_LOW);

    const hair = ctx.createLinearGradient(0, L.hairCy - L.hairRy, 0, L.hairCy + L.hairRy * 0.9);
    hair.addColorStop(0, HAIR_TOP);
    hair.addColorStop(1, HAIR_LOW);

    const sclera = ctx.createLinearGradient(0, L.eyeY - L.eyeHalfH, 0, L.eyeY + L.eyeHalfH);
    sclera.addColorStop(0, '#fffaf6');
    sclera.addColorStop(1, '#f3e3da');

    const lips = ctx.createLinearGradient(0, L.mouthY - L.lipThickness * 2, 0, L.mouthY + L.lipThickness * 2);
    lips.addColorStop(0, LIP_TOP);
    lips.addColorStop(1, LIP_LOW);

    const cavity = ctx.createLinearGradient(0, L.mouthY - L.lipThickness, 0, L.mouthY + L.lipThickness * 2);
    cavity.addColorStop(0, '#4a2226');
    cavity.addColorStop(1, '#2c1215');

    const cheek = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(1, L.cheekRx));
    cheek.addColorStop(0, 'rgba(240,124,124,0.55)');
    cheek.addColorStop(1, 'rgba(240,124,124,0)');

    const halo = ctx.createRadialGradient(L.headCx, L.headCy, L.s * 0.05, L.headCx, L.headCy, L.s * 0.62);
    halo.addColorStop(0, 'rgba(255,224,202,0.34)');
    halo.addColorStop(1, 'rgba(255,224,202,0)');

    const card = ctx.createLinearGradient(0, 0, 0, h);
    card.addColorStop(0, '#33222c');
    card.addColorStop(1, '#140d12');

    gradients = { skin, hair, sclera, lips, cavity, cheek, halo, card };
  }

  function hairBack(p: SoftFacePose): void {
    const g = gradients!;
    const L = layout;
    ctx.fillStyle = g.hair;
    ellipse(ctx, L.headCx, L.hairCy, L.hairRx, L.hairRy);
    ctx.fill();

    // Two tapered side locks framing the cheeks (behind the face, in front of
    // the halo). Tapered beziers keep them readable at 190 px.
    for (const sign of [-1, 1] as const) {
      const x0 = L.headCx + sign * L.hairRx * 0.7;
      const x1 = L.headCx + sign * L.hairRx * 1.02;
      const x2 = L.headCx + sign * L.hairRx * 0.66;
      const top = L.hairCy - L.hairRy * 0.28;
      const bottom = L.headCy + L.headRy * 0.86;
      ctx.beginPath();
      ctx.moveTo(x0, top);
      ctx.bezierCurveTo(x1, L.hairCy + L.hairRy * 0.1, x1, L.hairCy + L.hairRy * 0.62, x2, bottom);
      ctx.quadraticCurveTo(
        L.headCx + sign * L.hairRx * 0.5,
        L.headCy + L.headRy * 0.1,
        x0 + sign * L.s * 0.012,
        top,
      );
      ctx.closePath();
      ctx.fillStyle = sign === 1 ? HAIR_LOW : HAIR_SOLID;
      ctx.globalAlpha = 0.96;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    void p;
  }

  function headPath(): void {
    const L = layout;
    const { headCx: cx, headCy: cy, headRx: rx, headRy: ry } = L;
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry);
    ctx.bezierCurveTo(cx + rx * 0.74, cy - ry, cx + rx, cy - ry * 0.52, cx + rx, cy + ry * 0.02);
    ctx.bezierCurveTo(cx + rx, cy + ry * 0.42, cx + rx * 0.72, cy + ry * 0.72, cx + rx * 0.34, cy + ry * 0.9);
    ctx.bezierCurveTo(cx + rx * 0.18, cy + ry * 0.99, cx - rx * 0.18, cy + ry * 0.99, cx - rx * 0.34, cy + ry * 0.9);
    ctx.bezierCurveTo(cx - rx * 0.72, cy + ry * 0.72, cx - rx, cy + ry * 0.42, cx - rx, cy + ry * 0.02);
    ctx.bezierCurveTo(cx - rx, cy - ry * 0.52, cx - rx * 0.74, cy - ry, cx, cy - ry);
    ctx.closePath();
  }

  function face(p: SoftFacePose): void {
    const g = gradients!;
    const L = layout;
    headPath();
    ctx.fillStyle = g.skin;
    ctx.fill();
    ctx.strokeStyle = SKIN_EDGE;
    ctx.lineWidth = Math.max(1, L.s * 0.005);
    ctx.stroke();

    // Warm shadow under the jaw so the head is not a flat cut-out.
    ctx.save();
    ctx.globalAlpha = 0.18;
    ellipse(ctx, L.headCx + L.s * 0.01, L.headCy + L.headRy * 0.74, L.headRx * 0.52, L.headRy * 0.2);
    ctx.fillStyle = '#c88f75';
    ctx.fill();
    ctx.restore();
    void p;
  }

  function ears(p: SoftFacePose): void {
    const L = layout;
    const g = gradients!;
    for (const sign of [-1, 1] as const) {
      const x = L.headCx + sign * L.headRx * 0.97;
      const y = L.headCy + L.s * 0.03;
      ctx.save();
      ctx.globalAlpha = 0.9;
      ellipse(ctx, x, y, L.s * 0.026, L.s * 0.04);
      ctx.fillStyle = g.skin;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x, y, L.s * 0.012, L.s * 0.02, 0, 0, TAU);
      ctx.fillStyle = 'rgba(196,132,112,0.35)';
      ctx.fill();
      ctx.restore();
    }
    void p;
  }

  function fringe(p: SoftFacePose): void {
    const g = gradients!;
    const L = layout;
    const { headCx: cx, headCy: cy, headRx: rx, headRy: ry } = L;
    ctx.beginPath();
    // The crown edge sits ABOVE the top of the skull (cy - ry) so no skin
    // shows through the hair at the crown, whatever the buffer aspect.
    ctx.moveTo(cx - rx * 1.02, cy - ry * 0.14);
    ctx.bezierCurveTo(cx - rx * 1.08, cy - ry * 1.34, cx + rx * 1.06, cy - ry * 1.36, cx + rx * 1.02, cy - ry * 0.12);
    // Side-swept lower edge: three soft locks, all kept ABOVE the brows.
    ctx.bezierCurveTo(cx + rx * 0.9, cy - ry * 0.45, cx + rx * 0.74, cy - ry * 0.5, cx + rx * 0.54, cy - ry * 0.48);
    ctx.bezierCurveTo(cx + rx * 0.38, cy - ry * 0.46, cx + rx * 0.2, cy - ry * 0.54, cx + rx * 0.02, cy - ry * 0.5);
    ctx.bezierCurveTo(cx - rx * 0.2, cy - ry * 0.5, cx - rx * 0.4, cy - ry * 0.55, cx - rx * 0.6, cy - ry * 0.5);
    ctx.bezierCurveTo(cx - rx * 0.8, cy - ry * 0.47, cx - rx * 0.96, cy - ry * 0.38, cx - rx * 1.02, cy - ry * 0.14);
    ctx.closePath();
    ctx.fillStyle = g.hair;
    ctx.fill();

    // One soft highlight, not a blur.
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = '#ffe9dd';
    ctx.lineWidth = Math.max(1, L.s * 0.016);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.5, cy - ry * 0.78);
    ctx.quadraticCurveTo(cx, cy - ry * 0.98, cx + rx * 0.52, cy - ry * 0.7);
    ctx.stroke();
    ctx.restore();
    void p;
  }

  function blush(p: SoftFacePose): void {
    const L = layout;
    const g = gradients!;
    const lift = p.cheekLift * L.s * 0.014;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 0.16 + p.blush * 0.55);
    ctx.fillStyle = g.cheek;
    for (const sign of [-1, 1] as const) {
      ctx.save();
      ctx.translate(L.headCx + sign * L.cheekDx, L.cheekY - lift);
      ctx.scale(1, L.cheekRy / L.cheekRx);
      ctx.beginPath();
      ctx.arc(0, 0, L.cheekRx, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function nose(p: SoftFacePose): void {
    const L = layout;
    const s = L.s;
    const cx = L.headCx;
    const y = L.noseY;
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#c88f75';
    ctx.lineWidth = Math.max(1, s * 0.011);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.012, y - s * 0.022);
    ctx.quadraticCurveTo(cx - s * 0.004, y + s * 0.008, cx + s * 0.01, y - s * 0.002);
    ctx.stroke();

    ctx.globalAlpha = 0.3 + p.noseWrinkle * 0.35;
    ctx.fillStyle = '#a56452';
    for (const sign of [-1, 1] as const) {
      ellipse(ctx, cx + sign * s * 0.013, y + s * 0.004, s * 0.007, s * 0.0038);
      ctx.fill();
    }
    if (p.noseWrinkle > 0.08) {
      ctx.globalAlpha = 0.2 + p.noseWrinkle * 0.4;
      ctx.strokeStyle = '#b5745f';
      ctx.lineWidth = Math.max(1, s * 0.004);
      for (const sign of [-1, 1] as const) {
        ctx.beginPath();
        ctx.moveTo(cx + sign * s * 0.022, y - s * 0.05);
        ctx.quadraticCurveTo(cx + sign * s * 0.03, y - s * 0.036, cx + sign * s * 0.024, y - s * 0.02);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function mouthDraw(p: SoftFacePose): void {
    const g = gradients!;
    const L = layout;
    const s = L.s;
    const m = mouthLandmarks(p, L, mouth);
    const lip = Math.max(1, L.lipThickness * (1 - 0.32 * m.round));
    const cavityTop = m.centerY - m.aperture * 0.12;
    const cavityBottom = m.centerY + m.aperture * 1.02;
    const halfW = Math.max(0.5, m.halfW);

    if (m.aperture > 1.5) {
      // Mouth cavity.
      ctx.beginPath();
      ctx.moveTo(m.leftX, m.leftY);
      ctx.quadraticCurveTo(m.centerX, cavityTop, m.rightX, m.rightY);
      ctx.quadraticCurveTo(m.centerX, cavityBottom, m.leftX, m.leftY);
      ctx.closePath();
      ctx.fillStyle = g.cavity;
      ctx.fill();

      // Teeth and a tasteful tongue hint, clipped to the cavity.
      ctx.save();
      ctx.clip();
      const teethH = Math.min(m.aperture * 0.34, s * 0.015);
      if (teethH > 0.5) {
        ctx.fillStyle = TEETH;
        ctx.beginPath();
        ctx.moveTo(m.leftX, cavityTop);
        ctx.quadraticCurveTo(m.centerX, cavityTop, m.rightX, m.rightY);
        ctx.lineTo(m.rightX, m.rightY + teethH);
        ctx.quadraticCurveTo(m.centerX, cavityTop + teethH * 1.15, m.leftX, m.leftY + teethH);
        ctx.closePath();
        ctx.fill();
      }
      if (m.aperture > s * 0.035) {
        ctx.fillStyle = TONGUE;
        ellipse(ctx, m.centerX, cavityBottom - m.aperture * 0.22, halfW * 0.42, m.aperture * 0.24);
        ctx.fill();
      }
      ctx.restore();
    }

    // Upper lip: outer cupid's bow to the seam.
    const outerTop = cavityTop - lip;
    ctx.beginPath();
    ctx.moveTo(m.leftX, m.leftY);
    ctx.quadraticCurveTo(m.centerX - halfW * 0.52, outerTop - s * 0.004, m.centerX - halfW * 0.16, outerTop + s * 0.004);
    ctx.quadraticCurveTo(m.centerX, outerTop - s * 0.008, m.centerX + halfW * 0.16, outerTop + s * 0.004);
    ctx.quadraticCurveTo(m.centerX + halfW * 0.52, outerTop - s * 0.004, m.rightX, m.rightY);
    ctx.quadraticCurveTo(m.centerX, cavityTop, m.leftX, m.leftY);
    ctx.closePath();
    ctx.fillStyle = g.lips;
    ctx.fill();

    // Lower lip.
    const outerBottom = cavityBottom + lip * 1.25;
    ctx.beginPath();
    ctx.moveTo(m.leftX, m.leftY);
    ctx.quadraticCurveTo(m.centerX, cavityBottom, m.rightX, m.rightY);
    ctx.quadraticCurveTo(m.centerX + halfW * 0.55, outerBottom, m.centerX + halfW * 0.2, outerBottom + s * 0.002);
    ctx.quadraticCurveTo(m.centerX, outerBottom + s * 0.008, m.centerX - halfW * 0.2, outerBottom + s * 0.002);
    ctx.quadraticCurveTo(m.centerX - halfW * 0.55, outerBottom, m.leftX, m.leftY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,70,70,0.28)';
    ctx.lineWidth = Math.max(0.6, s * 0.0025);
    ctx.stroke();

    // Soft lip highlight (lower lip), no blur.
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#fff1ea';
    ellipse(ctx, m.centerX - halfW * 0.12, outerBottom - lip * 0.45, halfW * 0.34, lip * 0.22);
    ctx.fill();
    ctx.restore();

    // The seam: keeps a closed mouth readable at 190 px.
    if (m.aperture <= s * 0.02) {
      ctx.strokeStyle = 'rgba(120,58,58,0.55)';
      ctx.lineWidth = Math.max(0.7, s * 0.0032);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(m.leftX, m.leftY);
      ctx.quadraticCurveTo(m.centerX, cavityTop + s * 0.002, m.rightX, m.rightY);
      ctx.stroke();
    }

    // Corner dimples follow the smile sign.
    ctx.save();
    ctx.globalAlpha = 0.24 + Math.abs(p.smile) * 0.24;
    ctx.fillStyle = '#9c5a52';
    for (const sign of [-1, 1] as const) {
      const x = m.centerX + sign * halfW;
      const y = sign < 0 ? m.leftY : m.rightY;
      ellipse(ctx, x, y + s * 0.004, s * 0.0045, s * 0.004);
      ctx.fill();
    }
    ctx.restore();
  }

  function eye(p: SoftFacePose, sign: -1 | 1): void {
    const g = gradients!;
    const L = layout;
    const s = L.s;
    const ex = L.headCx + sign * L.eyeDx;
    const open = Math.max(0, Math.min(1.5, p.lid));
    const top = L.eyeY - L.eyeHalfH * 1.48 * open;
    const bottom = L.eyeY + L.eyeHalfH * 0.95 * Math.min(1, open * 1.6);
    const innerX = ex - sign * L.eyeHalfW;
    const outerX = ex + sign * L.eyeHalfW;

    if (open > 0.045) {
      ctx.beginPath();
      ctx.moveTo(innerX, L.eyeY);
      ctx.quadraticCurveTo(ex, top, outerX, L.eyeY);
      ctx.quadraticCurveTo(ex, bottom, innerX, L.eyeY);
      ctx.closePath();
      ctx.fillStyle = g.sclera;
      ctx.fill();

      ctx.save();
      ctx.clip();
      const ix = ex + p.gazeX * L.eyeHalfW * 0.34;
      const iy = L.eyeY + p.gazeY * L.eyeHalfH * 0.4;
      // Iris + pupil are drawn with a SINGLE radius — never an ellipse — so
      // they stay circular on any buffer aspect.
      ctx.fillStyle = IRIS;
      ctx.beginPath();
      ctx.arc(ix, iy, L.irisR, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = IRIS_RING;
      ctx.lineWidth = Math.max(0.6, L.irisR * 0.18);
      ctx.stroke();
      ctx.fillStyle = PUPIL;
      ctx.beginPath();
      ctx.arc(ix, iy, L.pupilR, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(ix - L.irisR * 0.3, iy - L.irisR * 0.34, L.irisR * 0.3, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(ix + L.irisR * 0.28, iy + L.irisR * 0.3, L.irisR * 0.12, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Upper lash line (also the entire eye when closed).
    ctx.strokeStyle = LASH;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1, s * (open > 0.045 ? 0.0075 : 0.008));
    // A closed lid bows gently downward; an open lid follows the almond.
    const lashCtl = open > 0.045 ? Math.min(top, L.eyeY - s * 0.002) : L.eyeY + s * 0.006;
    ctx.beginPath();
    ctx.moveTo(innerX, L.eyeY);
    ctx.quadraticCurveTo(ex, lashCtl, outerX, L.eyeY);
    ctx.stroke();

    if (open > 0.045) {
      // Lower lid: a light line, not a full outline.
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#8d5147';
      ctx.lineWidth = Math.max(0.6, s * 0.004);
      ctx.beginPath();
      ctx.moveTo(innerX + sign * L.eyeHalfW * 0.12, L.eyeY + s * 0.002);
      ctx.quadraticCurveTo(ex, bottom, outerX - sign * L.eyeHalfW * 0.12, L.eyeY + s * 0.002);
      ctx.stroke();
      ctx.restore();

      // Crease above the upper lid.
      if (open > 0.35) {
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.strokeStyle = '#b5745f';
        ctx.lineWidth = Math.max(0.6, s * 0.004);
        ctx.beginPath();
        ctx.moveTo(innerX + sign * L.eyeHalfW * 0.2, top + s * 0.012);
        ctx.quadraticCurveTo(ex, top - s * 0.006, outerX - sign * L.eyeHalfW * 0.1, top + s * 0.014);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function brows(p: SoftFacePose): void {
    const L = layout;
    const s = L.s;
    ctx.fillStyle = 'rgba(52,34,32,0.92)';
    for (const sign of [-1, 1] as const) {
      const ex = L.headCx + sign * L.eyeDx;
      const innerX = ex - sign * L.browHalfW * 0.92;
      const outerX = ex + sign * L.browHalfW;
      const asym = sign === 1 ? Math.max(0, p.browAsym) : Math.max(0, -p.browAsym);
      const baseY = L.browY - p.browRaise * s * 0.045 - asym * s * 0.022;
      const innerY = baseY - p.browTilt * s * 0.02;
      const outerY = baseY + p.browTilt * s * 0.012;
      const midX = (innerX + outerX) / 2;
      const midY = Math.min(innerY, outerY) - s * 0.014;
      const thickIn = s * 0.0135;
      const thickOut = s * 0.0065;
      ctx.beginPath();
      ctx.moveTo(innerX, innerY + thickIn * 0.5);
      ctx.quadraticCurveTo(midX, midY + thickIn * 0.25, outerX, outerY + thickOut * 0.5);
      ctx.quadraticCurveTo(midX, midY - thickOut * 0.6, innerX, innerY - thickIn * 0.5);
      ctx.closePath();
      ctx.fill();
    }
  }

  function draw(state: SoftFaceState, options: SoftFacePaintOptions = {}): void {
    if (!gradients) resize(layout.w, layout.h);
    const L = layout;
    const p = writePose(state);
    const backdrop = options.backdrop ?? 'none';

    ctx.clearRect(0, 0, L.w, L.h);
    if (backdrop === 'card') {
      ctx.fillStyle = gradients!.card!;
      ctx.fillRect(0, 0, L.w, L.h);
    }
    if (backdrop !== 'none') {
      ctx.fillStyle = gradients!.halo!;
      ctx.fillRect(0, 0, L.w, L.h);
    }

    if (backdrop === 'card') {
      // Shoulders + a simple garment so the picker card reads as a portrait.
      const shoulderY = L.headCy + L.headRy * 1.02;
      ctx.fillStyle = '#b9786a';
      ctx.beginPath();
      ctx.moveTo(L.headCx - L.s * 0.34, L.h);
      ctx.quadraticCurveTo(L.headCx - L.s * 0.3, shoulderY, L.headCx, shoulderY - L.s * 0.01);
      ctx.quadraticCurveTo(L.headCx + L.s * 0.3, shoulderY, L.headCx + L.s * 0.34, L.h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = gradients!.skin;
      ctx.fillRect(L.headCx - L.s * 0.052, L.chinY - L.s * 0.03, L.s * 0.104, L.s * 0.075);
    }

    // Vertical bob moves the head, not the halo.
    const bobPx = p.bob * L.s;
    ctx.save();
    ctx.translate(0, bobPx);
    hairBack(p);
    face(p);
    ears(p);
    fringe(p);
    blush(p);
    nose(p);
    mouthDraw(p);
    eye(p, -1);
    eye(p, 1);
    brows(p);
    ctx.restore();
  }

  resize(1, 1);

  return {
    get layout() {
      return layout;
    },
    resize,
    draw,
  };
}
