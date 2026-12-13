// Printable, stable numbering for the two LIBRARY sets the owner still reaches
// through the `姿` / `声` panels.
//
// Owner, verbatim (2026-12-08 03:10), when asked whether those two triggers
// should be deleted:
//
//   "Keep them but show all the buttons outside on the chat room. And show them
//    with number. So I can select which one to stay"
//
// So the panels stay AND their whole contents get a numbered surface on the
// stage (`components/ChatRailDenseColumns.tsx`). To prune by number he needs one
// number per clip that never moves, and he needs to know WHICH numbering he is
// reading, because two bare numbering schemes on the same side of the screen is
// exactly the confusion he reported. Hence a prefix per LIBRARY and bare numbers
// keep their shipped meaning:
//
//   bare `1, 2, 7, 10, 19` → the five kept left idle chips (J-131; the other
//                              22 numbers of the old 1…27 rail are deleted)
//   bare `2, 4, 5, 7, 9, 11, 12` then `13…16` → the right poke rail
//                  (`chat-rail-poke-*`, J-046; pruned to the owner's keep list
//                  on 2026-12-13, J-135, and the numbers he spoke restored by
//                  J-137 — `1 / 3 / 6 / 8 / 10` stay retired, never compacted)
//   `P1…PN`      → the POSE LIBRARY         (this module, `posePickerGroups()`)
//
//   `V1…VM`      → RETIRED 2026-12-13 (J-135). The owner, verbatim: 「all the
//                  VXX are the same voices, please delete all VXX」. The voice
//                  strip is no longer mounted by `ChatRailDenseColumns`; the
//                  data below survives only so the printed inventory can record
//                  what was retired and so an old `V7` note still resolves.
//
// NUMBERING RULES
//  · Numbers are positional over the picker's own canonical order, never over
//    play state, the current character or storage. Nothing here reads
//    localStorage, so a tap cannot renumber anything and a reload cannot
//    renumber anything.
//  · Pose order = the flat order of `posePickerGroups()`: the owner's nine
//    first in his order, then dance / martial / other in the picker's order.
//  · Voice order = `POKE_VOICE_OPTIONS` (rail takes in rail order, then the
//    batch extras). It is gender-independent on purpose: `V7` names one
//    recording whichever companion is on stage, and the dense column simply
//    hides the rows for the other gender.
//  · REMOVAL RULE — GAPS, NEVER RENUMBER. A deleted row's number is added to
//    `POSE_LIBRARY_RETIRED_NUMBERS` / `VOICE_LIBRARY_RETIRED_NUMBERS` and its
//    slot stays empty, so `P40` still means the same clip after `P12` is
//    deleted. Renumbering would silently move every later clip and make the
//    owner's next "keep 40" point at a different pose. Both lists are empty
//    today, which is why the numbering is contiguous 1…N.
//
// `docs/RAIL_NUMBERS.md` is generated from this module (never by hand) and a
// test regenerates it and compares, so it cannot drift. Regenerate with:
//   node scripts/gen-rail-numbers.mjs

import {
  posePickerGroups,
  type PoseGroupId,
  type PoseKind,
} from './pose-picker';
import { isDeletedIdleRailClip } from './idle-rail-prune';
import {
  POKE_VOICE_OPTIONS,
  type PokeVoiceGender,
  type PokeVoiceOption,
} from './poke-voice-picker';

/** Prefix that makes a library number impossible to confuse with a rail chip. */
export const POSE_LIBRARY_PREFIX = 'P';
export const VOICE_LIBRARY_PREFIX = 'V';

/**
 * Numbers retired by an owner deletion, highest meaning unchanged. Empty today.
 * See the removal rule above — add a number here, never renumber the rest.
 */
export const POSE_LIBRARY_RETIRED_NUMBERS: readonly number[] = [] as const;
export const VOICE_LIBRARY_RETIRED_NUMBERS: readonly number[] = [] as const;

export interface PoseLibraryNumber {
  /** The number printed on the chip, 1-based. */
  n: number;
  /** `P12` — what the owner says out loud. */
  key: string;
  clipId: string;
  /** C-code (C112) or `L<num>` when the library row has none. */
  label: string;
  name: string;
  kind: PoseKind;
  group: PoseGroupId;
  ownerPick: boolean;
}

export interface VoiceLibraryNumber {
  n: number;
  /** `V3` — what the owner says out loud. */
  key: string;
  code: string;
  gender: PokeVoiceGender;
  family: string;
  /** Human label for the doc (English family + take). */
  label: string;
  /** The bare rail chip this take also owns, when it owns one (2…12). */
  railNumber: number | null;
}

