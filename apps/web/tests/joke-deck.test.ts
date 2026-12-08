// Owner 2026-12-08: "Add to 50 and never repeat".
//
// Two things are pinned here:
//   1. the bank really holds the shipped count per language, with no two
//      entries identical and none of them a presence line;
//   2. the deck never repeats: a full pass is a permutation, the pass boundary
//      never repeats the previous pass's last joke, and the deck survives a
//      reload (persisted) while a corrupt/stale value is discarded, not fatal.

import { describe, expect, it } from 'vitest';
import { JOKE_BANK, JOKE_COUNTS } from '../lib/joke-bank';
import {
  createJokeDeck,
  drawJokeIndex,
  jokeDeckKey,
  JOKE_DECK_VERSION,
  loadJokeDeck,
  nextLocalJoke,
  type JokeDeckStore,
} from '../lib/joke-deck';
import { FALLBACK_BANKS } from '../lib/client-chat';

const LANGS = ['yue', 'zh', 'ja', 'en'] as const;
type Lang = (typeof LANGS)[number];

/** In-memory store so tests never touch the real localStorage. */
function fakeStore(): JokeDeckStore & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    read: (key) => map.get(key) ?? null,
    write: (key, value) => { map.set(key, value); },
    remove: (key) => { map.delete(key); },
  };
}

const PRESENCE = new Set(Object.values(FALLBACK_BANKS).flat());

