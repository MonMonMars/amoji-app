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

/**
 * J-210 — rolling provisional captions while he is still speaking.
 *
 * The owner (iPhone Safari, 2026-12-23): 「the iphone can recognize my voice,
 * but super slow to display my voice caption, please show it immediately.」
 *
 * The old iPhone profile capped a whole utterance at ONE partial at 500 ms,
 * so after that single cut no more provisional words could paint until the
 * final Whisper RTT seconds later. The phone now emits a rolling schedule:
 * first cut at ~200 ms (audio already carries the 500 ms PCM preroll), then
 * one every 320 ms, capped at 12 per utterance. `lib/mic-stt-queue.ts` still
 * keeps at most ONE `/stt` partial in flight and coalesces newer cuts, so the
 * cadence is a paint opportunity, not a network flood.
 *
 * PC Chrome stays byte-identical: one partial at 500/700 ms (its own
 * Web Speech interim path is the live caption there).
 */
export type IphonePartialSchedule = {
  /** Speech must have lasted this long before the first partial cut. */
  minMs: number;
  /** Earliest spacing between partial cuts after the first. */
  everyMs: number;
  /** Hard cap per utterance so one long sentence cannot flood `/stt`. */
  maxPerSegment: number;
};

const DESKTOP_PARTIAL_SCHEDULE: IphonePartialSchedule = {
  minMs: 500,
  everyMs: 700,
  maxPerSegment: 1,
};

const IPHONE_PARTIAL_SCHEDULE: IphonePartialSchedule = {
  minMs: 200,
  everyMs: 320,
  maxPerSegment: 12,
};

export function iphonePartialSchedule(
  profile: DeviceProfile,
  opts: { appleTouch: boolean },
): IphonePartialSchedule {
  if (iphonePokeSpeedProfile(profile, opts).skipPartialStt) {
    return { minMs: 0, everyMs: 0, maxPerSegment: 0 };
  }
  if (!opts.appleTouch || !isPhoneClass(profile)) return { ...DESKTOP_PARTIAL_SCHEDULE };
  return { ...IPHONE_PARTIAL_SCHEDULE };
}

export function iphonePartialMaxPerSegment(
  profile: DeviceProfile,
  opts: { appleTouch: boolean },
): number {
  return iphonePartialSchedule(profile, opts).maxPerSegment;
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
