// Chat-room slim profile — ONE place that decides decorative cost on phones.
//
// Owner (Pixel, iPhone, 2026-12-15): "Super jam super lag at the chat room.
// The back ground Sakura delay. The character voice delay. The response delay.
// The voice out delay. Etc." Follow-up: "I believe need a slim up."
//
// The VRM stage already has a phone budget in `render-budget.ts` (pixel ratio
// + MSAA). This module is the *decorative* half: sakura/particle RAF, Ken-Burns
// CSS transforms, and procedural underwater motion. Talk/listen/TTS paths are
// untouched — stripping concurrent paint work is what frees the main thread
// for voice and replies.
//
// Desktop stays byte-identical: mouse-driven profiles keep every effect.

import {
  isPhoneClass,
  readDeviceProfile,
  type DeviceProfile,
  type DeviceScope,
} from './render-budget';

export interface ChatRoomDecor {
  /** Particle canvas (`SceneFX`) — sakura petals, rain, snow, … */
  sceneFx: boolean;
  /** Slow CSS scale/translate on the backdrop image. */
  kenBurns: boolean;
  /** Procedural underwater canvas may animate (else one still frame). */
  underwaterAnimate: boolean;
}

export interface ChatRoomSlimOpts {
  /** `prefers-reduced-motion: reduce` — treat like phone slim. */
  reducedMotion?: boolean;
}

/** Phone-class (or reduced-motion) = strip decorative concurrent work. */
export function isChatRoomSlim(
  profile: DeviceProfile,
  opts: ChatRoomSlimOpts = {},
): boolean {
  return isPhoneClass(profile) || opts.reducedMotion === true;
}

/** Pure: which decorative layers may run for this device. */
export function chatRoomDecor(
  profile: DeviceProfile,
  opts: ChatRoomSlimOpts = {},
): ChatRoomDecor {
  if (isChatRoomSlim(profile, opts)) {
    return { sceneFx: false, kenBurns: false, underwaterAnimate: false };
  }
  return { sceneFx: true, kenBurns: true, underwaterAnimate: true };
}

/**
 * Live window → phone or desktop decor. Call with no `scope` argument to read
 * `window`; pass `undefined` explicitly for the SSR/test "no window" profile
 * (desktop decor — the phone path only engages after a real device profile).
 */
export function readChatRoomDecor(
  scope?: DeviceScope,
  opts: ChatRoomSlimOpts = {},
): ChatRoomDecor {
  const profile = arguments.length === 0
    ? readDeviceProfile()
    : readDeviceProfile(scope);
  return chatRoomDecor(profile, opts);
}