/**
 * Assign 1-based slots, skipping retired ones. With an empty retired list this
 * is exactly 1…count (the contiguous case the tests pin). Exported so the
 * documented "gaps, never renumber" rule is a tested behaviour, not prose.
 */
export function railNumberSlots(count: number, retired: readonly number[] = []): number[] {
  const skip = new Set(retired);
  const out: number[] = [];
  let slot = 1;
  for (let i = 0; i < count; i++) {
    while (skip.has(slot)) slot += 1;
    out.push(slot);
    slot += 1;
  }
  return out;
}

/**
 * The pose library in canonical order with its stable numbers. This is the ONE
 * ordering; the dense column and the doc both read it.
 */
export function poseLibraryNumbering(): PoseLibraryNumber[] {
  const rows = posePickerGroups().flatMap((group) =>
    group.rows.map((row) => ({ row, group: group.id })),
  );
  const numbers = railNumberSlots(rows.length, POSE_LIBRARY_RETIRED_NUMBERS);
  return rows.map(({ row, group }, i) => {
    const n = numbers[i]!;
    return {
      n,
      key: `${POSE_LIBRARY_PREFIX}${n}`,
      clipId: row.clipId,
      label: row.label,
      name: row.name,
      kind: row.kind,
      group,
      ownerPick: row.ownerPick,
    };
  });
}

/**
 * J-131 — what a pose UI may paint: the numbered library minus the rail clips
 * the owner deleted. The NUMBERS ARE PRESERVED (gaps, never renumber), so a
 * survivor keeps the `P` number he may have spoken; the deleted rows simply do
 * not appear. `poseLibraryNumbering()` stays canonical so numbering and
 * `docs/RAIL_NUMBERS.md` cannot drift.
 */
export function visiblePoseLibraryNumbering(): PoseLibraryNumber[] {
  return poseLibraryNumbering().filter((row) => !isDeletedIdleRailClip(row.clipId));
}

/** `P12` → its row, or undefined. Numbers are the only lookup key he uses. */
export function poseLibraryRowForNumber(n: number): PoseLibraryNumber | undefined {
  return poseLibraryNumbering().find((row) => row.n === n);
}

export function poseLibraryKeyFor(clipId: string | null | undefined): string | null {
  if (!clipId) return null;
  return poseLibraryNumbering().find((row) => row.clipId === clipId)?.key ?? null;
}

function voiceLabel(option: PokeVoiceOption): string {
  const family = option.family.charAt(0).toUpperCase() + option.family.slice(1);
  return option.take ? `${family} · ${option.take}` : family;
}

/**
 * The full poke-voice library, both genders, in `POKE_VOICE_OPTIONS` order.
 * Gender-independent numbers: `V7` always names the same recording.
 *
 * RETIRED FROM THE UI on 2026-12-13 (J-135). The owner, verbatim: 「all the VXX
 * are the same voices, please delete all VXX」. `ChatRailDenseColumns` no longer
 * mounts the `V…` strip, so these numbers are not painted anywhere. The data is
 * kept (and printed in docs/RAIL_NUMBERS.md) so the retirement is checkable and
 * so an old note that says `V7` stays answerable; it is NOT a render path.
 */
export function voiceLibraryNumbering(): VoiceLibraryNumber[] {
  const options = POKE_VOICE_OPTIONS;
  const numbers = railNumberSlots(options.length, VOICE_LIBRARY_RETIRED_NUMBERS);
  return options.map((option, i) => {
    const n = numbers[i]!;
    return {
      n,
      key: `${VOICE_LIBRARY_PREFIX}${n}`,
      code: option.code,
      gender: option.gender,
      family: option.family,
      label: voiceLabel(option),
      railNumber: option.n ?? null,
    };
  });
}

/** The rows a given stage gender can actually play, numbers preserved. */
export function voiceLibraryForGender(gender: PokeVoiceGender): VoiceLibraryNumber[] {
  return voiceLibraryNumbering().filter((row) => row.gender === gender);
}

export function voiceLibraryKeyFor(code: string | null | undefined): string | null {
  if (!code) return null;
  return voiceLibraryNumbering().find((row) => row.code === code)?.key ?? null;
}

// ─── generated doc ──────────────────────────────────────────────────────────

const GROUP_LABEL: Record<PoseGroupId, string> = {
  owner: 'owner',
  dance: 'dance',
  martial: 'martial',
  other: 'pose',
};

function mdCell(value: string): string {
  return value.replace(/\|/g, '\\|');
}

/**
 * `docs/RAIL_NUMBERS.md` as a string. Pure, so the writer and the drift guard
 * cannot disagree. English only — it is an internal inventory, not UI copy.
 */
