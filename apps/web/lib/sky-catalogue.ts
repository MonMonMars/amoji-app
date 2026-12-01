/**
 * The shipped star catalogue and the "which stars are on screen right now"
 * step. The data is a pruned Hipparcos subset (see docs/SKY_CATALOGUE.md for
 * source, licence and the exact pruning command).
 *
 * Nothing here invents a star: every point comes from lib/sky/stars.json, gets
 * precessed from J2000 to the observation date, converted to alt/az for the
 * observer and projected to pixels. Objects below the horizon are dropped
 * before they are ever drawn.
 */
import rawCatalogue from './sky/stars.json';
import { type SkyObserver } from './sky-observer';
import {
  julianDate,
  localSiderealDegrees,
  precessFromJ2000,
  projectHorizon,
  toRadians,
  viewBasis,
  type ScreenPoint,
} from './sky-projection';
import { clampView, type SkyView } from './sky-view';

/** Deepest magnitude in the shipped file. Keep in sync with the pruning run. */
export const SKY_MAG_LIMIT = 5;

export interface Star {
  /** degrees east of the vernal equinox, 0..360 (J2000) */
  ra: number;
  /** degrees, -90..90 (J2000) */
  dec: number;
  /** visual magnitude, lower = brighter */
  mag: number;
  /** B-V colour index (tint by spectral class) */
  bv: number;
  name?: string;
}

/** A star with the trigonometry from its catalogue row precomputed. */
export interface PreparedStar extends Star {
  cosRa: number;
  sinRa: number;
  cosDec: number;
  sinDec: number;
}

interface CatalogueFile {
  v: number;
  epoch: string;
  magLimit: number;
  count: number;
  stars: Array<[number, number, number, number] | [number, number, number, number, string]>;
}

/**
 * Parse a catalogue payload. Exported so tests (and the pruning script's
 * output) can be validated against arbitrary input rather than only the file.
 * Rows are `[ra, dec, mag, bv, name?]`; malformed rows are dropped, not guessed.
 */
export function parseCatalogue(input: unknown, magLimit = SKY_MAG_LIMIT): Star[] {
  const file = input as Partial<CatalogueFile> | null;
  const rows = Array.isArray(file?.stars) ? file!.stars : [];
  const stars: Star[] = [];
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 4) continue;
    const [rawRa, rawDec, rawMag, rawBv] = row;
    if (![rawRa, rawDec, rawMag, rawBv].every((v) => typeof v === 'number' && Number.isFinite(v))) continue;
    if (rawMag > magLimit) continue;
    if (rawDec < -90 || rawDec > 90) continue;
    if (rawBv < -2 || rawBv > 6) continue;
    const name = typeof row[4] === 'string' && row[4].trim() ? row[4].trim() : undefined;
    stars.push({
      ra: ((rawRa % 360) + 360) % 360,
      dec: rawDec,
      mag: rawMag,
      bv: rawBv,
      ...(name ? { name } : {}),
    });
  }
  return stars;
}

const SHIPPED: Star[] = parseCatalogue(rawCatalogue, SKY_MAG_LIMIT);

/** Every shipped star, brightest first. */
export const SKY_STARS: readonly Star[] = SHIPPED;
export const SKY_STAR_COUNT = SHIPPED.length;

/** Precess a whole catalogue to the observation date and precompute its trig.
 *  Cheap (~1600 sin/cos), and cached per UTC day by {@link preparedCatalogue}. */
export function prepareStars(stars: readonly Star[], jd: number): PreparedStar[] {
  return stars.map((s) => {
    const { ra, dec } = precessFromJ2000(s.ra, s.dec, jd);
    const raRad = toRadians(ra);
    const decRad = toRadians(dec);
    return {
      ra,
      dec,
      mag: s.mag,
      bv: s.bv,
      ...(s.name ? { name: s.name } : {}),
      cosRa: Math.cos(raRad),
      sinRa: Math.sin(raRad),
      cosDec: Math.cos(decRad),
      sinDec: Math.sin(decRad),
    };
  });
}

let preparedCache: { day: number; jd: number; stars: PreparedStar[] } | null = null;

/** Catalogue prepared for the day containing `ms` (one rebuild per UTC day). */
export function preparedCatalogue(ms: number, stars: readonly Star[] = SKY_STARS): PreparedStar[] {
  const day = Math.floor(ms / 86_400_000);
  const jd = julianDate(ms);
  if (preparedCache && preparedCache.day === day && stars === SKY_STARS) return preparedCache.stars;
  const prepared = prepareStars(stars, jd);
  if (stars === SKY_STARS) preparedCache = { day, jd, stars: prepared };
  return prepared;
}

export interface SkyPoint {
  x: number;
  y: number;
  mag: number;
  bv: number;
  name?: string;
  alt: number;
  az: number;
}

/**
 * Project the catalogue for one instant, one observer and one view.
 * Stars below the horizon (alt < 0) and stars outside the view cone are
 * dropped; the rest come back brightest-last so a painter can draw them in
 * order and let big stars sit on top of small ones.
 */
export function visibleSkyPoints(
  stars: readonly PreparedStar[],
  observer: SkyObserver,
  ms: number,
  view: SkyView,
  width: number,
  height: number,
): SkyPoint[] {
  if (!(width > 0) || !(height > 0)) return [];
  const v = clampView(view);
  const jd = julianDate(ms);
  const lst = localSiderealDegrees(jd, observer.lon);
  const lstRad = toRadians(lst);
  const sinLst = Math.sin(lstRad);
  const cosLst = Math.cos(lstRad);
  const lat = toRadians(observer.lat);
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const basis = viewBasis(v.az, v.alt);

  const out: SkyPoint[] = [];
  for (const star of stars) {
    // H = lst - ra, expanded so the hot loop needs no per-star trigonometry:
    //   sinH = sin(lst)cos(ra) - cos(lst)sin(ra)
    //   cosH = cos(lst)cos(ra) + sin(lst)sin(ra)
    const sinH = sinLst * star.cosRa - cosLst * star.sinRa;
    const cosH = cosLst * star.cosRa + sinLst * star.sinRa;
    const u = sinLat * star.sinDec + cosLat * star.cosDec * cosH;
    if (u < 0) continue; // below the horizon: never drawn
    const e = -star.cosDec * sinH;
    const n = star.sinDec * cosLat - star.cosDec * sinLat * cosH;
    const screen: ScreenPoint = projectHorizon(e, n, u, basis, v.fov, width, height);
    if (!screen.visible) continue;
    out.push({
      x: screen.x,
      y: screen.y,
      mag: star.mag,
      bv: star.bv,
      ...(star.name ? { name: star.name } : {}),
      alt: (Math.asin(u > 1 ? 1 : u) * 180) / Math.PI,
      az: (((Math.atan2(e, n) * 180) / Math.PI % 360) + 360) % 360,
    });
  }
  // Catalogues arrive brightest-first; reverse so the painter ends on bright stars.
  out.reverse();
  return out;
}

/** Convenience for the renderer: the shipped catalogue already prepared. */
export function visibleShippedSky(
  observer: SkyObserver,
  ms: number,
  view: SkyView,
  width: number,
  height: number,
): SkyPoint[] {
  return visibleSkyPoints(preparedCatalogue(ms), observer, ms, view, width, height);
}
