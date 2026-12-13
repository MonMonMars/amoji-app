// J-115 — the chat room's top-left thumbnail is a FACE crop of the character
// CARD art, not a WebGL frame and not the whole card shrunk into a 28 px circle.
//
// Owner 2026-12-13, verbatim:
//   「the top left corner of chat room, there is a thumnail of the character,
//   please update teh thumnail using the character card, crop the big face area
//   of each character card image. exisiting is 3D model which looks bad.」
//
// The card art ships in two shapes (both served from the cast CDN / the release
// asset the select board already paints):
//   • tall 3:4  — 384×512 (382×512 for the illustrated 47–87 set): full body,
//     the face is a small feature near the top of the card.
//   • square 1:1 — 384×384 (the free-library batch): a bust, face near centre.
//
// One fraction cannot honestly serve both: on a tall card the face centre is
// ~12 % down, on a square card ~53 % down. So the focal rectangle is a small
// documented table keyed by card aspect, and `cardFaceCropStyle` turns it into
// exact CSS. The crop is a SQUARE IN PIXELS (side = `sizeH` × card height),
// centred on `(cx, cy)`; the `<img>` is scaled by height so no aspect ratio is
// distorted, and `translateX(-50%)` keeps it centred because every card's face
// is centred horizontally.
//
// The numbers were measured, not eyeballed: anime-face-detector (YOLOv3) on a
// representative sample — tall 384×512 (a289), square 384×384 (a01, a64, a71,
// a74, a82, a93, a99, a104) — every detected face box falls inside the chosen
// crop with margin. See tests/card-face-thumbnail.test.ts for the pinned table.
import type { CSSProperties } from 'react';

export interface CardFaceCrop {
  /** Horizontal centre of the face, as a fraction of card width. */
  cx: number;
  /** Vertical centre of the face, as a fraction of card height. */
  cy: number;
  /** Side of the square crop, as a fraction of card HEIGHT. */
  sizeH: number;
}

/** 3:4 full-body cards (384×512, 382×512). */
export const CARD_FACE_CROP_TALL: CardFaceCrop = { cx: 0.5, cy: 0.125, sizeH: 0.24 };

/** 1:1 bust cards (384×384). */
export const CARD_FACE_CROP_SQUARE: CardFaceCrop = { cx: 0.5, cy: 0.54, sizeH: 0.49 };

/** Below this width/height ratio the card is laid out like the tall 3:4 set. */
export const TALL_CARD_ASPECT = 0.9;

/**
 * Pick the documented focal rect for a card. A missing/zero size (still
 * loading) defaults to the tall table — the owner's current pick is tall and
 * the first paint is corrected by `onLoad` once the real size is known.
 */
export function cardFaceCrop(width: number, height: number): CardFaceCrop {
  if (!width || !height) return CARD_FACE_CROP_TALL;
  return width / height < TALL_CARD_ASPECT ? CARD_FACE_CROP_TALL : CARD_FACE_CROP_SQUARE;
}

/**
 * CSS for the `<img>` inside a square, `overflow-hidden` box. The rendered
 * image is `1 / sizeH` of the box tall, so the crop is a magnified square, and
 * `top` is solved so the source point `(cx, cy)` lands in the box centre.
 */
export function cardFaceCropStyle(crop: CardFaceCrop): CSSProperties {
  return {
    position: 'absolute',
    height: `${100 / crop.sizeH}%`,
    width: 'auto',
    maxWidth: 'none',
    left: '50%',
    top: `${(0.5 - crop.cy / crop.sizeH) * 100}%`,
    transform: 'translateX(-50%)',
  };
}
