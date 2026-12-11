// THE idle-pose rail table — catalogue of situations + the shipped 27-chip order.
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
//   are seven new poses, and 10–25 were sixteen more.
// • 2026-12-06 (J-039) the owner asked for his OLD rail's 9 and 10 back:
//     "As I said before. I keep idle model button 9 and 10 on the left
//      previously. … Please give me back the previous 9 and 10"
//   Offered two readings, he chose "Relaxed standing + Settled — the old rail's
//   9 and 10". Because 9 is ShowOff, which he told us to keep, the two come
//   back at 10 `IdleRpmFStanding001` and 11 `IdleInnersceneSam`, and the J-031
//   chips that were 10–25 shift to 12–27. Nothing approved is removed, and
//   nothing he approved is renumbered away.
//   The order is committed in `lib/idle-rail-ship-set.ts` and emitted verbatim
//   — a table edit can no longer re-order or re-top-up the rail behind the
//   owner's back.
//
// Two layers live here on purpose:
//   • the first 27 rows are the shipped rail, in rail order;
//   • the rows after them are OFF-RAIL catalogue rows, kept only so a saved pin
//     or an owner 採用 of an old situation still resolves to a real pose
//     (`NEAREST_SITUATION`) and so the chip's localized copy is not orphaned.
//
// Every one of the 27 needs its own `purposeKey`. The rail's unicity guard is
// still the `purposeKey` set (Option 1 of the J-031 brief): 27 chips cannot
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
import {
  NORMAL_IDLE_RANKED_RAIL_NUMBERS,
  OWNER_HAPPY_IDLE_RAIL_NUMBER,
  OWNER_NORMAL_IDLE_DEFAULT_RAIL_NUMBER,
  OWNER_NORMAL_IDLE_THIRD_RAIL_NUMBER,
  OWNER_RELAXED_IDLE_RAIL_NUMBER,
  OWNER_UNDERSEA_IDLE_RAIL_NUMBER,
  idleRailClipIdAt,
  idleRailNumberFor,
} from './idle-rail-ship-set';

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
 * Rail order 1–27 (exactly `OWNER_IDLE_RAIL_CLIP_IDS`), then off-rail rows.
 *
 * 2026-12-05 (J-031): 1–7 replace the old calm/neutral poses (Attentive,
 * Breathe, Cheerful, Celebrate, Wave). The two the owner kept are 8 `lib_C158`
 * Street and 9 `lib_C159` ShowOff — do not move them.
 *
 * 2026-12-06 (J-039): 10 `IdleRpmFStanding001` (Relaxed standing) and
 * 11 `IdleInnersceneSam` (Settled) are restored from the old rail. They sit at
 * 10/11, not 9/10, only because 9 is ShowOff which he said to keep.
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
  // ── 10–11: the owner's OLD rail 9 and 10, restored 2026-12-06 (J-039) ─────
  // Existing `nameKey`/`purposeKey` and their existing en/yue/zh/ja copy are
  // reused — no new strings. They sit at 10/11 because 9 is ShowOff, kept.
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
  // ── 12–27: the J-031 chips that were 10–25, shifted up by two, none lost ──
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
  // The five poses the owner told us to delete from the rail. They stay in the
  // catalogue so a saved pin / 採用 still resolves to a real situation through
  // NEAREST_SITUATION, and so their localized copy is not orphaned. They are
  // NOT in `OWNER_IDLE_RAIL_CLIP_IDS`, so they never render as a chip.
  // (Relaxed standing and Settled left this block on 2026-12-06 — he asked for
  // them back; they are rail chips 10/11 above.)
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
] as const;

const BY_CLIP = new Map(IDLE_RAIL_POSES.map((p) => [p.clipId, p]));

/** Resolve a pinned clip id to its rail row (undefined → the pin is no longer offered). */
export function idleRailPoseFor(clipId: string | null | undefined): IdleRailPose | undefined {
  return clipId ? BY_CLIP.get(clipId) : undefined;
}

