#!/usr/bin/env node
// Prune a d3-celestial `stars.6.json` into the tiny star map the app ships.
//
//   node apps/web/scripts/prune-sky-catalogue.mjs <path/to/stars.6.json> [magLimit]
//
// Why a script instead of "just commit the file": the upstream catalogue is
// 656 KB of GeoJSON we do not need (feature ids, geometry objects, every star
// to magnitude 6). Provenance + licence live in docs/SKY_CATALOGUE.md.
//
// Output: apps/web/lib/sky/stars.json
//   { v, epoch, frame, magLimit, count, source, stars: [[ra,dec,mag,bv,(name)], ...] }
// - magnitude cutoff (default 5.0 — naked-eye limit in a light-polluted city)
// - RA normalised to 0..360 (upstream stores -180..180), both rounded to 3 dp
//   (0.001 deg = 3.6 arcsec, far below one screen pixel at our widest FOV)
// - sorted brightest-first so the renderer can draw big stars last
// - proper names only for the handful of stars we could verify by position
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '..', 'lib', 'sky', 'stars.json');

/** HIP id -> proper name. Every row was checked against its own RA/Dec in the
 *  source file (e.g. 32349 at RA 6h45m / Dec -16.72 is Sirius), not guessed. */
const NAMES = {
  32349: 'Sirius',
  30438: 'Canopus',
  69673: 'Arcturus',
  71683: 'Rigil Kentaurus',
  91262: 'Vega',
  24608: 'Capella',
  24436: 'Rigel',
  37279: 'Procyon',
  7588: 'Achernar',
  27989: 'Betelgeuse',
  68702: 'Hadar',
  97649: 'Altair',
  60718: 'Acrux',
  21421: 'Aldebaran',
  65474: 'Spica',
  80763: 'Antares',
  37826: 'Pollux',
  113368: 'Fomalhaut',
  62434: 'Mimosa',
  102098: 'Deneb',
  49669: 'Regulus',
  33579: 'Adhara',
  36850: 'Castor',
  61084: 'Gacrux',
  85927: 'Shaula',
  25336: 'Bellatrix',
  25428: 'Elnath',
  26311: 'Alnilam',
  11767: 'Polaris',
};

const src = process.argv[2];
if (!src) {
  console.error('usage: node prune-sky-catalogue.mjs <stars.6.json> [magLimit]');
  process.exit(2);
}
const magLimit = Number(process.argv[3] ?? 5);

const raw = JSON.parse(fs.readFileSync(src, 'utf8'));
if (!raw || !Array.isArray(raw.features)) {
  console.error(`${src}: not a GeoJSON FeatureCollection`);
  process.exit(2);
}

const round = (v, dp) => Number(v.toFixed(dp));
const normRa = (ra) => ((ra % 360) + 360) % 360;

const stars = [];
for (const f of raw.features) {
  const mag = f?.properties?.mag;
  const ra = f?.geometry?.coordinates?.[0];
  const dec = f?.geometry?.coordinates?.[1];
  if (typeof mag !== 'number' || typeof ra !== 'number' || typeof dec !== 'number') continue;
  if (!(mag <= magLimit)) continue;
  if (!(dec >= -90 && dec <= 90)) continue;
  const bv = Number.parseFloat(String(f.properties.bv));
  const row = [
    round(normRa(ra), 3),
    round(dec, 3),
    round(mag, 2),
    Number.isFinite(bv) ? round(bv, 3) : 0,
  ];
  const name = NAMES[f.id];
  if (name) row.push(name);
  stars.push(row);
}
stars.sort((a, b) => a[2] - b[2] || a[0] - b[0] || a[1] - b[1]);

const out = {
  v: 1,
  epoch: 'J2000.0',
  frame: 'equatorial; ra = degrees east of vernal equinox (0-360), dec = degrees (-90..90)',
  magLimit,
  count: stars.length,
  source: 'd3-celestial stars.6.json (Hipparcos-derived) — see docs/SKY_CATALOGUE.md',
  stars,
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `${JSON.stringify(out)}\n`);
const bytes = fs.statSync(OUT).size;
console.log(`${stars.length} stars <= mag ${magLimit} -> ${path.relative(process.cwd(), OUT)} (${bytes} bytes)`);
