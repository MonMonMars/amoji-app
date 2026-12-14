'use client';
// J-115 — the top-left chat thumbnail: the character CARD art, cropped to the
// face. The source is the same PNG the select board paints; there is no canvas
// and no runtime VRM frame here.
//
// J-144 — two fixes to the merged chip:
//   • the source is resolved by the SAME rule the selection board uses
//     (`bigheadPath(id) ?? character.image`, see app/chat/page.tsx), so the
//     chat corner can no longer show a different face than the card tapped;
//   • the crop is looked up per character id in
//     `lib/character-face-crops.ts` (measured on both shipped packs), and only
//     ids the table misses use the two measured aspect boxes in
//     `lib/card-face-crop.ts`. Never a guessed zoom.
import { useState } from 'react';
import { assetUrl } from '../lib/asset';
import {
  CARD_FACE_CROP_TALL,
  cardFaceCrop,
  cardFaceCropStyle,
  type CardFaceCrop,
} from '../lib/card-face-crop';
import { faceCropCss, measuredFaceCrop } from '../lib/character-face-crops';

export default function CardFacePortrait({
  src,
  name,
  id,
  className = '',
  imgClassName = '',
  onFail,
}: {
  src: string;
  name: string;
  /** Character id — the per-id crop table's key. */
  id?: string;
  /** Layout classes for the square, overflow-hidden box. */
  className?: string;
  imgClassName?: string;
  /** Parent hides the thumbnail and paints its initial instead. */
  onFail?: () => void;
}) {
  // Aspect fallback (only consulted when the id has no measured box, or before
  // naturalWidth/naturalHeight are known).
  const [aspectCrop, setAspectCrop] = useState<CardFaceCrop>(CARD_FACE_CROP_TALL);
  const [failed, setFailed] = useState(false);

  if (failed) return null;

  const measured = measuredFaceCrop(id);

  return (
    <span className={`relative block h-full w-full overflow-hidden ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={assetUrl(src)}
        alt={name}
        draggable={false}
        data-testid="card-face-portrait"
        data-character-id={id}
        data-crop={measured ? 'measured' : aspectCrop === CARD_FACE_CROP_TALL ? 'tall' : 'square'}
        onLoad={(event) => {
          const img = event.currentTarget;
          setAspectCrop(cardFaceCrop(img.naturalWidth, img.naturalHeight));
        }}
        onError={() => {
          setFailed(true);
          onFail?.();
        }}
        className={`pointer-events-none select-none ${imgClassName}`}
        style={
          measured
            ? { position: 'absolute', maxWidth: 'none', ...faceCropCss(measured) }
            : cardFaceCropStyle(aspectCrop)
        }
      />
    </span>
  );
}