/**
 * Owner rule: the chat rail is exactly 27 chips.
 *
 * J-031 (2026-12-05) made it 25. J-039 (2026-12-06) restored the owner's old
 * rail 9 and 10 at 10 and 11 and shifted the rest up two, so MIN and MAX are
 * both 27.
 *
 * MIN is exact, not a floor: dropping a chip is the same failure as the old
 * top-up bug, so the resolver must never emit a shorter rail. MAX stays 27
 * because 27 is the committed list; the 28th number does not exist.
 */
export const IDLE_RAIL_MIN = 27;
export const IDLE_RAIL_MAX = 27;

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
  /** Owner-selected clip ids in committed order. Production = the shipped 27. */
  ownerClipIds: string[];
  substituted: IdleRailSubstitution[];
  /** Clip ids added from the table only to reach the 27-chip minimum. */
  toppedUp: string[];
  /** Clip ids dropped because the owner pick exceeded the 27-chip cap. */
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
 * Nearest situation for an owner clip this table no longer carries. The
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
 * Owner selection → ordered rail rows (exactly 27, one per distinct
 * `purposeKey`).
 *
 * Production (no argument): the rail is the committed 27-chip owner order in
 * `lib/idle-rail-ship-set.ts`, emitted verbatim. 8 and 9 are `lib_C158` and
 * `lib_C159`; 10 and 11 are the restored `IdleRpmFStanding001` /
 * `IdleInnersceneSam`. Top-up cannot run because the list already fills the cap.
 *
 * Injected (tests): the previous resolution is preserved — owner 採用 clips
 * first, then a nearest situation for a clip this table no longer carries, then
 * table rows in order until the 27-chip minimum (capped at 27).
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

// ─── Owner role assignment by rail number (2026-12-07) ──────────────────────
//
// Owner, verbatim:
//   "Keep idle pose 7, use it when she is happy.
//    Keep idle pose 10, normal idle pose. but this is the second choice since
//    the head move weird like a bird.
//    Keep idle 12, use this when flowing under the sea. Use this only at the
//    under sea background.
//    Keep 17, third choice of idle pose, same head like bird
//    Keep 19, super relax idle pose, shoulder down."
//
// The numbers are positions on THIS rail, so the roles resolve through the
// committed ship set rather than being copied as clip ids. If the ship set is
// re-ordered without updating the numbers the tests fail — silence is worse.
// No chip was added or removed to make room for a role: he said "keep".
//
// 2026-12-10 (J-095): he said "Please use the idle pose 10 for now."
// Rail 10 is now the NORMAL default (role `normal-default`), not a "second"
// choice; the number and clip are unchanged. Rail 26 stays ranked below it.

function committedRailClip(num: number, role: string): string {
  const clipId = idleRailClipIdAt(num);
  if (!clipId) {
    throw new Error(`idle rail ${num} (${role}) is not a position on the committed 27-chip rail`);
  }
  return clipId;
}

export const HAPPY_IDLE_CLIP_ID = committedRailClip(OWNER_HAPPY_IDLE_RAIL_NUMBER, 'happy');
export const UNDERSEA_IDLE_CLIP_ID = committedRailClip(OWNER_UNDERSEA_IDLE_RAIL_NUMBER, 'under-sea only');
export const RELAXED_IDLE_CLIP_ID = committedRailClip(OWNER_RELAXED_IDLE_RAIL_NUMBER, 'relaxed');

/**
 * Ranked NORMAL idle, resolved from `NORMAL_IDLE_RANKED_RAIL_NUMBERS`.
 * First = his rail 10 (`IdleRpmFStanding001`, the calm default he asked for on
 * 2026-12-10), then the previous default rail 26, then his rail 17. Exactly
 * three; no invented fourth.
 */
