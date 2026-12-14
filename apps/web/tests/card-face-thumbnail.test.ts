/**
 * J-115 — the top-left chat thumbnail is a FACE crop of the character card.
 *
 * Owner 2026-12-13, verbatim:
 *   「the top left corner of chat room, there is a thumnail of the character,
 *   please update teh thumnail using the character card, crop the big face area
 *   of each character card image. exisiting is 3D model which looks bad.」
 *
 * The crop is not eyeballed. The focal rects in `lib/card-face-crop.ts` were
 * measured with `anime-face-detector` (YOLOv3) on a representative sample of
 * the real shipped cards: a tall 384×512 card, four 384×384 busts including
 * the largest face and the lowest face. The test below re-derives the pixel
 * rect from the documented fractions and asserts every detected face lies
 * inside it with margin.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CARD_FACE_CROP_SQUARE,
  CARD_FACE_CROP_TALL,
  TALL_CARD_ASPECT,
  cardFaceCrop,
  cardFaceCropStyle,
  type CardFaceCrop,
} from '../lib/card-face-crop';
import { MEASURED_FACE_CROP_IDS, measuredFaceCrop } from '../lib/character-face-crops';
import { BIGHEAD_IDS, bigheadPath } from '../lib/bighead';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const chatPage = read('app/chat/page.tsx');
const statusPlate = read('components/StatusPlate.tsx');
const portrait = read('components/CardFacePortrait.tsx');

/** Pixel rect of the crop, from the documented fractions. */
function cropRect(crop: CardFaceCrop, width: number, height: number) {
  const side = crop.sizeH * height;
  const cx = crop.cx * width;
  const cy = crop.cy * height;
  return { x1: cx - side / 2, y1: cy - side / 2, x2: cx + side / 2, y2: cy + side / 2 };
}

/**
 * Detected face boxes (anime-face-detector, YOLOv3) from the real cards. The
 * card dimensions are the detected native sizes.
 */
const SAMPLE = [
  { name: 'tall 3:4 — a289 mobstudentglasses', w: 384, h: 512, face: [164, 37, 219, 86] },
  { name: 'square bust — a01 shino', w: 384, h: 384, face: [131, 130, 254, 246] },
  { name: 'square, largest face — a64 lily', w: 384, h: 384, face: [115, 133, 272, 284] },
  { name: 'square, lowest face — a82 renel bonnie', w: 384, h: 384, face: [130, 179, 256, 294] },
  { name: 'square, highest face — a74 mizuka', w: 384, h: 384, face: [119, 118, 266, 255] },
  { name: 'square, a104 simplebrownsailorjk', w: 384, h: 384, face: [130, 130, 256, 249] },
  { name: 'square, a93 edokko', w: 384, h: 384, face: [123, 125, 258, 253] },
  { name: 'square, a99 miyora', w: 384, h: 384, face: [134, 140, 254, 270] },
  { name: 'square, a71 mary sweety', w: 384, h: 384, face: [118, 127, 266, 269] },
];

