/**
 * J-114 — the chat-room chip is a FACE CROP of the character's own card art.
 *
 * Owner 2026-12-13: 「the top left corner of chat room, there is a thumnail of
 * the character, please update teh thumnail using the character card, crop the
 * big face area of each character card image. exisiting is 3D model which looks
 * bad.」
 *
 * The pack art is not uniform (84 bust cards at 382x512, 99 full-body cards at
 * 384x512), so the boxes are per-character, measured at authoring time and
 * committed in lib/character-face-crops.ts. This pins the numbers and the
 * geometry, not the measurement tool:
 *   · every live card has a measured box;
 *   · the box never leaves its image, and it always fully covers the disc (no
 *     gaps / letterboxing at any avatar size);
 *   · each pack's box lands where that pack's faces actually are (a table
 *     generated with the wrong pack's numbers fails here);
 *   · the CSS maps the measured face centre onto the disc centre exactly.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MEASURED_FACE_CROP_IDS,
  UNMEASURED_CROP,
  faceCropCss,
  faceCropFor,
} from '../lib/character-face-crops';
import { bigheadPath } from '../lib/bighead';
import { RETIRED_CAST_IDS } from '../lib/castNo';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(WEB, rel), 'utf8');
const roster = JSON.parse(fs.readFileSync(path.join(WEB, 'lib/want-roster.json'), 'utf8')) as {
  characters: { id: string; imageUrl?: string; imageFile?: string }[];
};

/** Measured source sizes (authoring-time, asserted below for the local files). */
const BIGHEAD_ASPECT = 512 / 382;
const CARD_ASPECT = 512 / 384;

const live = roster.characters.filter((c) => !RETIRED_CAST_IDS.includes(c.id));
const packOf = (id: string) => (bigheadPath(id) ? 'bighead' : 'card');
const aspectOf = (id: string) => (packOf(id) === 'bighead' ? BIGHEAD_ASPECT : CARD_ASPECT);

describe('every live card has a measured face box', () => {
  it('the live cast is 175 cards after J-119 and all of them are measured', () => {
    expect(live.length).toBe(175);
    const missing = live.filter((c) => !MEASURED_FACE_CROP_IDS.includes(c.id)).map((c) => c.id);
    expect(missing).toEqual([]);
    expect(MEASURED_FACE_CROP_IDS.length).toBeGreaterThanOrEqual(181);
  });

  it('each of the 84 local bigheads is the 382x512 bust art the boxes assume', () => {
    let checked = 0;
    for (const id of MEASURED_FACE_CROP_IDS) {
      const p = bigheadPath(id);
      if (!p) continue;
      const buf = fs.readFileSync(path.join(WEB, 'public', p));
      // PNG IHDR: width at 16..20, height at 20..24, big endian.
      expect([buf.readUInt32BE(16), buf.readUInt32BE(20)], id).toEqual([382, 512]);
      checked += 1;
    }
    expect(checked).toBe(84);
    // 84 PNGs of ~300 KB each; give it room on a loaded CI box (it is 35 ms idle).
  }, 20_000);

  it('a box never leaves the image and always covers the whole disc', () => {
    for (const id of MEASURED_FACE_CROP_IDS) {
      const [cx, cy, side] = faceCropFor(id);
      const h = aspectOf(id);
      expect(side, id).toBeGreaterThan(0.1);
      expect(side, id).toBeLessThanOrEqual(1);
      expect(cx - side / 2, id).toBeGreaterThanOrEqual(-1e-6);
      expect(cx + side / 2, id).toBeLessThanOrEqual(1 + 1e-6);
      expect(cy - side / 2, id).toBeGreaterThanOrEqual(-1e-6);
      expect(cy + side / 2, id).toBeLessThanOrEqual(h + 1e-6);
      // Image is `100/side` % wide and `100*h/side` % tall: it must reach past
      // the disc on all four sides or the chip would show a gap.
      const { width, left, top } = faceCropCss(faceCropFor(id));
      const w = parseFloat(width);
      const t = parseFloat(top);
      expect(parseFloat(left), id).toBeLessThanOrEqual(0.0001);
      expect(parseFloat(left) + w, id).toBeGreaterThanOrEqual(100 - 0.0001);
      expect(t, id).toBeLessThanOrEqual(0.0001);
      expect(t + (w * h), id).toBeGreaterThanOrEqual(100 - 0.0001);
    }
  });
});

