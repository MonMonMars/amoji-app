import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { isBannedAutoIdleClip, isPixelCalmIdleClip } from '../lib/idle-retired';
import { NORMAL_IDLE_RANKED_CLIP_IDS } from '../lib/idle-rail-poses';

/**
 * Owner 2026-12-12, two reports on the same seam:
 *
 *  > "Please use idle pose 10 on the left selection at chat room. But the idle
 *  >  pose 10 fingers are too straight, please make the fingers more natural
 *  >  blended. And always keep the fingers natural blended."
 *
 * Root cause, not a tuning miss: rail 10 is `IdleRpmFStanding001`. J-095 made
 * it the NORMAL default, but that clip is in `OWNER_HONORABLE_STAND_CLIP_IDS`
 * — the stands banned from the AUTO idle banks — so `isBannedAutoIdleClip()`
 * is true for it and `isPixelCalmIdleClip()` is false. The chat room gated the
 * relaxed-hand curl on `isPixelCalmIdleClip`, so the DEFAULT idle fell through
 * to the 8 % clip bend and her fingers stayed straight.
 *
 * These pins keep both halves honest: the calm/banned sets must not be widened
 * (that would let the banned stands back into the auto banks), and the finger
 * gate must no longer depend on them.
 */

const root = path.resolve(import.meta.dirname, '..');
const canvasSrc = fs.readFileSync(path.join(root, 'components/CompanionCanvas.tsx'), 'utf8');
const avatarSrc = fs.readFileSync(path.join(root, 'lib/vrm/avatar.ts'), 'utf8');

describe('relaxed fingers on the default idle (J-098)', () => {
  it('rail 10 is the normal default AND is deliberately outside the calm set', () => {
    // The pairing that caused the bug. If either half changes, this file tells
    // the next reader why the finger gate is not keyed on the calm set.
    expect(NORMAL_IDLE_RANKED_CLIP_IDS[0]).toBe('IdleRpmFStanding001');
    expect(isBannedAutoIdleClip('IdleRpmFStanding001')).toBe(true);
    expect(isPixelCalmIdleClip('IdleRpmFStanding001')).toBe(false);
  });

  it('the chat room relaxes the fingers for EVERY plain idle, not the calm set', () => {
    expect(canvasSrc).toContain('const relaxedIdle = !perfAction && boost === 0 && !gameView && !handDrag;');
    expect(canvasSrc).toContain('avatar.applyRelaxedHands(relaxedIdle);');
    expect(canvasSrc).toContain('avatar.smoothFingers(dt / 1000, relaxedIdle);');
    // The old gate is gone from the finger path (it still owns the torso gate).
    expect(canvasSrc).not.toContain('applyRelaxedHands(calmIdle)');
    expect(canvasSrc).not.toContain('smoothFingers(dt / 1000, calmIdle)');
    // Guards that DO own the hand must still win.
    expect(canvasSrc).toContain('!gameView');
    expect(canvasSrc).toContain('!handDrag');
  });

  it('the curl eases in instead of snapping on the frame the idle changes', () => {
    // A hard write pops the hand from straight to curled in one frame. The
    // owner asked for "natural blended"; the alpha is the same easing for both
    // the clip bend and the full idle curl.
    expect(avatarSrc).toContain('const a = 1 - Math.exp(-Math.max(0, dt) / FINGER_TAU);');
    expect(avatarSrc).not.toContain('const a = fullIdle ? 1 :');
  });
});
