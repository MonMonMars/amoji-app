/**
 * The shipped star catalogue: provenance-shaped guarantees (size, cut, fields)
 * and the "which stars are on screen" step. The numbers are checked against
 * the catalogue file itself and against the reference alt/az formula — never
 * against a snapshot of this module's own output.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import raw from '../lib/sky/stars.json';
import {
  SKY_MAG_LIMIT,
  SKY_STARS,
  SKY_STAR_COUNT,
  parseCatalogue,
  prepareStars,
  preparedCatalogue,
  visibleShippedSky,
  visibleSkyPoints,
} from '../lib/sky-catalogue';
import { SKY_FALLBACK_OBSERVER } from '../lib/sky-observer';
import { julianDate, localSiderealDegrees, toHorizon } from '../lib/sky-projection';
import { SKY_DEFAULT_VIEW, SKY_FOV_MAX, SKY_FOV_MIN } from '../lib/sky-view';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = path.resolve(HERE, '..');
const CATALOGUE_FILE = path.join(WEB_ROOT, 'lib', 'sky', 'stars.json');
const HK = SKY_FALLBACK_OBSERVER;

/** 2026-12-01 20:00 Hong Kong time — a plausible stargazing evening. */
const EVENING = Date.UTC(2026, 11, 1, 12, 0, 0);
const VIEW_W = 390;
const VIEW_H = 844;

