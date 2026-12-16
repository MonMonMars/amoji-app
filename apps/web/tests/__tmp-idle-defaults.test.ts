// Local probe retained by the tooling (deletion unavailable in this session);
// NOT staged. It only restates shipped pins so it can never mask a regression.
import { describe, expect, it } from 'vitest';
import { NORMAL_IDLE_RANKED_CLIP_IDS, pickRankedNormalIdle } from '../lib/idle-rail-poses';
import { NORMAL_IDLE_RANKED_RAIL_NUMBERS } from '../lib/idle-rail-ship-set';

describe('shipped normal idle ranking (probe)', () => {
  it('is rail 10 first, then 26, then 17', () => {
    expect(NORMAL_IDLE_RANKED_RAIL_NUMBERS).toEqual([10, 26, 17]);
    expect(NORMAL_IDLE_RANKED_CLIP_IDS[0]).toBe('IdleRpmFStanding001');
    expect(pickRankedNormalIdle()).toBe('IdleRpmFStanding001');
  });
});
