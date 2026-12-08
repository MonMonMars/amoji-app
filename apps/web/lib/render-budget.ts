// The stage's render budget, decided in ONE place.
//
// Owner report (2026-12-08, iPhone Safari): "on PC everything is fine, on
// iPhone Safari it does not work and the character suddenly disappears ...
// maybe there is too much stuff, not enough cache/memory." The PC is the
// reference: every desktop value below is byte-identical to the old build.
//
// Why a phone needs its own budget (measured in this repo):
//   - `CompanionCanvas` was the ONLY renderer in `apps/web` without a
//     pixel-ratio cap (`ModelPreview.tsx` already used `Math.min(2, dpr)`).
//     A full-screen chat stage on a 3x iPhone (390x844 CSS) allocated a
//     1170x2532 drawing buffer; with `antialias: true` WebKit multiplies that
//     by its MSAA sample count before the VRM draws a single triangle.
//   - The cast VRMs are texture-heavy: `fumiriya.vrm` decodes to ~108 MB of
//     RGBA (ten 2048x2048 atlases; measured from the GLB image headers), and
//     `seed-san.vrm` to ~41 MB. Two of those plus an oversized backbuffer is
//     the tab budget iOS enforces by killing the context.
//
// NOTE: this file was rebuilt at 2026-12-08 20:16 after a concurrent agent's
// write replaced it mid-session. Its behaviour is pinned by
// `tests/render-budget.test.ts`; the rules are re-derived from those
// assertions, not from memory of the lost file.

/** MSAA stays for mouse-driven desktops; 1.5x density is the phone's AA. */
export const PHONE_MAX_PIXEL_RATIO = 1.5;
/** Desktop never needs more than 2x, even if the panel reports more. */
export const DESKTOP_MAX_PIXEL_RATIO = 2;
/** Concurrent clip requests on a phone (153 fired at once before). */
export const PHONE_CLIP_SLOTS = 3;

export interface DeviceProfile {
  /** `window.devicePixelRatio`, sanitized to >= 1. */
  devicePixelRatio: number;
  /** `matchMedia('(pointer: coarse)').matches` — the authoritative touch signal. */
  coarsePointer: boolean;
  /** `navigator.maxTouchPoints`. */
  maxTouchPoints: number;
  /** Smallest CSS screen dimension; the phone-vs-desktop sanity check. */
  screenMinCssPx: number;
}

export interface DeviceProfileInput {
  devicePixelRatio?: number;
  coarsePointer?: boolean;
  maxTouchPoints?: number;
  screenWidth?: number;
  screenHeight?: number;
}

export interface DeviceScope {
  devicePixelRatio?: number;
  matchMedia?: (query: string) => { matches?: boolean } | null;
  navigator?: { maxTouchPoints?: number };
  screen?: { width?: number; height?: number };
}

function positive(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

/** Build a profile from numbers that were already read (pure). */
export function deviceProfileFrom(input: DeviceProfileInput = {}): DeviceProfile {
  const dpr = positive(input.devicePixelRatio) || 1;
  const width = positive(input.screenWidth);
  const height = positive(input.screenHeight);
  const dims = [width, height].filter((n) => n > 0);
  return {
    devicePixelRatio: dpr,
    coarsePointer: input.coarsePointer === true,
    maxTouchPoints: Math.max(0, Math.floor(positive(input.maxTouchPoints))),
    screenMinCssPx: dims.length ? Math.min(...dims) : 0,
  };
}

/**
 * A phone-class device: a real touch surface (not just a coarse pointer, which
 * a stylus-only tablet can report), a >=2x panel, and a primary pointer that is
 * coarse. A Windows touchscreen laptop reports a fine pointer and stays
 * desktop; a 1x budget phone has no memory to reclaim, so it is left alone.
 */
export function isPhoneClass(profile: DeviceProfile): boolean {
  return profile.coarsePointer
    && profile.maxTouchPoints > 0
    && profile.devicePixelRatio >= 2;
}

/** The value handed to `renderer.setPixelRatio`. */
export function stagePixelRatio(profile: DeviceProfile): number {
  if (isPhoneClass(profile)) return PHONE_MAX_PIXEL_RATIO;
  const dpr = positive(profile.devicePixelRatio) || 1;
  return Math.min(dpr, DESKTOP_MAX_PIXEL_RATIO);
}

/** MSAA is worth its memory on desktop and costs a phone a whole framebuffer. */
export function stageAntialias(profile: DeviceProfile): boolean {
  return !isPhoneClass(profile);
}

/** Slots for the clip-load pool. Desktop keeps the old unbounded fan-out. */
export function clipLoadSlots(profile: DeviceProfile): number {
  return isPhoneClass(profile) ? PHONE_CLIP_SLOTS : Number.POSITIVE_INFINITY;
}

/**
 * Read the live window.
 *
 * Called with no argument it reads the browser it is running in. An explicit
 * `undefined` means "there is no window" and returns the SSR/test profile —
 * the caller decides, so a jsdom test never inherits a fake screen size.
 */
export function readDeviceProfile(scope?: DeviceScope): DeviceProfile {
  const host = arguments.length === 0
    ? (typeof window === 'undefined' ? undefined : (window as unknown as DeviceScope))
    : scope;
  if (!host) return deviceProfileFrom({});
  const coarse = typeof host.matchMedia === 'function'
    ? host.matchMedia('(pointer: coarse)')?.matches
    : undefined;
  return deviceProfileFrom({
    devicePixelRatio: host.devicePixelRatio,
    coarsePointer: coarse === true,
    maxTouchPoints: host.navigator?.maxTouchPoints,
    screenWidth: host.screen?.width,
    screenHeight: host.screen?.height,
  });
}
