// Minimal recording Canvas 2D context for headless face tests.
//
// It implements exactly the surface lib/soft-face/painter.ts uses, records
// every arc (so circularity can be measured numerically rather than looked
// at), and counts gradient creation + shadowBlur writes so the frame budget
// test can prove there is no per-frame gradient churn or blur.

export interface ArcRecord {
  x: number;
  y: number;
  r: number;
}

export class FakeCtx {
  arcs: ArcRecord[] = [];
  gradients = 0;
  shadowBlurWrites = 0;
  calls = 0;
  fillStyle: unknown = '#000';
  strokeStyle: unknown = '#000';
  lineWidth = 1;
  lineCap = 'butt';
  lineJoin = 'miter';
  globalAlpha = 1;
  globalCompositeOperation = 'source-over';
  font = '10px sans-serif';
  private shadow = 0;

  get shadowBlur(): number {
    return this.shadow;
  }

  set shadowBlur(v: number) {
    this.shadowBlurWrites += 1;
    this.shadow = v;
  }

  private tick(): void {
    this.calls += 1;
  }

  clearRect(): void { this.tick(); }
  fillRect(): void { this.tick(); }
  strokeRect(): void { this.tick(); }
  save(): void { this.tick(); }
  restore(): void { this.tick(); }
  beginPath(): void { this.tick(); }
  closePath(): void { this.tick(); }
  moveTo(): void { this.tick(); }
  lineTo(): void { this.tick(); }
  quadraticCurveTo(): void { this.tick(); }
  bezierCurveTo(): void { this.tick(); }
  rect(): void { this.tick(); }
  translate(): void { this.tick(); }
  rotate(): void { this.tick(); }
  scale(): void { this.tick(); }
  setTransform(): void { this.tick(); }
  setLineDash(): void { this.tick(); }
  fill(): void { this.tick(); }
  stroke(): void { this.tick(); }
  clip(): void { this.tick(); }

  arc(x: number, y: number, r: number): void {
    this.tick();
    this.arcs.push({ x, y, r });
  }

  ellipse(): void { this.tick(); }

  createLinearGradient(): CanvasGradient {
    this.gradients += 1;
    return { addColorStop: () => {} } as unknown as CanvasGradient;
  }

  createRadialGradient(): CanvasGradient {
    this.gradients += 1;
    return { addColorStop: () => {} } as unknown as CanvasGradient;
  }

  asContext(): CanvasRenderingContext2D {
    return this as unknown as CanvasRenderingContext2D;
  }

  reset(): void {
    this.arcs.length = 0;
    this.calls = 0;
  }
}
