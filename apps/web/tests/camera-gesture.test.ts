import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { isMiddleMousePan, pointerMayArmPcPan, resolveCameraGesture } from '../lib/camera-gesture';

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

  it('never arms hold-to-pan for a touch-first or wide-contact pointer', () => {
    expect(pointerMayArmPcPan('mouse', 0, { coarsePrimaryPointer: true })).toBe(false);
    expect(pointerMayArmPcPan('mouse', 0, { maxTouchPoints: 5, contactWidth: 24 })).toBe(false);
    // a real mouse on a touch laptop (narrow contact) may still arm
    expect(pointerMayArmPcPan('mouse', 0, { maxTouchPoints: 10, contactWidth: 1 })).toBe(true);
  });
});

describe('PC middle-button drag-to-pan gate (J-205)', () => {
  it('is true only for a middle-button mouse', () => {
    expect(isMiddleMousePan('mouse', 1)).toBe(true);
    // primary and right buttons are not the middle-drag gesture
    expect(isMiddleMousePan('mouse', 0)).toBe(false);
    expect(isMiddleMousePan('mouse', 2)).toBe(false);
    expect(isMiddleMousePan('mouse', 3)).toBe(false);
  });

  it('never pans from touch, pen or an unknown pointer type', () => {
    expect(isMiddleMousePan('touch', 1)).toBe(false);
    expect(isMiddleMousePan('pen', 1)).toBe(false);
    expect(isMiddleMousePan('', 1)).toBe(false);
    expect(isMiddleMousePan('touch', 0)).toBe(false);
  });

  it('rejects coarse-primary and wide-contact hybrid pointers', () => {
    expect(isMiddleMousePan('mouse', 1, { coarsePrimaryPointer: true })).toBe(false);
    expect(isMiddleMousePan('mouse', 1, { maxTouchPoints: 5, contactWidth: 24 })).toBe(false);
    // a real mouse on a touch laptop (narrow contact) still pans
    expect(isMiddleMousePan('mouse', 1, { maxTouchPoints: 10, contactWidth: 1 })).toBe(true);
  });
});

