// THE idle-pose rail table — catalogue of situations + the shipped 25-chip order.
//
// History:
// • 2026-12-01 the rail was rebuilt as an owner-driven 9–12 chip resolution
//   (採用 clips + curated rail toggles, topped up from this table by situation).
// • 2026-12-05 (J-031) the owner replaced that rule:
//     "In the chat room. Only keep 8 and 9 the idle pose on the left side. And
//      delete and replace 1 to 7 to another poses."
//     "Keep the existing 8 and 9 as it is. The new added number will add on from
//      9. Please add another 15 new number and new poses. Which is from 10 to 25.
//      At the chat room left."
//   So chips 8/9 are pinned to `lib_C158` (Street) / `lib_C159` (ShowOff), 1–7
//   are seven new poses, and 10–25 are sixteen more. The order is committed in
//   `lib/idle-rail-ship-set.ts` and emitted verbatim — a table edit can no
//   longer re-order or re-top-up the rail behind the owner's back.
//
// Two layers live here on purpose:
//   • the first 25 rows are the shipped rail, in rail order;
//   • the rows after them are OFF-RAIL catalogue rows, kept only so a saved pin
//     or an owner 採用 of an old situation still resolves to a real pose
//     (`NEAREST_SITUATION`) and so the chip's localized copy is not orphaned.
//
// Every one of the 25 needs its own `purposeKey`. The rail's unicity guard is
// still the `purposeKey` set (Option 1 of the J-031 brief): 25 chips cannot
// share ten situations, so each chip earns its own. Do NOT give two rail rows
// the same `purposeKey` — the resolver would silently collapse them.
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
import { OWNER_IDLE_RAIL_CLIP_IDS } from './idle-rail-ship-set';

export interface IdleRailPose {
  /** Stable clip id — the pin, the VRMA and the library row all use this. */
  clipId: string;
  /** Why she is standing like this (localized name). */
  nameKey: StrKey;
  /** The situation this pose is for (localized phrase). Unique per rail row. */
  purposeKey: StrKey;
  /** 2D-face attitude for the same situation (robot-face / soft-face table). */
  face: ExpressionState;
}

/**
 * Rail order 1–25 (exactly `OWNER_IDLE_RAIL_CLIP_IDS`), then off-rail rows.
 *
 * 2026-12-05: 1–7 replace the old calm/neutral poses (Settled, Relaxed,
 * Attentive, Breathe, Cheerful, Celebrate, Wave). The two the owner kept are
 * 8 `lib_C158` Street and 9 `lib_C159` ShowOff — do not move them.
 */
