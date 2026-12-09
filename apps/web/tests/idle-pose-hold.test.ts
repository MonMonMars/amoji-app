// J-081 — one stance per reply while her line is being voiced.
//
// Owner, 2026-12-09 on his phone, first test of the always-on rewrite:
//   「And the Chinese keep jumping its idle pose.」
// The body did not hold a stance while a Cantonese / Mandarin reply played; it
// was re-seated at reply-pipeline boundaries (the content-idle prop, the
// Thinking cue clearing, a performance ending) — all of which land while TTS
// is still speaking, because the reply is split into sentence jobs.
//
// `lib/idle-pose-hold.ts` is the decision seam: automatic stance requests park
// while speech owns the body and land once at the reply boundary; owner picks
// and gestures never wait. These tests pin that contract, then pin the canvas
// wiring that uses it.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  createPoseHold,
  createPoseTrace,
  flushPoseHold,
  poseHeldForMs,
  recordPoseChange,
  requestPoseChange,
  type PoseHoldState,
} from '../lib/idle-pose-hold';
import { resolveContentMotion } from '../lib/content-motion';
import { idleClipPinsCanvas } from '../lib/idle-v2-visible';
import { OWNER_IDLE_RAIL_CLIP_IDS, idleRailClipIdAt } from '../lib/idle-rail-ship-set';
import { OWNER_POSE_PICK_IDS } from '../lib/pose-picker';

const HERE = import.meta.dirname;
const CANVAS = readFileSync(join(HERE, '../components/CompanionCanvas.tsx'), 'utf8');

/**
 * One frame of the canvas' stance decision, in the order CompanionCanvas runs
 * it: request (only when the prop differs from the stance on stage), then the
 * reply-boundary flush. Returns how many stance changes the body made.
 */
function frame(
  state: PoseHoldState,
  request: { clipId: string; source: 'automatic' | 'gesture' | 'owner' } | null,
  ctx: { speaking: boolean; current: string | null; now: number },
): { state: PoseHoldState; applied: string[]; held: boolean } {
  let next = state;
  const applied: string[] = [];
  let held = false;
  if (request && request.clipId !== ctx.current) {
    const decision = requestPoseChange(next, request, {
      speechOwned: ctx.speaking,
      currentClipId: ctx.current,
      now: ctx.now,
    });
    next = decision.state;
    if (decision.apply && decision.clipId) applied.push(decision.clipId);
    held = decision.deferred;
  }
  const flush = flushPoseHold(next, {
    speechOwned: ctx.speaking,
    currentClipId: applied.length ? applied[applied.length - 1]! : ctx.current,
  });
  next = flush.state;
  if (flush.applyClipId) applied.push(flush.applyClipId);
  return { state: next, applied, held };
}

