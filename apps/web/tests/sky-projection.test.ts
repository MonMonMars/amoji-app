/**
 * Real-sky maths. Every expectation here is either a published constant or a
 * hand-computable geometric identity — none of it is a snapshot of the code's
 * own output.
 */
import { describe, expect, it } from 'vitest';
import {
  J2000_JD,
  gmstDegrees,
  horizonCircle,
  julianDate,
  localSiderealDegrees,
  precessFromJ2000,
  projectAltAz,
  projectHorizon,
  toDegrees,
  toHorizon,
  toRadians,
  viewBasis,
  wrapDegrees,
} from '../lib/sky-projection';

const HK = { lat: 22.3193, lon: 114.1694 };
const SIRIUS = { ra: 101.287, dec: -16.716 };
const POLARIS = { ra: 37.954, dec: 89.264 };

const close = (actual: number, expected: number, tol: number) => {
  expect(Math.abs(actual - expected), `expected ${expected} ± ${tol}, got ${actual}`).toBeLessThanOrEqual(tol);
};

describe('Julian date', () => {
  it('puts J2000.0 at 2000-01-01T12:00Z', () => {
    expect(julianDate(Date.UTC(2000, 0, 1, 12, 0, 0))).toBe(J2000_JD);
    expect(J2000_JD).toBe(2451545);
  });

  it('advances one day per 86 400 000 ms', () => {
    close(julianDate(0) + 1, julianDate(86_400_000), 1e-9);
  });
});

describe('sidereal time', () => {
  it('matches the published GMST at J2000.0 (18h 41m 50.548s = 280.46061837 deg)', () => {
    close(gmstDegrees(J2000_JD), 280.46061837, 1e-6);
  });

  it('turns 360.98564736629 deg per solar day', () => {
    const a = gmstDegrees(J2000_JD + 1000);
    const b = gmstDegrees(J2000_JD + 1001);
    close(wrapDegrees(b - a), 0.98564736629, 1e-6);
  });

  it('adds longitude east-positive and wraps', () => {
    close(localSiderealDegrees(J2000_JD, 0), gmstDegrees(J2000_JD), 1e-9);
    close(localSiderealDegrees(J2000_JD, 114.1694), wrapDegrees(gmstDegrees(J2000_JD) + 114.1694), 1e-9);
    close(localSiderealDegrees(J2000_JD, -77), wrapDegrees(gmstDegrees(J2000_JD) - 77), 1e-9);
  });
});

describe('equatorial -> horizon: hand-computed geometry', () => {
  // Hour angle H is set directly (LST = ra + H) so the cases are pure geometry.
  const at = (dec: number, lat: number, hourAngleDeg: number) =>
    toHorizon(0, dec, lat, wrapDegrees(hourAngleDeg));

  it('a star on the celestial equator culminates at 90 - |lat| due south', () => {
    const p = at(0, 45, 0);
    close(p.alt, 45, 1e-9);
    close(p.az, 180, 1e-9);
  });

  it('a dec = -lat star sits exactly on the southern horizon at culmination', () => {
    const p = at(-45, 45, 0);
    close(p.alt, 0, 1e-9);
    close(p.az, 180, 1e-9);
  });

  it('a dec = +lat star passes exactly through the zenith', () => {
    const p = at(45, 45, 0);
    close(p.alt, 90, 1e-9);
    expect(Number.isFinite(p.az)).toBe(true);
  });

  it('rises in the east and sets in the west for an equatorial star', () => {
    close(at(0, 45, -90).az, 90, 1e-9); // H = -6h: east horizon
    close(at(0, 45, -90).alt, 0, 1e-9);
    close(at(0, 45, 90).az, 270, 1e-9); // H = +6h: west horizon
    close(at(0, 45, 90).alt, 0, 1e-9);
  });

  it('at the equator a western star is due west at 45 deg altitude', () => {
    const p = at(0, 0, 45);
    close(p.alt, 45, 1e-9);
    close(p.az, 270, 1e-9);
  });

  it('at the north pole every direction is south', () => {
    const p = at(0, 90, 0);
    close(p.alt, 0, 1e-9);
    close(p.az, 180, 1e-6);
  });

  it('never produces NaN or an out-of-range azimuth at the pole or the zenith', () => {
    for (const dec of [-90, -89.9999, -45, 0, 45, 89.9999, 90]) {
      for (const lat of [-90, -45, 0, 45, 90]) {
        for (const h of [0, 30, 90, 180, 270, 359.999]) {
          const p = at(dec, lat, h);
          expect(Number.isFinite(p.alt)).toBe(true);
          expect(Number.isFinite(p.az)).toBe(true);
          expect(p.az).toBeGreaterThanOrEqual(0);
          expect(p.az).toBeLessThan(360);
          expect(p.alt).toBeGreaterThanOrEqual(-90.0000001);
          expect(p.alt).toBeLessThanOrEqual(90.0000001);
        }
      }
    }
  });
});

