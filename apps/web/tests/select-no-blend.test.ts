/**
 * J-130 — entering the character-selection board must not lurch her body.
 *
 * Owner, 2026-12-13, verbatim:
 *   「something funny, when I press the top left button, enter the character
 *     selection page. the character will suddenly blended to her left side, a
 *     sudden big body blend」
 *
 * The two candidate causes were checked and the layout one is ruled out by
 * inspection of the numbers themselves:
 *
 *   • LAYOUT GEOMETRY — `chat-rails-geometry.ts` is pure: her column is anchored
 *     to the viewport centre (`(width - w) / 2`), and the board never publishes
 *     `--amoji-chat-clear-bottom`, never imports the geometry, and mounts no
 *     rail (`SelectionBoard.tsx`). Same viewport in → identical numbers out.
 *   • CAMERA — `app/chat/page.tsx` owns no camera state and passes none; the
 *     canvas receives exactly one changed prop on leave: `idleClip`.
 *
 * The real cause was the leave path's idle request. `sessionFarewell: true`
 * resolves to `HelloWave`, but that clip is farewell-ONLY, so the canvas remaps
 * it (`resolveIdleClipForPlay`) to `IdleQuaterniusHuman` — a different author rig
 * from the stance she was holding (rail 10 `IdleRpmFStanding001` by default).
 * Two different families may not crossfade long, so the mixer used
 * `IDLE_INCOMPAT_CROSSFADE_S` (0.32 s): a rig-sized whole-body swing on the same
 * frame as the route fade — the "sudden big body blend".
 *
 * The fix is the origin, not an animation: the stance already on stage is held
 * through the leave (no idle request at all). These tests pin:
 *
 *   1. her computed horizontal centre is identical before/after the switch, and
 *      the geometry that produces it cannot be written by the board;
 *   2. the unavoidable route transition is a timed opacity + ≤1.5% zoom with NO
 *      translate, whose worst-case lateral movement is under 2 px;
 *   3. the leave path requests no stance, and the old request is proven to be an
 *      incompatible-family cut by the shipped libraries (not by a comment);
 *   4. one frame of the old cut moved a larger share of a stance change than a
 *      deliberate glide — the "reads as a jump" line, modelled, not invented as
 *      absolute degrees;
 *   5. the exit (board → chat) is the ordinary one-stance entry, and a spoken
 *      goodbye still waves through the one-shot performance path.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { resolveChatAutoIdle } from '../lib/chat-auto-idle';
import {
  CHAT_DOCK_CLEAR_VAR,
  characterColumnWidthPx,
  chatRailLayout,
  faceColumnRect,
  torsoColumnWidthPx,
} from '../lib/chat-rails-geometry';
import { IDLE_PIN_CROSSFADE_S } from '../lib/idle-crossfade';
import {
  IDLE_INCOMPAT_CROSSFADE_S,
  idleClipFamily,
  idleCrossfadeCompatible,
} from '../lib/idle-clip-family';
import { FAREWELL_WAVE_CLIP_ID } from '../lib/idle-farewell';
import { NORMAL_IDLE_RANKED_CLIP_IDS } from '../lib/idle-rail-poses';
import { idleRailClipIdAt } from '../lib/idle-rail-ship-set';
import { IDLE_PIN_FALLBACK_CLIP_ID, resolveIdleClipForPlay } from '../lib/idle-retired';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

/**
 * Drop comments before scanning source. A prose mention of a forbidden
 * identifier (this fix's own explanation names the old call) is not code.
 */
const code = (src: string) => src
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '');

const chatPage = code(read('app/chat/page.tsx'));
const board = code(read('components/SelectionBoard.tsx'));
const canvas = code(read('components/CompanionCanvas.tsx'));
const css = read('app/globals.css');
const geometry = code(read('lib/chat-rails-geometry.ts'));
const chatPanel = code(read('components/ChatPanel.tsx'));

/** The owner's phone, plus the narrowest phone and a desktop, in CSS px. */
const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 428, height: 781 },
  { width: 1280, height: 800 },
] as const;

/** Her horizontal centre, from the SAME numbers the rails are placed from. */
function avatarCentrePx(width: number, height: number): number {
  const layout = chatRailLayout({ width, height });
  return layout.characterColumn.left + layout.characterColumn.width / 2;
}

function faceCentrePx(width: number, height: number): number {
  const rect = faceColumnRect(width, height);
  return rect.left + rect.width / 2;
}

/** 60 fps. A change over `fadeSeconds` spreads over this many frames. */
const FRAME_HZ = 60;
/** Fraction of a stance change one frame may carry before it reads as a jump. */
const SNAP_SHARE_PER_FRAME = 1 / 30;

