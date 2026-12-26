// J-223 — owner request (Pixel, 2026-12-26, verbatim):
//   "For all the phase button. As I said before. Always Change the question and
//    answer every time press it. It can loop ten to twenty type of questions
//    and answer or music or song."
//
// Every demo phase chip rotates 10–20 paired question + answer variants per
// language. Pressing a chip N times yields N distinct questions and N distinct
// answers (no consecutive repeats), then loops back cleanly. Music / song
// chips additionally rotate through >= 10 distinct tracks / ditties / pieces.

import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  DEMO_PHASE_BUTTONS,
  demoPhaseFacetIndex,
  demoPhasePrompt,
  type DemoPhaseId,
} from '../lib/demo-phase';
import {
  PHASE_ALL_CHIP_IDS,
  PHASE_LIBRARY_CHIP_IDS,
  PHASE_MARTIAL_CHIP_IDS,
  PHASE_MUSIC_CHIP_IDS,
  PHASE_VARIANTS_MAX,
  PHASE_VARIANTS_MIN,
  phaseLibraryIdForChip,
  phaseVariantCount,
} from '../lib/phase-rotation';
import { serveLocalLibraryTurn } from '../lib/companion-reply';
import { resetJokeDeck } from '../lib/joke-deck';
import { spokenWorldClock } from '../lib/world-clock';
import {
  detectWeatherFocus,
  detectWeatherSpan,
  sayWeather,
  type WeatherFocus,
} from '../lib/live-tools';
import { formatTaleForSpeech } from '../lib/classic-fairy-tales';
import { phaseStoryPick } from '../lib/phase-rotation';
import { watchingStarsIntroLine } from '../lib/watching-stars';
import { actionGameStartLine } from '../lib/minigames/start-line';
import { martialFlowDemoTurn } from '../lib/martial-speak-guard';
import { startExercise } from '../lib/exercises';
import { duetInviteLine } from '../lib/activities';
import {
  DUETS,
  SONGS,
  SONGS_LONG,
  SONGS_MEDIUM,
  pickDuet,
  pickSong,
} from '../lib/songs';
import {
  nextMusicAskSeed,
  nextSingDitty,
  resetMusicAskRotation,
  resetSingDittyRotation,
  resolveMusicAsk,
} from '../lib/music-ask';
import { resolveFreshLibraryPerformance } from '../lib/music';

const LANGS = ['yue', 'zh', 'ja', 'en'] as const;
type TestLang = (typeof LANGS)[number];

const FIXED_DATE = new Date('2026-12-26T10:00:00Z');
const FIXED_TZ = 'Asia/Hong_Kong';

const WEATHER_FIXTURE = {
  line: '21C clear',
  temp: 21,
  feels: 20,
  low: 17,
  high: 24,
  code: 0,
  hasRange: true,
  wind: 14,
  humidity: 62,
  rain: 15,
  outlook: 'Sunny then cloudy',
  days: [
    { date: '2026-12-26', code: 0, high: 24, low: 17, rain: 15 },
    { date: '2026-12-27', code: 2, high: 23, low: 18, rain: 20 },
    { date: '2026-12-28', code: 61, high: 21, low: 17, rain: 60 },
    { date: '2026-12-29', code: 3, high: 22, low: 18, rain: 30 },
    { date: '2026-12-30', code: 1, high: 25, low: 19, rain: 10 },
    { date: '2026-12-31', code: 0, high: 26, low: 20, rain: 5 },
    { date: '2027-01-01', code: 2, high: 24, low: 19, rain: 15 },
  ],
};

function libraryAnswer(id: DemoPhaseId, lang: TestLang, facet: number, prompt: string): string {
  const turn = serveLocalLibraryTurn({
    text: prompt,
    lang,
    demoPhaseId: id,
    rotationIndex: facet,
    fromChip: true,
  });
  expect(turn?.line, `${id}:${lang} facet ${facet} produced no library answer`).toBeTruthy();
  return turn!.line;
}