describe('CompanionCanvas wiring', () => {
  it('imports the shared mapping', () => {
    expect(CANVAS).toContain("from '../lib/camera-gesture'");
    expect(CANVAS).toContain('resolveCameraGesture');
    expect(CANVAS).toContain('pointerMayArmPcPan');
    expect(CANVAS).toContain('isMiddleMousePan');
  });

  it('decides the move from the mapping, not from a bare pointer count', () => {
    expect(CANVAS).toContain('resolveCameraGesture(pointers.size)');
    expect(CANVAS).toContain("if (gesture === 'pan')");
    expect(CANVAS).toContain("else if (gesture === 'orbit' && p.moved > 6)");
    // The old "two pointers, otherwise orbit" shape must be gone from the MOVE
    // handler. Scope this to onPointerMove: `if (pointers.size === 2)` is still
    // legitimate in onPointerDown, where a second finger arriving arms the
    // pinch and clears panArm. A blanket not.toContain() over the whole file
    // failed CI on 2026-12-05 by matching that correct setup code.
    const moveStart = CANVAS.indexOf('const onPointerMove');
    expect(moveStart).toBeGreaterThan(-1);
    const moveEnd = CANVAS.indexOf('const onPointerUp', moveStart);
    expect(moveEnd).toBeGreaterThan(moveStart);
    const MOVE = CANVAS.slice(moveStart, moveEnd);
    expect(MOVE).not.toContain('pointers.size === 2');
    expect(MOVE).not.toContain('} else if (p.moved > 6) {');
    // The pinch setup that clears panArm on a second finger must stay.
    const downStart = CANVAS.indexOf('const onPointerDown');
    const DOWN = CANVAS.slice(downStart, moveStart);
    expect(DOWN).toContain('pointers.size === 2');
    expect(DOWN).toContain('panArm = null');
  });

  it('gates the PC pan arm behind the mouse-only gate', () => {
    const armStart = CANVAS.indexOf('let panArm');
    const moveStart = CANVAS.indexOf('const onPointerMove');
    expect(armStart).toBeGreaterThan(0);
    expect(moveStart).toBeGreaterThan(armStart);
    const arming = CANVAS.slice(armStart, moveStart);
    expect(arming).toContain('pointerMayArmPcPan(e.pointerType, e.button,');
    // the unguarded arming condition that let a finger pan is gone
    expect(arming).not.toContain('if (!handDrag && !rayHit(');
  });

  it('keeps one orbit branch and one pan branch, so they cannot stack', () => {
    expect((CANVAS.match(/orbit\.theta -= dx \* 0\.006;/g) ?? []).length).toBe(1);
    expect((CANVAS.match(/target\.x -= \(m\.x - lastMid\.x\) \* scale;/g) ?? []).length).toBe(1);
  });

  it('pins touch-action none on the WebGL canvas and listens on that surface', () => {
    expect(CANVAS).toContain("renderer.domElement.style.touchAction = 'none'");
    expect(CANVAS).toContain('stage.addEventListener(\'pointerdown\', onPointerDown)');
    expect(CANVAS).not.toContain('host.addEventListener(\'pointerdown\', onPointerDown)');
  });

  it('J-205 middle-button drag pans immediately before hand-grab and poke arming', () => {
    const downStart = CANVAS.indexOf('const onPointerDown');
    const moveStart = CANVAS.indexOf('const onPointerMove');
    const down = CANVAS.slice(downStart, moveStart);
    const gateAt = down.indexOf('isMiddleMousePan(e.pointerType, e.button,');
    expect(gateAt).toBeGreaterThan(-1);
    // the middle branch prevents default, captures, clears panArm and returns
    // before the existing pointer bookkeeping / hand grab / fast poke code
    const firstCapture = down.indexOf('stage.setPointerCapture(e.pointerId);', gateAt);
    const secondCapture = down.indexOf('stage.setPointerCapture(e.pointerId);', firstCapture + 1);
    expect(firstCapture).toBeGreaterThan(gateAt);
    expect(secondCapture).toBeGreaterThan(firstCapture);
    const branch = down.slice(gateAt, secondCapture);
    expect(branch).toContain('e.preventDefault()');
    expect(branch).toContain('middlePan = { id: e.pointerId, x: e.clientX, y: e.clientY }');
    expect(branch).toContain('panArm = null');
    expect(branch).toContain('return;');
    expect(down.indexOf('pointers.set(e.pointerId')).toBeGreaterThan(gateAt);
    expect(down.indexOf('fastProbeHit(e)')).toBeGreaterThan(gateAt);
  });

  it('J-205 middle-button move pans x/y at two-finger scale and returns before orbit', () => {
    const moveStart = CANVAS.indexOf('const onPointerMove');
    const upStart = CANVAS.indexOf('const onPointerUp');
    const move = CANVAS.slice(moveStart, upStart);
    const panAt = move.indexOf('if (middlePan)');
    const orbitAt = move.indexOf('resolveCameraGesture(pointers.size)');
    const pAt = move.indexOf('const p = pointers.get(e.pointerId)');
    expect(panAt).toBeGreaterThan(-1);
    expect(panAt).toBeLessThan(pAt);
    expect(panAt).toBeLessThan(orbitAt);
    const pan = move.slice(panAt, pAt);
    expect(pan).toContain('const scale = 0.0016 * (orbit.dist / 1.9);');
    expect(pan).toContain('target.x -= mdx * scale;');
    expect(pan).toContain('target.y += mdy * scale * 0.75;');
    expect(pan).toContain('resetAnim = null;');
    expect(pan).toContain('applyCamera();');
    expect(pan).toContain('return;');
    // the middle branch runs before handDrag/shy-hand as well
    expect(panAt).toBeLessThan(move.indexOf('handDrag && e.pointerId === handDrag.pointerId'));
  });

  it('J-205 clears middle-pan on pointerup/cancel/lost capture without poke or shy-drag', () => {
    const upStart = CANVAS.indexOf('const onPointerUp');
    const up = CANVAS.slice(upStart, CANVAS.indexOf('const onWheel', upStart));
    const guardAt = up.indexOf('if (middlePan && e.pointerId === middlePan.id)');
    expect(guardAt).toBeGreaterThan(-1);
    const guard = up.slice(guardAt, up.indexOf('const p = pointers.get(e.pointerId);', guardAt));
    expect(guard).toContain('middlePan = null');
    expect(guard).toContain('releasePointerCapture');
    expect(guard).toContain('return;');
    expect(up.indexOf('onPokeRef.current')).toBeGreaterThan(guardAt);
    expect(CANVAS).toContain("stage.addEventListener('lostpointercapture', onLostPointerCapture)");
    expect(CANVAS).toContain("stage.removeEventListener('lostpointercapture', onLostPointerCapture)");
  });

  it('J-205 suppresses middle-button autoscroll and auxclick defaults on the stage', () => {
    expect(CANVAS).toContain("if (e.button === 1) e.preventDefault();");
    expect(CANVAS).toContain("stage.addEventListener('mousedown', onMouseDown)");
    expect(CANVAS).toContain("stage.addEventListener('auxclick', onAuxClick)");
    expect(CANVAS).toContain("stage.removeEventListener('mousedown', onMouseDown)");
    expect(CANVAS).toContain("stage.removeEventListener('auxclick', onAuxClick)");
  });
});