describe('the pack framing is actually respected (not a blind centre crop)', () => {
  const faceY = (id: string) => faceCropFor(id)[1] / aspectOf(id);

  it('bust cards hug the head; full-body cards sit high on the figure', () => {
    const bigheads = MEASURED_FACE_CROP_IDS.filter((id) => packOf(id) === 'bighead');
    const cards = MEASURED_FACE_CROP_IDS.filter((id) => packOf(id) === 'card');
    expect(bigheads.length).toBe(84);
    expect(cards.length).toBeGreaterThanOrEqual(97);
    for (const id of bigheads) {
      expect(faceY(id), id).toBeGreaterThan(0.18);
      expect(faceY(id), id).toBeLessThan(0.5);
      // Bust art is framed on the head, not on a full body: a face-only zoom
      // would be well under a third of the width. (a couple of cards are tighter
      // than the pack median because the detector boxed the inner face.)
      expect(faceCropFor(id)[2], id).toBeGreaterThan(0.33);
    }
    const bigSides = bigheads.map((id) => faceCropFor(id)[2]).sort((a, b) => a - b);
    expect(bigSides[Math.floor(bigSides.length / 2)]).toBeGreaterThan(0.5);
    for (const id of cards) {
      // Full-body art: eyes in the top quarter, head ~18% of the width.
      expect(faceY(id), id).toBeGreaterThan(0.06);
      expect(faceY(id), id).toBeLessThan(0.28);
      expect(faceCropFor(id)[2], id).toBeLessThan(0.4);
    }
  });

  it('a blind centre square would be wrong for the full-body pack — pinned by the numbers', () => {
    // Centre of a 384x512 card is y = 0.5 of the HEIGHT; the measured face is
    // well above it on every full-body card, which is exactly why the old
    // "object-cover object-center" chip failed and why we do not do it.
    const cards = MEASURED_FACE_CROP_IDS.filter((id) => packOf(id) === 'card');
    expect(cards.length).toBeGreaterThan(90);
    for (const id of cards) expect(faceY(id), id).toBeLessThan(0.45);
  });
});

describe('the CSS lands the measured face centre on the disc centre', () => {
  it('face centre maps to 50%/50% for every card', () => {
    for (const id of MEASURED_FACE_CROP_IDS) {
      const [cx, cy, side] = faceCropFor(id);
      const { width, left, top } = faceCropCss(faceCropFor(id));
      const w = parseFloat(width);
      // x: left + cx*w == 50   ·   y: top + cy*w == 50 (cy is width-normalised,
      // and the disc is square, so the same scale applies on both axes).
      expect(parseFloat(left) + cx * w, id).toBeCloseTo(50, 9);
      expect(parseFloat(top) + cy * w, id).toBeCloseTo(50, 9);
      expect(side).toBeGreaterThan(0);
    }
  });

  it('an unmeasured id keeps today’s top-square crop, never a guessed face zoom', () => {
    expect(faceCropFor('a-future-card')).toBe(UNMEASURED_CROP);
    expect(faceCropCss(UNMEASURED_CROP)).toEqual({ width: '100%', left: '0%', top: '0%' });
  });
});

describe('the room wires the card chip, not the 3D render still', () => {
  const plate = read('components/StatusPlate.tsx');
  const page = read('app/chat/page.tsx');
  const chip = read('components/CardFaceThumb.tsx');

  it('StatusPlate paints the measured card-art chip on the face', () => {
    expect(plate).toContain('<CardFaceThumb');
    expect(plate).toContain('className="h-7 w-7"');
    // The old render still + its top-anchored object-fit are gone.
    expect(plate).not.toContain('object-top');
    expect(plate).not.toContain('assetUrl(portrait)');
    // The circular clip stays.
    expect(plate).toContain('rounded-full');
  });

  it('the chat page hands it the character id so the box is looked up by id', () => {
    expect(page).toMatch(/<StatusPlate[\s\S]{0,300}?characterId=\{character\.id\}/);
    expect(page).toMatch(/<StatusPlate[\s\S]{0,300}?faceStyle=\{character\.faceStyle\}/);
  });

  it('the chip reuses the selection card’s asset order and does the crop in CSS', () => {
    expect(chip).toContain("import { bigheadPath } from '../lib/bighead'");
    expect(chip).toContain('bigheadPath(id)');
    // Same primary/fallback order as components/ModelThumb.tsx.
    expect(chip).toMatch(/const primary = bighead \? assetUrl\(bighead\) : null;/);
    expect(chip).toMatch(/const fallback = image \? assetUrl\(image\) : null;/);
    // No runtime CV, no generated crops, no background-image sizing games.
    expect(chip).not.toContain('createImageBitmap');
    expect(chip).not.toContain('background-image');
    expect(chip).toContain('faceCropCss(crop)');
  });

  it('the two 2D faces still show something sensible', () => {
    // Mira: the same in-canvas calm frame the card draws.
    expect(chip).toContain("if (faceStyle === 'soft')");
    expect(chip).toContain('<SoftFaceThumb name={name} />');
    // Pixel: a 512x512 SVG head, no measured crop — the whole square is right.
    expect(faceCropFor('pixel-face')).toBe(UNMEASURED_CROP);
    expect(faceCropCss(UNMEASURED_CROP).width).toBe('100%');
    // A failed image falls back to the neutral initial chip, never the 3D plate.
    expect(chip).toMatch(/name\.trim\(\)\.charAt\(0\)\.toUpperCase\(\)/);
  });
});
