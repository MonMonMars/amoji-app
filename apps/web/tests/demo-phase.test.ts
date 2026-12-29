import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  DEMO_PHASE_BUTTONS,
  asDemoLang,
  demoPhaseLabel,
  demoPhasePrimaryPrompt,
  demoPhasePrompt,
  demoPhasePromptCount,
  shuffledDemoPhaseButtons,
} from '../lib/demo-phase';
import { detectMove } from '../lib/moves';
import { detectExercise } from '../lib/exercises';
import { DUET_TRIGGER, MEAL_TOGETHER_TRIGGER } from '../lib/activities';
import { detectActionGame } from '../lib/minigames';
import { wantsLongCompanionReply } from '../lib/topic-suggestions';
import { detectMusicStyle } from '../lib/music-catalog';
import { detectWeatherFocus, planTools } from '../lib/live-tools';
import { isTopicalContentTurn } from '../lib/skill-offer-guard';
import { musicAskListenOnly, resolveMusicAsk } from '../lib/music-ask';

const PANEL = fs.readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../components/ChatPanel.tsx'),
  'utf8',
);

describe('demo-phase buttons', () => {
  it('ships a short horizontal tutorial set', () => {
    expect(DEMO_PHASE_BUTTONS.length).toBeGreaterThanOrEqual(14);
    expect(DEMO_PHASE_BUTTONS.map((b) => b.id)).toEqual(
      expect.arrayContaining([
        'weather',
        'news',
        'time',
        'aiNews',
        'personalTalk',
        'secretTalk',
        'joke',
        'chat',
        'learn',
        'recipe',
        'trip',
        'poem',
        'tip',
        'story',
        'music',
        'listenMusic',
        'listenSong',
        'singSong',
        'dance',
        'sing',
        'kungfu',
        'taichi',
        'stretch',
        'jog',
        'eat',
        'piano',
        'violin',
        'duet',
        'funScience',
        'tag',
        'watchingStars',
      ]),
    );
  });

  it('AI news / personal / secret chips plan and mute like content turns', () => {
    const ai = demoPhasePrompt('aiNews', 'en', 0);
    expect(planTools(ai).news).toBe(true);
    expect(planTools(ai).newsQuery?.toLowerCase()).toMatch(/artificial intelligence|ai/);
    expect(isTopicalContentTurn(ai)).toBe(true);
    expect(isTopicalContentTurn(demoPhasePrompt('personalTalk', 'en'))).toBe(true);
    expect(isTopicalContentTurn(demoPhasePrompt('secretTalk', 'en'))).toBe(true);
    expect(isTopicalContentTurn(demoPhasePrompt('joke', 'en'))).toBe(true);
    expect(isTopicalContentTurn(demoPhasePrompt('chat', 'en'))).toBe(true);
    expect(isTopicalContentTurn(demoPhasePrompt('learn', 'yue'))).toBe(true);
    expect(isTopicalContentTurn(demoPhasePrompt('recipe', 'zh'))).toBe(true);
    expect(isTopicalContentTurn(demoPhasePrompt('trip', 'ja'))).toBe(true);
    expect(demoPhasePrompt('aiNews', 'en', 0)).not.toBe(demoPhasePrompt('aiNews', 'en', 1));
  });

  it('joke chip prompts avoid「乾淨/clean joke」wording', () => {
    const joke = DEMO_PHASE_BUTTONS.find((b) => b.id === 'joke');
    expect(joke).toBeDefined();
    for (const lang of ['en', 'yue', 'zh', 'ja'] as const) {
      expect(joke!.label[lang]).toMatch(/joke|笑話|笑话|ジョーク/i);
      for (const line of joke!.prompts[lang]) {
        expect(line).not.toMatch(/clean joke|乾淨笑話|干净笑话|きれいなジョーク/i);
      }
    }
    expect(demoPhasePrompt('joke', 'yue', 0)).toBe('講個笑話俾我聽');
    expect(demoPhasePrompt('joke', 'en', 0)).toBe('tell me a joke');
  });

  it('keeps chip labels tiny in every language', () => {
    for (const btn of DEMO_PHASE_BUTTONS) {
      for (const lang of ['en', 'yue', 'zh', 'ja'] as const) {
        expect(btn.label[lang].length).toBeLessThanOrEqual(12);
        expect(btn.prompts[lang].length).toBeGreaterThanOrEqual(2);
        for (const line of btn.prompts[lang]) {
          expect(line.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('shuffles chip order deterministically from a seed', () => {
    const a = shuffledDemoPhaseButtons(42).map((b) => b.id);
    const b = shuffledDemoPhaseButtons(42).map((x) => x.id);
    const c = shuffledDemoPhaseButtons(99).map((x) => x.id);
    expect(a).toEqual(b);
    expect(a).toHaveLength(DEMO_PHASE_BUTTONS.length);
    expect(new Set(a).size).toBe(DEMO_PHASE_BUTTONS.length);
    expect(c).not.toEqual(a);
  });

  it('keeps weather, news, then time in the left priority slots for every seed', () => {
    for (const seed of [1, 42, 99, 0xdead_beef]) {
      const ids = shuffledDemoPhaseButtons(seed).map((b) => b.id);
      expect(ids[0]).toBe('weather');
      expect(ids[1]).toBe('news');
      expect(ids[2]).toBe('time');
    }
  });

  it('rotates prompt facets on repeated taps of the same chip', () => {
    const a = demoPhasePrompt('weather', 'en', 0);
    const b = demoPhasePrompt('weather', 'en', 1);
    const c = demoPhasePrompt('weather', 'en', 2);
    expect(a).not.toBe(b);
    expect(b).not.toBe(c);
    expect(demoPhasePrompt('weather', 'en', demoPhasePromptCount('weather', 'en'))).toBe(a);
    expect(detectWeatherFocus(a)).toBe('now');
    expect(detectWeatherFocus(b)).toBe('temp');
    expect(detectWeatherFocus(c)).toBe('forecast');
    expect(detectWeatherFocus(demoPhasePrompt('weather', 'en', 3))).toBe('wind');
    expect(planTools(c).weather).toBe(true);
    expect(planTools(demoPhasePrompt('weather', 'en', 3)).weather).toBe(true);

    const m0 = demoPhasePrompt('music', 'en', 0);
    const m1 = demoPhasePrompt('music', 'en', 1);
    expect(m0).not.toBe(m1);
    expect(detectMusicStyle(m1)).toBe('jazz');
  });

  it('dance / sing / yoga prompts hit the move detector', () => {
    for (const lang of ['en', 'yue', 'zh', 'ja'] as const) {
      expect(detectMove(demoPhasePrompt('dance', lang))).toBe('dance');
      expect(detectMove(demoPhasePrompt('sing', lang))).toBe('sing');
      expect(detectMove(demoPhasePrompt('yoga', lang))).toBe('yoga');
    }
  });

  it('new move chips hit their detectors', () => {
    for (const lang of ['en', 'yue', 'zh', 'ja'] as const) {
      expect(detectExercise(demoPhasePrompt('kungfu', lang))).toBe('kungfu');
      // Tai chi demo plays the library move with general encouragement
      // (ChatPanel one-shot path) — detector still tags the prompt.
      expect(detectExercise(demoPhasePrompt('taichi', lang))).toBe('taichi');
      expect(detectMove(demoPhasePrompt('taichi', lang))).toBe('taichi');
      expect(detectExercise(demoPhasePrompt('stretch', lang))).toBe('warmup');
      expect(detectMove(demoPhasePrompt('jog', lang))).toBe('jog');
      expect(detectMove(demoPhasePrompt('piano', lang))).toBe('piano');
      expect(detectMove(demoPhasePrompt('violin', lang))).toBe('violin');
    }
  });

  it('ChatPanel wires kung fu / tai chi as one-shot martial flow, not cue sync', () => {
    expect(PANEL).toContain("x === 'kungfu' || x === 'taichi'");
    expect(PANEL).toContain('martialFlowDemoTurn');
    expect(PANEL).toContain('triggerMove(flow.move');
  });

  it('together chips hit duet / meal / tag intercepts', () => {
    for (const lang of ['en', 'yue', 'zh', 'ja'] as const) {
      expect(DUET_TRIGGER.test(demoPhasePrompt('duet', lang))).toBe(true);
      expect(MEAL_TOGETHER_TRIGGER.test(demoPhasePrompt('eat', lang))).toBe(true);
      expect(detectActionGame(demoPhasePrompt('tag', lang))).toBe('tag');
    }
  });

  it('fun science prompts ask for a longer teach turn', () => {
    for (const lang of ['en', 'yue', 'zh', 'ja'] as const) {
      expect(wantsLongCompanionReply(demoPhasePrompt('funScience', lang))).toBe(true);
    }
  });

  it('music prompts match the play-music intercept shape', () => {
    const re = /\b(play (?:some )?music|put on (?:some )?music)\b|播音樂|播音乐|放音樂|放音乐|音楽をかけ/;
    for (const lang of ['en', 'yue', 'zh', 'ja'] as const) {
      expect(re.test(demoPhasePrompt('music', lang))).toBe(true);
    }
  });

  it('listen / sing tutorial chips hit distinct music paths', () => {
    for (const lang of ['en', 'yue', 'zh', 'ja'] as const) {
      const lm = resolveMusicAsk(demoPhasePrompt('listenMusic', lang));
      expect(lm.matched).toBe(true);
      expect(lm.kind).toBe('music');
      expect(musicAskListenOnly(lm.kind, lm)).toBe(false);

      const ls = resolveMusicAsk(demoPhasePrompt('listenSong', lang));
      expect(ls.matched).toBe(true);
      // Owner 2026-12-07: 聽歌 is listening, not singing.
      // J-230 (2026-12-29): listening now DANCES with his selected dance moves.
      expect(ls.kind).toBe('music');
      expect(musicAskListenOnly(ls.kind, ls)).toBe(false);
      expect(detectMove(demoPhasePrompt('listenSong', lang))).not.toBe('sing');

      const ss = resolveMusicAsk(demoPhasePrompt('singSong', lang));
      expect(ss.matched).toBe(true);
      expect(ss.kind).toBe('song');
      expect(musicAskListenOnly(ss.kind, ss)).toBe(false);
      expect(detectMove(demoPhasePrompt('singSong', lang))).toBe('sing');
    }
    expect(demoPhaseLabel('listenMusic', 'yue')).toBe('聽音樂');
    expect(demoPhaseLabel('listenSong', 'yue')).toBe('聽歌');
    expect(demoPhaseLabel('singSong', 'yue')).toBe('唱首歌');
    expect(demoPhaseLabel('sing', 'yue')).toBe('清唱');
    expect(demoPhaseLabel('singSong', 'yue')).not.toBe(demoPhaseLabel('sing', 'yue'));
  });

  it('ChatPanel fast-paths listenMusic / listenSong / singSong without LLM placeholder', () => {
    expect(PANEL).toContain("id === 'listenMusic'");
    expect(PANEL).toContain("id === 'listenSong'");
    expect(PANEL).toContain("id === 'singSong'");
    expect(PANEL).toContain('musicAskListenOnly(ask.kind, ask)');
  });

  it('helpers resolve language fallbacks', () => {
    expect(asDemoLang('yue')).toBe('yue');
    expect(asDemoLang('nope')).toBe('yue');
    expect(demoPhaseLabel('weather', 'en')).toBe('Weather');
    expect(demoPhasePrompt('weather', 'en')).toMatch(/weather/i);
    expect(demoPhasePrimaryPrompt(DEMO_PHASE_BUTTONS[0]!, 'en')).toMatch(/weather/i);
  });

  it('demo weather/news chips use live facts + sayLocal (not send/LLM placeholder)', () => {
    expect(PANEL).toContain("id === 'weather'");
    expect(PANEL).toContain('clientLiveContext(prompt, lang, undefined, { fromGesture: true })');
    expect(PANEL).toContain('sayLocal(spoken)');
    // J-199: the chip tap clears stale deny via clientLiveContext fromGesture
    // instead of a second primeLocationForChatEnter (which fired two GPS calls).
    expect(PANEL).toContain('primeLocationForChatEnter');
  });

  it('demo chip prompts plan Open-Meteo / RSS (not web search) for weather and news', () => {
    for (const lang of ['en', 'yue', 'zh', 'ja'] as const) {
      const weather = demoPhasePrimaryPrompt(DEMO_PHASE_BUTTONS[0]!, lang);
      const news = demoPhasePrimaryPrompt(DEMO_PHASE_BUTTONS[1]!, lang);
      expect(planTools(weather).weather).toBe(true);
      expect(planTools(weather).searchQuery).toBeUndefined();
      expect(planTools(news).news).toBe(true);
      expect(planTools(news).searchQuery).toBeUndefined();
      expect(planTools(news).recent).toBe(true);
    }
    expect(planTools('search weather').weather).toBe(true);
    expect(planTools('search weather').searchQuery).toBeUndefined();
  });

  it('time chip uses Intl world clock + sayLocal (no clientLiveContext / LLM)', () => {
    expect(PANEL).toContain("id === 'time'");
    expect(PANEL).toContain('spokenWorldClock(lang, facet)');
    expect(PANEL).toMatch(
      /if \(id === 'time'\)[\s\S]*sayLocal\(spoken\)[\s\S]*return;/,
    );
    expect(demoPhaseLabel('time', 'yue')).toBe('時間');
  });
});
