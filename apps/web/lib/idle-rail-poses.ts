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
// from `lib/prefs.ts`. This table is the catalog of distinct SITUATIONS the
// rail can offer, and it owns each row's name + purpose + 2D-face attitude.
//
// 2026-12-01 follow-up (owner: "the left buttons are the idle pose, I think I
// have already tell you my selection, and asked you to reflesh them"): a fixed
// table alone is a regression, because it threw away the committed owner pick.
// `resolveIdleRail()` now builds the rendered rail from
// `ownerIdleClipIds()` + enabled `ownerIdleRailNums()`, using this table for
// the situation/face it can supply. It dedupes by `purposeKey`, substitutes a
// nearest situation for an owner clip this table no longer carries, and tops
// up from the table (in table order) only until the 9-chip minimum is met. The
// rendered rail is therefore owner-driven, never just `IDLE_RAIL_POSES`.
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
import { idleByClipId } from './idle-library';
import { curatedRailByNum } from './idle-curated-rail';
import { ownerIdleClipIds, ownerIdleRailNums } from './idle-owner-pick';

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

/** Owner rule: the chat rail must always offer 9–12 poses. */
export const IDLE_RAIL_MIN = 9;
export const IDLE_RAIL_MAX = 12;

export type IdleRailSource = 'owner' | 'top-up' | 'substitute';

export interface IdleRailEntry {
  pose: IdleRailPose;
  /** Why this chip is on the rail. */
  source: IdleRailSource;
  /** The owner clip id this row stands in for (substitute rows only). */
  forClipId?: string;
}

export interface IdleRailSubstitution {
  from: string;
  to: string;
  reason: string;
}

export interface IdleRailResolution {
  entries: IdleRailEntry[];
  poses: IdleRailPose[];
  /** Owner-selected clip ids in committed order (採用 clips + enabled rail toggles). */
  ownerClipIds: string[];
  substituted: IdleRailSubstitution[];
  /** Clip ids added from the table only to reach the 9-chip minimum. */
  toppedUp: string[];
  /** Clip ids dropped because the owner pick exceeded the 12-chip cap. */
  dropped: string[];
  /** Owner clip ids that no longer exist in the repo. */
  missingClipIds: string[];
}

export interface IdleRailSelectionInput {
  /** Injection point for tests; defaults to `ownerIdleClipIds()`. */
  ownerClipIds?: readonly string[];
  /** Injection point for tests; defaults to `ownerIdleRailNums()`. */
  ownerRailNums?: readonly number[];
}

/**
 * Nearest situation for an owner clip this table no longer carries. The table
 * deliberately dropped duplicate situations (C15 standing is a second neutral
 * stand; IdleNeutral is another calm stand), so an owner pick of one of those
 * keeps the situation he asked for instead of turning into a dead chip.
 */
const NEAREST_SITUATION: Record<string, string> = {
  IdleMixamoStanding: 'IdleMixamoIdle',
  IdleNeutral: 'IdleMixamoIdle',
  StandardIdle: 'IdleMixamoIdle',
  IdleQuaterniusHuman: 'IdleMixamoIdle',
  IdleBreathCalm: 'IdleMixamoBreathing',
};

function dedupe(ids: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/** Playable library row — an unplayable pose must not become a dead chip. */
function poseUsable(pose: IdleRailPose): boolean {
  const lib = idleByClipId(pose.clipId);
  return Boolean(lib && !lib.retired && lib.playable && lib.vrmaUrl);
}

function nearestPoseFor(clipId: string): IdleRailPose | undefined {
  const alias = NEAREST_SITUATION[clipId];
  const pose = alias ? idleRailPoseFor(alias) : undefined;
  return pose && poseUsable(pose) ? pose : undefined;
}

/**
 * Owner selection → ordered rail rows (9–12, one per distinct `purposeKey`).
 *
 * `ownerIdleClipIds()` is the owner 採用 list; `ownerIdleRailNums()` are the
 * curated rail toggles he turned ON. Both are read through the existing
 * helpers, so this module cannot re-derive a different rule. A rail toggle is
 * resolved to its clip id through `curatedRailByNum()`.
 *
 * The table is the catalog of situations, not the rail itself: owner picks are
 * emitted first, then a nearest situation substitutes a clip the table dropped,
 * then (only if still under 9) table rows top the rail up in table order.
 */
export function resolveIdleRail(input?: IdleRailSelectionInput): IdleRailResolution {
  const adopted = [...(input?.ownerClipIds ?? ownerIdleClipIds())];
  const railNums = [...(input?.ownerRailNums ?? ownerIdleRailNums())];
  const fromRails = railNums
    .map((n) => curatedRailByNum(n)?.clipId)
    .filter((id): id is string => Boolean(id));
  const ownerClipIds = dedupe([...adopted, ...fromRails]);

  const entries: IdleRailEntry[] = [];
  const usedPurpose = new Set<StrKey>();
  const substituted: IdleRailSubstitution[] = [];
  const missingClipIds: string[] = [];

  const add = (pose: IdleRailPose, source: IdleRailSource, forClipId?: string): boolean => {
    if (!poseUsable(pose)) return false;
    if (usedPurpose.has(pose.purposeKey)) return false;
    usedPurpose.add(pose.purposeKey);
    entries.push({ pose, source, forClipId });
    return true;
  };

  for (const clipId of ownerClipIds) {
    const direct = idleRailPoseFor(clipId);
    if (direct && poseUsable(direct)) {
      add(direct, 'owner');
      continue;
    }

    const lib = idleByClipId(clipId);
    const exists = Boolean(lib && !lib.retired);
    const nearest = nearestPoseFor(clipId)
      ?? IDLE_RAIL_POSES.find((p) => poseUsable(p) && !usedPurpose.has(p.purposeKey));

    if (!exists) missingClipIds.push(clipId);
    if (!nearest) continue;

    // Only record a substitution that actually lands on the rail. When the
    // nearest situation is already represented (e.g. IdleMixamoStanding /
    // IdleNeutral both fold into the IdleMixamoIdle chip), the owner's situation
    // is already on the rail and nothing was substituted.
    if (!add(nearest, 'substitute', clipId)) continue;
    substituted.push({
      from: clipId,
      to: nearest.clipId,
      reason: exists
        ? 'not a distinct rail situation (duplicate removed from the table)'
        : 'clip id no longer exists in the repo',
    });
  }

  const toppedUp: string[] = [];
  if (entries.length < IDLE_RAIL_MIN) {
    for (const pose of IDLE_RAIL_POSES) {
      if (entries.length >= IDLE_RAIL_MIN) break;
      if (usedPurpose.has(pose.purposeKey)) continue;
      if (add(pose, 'top-up')) toppedUp.push(pose.clipId);
    }
  }

  const dropped: string[] = [];
  if (entries.length > IDLE_RAIL_MAX) {
    for (const entry of entries.slice(IDLE_RAIL_MAX)) dropped.push(entry.pose.clipId);
    entries.length = IDLE_RAIL_MAX;
  }

  return {
    entries,
    poses: entries.map((e) => e.pose),
    ownerClipIds,
    substituted,
    toppedUp,
    dropped,
    missingClipIds,
  };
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
