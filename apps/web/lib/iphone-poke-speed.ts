/**
 * J-187 — iPhone poke/movement must answer in the tap turn.
 *
 * PC Chrome stays the reference: 250 ms status, living orb, diary writes,
 * one Whisper partial. iPhone Safari keeps the same STT caption path
 * (J-182 onset) and only drops main-thread work that jams the tap.
 */
import { isAppleTouchDevice } from './apple-touch';
import { isPhoneClass, readDeviceProfile, type DeviceProfile } from './render-budget';

export type IphonePokeSpeedProfile = {
  skipPartialStt: boolean;
  pauseDiaryWrite: boolean;
  orbStillFrame: boolean;
  statusTickMs: number;
  /** J-194: pointerdown provisional recoil + no mesh raycast (see poke-fast-path.ts). */
  fastPokeTap: boolean;
};

const DESKTOP: IphonePokeSpeedProfile = {
  skipPartialStt: false,
  pauseDiaryWrite: false,
  orbStillFrame: false,
  statusTickMs: 250,
  fastPokeTap: false,
};

export function iphonePokeSpeedProfile(
  profile: DeviceProfile,
  opts: { appleTouch: boolean },
): IphonePokeSpeedProfile {
  if (!opts.appleTouch || !isPhoneClass(profile)) return DESKTOP;
  return {
    // Keep the J-182 first Whisper partial so iPhone captions still onset.
    // Slim only diary / orb RAF / status tick; do not drop STT partials.
    skipPartialStt: false,
    pauseDiaryWrite: true,
    orbStillFrame: true,
    statusTickMs: 1000,
    fastPokeTap: true,
  };
}

function liveProfile(): IphonePokeSpeedProfile {
  return iphonePokeSpeedProfile(readDeviceProfile(), {
    appleTouch: isAppleTouchDevice(),
  });
}

export function iphonePartialMaxPerSegment(
  profile: DeviceProfile,
  opts: { appleTouch: boolean },
): number {
  return iphonePokeSpeedProfile(profile, opts).skipPartialStt ? 0 : 1;
}

export function iphoneStatusTickMs(
  profile: DeviceProfile,
  opts: { appleTouch: boolean },
): number {
  return iphonePokeSpeedProfile(profile, opts).statusTickMs;
}

export function liveIphonePokeSpeed(): IphonePokeSpeedProfile {
  return liveProfile();
}

/**
 * ChatPanel bookkeeping must not steal the tap turn. The canvas already
 * armed poke recoil in the pointer handler; one animation frame paints that
 * motion before React reconciles the chat panel.
 */
export function deferChatBookkeeping(fn: () => void): void {
  // PC already answers in the tap turn. Only iPhone Safari waits one frame so
  // canvas recoil paints before ChatPanel reconciles.
  if (!liveIphonePokeSpeed().pauseDiaryWrite || typeof requestAnimationFrame !== 'function') {
    fn();
    return;
  }
  requestAnimationFrame(() => {
    setTimeout(fn, 0);
  });
}
