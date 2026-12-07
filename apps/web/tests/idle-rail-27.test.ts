/**
 * J-031 (owner 2026-12-05) + J-039 (2026-12-06) — the chat room's LEFT idle rail
 * contract.
 *
 * Owner, verbatim (J-031):
 *   "In the chat room. Only keep 8 and 9 the idle pose on the left side. And
 *    delete and replace 1 to 7 to another poses."
 *   "Keep the existing 8 and 9 as it is. The new added number will add on from
 *    9. Please add another 15 new number and new poses. Which is from 10 to 25.
 *    At the chat room left."
 *
 * Owner, verbatim (J-039):
 *   "As I said before. I keep idle model button 9 and 10 on the left previously.
 *    But you have deleted and replaced by new button now. Please give me back
 *    the previous 9 and 10"
 *   Offered two readings, he chose: "Relaxed standing + Settled — the old rail's
 *   9 and 10, add them back into the rail".
 *
 * The only arrangement that satisfies both approvals without deleting or
 * renumbering anything he approved: 8/9 stay Street/ShowOff, the two old poses
 * return at 10/11, and the J-031 chips that were 10–25 shift to 12–27. This
 * guard pins that shape and cannot be satisfied by a top-up:
 *   • exactly 27 chips, in `OWNER_IDLE_RAIL_CLIP_IDS` order;
 *   • chip 8 = `lib_C158` Street, chip 9 = `lib_C159` ShowOff, unchanged;
 *   • chip 10 = `IdleRpmFStanding001` Relaxed standing, chip 11 =
 *     `IdleInnersceneSam` Settled (the old rail's 9 and 10);
 *   • the other 16 J-031 chips shifted up two, none dropped, no duplicate;
 *   • one distinct situation (`purposeKey`) and name per chip, all four langs;
 *   • no arms-into-torso clip;
 *   • every chip playable with its VRMA present on disk.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ARMS_INTO_TORSO_CLIP_IDS,
  IDLE_RAIL_MAX,
  IDLE_RAIL_MIN,
  idleRailPoseFor,
  resolveIdleRail,
} from '../lib/idle-rail-poses';
import { OWNER_IDLE_RAIL_CLIP_IDS } from '../lib/idle-rail-ship-set';
import { idleByClipId } from '../lib/idle-library';
import { listIdlePickerRows } from '../lib/idle-chat-picker';
import { LANGS, t } from '../lib/prefs';

const web = join(__dirname, '..');

/** The 16 J-031 chips that used to occupy 10–25, now at 12–27. */
const J031_TAIL = [
  'lib_C120',
  'lib_C121',
  'lib_C122',
  'lib_C123',
  'lib_C146',
  'StompAngry',
  'PlayPunch',
  'Bow',
  'lib_C112',
  'lib_C25',
  'Thinking',
  'lib_C42',
  'Relax',
  'IdleMixamoArmStretch',
  'IdleQuaterniusHuman',
  'lib_C04',
] as const;

