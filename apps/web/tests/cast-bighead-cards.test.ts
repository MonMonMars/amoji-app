import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bigheadPath } from '../lib/bighead';
import { castNo, RETIRED_CAST_IDS } from '../lib/castNo';
import { ALL_CHARACTERS, CHARACTERS, characterById } from '../lib/prefs';
import { selectionBadge, selectionCast } from '../lib/cast-adjust';

const here = path.dirname(fileURLToPath(import.meta.url));
const bigheadDir = path.resolve(here, '../public/thumbs/bighead');

/**
 * J-003 — the owner named cards 30–38 by the URLs of their card images.
 *
 * A card's identity is the stable cast badge in `lib/castNo.ts`; the image is
 * chosen from `CharacterDef.id` by `bigheadPath()` in `lib/bighead.ts`. That is
 * the same mechanism the illustrated cards 17/18/25/26/39–46 already use.
 * Nothing here may depend on the card's position in the selection fan: the fan
 * reorders itself (`selectionCast` promotes a104 to slot 3), so an index-based
 * lookup would put the wrong face under the wrong name.
 */
const CARD_30_TO_38 = [
  [30, 'a97-pee-saaya', 'Pee Saaya'],
  [32, 'a99-miyora', 'MIYORA'],
  [33, 'a103-rockredgradientjk', 'RockRedGradientJK'],
  [34, 'a104-simplebrownsailorjk', 'SimpleBrownSailorJK'],
  [35, 'a105-serizawa-aoi', 'Serizawa Aoi'],
  [36, 'a106-auroragradhairjk', 'AuroraGradHairJK'],
  [38, 'a109-riona', 'Riona'],
] as const;

/**
 * J-106 (2026-12-13): the owner deleted characters **31** and **37** from the
 * select roster. Their badges stay reserved (nothing is renumbered) and their
 * bighead PNGs stay on disk, but they are no longer live cast members — so they
 * are pinned against the catalog below instead of against the fan.
 */
const CARD_31_AND_37_RETIRED = [
  [31, 'a98-ethan'],
  [37, 'a107-dm-office-casual'],
] as const;

/** Cards 39–42 were already on the sunny-bg illustrated pack; keep them pinned. */
const CARD_39_TO_42 = [
  [39, 'a112-mahochan-jk'],
  [40, 'a114-sailor-cardigan-girl'],
  [41, 'a116-haru-uniform'],
  [42, 'a117-erigawa-risa'],
] as const;

/** Read width/height straight out of the PNG IHDR chunk — no image dependency. */
function pngSize(file: string): { width: number; height: number } {
  const buf = fs.readFileSync(file);
  expect(buf.subarray(1, 4).toString('ascii')).toBe('PNG');
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

describe('cast bighead cards 30–42 (J-003)', () => {
  it('resolves each card by its stable badge → character id → file', () => {
    for (const [card, id, name] of CARD_30_TO_38) {
      // Badge is the number the owner sees on the card.
      expect(castNo(id)).toBe(card);
      expect(selectionBadge(id)).toBe(card);
      // The roster still carries that id and name.
      expect(characterById(id).name).toBe(name);
      // The image path is derived from the id, not from a list position.
      expect(bigheadPath(id)).toBe(`/thumbs/bighead/${id}_bighead.png`);
    }
  });

  it('has a real 382×512 render on disk for each of cards 30–38 (31 and 37 included)', () => {
    // The two retired cards keep their files: nothing was deleted, only removed
    // from the select roster.
    for (const [, id] of [...CARD_30_TO_38, ...CARD_31_AND_37_RETIRED]) {
      const src = bigheadPath(id);
      expect(src).toBeDefined();
      const file = path.join(bigheadDir, `${id}_bighead.png`);
      expect(fs.existsSync(file)).toBe(true);
      expect(fs.statSync(file).size).toBeGreaterThan(0);
      expect(pngSize(file)).toEqual({ width: 382, height: 512 });
    }
  });

  it('cards 31 and 37 are retired: off the fan, still numbered, file still shipped', () => {
    for (const [card, id] of CARD_31_AND_37_RETIRED) {
      expect(castNo(id), id).toBe(card);
      expect(selectionBadge(id), id).toBe(card);
      // Gone from the picker …
      expect(CHARACTERS.some((c) => c.id === id), id).toBe(false);
      expect(RETIRED_CAST_IDS, id).toContain(id);
      // … and a saved pick does not resolve to a phantom id.
      expect(characterById(id).id, id).not.toBe(id);
      // The card art itself is untouched.
      expect(bigheadPath(id)).toBe(`/thumbs/bighead/${id}_bighead.png`);
    }
  });

  it('does not break when the fan reorders (index ≠ badge)', () => {
    const roster = selectionCast(ALL_CHARACTERS);
    // selectionCast promotes a104 (badge 34) to slot 3. If any code looked the
    // image up by slot, card 34 would land on the wrong character.
    expect(roster[3]?.id).toBe('a104-simplebrownsailorjk');
    expect(selectionBadge(roster[3]!.id)).not.toBe(4);

    for (const [card, id] of CARD_30_TO_38) {
      const slot = roster.findIndex((c) => c.id === id);
      expect(slot).toBeGreaterThan(-1);
      // Resolving by id gives the card's own file no matter where it sits.
      expect(bigheadPath(roster[slot]!.id)).toBe(`/thumbs/bighead/${id}_bighead.png`);
      expect(selectionBadge(roster[slot]!.id)).toBe(card);
    }
  });

  it('keeps cards 39–42 on their packed bighead renders', () => {
    for (const [card, id] of CARD_39_TO_42) {
      expect(selectionBadge(id)).toBe(card);
      expect(bigheadPath(id)).toBe(`/thumbs/bighead/${id}_bighead.png`);
      const file = path.join(bigheadDir, `${id}_bighead.png`);
      expect(fs.existsSync(file)).toBe(true);
      expect(pngSize(file)).toEqual({ width: 382, height: 512 });
    }
  });

  it('the board asks ModelThumb for the id-keyed bighead path', () => {
    const board = fs.readFileSync(path.resolve(here, '../components/SelectionBoard.tsx'), 'utf8');
    expect(board).toContain('bighead={bigheadPath(c.id)}');
  });
});
