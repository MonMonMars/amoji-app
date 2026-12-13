// Pose preview for the chat room (owner J-025, 2026-12-05).
//
// Owner, verbatim: "Put pose button at the chat room and let me see how the
// work in my model first".
//
// WHAT THIS IS — AND IS NOT
// The nine poses the owner picked are already in the idle/dance library and
// playable, but judging one required committing it to the curated rail. This
// module powers a PREVIEW surface: pick a clip, see it on the character who is
// already on stage. It deliberately does NOT decide which poses belong on a
// rail — that decision is the owner's, after previewing, and is explicitly
// deferred in docs/OWNER_JOB_LEDGER.md (J-025). Nothing here reads or writes
// the rail, its order, or `amoji.idlePick.v6`; the preview is a separate pin
// (`amoji.posePreview.v1`) and the existing idle pin still works underneath.
//
// REUSE, NOT A SECOND PATH
// Every option comes from `playableIdles()` — the same list `CompanionCanvas`
// loads into its mixer and the same list the idle rail draws from. Applying a
// preview is the existing `idleClip` prop → `playNamedIdle()` → `playClipAsIdle()`
// path, so hips/legs/feet keep the decisions in lib/vrm/plant-feet.ts:
//   • `clipFreesFeet()` (locomotion / dance / martial) lets the mixer own the legs
//   • otherwise the clip is planted so her soles cannot hover
// `freesFeet` on each row is that exact function, not a copy of the lists.
//
// HONEST GROUPS
// C121 is a Rokoko TAI CHI martial form, not a dance (`isMartialFlowClip`); it
// is the sixth of the owner's nine and it is tagged as a martial form, never
// filed under the dance heading. `clipDrivesDanceLegs()` decides "dance".

import { idleByClipId, playableIdles } from './idle-library';
import { isDeletedIdleRailClip } from './idle-rail-prune';
import { isHonorableIdleClip } from './idle-owner-migrate';
import { isRetiredIdleClip } from './idle-retired';
import { clipDrivesDanceLegs, clipFreesFeet, isMartialFlowClip } from './vrm/plant-feet';
import type { StrKey } from './prefs';

/** Per-character preview pin. Separate from `amoji.idlePick.v6` on purpose. */
export const POSE_PREVIEW_KEY = 'amoji.posePreview.v1';

/**
 * The nine clips the owner asked to see first (J-004 / J-025), in the order he
 * listed them. `C125` and UAL1 `Dance_Loop` ship as `lib_C197` / `lib_C198`
 * because the gallery codes were already used by the app's 3dchat clips.
 */
export const OWNER_POSE_PICK_IDS = [
  'lib_C112', // Rokoko GentleSway
  'lib_C113', // Rokoko DancingMedium
  'lib_C114', // Rokoko DancingParty
  'lib_C118', // Rokoko ClubDancer01
  'lib_C119', // Rokoko ClubDancer02
  'lib_C121', // Rokoko ThaiChiTake — MARTIAL FORM, not a dance
  'lib_C197', // Rokoko ClubDancer04Back (gallery C125)
  'lib_C198', // UAL1 Dance_Loop (gallery C03)
  'lib_C165', // Shapeweld HappyIdle
] as const;

const OWNER_SET = new Set<string>(OWNER_POSE_PICK_IDS);

/** How a clip actually moves — drives the honest row tag and the group. */
export type PoseKind = 'dance' | 'martial' | 'pose';

export interface PosePickerRow {
  clipId: string;
  /** Prominent text: C112, or L179 when the library row has no C-code. */
  label: string;
  cId: string | null;
  name: string;
  libNum: number;
  kind: PoseKind;
  /**
   * From `clipFreesFeet()`: true → the mixer owns hips/legs (dance/martial/
   * locomotion). False → plant-feet pins the clip so the soles stay down.
   */
  freesFeet: boolean;
  ownerPick: boolean;
}

export type PoseGroupId = 'owner' | 'dance' | 'martial' | 'other';