describe('J-031 + J-039 — 27-chip left idle rail', () => {
  it('is exactly 27 chips, in the committed owner order', () => {
    expect(IDLE_RAIL_MIN).toBe(27);
    expect(IDLE_RAIL_MAX).toBe(27);
    expect(OWNER_IDLE_RAIL_CLIP_IDS).toHaveLength(27);

    const resolution = resolveIdleRail();
    expect(resolution.poses).toHaveLength(27);
    expect(resolution.poses.map((p) => p.clipId)).toEqual([...OWNER_IDLE_RAIL_CLIP_IDS]);
    // Every chip is an owner pick: no top-up, no drop, no stale id.
    expect(resolution.entries.every((e) => e.source === 'owner')).toBe(true);
    expect(resolution.toppedUp).toEqual([]);
    expect(resolution.dropped).toEqual([]);
    expect(resolution.missingClipIds).toEqual([]);

    // The component numbers from render position; the picker list is the same
    // resolution, so chip n is owners[n - 1].
    const rows = listIdlePickerRows();
    expect(rows.map((r) => r.clipId)).toEqual([...OWNER_IDLE_RAIL_CLIP_IDS]);
    expect(rows).toHaveLength(27);
  });

  it('pins chip 8 to lib_C158 Street and chip 9 to lib_C159 ShowOff, unchanged', () => {
    const resolution = resolveIdleRail();
    const eight = resolution.poses[7]!;
    const nine = resolution.poses[8]!;

    expect(eight.clipId).toBe('lib_C158');
    expect(eight.nameKey).toBe('idlePoseStreet');
    expect(eight.purposeKey).toBe('idlePurposeStreet');
    expect(eight.face).toBe('contempt');

    expect(nine.clipId).toBe('lib_C159');
    expect(nine.nameKey).toBe('idlePoseShowOff');
    expect(nine.purposeKey).toBe('idlePurposeShowOff');
    expect(nine.face).toBe('surprise');

    // The pinned rows resolve by clip id too (a saved pin still finds them).
    expect(idleRailPoseFor('lib_C158')?.nameKey).toBe('idlePoseStreet');
    expect(idleRailPoseFor('lib_C159')?.nameKey).toBe('idlePoseShowOff');
  });

  it('restores the old rail 9 and 10 at 10 and 11 with their original copy', () => {
    const poses = resolveIdleRail().poses;

    const ten = poses[9]!;
    expect(ten.clipId).toBe('IdleRpmFStanding001');
    expect(ten.nameKey).toBe('idlePoseRelaxed');
    expect(ten.purposeKey).toBe('idlePurposeRelaxed');
    expect(ten.face).toBe('relief');

    const eleven = poses[10]!;
    expect(eleven.clipId).toBe('IdleInnersceneSam');
    expect(eleven.nameKey).toBe('idlePoseSettled');
    expect(eleven.purposeKey).toBe('idlePurposeSettled');
    expect(eleven.face).toBe('contentment');

    // They are genuinely playable library rows, not dead chips.
    for (const clipId of ['IdleRpmFStanding001', 'IdleInnersceneSam'] as const) {
      const lib = idleByClipId(clipId)!;
      expect(lib, clipId).toBeTruthy();
      expect(lib.retired, clipId).not.toBe(true);
      expect(lib.playable, clipId).toBe(true);
      expect(lib.vrmaUrl, clipId).toBeTruthy();
    }
  });

  it('shifts the 16 J-031 chips to 12–27, dropping none', () => {
    const poses = resolveIdleRail().poses;
    // Chips 12–27 (0-based 11..26) are exactly the old 10–25 list, in order.
    expect(poses.slice(11).map((p) => p.clipId)).toEqual([...J031_TAIL]);
    // The full rail is 7 new + the 2 kept + the 2 restored + the 16 shifted.
    expect(poses).toHaveLength(7 + 2 + 2 + 16);
  });

  it('still keeps the six off-rail poses off the rail, in the library', () => {
    const rail = new Set(resolveIdleRail().poses.map((p) => p.clipId));
    const stillOffRail = [
      'IdleMixamoIdle',
      'IdleMixamoBreathing',
      'IdleMixamoHappy',
      'lib_C156',
      'lib_C157',
      'lib_C160',
    ];
    for (const clipId of stillOffRail) {
      expect(rail.has(clipId), clipId).toBe(false);
      // Nothing was deleted from the library; those clips remain usable.
      expect(idleByClipId(clipId), clipId).toBeTruthy();
      expect(idleByClipId(clipId)!.retired, clipId).not.toBe(true);
    }
  });

  it('never lists one clip twice', () => {
    const ids = resolveIdleRail().poses.map((p) => p.clipId);
    expect(new Set(ids).size).toBe(ids.length);
    // …and the committed ship set has no duplicate either.
    expect(new Set(OWNER_IDLE_RAIL_CLIP_IDS).size).toBe(OWNER_IDLE_RAIL_CLIP_IDS.length);
  });

  it('gives every chip its own situation and its own name', () => {
    const poses = resolveIdleRail().poses;
    const purposes = poses.map((p) => p.purposeKey);
    const names = poses.map((p) => p.nameKey);
    expect(new Set(purposes).size).toBe(27);
    expect(new Set(names).size).toBe(27);
  });

  it('labels every chip in en / yue / zh / ja, never a raw id shape', () => {
    for (const lang of LANGS.map((l) => l.id)) {
      for (const pose of resolveIdleRail().poses) {
        const label = t(lang, pose.nameKey);
        const purpose = t(lang, pose.purposeKey);
        expect(label.trim().length, `${lang}/${pose.clipId} name`).toBeGreaterThan(0);
        expect(purpose.trim().length, `${lang}/${pose.clipId} purpose`).toBeGreaterThan(0);
        // A real word may coincide with a short clip id (Bow, Relax), but no
        // chip may surface an internal id shape (`lib_C158`, `IdleRpmFStanding001`).
        expect(label, `${lang}/${pose.clipId} must not show a raw id`).not.toMatch(/^(lib_|Idle[A-Z])/);
        expect(label, `${lang}/${pose.clipId} must not show a raw id`).not.toContain('_C');
      }
    }
  });

  it('never puts an arms-into-torso clip on the rail', () => {
    const rail = new Set(resolveIdleRail().poses.map((p) => p.clipId));
    for (const banned of ARMS_INTO_TORSO_CLIP_IDS) {
      expect(rail.has(banned), banned).toBe(false);
    }
  });

  it('every chip is playable and its VRMA exists on disk', () => {
    for (const pose of resolveIdleRail().poses) {
      const lib = idleByClipId(pose.clipId);
      expect(lib, pose.clipId).toBeTruthy();
      expect(lib!.retired, pose.clipId).not.toBe(true);
      expect(lib!.playable, pose.clipId).toBe(true);
      expect(lib!.vrmaUrl, pose.clipId).toBeTruthy();
      expect(existsSync(join(web, 'public', lib!.vrmaUrl!)), pose.clipId).toBe(true);
    }
  });
});
