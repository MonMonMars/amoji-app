import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CAST_LIBRARY_CARDS,
  CAST_LIBRARY_COUNT,
  CAST_LIBRARY_CREDIT_REQUIRED_CARDS,
  CAST_LIBRARY_CREDIT_REQUIRED_COUNT,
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

describe('cast library: 89 cards, artwork only', () => {
  it('holds exactly the 89 owner-selected characters', () => {
    expect(CAST_LIBRARY_COUNT).toBe(89);
    expect(CAST_LIBRARY_CARDS).toHaveLength(89);
    expect(new Set(CAST_LIBRARY_CARDS.map((c) => c.id)).size).toBe(89);
    expect(new Set(CAST_LIBRARY_CARDS.map((c) => c.slug)).size).toBe(89);
    expect(new Set(CAST_LIBRARY_CARDS.map((c) => c.source)).size).toBe(89);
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
    expect(entries.filter((f) => f.endsWith('.png'))).toHaveLength(89);
    expect(entries.filter((f) => /\.(vrm|vrma|glb)$/i.test(f))).toEqual([]);
    expect(entries).toContain('MANIFEST.md');
  });

  it('total bytes is the sum of the cards (~10.25 MiB)', () => {
    const sum = CAST_LIBRARY_CARDS.reduce((n, c) => n + c.bytes, 0);
    expect(CAST_LIBRARY_TOTAL_BYTES).toBe(sum);
    expect(CAST_LIBRARY_TOTAL_BYTES).toBe(10_753_505);
    // The 8 cards added on top of the original 81 add ~0.95 MB, not 1.3 GB.
    expect(CAST_LIBRARY_TOTAL_BYTES / 1024 / 1024).toBeLessThan(11);
  });

  it('filters and lookups follow the manifest', () => {
    expect(castLibraryCards('all')).toHaveLength(89);
    const female = castLibraryCards('female');
    const male = castLibraryCards('male');
    expect(female.length + male.length).toBe(89);
    // J-119 (2026-12-13): the owner corrected character 111 (A369 KireinaAbon)
    // to female, so the gallery card moves with the roster: 44 / 45.
    expect(female.length).toBe(44);
    expect(male.length).toBe(45);
    expect(castLibraryCardById('A445')?.name).toBe('AmamiV05');
    expect(castLibraryCardById('nope')).toBeUndefined();
  });
});

describe('cast library: licence stays a per-model VRoid Hub grant', () => {
  it('records the exact licence line and does not relabel it as an open licence', () => {
    expect(CAST_LIBRARY_LICENSE).toBe('VRoid Hub model — Commercial use Allowed. Attribution NOT required.');
    expect(CAST_LIBRARY_LICENSE).not.toMatch(/cc0|mit|apache|public domain/i);
  });

  it('the public manifest lists all 89 ids, sources and the card-vs-model distinction', () => {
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

describe('cast library: creator attribution is declared per card', () => {
  it('exactly four cards require a credit, and they are the four licence files that say so', () => {
    expect(CAST_LIBRARY_CREDIT_REQUIRED_COUNT).toBe(4);
    const byId = Object.fromEntries(CAST_LIBRARY_CREDIT_REQUIRED_CARDS.map((c) => [c.id, c.creditName]));
    expect(byId).toEqual({ A156: 'Hatsumi', A154: 'SlyBlue', A152: 'Mug', A64: 'Animeit/Neural4D' });
  });

  it('every card declares its credit state — never a name without the requirement', () => {
    for (const card of CAST_LIBRARY_CARDS) {
      expect(typeof card.creditRequired, `${card.id} creditRequired`).toBe('boolean');
      if (card.creditRequired) {
        expect(card.creditName?.trim(), `${card.id} needs a creditName`).toBeTruthy();
      } else {
        expect(card.creditName, `${card.id} must not show a credit`).toBeNull();
      }
    }
    // The standard VRoid Hub grant is still the majority case.
    expect(CAST_LIBRARY_CREDIT_REQUIRED_COUNT).toBeLessThan(CAST_LIBRARY_COUNT);
  });

  it('the four credited creators are credited by name, matching their licence files', () => {
    expect(castLibraryCardById('A156')).toMatchObject({ creator: 'Hatsumi', creditName: 'Hatsumi', creditRequired: true });
    expect(castLibraryCardById('A154')).toMatchObject({ creator: 'SlyBlue', creditName: 'SlyBlue', creditRequired: true });
    expect(castLibraryCardById('A152')).toMatchObject({ creator: 'Mug', creditName: 'Mug', creditRequired: true });
    expect(castLibraryCardById('A64')).toMatchObject({
      creator: 'Animeit/Neural4D',
      creditName: 'Animeit/Neural4D',
      creditRequired: true,
    });
    // 84 cards carry no credit, including the three new non-attribution ones.
    for (const id of ['A158', 'A135', 'A124']) {
      expect(castLibraryCardById(id), id).toMatchObject({ creditRequired: false, creditName: null });
    }
  });

  it('the public manifest names the four credited cards and the licence that requires it', () => {
    for (const card of CAST_LIBRARY_CREDIT_REQUIRED_CARDS) {
      expect(MANIFEST).toContain(card.creditName as string);
    }
    expect(MANIFEST).toContain('Attribution REQUIRED');
    expect(MANIFEST).toContain('LICENSE-ATTRIBUTION.txt');
  });

  it('no card cites a bare VRoid Hub homepage as its source, except A148 with a written note', () => {
    // Every shipped card must point at a specific character or model page. The
    // single exception is A148 Iinchou_JK: its folder records only the bare
    // homepage and a placeholder creator, so it is shipped with an explicit
    // provenanceNote instead of an invented URL. Owner-approved 2026-12-05.
    for (const card of CAST_LIBRARY_CARDS) {
      if (card.id === 'A148') {
        expect(card.source).toBe('https://hub.vroid.com/');
        expect((card as { provenanceNote?: string }).provenanceNote?.trim()).toBeTruthy();
        expect(MANIFEST).toContain('provenance unverified');
        continue;
      }
      expect(card.source, `${card.id} source`).toMatch(/^https:\/\/hub\.vroid\.com\/en\/(characters\/\d+\/models|models)\/\d+/);
    }
    expect(CAST_LIBRARY_CARDS.some((c) => /^(vroid hub|unknown placeholder)$/i.test(c.creator) && c.id !== 'A148')).toBe(false);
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
    'castLibraryCredit',
    'castLibraryCreditLabel',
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
