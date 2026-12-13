// In-chat idle picker rows (r282, owner-driven since 2026-12-01).
//
// The rail's poses come from `resolveIdleRail()` in `lib/idle-rail-poses.ts`,
// which emits the committed 27-chip owner order (`lib/idle-rail-ship-set.ts`)
// with name/purpose/face joined from the situation table. This module only adds
// the asset fields (label, libNum, playable). The chat rail renders
// `listIdlePickerRows()`, so the owner's pick — not a hard-coded list — decides
// which chips exist, and in which order.
//
// History: this module used to concatenate `ownerIdleClipIds()` (6 clips from
// data/owner-picker-selection.json) with `SHAPEWELD_IDLE_CLIP_IDS` (7 clips) and
// the rail showed 13 chips. The owner asked for 9–12 with distinct purposes;
// three rows shared another row's situation and were deleted from the catalog
// (C15, C164, C165). Do not re-add a second source here.

import { isRetiredIdleClip } from './idle-retired';
import { isHonorableIdleClip } from './idle-owner-migrate';
import { isIdleRailNumberVisible } from './idle-rail-prune';
import { idleByClipId } from './idle-library';
import { resolveIdleRail, type IdleRailPose } from './idle-rail-poses';
import type { ExpressionState } from './robot-face';
import type { StrKey } from './prefs';

export interface IdlePickerRow {
  /**
   * The number printed on the rail chip (1…27) — a POSITION in the resolution,
   * not a library row. J-131 prunes which of these are drawn (`lib/idle-rail-prune.ts`)
   * and a hidden chip keeps its number, so this value must never be recomputed
   * from the surviving rows.
   */
  railNum: number;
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

function toRow(pose: IdleRailPose, railNum: number): IdlePickerRow | null {
  if (isRetiredIdleClip(pose.clipId) || !isHonorableIdleClip(pose.clipId)) return null;
  const lib = idleByClipId(pose.clipId);
  if (!lib || lib.retired) return null;
  return {
    railNum,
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

/**
 * The rail's rows: the owner-driven resolution from `resolveIdleRail()` (27
 * chips, one per distinct situation), in RESOLUTION ORDER.
 *
 * 2026-12-05 (J-031): this used to re-sort by C-code, which silently defeated
 * the owner's numbered order — he asked for chips 8 and 9 to stay `lib_C158`
 * and `lib_C159`, but a C-code sort put the L-coded rows (L42/L90) there. Do
 * not reintroduce a sort here: the number the owner taps must be the number
 * the ship set assigns.
 */
export function listIdlePickerRows(): IdlePickerRow[] {
  const rows: IdlePickerRow[] = [];
  const poses = resolveIdleRail().poses;
  for (let i = 0; i < poses.length; i += 1) {
    // The number is the RESOLUTION POSITION, assigned before any pruning filter
    // can shift it — J-131 relies on that to keep 8/9/10/19 where he reads them.
    const row = toRow(poses[i]!, i + 1);
    if (!row) continue;
    rows.push(row);
  }
  return rows;
}

export function idlePickerRowFor(clipId: string | null | undefined): IdlePickerRow | undefined {
  if (!clipId) return undefined;
  return listIdlePickerRows().find((row) => row.clipId === clipId);
}

/**
 * J-131 — can a stored idle pin be drawn on the rail? Only when it is one of
 * the kept chips. A device that pinned a deleted pose (with 8/9 included) gets
 * `false`, so the page drops the pin and falls back instead of painting a chip
 * that no longer exists — or worse, resurrecting the row the owner deleted.
 */
export function isDrawableIdlePin(clipId: string | null | undefined): boolean {
  const row = idlePickerRowFor(clipId);
  return Boolean(row && isIdleRailNumberVisible(row.railNum));
}