function chipAnswer(id: DemoPhaseId, lang: TestLang, facet: number, prompt: string): string {
  if (PHASE_LIBRARY_CHIP_IDS.includes(id)) {
    return libraryAnswer(id, lang, facet, prompt);
  }
  switch (id) {
    case 'weather': {
      const focus = detectWeatherFocus(prompt) as WeatherFocus;
      const span = detectWeatherSpan(prompt);
      return sayWeather(lang, 'Hong Kong', WEATHER_FIXTURE, false, focus, span);
    }
    case 'time':
      return spokenWorldClock(lang, facet, FIXED_DATE, FIXED_TZ);
    case 'story': {
      const tale = phaseStoryPick(lang, facet, prompt);
      return formatTaleForSpeech(tale, lang);
    }
    case 'watchingStars':
      return watchingStarsIntroLine(lang, facet);
    case 'tag':
      return actionGameStartLine('tag', lang, facet);
    case 'kungfu':
    case 'taichi':
      return martialFlowDemoTurn(id, lang, facet).line;
    case 'yoga':
      return startExercise('yoga', lang, facet).line;
    case 'stretch':
      return startExercise('warmup', lang, facet).line;
    case 'duet':
      return `${duetInviteLine(lang, facet)} ${pickDuet(lang, facet).join(' ')}`;
    case 'music':
    case 'listenMusic':
    case 'listenSong':
    case 'dance':
    case 'sing':
    case 'singSong':
      // Music chips have their own dedicated track/ditty rotation suite below;
      // their question facets still rotate exactly like every other chip.
      return prompt;
    case 'news':
    case 'aiNews':
      // Live headline chips fetch fresh spoken stories in ChatPanel via
      // clientLiveContext(prompt, ...) and claimFactLineOnce; their question
      // facets still rotate exactly like every other chip.
      return prompt;
    default:
      throw new Error(`Unhandled phase chip ${id}`);
  }
}

const ANSWER_PAIRED_CHIPS: DemoPhaseId[] = PHASE_ALL_CHIP_IDS.filter(
  (id) => id !== 'news' && id !== 'aiNews' && !PHASE_MUSIC_CHIP_IDS.includes(id),
);

beforeEach(() => {
  resetMusicAskRotation();
  resetSingDittyRotation();
  for (const lang of LANGS) resetJokeDeck(lang);
});

describe('J-223 every phase chip has 10–20 prompt variants in every language', () => {
  it('exposes all 33 chips and every bank stays within 10–20 unique prompts', () => {
    expect(PHASE_ALL_CHIP_IDS.length).toBe(DEMO_PHASE_BUTTONS.length);
    expect(PHASE_ALL_CHIP_IDS.length).toBeGreaterThanOrEqual(33);
    for (const id of PHASE_ALL_CHIP_IDS) {
      for (const lang of LANGS) {
        const count = phaseVariantCount(id, lang);
        expect(count, `${id}:${lang} count`).toBeGreaterThanOrEqual(PHASE_VARIANTS_MIN);
        expect(count, `${id}:${lang} count`).toBeLessThanOrEqual(PHASE_VARIANTS_MAX);
        const prompts = Array.from({ length: count }, (_, i) => demoPhasePrompt(id, lang, i));
        expect(new Set(prompts).size, `${id}:${lang} duplicate prompt`).toBe(count);
        prompts.forEach((p, i) => {
          expect(p.trim().length, `${id}:${lang} empty prompt`).toBeGreaterThan(0);
          expect(demoPhaseFacetIndex(id, lang, p), `${id}:${lang} facet round-trip ${i}`).toBe(i);
        });
      }
    }
  });
});

