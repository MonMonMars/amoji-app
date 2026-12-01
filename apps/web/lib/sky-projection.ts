/**
 * Real-sky maths for the stargazing scene — no dependency, no network.
 *
 * Everything here is deliberately small and independently checkable:
 *   1. wall-clock UTC -> Julian Date
 *   2. Julian Date -> Greenwich Mean Sidereal Time (Meeus, 12.4)
 *   3. + observer longitude -> Local Sidereal Time
 *   4. RA/Dec (J2000) -> first-order precession -> RA/Dec of date
 *   5. RA/Dec + latitude + LST -> alt/az in the East-North-Up frame
 *   6. ENU unit vector -> screen pixels (stereographic, centred on the view)
 *
 * Documented approximations (see docs/SKY_CATALOGUE.md):
 *   - GMST ignores the T² term: < 0.1 arcsec for this century.
 *   - UTC is used where UT1 is meant: |DUT1| < 0.9 s = < 0.004 deg of rotation.
 *   - Precession is first order only: < 0.02 deg for 2000..2100.
 *   - Nutation, aberration, proper motion and atmospheric refraction are NOT
 *     modelled (refraction lifts a star by < 0.5 deg at the horizon, and we
 *     cull at the geometric horizon, which is the honest default).
 *
 * The formulae are the textbook ones (Meeus, *Astronomical Algorithms*, ch. 12
 * and 13); the tests pin them against J2000 GMST and pure geometry (Polaris
 * sits at the observer's latitude, a dec = lat star culminates at the zenith).
 */

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

/** Unix epoch (1970-01-01T00:00Z) as a Julian Date. */
export const JULIAN_EPOCH_UNIX = 2440587.5;
export const J2000_JD = 2451545.0;
const MS_PER_DAY = 86_400_000;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface HorizonPoint {
  /** degrees above the horizon; negative = below (not drawn) */
  alt: number;
  /** degrees from north, increasing eastward: N=0, E=90, S=180, W=270 */
  az: number;
  /** unit vector in the observer's East-North-Up frame */
  e: number;
  n: number;
  u: number;
}

export function toRadians(deg: number): number {
  return deg * DEG;
}

export function toDegrees(rad: number): number {
  return rad * RAD;
}

/** Julian Date (UT) for a wall-clock instant. */
export function julianDate(ms: number): number {
  return ms / MS_PER_DAY + JULIAN_EPOCH_UNIX;
}

/**
 * Greenwich Mean Sidereal Time in degrees, 0..360.
 * Meeus 12.4: 280.46061837 + 360.98564736629 * d + 0.000387933 T^2 - T^3/38710000
 * (the two trailing terms are kept so the function is exact to well under an
 * arcsecond for this century; they cost nothing).
 */
export function gmstDegrees(jd: number): number {
  const d = jd - J2000_JD;
  const t = d / 36525;
  const deg = 280.46061837 + 360.98564736629 * d + 0.000387933 * t * t - (t * t * t) / 38_710_000;
  return ((deg % 360) + 360) % 360;
}

/** Local Sidereal Time in degrees for an east-positive longitude. */
export function localSiderealDegrees(jd: number, lonDeg: number): number {
  return (((gmstDegrees(jd) + lonDeg) % 360) + 360) % 360;
}

