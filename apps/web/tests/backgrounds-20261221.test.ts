import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { BACKGROUNDS, LANGS, STRINGS, backgroundById, t, type StrKey } from '../lib/prefs';
import { SCENE_LINES } from '../lib/adaptive';

// 2026-12-21 batch (owner Mon): 10 underwater, 4 pool, 13 Japanese school.
const NEW_IDS = [
  'underwater_ocean', 'underwater_pool', 'underwater_beach', 'underwater_diving',
  'underwater_deepsea', 'underwater_shark', 'underwater_dolphin', 'underwater_coral',
  'underwater_islands', 'underwater_resort',
  'pool_outdoor', 'pool_indoor', 'pool_evening', 'pool_rooftop',
  'jpschool_classroom', 'jpschool_playground', 'jpschool_gym', 'jpschool_hallway',
  'jpschool_rooftop', 'jpschool_library', 'jpschool_gate', 'jpschool_music',
  'jpschool_field', 'jpschool_art', 'jpschool_cafeteria', 'jpschool_courtyard',
  'jpschool_science',
] as const;

const publicDir = path.resolve(__dirname, '../public');
const backgroundsDir = path.join(publicDir, 'backgrounds');

function isJpeg(file: string): boolean {
  const b = fs.readFileSync(file);
  return b.length > 1024
    && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
    && b[b.length - 2] === 0xff && b[b.length - 1] === 0xd9;
}

/** Read width/height from the first SOF segment of a JPEG. */
function jpegSize(file: string): { width: number; height: number } | null {
  const b = fs.readFileSync(file);
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = b[i + 1]!;
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) break;
    const len = (b[i + 2]! << 8) | b[i + 3]!;
    if (marker >= 0xc0 && marker <= 0xc3) {
      return {
        height: (b[i + 5]! << 8) | b[i + 6]!,
        width: (b[i + 7]! << 8) | b[i + 8]!,
      };
    }
    i += 2 + len;
  }
  return null;
}

describe('2026-12-21 backgrounds batch', () => {
  it('registers all 27 new ids after the original 44 scenes', () => {
    expect(NEW_IDS.length).toBe(27);
    expect(BACKGROUNDS.length).toBe(71);
    const ids = new Set(BACKGROUNDS.map((b) => b.id));
    expect(ids.size).toBe(BACKGROUNDS.length);
    expect(BACKGROUNDS.slice(44).map((b) => b.id)).toEqual([...NEW_IDS]);
    for (const id of NEW_IDS) {
      expect(ids.has(id), id).toBe(true);
      expect(backgroundById(id).id).toBe(id);
      expect(backgroundById(id).image).toBe(`/backgrounds/${id}.jpg`);
    }
    const jpgs = fs.readdirSync(backgroundsDir).filter((f) => f.endsWith('.jpg'));
    expect(jpgs.length).toBe(71);
  });

  it('resolves a real 1920x1080 JPEG in public/backgrounds for every registered background', () => {
    for (const bg of BACKGROUNDS) {
      expect(bg.image, bg.id).toBe(`/backgrounds/${bg.id}.jpg`);
      const file = path.join(publicDir, bg.image!);
      expect(fs.existsSync(file), file).toBe(true);
      expect(isJpeg(file), file).toBe(true);
    }
    for (const id of NEW_IDS) {
      const size = jpegSize(path.join(backgroundsDir, `${id}.jpg`));
      expect(size, id).toEqual({ width: 1920, height: 1080 });
    }
  });

  it('has a natural display name in every shipped language for the 27 new scenes', () => {
    for (const id of NEW_IDS) {
      const bg = backgroundById(id);
      const key = bg.nameKey as StrKey;
      const row = STRINGS[key];
      expect(row, key).toBeTruthy();
      for (const { id: lang } of LANGS) {
        const name = t(lang, key);
        expect(name.trim().length, `${key}.${lang}`).toBeGreaterThan(0);
        expect(name, `${key}.${lang}`).not.toBe(key);
        if (lang !== 'en') expect(name, `${key}.${lang}`).not.toBe(row.en);
      }
    }
  });

  it('ships 3 ambient scene lines in all 4 languages for each new scene', () => {
    for (const id of NEW_IDS) {
      const banks = SCENE_LINES[id];
      expect(banks, id).toBeTruthy();
      for (const { id: lang } of LANGS) {
        expect(banks![lang]?.length ?? 0, `${id}.${lang}`).toBeGreaterThanOrEqual(3);
        for (const line of banks![lang]!) {
          expect(line.trim().length, `${id}.${lang}`).toBeGreaterThan(6);
        }
      }
    }
  });
});
