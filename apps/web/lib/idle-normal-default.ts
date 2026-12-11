// One-time move of the NORMAL idle default to the owner's rail 10 (J-095).
//
// Owner 2026-12-10, verbatim:
//   "Please use the idle pose 10 for now. The existing idle pose move too much
//    and very annoying"
//
// Changing the ranked list is not enough on a returning device: a stored
// per-character pin (`amoji.idlePick.v6`) or a stored pose preview
// (`amoji.posePreview.v1`) pointing at the OLD default (rail 26,
// `IdleQuaterniusHuman`) outranks the ranking and would keep showing it — the
// owner would see no change at all. This module drops ONLY entries equal to
// that old default, exactly once, then writes a marker so a deliberate later
// re-pin of rail 26 is never touched again.
//
// It is deliberately narrow:
//   • no other pin / preview is modified;
//   • the rail still offers rail 26, and the ranked list still falls through
//     to it when rail 10 cannot play;
//   • if the ranking is ever reverted so rail 26 is first again, the move is a
//     no-op (it would otherwise erase pins that match the current default).

import { clearIdlePinsForClip } from './idle-pick';
import { NORMAL_IDLE_RANKED_CLIP_IDS } from './idle-rail-poses';
import { clearPosePreviewsForClip } from './pose-picker';

/** The clip that was the normal default before J-095 (owner rail 26). */
export const PREVIOUS_NORMAL_IDLE_CLIP_ID = 'IdleQuaterniusHuman';

/** Marker: the one-time move has run on this device. */
export const IDLE_NORMAL_DEFAULT_MOVE_KEY = 'amoji.idleNormalDefault.v1';

/**
 * Run the normal-default move at most once per device. Returns true when this
 * call performed the move (the marker was absent); false when it was already
 * done, when the ranking still points at the old default, or when storage is
 * unavailable (private mode — a no-op, not a failure).
 */
export function applyIdleNormalDefaultMove(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    if (NORMAL_IDLE_RANKED_CLIP_IDS[0] === PREVIOUS_NORMAL_IDLE_CLIP_ID) return false;
    if (localStorage.getItem(IDLE_NORMAL_DEFAULT_MOVE_KEY) === '1') return false;
    clearIdlePinsForClip(PREVIOUS_NORMAL_IDLE_CLIP_ID);
    clearPosePreviewsForClip(PREVIOUS_NORMAL_IDLE_CLIP_ID);
    localStorage.setItem(IDLE_NORMAL_DEFAULT_MOVE_KEY, '1');
    return true;
  } catch {
    return false;
  }
}