export const IDLE_RAIL_POSES: readonly IdleRailPose[] = [
  // ── 1–7: replacements (all visibly expressive, none is a calm stand) ──────
  {
    clipId: 'lib_C113',
    nameKey: 'idlePoseHipHop',
    purposeKey: 'idlePurposeHipHop',
    face: 'excitement',
  },
  {
    clipId: 'lib_C114',
    nameKey: 'idlePoseDanceParty',
    purposeKey: 'idlePurposeDanceParty',
    face: 'joy',
  },
  {
    clipId: 'lib_C111',
    nameKey: 'idlePoseRobotDance',
    purposeKey: 'idlePurposeRobotDance',
    face: 'excitement',
  },
  {
    clipId: 'ThumbsUp',
    nameKey: 'idlePoseThumbsUp',
    purposeKey: 'idlePurposeThumbsUp',
    face: 'pride',
  },
  {
    clipId: 'Cheer',
    nameKey: 'idlePoseBigCheer',
    purposeKey: 'idlePurposeBigCheer',
    face: 'joy',
  },
  {
    clipId: 'YesCheer',
    nameKey: 'idlePoseHurray',
    purposeKey: 'idlePurposeHurray',
    face: 'excitement',
  },
  {
    clipId: 'TaDa',
    nameKey: 'idlePoseTaDa',
    purposeKey: 'idlePurposeTaDa',
    face: 'excitement',
  },
  // ── 8–9: the two the owner kept, pinned ───────────────────────────────────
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
  // ── 10–25: sixteen further distinct poses ─────────────────────────────────
  {
    clipId: 'lib_C120',
    nameKey: 'idlePoseKata',
    purposeKey: 'idlePurposeKata',
    face: 'pride',
  },
  {
    clipId: 'lib_C121',
    nameKey: 'idlePoseTaiChi',
    purposeKey: 'idlePurposeTaiChi',
    face: 'contentment',
  },
  {
    clipId: 'lib_C122',
    nameKey: 'idlePoseDrawSword',
    purposeKey: 'idlePurposeDrawSword',
    face: 'pride',
  },
  {
    clipId: 'lib_C123',
    nameKey: 'idlePoseSwordTaunt',
    purposeKey: 'idlePurposeSwordTaunt',
    face: 'contempt',
  },
  {
    clipId: 'lib_C146',
    nameKey: 'idlePosePunchJab',
    purposeKey: 'idlePurposePunchJab',
    face: 'anger',
  },
  {
    clipId: 'StompAngry',
    nameKey: 'idlePoseAngryStomp',
    purposeKey: 'idlePurposeAngryStomp',
    face: 'anger',
  },
  {
    clipId: 'PlayPunch',
    nameKey: 'idlePosePlayPunch',
    purposeKey: 'idlePurposePlayPunch',
    face: 'joy',
  },
  {
    clipId: 'Bow',
    nameKey: 'idlePoseBow',
    purposeKey: 'idlePurposeBow',
    face: 'contentment',
  },
  {
    clipId: 'lib_C112',
    nameKey: 'idlePoseGentleSway',
    purposeKey: 'idlePurposeGentleSway',
    face: 'love',
  },
  {
    clipId: 'lib_C25',
    nameKey: 'idlePoseBored',
    purposeKey: 'idlePurposeBored',
    face: 'boredom',
  },
  {
    clipId: 'Thinking',
    nameKey: 'idlePoseThinking',
    purposeKey: 'idlePurposeThinking',
    face: 'thinking',
  },
  {
    clipId: 'lib_C42',
    nameKey: 'idlePoseGlanceAround',
    purposeKey: 'idlePurposeGlanceAround',
    face: 'confusion',
  },
  {
    clipId: 'Relax',
    nameKey: 'idlePoseStretchOut',
    purposeKey: 'idlePurposeStretchOut',
    face: 'relief',
  },
  {
    clipId: 'IdleMixamoArmStretch',
    nameKey: 'idlePoseArmStretch',
    purposeKey: 'idlePurposeArmStretch',
    face: 'relief',
  },
  {
    clipId: 'IdleQuaterniusHuman',
    nameKey: 'idlePoseEasyStand',
    purposeKey: 'idlePurposeEasyStand',
    face: 'contentment',
  },
  {
    clipId: 'lib_C04',
    nameKey: 'idlePoseSimpleStand',
    purposeKey: 'idlePurposeSimpleStand',
    face: 'neutral',
  },

  // ── OFF-RAIL catalogue only ───────────────────────────────────────────────
  // The seven poses the owner told us to delete from the rail. They stay in the
  // catalogue so a saved pin / 採用 still resolves to a real situation through
  // NEAREST_SITUATION, and so their localized copy is not orphaned. They are
  // NOT in `OWNER_IDLE_RAIL_CLIP_IDS`, so they never render as a chip.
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
 * Owner rule (2026-12-05, J-031): the chat rail is exactly 25 chips.
 *
 * MIN is 25, not 9: dropping a chip is the same failure as the old top-up bug,
 * so the resolver must never emit a shorter rail. MAX stays 25 because the
 * owner named "10 to 25" — the 26th number does not exist.
 */
export const IDLE_RAIL_MIN = 25;
export const IDLE_RAIL_MAX = 25;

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
  /** Owner-selected clip ids in committed order. Production = the shipped 25. */
  ownerClipIds: string[];
  substituted: IdleRailSubstitution[];
  /** Clip ids added from the table only to reach the 25-chip minimum. */
  toppedUp: string[];
  /** Clip ids dropped because the owner pick exceeded the 25-chip cap. */
  dropped: string[];
  /** Owner clip ids that no longer exist in the repo. */
  missingClipIds: string[];
}

export interface IdleRailSelectionInput {
  /**
   * Injection point for tests. Omitting the whole input uses the committed
   * owner order (`OWNER_IDLE_RAIL_CLIP_IDS`); passing an object keeps the old
   * 採用-list + rail-toggle resolution so a guard can inject one clip.
   */
  ownerClipIds?: readonly string[];
  /** Injection point for tests; defaults to `ownerIdleRailNums()` when injected. */
  ownerRailNums?: readonly number[];
}

/**
 * Nearest situation for an owner clip this table no longer carries. The seven
 * off-rail rows are kept for exactly this: an owner pick of `IdleMixamoStanding`
 * or `IdleNeutral` keeps the situation he asked for instead of turning into a
 * dead chip when an injected resolution runs.
 */
const NEAREST_SITUATION: Record<string, string> = {
  IdleMixamoStanding: 'IdleMixamoIdle',
  IdleNeutral: 'IdleMixamoIdle',
  StandardIdle: 'IdleMixamoIdle',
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
 * Owner selection → ordered rail rows (exactly 25, one per distinct
 * `purposeKey`).
 *
 * Production (no argument): the rail is the committed 25-chip owner order in
 * `lib/idle-rail-ship-set.ts`, emitted verbatim. 8 and 9 are `lib_C158` and
 * `lib_C159`. Top-up cannot run because the list already fills the cap.
 *
 * Injected (tests): the previous resolution is preserved — owner 採用 clips
 * first, then a nearest situation for a clip this table no longer carries, then
 * table rows in order until the 25-chip minimum (capped at 25).
 */
export function resolveIdleRail(input?: IdleRailSelectionInput): IdleRailResolution {
  const injected = input !== undefined;
  const adopted = [
    ...(input?.ownerClipIds ?? (injected ? ownerIdleClipIds() : OWNER_IDLE_RAIL_CLIP_IDS)),
  ];
  // Production uses the committed order; rail toggles only apply to the legacy
  // injected path (a rail toggle must not append chips past the owner's order).
  const railNums = [...(input?.ownerRailNums ?? (injected ? ownerIdleRailNums() : []))];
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
