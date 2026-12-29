// Owner 2026-12-07 intent routing.
//
// 跳隻舞嚟睇下 → 我喺度㗎 / 慢慢嚟 was the bug: the Cantonese counter 隻 was
// missing from every dance regex, so the dance ask fell through to ordinary
// chat and the zero-latency bank answered as if the owner had gone quiet.
//
// These tests pin the three verbs to the three motions:
//   跳隻舞 / 跳舞 / dance   → dance + dance clip
//   唱首歌 / 唱隻歌 / sing  → song from the owner catalogue + Sing clip
//   播歌 / 聽歌 / play music → listen track + his dance picks (never Sing;
//                              J-230: listening to music DANCES)

import { describe, expect, it } from 'vitest';
import { localFallbackReply } from '../lib/client-chat';
import { danceReplyLine, isIdleWaitReply, musicMotionClipIds } from '../lib/music-rail-catalog';
import { detectContentMove } from '../lib/content-motion';
import { resolveMusicAsk } from '../lib/music-ask';
import { detectMove, MOVE_TRIGGERS } from '../lib/moves';

const FORBIDDEN = /我喺度[㗎喎呀]|慢慢嚟|唔使急/;

describe('dance intent — 隻 is a counter, not noise', () => {
  for (const text of ['跳隻舞嚟睇下', '跳只舞', '跳隻舞', '跳舞', '跳個舞', '跳支舞', '跳番隻舞', 'dance', 'let us dance', 'ダンス']) {
    it(`detects dance: ${text}`, () => {
      expect(detectMove(text)).toBe('dance');
      expect(MOVE_TRIGGERS.dance.test(text)).toBe(true);
      expect(resolveMusicAsk(text).kind).toBe('dance');
      expect(resolveMusicAsk(text).matched).toBe(true);
    });
  }

  it('the verbatim complaint maps to dance, not to a silent fallback', () => {
    expect(detectMove('跳隻舞嚟睇下')).toBe('dance');
    expect(detectContentMove('跳隻舞嚟睇下', '我喺度㗎，慢慢嚟')).toBe('dance');
    // The old fallback reply must never survive a dance turn.
    const fallback = localFallbackReply('跳隻舞嚟睇下', 'yue');
    expect(fallback.reply).not.toMatch(FORBIDDEN);
    expect(isIdleWaitReply(fallback.reply)).toBe(false);
    expect(fallback.reply).toBe(danceReplyLine('yue'));
  });

  it('a dance result asks for a dance clip, not the sing clip', () => {
    const motion = musicMotionClipIds('dance');
    expect(motion.preferred[0]).toBe('lib_C113');
    expect(motion.preferred).not.toContain('Sing');
  });
});

describe('sing intent — his catalogue, his singing motion', () => {
  for (const text of ['唱首歌嚟聽下', '唱首歌', '唱隻歌', '唱只歌', '唱支歌', '唱歌', 'sing', 'sing a song', 'カラオケ']) {
    it(`detects sing: ${text}`, () => {
      expect(detectMove(text)).toBe('sing');
      expect(resolveMusicAsk(text).kind).toBe('song');
    });
  }

  it('a sing result asks for the Sing clip', () => {
    expect(musicMotionClipIds('sing').preferred[0]).toBe('Sing');
  });
});

describe('listen intent — music to listen, never a sing performance', () => {
  for (const text of ['播歌', '播隻歌', '播首歌', '播啲音樂', '播點音樂', '聽歌', '聽首歌', 'play music', 'listen to a song']) {
    it(`detects listen: ${text}`, () => {
      const ask = resolveMusicAsk(text);
      expect(ask.matched).toBe(true);
      expect(ask.kind).toBe('music');
      expect(ask.listenOnly).not.toBe(true);
      // Listening must not be mistaken for singing.
      expect(detectMove(text)).not.toBe('sing');
    });
  }

  it('a listen result asks for his dance move and never for Sing', () => {
    const motion = musicMotionClipIds('listen');
    expect(motion.preferred[0]).toBe('lib_C113');
    expect(motion.preferred).toContain('lib_C112');
    expect(motion.preferred).not.toContain('Sing');
    expect(motion.fallback).not.toContain('Sing');
  });

  it('an explicit "just listen" ask keeps the calm idle switch', () => {
    expect(resolveMusicAsk('只想聽歌，唔好跳').listenOnly).toBe(true);
  });
});
