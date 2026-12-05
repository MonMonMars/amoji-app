/**
 * J-031 (owner 2026-12-05) — the chat room's LEFT idle rail contract.
 *
 * Owner, verbatim:
 *   "In the chat room. Only keep 8 and 9 the idle pose on the left side. And
 *    delete and replace 1 to 7 to another poses."
 *   "Keep the existing 8 and 9 as it is. The new added number will add on from
 *    9. Please add another 15 new number and new poses. Which is from 10 to 25.
 *    At the chat room left."
 *
 * The owner said "15 new" but named "10 to 25", which is sixteen numbers. The
 * explicit range wins, so the rail carries 25 chips. This guard pins the shape
 * the owner asked for and cannot be satisfied by a top-up:
 *   • exactly 25 chips, in `OWNER_IDLE_RAIL_CLIP_IDS` order;
 *   • chip 8 = `lib_C158` Street, chip 9 = `lib_C159` ShowOff, unchanged;
 *   • one distinct situation (`purposeKey`) per chip;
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

const web = join(__dirname, '..');

describe('J-031 — 25-chip left idle rail', () => {
  it('is exactly 25 chips, in the committed owner order', () => {
    expect(IDLE_RAIL_MIN).toBe(25);
    expect(IDLE_RAIL_MAX).toBe(25);
    expect(OWNER_IDLE_RAIL_CLIP_IDS).toHaveLength(25);

    const resolution = resolveIdleRail();
    expect(resolution.poses).toHaveLength(25);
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

  it('replaces the seven old poses he asked to delete (1–7)', () => {
    const rail = new Set(resolveIdleRail().poses.map((p) => p.clipId));
    const replaced = [
      'IdleInnersceneSam',
      'IdleRpmFStanding001',
      'IdleMixamoIdle',
      'IdleMixamoBreathing',
      'IdleMixamoHappy',
      'lib_C156',
      'lib_C157',
    ];
    for (const clipId of replaced) {
      expect(rail.has(clipId), clipId).toBe(false);
      // Nothing was deleted from the library; those clips remain usable.
      expect(idleByClipId(clipId), clipId).toBeTruthy();
      expect(idleByClipId(clipId)!.retired, clipId).not.toBe(true);
    }
  });

  it('gives every chip its own situation and its own name', () => {
    const poses = resolveIdleRail().poses;
    const purposes = poses.map((p) => p.purposeKey);
    const names = poses.map((p) => p.nameKey);
    expect(new Set(purposes).size).toBe(25);
    expect(new Set(names).size).toBe(25);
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
