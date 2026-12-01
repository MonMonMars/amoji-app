/**
 * SHARED ORIENTATION CONTRACT (stable — other agents read this file).
 * ------------------------------------------------------------------
 * One module-level value that says where the sky is pointed. The star renderer
 * writes it on every drag/zoom; the 3D camera reads it to aim the character's
 * face at the same patch of sky. Nothing here touches the DOM, so it is safe to
 * import from a client component, an effect, or a test.
 *
 * Interface (do not change without a note in docs/SKY_CATALOGUE.md):
 *
 *   interface SkyOrientation { az: number; alt: number; fov: number }
 *     az  degrees from north, increasing eastward (0..360, wraps)
 *     alt degrees above the horizon     (0..90, clamped: the visible dome)
 *     fov degrees of total field of view (25..120, clamped)
 *
 *   SKY_ORIENTATION_DEFAULT : SkyOrientation   frozen, { az: 180, alt: 40, fov: 95 }
 *                             looking up ~40 deg toward the south
 *   getSkyOrientation()     : SkyOrientation   current value (immutable snapshot)
 *   setSkyOrientation(patch): SkyOrientation   shallow-merge + clamp, notifies
 *   subscribeSkyOrientation(fn): () => void    calls fn(orientation) on change,
 *                                              returns an unsubscribe function
 *   resetSkyOrientation()   : SkyOrientation   back to default, notifies
 *
 * Notes for the camera agent:
 *   - Values are always finite and already clamped; `alt` never goes below 0.
 *   - A subscription fires synchronously after each change, so an effect that
 *     only wants the latest value can call getSkyOrientation() inside the
 *     callback instead of using the argument.
 *   - The value survives mount/unmount of the sky (it lives in this module),
 *     which is what makes it safe to read before the scene has ever rendered:
 *     SKY_ORIENTATION_DEFAULT is the answer until someone sets something.
 */
import { SKY_DEFAULT_VIEW, clampView } from './sky-view';

export interface SkyOrientation {
  az: number;
  alt: number;
  fov: number;
}

export const SKY_ORIENTATION_DEFAULT: SkyOrientation = Object.freeze({
  az: SKY_DEFAULT_VIEW.az,
  alt: SKY_DEFAULT_VIEW.alt,
  fov: SKY_DEFAULT_VIEW.fov,
});

type Listener = (orientation: SkyOrientation) => void;

let current: SkyOrientation = SKY_ORIENTATION_DEFAULT;
const listeners = new Set<Listener>();

export function getSkyOrientation(): SkyOrientation {
  return current;
}

/** Snapshots for `useSyncExternalStore`; equal to the default during SSR. */
export function getSkyOrientationServerSnapshot(): SkyOrientation {
  return SKY_ORIENTATION_DEFAULT;
}

export function setSkyOrientation(patch: Partial<SkyOrientation>): SkyOrientation {
  const next = clampView({
    az: patch.az ?? current.az,
    alt: patch.alt ?? current.alt,
    fov: patch.fov ?? current.fov,
  });
  if (next.az === current.az && next.alt === current.alt && next.fov === current.fov) return current;
  current = Object.freeze(next) as SkyOrientation;
  for (const fn of [...listeners]) {
    try {
      fn(current);
    } catch {
      /* a broken consumer must not break the sky */
    }
  }
  return current;
}

export function subscribeSkyOrientation(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function resetSkyOrientation(): SkyOrientation {
  return setSkyOrientation(SKY_ORIENTATION_DEFAULT);
}
