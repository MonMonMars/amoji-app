/**
 * Owner 2026-12-07 — idle roles assigned BY RAIL NUMBER:
 *
 *   "Keep idle pose 7, use it when she is happy.
 *    Keep idle pose 10, normal idle pose. but this is the second choice since
 *    the head move weird like a bird.
 *    Keep idle 12, use this when flowing under the sea. Use this only at the
 *    under sea background.
 *    Keep 17, third choice of idle pose, same head like bird
 *    Keep 19, super relax idle pose, shoulder down."
 *
 * The rail numbers are positions in the committed 27-chip ship set, so these
 * tests pin BOTH the resolved clip id (so a re-order cannot silently re-point a
 * role) and the selection behaviour (happy / under-sea / ranked normal).
 */
import { describe, expect, it } from 'vitest';

import {
  HAPPY_IDLE_CLIP_ID,
  NORMAL_IDLE_RANKED_CLIP_IDS,
  OWNER_IDLE_ROLE_TABLE,
  RELAXED_IDLE_CLIP_ID,
  UNDERSEA_BACKGROUND_IDS,
  UNDERSEA_IDLE_CLIP_ID,
  idleRailNumberFor,
  isUnderseaBackground,
  pickHappyIdle,
  pickRankedNormalIdle,
  pickRelaxedIdle,
  pickUnderseaIdle,
} from '../lib/idle-rail-poses';
import {
  NORMAL_IDLE_RANKED_RAIL_NUMBERS,
  OWNER_HAPPY_IDLE_RAIL_NUMBER,
  OWNER_IDLE_RAIL_CLIP_IDS,
  OWNER_NORMAL_IDLE_DEFAULT_RAIL_NUMBER,
  OWNER_NORMAL_IDLE_THIRD_RAIL_NUMBER,
  OWNER_RELAXED_IDLE_RAIL_NUMBER,
  OWNER_UNDERSEA_IDLE_RAIL_NUMBER,
  idleRailClipIdAt,
} from '../lib/idle-rail-ship-set';
import {
  isHappyMood,
  pickOwnerRoleIdle,
  resolveChatAutoIdle,
} from '../lib/chat-auto-idle';
import { PASSIVE_RELAX_CLIPS } from '../lib/idle-passive-loop';
import { BACKGROUNDS, DEFAULT_PREFS } from '../lib/prefs';

describe('number → role table (left rail numbers)', () => {
  it('keeps the exact five numbers the owner named', () => {
    expect(OWNER_HAPPY_IDLE_RAIL_NUMBER).toBe(7);
    expect(OWNER_NORMAL_IDLE_DEFAULT_RAIL_NUMBER).toBe(10);
    expect(OWNER_UNDERSEA_IDLE_RAIL_NUMBER).toBe(12);
    expect(OWNER_NORMAL_IDLE_THIRD_RAIL_NUMBER).toBe(17);
    expect(OWNER_RELAXED_IDLE_RAIL_NUMBER).toBe(19);
  });

  it('maps each number to the clip that is actually on that chip today', () => {
    // Literal expectations, not just "role === role": a ship-set re-order that
    // moves a role must fail here, not silently change what "happy" plays.
    expect(idleRailClipIdAt(7)).toBe('TaDa');
    expect(idleRailClipIdAt(10)).toBe('IdleRpmFStanding001');
    expect(idleRailClipIdAt(12)).toBe('lib_C120');
    expect(idleRailClipIdAt(17)).toBe('StompAngry');
    expect(idleRailClipIdAt(19)).toBe('Bow');

    expect(HAPPY_IDLE_CLIP_ID).toBe('TaDa');
    expect(UNDERSEA_IDLE_CLIP_ID).toBe('lib_C120');
    expect(RELAXED_IDLE_CLIP_ID).toBe('Bow');
  });

  it('exposes one role table with 7 happy, 10 normal-default, 17 third, 19 relaxed, 12 under-sea only', () => {
    const byNum = new Map(OWNER_IDLE_ROLE_TABLE.map((r) => [r.number, r]));
    expect(byNum.get(7)?.role).toBe('happy');
    expect(byNum.get(10)?.role).toBe('normal-default');
    expect(byNum.get(17)?.role).toBe('normal-third');
    expect(byNum.get(19)?.role).toBe('relaxed');
    expect(byNum.get(12)?.role).toBe('under-sea-only');
    // Exactly the five he named — no invented extra role.
    expect(OWNER_IDLE_ROLE_TABLE).toHaveLength(5);
    for (const row of OWNER_IDLE_ROLE_TABLE) {
      expect(row.clipId).toBe(idleRailClipIdAt(row.number));
    }
  });

  it('did not add or remove any chip — the rail is still 27', () => {
    expect(OWNER_IDLE_RAIL_CLIP_IDS).toHaveLength(27);
    expect(idleRailClipIdAt(0)).toBeNull();
    expect(idleRailClipIdAt(28)).toBeNull();
    // The reverse lookup agrees with the forward one.
    for (let n = 1; n <= 27; n++) {
      expect(idleRailNumberFor(idleRailClipIdAt(n))).toBe(n);
    }
  });
});