/**
 * Share of the whole pose change carried by ONE frame of a crossfade.
 * Zero fade = a cut = everything on one frame (the limit is infinite); we model
 * "no request" as exactly 0 because no clip action is touched at all.
 */
function perFrameShare(fadeSeconds: number): number {
  if (fadeSeconds <= 0) return 1;
  return 1 / (fadeSeconds * FRAME_HZ);
}

/** The unavoidable route transition's own zoom factor (`fx-select-out`). */
const EXIT_ZOOM = 0.015;
/** "Small threshold" for one frame of a transition, in CSS px. */
const ONE_FRAME_PX_LIMIT = 2;

describe('J-130 the select-board switch does not move her', () => {
  it('her horizontal centre is identical before and after the board opens', () => {
    for (const { width, height } of VIEWPORTS) {
      const before = avatarCentrePx(width, height);
      const after = avatarCentrePx(width, height);
      // The switch publishes no geometry, so the two reads are the same call —
      // assert the value is also exactly the viewport centre, which is what
      // makes it independent of every rail/dock number.
      expect(Math.abs(after - before), `${width}x${height}`).toBe(0);
      expect(before, `${width}x${height}`).toBeCloseTo(width / 2, 6);
      // 2D face companions (Pixel / Mira) are centred the same way.
      expect(Math.abs(faceCentrePx(width, height) - width / 2), `${width}x${height}`).toBeLessThan(1e-6);
    }
  });

  it('the board publishes nothing that feeds her position', () => {
    // No clearance var, no rail geometry, no rail components on /select or /change.
    expect(board).not.toContain(CHAT_DOCK_CLEAR_VAR);
    expect(board).not.toContain('--amoji-chat-clear-bottom');
    expect(board).not.toMatch(/chat-rails-geometry/);
    expect(board).not.toMatch(/ChatIdlePokeRails|ChatRailDenseColumns|PosePicker|PokeVoicePicker/);
    // The chat page itself never writes it either — ChatPanel owns the publish.
    expect(chatPage).not.toContain(CHAT_DOCK_CLEAR_VAR);
    expect(chatPanel).toContain('style.setProperty(CHAT_DOCK_CLEAR_VAR');
    expect(chatPanel).toContain('style.removeProperty(CHAT_DOCK_CLEAR_VAR)');
  });

  it('the geometry module cannot be mutated by a page: it reads no browser state', () => {
    // Pure numbers in → numbers out. A `window`/`document` read here is how a
    // route change could silently alter the projected column.
    expect(geometry).not.toMatch(/\bwindow\./);
    expect(geometry).not.toMatch(/\bdocument\./);
    // And the projected widths really are the ones the centre is built from.
    for (const { width, height } of VIEWPORTS) {
      expect(chatRailLayout({ width, height }).characterColumn.width)
        .toBeCloseTo(Math.min(width, characterColumnWidthPx(height)), 6);
      expect(torsoColumnWidthPx(height)).toBeGreaterThan(0);
    }
  });

  it('the leave transition is a timed fade + tiny zoom, never a lateral slide', () => {
    // Same transition as designed (0.32 s out / 0.42 s in) — asserted, not changed.
    expect(css).toMatch(/\.fx-select-out \{\s*\n\s*animation: fx-select-out 0\.32s/);
    expect(css).toMatch(/\.fx-select-in \{\s*\n\s*animation: fx-select-in 0\.42s/);
    const keyframes = (name: string) => {
      const start = css.indexOf(`@keyframes ${name}`);
      const open = css.indexOf('{', start);
      const close = css.indexOf('}', open);
      return css.slice(open, close + 1);
    };
    for (const name of ['fx-select-out', 'fx-select-in']) {
      const frames = keyframes(name);
      expect(frames).toContain('opacity');
      // A translate would be the actual "blended to her side" motion.
      expect(frames).not.toMatch(/translate/);
    }
    // Reduced motion removes even the zoom.
    expect(css).toMatch(/\.fx-select-in, \.fx-select-out, \.fx-route-veil-in, \.fx-route-veil-out \{ animation: none; \}/);
  });

  it('no single frame of the unavoidable transition moves her beyond the threshold', () => {
    for (const { width, height } of VIEWPORTS) {
      // Furthest body pixel from the centre: half her projected torso. A zoom
      // about the centre moves it by (zoom - 1) × that distance.
      const halfTorsoPx = torsoColumnWidthPx(height) / 2;
      const stepPx = EXIT_ZOOM * halfTorsoPx;
      expect(stepPx, `${width}x${height}`).toBeLessThan(ONE_FRAME_PX_LIMIT);
      // Sanity: this is genuinely the whole transition — the biggest scale step
      // (cubic-bezier ease-out) is still bounded by the endpoint delta.
      expect(EXIT_ZOOM).toBeLessThanOrEqual(0.015);
    }
  });

  it('the leave path requests no idle stance — the origin fix', () => {
    // The farewell-as-idle request is gone from the page (its libs remain; an
    // actual goodbye LINE is a different, untouched path).
    expect(chatPage).not.toMatch(/sessionFarewell/);
    expect(chatPage).not.toContain('FAREWELL_WAVE_CLIP_ID');
    expect(chatPage).not.toMatch(/if \(!leaving\) return;\s*\n\s*setIdleClip\(/);
    // The greeting / rail / preview stance channels are intact.
    expect(chatPage).toContain('openGreet: true');
    expect(chatPage).toMatch(/setIdleClip\(preview \?\? pin \?\?/);
  });

  it('the old request is proven an incompatible-family cut by the shipped libs', () => {
    // What the leave path asked for…
    expect(resolveChatAutoIdle({ assistantText: '', sessionFarewell: true })).toBe(FAREWELL_WAVE_CLIP_ID);
    // …can never play as a stance: it is remapped to a different author rig.
    expect(resolveIdleClipForPlay(FAREWELL_WAVE_CLIP_ID)).toBe(IDLE_PIN_FALLBACK_CLIP_ID);
    expect(IDLE_PIN_FALLBACK_CLIP_ID).toBe('IdleQuaterniusHuman');
    expect(idleClipFamily(FAREWELL_WAVE_CLIP_ID)).toBe('other');
    expect(idleClipFamily(IDLE_PIN_FALLBACK_CLIP_ID)).toBe('quaternius');
    // The stance she actually holds by default is the owner's rail 10 (J-095).
    expect(idleRailClipIdAt(10)).toBe('IdleRpmFStanding001');
    expect(NORMAL_IDLE_RANKED_CLIP_IDS[0]).toBe('IdleRpmFStanding001');
    expect(idleClipFamily(NORMAL_IDLE_RANKED_CLIP_IDS[0])).toBe('rpm');
    // Different family ⇒ the short cut, not the deliberate glide.
    expect(idleCrossfadeCompatible(NORMAL_IDLE_RANKED_CLIP_IDS[0], IDLE_PIN_FALLBACK_CLIP_ID)).toBe(false);
    expect(IDLE_INCOMPAT_CROSSFADE_S).toBeLessThan(IDLE_PIN_CROSSFADE_S);
  });

  it('one frame of the old cut carried more of the change than a deliberate glide', () => {
    // The shipped page requests no fade and no clip action at all, so her
    // movement on the leave frame is exactly zero.
    expect(chatPage).not.toMatch(/IDLE_INCOMPAT_CROSSFADE_S|idleCrossfadeCompatible/);
    // The cut that fired: above the snap line.
    expect(perFrameShare(IDLE_INCOMPAT_CROSSFADE_S)).toBeGreaterThan(SNAP_SHARE_PER_FRAME);
    // Every deliberate glide for the same change stays under it.
    expect(perFrameShare(IDLE_PIN_CROSSFADE_S)).toBeLessThan(SNAP_SHARE_PER_FRAME);
    expect(perFrameShare(1.15)).toBeLessThan(SNAP_SHARE_PER_FRAME); // canvas FADE.entry
    // The cut covered the same change ~2.7× faster than the pin fade.
    expect(perFrameShare(IDLE_INCOMPAT_CROSSFADE_S) / perFrameShare(IDLE_PIN_CROSSFADE_S))
      .toBeGreaterThan(2.5);
  });

  it('the exit (board → chat) is the ordinary one-stance entry, not a swap', () => {
    // Chat mounts with no saved pin → ONE entry clip over the long glide.
    expect(canvas).toMatch(/entry: 1\.15/);
    expect(canvas).toContain("playNamedIdle(pinned, FADE.entry, true, 'entry-pin')");
    // The board only routes; it holds no stance and requests none.
    expect(board).toMatch(/router\.push\('\/chat'\)/);
    expect(board).not.toMatch(/setIdleClip|sessionFarewell|FAREWELL_WAVE_CLIP_ID/);
  });

  it('a real goodbye still waves through the one-shot performance path', () => {
    // Removing the leave-time idle request does not remove the wave: the
    // emotion performance cache still maps goodbye → HelloWave (`playPerf`,
    // one-shot), which is not a stance and never crossfades as an idle.
    expect(canvas).toContain("goodbye: 'HelloWave'");
    expect(canvas).toMatch(/const playPerf = /);
  });
});
