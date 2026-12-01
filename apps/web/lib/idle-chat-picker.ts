// In-chat idle picker rows (r282, table-driven since 2026-12-01).
//
// The list of poses the owner can pick now lives in ONE place:
// `lib/idle-rail-poses.ts` (`IDLE_RAIL_POSES`). This module only joins that
// table to the asset library and adds the presentation fields. The chat rail
// renders `listIdlePickerRows()`, so pruning a pose is a one-line table edit and
// the chip list follows automatically.
//
// History: this module used to concatenate `ownerIdleClipIds()` (6 clips from
// data/owner-picker-selection.json) with `SHAPEWELD_IDLE_CLIP_IDS` (7 clips) and
// the rail showed 13 chips. The owner asked for 9–12 with distinct purposes;
// three rows shared another row's situation and were deleted from the table
// (C15, C164, C165). Do not re-add a second source here.

import { isRetiredIdleClip } from './idle-retired';
import { isHonorableIdleClip } from './idle-owner-migrate';
import { idleByClipId } from './idle-library';
import { IDLE_RAIL_POSES, idleRailPoseFor, type IdleRailPose } from './idle-rail-poses';
import type { ExpressionState } from './robot-face';
import type { StrKey } from './prefs';

export interface IdlePickerRow {
  clipId: string;
  /** Prominent button text: C14 / C156, or L90 when the library row has no cId. */
  label: string;
  cId: string | null;
  libNum: number;
  name: string;
  /** Localized pose name key ("Attentive", "Bashful", …). */
  nameKey: StrKey;
  /** Localized situation key ("listening to you", …). */
  purposeKey: StrKey;
  /** 2D-face attitude for this situation (Pixel / Mira). */
  face: ExpressionState;
  playable: boolean;
  /** Library feet-planted flag. */
  planted: boolean;
  /**
   * C164/C165 were the feet-planted stand-ins for the floating Mixamo
   * C16/C18. They are no longer on the rail (duplicate situations), so this is
   * always false now — kept because the row shape is persisted in tests and
   * downstream code reads it.
   */
  plantedAlternative: boolean;
}

function toRow(pose: IdleRailPose): IdlePickerRow | null {
  if (isRetiredIdleClip(pose.clipId) || !isHonorableIdleClip(pose.clipId)) return null;
  const lib = idleByClipId(pose.clipId);
  if (!lib || lib.retired) return null;
  return {
    clipId: pose.clipId,
    label: lib.cId ?? `L${lib.num}`,
    cId: lib.cId,
    libNum: lib.num,
    name: lib.name,
    nameKey: pose.nameKey,
    purposeKey: pose.purposeKey,
    face: pose.face,
    playable: Boolean(lib.playable && lib.vrmaUrl),
    planted: lib.planted,
    plantedAlternative: false,
  };
}

function cSortValue(row: IdlePickerRow): number {
  if (row.cId) {
    const n = Number.parseInt(row.cId.replace(/^C/, ''), 10);
    if (Number.isFinite(n)) return n;
  }
  return 10_000 + row.libNum;
}

/**
 * The rail's rows: exactly one per `IDLE_RAIL_POSES` entry, sorted by C-code.
 * `listIdlePickerRows().length` MUST equal `IDLE_RAIL_POSES.length` — a test
 * asserts it so the chips cannot silently drift from the table.
 */
export function listIdlePickerRows(): IdlePickerRow[] {
  const rows: IdlePickerRow[] = [];
  for (const pose of IDLE_RAIL_POSES) {
    const row = toRow(pose);
    if (!row) continue;
    rows.push(row);
  }
  return rows.sort((a, b) => cSortValue(a) - cSortValue(b));
}

export function idlePickerRowFor(clipId: string | null | undefined): IdlePickerRow | undefined {
  if (!clipId || !idleRailPoseFor(clipId)) return undefined;
  return listIdlePickerRows().find((row) => row.clipId === clipId);
}
