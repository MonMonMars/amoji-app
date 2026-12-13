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
// WHAT THIS IS
// The single ordered list the left column renders: the surviving RAIL chips
// first (J-131's five keeps + the pinned 8/9), then every remaining pose in the
// pose LIBRARY — the same rows the `姿` panel lists, so no clip is reachable only
// through a popup any more.
//
// NUMBERING DISCIPLINE (lib/rail-numbering.ts, docs/RAIL_NUMBERS.md)
//   • a rail chip prints its BARE rail number (1, 2, 7, 8, 9, 10, 19) — those are
//     positions on the shipped 27-chip rail and pruning moved none of them;
//   • a library row prints its C/L CODE (`C112`, `L90`) and keeps its `P` number
//     in the accessible name and tooltip. It never becomes a bare number, so a
//     tap cannot be confused with a rail chip and he can still say "delete C14".
//
// NO DUPLICATE POSE IN THE LIST
// A clip that is already a rail chip is not repeated as a library row. The
// library number keeps its slot regardless (gaps, never renumber) — 7 of the 146
// rows are simply drawn as their rail chip instead, in the chat room only.

import { listIdlePickerRows } from './idle-chat-picker';
import { isIdleRailNumberVisible } from './idle-rail-prune';
import { poseLibraryNumbering } from './rail-numbering';
import type { PoseGroupId, PoseKind } from './pose-picker';
import type { ExpressionState } from './robot-face';
import type { StrKey } from './prefs';

/** A surviving rail chip: bare number, his keeps in rail order. */
export interface ChatPoseRailRow {
  kind: 'rail';
  /** The bare number printed on the chip — a rail position, never renumbered. */
  railNum: number;
  clipId: string;
  /** C-code, or `L<libNum>` when the library row has none. */
  code: string | null;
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
 *   1. surviving rail chips, in shipped rail order;
 *   2. pose-library rows in canonical `P` order, minus any clip already a chip.
 */
export function listChatPoseColumnRows(): ChatPoseColumnRow[] {
  const rail: ChatPoseRailRow[] = [];
  for (const row of listIdlePickerRows()) {
    if (!isIdleRailNumberVisible(row.railNum)) continue;
    rail.push({
      kind: 'rail',
      railNum: row.railNum,
      clipId: row.clipId,
      code: row.cId,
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
  for (const row of poseLibraryNumbering()) {
    if (onRail.has(row.clipId)) continue;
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
 * Is this clip still reachable from the left column — as a rail chip or as a
 * library row? Used by the retention guard: a hidden rail pose must answer true.
 */
export function isClipInChatPoseColumn(clipId: string): boolean {
  return Boolean(chatPoseColumnRowFor(clipId));
}
