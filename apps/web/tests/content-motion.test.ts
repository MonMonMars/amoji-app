import { describe, expect, it } from 'vitest';
import {
  resolveContentMotion,
  moodHintsFromText,
  dominantContentMood,
  detectContentMove,
  preferredPerfIdleForContent,
} from '../lib/content-motion';
import { resolvePerfMotion } from '../lib/performance-motion';

describe('content-driven motion director (not LLM)', () => {
  it('maps dance / sing / goodbye from chat text', () => {
    expect(resolveContentMotion({ userText: '來跳舞吧' }).move).toBe('dance');
    expect(resolveContentMotion({ userText: '唱首歌' }).move).toBe('sing');
    expect(resolveContentMotion({ userText: '拜拜，遲啲見' }).move).toBe('goodbye');
  });

  it('picks thinking idle while generating', () => {
    const plan = resolveContentMotion({ thinking: true });
    expect(plan.idleClip).toBe('Thinking');
    expect(plan.move).toBeUndefined();
  });

  it('open greet stays passive (no wave / no dance)', () => {
    const plan = resolveContentMotion({ openGreet: true, assistantText: '你好呀' });
    expect(plan.move).toBeUndefined();
    expect(plan.idleClip).toBeTruthy();
    expect(plan.idleClip).not.toBe('HelloWave');
    expect(plan.passive).toBe(true);
  });

  it('ordinary Q&A stays calm — no sticky dance from joy words alone', () => {
    const plan = resolveContentMotion({
      userText: '今日天氣點呀？',
      assistantText: '今日多雲，好開心呀。',
    });
    expect(plan.move).toBeUndefined();
    expect(plan.idleClip).toBeTruthy();
    expect(plan.idleClip).not.toBe('lib_C113');
  });

  it('weather / news / story talk uses calm look/breathe idle, not dance', () => {
    const calm = [
      'IdleQuaterniusHuman',
      'IdleRpmFStanding001',
      'IdleRpmMStanding001',
      'IdleInnersceneSam',
      'Thinking',
    ];
    const weather = resolveContentMotion({
      userText: '今日天氣點呀？',
      assistantText: '今日多雲，大概 26 度，帶件薄外套，take care。',
    });
    expect(weather.move).toBeUndefined();
    expect(calm).toContain(weather.idleClip);
    expect(weather.idleClip).not.toMatch(/^lib_C11[1234]$/);

    const news = resolveContentMotion({
      userText: '讀新聞俾我聽',
      assistantText: '有條趣聞：街坊貓咪贏咗比賽。',
    });
    expect(news.move).toBeUndefined();
    expect(news.idleClip).not.toMatch(/^lib_C11[1234]$/);

    const story = resolveContentMotion({
      userText: '講個小故事',
      assistantText: '從前有一隻小貓，好鍾意晒太陽……',
    });
    expect(story.move).toBeUndefined();
    expect(story.idleClip).not.toMatch(/^lib_C11[1234]$/);
  });

  it('assistant dance offer after weather does not start a dance move', () => {
    const plan = resolveContentMotion({
      userText: '今日天氣點呀？',
      assistantText: '今日多雲。Want to see me dancing later?',
    });
    expect(plan.move).toBeUndefined();
    expect(plan.idleClip).not.toMatch(/^lib_C11[1234]$/);
  });

  it('cheer / clap emotion beats fire from assistant reply text', () => {
    expect(detectContentMove('我考完試喇', '加油！你做得好好！')).toBe('cheer');
    expect(detectContentMove('我升職喇', '恭喜你！鼓掌！')).toBe('clap');
    expect(resolveContentMotion({
      userText: '我考完試喇',
      assistantText: '加油！你做得好好！',
    }).move).toBe('cheer');
  });

  it('activity moves stay user-only; assistant dance wording alone does not move', () => {
    expect(detectContentMove('今日天氣點', '好呀，我跳舞畀你睇！')).toBeUndefined();
    expect(detectContentMove('來跳舞吧', '好呀！')).toBe('dance');
  });

  it('dance / sing prefer performance-motion shortlist; the owner sing pick leads', () => {
    const dance = resolveContentMotion({ userText: '來跳舞吧', assistantText: '好！' });
    expect(dance.move).toBe('dance');
    const dancePref = preferredPerfIdleForContent('dance', '來跳舞吧');
    expect(dancePref).toBeTruthy();
    expect(dance.idleClip).toBe(dancePref);

    const soft = resolveContentMotion({
      userText: 'sing a soft ballad for me',
      assistantText: '好，我唱。',
    });
    expect(soft.move).toBe('sing');
    const softProfile = resolvePerfMotion({
      id: 'content-song',
      kind: 'song',
      style: 'soft ballad',
    });
    // Style shortlist still leads when the owner ticked no sing clip.
    expect(softProfile.preferredClipIds[0]).toBe('lib_C112');
    // His 採用 IdleMixamoHappy is a curated `sing` row, so it IS his chosen
    // sing body and must play (lib/owner-perf-body.ts). Before that read he
    // fell through to the hand-less lib_C116/C117/C128 shortlist.
    expect(soft.idleClip).toBe('IdleMixamoHappy');
  });

  it('session farewell pins goodbye + HelloWave', () => {
    const plan = resolveContentMotion({
      sessionFarewell: true,
      assistantText: '拜拜',
    });
    expect(plan.move).toBe('goodbye');
    expect(plan.idleClip).toBe('HelloWave');
  });

  it('derives mood hints from text lexicon, not requiring LLM tags', () => {
    const hints = moodHintsFromText('I am so happy and excited today!');
    expect(hints).toBeTruthy();
    expect(Object.keys(hints!).length).toBeGreaterThan(0);
  });

  it('raises face floor for strong joy / sadness lexical hits (content path)', () => {
    const joy = moodHintsFromText('I am so happy and wonderful today!');
    expect(joy?.joy).toBeGreaterThanOrEqual(0.72);
    expect(joy?.joy).toBeLessThanOrEqual(0.95);

    const sad = moodHintsFromText('I feel so sad and unhappy, I want to cry');
    expect(sad?.sadness).toBeGreaterThanOrEqual(0.72);

    const planJoy = resolveContentMotion({
      userText: 'tell me something',
      assistantText: 'Yay! I am so happy and excited for you!',
    });
    expect(planJoy.moodHints?.joy ?? 0).toBeGreaterThanOrEqual(0.72);
    expect(dominantContentMood(planJoy.moodHints)).toBe('joy');

    const planSad = resolveContentMotion({
      userText: 'how are you',
      assistantText: 'I feel sad and unhappy today…',
    });
    expect(planSad.moodHints?.sadness ?? 0).toBeGreaterThanOrEqual(0.72);
  });

  it('does not let joy words alone hijack weather calm idle', () => {
    const weather = resolveContentMotion({
      userText: '今日天氣點呀？',
      assistantText: '今日多雲，好開心呀。',
    });
    expect(weather.moodHints?.joy).toBeGreaterThan(0);
    expect(weather.idleClip).not.toBe('TaDa');
  });

  it('prefers user intent over assistant wording for moves', () => {
    const plan = resolveContentMotion({
      userText: '彈鋼琴',
      assistantText: '好呀，我跳舞畀你睇！',
    });
    expect(plan.move).toBe('piano');
  });

  it('assistant mentioning dance does not start a move on topical talk', () => {
    const plan = resolveContentMotion({
      userText: '今日天氣點呀？',
      assistantText: '好呀，我跳舞畀你睇！今日多雲。',
    });
    expect(plan.move).toBeUndefined();
  });
});
