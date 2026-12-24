import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  IDLE_POKE_BURST_MIN,
  IDLE_POKE_RECOVERY_SETTLE_MS,
  IDLE_POSE_QUIET_MS,
  IDLE_POSE_ROTATE_MAX_MS,
  IDLE_POSE_ROTATE_MIN_MS,
  IDLE_STRESS_RECOVERY_SETTLE_MS,
  IDLE_STRESS_SUSTAIN_MS,
  clearIdleRecovery,
  createIdlePoseDirector,
  deferIdleRotation,
  dueIdleRecovery,
  holdIdleRotation,
  idlePoseRotationDue,
  noteIdleInteraction,
  noteIdlePoke,
  noteIdleRotation,
  noteIdleStress,
  pickIdlePoseRotationDelay,
  pickIdleRotationClip,
} from '../lib/idle-pose-rotation';
import { idleCrossfadeCompatible, idleClipFamily } from '../lib/idle-clip-family';

const CANVAS = readFileSync(
  resolve(__dirname, '../components/CompanionCanvas.tsx'),
  'utf8',
);
const AVATAR = readFileSync(resolve(__dirname, '../lib/vrm/avatar.ts'), 'utf8');
const CHAT_PANEL = readFileSync(resolve(__dirname, '../components/ChatPanel.tsx'), 'utf8');

describe('J-209 multi-poke burst recovery', () => {
  it('a burst of 3 pokes in the window queues one recovery after the last recoil', () => {
    let s = createIdlePoseDirector(0);
    s = noteIdlePoke(s, 1_000);
    expect(dueIdleRecovery(s, 1_000 + 10_000)).toBeNull();
    s = noteIdlePoke(s, 1_500);
    expect(dueIdleRecovery(s, 1_500 + 10_000)).toBeNull();
    s = noteIdlePoke(s, 2_000);
    const dueAt = 2_000 + IDLE_POKE_RECOVERY_SETTLE_MS;
    expect(dueAt).toBeGreaterThan(2_000 + IDLE_STRESS_RECOVERY_SETTLE_MS);
    expect(dueIdleRecovery(s, dueAt - 1)).toBeNull();
    expect(dueIdleRecovery(s, dueAt)).toBe('poke-burst');
  });

  it('two pokes are just pokes — no recovery scheduled', () => {
    let s = createIdlePoseDirector(0);
    s = noteIdlePoke(s, 1_000);
    s = noteIdlePoke(s, 1_400);
    expect(s.pendingRecovery).toBeNull();
    expect(dueIdleRecovery(s, 1_400 + 10_000)).toBeNull();
  });

  it('pokes outside the burst window restart the count', () => {
    let s = createIdlePoseDirector(0);
    s = noteIdlePoke(s, 1_000);
    s = noteIdlePoke(s, 2_000);
    s = noteIdlePoke(s, 10_000);
    expect(s.pokeBurstCount).toBe(1);
    expect(s.pendingRecovery).toBeNull();
  });

  it('a new poke extends an already-queued burst recovery to the newest recoil', () => {
    let s = createIdlePoseDirector(0);
    s = noteIdlePoke(s, 1_000);
    s = noteIdlePoke(s, 1_500);
    s = noteIdlePoke(s, 2_000);
    s = noteIdlePoke(s, 2_800);
    expect(dueIdleRecovery(s, 2_000 + IDLE_POKE_RECOVERY_SETTLE_MS)).toBeNull();
    expect(dueIdleRecovery(s, 2_800 + IDLE_POKE_RECOVERY_SETTLE_MS)).toBe('poke-burst');
  });

  it('uses at least 3 pokes as the burst threshold', () => {
    expect(IDLE_POKE_BURST_MIN).toBe(3);
  });

  it('clearIdleRecovery resets burst/stress state for the next cycle', () => {
    let s = createIdlePoseDirector(0);
    s = noteIdlePoke(s, 100);
    s = noteIdlePoke(s, 200);
    s = noteIdlePoke(s, 300);
    s = clearIdleRecovery(s);
    expect(s.pendingRecovery).toBeNull();
    expect(s.recoveryAt).toBeNull();
    expect(s.pokeBurstCount).toBe(0);
    expect(s.lastPokeAt).toBeNull();
  });
});