describe('J-115 — card-face thumbnail', () => {
  it('uses the character card image URL, not a 3D canvas', () => {
    // J-144: bighead-first, exactly like the selection board's ModelThumb.
    expect(chatPage).toContain('bigheadPath(character.id) ?? character.image');
    expect(chatPage).toMatch(/import \{ bigheadPath \} from '\.\.\/\.\.\/lib\/bighead'/);
    expect(chatPage).toMatch(/<StatusPlate[\s\S]{0,400}?characterId=\{character\.id\}/);
    expect(statusPlate).toContain('<CardFacePortrait');
    expect(statusPlate).toContain('src={portrait}');
    expect(statusPlate).toContain('id={characterId}');
    // No canvas / VRM frame may be painted inside the status plate.
    expect(statusPlate).not.toContain('<canvas');
    expect(statusPlate).not.toContain('<CompanionCanvas');
    expect(statusPlate).not.toContain('ModelPreview');
    // The component is one honest <img> fed through assetUrl.
    expect(portrait).toContain('src={assetUrl(src)}');
    expect(portrait).toContain('data-testid="card-face-portrait"');
    expect(portrait).not.toContain('<canvas');
  });

  it('pins the documented focal rects', () => {
    expect(TALL_CARD_ASPECT).toBe(0.9);
    expect(CARD_FACE_CROP_TALL).toEqual({ cx: 0.5, cy: 0.125, sizeH: 0.24 });
    expect(CARD_FACE_CROP_SQUARE).toEqual({ cx: 0.5, cy: 0.54, sizeH: 0.49 });
    // Aspect chooses the table: tall 3:4 vs square/wide.
    expect(cardFaceCrop(384, 512)).toBe(CARD_FACE_CROP_TALL);
    expect(cardFaceCrop(382, 512)).toBe(CARD_FACE_CROP_TALL);
    expect(cardFaceCrop(384, 384)).toBe(CARD_FACE_CROP_SQUARE);
    expect(cardFaceCrop(512, 384)).toBe(CARD_FACE_CROP_SQUARE);
    // A not-yet-loaded/zero image starts on the tall table.
    expect(cardFaceCrop(0, 0)).toBe(CARD_FACE_CROP_TALL);
  });

  it('turns the focal rect into exact cover-style CSS (no distortion)', () => {
    const style = cardFaceCropStyle(CARD_FACE_CROP_TALL);
    expect(style.position).toBe('absolute');
    expect(style.height).toBe(`${100 / CARD_FACE_CROP_TALL.sizeH}%`);
    expect(style.width).toBe('auto');
    expect(style.maxWidth).toBe('none');
    expect(style.left).toBe('50%');
    expect(style.transform).toBe('translateX(-50%)');
    // top solves so source `cy` lands in the box centre.
    expect(style.top).toBe(`${(0.5 - CARD_FACE_CROP_TALL.cy / CARD_FACE_CROP_TALL.sizeH) * 100}%`);
  });

  it('every measured face lies inside the chosen crop with margin', () => {
    for (const sample of SAMPLE) {
      const crop = cardFaceCrop(sample.w, sample.h);
      const rect = cropRect(crop, sample.w, sample.h);
      const [x1, y1, x2, y2] = sample.face;
      expect(x1, `${sample.name}: left edge`).toBeGreaterThanOrEqual(rect.x1);
      expect(y1, `${sample.name}: top edge`).toBeGreaterThanOrEqual(rect.y1);
      expect(x2, `${sample.name}: right edge`).toBeLessThanOrEqual(rect.x2);
      expect(y2, `${sample.name}: bottom edge`).toBeLessThanOrEqual(rect.y2);
      // A face must never touch the crop edge — that is what "big face area,
      // not a cropped forehead" means.
      const margin = Math.min(x1 - rect.x1, y1 - rect.y1, rect.x2 - x2, rect.y2 - y2);
      expect(margin, `${sample.name}: margin`).toBeGreaterThanOrEqual(4);
    }
  });

  it('degrades to the honest initial when the image is missing or fails', () => {
    expect(portrait).toContain('onError={() => {');
    expect(portrait).toContain('setFailed(true)');
    expect(portrait).toContain('if (failed) return null');
    expect(portrait).toContain('onFail?.()');
    // StatusPlate hides the failed thumbnail and paints the name's initial.
    expect(statusPlate).toContain('onFail={() => setFaceOk(false)}');
    expect(statusPlate).toContain('portrait && faceOk');
    expect(statusPlate).toContain('name[0]');
  });
});

/**
 * J-144 — the chip prefers the local bighead art, so the crop table must be
 * keyed by character id and must actually cover that pack. The boxes in
 * `lib/character-face-crops.ts` were measured on the primary art the chip
 * paints: all 84 local bigheads (382x512 busts) plus the CDN card-art ids.
 */
describe('J-144 — per-id face crop, bighead-first', () => {
  const measured = (id?: string) => measuredFaceCrop(id);

  it('keys the measured table by character id and leaves unknown ids to the aspect table', () => {
    expect(MEASURED_FACE_CROP_IDS.length).toBe(183);
    expect(measured('a01-shino')).toEqual([0.5964, 0.5419, 0.8072]);
    expect(measured('a104-simplebrownsailorjk')).toEqual([0.5052, 0.4241, 0.6545]);
    // A future card has no box, so the chip falls back to the measured aspect
    // rect instead of a guessed zoom.
    expect(measured('a-future-card')).toBeUndefined();
    expect(measured('')).toBeUndefined();
    expect(measured(undefined)).toBeUndefined();
    expect(portrait).toContain('const measured = measuredFaceCrop(id)');
    expect(portrait).toContain('data-crop={measured ?');
  });

  it('the table covers every local bighead the chip now prefers', () => {
    expect(BIGHEAD_IDS.length).toBe(84);
    expect(BIGHEAD_IDS.filter((id) => !MEASURED_FACE_CROP_IDS.includes(id))).toEqual([]);
  });

  it('each local bighead is the 382x512 bust art the boxes were measured on', () => {
    let checked = 0;
    for (const id of BIGHEAD_IDS) {
      const p = bigheadPath(id);
      expect(p, id).toBeTruthy();
      const buf = fs.readFileSync(path.join(ROOT, 'public', p as string));
      // PNG IHDR: width at 16..20, height at 20..24, big endian.
      expect([buf.readUInt32BE(16), buf.readUInt32BE(20)], id).toEqual([382, 512]);
      checked += 1;
    }
    expect(checked).toBe(84);
  }, 20_000);
});
