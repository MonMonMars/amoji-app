// THE idle-pose rail table — single source of truth (owner 2026-12-01).
//
// Owner: "only 9 to 12 idle pose can use, but each of the idle pose has
// different purpose or different situation idle" and later "can delete others,
// keep 9 to 12 idle pose at chat room".
//
// The chat room's LEFT rail used to be assembled from two places (the owner
// 採用 `idleClipIds` list plus `SHAPEWELD_IDLE_CLIP_IDS`) and rendered 13 chips.
// Three of those were duplicates of another row's *situation*:
//   • IdleMixamoStanding (C15) — a second neutral stand next to IdleMixamoIdle
//   • lib_C164 ShapeweldIdle — a calm idle, same situation as C14/C16
//   • lib_C165 ShapeweldHappyIdle — a happy idle, same situation as C18
// They were deleted from the rail (not hidden) and their labels were removed
// from `lib/prefs.ts`. This module is now the ONLY list the rail reads, so a
// chip and its pose cannot drift apart.
//
// Every row must earn its place by SITUATION, not by having a different name.
// Two poses whose only difference is a few degrees of the same attitude are the
// same pose for the owner; that is why the three duplicates above are gone.
//
// `face` is the 2D companion's expression for the same situation. Pixel and
// Mira have no body to pose, so a pinned pose would otherwise be a dead chip on
// those characters — this keeps every chip's purpose visible on a 2D face too.
//
// NOTE: `packages/vrm-renderer/src/idle-poses.ts` (IDLE_POSES) is a SEPARATE
// layer — subtle procedural offsets blended under auto rotation. It is never
// listed as a numbered chip and is deliberately untouched here (see
// docs/idle-library-numbers.md).

import type { ExpressionState } from './robot-face';
import type { StrKey } from './prefs';

export interface IdleRailPose {
  /** Stable clip id — the pin, the VRMA and the library row all use this. */
  clipId: string;
  /** Why she is standing like this (localized name). */
  nameKey: StrKey;
  /** The situation this pose is for (localized phrase). */
  purposeKey: StrKey;
  /** 2D-face attitude for the same situation (robot-face / soft-face table). */
  face: ExpressionState;
}

/**
 * 10 poses, 10 situations. Order is the rail's number order and follows the
 * C-code sort the room has always used (Mixamo C14/C16/C18, Shapeweld
 * C156–C160, then the L-coded owner clips).
 */
export const IDLE_RAIL_POSES: readonly IdleRailPose[] = [
  {
    clipId: 'IdleMixamoIdle',
    nameKey: 'idlePoseAttentive',
    purposeKey: 'idlePurposeAttentive',
    face: 'pride',
  },
  {
    clipId: 'IdleMixamoBreathing',
    nameKey: 'idlePoseBreathe',
    purposeKey: 'idlePurposeBreathe',
    face: 'relief',
  },
  {
    clipId: 'IdleMixamoHappy',
    nameKey: 'idlePoseCheerful',
    purposeKey: 'idlePurposeCheerful',
    face: 'joy',
  },
  {
    clipId: 'lib_C156',
    nameKey: 'idlePoseCelebrate',
    purposeKey: 'idlePurposeCelebrate',
    face: 'excitement',
  },
  {
    clipId: 'lib_C157',
    nameKey: 'idlePoseWave',
    purposeKey: 'idlePurposeWave',
    face: 'love',
  },
  {
    clipId: 'lib_C158',
    nameKey: 'idlePoseStreet',
    purposeKey: 'idlePurposeStreet',
    face: 'contempt',
  },
  {
    clipId: 'lib_C159',
    nameKey: 'idlePoseShowOff',
    purposeKey: 'idlePurposeShowOff',
    face: 'surprise',
  },
  {
    clipId: 'lib_C160',
    nameKey: 'idlePoseBashful',
    purposeKey: 'idlePurposeBashful',
    face: 'embarrassment',
  },
  {
    clipId: 'IdleRpmFStanding001',
    nameKey: 'idlePoseRelaxed',
    purposeKey: 'idlePurposeRelaxed',
    face: 'relief',
  },
  {
    clipId: 'IdleInnersceneSam',
    nameKey: 'idlePoseSettled',
    purposeKey: 'idlePurposeSettled',
    face: 'contentment',
  },
] as const;

const BY_CLIP = new Map(IDLE_RAIL_POSES.map((p) => [p.clipId, p]));

/** Resolve a pinned clip id to its rail row (undefined → the pin is no longer offered). */
export function idleRailPoseFor(clipId: string | null | undefined): IdleRailPose | undefined {
  return clipId ? BY_CLIP.get(clipId) : undefined;
}

/**
 * Clips documented as driving an arm into the torso (`IdleSassy`,
 * `IdleChinHand`, `IdleHug` — see public/models/anims/IDLE_NUMBERED_MAP.md).
 * No rail row may be one of these; the test asserts the intersection is empty.
 */
export const ARMS_INTO_TORSO_CLIP_IDS: readonly string[] = [
  'IdleSassy',
  'IdleChinHand',
  'IdleHug',
] as const;
