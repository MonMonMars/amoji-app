# Sky catalogue — provenance, licence, maths

The stargazing scene (`components/WatchingStarsBackdrop.tsx`) draws a **real**
star field. Every dot is a catalogued star projected for the observer's real
place and the current minute. Nothing is scattered at random.

- Shipped artefact: `apps/web/lib/sky/stars.json`
- **1 627 stars**, magnitude cut **5.0**, **45 799 bytes** (the git blob; a
  Windows checkout with CRLF line endings is 45 800 bytes on disk)
- SHA-256 `b906f4de3b176c68c1fbc0dbd63237ae345a31b09a4dcdae427845fb067e5860`
  — that is the **blob** hash. Hash the blob, not the Windows working copy:
  `git cat-file -p HEAD:apps/web/lib/sky/stars.json`, otherwise the CRLF copy
  hashes to `12f37a59…e170` and this line looks wrong for no reason.

## 1. Star data

| | |
|---|---|
| Upstream file | `data/stars.6.json` from [d3-celestial](https://github.com/ofrohn/d3-celestial) (Olaf Frohn) |
| Upstream project licence | **BSD-3-Clause** — verified 2026-12-02 (see below) |
| Shape | GeoJSON `FeatureCollection`; `id` = **HIP number**, `properties.mag` (visual magnitude), `properties.bv` (B-V colour index), `geometry.coordinates` = `[ra, dec]` in degrees, RA in `-180..180` |
| Staged source file | 656 721 bytes, 5 044 features, SHA-256 `0297b8fa3adfbc1dc26566f61c4abcc1df4f29c6a28729ca06b56d1c6d25602` |
| Star positions derive from | the **Hipparcos** catalogue (ESA, 1997) — the `id` values are HIP numbers, so every row is traceable (32349 = Sirius, 11767 = Polaris, 91262 = Vega) |

**What was verified locally, and what was not.** The staged file, its shape, the
HIP ids and the magnitudes were inspected directly (see the checks in
`tests/sky-catalogue.test.ts`). The numeric content (positions, magnitudes,
colour indices) is public scientific mission data.

**Upstream licence — verified 2026-12-02.** The repository that ships this data
file is licensed **BSD-3-Clause**. Confirmed two ways with network access:

- GitHub's licence detection for `ofrohn/d3-celestial` reports SPDX
  `BSD-3-Clause` ("BSD 3-Clause \"New\" or \"Revised\" License").
- The upstream `LICENSE` file itself (raw, `master`) begins
  `Copyright (c) 2015, Olaf Frohn / All rights reserved.` and carries all three
  standard clauses, including both the source and binary redistribution
  conditions.

So the earlier open question is closed: the data may be redistributed under
BSD-3-Clause provided the notice below is kept. That is not legal advice —
BSD-3-Clause also forbids using the author's name to endorse this app, which we
do not do.

### Attribution (keep this with the data)

> Star positions, visual magnitudes and B-V colour indices derived from the
> Hipparcos catalogue, via the `stars.6.json` data file of **d3-celestial**
> (© 2015 Olaf Frohn, BSD-3-Clause). Pruned to magnitude 5.0 for this app.

## 2. Constellation lines — intentionally NOT shipped

`data/constellations.lines.json` was staged next to the star file (27 136
bytes, 89 `MultiLineString` features, `id` = IAU 3-letter abbreviation,
SHA-256 `294f66bef5d5cf50b1e17f16d2efa1d97a15131612c68dd935adef6e7373e13c`).

It is **not** in the shipped tree, because its licence is not clear enough to
put in a public repository:

- the upstream project is BSD-3-Clause, but those polylines are themselves
  derived from **Stellarium's** constellation-line data, which is GPL-2.0-or-
  later. Which licence governs the derived coordinates is exactly the kind of
  question this repo answers "no" to by default (`docs/ASSETS.md`).
- the star file we ship carries no constellation membership, so lines alone
  would also be unlabelled.

**Decision: stars only.** If someone later gets a clear answer (an original
line set, or a compatible licence), the renderer already has what it needs:
project each `[ra, dec]` pair through `projectHorizon`.

## 3. How the artefact is built

```bash
# from the repo root, with a copy of the upstream stars.6.json anywhere on disk:
node apps/web/scripts/prune-sky-catalogue.mjs path/to/stars.6.json 5.0
# -> apps/web/lib/sky/stars.json  (1627 stars <= mag 5 -> 45799 bytes)
```

`apps/web/scripts/prune-sky-catalogue.mjs` is that exact command and is
committed, so the artefact is reproducible rather than a mystery blob. What it
does:

1. keeps `mag <= 5.0` (naked-eye limit in a city; 5 044 rows drop to 1 627);
2. normalises RA from `-180..180` into `0..360` (upstream stores Arcturus at
   `-146.08`, not `213.92`);
3. rounds RA/Dec to 3 decimals (0.001° = 3.6″, far under one pixel at the
   widest FOV) and magnitude to 2 / B-V to 3;
4. drops `FeatureCollection`/`Feature`/`geometry` scaffolding — rows become
   `[ra, dec, mag, bv]`, plus a 5th element with a proper name for the 29
   brightest stars (each name checked against its own RA/Dec, e.g. HIP 32349 at
   RA 6h45m / Dec −16.72 is Sirius);
5. sorts brightest-first and writes `{ v, epoch, frame, magLimit, count,
   source, stars }`.

`tests/sky-catalogue.test.ts` fails if the file grows past 120 KB (and warns at
60 KB), if any row is fainter than the declared cut, if RA/Dec leave their
ranges, or if `count` disagrees with the rows.

## 4. The projection

Implemented in `apps/web/lib/sky-projection.ts` (no dependency — the pinned
`astronomy-engine` package was deliberately **not** added, because a new
runtime dependency would churn `pnpm-lock.yaml` and break the
`pnpm install --offline --frozen-lockfile` CI gate).

1. **Julian Date**: `JD = unixMs / 86 400 000 + 2440587.5`.
2. **GMST** (Meeus, *Astronomical Algorithms*, 12.4):
   `280.46061837 + 360.98564736629·d + 0.000387933·T² − T³/38 710 000`,
   `d = JD − 2451545.0`, `T = d / 36525`.
3. **LST** = GMST + longitude (east positive), wrapped to 0..360.
4. **Precession** J2000 → date, first order:
   `Δα = (3.075 s + 1.336 s·sinα·tanδ) per year` (×15 to arcseconds),
   `Δδ = 20.043″·cosα per year`.
5. **Equatorial → horizon**, with `H = LST − α`:
   ```
   u = sinφ·sinδ + cosφ·cosδ·cosH        (u = sin altitude)
   E = −cosδ·sinH
   N = sinδ·cosφ − cosδ·sinφ·cosH
   alt = asin(u)          az = atan2(E, N)   (north → east)
   ```
   The `atan2` form has no `1/cos(alt)` division, so the horizon and the
   celestial pole stay finite instead of smearing. `E` and `N` both go to zero
   exactly at the pole, where azimuth is undefined but still *finite*.
6. **Screen**: stereographic, centred on the view, so the mapping is conformal
   and stays finite at a 120° FOV. For `θ` = angle from the view centre and
   `S = R / (2·tan(fov/4))`, with `R = min(width, height)/2`:
   ```
   screen = centre + S · (x, −y) / cos²(θ/2)
   ```
   which is the tangent half-angle identity — no small-angle smearing.
7. **Culling**: stars with `u < 0` (below the horizon) and stars further than
   `fov/2` from the view centre are dropped before they are drawn.

### Approximations, stated plainly

| Not modelled | Size of the error |
|---|---|
| UTC used where UT1 is meant | < 0.9 s → < 0.004° of rotation |
| Nutation + aberration | together < 0.02° |
| Proper motion | < 0.02° for the bright stars used here |
| Atmospheric refraction | lifts a star by up to ~0.5° at the horizon; we cull at the **geometric** horizon, so the lowest half-degree is missing |
| First-order precession | < 0.02° for 2000–2100 (precision-limited near Polaris: its RA shifts ~7° over 27 years, which is 0.07° of sky) |
| Constellation lines, Milky Way, planets, Moon | not drawn (no data shipped) |

The sky is therefore a **slightly simplified but honest** map: positions are
real, the frame is real, the horizon is real. Nothing is invented.

### Observer

`apps/web/lib/sky-observer.ts` reuses the place the app already cached for
weather — no network call and no new permission prompt:

1. the city pinned in Settings (`amoji.place.manual.v1`),
2. the last place worked out for weather (`amoji.place.v1`, any age),
3. otherwise **Hong Kong, 22.3193° N 114.1694° E**, with `fallback: true`.
   In that case the scene prints a faint `Hong Kong 22.3°N 114.2°E` note in the
   bottom-left corner, so the assumption is visible rather than silent.

## 5. Shared orientation contract (`apps/web/lib/sky-orientation.ts`)

Read-only for the 3D camera agent. Stable shape:

```ts
interface SkyOrientation { az: number; alt: number; fov: number }
// az: degrees from north, eastward, 0..360 (wraps)
// alt: degrees above the horizon, 0..90 (clamped — the visible dome)
// fov: degrees, total field of view, 25..120 (clamped)

SKY_ORIENTATION_DEFAULT      // frozen { az: 180, alt: 40, fov: 95 }
getSkyOrientation()          // current immutable snapshot
setSkyOrientation(patch)     // shallow merge + clamp, notifies synchronously
subscribeSkyOrientation(fn)  // fn(orientation) on change; returns unsubscribe
resetSkyOrientation()        // back to default
```

- The default (looking up 40° toward the south) is valid **before the sky has
  ever rendered**, so the camera can aim on the first frame.
- The value lives in the module, so it survives mount/unmount of the scene.
- Subscribers are isolated: one throwing listener cannot break the sky.
- Do not change this shape without adding a dated note here.

## 6. Gestures

`apps/web/lib/sky-view.ts` owns the limits (`alt 0..90`, `fov 25..120`) and the
pure gesture maths; `WatchingStarsBackdrop` only wires DOM events to it.

- **Drag** (mouse primary button / one finger): `az −= dx·(fov/min(w,h))`,
  `alt += dy·(fov/min(w,h))` — "grab the sky": the stars follow the finger.
  Altitude clamps at the horizon and the zenith, so a flick can never tip the
  sky over.
- **Wheel / trackpad**: `fov ·= e^(deltaY·0.0012)`. The listener is
  non-passive, but `preventDefault()` runs **only when the FOV actually
  changed** — at a limit the event falls through and the page keeps its scroll.
- **Pinch** (two fingers): `fov ·= startDist / dist`.
- **Click-through**: with `active === false` the component returns `null` — no
  DOM, nothing to capture. While active the root stays `pointer-events-none`
  and only the canvas opts in (`pointer-events-auto`, `touch-action: none`), so
  it can only ever claim the active scene's own surface.
- **Camera conflict**: a pan only starts for the primary pointer
  (`e.pointerType === 'mouse' && e.button !== 0 → return`), so the existing PC
  middle-drag camera gesture is never intercepted, and since the overlay is
  only mounted while the scene is active, the gesture is untouched before and
  after it.
