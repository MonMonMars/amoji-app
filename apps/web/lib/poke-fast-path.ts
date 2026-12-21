/**
 * J-194 — ONE explicit fast-path model for an iPhone poke.
 *
 * Owner Pixel (iPhone Safari, live `.509`):
 *   「Fix the poke response speed. Should be immediately respond. It work fine
 *     on pc but too heavy for iPhone. May need to slim other things to speed
 *     up the response」
 *
 * Bible rule 51: iPhone poke and movement respond immediately; PC is the speed
 * reference. Bible rule 16: stop patching timings and state the model once.
 *
 * ── LEGACY vs INSTANT ──────────────────────────────────────────────────────
 * LEGACY (PC, untouched): pointerdown only records the contact. pointerup
 * raycasts every skinned mesh, classifies the zone, starts the VRM recoil and
 * fires the chat-page SFX. PC has headroom, so this feels immediate there.
 *
 * INSTANT (iPhone): the tap is split into two explicit halves:
 *   1. pointerdown (provisional, cancellable):
 *        · bounds check against the avatar's mounted Box3 (no mesh traversal)
 *        · camera-plane contact classification (no skinned-mesh raycast)
 *        · VRM recoil armed synchronously (`pokeAt = downTime`)
 *        · compositor-driven CSS flinch on the canvas (first painted frame)
 *   2. pointerup (committed tap): SFX fires in the same pointer task on the
 *      gesture-primed audio path; spoken cadence runs only here, so an orbit
 *      drag that started on her body never pokes or talks.
 * A drag (> POKE_FAST_CANCEL_MOVED_PX) or a second finger cancels the
 * provisional recoil before commit. If the pointerup is not a quick still tap
 * the provisional flinch is cancelled too.
 *
 * The fast path also skips the iPhone React bookkeeping rerender: the page
 * notifies ChatPanel's idle clock through {@link notifyPokeBookkeeping}
 * instead of setting four states on the whole room.
 */
import { isAppleTouchDevice } from './apple-touch';
import { iphonePokeSpeedProfile } from './iphone-poke-speed';
import { readDeviceProfile, type DeviceProfile } from './render-budget';

export type PokeResponseMode = 'legacy' | 'instant';

/** Movement (sum of |dx|+|dy|) that turns a provisional tap into an orbit. */
export const POKE_FAST_CANCEL_MOVED_PX = 8;
/** CSS px padding around the projected avatar bounds for the fast hit test. */
export const POKE_FAST_HIT_PAD_PX = 6;
/** CSS flinch length; short enough to settle before the 1200 ms VRM recoil. */
export const POKE_FAST_VISUAL_MS = 260;

export interface PokeRecoilKeyframe {
  transform: string;
  offset: number;
}

/**
 * Decide which tap model this device uses. Pure: PC / tablet / non-Apple stays
 * `legacy`, so desktop behaviour cannot drift.
 */
export function pokeResponseMode(
  profile: DeviceProfile,
  opts: { appleTouch: boolean },
): PokeResponseMode {
  return iphonePokeSpeedProfile(profile, opts).fastPokeTap ? 'instant' : 'legacy';
}

/** Live mode for the current document. */
export function livePokeResponseMode(): PokeResponseMode {
  return pokeResponseMode(readDeviceProfile(), { appleTouch: isAppleTouchDevice() });
}

/**
 * Immediate zero-dependency flinch applied to the canvas while the WebGL frame
 * catches up. `pushRatio` is the pointer's horizontal offset from the stage
 * centre in [-1, 1]; the body moves AWAY from the finger. A centre tap still
 * dips/dips-scale so it visibly answers. Reduced motion keeps the response
 * but shrinks the travel.
 */
export function pokeFastRecoilKeyframes(
  zone: string,
  pushRatio: number,
  reducedMotion = false,
): PokeRecoilKeyframe[] {
  const push = Math.max(-1, Math.min(1, Number.isFinite(pushRatio) ? pushRatio : 0));
  const k = reducedMotion ? 0.35 : 1;
  const dx = -push * 10 * k;
  const dy = (zone === 'head' ? -6 : 3.5) * k;
  const rot = -push * 1.4 * k;
  return [
    { transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', offset: 0 },
    {
      transform:
        `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) `
        + `scale(${(1 - 0.012 * k).toFixed(4)}) rotate(${rot.toFixed(3)}deg)`,
      offset: 0.22,
    },
    {
      transform:
        `translate3d(${(-dx * 0.25).toFixed(2)}px, ${(-dy * 0.25).toFixed(2)}px, 0) `
        + `scale(${(1 + 0.006 * k).toFixed(4)}) rotate(${(-rot * 0.25).toFixed(3)}deg)`,
      offset: 0.58,
    },
    { transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', offset: 1 },
  ];
}

// ── Poke bookkeeping bus (page → ChatPanel) ────────────────────────────────
// On instant mode the chat page must not rerender the whole room to report a
// poke. ChatPanel still owns the idle clock / re-engage reset, so the page
// pings this tiny in-memory channel after the SFX has been dispatched.

type PokeBookkeepingListener = () => void;
const listeners = new Set<PokeBookkeepingListener>();

export function subscribePokeBookkeeping(fn: PokeBookkeepingListener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function notifyPokeBookkeeping(): void {
  for (const fn of listeners) {
    try {
      fn();
    } catch { /* a bookkeeping listener must never break the tap */ }
  }
}