/** Normalise an angle into 0..360. */
export function wrapDegrees(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

export interface RaDec {
  ra: number;
  dec: number;
}

/**
 * First-order precession from J2000.0 to the given date (degrees in, degrees out).
 * Standard small-angle form, good to ~0.02 deg for 2000..2100:
 *   dRA  = (3.075 s + 1.336 s * sin(ra) * tan(dec)) per year   (1 s of time = 15")
 *   dDec = 20.043" * cos(ra) per year
 * Polaris is the stress case: its RA drifts fastest (tan(dec) ~ 68) and the
 * result still stays within a few arcminutes over decades.
 */
export function precessFromJ2000(raDeg: number, decDeg: number, jd: number): RaDec {
  const years = (jd - J2000_JD) / 365.25;
  if (!Number.isFinite(years) || years === 0) return { ra: wrapDegrees(raDeg), dec: decDeg };
  const ra = toRadians(raDeg);
  const dec = toRadians(decDeg);
  const cosDec = Math.cos(dec);
  // tan(dec) blows up exactly at the pole; cap it so the pole stays finite.
  const tanDec = Math.abs(cosDec) < 1e-9 ? 0 : Math.sin(dec) / cosDec;
  const dRaArcsec = (3.075 + 1.336 * Math.sin(ra) * tanDec) * 15 * years;
  const dDecArcsec = 20.043 * Math.cos(ra) * years;
  return {
    ra: wrapDegrees(raDeg + dRaArcsec / 3600),
    dec: Math.max(-90, Math.min(90, decDeg + dDecArcsec / 3600)),
  };
}

/**
 * Equatorial -> horizon for one object.
 *
 *   H   = LST - RA                       (hour angle)
 *   u   = sin(lat) sin(dec) + cos(lat) cos(dec) cos H   (= sin altitude)
 *   E   = -cos(dec) sin H
 *   N   = sin(dec) cos(lat) - cos(dec) sin(lat) cos H
 *   alt = asin(u)                        az = atan2(E, N)  (N -> E)
 *
 * The atan2 form has no 1/cos(alt) division, so it is well behaved at the
 * horizon, at the zenith and at the celestial pole (where E and N both go to
 * zero and az degenerates, but stays finite instead of smearing to NaN).
 */
export function toHorizon(raDeg: number, decDeg: number, latDeg: number, lstDeg: number): HorizonPoint {
  const h = toRadians(lstDeg - raDeg);
  const dec = toRadians(decDeg);
  const lat = toRadians(latDeg);
  const sinDec = Math.sin(dec);
  const cosDec = Math.cos(dec);
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const cosH = Math.cos(h);
  const sinH = Math.sin(h);
  const u = sinLat * sinDec + cosLat * cosDec * cosH;
  const e = -cosDec * sinH;
  const n = sinDec * cosLat - cosDec * sinLat * cosH;
  return {
    u: clampUnit(u),
    e,
    n,
    alt: toDegrees(Math.asin(clampUnit(u))),
    az: wrapDegrees(toDegrees(Math.atan2(e, n))),
  };
}

function clampUnit(v: number): number {
  return v > 1 ? 1 : v < -1 ? -1 : v;
}

export interface ViewBasis {
  /** screen +x: east when facing north, south when facing east */
  right: Vec3;
  /** screen +y (up the screen): the local zenith direction in the view frame */
  up: Vec3;
  /** into the screen: the view centre */
  forward: Vec3;
}

/**
 * Right-handed-ish screen frame for a view centred on (az, alt).
 *   right   = ( cos az, -sin az,  0)      -> east at az 0, south at az 90
 *   forward = ( sin az cos alt, cos az cos alt, sin alt )
 *   up      = (-sin alt sin az, -sin alt cos az, cos alt)
 * Building it from the angles (not from a cross product with world-up) keeps it
 * defined when the view centre is exactly the zenith, where a cross product
 * would collapse.
 */
export function viewBasis(azDeg: number, altDeg: number): ViewBasis {
  const az = toRadians(azDeg);
  const alt = toRadians(altDeg);
  const sinAz = Math.sin(az);
  const cosAz = Math.cos(az);
  const sinAlt = Math.sin(alt);
  const cosAlt = Math.cos(alt);
  return {
    right: { x: cosAz, y: -sinAz, z: 0 },
    up: { x: -sinAlt * sinAz, y: -sinAlt * cosAz, z: cosAlt },
    forward: { x: sinAz * cosAlt, y: cosAz * cosAlt, z: sinAlt },
  };
}

export interface ScreenPoint {
  x: number;
  y: number;
  visible: boolean;
}

/**
 * Stereographic projection of an ENU unit vector onto the canvas, centred on
 * the view. Stereographic (not gnomonic) because it is conformal and stays
 * finite out to 180 deg, so a 120 deg FOV phone view has no edge smearing.
 *
 * With theta = angle from the view centre and S = R / (2 tan(fov/4)):
 *   screen offset = S * (x, -y) / cos^2(theta/2)
 * which is the tangent half-angle identity and needs no per-star divisions
 * that could blow up. Objects further than fov/2 from the centre are culled.
 */
export function projectHorizon(
  e: number,
  n: number,
  u: number,
  basis: ViewBasis,
  fovDeg: number,
  width: number,
  height: number,
): ScreenPoint {
  const { right, up, forward } = basis;
  const z = e * forward.x + n * forward.y + u * forward.z;
  const x = e * right.x + n * right.y + u * right.z;
  const y = e * up.x + n * up.y + u * up.z;
  const cosHalf = (1 + z) / 2;
  const halfFov = toRadians(fovDeg) / 2;
  if (cosHalf <= 1e-6 || z < Math.cos(halfFov)) return { x: 0, y: 0, visible: false };
  const radius = Math.min(width, height) / 2;
  const s = radius / (2 * Math.tan(toRadians(fovDeg) / 4));
  const k = s / cosHalf;
  const px = width / 2 + x * k;
  const py = height / 2 - y * k;
  const pad = 8;
  const visible = px >= -pad && px <= width + pad && py >= -pad && py <= height + pad;
  return { x: px, y: py, visible };
}

/** Convenience: alt/az -> screen pixel through a prebuilt basis. */
export function projectAltAz(
  altDeg: number,
  azDeg: number,
  basis: ViewBasis,
  fovDeg: number,
  width: number,
  height: number,
): ScreenPoint {
  const alt = toRadians(altDeg);
  const az = toRadians(azDeg);
  const cosAlt = Math.cos(alt);
  return projectHorizon(cosAlt * Math.sin(az), cosAlt * Math.cos(az), Math.sin(alt), basis, fovDeg, width, height);
}

/** The horizon great circle (alt = 0) as ENU points, for drawing the skyline. */
export function horizonCircle(stepDeg = 3): Array<{ az: number; e: number; n: number; u: number }> {
  const step = Math.max(0.5, stepDeg);
  const out: Array<{ az: number; e: number; n: number; u: number }> = [];
  for (let az = 0; az < 360; az += step) {
    const a = toRadians(az);
    out.push({ az, e: Math.sin(a), n: Math.cos(a), u: 0 });
  }
  return out;
}
