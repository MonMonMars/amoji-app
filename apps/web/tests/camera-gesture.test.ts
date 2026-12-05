import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { pointerMayArmPcPan, resolveCameraGesture } from '../lib/camera-gesture';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CANVAS = fs.readFileSync(path.join(ROOT, 'components/CompanionCanvas.tsx'), 'utf8');

/**
 * Owner, 2026-12-05: "one finger rotate and two finger to drag" is the camera
 * control that was fine. These tests pin the pure mapping so the handlers can
 * never quietly grow a second single-pointer camera move.
 */
describe('chat camera pointer contract', () => {
  it('one pointer orbits', () => {
    expect(resolveCameraGesture(1)).toBe('orbit');
  });

  it('two pointers pan (and pinch-zoom)', () => {
    expect(resolveCameraGesture(2)).toBe('pan');
  });

  it('no pointer is still; three or more pointers stay pan, never orbit', () => {
    expect(resolveCameraGesture(0)).toBe('none');
    expect(resolveCameraGesture(3)).toBe('pan');
    expect(resolveCameraGesture(4)).toBe('pan');
  });

  it('never maps one gesture to orbit AND pan at the same time', () => {
    for (let n = 0; n <= 4; n++) {
      const g = resolveCameraGesture(n);
      if (g === 'orbit') expect(g).not.toBe('pan');
      if (g === 'pan') expect(g).not.toBe('orbit');
    }
  });

  it('treats broken counts as no gesture instead of a camera move', () => {
    expect(resolveCameraGesture(-1)).toBe('none');
    expect(resolveCameraGesture(Number.NaN)).toBe('none');
  });

  it('arms the PC hold-to-pan only for a primary-button mouse', () => {
    expect(pointerMayArmPcPan('mouse', 0)).toBe(true);
    // middle/right button is not the camera gesture
    expect(pointerMayArmPcPan('mouse', 1)).toBe(false);
    expect(pointerMayArmPcPan('mouse', 2)).toBe(false);
    // ONE finger must orbit, so touch and pen can never arm a pan
    expect(pointerMayArmPcPan('touch', 0)).toBe(false);
    expect(pointerMayArmPcPan('pen', 0)).toBe(false);
    // an engine that reports no type loses the desktop shortcut, not the phone
    expect(pointerMayArmPcPan('', 0)).toBe(false);
  });
});

describe('CompanionCanvas wiring', () => {
  it('imports the shared mapping', () => {
    expect(CANVAS).toContain("from '../lib/camera-gesture'");
    expect(CANVAS).toContain('resolveCameraGesture');
    expect(CANVAS).toContain('pointerMayArmPcPan');
  });

  it('decides the move from the mapping, not from a bare pointer count', () => {
    expect(CANVAS).toContain('resolveCameraGesture(pointers.size)');
    expect(CANVAS).toContain("if (gesture === 'pan')");
    expect(CANVAS).toContain("else if (gesture === 'orbit' && p.moved > 6)");
    // the old "two pointers, otherwise orbit" shape is gone
    expect(CANVAS).not.toContain('if (pointers.size === 2) {\n        panArm = null;');
    expect(CANVAS).not.toContain('} else if (p.moved > 6) {');
  });

  it('gates the PC pan arm behind the mouse-only gate', () => {
    const armStart = CANVAS.indexOf('let panArm');
    const moveStart = CANVAS.indexOf('const onPointerMove');
    expect(armStart).toBeGreaterThan(0);
    expect(moveStart).toBeGreaterThan(armStart);
    const arming = CANVAS.slice(armStart, moveStart);
    expect(arming).toContain('pointerMayArmPcPan(e.pointerType, e.button)');
    // the unguarded arming condition that let a finger pan is gone
    expect(arming).not.toContain('if (!handDrag && !rayHit(');
  });

  it('keeps one orbit branch and one pan branch, so they cannot stack', () => {
    expect((CANVAS.match(/orbit\.theta -= dx \* 0\.006;/g) ?? []).length).toBe(1);
    expect((CANVAS.match(/target\.x -= \(m\.x - lastMid\.x\) \* scale;/g) ?? []).length).toBe(1);
  });
});