describe('J-209 sustained strange-motion recovery', () => {
  it('tracks stress per frame without allocating a new state until thresholds', () => {
    let s = createIdlePoseDirector(0);
    const started = noteIdleStress(s, 1_000, true);
    expect(started.stressSince).toBe(1_000);
    const same = noteIdleStress(started, 1_500, true);
    expect(same).toBe(started);
    const sustained = noteIdleStress(started, 1_000 + IDLE_STRESS_SUSTAIN_MS, true);
    expect(sustained.stressSustained).toBe(true);
    s = noteIdleStress(sustained, 4_000, false);
    expect(s.pendingRecovery).toBe('strange-motion');
    expect(s.recoveryAt).toBe(4_000 + IDLE_STRESS_RECOVERY_SETTLE_MS);
    expect(dueIdleRecovery(s, 4_000)).toBeNull();
    expect(dueIdleRecovery(s, 4_000 + IDLE_STRESS_RECOVERY_SETTLE_MS)).toBe('strange-motion');
  });

  it('short motion does not schedule recovery', () => {
    let s = createIdlePoseDirector(0);
    s = noteIdleStress(s, 1_000, true);
    s = noteIdleStress(s, 2_000, false);
    expect(s.pendingRecovery).toBeNull();
    expect(dueIdleRecovery(s, 10_000)).toBeNull();
  });

  it('a burst and sustained motion keep the earliest recovery timer', () => {
    let s = createIdlePoseDirector(0);
    s = noteIdlePoke(s, 100);
    s = noteIdlePoke(s, 200);
    s = noteIdlePoke(s, 300);
    const pokeAt = s.recoveryAt!;
    s = noteIdleStress(s, 0, true);
    s = noteIdleStress(s, 3_000, true);
    s = noteIdleStress(s, 3_100, false);
    expect(s.recoveryAt).toBeLessThanOrEqual(pokeAt);
    expect(s.pendingRecovery).toBe('poke-burst');
  });
});

describe('J-209 NPC quiet idle-pose rotation clock', () => {
  it('dwell is full-jitter 10–20 s', () => {
    expect(IDLE_POSE_ROTATE_MIN_MS).toBe(10_000);
    expect(IDLE_POSE_ROTATE_MAX_MS).toBe(20_000);
    expect(pickIdlePoseRotationDelay(() => 0)).toBe(10_000);
    expect(pickIdlePoseRotationDelay(() => 0.5)).toBe(15_000);
    expect(pickIdlePoseRotationDelay(() => 1)).toBe(20_000);
  });

  it('does not fire until 10 s of quiet have passed', () => {
    let s = createIdlePoseDirector(0, () => 0);
    expect(idlePoseRotationDue(s, IDLE_POSE_QUIET_MS - 1)).toBe(false);
    expect(idlePoseRotationDue(s, IDLE_POSE_QUIET_MS)).toBe(true);
    s = noteIdleInteraction(s, 5_000);
    expect(idlePoseRotationDue(s, 5_000 + IDLE_POSE_QUIET_MS - 1)).toBe(false);
    expect(idlePoseRotationDue(s, 5_000 + IDLE_POSE_QUIET_MS)).toBe(true);
  });

  it('10–20 s beats after each rotation, with jitter', () => {
    let s = createIdlePoseDirector(0, () => 0);
    s = noteIdleRotation(s, 10_000, () => 0);
    expect(s.rotationStep).toBe(1);
    expect(idlePoseRotationDue(s, 19_999)).toBe(false);
    expect(idlePoseRotationDue(s, 20_000)).toBe(true);
    s = noteIdleRotation(s, 20_000, () => 1);
    expect(idlePoseRotationDue(s, 39_999)).toBe(false);
    expect(idlePoseRotationDue(s, 40_000)).toBe(true);
  });

  it('speech/performance holds push the quiet gate forward but keep the rotation beat', () => {
    let s = createIdlePoseDirector(0, () => 0);
    s = holdIdleRotation(s, 1_000);
    expect(idlePoseRotationDue(s, 10_999)).toBe(false);
    s = holdIdleRotation(s, 1_100);
    expect(s.lastInteractionAt).toBe(1_000); // throttled <250 ms
    s = holdIdleRotation(s, 5_000);
    expect(idlePoseRotationDue(s, 14_999)).toBe(false);
    expect(idlePoseRotationDue(s, 15_000)).toBe(true);
  });

  it('deferIdleRotation pushes only the next beat, not the candidate step', () => {
    const s = deferIdleRotation(createIdlePoseDirector(0, () => 0), 1_000, () => 0.5);
    expect(s.rotationStep).toBe(0);
    expect(s.nextRotationAt).toBe(1_000 + 15_000);
  });
});