export interface PosePickerGroup {
  id: PoseGroupId;
  labelKey: StrKey;
  rows: PosePickerRow[];
}

function kindFor(clipId: string): PoseKind {
  if (isMartialFlowClip(clipId)) return 'martial';
  if (clipDrivesDanceLegs(clipId)) return 'dance';
  return 'pose';
}

function toRow(clipId: string): PosePickerRow | null {
  if (isRetiredIdleClip(clipId) || !isHonorableIdleClip(clipId)) return null;
  const lib = idleByClipId(clipId);
  if (!lib || lib.retired || !lib.playable || !lib.vrmaUrl) return null;
  return {
    clipId,
    label: lib.cId ?? `L${lib.num}`,
    cId: lib.cId,
    name: lib.name,
    libNum: lib.num,
    kind: kindFor(clipId),
    freesFeet: clipFreesFeet(clipId),
    ownerPick: OWNER_SET.has(clipId),
  };
}

function cSortValue(row: PosePickerRow): number {
  if (row.cId) {
    const n = Number.parseInt(row.cId.replace(/^C/, ''), 10);
    if (Number.isFinite(n)) return n;
  }
  return 10_000 + row.libNum;
}

/**
 * Every previewable clip: exactly the playable library the stage can load.
 * A clip missing here could not be applied, so it must not be offered.
 */
export function posePickerOptions(): PosePickerRow[] {
  const seen = new Set<string>();
  const out: PosePickerRow[] = [];
  for (const entry of playableIdles()) {
    if (seen.has(entry.clipId)) continue;
    const row = toRow(entry.clipId);
    if (!row) continue;
    seen.add(entry.clipId);
    out.push(row);
  }
  return out;
}

/**
 * The picker, in discovery order:
 *   1. the owner's nine — first, in his order, each tagged by real type
 *   2. dances      (clipDrivesDanceLegs, never a martial form)
 *   3. martial     (isMartialFlowClip — kata / tai chi)
 *   4. everything else (standing idles, poses, locomotion, reactions)
 * Empty groups are omitted. Owner-picked rows are not duplicated in groups 2–4.
 *
 * J-131 (2026-12-13): this is the CANONICAL, unfiltered order — `rail-numbering`
 * numbers the library over it, so the `P` numbers never move. UI surfaces must
 * use `visiblePosePickerGroups()` below, which drops the rail clips the owner
 * deleted.
 */
export function posePickerGroups(): PosePickerGroup[] {
  return groupsFor(posePickerOptions());
}

function groupsFor(options: PosePickerRow[]): PosePickerGroup[] {
  const ownerIds = new Set<string>(OWNER_POSE_PICK_IDS);
  const byId = new Map(options.map((row) => [row.clipId, row]));

  const owner: PosePickerRow[] = [];
  for (const clipId of OWNER_POSE_PICK_IDS) {
    const row = byId.get(clipId);
    if (row) owner.push(row);
  }

  const rest = options
    .filter((row) => !ownerIds.has(row.clipId))
    .sort((a, b) => cSortValue(a) - cSortValue(b));
  const dance = rest.filter((row) => row.kind === 'dance');
  const martial = rest.filter((row) => row.kind === 'martial');
  const other = rest.filter((row) => row.kind === 'pose');

  const groups: PosePickerGroup[] = [
    { id: 'owner', labelKey: 'posePickerGroupOwner', rows: owner },
    { id: 'dance', labelKey: 'posePickerGroupDances', rows: dance },
    { id: 'martial', labelKey: 'posePickerGroupMartial', rows: martial },
    { id: 'other', labelKey: 'posePickerGroupOther', rows: other },
  ];
  return groups.filter((g) => g.rows.length > 0);
}

/**
 * J-131 — what any POSE UI may offer: the library minus the rail clips the
 * owner deleted (22 of the 27). This is the one place the deletion filter is
 * applied before rows reach a surface, so the `姿` panel, a picker sheet and any
 * future list all agree. The clips themselves stay in `posePickerOptions()` as
 * data (the numbering and the VRMAs are untouched).
 */
