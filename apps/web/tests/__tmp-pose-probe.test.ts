import { it } from 'vitest';
import { listEnabledIdleClipIds, listEnabledNums } from '../lib/idle-enabled';
import { idleV2NearStillOnly, orderIdleV2VisibleClips } from '../lib/idle-v2-visible';
import { orderIdleClips } from '../lib/personality';
import { playableIdles } from '../lib/idle-library';

it('probe pose order', () => {
  const enabled = listEnabledIdleClipIds();
  const nums = listEnabledNums();
  const all = playableIdles().map((e) => e.clipId);
  const order = orderIdleV2VisibleClips(enabled);
  const orderLegacy = orderIdleClips(enabled, 'probe', 'female');
  console.log('enabledNums', JSON.stringify(nums));
  console.log('enabledClips', JSON.stringify(enabled));
  console.log('v2Order', JSON.stringify(order));
  console.log('nearStillOnly(enabled)', idleV2NearStillOnly(enabled));
  console.log('nearStillOnly(v2Order)', idleV2NearStillOnly(order));
  console.log('singleIdleStand', order.length <= 1 || idleV2NearStillOnly(order));
  console.log('legacyOrderLen', orderLegacy.length);
  console.log('allPlayableCount', all.length);
});