describe('ranked normal idle', () => {
  it('is first = owner rail 10 (J-095), second = previous default 26, third = rail 17, and no fourth', () => {
    expect(NORMAL_IDLE_RANKED_RAIL_NUMBERS).toEqual([10, 26, 17]);
    expect(NORMAL_IDLE_RANKED_CLIP_IDS).toHaveLength(3);
    expect(NORMAL_IDLE_RANKED_CLIP_IDS[0]).toBe('IdleRpmFStanding001');
    expect(NORMAL_IDLE_RANKED_CLIP_IDS[1]).toBe('IdleQuaterniusHuman');
    expect(NORMAL_IDLE_RANKED_CLIP_IDS[2]).toBe('StompAngry');
  });

  it('picks the first playable entry, so ONE changed entry changes the pick', () => {
    expect(pickRankedNormalIdle()).toBe('IdleRpmFStanding001');
    // One edit to the list — no other code touched — moves the selection.
    expect(pickRankedNormalIdle(['StompAngry'])).toBe('StompAngry');
    // An unplayable / unknown first entry falls through to the next rank.
    expect(pickRankedNormalIdle(['not-a-real-clip', 'IdleRpmFStanding001']))
      .toBe('IdleRpmFStanding001');
    expect(pickRankedNormalIdle(['not-a-real-clip'])).toBeNull();
  });

  it('falls through 10 → 26 → 17 when the earlier ranks cannot play', () => {
    // Rail 10 itself cannot play → the previous default 26 wins.
    expect(pickRankedNormalIdle(['not-a-real-clip', 'IdleQuaterniusHuman', 'StompAngry']))
      .toBe('IdleQuaterniusHuman');
    // 10 and 26 both unplayable → rail 17 (StompAngry) is still reachable.
    expect(pickRankedNormalIdle(['not-a-real-clip', 'not-a-real-clip', 'StompAngry']))
      .toBe('StompAngry');
    // The shipped ranking keeps rail 26 available below 10, not deleted.
    expect(NORMAL_IDLE_RANKED_RAIL_NUMBERS).toContain(26);
  });

  it('is the neutral-mood pick and is stable across repeated calls', () => {
    const first = pickOwnerRoleIdle({ mood: 'neutral' });
    expect(first).toBe('IdleRpmFStanding001');
    for (let i = 0; i < 5; i++) expect(pickOwnerRoleIdle({ mood: 'neutral' })).toBe(first);
  });
});

