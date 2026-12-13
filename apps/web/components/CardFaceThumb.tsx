'use client';
// J-114 — the character-chip thumbnail, framed on the FACE of the character's
// own card art. Replaces the live 3D-render still in the chat room's top-left
// plate (owner, 2026-12-13: 「there is a thumnail of the character, please
// update teh thumnail using the character card, crop the big face area of each
// character card image. exisiting is 3D model which looks bad.」).
//
// Source is the SAME asset the selection card paints, in the same priority
// order (components/ModelThumb.tsx): local `/thumbs/bighead/{id}_bighead.png`,
// else the cast photo (`character.image`, which is the CDN card art for the
// 88-188 batch). So this chip can never disagree with the card.
//
// The crop is pure CSS with zero new assets and zero runtime CV: the measured
// box (lib/character-face-crops.ts) becomes a width/left/top triple. The image
// is never used as a `background` or a canvas — an `<img>` scaled to
// `100/side %` and shifted so the face centre lands on the disc centre. That
// keeps the source's own resolution (measured: the face still lands at <= 1:1
// device pixels in a 28 px disc at DPR 3, so nothing is upscaled blurry).
//
// 2D faces are respected: Mira (`faceStyle: 'soft'`) draws the same calm
// in-canvas frame the card uses, and Pixel (`faceStyle: 'led'`, a 512x512 SVG
// head) has no measured crop — the unmeasured box IS the whole square, which is
// correct for that art.
import { useState } from 'react';
import { assetUrl } from '../lib/asset';
import { bigheadPath } from '../lib/bighead';
import { faceCropFor, faceCropCss, UNMEASURED_CROP, type FaceCrop } from '../lib/character-face-crops';
import SoftFaceThumb from './SoftFaceThumb';

export default function CardFaceThumb({
  id,
  name,
  accent,
  image,
  faceStyle,
  className = '',
}: {
  id: string;
  name: string;
  accent: string;
  /** Cast photo (CDN card art for the newer batch). The card's fallback, reused. */
  image?: string;
  /** `soft` = Mira's canvas face. `led` = Pixel's square SVG head. */
  faceStyle?: 'led' | 'soft';
  /** Size + layout, e.g. `h-7 w-7`. The disc clip stays here. */
  className?: string;
}) {
  const bighead = bigheadPath(id);
  const primary = bighead ? assetUrl(bighead) : null;
  const fallback = image ? assetUrl(image) : null;
  const identity = `${primary ?? ''}|${fallback ?? ''}`;
  const [load, setLoad] = useState<{ identity: string; step: number }>({ identity: '', step: 0 });
  const step = load.identity === identity ? load.step : 0;
  // step 0: measured card art. step 1: the card's own fallback photo, at the
  // unmeasured box (we did not measure THAT framing, so no guessed face zoom —
  // it gets today's top-square crop instead of a mangled one). step 2: neutral.
  const src = step === 0 ? primary ?? fallback : step === 1 && primary && fallback ? fallback : null;
  const crop: FaceCrop = step === 0 ? faceCropFor(id) : UNMEASURED_CROP;

  const shell = `relative flex shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-bold text-black/70 ${className}`;

  if (faceStyle === 'soft') {
    return (
      <span className={shell} style={{ background: '#0b0b12' }}>
        <SoftFaceThumb name={name} />
      </span>
    );
  }

  return (
    <span
      className={shell}
      style={{ background: src ? '#0b0b12' : `radial-gradient(circle at 35% 30%, #ffffffcc, ${accent})` }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={name}
          draggable={false}
          onError={() => setLoad({ identity, step: step + 1 > 1 || !(primary && fallback) ? 2 : 1 })}
          className="absolute max-w-none"
          style={faceCropCss(crop)}
        />
      ) : (
        name.trim().charAt(0).toUpperCase()
      )}
    </span>
  );
}
