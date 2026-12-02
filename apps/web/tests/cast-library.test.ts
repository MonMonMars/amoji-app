import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CAST_LIBRARY_CARDS,
  CAST_LIBRARY_COUNT,
  CAST_LIBRARY_LICENSE,
  CAST_LIBRARY_MODELS_IMPORTED,
  CAST_LIBRARY_PLAYABLE,
  CAST_LIBRARY_TOTAL_BYTES,
  castLibraryCardById,
  castLibraryCards,
} from '../lib/cast-library';
import { ALL_CHARACTERS, STRINGS, LANGS } from '../lib/prefs';

const here = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(here, '..');
const CARDS_DIR = path.join(WEB, 'public', 'cast-library');
const PAGE = fs.readFileSync(path.join(WEB, 'app', 'cast', 'page.tsx'), 'utf8');
const MANIFEST = fs.readFileSync(path.join(CARDS_DIR, 'MANIFEST.md'), 'utf8');

function pngSize(file: string): { w: number; h: number } {
  const buf = fs.readFileSync(file);
  expect(buf.readUInt32BE(0)).toBe(0x89504e47); // PNG signature
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

describe('cast library: 81 cards, artwork only', () => {
  it('holds exactly the 81 owner-selected characters', () => {
    expect(CAST_LIBRARY_COUNT).toBe(81);
    expect(CAST_LIBRARY_CARDS).toHaveLength(81);
    expect(new Set(CAST_LIBRARY_CARDS.map((c) => c.id)).size).toBe(81);
    expect(new Set(CAST_LIBRARY_CARDS.map((c) => c.slug)).size).toBe(81);
    expect(new Set(CAST_LIBRARY_CARDS.map((c) => c.source)).size).toBe(81);
  });

  it('is explicitly not playable and imported no models', () => {
    expect(CAST_LIBRARY_PLAYABLE).toBe(false);
    expect(CAST_LIBRARY_MODELS_IMPORTED).toBe(false);
    // Not one library id may collide with a pickable character id.
    const playable = new Set(ALL_CHARACTERS.map((c) => c.id));
    for (const card of CAST_LIBRARY_CARDS) {
      expect(playable.has(card.id), `${card.id} is a playable id`).toBe(false);
      expect(playable.has(card.slug), `${card.slug} is a playable id`).toBe(false);
    }
  });

  it('the gallery never turns a card into a companion', () => {
    // A picker would write prefs and route to /chat, where the empty canvas is.
    for (const forbidden of ['savePrefs', 'setPrefs', 'playVoiceGreeting', 'router.push', 'href="/chat"', 'characterById']) {
      expect(PAGE, `app/cast/page.tsx must not use ${forbidden}`).not.toContain(forbidden);
    }
    expect(PAGE).toContain("loading=\"lazy\"");
    expect(PAGE).toContain('CAST_LIBRARY_PLAYABLE'); // or the notice copy
  });
});

describe('cast library: card files match the manifest', () => {
  it('every card is a real 384x512 PNG at its declared path and byte size', () => {
    for (const card of CAST_LIBRARY_CARDS) {
      expect(card.card).toBe(`/cast-library/${card.slug}.png`);
      const file = path.join(CARDS_DIR, `${card.slug}.png`);
      expect(fs.existsSync(file), `${card.slug}.png missing`).toBe(true);
      expect(fs.statSync(file).size, `${card.slug}.png byte size`).toBe(card.bytes);
      expect(pngSize(file), `${card.slug}.png dimensions`).toEqual({ w: 384, h: 512 });
      expect(card.width).toBe(384);
      expect(card.height).toBe(512);
    }
  });

  it('ships only PNG cards and the manifest — no .vrm here', () => {
    const entries = fs.readdirSync(CARDS_DIR).sort();
    expect(entries.filter((f) => f.endsWith('.png'))).toHaveLength(81);
    expect(entries.filter((f) => /\.(vrm|vrma|glb)$/i.test(f))).toEqual([]);
    expect(entries).toContain('MANIFEST.md');
  });

  it('total bytes is the sum of the cards (~9.3 MiB)', () => {
    const sum = CAST_LIBRARY_CARDS.reduce((n, c) => n + c.bytes, 0);
    expect(CAST_LIBRARY_TOTAL_BYTES).toBe(sum);
    expect(CAST_LIBRARY_TOTAL_BYTES).toBe(9_759_570);
    expect(CAST_LIBRARY_TOTAL_BYTES / 1024 / 1024).toBeLessThan(10);
  });

  it('filters and lookups follow the manifest', () => {
    expect(castLibraryCards('all')).toHaveLength(81);
    const female = castLibraryCards('female');
    const male = castLibraryCards('male');
    expect(female.length + male.length).toBe(81);
    expect(female.length).toBe(35);
    expect(male.length).toBe(46);
    expect(castLibraryCardById('A445')?.name).toBe('AmamiV05');
    expect(castLibraryCardById('nope')).toBeUndefined();
  });
});

describe('cast library: licence stays a per-model VRoid Hub grant', () => {
  it('records the exact licence line and does not relabel it as an open licence', () => {
    expect(CAST_LIBRARY_LICENSE).toBe('VRoid Hub model — Commercial use Allowed. Attribution NOT required.');
    expect(CAST_LIBRARY_LICENSE).not.toMatch(/cc0|mit|apache|public domain/i);
  });

  it('the public manifest lists all 81 ids, sources and the card-vs-model distinction', () => {
    for (const card of CAST_LIBRARY_CARDS) {
      expect(MANIFEST).toContain(`| ${card.id} |`);
      expect(MANIFEST).toContain(card.source);
    }
    expect(MANIFEST).toContain('NOT imported');
    expect(MANIFEST).toContain('rendered card image');
    expect(MANIFEST).toContain('not CC0/MIT/Apache');
    expect(MANIFEST).toContain('unknown');
  });
});

describe('cast library: i18n', () => {
  const KEYS = [
    'castLibraryTitle',
    'castLibraryLead',
    'castLibraryNotice',
    'castLibraryFilterAll',
    'castLibraryFilterFemale',
    'castLibraryFilterMale',
    'castLibraryCount',
    'castLibraryCreator',
    'castLibrarySource',
    'castLibraryLicense',
    'castLibraryClose',
  ] as const;

  it('every gallery label exists in all four shipped languages', () => {
    for (const key of KEYS) {
      for (const { id } of LANGS) {
        expect(STRINGS[key]?.[id]?.trim(), `${key}.${id}`).toBeTruthy();
      }
    }
  });

  it('the page renders each label through t() — no hardcoded English labels', () => {
    for (const key of KEYS) {
      expect(PAGE, `page never renders ${key}`).toContain(`'${key}'`);
    }
  });
});