export function visiblePosePickerOptions(): PosePickerRow[] {
  return posePickerOptions().filter((row) => !isDeletedIdleRailClip(row.clipId));
}

/** The picker groups a UI may paint — canonical order, deleted clips removed. */
export function visiblePosePickerGroups(): PosePickerGroup[] {
  return groupsFor(visiblePosePickerOptions());
}

/**
 * Resolve one clip to its preview row (undefined → not previewable). A deleted
 * rail clip is NOT previewable: a stale stored preview is therefore rejected on
 * hydrate and cannot resurrect a row the owner deleted.
 */
export function poseRowFor(clipId: string | null | undefined): PosePickerRow | undefined {
  if (!clipId) return undefined;
  return visiblePosePickerOptions().find((row) => row.clipId === clipId);
}

// ---- persisted preview pin ------------------------------------------------

type PreviewMap = Record<string, string>;

let memory: PreviewMap = {};
let loaded = false;

function scrubPreviewMap(parsed: Record<string, unknown>): { next: PreviewMap; changed: boolean } {
  const next: PreviewMap = {};
  let changed = false;
  for (const [id, clip] of Object.entries(parsed)) {
    if (typeof clip !== 'string' || !poseRowFor(clip)) {
      changed = true;
      continue;
    }
    next[id] = clip;
  }
  return { next, changed };
}

function hydrate(): PreviewMap {
  if (loaded) return memory;
  loaded = true;
  try {
    if (typeof localStorage === 'undefined') return memory;
    const raw = localStorage.getItem(POSE_PREVIEW_KEY);
    if (!raw) return memory;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return memory;
    const { next, changed } = scrubPreviewMap(parsed as Record<string, unknown>);
    memory = next;
    if (changed) {
      try { localStorage.setItem(POSE_PREVIEW_KEY, JSON.stringify(next)); } catch { /* private mode */ }
    }
  } catch { /* corrupt / private mode */ }
  return memory;
}

function persist(next: PreviewMap): void {
  memory = next;
  loaded = true;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(POSE_PREVIEW_KEY, JSON.stringify(next));
  } catch { /* private mode */ }
}

/** The last pose previewed on this character, or null. */
export function posePreviewFor(characterId: string): string | null {
  if (!characterId) return null;
  return hydrate()[characterId] ?? null;
}

/** Persist a preview. Invalid / unplayable clips are refused (old value kept). */
export function savePosePreview(characterId: string, clipId: string): string | null {
  if (!characterId || !poseRowFor(clipId)) return posePreviewFor(characterId);
  const next = { ...hydrate(), [characterId]: clipId };
  persist(next);
  return clipId;
}

/** Drop the preview so the rail pin (or auto rotation) shows again. */
export function clearPosePreview(characterId: string): void {
  if (!characterId) return;
  const cur = hydrate();
  if (!(characterId in cur)) return;
  const next = { ...cur };
  delete next[characterId];
  persist(next);
}

/**
 * Drop every stored preview still showing `clipId`. The one-time normal-default
 * move (J-095) uses this so a device left previewing the OLD default does not
 * hold it forever. Returns true when at least one preview was removed.
 */
export function clearPosePreviewsForClip(clipId: string): boolean {
  const cur = hydrate();
  let changed = false;
  const next: PreviewMap = {};
  for (const [characterId, clip] of Object.entries(cur)) {
    if (clip === clipId) changed = true;
    else next[characterId] = clip;
  }
  if (changed) persist(next);
  return changed;
}

export function resetPosePreviews(): void {
  memory = {};
  loaded = true;
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(POSE_PREVIEW_KEY);
  } catch { /* ignore */ }
}

/** Test helper — drop the in-memory cache so the next read rehydrates. */
export function forgetPosePreviewCache(): void {
  memory = {};
  loaded = false;
}
