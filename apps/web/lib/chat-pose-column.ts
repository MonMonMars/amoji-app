// J-131 (owner 2026-12-13) — ONE scrollable list for the left pose column.
//
// Owner, verbatim (asked how the chat-room buttons should be shaped):
//   「all buttons at the chat room, all use one long scrollable list, one list
//    for pose, one list for voice.」
//
// and, on the poses that were hidden behind the left `姿` button:
//   「the chat room, left side has a button, and you have hided many poses
//    inside that button, those are CXX and LXX number and poses. please explose
//    them out and list at the left, allow me to scroll them up and down and
//    select like the existing idle pose button」
//
// and, looking at the first pruned ship, the final content decision:
//   「those pose I asked to delete still here, please delete the one i asked to
//    delete」
//   「The five, plus the full C/L library in the same scroll」
//
// WHAT THIS IS
// The single ordered list the left column renders:
//   1. his five kept poses — 1, 2, 7, 10, 19 — in that order;
//   2. then the full C/L library in this same scroll, not a second list and not
//      behind a button.
// The 22 old rail poses he deleted are absent from the UI entirely — no chip,
// no library row, no `姿` panel row (`isDeletedIdleRailClip`). Their clips remain
// in the library data/assets; nothing is destroyed and no number is reused.
//
// NUMBERING DISCIPLINE (lib/rail-numbering.ts, docs/RAIL_NUMBERS.md)
//   • a kept chip prints its BARE rail number (1, 2, 7, 10, 19) — the number he
//     named and still speaks;
//   • a library row prints its C/L CODE (`C112`, `L90`) and keeps its `P` number
//     in the accessible name and tooltip. It never becomes a bare number, so a
//     tap cannot be confused with a rail chip and he can still say "delete C14".
//
// NO DUPLICATE POSE IN THE LIST
// A clip that is already a kept chip is not repeated as a library row: the chip
// IS that library row, promoted. The library number keeps its slot regardless,
// so every remaining (not deleted) library clip appears exactly once.

import { listIdlePickerRows } from './idle-chat-picker';
import { isDeletedIdleRailClip, isIdleRailNumberVisible } from './idle-rail-prune';
import { visiblePoseLibraryNumbering } from './rail-numbering';
import type { PoseGroupId, PoseKind } from './pose-picker';
import type { ExpressionState } from './robot-face';
import type { StrKey } from './prefs';

/** A kept rail chip: the bare number he named, his five in rail order. */
export interface ChatPoseRailRow {
  kind: 'rail';
  /** The bare rail number printed on the chip (1, 2, 7, 10, 19). */
  railNum: number;
  clipId: string;
  /** C-code, or `L<libNum>` when the library row has none. Always present. */
  code: string;
  libNum: number;
  name: string;
  nameKey: StrKey;
  purposeKey: StrKey;
  face: ExpressionState;
  playable: boolean;
}

/** An exposed pose-library row: C/L code on the chip, `P` number in the label. */
export interface ChatPoseLibraryRow {
  kind: 'library';
  /** `P12` — the library number he speaks ("delete P12"). */
  libKey: string;
  /** The bare library number behind `libKey`. */
  libNum: number;
  clipId: string;
  /** `C112` / `L90` — what the chip face shows. */
  code: string;
  name: string;
  poseKind: PoseKind;
  group: PoseGroupId;
  playable: true;
}

export type ChatPoseColumnRow = ChatPoseRailRow | ChatPoseLibraryRow;

/** The bare rail numbers the column prints, ascending and unique. */
export function chatPoseColumnRailNumbers(): number[] {
  return listIdlePickerRows()
    .filter((row) => isIdleRailNumberVisible(row.railNum))
    .map((row) => row.railNum);
}

/**
 * The one list the left column renders. Pure over its two sources, so the
 * component cannot drift from the rail or from the library:
 *   1. his five kept chips, in shipped rail order;
 *   2. the full remaining pose library in canonical `P` order, minus the five
 *      clips already drawn as chips and minus every clip he deleted.
 */
export function listChatPoseColumnRows(): ChatPoseColumnRow[] {
  const rail: ChatPoseRailRow[] = [];
  for (const row of listIdlePickerRows()) {
    if (!isIdleRailNumberVisible(row.railNum)) continue;
    rail.push({
      kind: 'rail',
      railNum: row.railNum,
      clipId: row.clipId,
      code: row.label,
      libNum: row.libNum,
      name: row.name,
      nameKey: row.nameKey,
      purposeKey: row.purposeKey,
      face: row.face,
      playable: row.playable,
    });
  }

  const onRail = new Set(rail.map((row) => row.clipId));
  const library: ChatPoseLibraryRow[] = [];
  for (const row of visiblePoseLibraryNumbering()) {
    if (onRail.has(row.clipId)) continue;
    if (isDeletedIdleRailClip(row.clipId)) continue;
    library.push({
      kind: 'library',
      libKey: row.key,
      libNum: row.n,
      clipId: row.clipId,
      code: row.label,
      name: row.name,
      poseKind: row.kind,
      group: row.group,
      playable: true,
    });
  }

  return [...rail, ...library];
}

/** Resolve the row a tap belongs to (undefined → not in the column). */
export function chatPoseColumnRowFor(clipId: string | null | undefined): ChatPoseColumnRow | undefined {
  if (!clipId) return undefined;
  return listChatPoseColumnRows().find((row) => row.clipId === clipId);
}

/**
 * Is this clip still reachable from the left column — as a kept chip or as a
 * visible library row? A deleted rail pose answers false: it is gone from the
 * UI, not hidden behind a scroll.
 */
export function isClipInChatPoseColumn(clipId: string): boolean {
  return Boolean(chatPoseColumnRowFor(clipId));
}
