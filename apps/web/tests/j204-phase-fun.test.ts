import { describe, expect, it } from 'vitest';
import { DEMO_PHASE_BUTTONS, demoPhasePrompt, type DemoPhaseId } from '../lib/demo-phase';
import { isBodyPartSizeAsk, serveAdultProfileTurn } from '../lib/adult-character-profiles';
import {
  companionLibraryIdForAsk,
  listCompanionLibraryItems,
  pickCompanionLibraryLine,
} from '../lib/companion-libraries';
import { serveLocalLibraryTurn } from '../lib/companion-reply';
import { detectLibraryLength } from '../lib/library-length';
import { resolveMusicAsk } from '../lib/music-ask';
import { detectExercise, ROUTINES, exerciseFarewellLine } from '../lib/exercises';
import { martialFlowDemoTurn } from '../lib/martial-speak-guard';
import {
  DUET_TRIGGER,
  duetGoodbyeLine,
  duetInviteLine,
  pickMealToast,
} from '../lib/activities';
import { watchingStarsIntroLine } from '../lib/watching-stars';
import { spokenWorldClock } from '../lib/world-clock';
import { detectActionGame } from '../lib/minigames';
import { pickClassicFairyTaleForIntent } from '../lib/story-catalog';
import { formatTaleForSpeech } from '../lib/classic-fairy-tales';
import { resolvedClassicFairyTales } from '../lib/classic-fairy-tales-warm';
import { sayWeather } from '../lib/live-tools';
import { fitAssistantReply } from '../lib/spoken-lang';
import { S2T_CHARS } from '../lib/s2t-chars.generated';

const LANGS = ['yue', 'zh', 'ja', 'en'] as const;
const HK_ALLOWED = new Set([
  '吃', '秘', '游', '床', '后', '里', '面', '台', '才', '布', '占', '舍', '采', '系', '着',
  '郁', '晒', '吓', '伙', '周', '吊', '欲', '線', '隻',
]);

function simplifiedLeaks(text: string): string[] {
  const leaks: string[] = [];
  for (const ch of text) {
    if (HK_ALLOWED.has(ch)) continue;
    const trad = S2T_CHARS[ch];
    if (trad && trad !== ch) leaks.push(ch);
  }
  return leaks;
}

const LIB_CHIPS: DemoPhaseId[] = [
  'personalTalk', 'secretTalk', 'joke', 'chat', 'learn', 'recipe', 'trip', 'poem',
  'tip', 'funFact', 'eat', 'piano', 'violin', 'funScience', 'jog',
];

const EXERCISE_CHIPS: Array<[DemoPhaseId, 'yoga' | 'kungfu' | 'taichi' | 'warmup']> = [
  ['yoga', 'yoga'],
  ['kungfu', 'kungfu'],
  ['taichi', 'taichi'],
  ['stretch', 'warmup'],
];

const MUSIC_CHIPS: Array<[DemoPhaseId, 'music' | 'song' | 'dance']> = [
  ['music', 'music'],
  ['listenMusic', 'music'],
  ['listenSong', 'music'],
  ['singSong', 'song'],
  ['sing', 'song'],
  ['dance', 'dance'],
];

const WEATHER_FIXTURE = {
  line: '21C clear',
  temp: 21,
  feels: 20,
  low: 17,
  high: 23,
  code: 0,
  hasRange: true,
  wind: 12,
  humidity: 60,
  rain: 10,
  outlook: 'today clear 17-23',
};