describe('idle pose hold — one stance for the whole reply', () => {
  it('holds one stance across N spoken segments (one reply, four sentence jobs)', () => {
    // A Cantonese reply split into four TTS jobs. The room asks for a new
    // stance as each sentence starts — that is exactly the mid-line request.
    const segments = ['我今日幾好呀，', '唔錯唔錯，', '你都幾好嗎？', '得閒再傾啦。'];
    let state = createPoseHold();
    let current = 'IdleQuaterniusHuman';
    const changes: string[] = [];

    for (let i = 0; i < segments.length; i++) {
      // 10 frames per segment, the canvas re-asking every frame while the
      // prop differs from the stance on stage.
      for (let f = 0; f < 10; f++) {
        const out = frame(
          state,
          { clipId: `stance-${i}`, source: 'automatic' },
          { speaking: true, current, now: i * 1000 + f * 16 },
        );
        state = out.state;
        changes.push(...out.applied);
        if (out.applied.length) current = out.applied[out.applied.length - 1]!;
      }
      expect(state.pendingClipId).toBe(`stance-${i}`);
    }

    // Nothing moved while the line was voiced.
    expect(changes).toEqual([]);
    expect(state.deferredCount).toBe(4);

    // The reply boundary (queue drained): the newest request lands once.
    const boundary = frame(state, null, { speaking: false, current, now: 9_000 });
    expect(boundary.applied).toEqual(['stance-3']);
    expect(boundary.state.pendingClipId).toBeNull();

    // A second silent frame does not re-apply anything.
    const after = frame(boundary.state, null, { speaking: false, current: 'stance-3', now: 9_016 });
    expect(after.applied).toEqual([]);
  });

  it('a new reply still changes the stance', () => {
    let state = createPoseHold();
    // Reply 1 lands its stance at the boundary.
    state = frame(state, { clipId: 'calm', source: 'automatic' }, {
      speaking: false, current: 'IdleQuaterniusHuman', now: 100,
    }).state;
    // Reply 2, silent, new stance → applied immediately.
    const out = frame(state, { clipId: 'happy', source: 'automatic' }, {
      speaking: false, current: 'calm', now: 200,
    });
    expect(out.applied).toEqual(['happy']);
  });

  it('a deliberate gesture lands mid-line', () => {
    const out = frame(createPoseHold(), { clipId: 'Cheer', source: 'gesture' }, {
      speaking: true, current: 'calm', now: 100,
    });
    expect(out.applied).toEqual(['Cheer']);
  });

  it('an owner rail pick lands mid-line, exactly as before J-081', () => {
    const out = frame(createPoseHold(), { clipId: 'lib_C121', source: 'owner' }, {
      speaking: true, current: 'calm', now: 100,
    });
    expect(out.applied).toEqual(['lib_C121']);
  });

  it('a re-ask on the next frame does not inflate the parked run', () => {
    let state = requestPoseChange(
      createPoseHold(),
      { clipId: 'happy', source: 'automatic' },
      { speechOwned: true, currentClipId: 'calm', now: 500 },
    ).state;
    for (let i = 0; i < 30; i++) {
      state = requestPoseChange(
        state,
        { clipId: 'happy', source: 'automatic' },
        { speechOwned: true, currentClipId: 'calm', now: 500 + i },
      ).state;
    }
    expect(state.deferredCount).toBe(1);
    expect(poseHeldForMs(state, 800)).toBe(300);
  });

  it('asking for the stance already on stage settles the parked run', () => {
    const parked = requestPoseChange(
      createPoseHold(),
      { clipId: 'happy', source: 'automatic' },
      { speechOwned: true, currentClipId: 'calm', now: 0 },
    );
    expect(parked.deferred).toBe(true);
    const settled = requestPoseChange(
      parked.state,
      { clipId: 'calm', source: 'automatic' },
      { speechOwned: true, currentClipId: 'calm', now: 10 },
    );
    expect(settled.apply).toBe(false);
    expect(settled.state.pendingClipId).toBeNull();
  });

  it('flush never lands a stance under a voiced line', () => {
    const parked = requestPoseChange(
      createPoseHold(),
      { clipId: 'happy', source: 'automatic' },
      { speechOwned: true, currentClipId: 'calm', now: 0 },
    );
    const stillSpeaking = flushPoseHold(parked.state, { speechOwned: true, currentClipId: 'calm' });
    expect(stillSpeaking.applyClipId).toBeNull();
    expect(stillSpeaking.state.pendingClipId).toBe('happy');
  });

  it('a gesture aimed at the clip already on stage is a no-op', () => {
    const out = frame(createPoseHold(), { clipId: 'Cheer', source: 'gesture' }, {
      speaking: true, current: 'Cheer', now: 100,
    });
    expect(out.applied).toEqual([]);
  });
});

describe('the real reply pipeline asks for a stance mid-line', () => {
  it('a Cantonese reply with 唔錯 resolves to a non-passive stance that pins the canvas', () => {
    const plan = resolveContentMotion({ assistantText: '我今日幾好呀，唔錯唔錯，你呢？' });
    // This is why Chinese surfaced it: ordinary Cantonese words score as an
    // emotion move, `passive` goes false, and ChatPanel pins the canvas clip
    // the moment the reply text arrives — i.e. while the first sentence is
    // already playing.
    expect(plan.passive).toBe(false);
    expect(plan.move).toBe('cheer');
    expect(plan.idleClip).toBeTruthy();
    expect(idleClipPinsCanvas(plan.idleClip, plan.passive)).toBe(true);

    // Fed through the hold on the same line, that pin is parked, not applied.
    const out = frame(createPoseHold(), { clipId: plan.idleClip!, source: 'automatic' }, {
      speaking: true, current: 'Thinking', now: 0,
    });
    expect(out.applied).toEqual([]);
    expect(out.state.pendingClipId).toBe(plan.idleClip);
  });
});

