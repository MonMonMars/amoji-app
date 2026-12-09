/**
 * INTERRUPTION POLICY BY CONTENT CLASS (owner, 2026-12-09).
 *
 * 「The character stop talking when [the user] talk. … For the singing or music
 *  playing. The music and song should never stop and keep going whatever the
 *  user talk, it stop only when user say the word stop. For the news and story
 *  telling, … end the story and news first. And answer the new question later.
 *  Unless the user say stop.」
 *
 * This file tests the TABLE, not the phone:
 *
 *   conversation + speech      → interrupt (resume on backchannel, switch on a question)
 *   conversation + stop word   → stop, no resume
 *   music + speech             → ignore (music keeps playing)
 *   music + stop word          → stop
 *   news/story + speech        → queue, content runs to the end
 *   news/story + stop word     → stop and discard the rest
 */
import { describe, expect, it } from 'vitest';

import {
  BACKCHANNELS,
  STOP_WORDS,
  coalesceQueued,
  decideInterruption,
  estimateReadMs,
  isBackchannel,
  isNewsReadLine,
  isStopWord,
  type PendingAnswer,
} from '../lib/mic-interruption';

describe('conversation', () => {
  it('a new question stops her and switches to his question', () => {
    const d = decideInterruption({
      playing: 'conversation',
      utterance: '你今日去咗邊度食飯呀',
      lastCompanionLine: '我今日留咗喺屋企整蛋糕。',
    });
    expect(d.action).toBe('interrupt-switch');
    expect(d.stopsAudio).toBe(true);
    expect(d.mayResume).toBe(false);
  });

  it('a backchannel stops her but resumes at the next unplayed segment', () => {
    const d = decideInterruption({
      playing: 'conversation',
      utterance: '嗯',
      lastCompanionLine: '我今日留咗喺屋企整蛋糕。',
    });
    expect(d.action).toBe('interrupt-resume');
    expect(d.mayResume).toBe(true);
  });

  it('a stop word stops her and never resumes', () => {
    const d = decideInterruption({ playing: 'conversation', utterance: '停' });
    expect(d.action).toBe('stop');
    expect(d.mayResume).toBe(false);
  });
});

describe('song / music', () => {
  it('speech NEVER interrupts — the music keeps playing', () => {
    const d = decideInterruption({
      playing: 'music',
      utterance: '呢首歌好好聽喎，你幾時學識唱㗎',
    });
    expect(d.action).toBe('ignore');
    expect(d.stopsAudio).toBe(false);
    expect(d.queues).toBe(false);
  });

  it('a whole-utterance stop word stops the audio', () => {
    expect(decideInterruption({ playing: 'music', utterance: '停' }).action).toBe('stop');
    expect(decideInterruption({ playing: 'music', utterance: 'stop' }).action).toBe('stop');
    expect(decideInterruption({ playing: 'music', utterance: '唔好唱' }).action).toBe('stop');
  });

  it('a near-miss inside a longer sentence does NOT stop the music', () => {
    for (const near of ['唔停', 'stop 唔好呀', '我唔想停呢首歌', '呢首歌唔停得', '停一停先，我想聽埋']) {
      expect(isStopWord(near)).toBe(false);
      expect(decideInterruption({ playing: 'music', utterance: near }).action).toBe('ignore');
    }
  });
});

describe('news / story', () => {
  it('speech does not interrupt: the content runs to the end and his line queues', () => {
    for (const playing of ['news', 'story'] as const) {
      const d = decideInterruption({ playing, utterance: '我想問你頭先講咩' });
      expect(d.action).toBe('queue');
      expect(d.stopsAudio).toBe(false);
      expect(d.queues).toBe(true);
    }
  });

  it('a stop word stops and discards the rest', () => {
    for (const playing of ['news', 'story'] as const) {
      const d = decideInterruption({ playing, utterance: 'stop' });
      expect(d.action).toBe('stop');
      expect(d.stopsAudio).toBe(true);
      expect(d.queues).toBe(false);
    }
  });
});

describe('the stop-word predicate', () => {
  it('accepts the whole-utterance forms, with punctuation or a particle', () => {
    for (const stop of ['stop', 'Stop!', 'stop it', 'STOP NOW', '停', '停。', '停啦', '停止', '收聲', '唔好講', 'shut up']) {
      expect(isStopWord(stop)).toBe(true);
    }
  });

  it('rejects every near-miss, including a stop word embedded in a sentence', () => {
    for (const near of ['唔停', 'stop 唔好呀', '我唔想停呢首歌', '你可唔可以唔好講咁多嘢呀，好煩', 'stop the music please now']) {
      expect(isStopWord(near)).toBe(false);
    }
  });

  it('keeps its word lists in one collection per language', () => {
    expect(STOP_WORDS.yue.length).toBeGreaterThan(0);
    expect(STOP_WORDS.en.length).toBeGreaterThan(0);
    expect(new Set([...STOP_WORDS.yue, ...STOP_WORDS.en])).toBeInstanceOf(Set);
  });
});

describe('backchannel vs new question', () => {
  it('acknowledgements are backchannel', () => {
    for (const ack of BACKCHANNELS) {
      expect(isBackchannel(ack, '我今日留咗喺屋企整蛋糕。')).toBe(true);
    }
  });

  it('a question is never a backchannel, however short', () => {
    expect(isBackchannel('咩話？', '我今日留咗喺屋企整蛋糕。')).toBe(false);
    expect(isBackchannel('點解', '我今日留咗喺屋企整蛋糕。')).toBe(false);
    expect(isBackchannel('why?', 'I stayed home today.')).toBe(false);
  });

  it('an echo of her last words counts as a backchannel', () => {
    expect(isBackchannel('整蛋糕', '我今日留咗喺屋企整蛋糕。')).toBe(true);
  });
});

describe('one pending answer under a story/news read', () => {
  it('keeps the latest question and never stacks a pile', () => {
    const a: PendingAnswer = { text: '第一條問題', at: 1, playing: 'story' };
    const b: PendingAnswer = { text: '第二條問題', at: 2, playing: 'story' };
    const c: PendingAnswer = { text: '最後一條問題', at: 3, playing: 'story' };
    let pending = coalesceQueued(null, a);
    pending = coalesceQueued(pending, b);
    pending = coalesceQueued(pending, c);
    expect(pending.text).toBe('最後一條問題');
    expect(pending.at).toBe(3);
  });

  it('an identical repeat does not re-date the prompt', () => {
    const a: PendingAnswer = { text: '同一個問題', at: 10, playing: 'news' };
    expect(coalesceQueued(a, { ...a, at: 20 })).toBe(a);
  });
});

describe('news read detection', () => {
  it('a long live tell is a read; a short remark is still a conversation', () => {
    const long = '今日香港天氣大致多雲，有幾陣驟雨，氣溫介乎二十六至三十度，吹和緩東風，海面有湧浪，外出記得帶傘，亦要留意天文台最新消息。下晝轉吹清勁偏東風，離岸及高地間中吹強風，周末氣溫略為下降，早晚有幾陣薄霧。';
    expect(isNewsReadLine(long, true)).toBe(true);
    expect(isNewsReadLine(long, false)).toBe(false);
    expect(isNewsReadLine('今日好熱喎', true)).toBe(false);
  });

  it('estimates a bounded read window', () => {
    expect(estimateReadMs('短')).toBeGreaterThanOrEqual(4_000);
    expect(estimateReadMs('字'.repeat(50_000))).toBe(180_000);
  });
});