describe('equatorial -> horizon: published behaviour of real stars', () => {
  it('keeps Polaris at the observer latitude, all day, from Hong Kong', () => {
    // Polaris is ~0.74 deg from the pole in 2026, so its altitude tracks the
    // latitude within that circle — true regardless of the hour.
    for (let hour = 0; hour < 24; hour += 3) {
      const ms = Date.UTC(2026, 11, 1, hour);
      const lst = localSiderealDegrees(julianDate(ms), HK.lon);
      const p = toHorizon(POLARIS.ra, POLARIS.dec, HK.lat, lst);
      close(p.alt, HK.lat, 0.9);
      expect(p.alt).toBeGreaterThan(21);
    }
  });

  it('caps Sirius at 90 - |lat - dec| over a whole day (never higher)', () => {
    const maxAlt = 90 - Math.abs(HK.lat - SIRIUS.dec); // 50.965 deg
    let seen = -90;
    for (let minute = 0; minute < 24 * 60; minute += 5) {
      const ms = Date.UTC(2026, 0, 15, 12) + minute * 60_000;
      const lst = localSiderealDegrees(julianDate(ms), HK.lon);
      seen = Math.max(seen, toHorizon(SIRIUS.ra, SIRIUS.dec, HK.lat, lst).alt);
    }
    close(seen, maxAlt, 0.05);
  });

  it('puts Sirius due south at its culmination from Hong Kong', () => {
    // Culmination = hour angle 0.
    const p = toHorizon(SIRIUS.ra, SIRIUS.dec, HK.lat, SIRIUS.ra);
    close(p.az, 180, 1e-6);
    close(p.alt, 90 - Math.abs(HK.lat - SIRIUS.dec), 1e-6);
  });

  it('reports a southern star as never rising above the horizon', () => {
    // Anything with dec < -(90 - |lat|) is circumpolar-invisible from HK.
    const neverUp = toHorizon(100, -80, HK.lat, 100);
    expect(neverUp.alt).toBeLessThan(0);
  });
});

describe('precession J2000 -> date', () => {
  const jd2026 = julianDate(Date.UTC(2026, 11, 1, 12));
  const years = (jd2026 - J2000_JD) / 365.25;

  it('matches the textbook linear rates by hand for a star at (0, 0)', () => {
    const p = precessFromJ2000(0, 0, jd2026);
    close(years, 26.91, 0.05);
    // dRA = 3.075 s/yr = 46.125 "/yr ; dDec = 20.043 "/yr * cos(0)
    close(p.ra, (46.125 * years) / 3600, 1e-6);
    close(p.dec, (20.043 * years) / 3600, 1e-6);
  });

  it('is a no-op at J2000.0 itself', () => {
    const p = precessFromJ2000(123.456, -45.678, J2000_JD);
    close(p.ra, 123.456, 1e-12);
    close(p.dec, -45.678, 1e-12);
  });

  it('moves no star more than a degree of sky in ~27 years', () => {
    for (const s of [
      { ra: 0, dec: 0 },
      { ra: 101.287, dec: -16.716 },
      { ra: 310.358, dec: 45.28 },
      { ra: 37.954, dec: 89.264 },
      { ra: 200, dec: -60 },
    ]) {
      const p = precessFromJ2000(s.ra, s.dec, jd2026);
      const dRa = toRadians(p.ra - s.ra) * Math.cos(toRadians(s.dec));
      const dDec = toRadians(p.dec - s.dec);
      const sep = Math.hypot(dRa, dDec) * (180 / Math.PI);
      expect(sep, `separation for ra ${s.ra}`).toBeLessThan(1);
    }
  });

  it('keeps the pole finite instead of dividing by tan(90)', () => {
    const p = precessFromJ2000(0, 90, jd2026);
    expect(Number.isFinite(p.ra)).toBe(true);
    expect(p.dec).toBeLessThanOrEqual(90);
    expect(p.dec).toBeGreaterThanOrEqual(-90);
  });
});

