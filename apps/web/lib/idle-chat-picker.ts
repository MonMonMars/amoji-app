// In-chat idle picker rows (r282, owner-driven since 2026-12-01).
//
// The rail's poses come from `resolveIdleRail()` in `lib/idle-rail-poses.ts`,
// which reads the owner's committed selection (`ownerIdleClipIds()` +
// enabled `ownerIdleRailNums()`) and uses `IDLE_RAIL_POSES` as the catalog of
// situations to join name/purpose/face from. This module only adds the asset
// fields (label, libNum, playable). The chat rail renders
// `listIdlePickerRows()`, so the owner's pick — not a hard-coded list — decides
// which chips exist.
//
// History: this module used to concatenate `ownerIdleClipIds()` (6 clips from
// data/owner-picker-selection.json) with `SHAPEWELD_IDLE_CLIP_IDS` (7 clips) and
// the rail showed 13 chips. The owner asked for 9–12 with distinct purposes;
// three rows shared another row's situation and were deleted from the catalog
// (C15, C164, C165). Do not re-add a second source here.

import { isRetiredIdleClip } from './idle-retired';
import { isHonorableIdleClip } from './idle-owner-migrate';
import { idleByClipId } from './idle-library';
import { resolveIdleRail, type IdleRailPose } from './idle-rail-poses';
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
 * The rail's rows: the owner-driven resolution from `resolveIdleRail()` (9–12
 * chips, one per distinct situation), sorted by C-code for a stable number
 * order. The resolver — not this function — decides membership, so a change to
 * the owner's committed pick changes the rail without editing a table here.
 */
export function listIdlePickerRows(): IdlePickerRow[] {
  const rows: IdlePickerRow[] = [];
  for (const pose of resolveIdleRail().poses) {
    const row = toRow(pose);
    if (!row) continue;
    rows.push(row);
  }
  return rows.sort((a, b) => cSortValue(a) - cSortValue(b));
}

export function idlePickerRowFor(clipId: string | null | undefined): IdlePickerRow | undefined {
  if (!clipId) return undefined;
  return listIdlePickerRows().find((row) => row.clipId === clipId);
}