describe('happy idle (rail 7)', () => {
  it('is selected for the happy mood signals the app already has', () => {
    expect(pickHappyIdle()).toBe('TaDa');
    // dominantMood()'s MoodId…
    expect(pickOwnerRoleIdle({ mood: 'joy' })).toBe('TaDa');
    // …and feltMood()'s text tag.
    expect(pickOwnerRoleIdle({ mood: 'happy' })).toBe('TaDa');
    // A bare generic joy hint does NOT hijack the idle — the shipped
    // `tests/chat-auto-idle.test.ts` contract still wins (now rail 10, J-095).
    expect(pickOwnerRoleIdle({ emotionHints: { joy: 0.9 } })).toBe('IdleRpmFStanding001');
  });

  it('is never selected by a mood that is not happy', () => {
    for (const mood of ['neutral', 'sad', 'angry', 'surprised', 'relaxed', 'tired', 'anxious']) {
      expect(pickOwnerRoleIdle({ mood }), mood).not.toBe('TaDa');
    }
    expect(pickOwnerRoleIdle({ emotionHints: { joy: 0.2 } })).not.toBe('TaDa');
    expect(isHappyMood('sad')).toBe(false);
  });

  it('resolves through resolveChatAutoIdle without fighting dance / sing', () => {
    expect(resolveChatAutoIdle({ assistantText: 'Sure, tell me more.', mood: 'joy' })).toBe('TaDa');
    // Explicit performance intents still own the body.
    expect(resolveChatAutoIdle({ userText: 'dance for me', assistantText: '好！', mood: 'joy' }))
      .not.toBe('TaDa');
    expect(resolveChatAutoIdle({ userText: '唱首歌', assistantText: '好，我來唱。', mood: 'joy' }))
      .not.toBe('TaDa');
  });
});

describe('under-sea idle (rail 12) is gated on the background id', () => {
  it('has an honest gate list made only of real catalogue ids', () => {
    expect(UNDERSEA_BACKGROUND_IDS.length).toBeGreaterThan(0);
    const ids = new Set(BACKGROUNDS.map((b) => b.id));
    for (const id of UNDERSEA_BACKGROUND_IDS) expect(ids.has(id), id).toBe(true);
    expect(isUnderseaBackground('abyss')).toBe(true);
  });

  it('is never selected for ANY background that is not the under-sea id', () => {
    for (const bg of BACKGROUNDS) {
      if (bg.id === 'abyss') continue;
      expect(pickOwnerRoleIdle({ backgroundId: bg.id }), bg.id).not.toBe('lib_C120');
      expect(resolveChatAutoIdle({ assistantText: 'Sure, tell me more.', backgroundId: bg.id }))
        .not.toBe('lib_C120');
    }
    // No background at all is not an under-sea scene either.
    expect(pickOwnerRoleIdle({ backgroundId: null })).not.toBe('lib_C120');
  });

  it('is selected when the active background IS the under-sea scene', () => {
    expect(pickOwnerRoleIdle({ backgroundId: 'abyss' })).toBe('lib_C120');
    expect(resolveChatAutoIdle({ assistantText: 'Sure, tell me more.', backgroundId: 'abyss' }))
      .toBe('lib_C120');
    expect(pickUnderseaIdle()).toBe('lib_C120');
  });

  it('happy wins over the under-sea scene, and the default pref is not under sea', () => {
    expect(pickOwnerRoleIdle({ mood: 'joy', backgroundId: 'abyss' })).toBe('TaDa');
    expect(BACKGROUNDS.some((b) => b.id === DEFAULT_PREFS.background)).toBe(true);
    expect(isUnderseaBackground(DEFAULT_PREFS.background)).toBe(false);
  });
});

describe('relaxed idle (rail 19)', () => {
  it('is the settled ambient tail', () => {
    expect(pickRelaxedIdle()).toBe('Bow');
    // Both lines empty = the room has settled after a turn.
    expect(resolveChatAutoIdle({ assistantText: '', userText: '' })).toBe('Bow');
    // Joined the quiet rotation as the relaxed tail without displacing the
    // near-still stands that still win the first frame.
    expect(PASSIVE_RELAX_CLIPS).toContain('Bow');
  });
});