describe('joke bank — volume and shape', () => {
  it('ships 50 jokes in every language (the owner asked for 50)', () => {
    for (const lang of LANGS) {
      expect(JOKE_BANK[lang].length, lang).toBe(JOKE_COUNTS[lang]);
      expect(JOKE_COUNTS[lang], lang).toBeGreaterThanOrEqual(50);
    }
  });

  it('never repeats a joke string inside one language', () => {
    for (const lang of LANGS) {
      const seen = new Set<string>();
      for (const joke of JOKE_BANK[lang]) {
        expect(seen.has(joke), `${lang} duplicate: ${joke}`).toBe(false);
        seen.add(joke);
      }
    }
  });

  it('contains no presence line and no empty joke', () => {
    for (const lang of LANGS) {
      for (const joke of JOKE_BANK[lang]) {
        expect(joke.trim().length, lang).toBeGreaterThan(4);
        expect(PRESENCE.has(joke), `${lang} ${joke}`).toBe(false);
        expect(joke, `${lang} ${joke}`).not.toMatch(/我喺度|慢慢嚟|聽到喇|I'm right here|take your time/i);
      }
    }
  });

  it('keeps every setup short enough for one breath of TTS', () => {
    for (const lang of LANGS) {
      for (const joke of JOKE_BANK[lang]) {
        // CJK lines are dense; only cap the physical length generously.
        expect(joke.length, `${lang} ${joke}`).toBeLessThanOrEqual(160);
      }
    }
  });
});

describe('joke deck — one pass covers the whole bank exactly once', () => {
  for (const lang of LANGS) {
    it(`draws every ${lang} joke once before repeating`, () => {
      const size = JOKE_BANK[lang].length;
      let deck = createJokeDeck(lang, 20261208);
      const drawn: number[] = [];
      for (let i = 0; i < size; i += 1) {
        const next = drawJokeIndex(deck);
        drawn.push(next.index);
        deck = next.deck;
      }
      expect(drawn).toHaveLength(size);
      expect(new Set(drawn).size).toBe(size);
      expect([...drawn].sort((a, b) => a - b)).toEqual(
        Array.from({ length: size }, (_, i) => i),
      );
    });
  }

  it('is deterministic for the same seed', () => {
    const a = createJokeDeck('en', 4242);
    const b = createJokeDeck('en', 4242);
    const seqA: number[] = [];
    const seqB: number[] = [];
    let da = a;
    let db = b;
    for (let i = 0; i < 120; i += 1) {
      const na = drawJokeIndex(da);
      const nb = drawJokeIndex(db);
      seqA.push(na.index);
      seqB.push(nb.index);
      da = na.deck;
      db = nb.deck;
    }
    expect(seqA).toEqual(seqB);
  });
});

describe('joke deck — the pass boundary never repeat', () => {
  for (const lang of LANGS) {
    it(`never draws the same ${lang} joke twice in a row across 20 passes`, () => {
      const size = JOKE_BANK[lang].length;
      let deck = createJokeDeck(lang, 987654321);
      const drawn: number[] = [];
      for (let i = 0; i < size * 20; i += 1) {
        const next = drawJokeIndex(deck);
        drawn.push(next.index);
        deck = next.deck;
      }
      // No consecutive repeat at all — this is the boundary guard.
      for (let i = 1; i < drawn.length; i += 1) {
        expect(drawn[i], `${lang} repeat at draw ${i}`).not.toBe(drawn[i - 1]);
      }
      // Every aligned window of `size` is a complete pass.
      for (let pass = 1; pass < 20; pass += 1) {
        const chunk = drawn.slice(pass * size, (pass + 1) * size);
        expect(new Set(chunk).size, `${lang} pass ${pass}`).toBe(size);
      }
    });
  }

  it('rewrites a deck whose shuffle would open on the previous last joke', () => {
    // Force the collision: a one-joke-away deck whose reshuffle starts on
    // `last`. createJokeDeck with avoidFirst must move it.
    for (let seed = 1; seed <= 200; seed += 1) {
      const deck = createJokeDeck('en', seed, { avoidFirst: 7 });
      expect(deck.remaining[0], `seed ${seed}`).not.toBe(7);
    }
  });
});

describe('joke deck — persistence', () => {
  it('survives a simulated reload without restarting the pass', () => {
    const store = fakeStore();
    const first = nextLocalJoke('yue', { seed: 11, store });
    // "Reload": a brand-new call with the same store, and a DIFFERENT seed that
    // must be ignored because a valid deck is already stored.
    const second = nextLocalJoke('yue', { seed: 999_999, store });
    expect(second).not.toBe(first);

    const drawn = [first, second];
    for (let i = 2; i < JOKE_BANK.yue.length; i += 1) {
      drawn.push(nextLocalJoke('yue', { store }));
    }
    expect(new Set(drawn).size).toBe(JOKE_BANK.yue.length);
  });

  it('stores the deck under a versioned key', () => {
    const store = fakeStore();
    nextLocalJoke('ja', { seed: 5, store });
    expect(store.map.has(jokeDeckKey('ja'))).toBe(true);
    expect(jokeDeckKey('ja')).toBe(`amoji.jokeDeck.v${JOKE_DECK_VERSION}.ja`);
    const saved = JSON.parse(store.map.get(jokeDeckKey('ja'))!) as { v: number; size: number };
    expect(saved.v).toBe(JOKE_DECK_VERSION);
    expect(saved.size).toBe(JOKE_BANK.ja.length);
  });

  it('resumes the stored deck instead of rebuilding it', () => {
    const store = fakeStore();
    nextLocalJoke('en', { seed: 3, store });
    const loaded = loadJokeDeck('en', { seed: 777_777, store });
    expect(loaded.remaining.length).toBe(JOKE_BANK.en.length - 1);
    expect(loaded.last).toBeGreaterThanOrEqual(0);
  });
});

describe('joke deck — corrupt and stale values are discarded, never fatal', () => {
  const corruptValues = [
    '{not json',
    '',
    'null',
    JSON.stringify({ v: JOKE_DECK_VERSION, lang: 'zh', size: 3, remaining: 'nope', last: 0, rng: 1 }),
    JSON.stringify({ v: 0, lang: 'zh', size: 50, remaining: [], last: -1, rng: 1 }),
    // Right shape, wrong bank size (a stale deck from an older bank).
    JSON.stringify({ v: JOKE_DECK_VERSION, lang: 'zh', size: 3, remaining: [0, 1, 2], last: 2, rng: 1 }),
    // Duplicate indices make a pass immeasurable.
    JSON.stringify({ v: JOKE_DECK_VERSION, lang: 'zh', size: 50, remaining: [1, 1], last: -1, rng: 1 }),
  ];

  for (const [i, raw] of corruptValues.entries()) {
    it(`rebuilds after corrupt value #${i}`, () => {
      const store = fakeStore();
      store.write(jokeDeckKey('zh'), raw);
      const joke = nextLocalJoke('zh', { seed: 1, store });
      expect(JOKE_BANK.zh).toContain(joke);
      const saved = JSON.parse(store.map.get(jokeDeckKey('zh'))!) as { v: number; size: number };
      expect(saved).toMatchObject({ v: JOKE_DECK_VERSION, size: JOKE_BANK.zh.length });
    });
  }

  it('never throws when the storage backend itself fails', () => {
    const hostile: JokeDeckStore = {
      read() { throw new Error('blocked'); },
      write() { throw new Error('quota'); },
      remove() { throw new Error('blocked'); },
    };
    expect(() => nextLocalJoke('en', { seed: 2, store: hostile })).not.toThrow();
    expect(JOKE_BANK.en).toContain(nextLocalJoke('en', { seed: 2, store: hostile }));
  });
});
