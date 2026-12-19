import { describe, expect, it } from 'vitest';
import { detectLibraryLength, resolveLibraryLength } from '../lib/library-length';
import { jokeLibraryCounts, JOKE_MEDIUM, JOKE_LONG } from '../lib/joke-bank';
import { nextLibraryJoke, type JokeDeckStore } from '../lib/joke-deck';
import { companionLibraryCounts } from '../lib/companion-libraries';
import { serveLocalLibraryTurn } from '../lib/companion-reply';
import { pickClassicFairyTaleForIntent } from '../lib/story-catalog';
import { pickSongForLength, songsForLength } from '../lib/songs';
import { musicLibraryCounts } from '../lib/music-library';
import { DEMO_PHASE_BUTTONS } from '../lib/demo-phase';

function fakeStore(): JokeDeckStore {
  const map = new Map<string, string>();
  return {
    read: (key) => map.get(key) ?? null,
    write: (key, value) => { map.set(key, value); },
    remove: (key) => { map.delete(key); },
  };
}

describe('library length from user wording', () => {
  it('reads short / medium / long in four languages', () => {
    expect(detectLibraryLength('講個短笑話')).toBe('short');
    expect(detectLibraryLength('講個長笑話')).toBe('long');
    expect(detectLibraryLength('讲个中等长度笑话')).toBe('medium');
    expect(detectLibraryLength('短い冗談を')).toBe('short');
    expect(detectLibraryLength('長い冗談を')).toBe('long');
    expect(detectLibraryLength('tell me a short joke')).toBe('short');
    expect(detectLibraryLength('tell me a long joke')).toBe('long');
    expect(detectLibraryLength('講個短童話俾我聽')).toBe('short');
    expect(detectLibraryLength('講個長童話俾我聽')).toBe('long');
    expect(detectLibraryLength('講段短傾偈')).toBe('short');
    expect(detectLibraryLength('讲个长食谱')).toBe('long');
    expect(detectLibraryLength('短いレシピを')).toBe('short');
    expect(detectLibraryLength('give me a long outing idea')).toBe('long');
  });

  it('defaults unspecified asks to medium, and rotates on chip repeats', () => {
    expect(resolveLibraryLength('講個笑話俾我聽')).toBe('medium');
    expect(resolveLibraryLength('tell me a joke', 0, { rotateWhenUnspecified: true })).toBe('medium');
    expect(resolveLibraryLength('tell me a joke', 1, { rotateWhenUnspecified: true })).toBe('short');
    expect(resolveLibraryLength('tell me a joke', 2, { rotateWhenUnspecified: true })).toBe('long');
    expect(resolveLibraryLength('tell me a short joke', 2, { rotateWhenUnspecified: true })).toBe('short');
  });
});

describe('joke chip and length banks', () => {
  it('keeps a Joke chip in all four languages', () => {
    const joke = DEMO_PHASE_BUTTONS.find((b) => b.id === 'joke');
    expect(joke?.label).toEqual({ en: 'Joke', yue: '笑話', zh: '笑话', ja: 'ジョーク' });
  });

  it('ships short, medium, and long jokes in every language', () => {
    const counts = jokeLibraryCounts();
    for (const lang of ['yue', 'zh', 'ja', 'en'] as const) {
      expect(counts[lang].short).toBeGreaterThanOrEqual(50);
      expect(counts[lang].medium).toBeGreaterThanOrEqual(6);
      expect(counts[lang].long).toBeGreaterThanOrEqual(6);
      expect(JOKE_MEDIUM[lang][0]!.length).toBeGreaterThan(JOKE_LONG[lang][0]!.length / 4);
    }
  });

  it('serves a real joke of the named length, never a yoga leftover', () => {
    const store = fakeStore();
    const short = nextLibraryJoke('yue', '講個短笑話', { seed: 3, store });
    const long = nextLibraryJoke('yue', '講個長笑話', { seed: 3, store });
    expect(short.length).toBeGreaterThan(4);
    expect(long.length).toBeGreaterThan(short.length);
    expect(short).not.toMatch(/瑜伽|stretch|月光光/);
    const zh = nextLibraryJoke('zh', '讲个笑话给我听', { seed: 4, store });
    expect(zh).not.toMatch(/[们个说这为来时会]/);
  });
});

describe('every canned library has short / medium / long', () => {
  it('companion libraries ship all three lengths in four languages', () => {
    const counts = companionLibraryCounts();
    for (const id of Object.keys(counts) as Array<keyof typeof counts>) {
      for (const lang of ['yue', 'zh', 'ja', 'en'] as const) {
        expect(counts[id][lang].short, `${id} ${lang} short`).toBeGreaterThan(0);
        expect(counts[id][lang].medium, `${id} ${lang} medium`).toBeGreaterThan(0);
        expect(counts[id][lang].long, `${id} ${lang} long`).toBeGreaterThan(0);
      }
    }
  });

  it('eat / piano / joke chips answer from the local library', () => {
    const joke = serveLocalLibraryTurn({ text: '講個笑話俾我聽', lang: 'yue', demoPhaseId: 'joke', fromChip: true });
    expect(joke?.library).toBe('joke');
    expect(joke?.line).not.toMatch(/瑜伽|伸展|月光光/);
    const eat = serveLocalLibraryTurn({ text: '一齊食飯喇', lang: 'yue', demoPhaseId: 'eat', fromChip: true });
    expect(eat?.library).toBe('eat');
    expect(eat?.line).toMatch(/食/);
    const piano = serveLocalLibraryTurn({ text: '彈鋼琴俾我聽', lang: 'yue', demoPhaseId: 'piano', fromChip: true });
    expect(piano?.move).toBe('piano');
    const chat = serveLocalLibraryTurn({ text: '同我傾吓偈', lang: 'yue', demoPhaseId: 'chat', fromChip: true });
    expect(chat?.library).toBe('chat');
    const learn = serveLocalLibraryTurn({ text: 'give me a short simple explainer', lang: 'en', demoPhaseId: 'learn', fromChip: true });
    expect(learn?.library).toBe('learn');
    expect(learn?.line).toMatch(/shadow|bubbles|echo/i);
    const recipe = serveLocalLibraryTurn({ text: '講個短食譜', lang: 'yue', demoPhaseId: 'recipe', fromChip: true });
    expect(recipe?.library).toBe('recipe');
    const trip = serveLocalLibraryTurn({ text: '講個長出遊主意', lang: 'yue', demoPhaseId: 'trip', fromChip: true });
    expect(trip?.library).toBe('trip');
    expect((trip?.line.length ?? 0)).toBeGreaterThan(recipe?.line.length ?? 0);
  });

  it('story and song picks honour named length', () => {
    expect(pickClassicFairyTaleForIntent('en', 0, 'tell me a short fairy tale').length).toBe('short');
    expect(['long', 'veryLong']).toContain(pickClassicFairyTaleForIntent('en', 0, 'tell me a long fairy tale').length);
    const shortSong = pickSongForLength('en', 0, 'sing a short song');
    const longSong = pickSongForLength('en', 0, 'sing a long song');
    expect(songsForLength('en', 'short')).toContainEqual(shortSong);
    expect(songsForLength('en', 'long')).toContainEqual(longSong);
    expect(longSong.join(' ').length).toBeGreaterThan(shortSong.join(' ').length);
  });

  it('music clips are banded into short / medium / long', () => {
    const counts = musicLibraryCounts();
    expect(counts.short + counts.medium + counts.long).toBeGreaterThan(10);
    expect(counts.long).toBeGreaterThan(0);
  });
});
