import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { BACKGROUNDS, LANGS, STRINGS, backgroundById, t, type StrKey } from '../lib/prefs';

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

function isJpeg(file: string): boolean {
  const b = fs.readFileSync(file);
  return b.length > 1024
    && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
    && b[b.length - 2] === 0xff && b[b.length - 1] === 0xd9;
}

describe('2026-12-21 backgrounds batch', () => {
  it('registers all 27 new ids', () => {
    expect(NEW_IDS.length).toBe(27);
    const ids = new Set(BACKGROUNDS.map((b) => b.id));
    expect(ids.size).toBe(BACKGROUNDS.length);
    for (const id of NEW_IDS) {
      expect(ids.has(id), id).toBe(true);
      expect(backgroundById(id).id).toBe(id);
    }
  });

  it('resolves a real JPEG in public/backgrounds for every registered background', () => {
    for (const bg of BACKGROUNDS) {
      expect(bg.image, bg.id).toBe(`/backgrounds/${bg.id}.jpg`);
      const file = path.join(publicDir, bg.image!);
      expect(fs.existsSync(file), file).toBe(true);
      expect(isJpeg(file), file).toBe(true);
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
});