describe('shipped catalogue file', () => {
  it('exists, is the pruned artefact, and stays inside the size budget', () => {
    const bytes = fs.statSync(CATALOGUE_FILE).size;
    expect(bytes).toBeLessThan(120_000);
    expect(bytes, 'aim for under 60 KB of stars').toBeLessThan(60_000);
    expect(bytes).toBeGreaterThan(10_000); // a real catalogue, not a stub
  });

  it('declares its epoch, frame and cut', () => {
    const meta = raw as unknown as { epoch: string; frame: string; magLimit: number; count: number };
    expect(meta.epoch).toBe('J2000.0');
    expect(meta.frame).toContain('equatorial');
    expect(meta.magLimit).toBe(SKY_MAG_LIMIT);
    expect(meta.count).toBe(SKY_STAR_COUNT);
  });

  it('has a real number of stars and keeps only rows at or below the cut', () => {
    expect(SKY_STAR_COUNT).toBeGreaterThan(1000);
    expect(SKY_STAR_COUNT).toBe(SKY_STARS.length);
    for (const s of SKY_STARS) expect(s.mag).toBeLessThanOrEqual(SKY_MAG_LIMIT);
  });

  it('is a well-formed equatorial catalogue', () => {
    for (const s of SKY_STARS) {
      expect(s.ra).toBeGreaterThanOrEqual(0);
      expect(s.ra).toBeLessThan(360);
      expect(s.dec).toBeGreaterThanOrEqual(-90);
      expect(s.dec).toBeLessThanOrEqual(90);
      expect(s.bv).toBeGreaterThan(-1);
      expect(s.bv).toBeLessThan(5);
      expect(Number.isFinite(s.mag)).toBe(true);
    }
  });

  it('keeps the brightest stars with their proper names', () => {
    const brightest = SKY_STARS.slice().sort((a, b) => a.mag - b.mag)[0];
    expect(brightest?.name).toBe('Sirius');
    expect(brightest?.mag).toBeCloseTo(-1.44, 2);
    const named = new Map(SKY_STARS.filter((s) => s.name).map((s) => [s.name, s]));
    expect(named.get('Vega')?.ra).toBeCloseTo(279.235, 2);
    expect(named.get('Polaris')?.dec).toBeGreaterThan(89);
    expect(named.get('Betelgeuse')?.dec).toBeCloseTo(7.407, 2);
    expect(named.size).toBeGreaterThanOrEqual(20);
  });

  it('has no duplicated rows', () => {
    const seen = new Set<string>();
    for (const s of SKY_STARS) {
      const key = `${s.ra}/${s.dec}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });
});

describe('parseCatalogue', () => {
  it('respects a tighter magnitude limit', () => {
    const rows = parseCatalogue({ stars: [[10, 10, 2, 0.5], [20, 20, 4.9, 0.5], [30, 30, 5.5, 0.5]] }, 3);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.ra).toBe(10);
  });

  it('normalises a negative RA and drops unusable rows instead of guessing', () => {
    const rows = parseCatalogue(
      {
        stars: [
          [-146.0847, 19.1824, 1, 1.2], // Arcturus arrives as a negative RA upstream
          [10, 200, 1, 0.5], // impossible declination
          [10, 10, 99, 0.5], // fainter than the cut
          [10, 10, 1, 99], // impossible colour index
          ['x', 1, 1, 1] as never, // not a star
          [0, 0] as never, // truncated row
        ],
      },
      5,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.ra).toBeCloseTo(213.9153, 3);
  });

  it('tolerates a missing payload', () => {
    expect(parseCatalogue(null)).toEqual([]);
    expect(parseCatalogue({})).toEqual([]);
    expect(parseCatalogue({ stars: 'nope' })).toEqual([]);
  });
});

describe('preparedCatalogue', () => {
  it('caches one preparation per UTC day and is deterministic', () => {
    const a = preparedCatalogue(EVENING);
    const b = preparedCatalogue(EVENING + 3_600_000);
    expect(b).toBe(a);
    const nextDay = preparedCatalogue(EVENING + 86_400_000);
    expect(nextDay).not.toBe(a);
    expect(nextDay[0]?.ra).not.toBe(a[0]?.ra); // precession moved it
  });
});

describe('visibleSkyPoints', () => {
  it('never returns a star below the horizon', () => {
    const pts = visibleShippedSky(HK, EVENING, SKY_DEFAULT_VIEW, VIEW_W, VIEW_H);
    expect(pts.length).toBeGreaterThan(20);
    for (const p of pts) expect(p.alt).toBeGreaterThanOrEqual(0);
  });

  it('returns finite pixels and nothing outside the canvas', () => {
    const pts = visibleShippedSky(HK, EVENING, SKY_DEFAULT_VIEW, VIEW_W, VIEW_H);
    for (const p of pts) {
      expect(Number.isFinite(p.x)).toBe(true);
      expect(Number.isFinite(p.y)).toBe(true);
      expect(p.x).toBeGreaterThan(-9);
      expect(p.x).toBeLessThan(VIEW_W + 9);
      expect(p.y).toBeGreaterThan(-9);
      expect(p.y).toBeLessThan(VIEW_H + 9);
    }
  });

  it('only ever draws stars that exist in the catalogue (no invented dots)', () => {
    const catalogue = new Map(SKY_STARS.map((s) => [`${s.mag}/${s.bv}`, s]));
    const pts = visibleShippedSky(HK, EVENING, SKY_DEFAULT_VIEW, VIEW_W, VIEW_H);
    for (const p of pts) expect(catalogue.has(`${p.mag}/${p.bv}`)).toBe(true);
  });

  it('excludes a star that never rises above the southern horizon', () => {
    // From HK (lat 22.3) anything with dec < -67.7 is permanently below.
    const neverRises = SKY_STARS.find((s) => s.dec < -70 && s.mag < 4);
    expect(neverRises).toBeDefined();
    for (let h = 0; h < 24; h += 1) {
      const ms = EVENING + h * 3_600_000;
      const prepared = prepareStars([neverRises!], julianDate(ms));
      const pts = visibleSkyPoints(prepared, HK, ms, { az: 180, alt: 0, fov: SKY_FOV_MAX }, VIEW_W, VIEW_H);
      expect(pts, `dec ${neverRises!.dec} should never be visible`).toHaveLength(0);
    }
  });

  it('agrees with the reference alt/az formula for individual stars', () => {
    for (const star of [
      { ra: 37.954, dec: 89.264, mag: 1.97, bv: 0.636 }, // Polaris
      { ra: 279.235, dec: 38.784, mag: 0.03, bv: -0.001 }, // Vega
      { ra: 88.793, dec: 7.407, mag: 0.45, bv: 1.5 }, // Betelgeuse
    ]) {
      const jd = julianDate(EVENING);
      const prepared = prepareStars([star], jd);
      const lst = localSiderealDegrees(jd, HK.lon);
      const ref = toHorizon(prepared[0]!.ra, prepared[0]!.dec, HK.lat, lst);
      expect(ref.alt, `star ${star.ra} should be up at 20:00 HKT`).toBeGreaterThan(1);
      // Aim straight at it so the comparison is about the maths, not the framing.
      const view = { az: ref.az, alt: Math.min(89, ref.alt), fov: 30 };
      const pts = visibleSkyPoints(prepared, HK, EVENING, view, VIEW_W, VIEW_H);
      expect(pts, `star ${star.ra}`).toHaveLength(1);
      expect(pts[0]!.alt).toBeCloseTo(ref.alt, 6);
      expect(pts[0]!.az).toBeCloseTo(ref.az, 6);
    }
  });

  it('is deterministic and changes only as the sky turns', () => {
    const a = visibleShippedSky(HK, EVENING, SKY_DEFAULT_VIEW, VIEW_W, VIEW_H);
    const b = visibleShippedSky(HK, EVENING, SKY_DEFAULT_VIEW, VIEW_W, VIEW_H);
    expect(b).toEqual(a);
    const later = visibleShippedSky(HK, EVENING + 6 * 3_600_000, SKY_DEFAULT_VIEW, VIEW_W, VIEW_H);
    expect(later).not.toEqual(a);
  });

  it('narrows the view cone as the FOV shrinks', () => {
    const wide = visibleShippedSky(HK, EVENING, { az: 180, alt: 40, fov: SKY_FOV_MAX }, VIEW_W, VIEW_H);
    const narrow = visibleShippedSky(HK, EVENING, { az: 180, alt: 40, fov: SKY_FOV_MIN }, VIEW_W, VIEW_H);
    expect(narrow.length).toBeLessThan(wide.length);
    // Every star still on screen must be inside half the FOV of the centre.
    const rad = (d: number) => (d * Math.PI) / 180;
    for (const p of narrow) {
      const cosSep =
        Math.sin(rad(p.alt)) * Math.sin(rad(40)) +
        Math.cos(rad(p.alt)) * Math.cos(rad(40)) * Math.cos(rad(p.az - 180));
      const sep = (Math.acos(Math.max(-1, Math.min(1, cosSep))) * 180) / Math.PI;
      expect(sep).toBeLessThanOrEqual(SKY_FOV_MIN / 2 + 1);
    }
  });

  it('draws a plausible number of stars for the default view', () => {
    const pts = visibleShippedSky(HK, EVENING, SKY_DEFAULT_VIEW, VIEW_W, VIEW_H);
    expect(pts.length).toBeGreaterThan(60);
    expect(pts.length).toBeLessThan(600);
  });

  it('puts Orion the right way round in the east (Betelgeuse north of Rigel)', () => {
    // Two real catalogue stars, one instant, one view. Betelgeuse (dec +7.4)
    // is north of Rigel (dec -8.2), so when the pair rises in the east it must
    // appear LEFT of Rigel and — because Rigel rises first — a little higher.
    // A transposed or mirrored RA/Dec path would fail here.
    const pts = visibleShippedSky(HK, EVENING, { az: 95, alt: 20, fov: 60 }, VIEW_W, VIEW_H);
    const betelgeuse = pts.find((p) => p.name === 'Betelgeuse');
    const rigel = pts.find((p) => p.name === 'Rigel');
    expect(betelgeuse).toBeDefined();
    expect(rigel).toBeDefined();
    expect(betelgeuse!.az).toBeLessThan(rigel!.az);
    expect(betelgeuse!.x).toBeLessThan(rigel!.x);
    expect(betelgeuse!.alt).toBeGreaterThan(0);
    expect(rigel!.alt).toBeGreaterThan(0);
  });

  it('returns nothing for a zero-sized canvas (never divides by zero)', () => {
    expect(visibleShippedSky(HK, EVENING, SKY_DEFAULT_VIEW, 0, 0)).toEqual([]);
  });

  it('orders the list faintest-first so bright stars paint on top', () => {
    const pts = visibleShippedSky(HK, EVENING, SKY_DEFAULT_VIEW, VIEW_W, VIEW_H);
    for (let i = 1; i < pts.length; i++) {
      // magnitudes fall as the list goes on: 5.0 ... -1.44
      expect(pts[i]!.mag).toBeLessThanOrEqual(pts[i - 1]!.mag + 1e-9);
    }
    expect(pts[pts.length - 1]!.mag).toBeLessThan(pts[0]!.mag);
  });
});

describe('independent alt/az reference (not a snapshot of our own output)', () => {
  // Cross-checked on 2026-12-01T12:00:00Z from Hong Kong (22.3193 N, 114.1694 E)
  // against a SEPARATE implementation written for this test: GMST from the
  // 0h-UT + elapsed-sidereal-time form, FULL IAU-1976 precession (rotation
  // matrices, not the first-order series used in sky-projection.ts), and
  // equatorial -> horizon through matrix components. Tolerance 0.06 deg covers
  // the first-order precession (<=0.02 deg) and UTC-vs-UT1 (<=0.004 deg).
  const MS = Date.UTC(2026, 11, 1, 12, 0, 0);
  const refs = [
    { name: 'Vega', ra: 279.2347, dec: 38.7837, alt: 17.456028, az: 305.526668 },
    { name: 'Betelgeuse', ra: 88.7929, dec: 7.4071, alt: 7.750636, az: 85.134323 },
    { name: 'Polaris', ra: 37.9545, dec: 89.2641, alt: 22.780986, az: 0.456007 },
  ];

  for (const r of refs) {
    it(`places ${r.name} where an independent ephemeris path does`, () => {
      const prepared = prepareStars([{ ra: r.ra, dec: r.dec, mag: 1, bv: 0.5 }], julianDate(MS));
      // Aim at the reference so the star is inside the cone regardless of framing.
      const pts = visibleSkyPoints(prepared, HK, MS, { az: r.az, alt: Math.min(89, r.alt), fov: 40 }, 800, 800);
      expect(pts).toHaveLength(1);
      expect(Math.abs(pts[0]!.alt - r.alt), `${r.name} alt`).toBeLessThanOrEqual(0.06);
      let dAz = Math.abs(pts[0]!.az - r.az);
      if (dAz > 180) dAz = 360 - dAz;
      expect(dAz, `${r.name} az`).toBeLessThanOrEqual(0.06);
    });
  }

  it('culls a star the independent path puts below the horizon', () => {
    // Sirius at this instant is at alt -12.7 deg: the sky must not draw it.
    const prepared = prepareStars([{ ra: 101.2872, dec: -16.7161, mag: -1.4, bv: 0 }], julianDate(MS));
    const pts = visibleSkyPoints(prepared, HK, MS, { az: 103, alt: 0, fov: 120 }, 800, 800);
    expect(pts).toHaveLength(0);
  });
});

describe('sky modules add no network calls', () => {
  it('never fetches a star catalogue at runtime', () => {
    for (const file of ['sky-catalogue.ts', 'sky-projection.ts', 'sky-observer.ts', 'sky-view.ts', 'sky-orientation.ts']) {
      const src = fs.readFileSync(path.join(WEB_ROOT, 'lib', file), 'utf8');
      expect(src, file).not.toMatch(/\bfetch\s*\(/);
      expect(src, file).not.toMatch(/XMLHttpRequest/);
    }
  });
});
