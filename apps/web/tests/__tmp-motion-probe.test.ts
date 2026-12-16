import { it } from 'vitest';
import { resolveContentMotion } from '../lib/content-motion';
import { detectMove } from '../lib/moves';
import { resolveChatAutoIdle } from '../lib/chat-auto-idle';

const replies = [
  '我今日幾好呀，唔錯唔錯，你呢？',
  '你好叻呀，咁快就做完。',
  '我喺度陪住你，慢慢嚟就得喇。',
  '今日天氣幾好，不如出去行下？',
  '恭喜你呀，真係好替你開心。',
  '好啦，晚安，早啲休息。',
];

it('probe reply motion', () => {
  for (const r of replies) {
    const plan = resolveContentMotion({ userText: '你好嗎', assistantText: r, characterId: 'mira' });
    console.log(JSON.stringify({
      r,
      detect: detectMove(r) ?? null,
      move: plan.move ?? null,
      idleClip: plan.idleClip,
      passive: plan.passive,
      auto: resolveChatAutoIdle({ assistantText: r, userText: '你好嗎', characterId: 'mira' }),
    }));
  }
});