export function renderRailNumbersDoc(): string {
  const poses = poseLibraryNumbering();
  const voices = voiceLibraryNumbering();

  const lines: string[] = [
    '<!-- GENERATED FILE — DO NOT EDIT BY HAND.',
    '     Source of truth: apps/web/lib/rail-numbering.ts (numbers) +',
    '     apps/web/lib/pose-picker.ts + apps/web/lib/poke-voice-picker.ts (rows).',
    '     Regenerate:  node scripts/gen-rail-numbers.mjs',
    '     Guard:       apps/web/tests/rail-numbers-doc.test.ts (regenerate-and-compare) -->',
    '',
    '# Rail numbers — printable inventory',
    '',
    'Owner, 2026-12-08 03:10: "Keep them but show all the buttons outside on the',
    'chat room. And show them with number. So I can select which one to stay."',
    '',
    '## Which numbering is which',
    '',
    '| On screen | Means | Shipped by |',
    '|---|---|---|',
    '| bare `1, 2, 7, 10, 19` (left) | the five kept poses | `ChatIdlePokeRails` (J-131) |',
    '| bare `1…27` (old, no longer drawn) | the pre-J-131 idle rail; 22 numbers deleted, only 1, 2, 7, 10, 19 kept | — (J-131 pruned it) |',
    '| bare `2, 4, 5, 7, 9, 11, 12` then `13…16` (right) | the poke rail: the seven kept numbers, then the appended library voices; 1/3/6/8/10 stay retired | `ChatIdlePokeRails` (J-046, pruned J-135, numbers restored J-137) |',
    `| \`${POSE_LIBRARY_PREFIX}1…${POSE_LIBRARY_PREFIX}${poses.length}\` (inboard left) | the pose library (the \`姿\` panel) | \`ChatRailDenseColumns\` (J-052) |`,
    `| \`${VOICE_LIBRARY_PREFIX}1…${VOICE_LIBRARY_PREFIX}${voices.length}\` (RETIRED 2026-12-13) | the old inboard voice strip — no longer painted | — (J-135) |`,
    '',
    'Say the prefix when pruning a library row ("delete P14"). A bare number',
    'always means the rail chip, never a library row.',
    '',
    'Owner 2026-12-13 (J-135, numbers re-confirmed for J-137): 「all the VXX are',
    'the same voices, please delete all VXX」. The `V…` strip is gone from the',
    'stage; this table is the retired numbering, kept so an older note still',
    'resolves. The surviving rails keep the numbers the owner spoke, and the',
    'library voices were appended after the biggest kept number.',
    '',
    `## Pose library — ${poses.length} rows`,
    '',
    '| # | clip id | display name | type |',
    '|---|---|---|---|',
    ...poses.map(
      (row) =>
        `| ${row.key} | \`${mdCell(row.clipId)}\` | ${mdCell(row.name)} | ${GROUP_LABEL[row.group]} |`,
    ),
    '',
    `## Poke-voice library — ${voices.length} rows (RETIRED from the stage, J-135; numbers re-confirmed J-137)`,
    '',
    '| # | clip id | label | gender | rail # |',
    '|---|---|---|---|---|',
    ...voices.map(
      (row) =>
        `| ${row.key} | \`${mdCell(row.code)}\` | ${mdCell(row.label)} | ${row.gender} | ${row.railNumber ?? '—'} |`,
    ),
    '',
    '## How this file is regenerated',
    '',
    '```bash',
    'node scripts/gen-rail-numbers.mjs',
    '```',
    '',
    'The script runs `apps/web/tests/rail-numbers-doc.test.ts` with',
    '`RAIL_NUMBERS_WRITE=1`, which writes this file from',
    '`renderRailNumbersDoc()`. Without that variable the same test compares the',
    'file byte-for-byte against the code, so a stale table fails CI instead of',
    'lying to the owner.',
    '',
    '## Numbering rules',
    '',
    '- Positional over the picker’s own canonical order — never over play state,',
    '  the current character or storage. A tap and a reload cannot renumber.',
    `- Pose order: the owner’s nine first, in his order, then dance / martial /`,
    '  pose in the picker’s order.',
    '- Voice order: rail takes in rail order, then the 2026-12-02 extras. The',
    '  numbering is gender-independent; the on-screen column hides the rows the',
    '  stage character cannot play.',
    '- Removal rule: **gaps, never renumber.** A deleted row’s number is added to',
    '  `POSE_LIBRARY_RETIRED_NUMBERS` / `VOICE_LIBRARY_RETIRED_NUMBERS` and its',
    '  slot stays empty, so `P40` still means the same clip after `P12` is gone.',
    '',
  ];
  return `${lines.join('\n')}`;
}