describe('J-209 rotation clip picker keeps the J-081 family guard', () => {
  const pool = [
    'IdleMixamoIdle',
    'IdleMixamoBreathing',
    'IdleMixamoStanding',
    'IdleInnersceneSam',
    'Dance',
    'IdleRpmFStanding001',
    'HelloWave',
  ];

  it('advances only to a different calm stand in the same author family', () => {
    const next = pickIdleRotationClip(pool, 'IdleMixamoIdle', 0);
    expect(next).toBe('IdleMixamoBreathing');
    expect(idleClipFamily(next)).toBe(idleClipFamily('IdleMixamoIdle'));
    expect(idleCrossfadeCompatible('IdleMixamoIdle', next)).toBe(true);
    expect(pickIdleRotationClip(pool, 'IdleMixamoIdle', 1)).toBe('IdleMixamoStanding');
  });

  it('returns null when no same-family calm alternative exists', () => {
    expect(pickIdleRotationClip(pool, 'IdleInnersceneSam', 0)).toBeNull();
    expect(pickIdleRotationClip(['IdleInnersceneSam'], 'IdleInnersceneSam', 0)).toBeNull();
  });

  it('never picks dance / banned / retired / farewell clips or the current clip', () => {
    for (const step of [0, 1, 2, 3]) {
      const next = pickIdleRotationClip(pool, 'IdleMixamoIdle', step);
      expect(next).not.toBe('Dance');
      expect(next).not.toBe('IdleRpmFStanding001');
      expect(next).not.toBe('HelloWave');
      expect(next).not.toBe('IdleMixamoIdle');
    }
  });
});

describe('J-209 wiring — additive re-anchor, recovery and quiet rotation', () => {
  it('Avatar exposes reanchorPoseLayers on the interface and both implementations', () => {
    expect(AVATAR).toMatch(/interface Avatar[\s\S]*?reanchorPoseLayers\(\): void;/);
    expect(AVATAR.match(/reanchorPoseLayers\(\): void \{/g)?.length).toBe(2);
    expect(AVATAR).toContain('this.addSlots.clear();');
    expect(AVATAR).toContain('this.headAddInit = false;');
    expect(AVATAR).toContain('this.planter.clearLean();');
  });

  it('applyStableAdd drops a stale base when a delta returns to zero', () => {
    expect(AVATAR).toContain('slot.init = false;');
    expect(AVATAR).toMatch(/if \(mag < 1e-6\)[\s\S]*?slot\.init = false;[\s\S]*?return;/);
  });

  it('CompanionCanvas accepts pointer/wheel/poke interactions and runs recovery', () => {
    expect(CANVAS).toContain("from '../lib/idle-pose-rotation'");
    expect(CANVAS).toContain('noteIdleInteraction(');
    expect(CANVAS).toContain('noteIdlePoke(');
    expect(CANVAS).toContain('avatar.reanchorPoseLayers();');
    expect(CANVAS).toContain('pokeFallDir.set(0, 0, -1);');
    expect(CANVAS).toContain('pickIdleRotationClip(');
    expect(CANVAS).toContain("'npc-rotate'");
    expect(CANVAS).toContain("'npc-recover'");
    expect(CANVAS).toContain('idlePoseRotationDue(');
    // J-081 speech ownership + family guard stay in front of rotation.
    expect(CANVAS).toContain('if (!singleIdleStand && !speechOwned && now >= idleHoldUntil) nextIdle(FADE.idleRotate);');
    expect(CANVAS).toMatch(/handDrag !== null[\s\S]*?speechOwned[\s\S]*?holdIdleRotation\(idlePoseDirector, now\)/);
  });

  it('ChatPanel quiet rotation listens for canvas interactions', () => {
    expect(CHAT_PANEL).toContain('externalActivityAt');
    expect(CHAT_PANEL).toContain('resetIdleMotion(Math.max(now, externalAt))');
  });
});
