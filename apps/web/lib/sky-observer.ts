/**
 * Where is the observer standing? Reuses the place the app already cached for
 * weather (no network call, no new permission prompt) and falls back to a named
 * default instead of pretending.
 *
 * Precedence, highest first:
 *   1. the city the user pinned in Settings   (`amoji.place.manual.v1`)
 *   2. the last place worked out for weather  (`amoji.place.v1`, any age)
 *   3. SKY_FALLBACK_OBSERVER — Hong Kong 22.319 N, 114.169 E, flagged
 *      `fallback: true` so the UI and the report can say so out loud.
 */
import { lastDevicePlace, manualPlace, placeLabel } from './live-tools';

export interface SkyObserver {
  /** degrees north, -90..90 */
  lat: number;
  /** degrees east, -180..180 */
  lon: number;
  /** human label for the cache we used, or the fallback city's name */
  label: string | null;
  /** true when no cached place existed and we used the default city */
  fallback: boolean;
}

/** Hong Kong — the app's home city and the owner's, so the default sky is a
 *  real sky over a real place rather than a random latitude. */
export const SKY_FALLBACK_OBSERVER: SkyObserver = Object.freeze({
  lat: 22.3193,
  lon: 114.1694,
  label: 'Hong Kong',
  fallback: true,
});

function usable(lat: unknown, lon: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180
  );
}

/** Minimal structural type of the storage the place helpers accept. */
export interface SkyStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

/**
 * Resolve the observer without any I/O. Pass a storage stub in tests; in the
 * browser the default is localStorage (missing/private mode degrades to the
 * fallback, never throws).
 */
export function resolveSkyObserver(storage?: SkyStorage | null): SkyObserver {
  const store = storage === undefined ? undefined : storage;
  try {
    const pinned = manualPlace(store);
    if (pinned && usable(pinned.latitude, pinned.longitude)) {
      return {
        lat: pinned.latitude,
        lon: pinned.longitude,
        label: placeLabel(pinned) || null,
        fallback: false,
      };
    }
    const device = lastDevicePlace(store);
    if (device && usable(device.latitude, device.longitude)) {
      return {
        lat: device.latitude,
        lon: device.longitude,
        label: placeLabel(device) || null,
        fallback: false,
      };
    }
  } catch {
    /* private mode / disabled storage: fall through to the default city */
  }
  return { ...SKY_FALLBACK_OBSERVER };
}