describe('J-223 paired question + answer rotation', () => {
  it('rotates N distinct questions and N distinct answers for every non-live/non-music chip in every language, then loops cleanly', () => {
    for (const lang of LANGS) {
      for (const id of ANSWER_PAIRED_CHIPS) {
        const count = phaseVariantCount(id, lang);
        const questions: string[] = [];
        const answers: string[] = [];
        for (let i = 0; i < count; i += 1) {
          const q = demoPhasePrompt(id, lang, i);
          questions.push(q);
          answers.push(chipAnswer(id, lang, i, q));
        }
        expect(new Set(questions).size, `${id}:${lang} questions`).toBe(count);
        expect(new Set(answers).size, `${id}:${lang} answers`).toBe(count);
        for (let i = 1; i < count; i += 1) {
          expect(questions[i], `${id}:${lang} consecutive question repeat`).not.toBe(questions[i - 1]);
          expect(answers[i], `${id}:${lang} consecutive answer repeat`).not.toBe(answers[i - 1]);
        }
        // Loop cleanly: next cycle returns to the same paired sequence.
        for (let i = 0; i < Math.min(count, 4); i += 1) {
          const qLoop = demoPhasePrompt(id, lang, i + count);
          expect(qLoop, `${id}:${lang} question loop`).toBe(questions[i]);
          const loopAnswer = chipAnswer(id, lang, i + count, qLoop);
          if (id === 'joke') {
            // The joke deck intentionally cycles a 50-joke bank so it keeps
            // rotating past the 10-question loop instead of snapping back.
            expect(loopAnswer, `${id}:${lang} answer continues rotating`).not.toBe(answers[count - 1]);
          } else {
            expect(loopAnswer, `${id}:${lang} answer loop`).toBe(answers[i]);
          }
          expect(qLoop, `${id}:${lang} loop seam`).not.toBe(questions[count - 1]);
        }
      }
    }
  }, 60_000);

  it('library chips pair each question facet with its own explicit library slot', () => {
    for (const id of PHASE_LIBRARY_CHIP_IDS) {
      const lib = phaseLibraryIdForChip(id);
      expect(lib, `${id} maps to a library`).toBeTruthy();
      for (const lang of LANGS) {
        // Joke uses a shuffled 50-joke deck (seeded), not a fixed slot, so its
        // determinism contract is "rotate, never repeat" above.
        if (id === 'joke') continue;
        const first = libraryAnswer(id, lang, 0, demoPhasePrompt(id, lang, 0));
        const again = libraryAnswer(id, lang, 0, demoPhasePrompt(id, lang, 0));
        expect(again, `${id}:${lang} deterministic pair`).toBe(first);
      }
    }
  }, 30_000);
});

describe('J-223 live chips rotate their question and answer path', () => {
  it('weather rotates through distinct focused forecast answers for all 10 facets', () => {
    for (const lang of LANGS) {
      const count = phaseVariantCount('weather', lang);
      const answers = Array.from({ length: count }, (_, i) => {
        const prompt = demoPhasePrompt('weather', lang, i);
        return chipAnswer('weather', lang, i, prompt);
      });
      expect(new Set(answers).size, `weather:${lang}`).toBe(count);
    }
  });

  it('news / aiNews rotate 10 distinct questions and route the tapped prompt to live context', () => {
    for (const lang of LANGS) {
      for (const id of ['news', 'aiNews'] as const) {
        const count = phaseVariantCount(id, lang);
        expect(count).toBeGreaterThanOrEqual(PHASE_VARIANTS_MIN);
        const questions = Array.from({ length: count }, (_, i) => demoPhasePrompt(id, lang, i));
        expect(new Set(questions).size).toBe(count);
      }
    }
    const panel = readPanel();
    expect(panel).toContain("if (id === 'weather' || id === 'news' || id === 'aiNews')");
    expect(panel).toContain('void clientLiveContext(prompt, lang, undefined, { fromGesture: true })');
    expect(panel).toContain('claimFactLineOnce(live.newsKey || spoken)');
  });
});

function readPanel(): string {
  return readFileSync(resolve(__dirname, '../components/ChatPanel.tsx'), 'utf8');
}

