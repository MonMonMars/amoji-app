'use client';
// J-131 (owner 2026-12-13) — the procedural water layer behind her while a
// swimming idle (rail 1 / rail 2) is on stage.
//
// Owner, verbatim:
//   「idle 1 and 2 is floating under water idle pose. Please make few underwater
//    background and add water bubble and fishes swimming around and use these
//    swimming idle pose.」
// He chose PROCEDURAL art: bubbles and fish drawn in code, no image assets.
//
// THE WHOLE POINT IS THAT IT COSTS ALMOST NOTHING
//   • one 2D canvas, no WebGL, no shader — entering the pose cannot compile a
//     program or lose a context;
//   • the scene's arrays are allocated ONCE (`createUnderwaterScene`) and a
//     resize repositions them (`resizeUnderwater`) instead of rebuilding;
//   • 57 shapes a frame (22 bubbles, 6 fish, 26 motes, 3 shafts);
//   • the rAF loop STOPS COMPLETELY when the pose is not active and while the tab
//     is hidden, and the canvas is cleared on the way out — an idle room runs no
//     loop at all because of this file;
//   • `prefers-reduced-motion` draws one static frame and never animates.
//
// VISUAL ONLY
// The canvas is `pointer-events-none`, sits between the painted backdrop and the
// character, and never reads or writes the pose, the camera or the rig.

import { useEffect, useRef } from 'react';

import { isChatRoomSlim } from '../lib/chat-room-slim';
import { readDeviceProfile } from '../lib/render-budget';
import {
  createUnderwaterScene,
  drawUnderwater,
  isUnderwaterIdle,
  resizeUnderwater,
  stepUnderwater,
  underwaterFade,
  underwaterRunMode,
  underwaterSceneForClipId,
  UNDERWATER_MIN_ALPHA,
  type UnderwaterScene as Scene,
  type UnderwaterSceneId,
} from '../lib/underwater';

const MAX_DPR = 1.6;
const MAX_DT_MS = 50;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * The media query is read ONCE and kept in sync by its own listener. Calling
 * `matchMedia` per frame would allocate an object every 16 ms, which is the one
 * thing this layer must not do.
 */
function watchReducedMotion(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => undefined;
  }
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  const listener = () => onChange();
  if (typeof query.addEventListener === 'function') {
    query.addEventListener('change', listener);
    return () => query.removeEventListener('change', listener);
  }
  return () => undefined;
}

export default function UnderwaterScene({ clipId }: { clipId: string | null | undefined }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const active = isUnderwaterIdle(clipId);
  const sceneId = underwaterSceneForClipId(clipId);

  // The loop is created once; props are published through refs so a pose change
  // never tears the canvas down (a teardown would pop the water away).
  const activeRef = useRef(active);
  const sceneIdRef = useRef<UnderwaterSceneId | null>(sceneId);
  const kickRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    activeRef.current = active;
    if (sceneId) sceneIdRef.current = sceneId;
    kickRef.current();
  }, [active, sceneId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let scene: Scene | null = null;
    let opacity = 0;
    let raf = 0;
    let running = false;
    let last = 0;
    let w = 1;
    let h = 1;
    // Read once, then kept current by the media-query listener below.
    let reduced = prefersReducedMotion();
    // J-157: phone-class freezes fish/bubbles (still frame only).
    let slim = isChatRoomSlim(readDeviceProfile(), { reducedMotion: reduced });

    const measure = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      w = Math.max(1, Math.floor(rect.width));
      h = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (scene) resizeUnderwater(scene, w, h);
    };
    measure();

    const clear = () => {
      ctx.clearRect(0, 0, w, h);
    };

    const frame = (now: number) => {
      running = false;
      const dtMs = last > 0 ? Math.min(MAX_DT_MS, now - last) : 16;
      last = now;

      const mode = underwaterRunMode({
        active: activeRef.current,
        hidden: typeof document !== 'undefined' && document.hidden,
        reducedMotion: reduced,
        slim,
      });
      const target: 0 | 1 = mode === 'off' ? 0 : 1;
      // Reduced motion does not glide: the layer is there or it is not.
      opacity = mode === 'still' ? target : underwaterFade(opacity, target, dtMs);

      if (target === 1 && sceneIdRef.current) {
        if (!scene || scene.id !== sceneIdRef.current) {
          scene = createUnderwaterScene(sceneIdRef.current, w, h);
        }
        if (mode === 'animate') stepUnderwater(scene, dtMs / 1000);
        drawUnderwater(ctx, scene, opacity);
      } else if (opacity > UNDERWATER_MIN_ALPHA && scene) {
        // Fading out: keep painting the old scene until it is invisible.
        if (mode === 'animate') stepUnderwater(scene, dtMs / 1000);
        drawUnderwater(ctx, scene, opacity);
      } else {
        clear();
      }

      if (mode === 'off' && opacity <= UNDERWATER_MIN_ALPHA) {
        opacity = 0;
        clear();
        return; // at rest: no loop until the next activation
      }
      if (mode === 'still') return; // static frame, nothing to animate
      running = true;
      raf = requestAnimationFrame(frame);
    };

    const kick = () => {
      if (running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(frame);
    };
    kickRef.current = kick;

    const onResize = () => {
      measure();
      // A repaint is needed even in `still` mode, so always kick one frame.
      kick();
    };
    window.addEventListener('resize', onResize);
    // A tab that comes back must resume without a prop change.
    const onVisibility = () => {
      if (!document.hidden) kick();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const unwatchMotion = watchReducedMotion(() => {
      reduced = prefersReducedMotion();
      slim = isChatRoomSlim(readDeviceProfile(), { reducedMotion: reduced });
      kick();
    });

    kick();

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      unwatchMotion();
      kickRef.current = () => undefined;
      clear();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="underwater-scene"
      data-underwater-active={active ? '1' : '0'}
      data-underwater-scene={sceneId ?? ''}
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