describe('CompanionCanvas wiring', () => {
  it('decides stance changes through lib/idle-pose-hold', () => {
    expect(CANVAS).toContain("from '../lib/idle-pose-hold'");
    expect(CANVAS).toContain('requestPoseChange(');
    expect(CANVAS).toContain('flushPoseHold(');
    expect(CANVAS).toContain('ownerPoseChoice(');
    expect(CANVAS).toContain('speechOwned');
  });

  it('reads speech ownership from the live line queue, not just audible audio', () => {
    expect(CANVAS).toMatch(/const speechOwned = isSpeaking\(\) \|\| speechPending\(\);/);
  });

  it('holds the Thinking cue and the quiet rotation while she speaks', () => {
    expect(CANVAS).toContain('if (!speechOwned && idleClipId !== thinkClip && !thinkMiss)');
    expect(CANVAS).toContain('if (!singleIdleStand && !speechOwned && now >= idleHoldUntil) nextIdle(FADE.idleRotate);');
  });

  it('a performance ending returns to the held stance, never advances the rotation', () => {
    expect(CANVAS).toContain('returnToHeldIdle(');
    expect(CANVAS).not.toContain('if (!gameView) nextIdle(FADE.perfEnd);');
    expect(CANVAS).toContain('if (!gameView) returnToHeldIdle(FADE.perfEnd, \'move-end\');');
    // Soft re-entry for the same stance — a reset() would snap frame 0 mid-line.
    expect(CANVAS).toContain('idleAction.setEffectiveWeight(0);');
    expect(CANVAS).toContain('idleAction.fadeIn(fade);');
  });

  it('publishes the stance trace for the next phone report', () => {
    expect(CANVAS).toContain('__amojiPoseTrace');
    expect(CANVAS).toContain('recordPoseChange(poseTrace,');
  });
});

describe("the owner's pose rail is untouched (proves J-082 changed no pose)", () => {
  // A literal copy of the committed 27-chip ship set, in rail order. This is
  // deliberately a SECOND copy of the roster: the owner has lost poses to
  // well-meaning cleanups repeatedly (8/9/10/12/17/19 especially), so a
  // re-order or a dropped chip must fail here in the pose lane and not only in
  // the rail tests the cleanup might also be editing.
  const ROSTER = [
    'lib_C113', 'lib_C114', 'lib_C111', 'ThumbsUp', 'Cheer', 'YesCheer', 'TaDa',
    'lib_C158', 'lib_C159',
    'IdleRpmFStanding001', 'IdleInnersceneSam',
    'lib_C120', 'lib_C121', 'lib_C122', 'lib_C123', 'lib_C146',
    'StompAngry', 'PlayPunch', 'Bow',
    'lib_C112', 'lib_C25', 'Thinking', 'lib_C42',
    'Relax', 'IdleMixamoArmStretch', 'IdleQuaterniusHuman', 'lib_C04',
  ];

  it('keeps all 27 chips, in the same order', () => {
    expect([...OWNER_IDLE_RAIL_CLIP_IDS]).toEqual(ROSTER);
    expect(OWNER_IDLE_RAIL_CLIP_IDS).toHaveLength(27);
  });

  it('keeps the five numbers he named on exactly the same clips', () => {
    expect(idleRailClipIdAt(7)).toBe('TaDa');
    expect(idleRailClipIdAt(10)).toBe('IdleRpmFStanding001');
    expect(idleRailClipIdAt(12)).toBe('lib_C120');
    expect(idleRailClipIdAt(17)).toBe('StompAngry');
    expect(idleRailClipIdAt(19)).toBe('Bow');
    // The two he kept pinned, next to each other. DO NOT MOVE.
    expect(idleRailClipIdAt(8)).toBe('lib_C158');
    expect(idleRailClipIdAt(9)).toBe('lib_C159');
  });

  it('keeps his ordered pose preview picks', () => {
    expect([...OWNER_POSE_PICK_IDS]).toEqual([
      'lib_C112', 'lib_C113', 'lib_C114', 'lib_C118', 'lib_C119',
      'lib_C121', 'lib_C197', 'lib_C198', 'lib_C165',
    ]);
  });
});

describe('pose trace', () => {
  it('counts real changes and keeps a bounded window', () => {
    const trace = createPoseTrace();
    for (let i = 0; i < 30; i++) {
      recordPoseChange(trace, {
        at: i, from: `a${i}`, to: `a${i + 1}`, source: 'test', heldMs: 0,
      });
    }
    expect(trace.changes).toBe(30);
    expect(trace.entries).toHaveLength(24);
    expect(trace.entries[trace.entries.length - 1]!.to).toBe('a30');
  });
});