describe('J-223 music / song chips rotate through >= 10 tracks, ditties and pieces', () => {
  it('every music chip has 10+ distinct question facets in every language', () => {
    for (const lang of LANGS) {
      for (const id of PHASE_MUSIC_CHIP_IDS) {
        const count = phaseVariantCount(id, lang);
        expect(count, `${id}:${lang}`).toBeGreaterThanOrEqual(PHASE_VARIANTS_MIN);
        const questions = Array.from({ length: count }, (_, i) => demoPhasePrompt(id, lang, i));
        expect(new Set(questions).size, `${id}:${lang} unique asks`).toBe(count);
      }
    }
  });

  it('song banks hold >= 10 distinct ditties / duets in every language', () => {
    for (const lang of LANGS) {
      const allSongs = [SONGS[lang], SONGS_MEDIUM[lang], SONGS_LONG[lang]].flat();
      const uniqueSongs = new Set(allSongs.map((verse) => verse.join(' ')));
      expect(uniqueSongs.size, `${lang} song bank`).toBeGreaterThanOrEqual(10);
      const uniqueDuets = new Set(DUETS[lang].map((verse) => verse.join(' ')));
      expect(uniqueDuets.size, `${lang} duet bank`).toBeGreaterThanOrEqual(10);
      const shortDitties = new Set(Array.from({ length: 10 }, (_, n) => pickSong(lang, n).join(' ')));
      expect(shortDitties.size, `${lang} pickSong rotation`).toBeGreaterThanOrEqual(10);
    }
  });

  it('singSong rotates >= 10 distinct live ditties without consecutive repeats', () => {
    for (const lang of LANGS) {
      resetSingDittyRotation();
      const lyrics: string[] = [];
      for (let i = 0; i < 10; i += 1) {
        const ditty = nextSingDitty('a01-shino', lang);
        const text = ditty.lyrics.join(' ');
        if (lyrics.length) expect(text).not.toBe(lyrics[lyrics.length - 1]);
        lyrics.push(text);
      }
      expect(new Set(lyrics).size, `singSong:${lang}`).toBeGreaterThanOrEqual(10);
    }
  });

  it('listenMusic / listenSong / music prompts resolve to rotating streamed tracks', () => {
    for (const lang of LANGS) {
      for (const id of ['music', 'listenMusic', 'listenSong'] as const) {
        resetMusicAskRotation();
        const count = phaseVariantCount(id, lang);
        const ids: string[] = [];
        const played = new Set<string>();
        for (let tap = 0; tap < count + 4; tap += 1) {
          const prompt = demoPhasePrompt(id, lang, tap % count);
          const ask = resolveMusicAsk(prompt);
          expect(ask.mode, `${id}:${lang} ${prompt}`).toBe('random');
          const seed = nextMusicAskSeed(ask.kind);
          const fresh = resolveFreshLibraryPerformance({
            kind: 'dance',
            lang,
            gender: 'male',
            n: seed,
            ms: 18_000,
            bed: ask.kind === 'music',
            style: ask.style,
            listenFocus: ask.kind === 'music',
          }, played);
          if (fresh.looped) played.clear();
          played.add(fresh.clip.id);
          if (ids.length) expect(fresh.clip.id, `${id}:${lang} consecutive repeat`).not.toBe(ids[ids.length - 1]);
          ids.push(fresh.clip.id);
        }
        expect(new Set(ids.slice(0, count)).size, `${id}:${lang} distinct tracks`).toBeGreaterThanOrEqual(10);
        expect(new Set(ids.slice(count, count + 4)).size, `${id}:${lang} looped tracks`).toBeGreaterThanOrEqual(4);
      }
    }
  }, 30_000);

  it('duet chip rotates >= 10 distinct invites and duet routines', () => {
    for (const lang of LANGS) {
      const invites = new Set(Array.from({ length: 10 }, (_, i) => duetInviteLine(lang, i)));
      expect(invites.size, `${lang} duet invites`).toBeGreaterThanOrEqual(10);
      const routines = new Set(Array.from({ length: 10 }, (_, i) => pickDuet(lang, i).join(' ')));
      expect(routines.size, `${lang} duet routines`).toBeGreaterThanOrEqual(10);
    }
  });

  it('martial / exercise chips rotate 10 distinct opening lines', () => {
    for (const lang of LANGS) {
      for (const rawId of PHASE_MARTIAL_CHIP_IDS) {
        const id = rawId as 'kungfu' | 'taichi';
        const lines = new Set(Array.from({ length: 10 }, (_, i) => martialFlowDemoTurn(id, lang, i).line));
        expect(lines.size, `${id}:${lang}`).toBeGreaterThanOrEqual(10);
      }
      const yoga = new Set(Array.from({ length: 10 }, (_, i) => startExercise('yoga', lang, i).line));
      const warmup = new Set(Array.from({ length: 10 }, (_, i) => startExercise('warmup', lang, i).line));
      expect(yoga.size, `yoga:${lang}`).toBeGreaterThanOrEqual(10);
      expect(warmup.size, `stretch:${lang}`).toBeGreaterThanOrEqual(10);
    }
  });
});