describe('stereographic projection', () => {
  const basis = viewBasis(180, 40);
  const width = 390;
  const height = 844;

  it('puts the view centre dead centre', () => {
    const middle = projectHorizon(0, -Math.cos(toRadians(40)), Math.sin(toRadians(40)), basis, 95, width, height);
    expect(middle.visible).toBe(true);
    close(middle.x, width / 2, 1e-9);
    close(middle.y, height / 2, 1e-9);
  });

  it('culls everything outside the field of view', () => {
    // Directly behind the viewer.
    const behind = projectHorizon(0, Math.cos(toRadians(40)), -Math.sin(toRadians(40)), basis, 95, width, height);
    expect(behind.visible).toBe(false);
  });

  it('projects the horizon ring into contiguous, finite samples', () => {
    const ring = horizonCircle(3);
    expect(ring.length).toBe(120);
    let visibleCount = 0;
    for (const p of ring) {
      const s = projectHorizon(p.e, p.n, p.u, basis, 95, width, height);
      expect(Number.isFinite(s.x)).toBe(true);
      expect(Number.isFinite(s.y)).toBe(true);
      if (s.visible) visibleCount++;
    }
    expect(visibleCount).toBeGreaterThan(0);
    expect(visibleCount).toBeLessThan(ring.length);
  });

  it('grows the same object when the FOV shrinks (zoom in)', () => {
    const az = 200;
    const alt = 40;
    const v = {
      e: Math.cos(toRadians(alt)) * Math.sin(toRadians(az)),
      n: Math.cos(toRadians(alt)) * Math.cos(toRadians(az)),
      u: Math.sin(toRadians(alt)),
    };
    const wide = projectHorizon(v.e, v.n, v.u, basis, 110, width, height);
    const narrow = projectHorizon(v.e, v.n, v.u, basis, 55, width, height);
    expect(wide.visible && narrow.visible).toBe(true);
    const dWide = Math.hypot(wide.x - width / 2, wide.y - height / 2);
    const dNarrow = Math.hypot(narrow.x - width / 2, narrow.y - height / 2);
    expect(dNarrow).toBeGreaterThan(dWide * 1.5);
  });

  it('puts a larger azimuth to the right and a higher altitude up the screen', () => {
    // The definition of the frame: azimuth increases clockwise, altitude up.
    for (const [az, alt] of [
      [0, 30],
      [90, 30],
      [180, 30],
      [270, 30],
    ] as const) {
      const b = viewBasis(az, alt);
      const left = projectAltAz(alt, az - 10, b, 90, width, height);
      const right = projectAltAz(alt, az + 10, b, 90, width, height);
      expect(left.visible && right.visible).toBe(true);
      expect(right.x).toBeGreaterThan(left.x);

      const lower = projectAltAz(alt - 8, az, b, 90, width, height);
      const higher = projectAltAz(alt + 8, az, b, 90, width, height);
      expect(higher.y).toBeLessThan(lower.y);
    }
  });

  it('hangs the zenith above the centre when looking south from mid-latitudes', () => {
    const south = viewBasis(180, 50);
    const zenith = projectAltAz(90, 180, south, 95, width, height);
    expect(zenith.visible).toBe(true);
    expect(zenith.y).toBeLessThan(height / 2);
  });

  it('has no screen smearing at the zenith when the view is straight up', () => {    const up = viewBasis(0, 90);
    for (const az of [0, 45, 90, 180, 270, 315]) {
      // 1 deg from the zenith: a tiny ring in the middle of the screen.
      const s = projectHorizon(
        Math.cos(toRadians(89)) * Math.sin(toRadians(az)),
        Math.cos(toRadians(89)) * Math.cos(toRadians(az)),
        Math.sin(toRadians(89)),
        up,
        60,
        width,
        height,
      );
      expect(s.visible).toBe(true);
      const r = Math.hypot(s.x - width / 2, s.y - height / 2);
      expect(r).toBeLessThan(Math.min(width, height) / 4);
    }
  });
});

describe('angle helpers', () => {
  it('round-trips degrees and radians', () => {
    close(toDegrees(toRadians(37.5)), 37.5, 1e-12);
    close(wrapDegrees(-10), 350, 1e-9);
    close(wrapDegrees(370), 10, 1e-9);
  });
});