export const NORMAL_IDLE_RANKED_CLIP_IDS: readonly string[] =
  NORMAL_IDLE_RANKED_RAIL_NUMBERS
    .map((n) => idleRailClipIdAt(n))
    .filter((id): id is string => Boolean(id));

export type OwnerIdleRole =
  | 'happy'
  | 'normal-default'
  | 'under-sea-only'
  | 'normal-third'
  | 'relaxed';

export interface OwnerIdleRoleRow {
  /** The number printed on the left rail. */
  number: number;
  role: OwnerIdleRole;
  clipId: string;
}

/**
 * The owner's number → role table, asserted by
 * `tests/idle-owner-roles.test.ts`. Numbers are rail positions; changing the
 * rail order must update this table (and the constants above) or the guard
 * fails.
 */
export const OWNER_IDLE_ROLE_TABLE: readonly OwnerIdleRoleRow[] = [
  { number: OWNER_HAPPY_IDLE_RAIL_NUMBER, role: 'happy', clipId: HAPPY_IDLE_CLIP_ID },
  {
    number: OWNER_NORMAL_IDLE_DEFAULT_RAIL_NUMBER,
    role: 'normal-default',
    clipId: committedRailClip(OWNER_NORMAL_IDLE_DEFAULT_RAIL_NUMBER, 'normal default'),
  },
  { number: OWNER_UNDERSEA_IDLE_RAIL_NUMBER, role: 'under-sea-only', clipId: UNDERSEA_IDLE_CLIP_ID },
  {
    number: OWNER_NORMAL_IDLE_THIRD_RAIL_NUMBER,
    role: 'normal-third',
    clipId: committedRailClip(OWNER_NORMAL_IDLE_THIRD_RAIL_NUMBER, 'normal third'),
  },
  { number: OWNER_RELAXED_IDLE_RAIL_NUMBER, role: 'relaxed', clipId: RELAXED_IDLE_CLIP_ID },
] as const;

/**
 * Backgrounds that count as "under the sea" for rail 12.
 *
 * The catalogue has exactly one deep-sea scene: `abyss` (`bgAbyss` = 深海 /
 * "Abyss", bubble particles). `pool` / `infinity` / `lagoon` / `beach` are
 * surface water, so they do NOT qualify — the owner said "only at the under sea
 * background". If he means a different scene, change THIS list, nothing else.
 */
export const UNDERSEA_BACKGROUND_IDS: readonly string[] = ['abyss'] as const;

export function isUnderseaBackground(backgroundId: string | null | undefined): boolean {
  if (!backgroundId) return false;
  return UNDERSEA_BACKGROUND_IDS.includes(backgroundId);
}

/** A role clip is only selectable when it is a real, playable VRMA row. */
function playableRoleClip(clipId: string | null | undefined): string | null {
  if (!clipId) return null;
  const lib = idleByClipId(clipId);
  if (!lib || lib.retired || !lib.playable || !lib.vrmaUrl) return null;
  return clipId;
}

/**
 * First playable warm-up, in the owner's ranked order. `ranked` is injectable
 * so one edited entry (or one test list) is provably enough to change the pick.
 */
export function pickRankedNormalIdle(
  ranked: readonly string[] = NORMAL_IDLE_RANKED_CLIP_IDS,
): string | null {
  for (const clipId of ranked) {
    const ok = playableRoleClip(clipId);
    if (ok) return ok;
  }
  return null;
}

/** Rail 7 — her happy idle. */
export function pickHappyIdle(): string | null {
  return playableRoleClip(HAPPY_IDLE_CLIP_ID);
}

/** Rail 12 — only ever returned behind the under-sea background gate. */
export function pickUnderseaIdle(): string | null {
  return playableRoleClip(UNDERSEA_IDLE_CLIP_ID);
}

/** Rail 19 — the settled / relaxed ambient tail. */
export function pickRelaxedIdle(): string | null {
  return playableRoleClip(RELAXED_IDLE_CLIP_ID);
}

export { idleRailNumberFor };
