'use client';
// J-115 — the top-left chat thumbnail: the character CARD art, cropped to the
// face. The source is the same `character.image` PNG the select board uses;
// there is no canvas and no runtime VRM frame here. `lib/card-face-crop.ts`
// owns the documented focal rects and the exact CSS, so this component stays
// one honest `<img>` with one `onError` fallback.
import { useState } from 'react';
import { assetUrl } from '../lib/asset';
import {
  CARD_FACE_CROP_TALL,
  cardFaceCrop,
  cardFaceCropStyle,
  type CardFaceCrop,
} from '../lib/card-face-crop';

export default function CardFacePortrait({
  src,
  name,
  className = '',
  imgClassName = '',
  onFail,
}: {
  src: string;
  name: string;
  /** Layout classes for the square, overflow-hidden box. */
  className?: string;
  imgClassName?: string;
  /** Parent hides the thumbnail and paints its initial instead. */
  onFail?: () => void;
}) {
  const [crop, setCrop] = useState<CardFaceCrop>(CARD_FACE_CROP_TALL);
  const [failed, setFailed] = useState(false);

  if (failed) return null;

  return (
    <span className={`relative block h-full w-full overflow-hidden ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={assetUrl(src)}
        alt={name}
        draggable={false}
        data-testid="card-face-portrait"
        data-crop={crop === CARD_FACE_CROP_TALL ? 'tall' : 'square'}
        onLoad={(event) => {
          const img = event.currentTarget;
          setCrop(cardFaceCrop(img.naturalWidth, img.naturalHeight));
        }}
        onError={() => {
          setFailed(true);
          onFail?.();
        }}
        className={`pointer-events-none select-none ${imgClassName}`}
        style={cardFaceCropStyle(crop)}
      />
    </span>
  );
}