describe('J-204 phase chips: every prompt stays local and in-character', () => {
  it('never lets a chip prompt trigger a profile refusal', () => {
    for (const btn of DEMO_PHASE_BUTTONS) {
      for (const lang of LANGS) {
        for (let facet = 0; facet < btn.prompts[lang].length; facet += 1) {
          const prompt = demoPhasePrompt(btn.id, lang, facet);
          expect(isBodyPartSizeAsk(prompt), `${btn.id}:${lang}#${facet} ${prompt}`).toBe(false);
          const profile = serveAdultProfileTurn({
            text: prompt,
            lang,
            characterId: 'aiko',
            demoPhaseId: btn.id,
          });
          expect(profile, `${btn.id}:${lang}#${facet} ${prompt}`).toBeNull();
        }
      }
    }
    // The real body-size asks still refuse.
    expect(isBodyPartSizeAsk('what are your hip measurements?')).toBe(true);
    expect(isBodyPartSizeAsk('give me a gentle poem about friendship')).toBe(false);
    expect(serveAdultProfileTurn({
      text: 'give me a gentle poem about friendship',
      lang: 'en',
      characterId: 'aiko',
      demoPhaseId: 'poem',
    })).toBeNull();
  });

  it('serves every talking chip locally without falling through to the LLM', () => {
    for (const id of LIB_CHIPS) {
      for (const lang of LANGS) {
        const count = DEMO_PHASE_BUTTONS.find((b) => b.id === id)!.prompts[lang].length;
        for (let facet = 0; facet < count; facet += 1) {
          const prompt = demoPhasePrompt(id, lang, facet);
          const turn = serveLocalLibraryTurn({
            text: prompt,
            lang,
            demoPhaseId: id,
            rotationIndex: 0,
            fromChip: true,
          });
          expect(turn, `${id}:${lang}#${facet}`).not.toBeNull();
          expect(turn!.line.trim().length, `${id}:${lang}#${facet}`).toBeGreaterThan(0);
          expect(turn!.library).toBe(companionLibraryIdForAsk(prompt, id));
        }
      }
    }
  });

  it('routes every exercise chip to the right lesson, not to chat', () => {
    for (const [id, expected] of EXERCISE_CHIPS) {
      for (const lang of LANGS) {
        const count = DEMO_PHASE_BUTTONS.find((b) => b.id === id)!.prompts[lang].length;
        for (let facet = 0; facet < count; facet += 1) {
          const prompt = demoPhasePrompt(id, lang, facet);
          expect(detectExercise(prompt), `${id}:${lang}#${facet} ${prompt}`).toBe(expected);
        }
      }
    }
    // Jogging is its own library routine, never the generic warm-up lesson.
    for (const lang of LANGS) {
      for (let facet = 0; facet < 3; facet += 1) {
        const prompt = demoPhasePrompt('jog', lang, facet);
        expect(detectExercise(prompt), `jog:${lang}#${facet} ${prompt}`).toBeUndefined();
        expect(companionLibraryIdForAsk(prompt, 'jog')).toBe('jog');
      }
    }
  });

  it('routes every music / song / dance chip with a random playable kind and style', () => {
    for (const [id, expectedKind] of MUSIC_CHIPS) {
      for (const lang of LANGS) {
        const count = DEMO_PHASE_BUTTONS.find((b) => b.id === id)!.prompts[lang].length;
        for (let facet = 0; facet < count; facet += 1) {
          const prompt = demoPhasePrompt(id, lang, facet);
          const ask = resolveMusicAsk(prompt);
          const label = `${id}:${lang}#${facet} ${prompt}`;
          expect(ask.matched, label).toBe(true);
          expect(ask.mode, label).toBe('random');
          expect(ask.kind, label).toBe(expectedKind);
        }
      }
    }
    const styles: Array<[DemoPhaseId, number, string]> = [
      ['music', 1, 'jazz'], ['music', 2, 'lofi'], ['music', 3, 'pop'],
      ['listenMusic', 2, 'lofi'], ['listenMusic', 3, 'jazz'],
      ['listenSong', 2, 'pop'], ['listenSong', 3, 'ballad'],
      ['singSong', 1, 'ballad'], ['singSong', 3, 'pop'],
      ['sing', 1, 'ballad'], ['sing', 3, 'pop'],
      ['dance', 1, 'jazz'], ['dance', 2, 'pop'], ['dance', 3, 'electronic'],
    ];
    for (const [id, facet, style] of styles) {
      for (const lang of LANGS) {
        const prompt = demoPhasePrompt(id, lang, facet);
        expect(resolveMusicAsk(prompt).style, `${id}:${lang}#${facet} ${prompt}`).toBe(style);
      }
    }
  });

  it('keeps duet, tag, story, stars, time and weather chips local', () => {
    const fixed = new Date('2026-12-22T10:03:00+08:00');
    for (const lang of LANGS) {
      for (let facet = 0; facet < 3; facet += 1) {
        const duetPrompt = demoPhasePrompt('duet', lang, facet);
        expect(DUET_TRIGGER.test(duetPrompt), `duet:${lang}#${facet}`).toBe(true);
        const tagPrompt = demoPhasePrompt('tag', lang, facet);
        expect(detectActionGame(tagPrompt), `tag:${lang}#${facet}`).toBe('tag');
      }
      for (let facet = 0; facet < 4; facet += 1) {
        const storyPrompt = demoPhasePrompt('story', lang, facet);
        const tale = pickClassicFairyTaleForIntent(lang, facet, storyPrompt, resolvedClassicFairyTales());
        expect(formatTaleForSpeech(tale, lang).length, `story:${lang}#${facet}`).toBeGreaterThan(40);
      }
      const timeCount = DEMO_PHASE_BUTTONS.find((b) => b.id === 'time')!.prompts[lang].length;
      for (let facet = 0; facet < timeCount; facet += 1) {
        const clock = spokenWorldClock(lang, facet, fixed, 'Asia/Hong_Kong');
        expect(clock.length, `time:${lang}#${facet}`).toBeGreaterThan(5);
      }
    }
    for (const lang of LANGS) {
      expect(watchingStarsIntroLine(lang).length).toBeGreaterThan(10);
    }
    const temp = sayWeather('en', 'Hong Kong', WEATHER_FIXTURE, false, 'temp');
    expect(temp).toMatch(/it's about 21°/i);
    expect(temp).toMatch(/it's clear/i);
    expect(temp).not.toMatch(/\.\./);
  });
});

describe('J-204 improved prompt length wording', () => {
  it('makes chat / learn / recipe facets ask for short, medium and long explicitly', () => {
    for (const id of ['chat', 'learn', 'recipe'] as const) {
      for (const lang of LANGS) {
        expect(detectLibraryLength(demoPhasePrompt(id, lang, 0)), `${id}:${lang}#0`).toBeNull();
        expect(detectLibraryLength(demoPhasePrompt(id, lang, 1)), `${id}:${lang}#1`).toBe('short');
        expect(detectLibraryLength(demoPhasePrompt(id, lang, 2)), `${id}:${lang}#2`).toBe('medium');
        expect(detectLibraryLength(demoPhasePrompt(id, lang, 3)), `${id}:${lang}#3`).toBe('long');
      }
    }
  });
});

describe('J-204 topic-aware replies are concrete, not generic', () => {
  it('picks the right topic bank for weird animals, space, food and science', () => {
    const checks: Array<{
      id: 'funFact' | 'funScience';
      facet: number;
      re: RegExp;
    }> = [
      { id: 'funFact', facet: 1, re: /海獺|otter|ラッコ|蜜蜂|bee|ミツバチ/i },
      { id: 'funFact', facet: 2, re: /月球|月面|moon|月|クレーター/i },
      { id: 'funFact', facet: 3, re: /香蕉|バナナ|banana/i },
      { id: 'funScience', facet: 0, re: /冰|氷|ice/i },
      { id: 'funScience', facet: 1, re: /表面張力|surface tension|水黽|water strider|アメンボ/i },
      { id: 'funScience', facet: 2, re: /彩虹|虹|rainbow/i },
      { id: 'funScience', facet: 3, re: /蝙蝠|bats?|コウモリ/i },
    ];
    for (const { id, facet, re } of checks) {
      for (const lang of LANGS) {
        const prompt = demoPhasePrompt(id, lang, facet);
        const line = pickCompanionLibraryLine(id, lang, prompt, 0);
        expect(line, `${id}:${lang}#${facet} ${prompt}`).toMatch(re);
      }
    }
  });

  it('matches the topic hint for self-care, productivity, dessert, bright piano, lively violin and friendship', () => {
    const tipSelfCare = /五分鐘|五分钟|五分|five minutes|温かい|window|窗外/i;
    const tipProductivity = /三件事|清單|清单|三つだけ|リスト|hardest task|list/i;
    for (const lang of LANGS) {
      const selfCare = pickCompanionLibraryLine('tip', lang, demoPhasePrompt('tip', lang, 1), 0);
      const productivity = pickCompanionLibraryLine('tip', lang, demoPhasePrompt('tip', lang, 2), 0);
      expect(selfCare, `tip:selfcare:${lang}`).toMatch(tipSelfCare);
      expect(productivity, `tip:productivity:${lang}`).toMatch(tipProductivity);
      expect(selfCare).not.toBe(productivity);

      const sweet = pickCompanionLibraryLine('eat', lang, demoPhasePrompt('eat', lang, 2), 0);
      const dinner = pickCompanionLibraryLine('eat', lang, demoPhasePrompt('eat', lang, 0), 0);
      expect(sweet, `eat:sweet:${lang}`).toMatch(/雪糕|甜品|冰淇淋|ice cream|dessert|甘い|スイーツ|デザート/i);
      expect(sweet).not.toBe(dinner);

      const bright = pickCompanionLibraryLine('piano', lang, demoPhasePrompt('piano', lang, 2), 0);
      const soft = pickCompanionLibraryLine('piano', lang, demoPhasePrompt('piano', lang, 0), 0);
      expect(bright, `piano:bright:${lang}`).toMatch(/明亮|輕快|sunshine|lively|明るい|軽やか|晴れ/i);
      expect(bright).not.toBe(soft);

      const lively = pickCompanionLibraryLine('violin', lang, demoPhasePrompt('violin', lang, 2), 0);
      const gentle = pickCompanionLibraryLine('violin', lang, demoPhasePrompt('violin', lang, 0), 0);
      expect(lively, `violin:lively:${lang}`).toMatch(/活潑|輕快|舞|sparrow|dancing|springy|lively|踊|軽やか/i);
      expect(lively).not.toBe(gentle);

      const friendship = pickCompanionLibraryLine('poem', lang, demoPhasePrompt('poem', lang, 3), 0);
      const today = pickCompanionLibraryLine('poem', lang, demoPhasePrompt('poem', lang, 2), 0);
      expect(friendship, `poem:friendship:${lang}`).toMatch(/一半|half|半分/i);
      expect(friendship).not.toBe(today);
    }
  });
});

describe('J-204 human tone (no title-card AI replies, no disclaimers, Traditional script)', () => {
  it('does not prefix local chip replies with robotic category labels', () => {
    const oldTitle = /^(?:Personal|Secret|Recipe|Piano|Violin|Learn|Trip|Chat|Jog|Eat|Poem|Science)\s*[:：]/i;
    for (const id of LIB_CHIPS) {
      for (const lang of LANGS) {
        for (let facet = 0; facet < 3; facet += 1) {
          const prompt = demoPhasePrompt(id, lang, facet);
          const turn = serveLocalLibraryTurn({
            text: prompt,
            lang,
            demoPhaseId: id,
            rotationIndex: 0,
            fromChip: true,
          });
          expect(turn, `${id}:${lang}#${facet}`).not.toBeNull();
          expect(turn!.line, `${id}:${lang}#${facet}`).not.toMatch(oldTitle);
        }
      }
    }
  });

  it('keeps metalinguistic disclaimers and AI self-references out of the companion library', () => {
    const tells =
      /\bas an ai\b|\bi am an ai\b|人工智能助手|not a copied|original home method|唔係名曲|唔係翻彈|唔係抄食譜|不是名曲|不是翻彈|不是抄食譜|for company only|只係為陪伴而寫/i;
    const offenders = listCompanionLibraryItems()
      .filter((row) => tells.test(row.text))
      .map((row) => `${row.id}:${row.lang}:${row.length}:${row.index}`);
    expect(offenders).toEqual([]);
  });

  it('keeps zh / yue exercise, activity, martial and stars replies free of simplified Chinese', () => {
    const leaks: string[] = [];
    const inspect = (label: string, lang: string, text: string) => {
      if (lang !== 'zh' && lang !== 'yue') return;
      const found = simplifiedLeaks(text);
      if (found.length) leaks.push(`${label}:${lang}:${found.join('')}`);
    };
    for (const kind of ['yoga', 'taichi', 'kungfu', 'warmup'] as const) {
      const routine = ROUTINES[kind];
      for (const lang of ['yue', 'zh'] as const) {
        inspect(`routine.${kind}.start`, lang, routine.start[lang]);
        inspect(`routine.${kind}.done`, lang, routine.done[lang]);
        inspect(`routine.${kind}.quit`, lang, routine.quit[lang]);
        inspect(`routine.${kind}.farewell`, lang, exerciseFarewellLine(kind, lang));
        routine.steps.forEach((step, i) => inspect(`routine.${kind}.step${i}`, lang, step.cue[lang]));
      }
    }
    for (const lang of ['yue', 'zh'] as const) {
      inspect('martial.kungfu', lang, martialFlowDemoTurn('kungfu', lang).line);
      inspect('martial.taichi', lang, martialFlowDemoTurn('taichi', lang).line);
      inspect('duet.invite', lang, duetInviteLine(lang));
      inspect('duet.goodbye', lang, duetGoodbyeLine(lang));
      inspect('meal.toast0', lang, pickMealToast(lang, 0));
      inspect('meal.toast1', lang, pickMealToast(lang, 1));
      inspect('meal.toast2', lang, pickMealToast(lang, 2));
      inspect('stars', lang, watchingStarsIntroLine(lang));
      for (const focus of ['now', 'temp', 'forecast', 'wind', 'humidity'] as const) {
        inspect(`weather.${focus}`, lang, fitAssistantReply(
          sayWeather(lang, 'Hong Kong', WEATHER_FIXTURE, false, focus),
          lang,
        ));
      }
    }
    expect(leaks).toEqual([]);
  });
});
