'use client';
// Real night sky while the stargazing demo chip is active.
//
// Not a particle field: every dot is a catalogued star (Hipparcos subset in
// lib/sky/stars.json), converted RA/Dec -> alt/az for the observer's real
// place and the current time, projected stereographically around the view
// centre. Drag pans, wheel/pinch zooms, the horizon is where the maths says.
//
// Pointer rules:
//   - while inactive the component renders NOTHING (return null), so the sky
//     can never eat a chat tap;
//   - while active only the canvas itself opts into pointer events
//     (`pointer-events-auto` on top of a `pointer-events-none` root), and only
//     the primary button / a finger starts a pan, so the existing PC
//     middle-drag camera gesture is never intercepted;
//   - the wheel listener is non-passive but calls preventDefault ONLY when the
//     zoom actually moved, so at the FOV limits the page keeps its scroll.
//   - no z-index on the root: since #654 the sky is a CHILD of the z-50 game
//     stage, so it must stay in DOM order. A `z-[4]` here would paint over the
//     stage's HUD and its quit button (the sky's gradient is opaque).
import { useEffect, useRef, useState } from 'react';
import { visibleShippedSky } from '../lib/sky-catalogue';
import { getSkyOrientation, setSkyOrientation } from '../lib/sky-orientation';
import { resolveSkyObserver, type SkyObserver } from '../lib/sky-observer';
import { horizonCircle, projectHorizon, viewBasis } from '../lib/sky-projection';
import { drawSky, type HorizonSample } from '../lib/sky-render';
import { dragView, pinchView, zoomView, type SkyView } from '../lib/sky-view';

export default function WatchingStarsBackdrop({ active }: { active: boolean }) {
  // Inactive: nothing is mounted, nothing can capture a pointer.
  if (!active) return null;
  return <StarSky />;
}

function StarSky() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [observer, setObserver] = useState<SkyObserver | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resolved = resolveSkyObserver();
    setObserver(resolved);

    const size = { width: 0, height: 0, dpr: 1 };
    let view: SkyView = getSkyOrientation();
    let raf = 0;

    const draw = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const { width, height, dpr } = size;
      if (!(width > 0) || !(height > 0)) return;
      const points = visibleShippedSky(resolved, Date.now(), view, width, height);
      const basis = viewBasis(view.az, view.alt);
      const horizon: HorizonSample[] = horizonCircle(3).map((h) =>
        projectHorizon(h.e, h.n, h.u, basis, view.fov, width, height),
      );
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawSky(ctx, { width, height, fov: view.fov, points, horizon });
    };

    const schedule = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        draw();
      });
    };

    const measure = () => {
      const width = host.clientWidth || window.innerWidth || 0;
      const height = host.clientHeight || window.innerHeight || 0;
      const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      size.width = width;
      size.height = height;
      size.dpr = dpr;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      schedule();
    };

    const applyView = (next: SkyView) => {
      view = next;
      // Publish to the shared store so the 3D character can look the same way.
      setSkyOrientation(next);
      schedule();
    };

    // ---- pointer: one finger / left button pans, two fingers pinch-zoom ----
    const pointers = new Map<number, { x: number; y: number }>();
    let pinch: { dist: number; fov: number } | null = null;

    const spread = () => {
      const pts = [...pointers.values()];
      if (pts.length < 2) return 0;
      return Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
    };

    const onPointerDown = (e: PointerEvent) => {
      // Middle/right button belongs to the camera gesture, not the sky.
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* older Safari */
      }
      if (pointers.size === 2) pinch = { dist: spread(), fov: view.fov };
      host.dataset.skyDragging = '1';
    };

    const onPointerMove = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      prev.x = e.clientX;
      prev.y = e.clientY;
      if (pointers.size >= 2 && pinch) {
        const dist = spread();
        if (dist > 0) applyView(pinchView({ ...view, fov: pinch.fov }, pinch.dist, dist).view);
        return;
      }
      applyView(dragView(view, dx, dy, size.width, size.height));
    };

    const onPointerUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        /* not captured */
      }
      if (pointers.size < 2) pinch = null;
      if (pointers.size === 0) delete host.dataset.skyDragging;
    };

    // ---- wheel: zoom, but never trap the page at a limit ----
    const onWheel = (e: WheelEvent) => {
      const { view: next, changed } = zoomView(view, e.deltaY);
      if (!changed) return; // at SKY_FOV_MIN/MAX: let the page scroll
      e.preventDefault();
      applyView(next);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') schedule();
    };

    measure();
    const resizeObs = new ResizeObserver(measure);
    resizeObs.observe(host);
    // The sky turns ~15 deg/hour; a minute between refreshes is imperceptible.
    const tick = window.setInterval(schedule, 60_000);

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', measure);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.clearInterval(tick);
      resizeObs.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', measure);
      delete host.dataset.skyDragging;
    };
  }, []);

  return (
    <div
      ref={hostRef}
      data-testid="watching-stars-backdrop"
      className="pointer-events-none fixed inset-0 select-none overflow-hidden"
      aria-hidden
    >
      <div className="absolute inset-0 bg-gradient-to-b from-[#04070f] via-[#0a1130] to-[#010206]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_18%,rgba(84,110,190,0.32),transparent_62%)]" />
      <canvas
        ref={canvasRef}
        data-testid="watching-stars-canvas"
        className="pointer-events-auto absolute inset-0 h-full w-full cursor-grab touch-none"
      />
      {observer?.fallback ? (
        <p
          data-testid="watching-stars-observer-note"
          className="pointer-events-none absolute bottom-3 left-3 text-[10px] leading-none tracking-wide text-slate-300/40"
        >
          {observer.label} {Math.abs(observer.lat).toFixed(1)}°{observer.lat >= 0 ? 'N' : 'S'}{' '}
          {Math.abs(observer.lon).toFixed(1)}°{observer.lon >= 0 ? 'E' : 'W'}
        </p>
      ) : null}
    </div>
  );
}
