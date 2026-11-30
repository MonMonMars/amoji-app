'use client';
// Picker thumbnail for a soft-face character: ONE calm frame rendered by the
// real face renderer. No new image asset, no SSR/asset drift, no hotlink.
import { useEffect, useRef } from 'react';
import {
  advanceSoftFace,
  createSoftFacePainter,
  createSoftFaceState,
  softFaceBackingSize,
} from '../lib/soft-face';

export default function SoftFaceThumb({ name }: { name: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const painter = createSoftFacePainter(ctx);
    const state = createSoftFaceState();
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    let drawn = '';

    const paint = () => {
      const rect = canvas.getBoundingClientRect();
      const cssW = rect.width || canvas.clientWidth || 1;
      const cssH = rect.height || canvas.clientHeight || 1;
      const size = softFaceBackingSize(cssW, cssH, dpr);
      const key = `${size.width}x${size.height}`;
      if (key === drawn) return;
      drawn = key;
      canvas.width = size.width;
      canvas.height = size.height;
      painter.resize(size.width, size.height);
      // Calm, attentive: the resting look, no blink, no saccade. A few short
      // steps let the expression channels settle so the card is not blank-cold.
      const mood = { hints: { contentment: 0.35 }, status: 'idle' as const, voice: 0 };
      for (let t = 0; t < 500; t += 16) advanceSoftFace(state, mood, 16);
      painter.draw(state, { backdrop: 'card' });
    };

    paint();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(paint) : null;
    ro?.observe(canvas);
    return () => ro?.disconnect();
  }, []);

  return <canvas ref={canvasRef} role="img" aria-label={name} className="absolute inset-0 h-full w-full" />;
}
