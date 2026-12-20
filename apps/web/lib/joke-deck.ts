// Shuffled joke deck — "never repeat" for the offline joke path.
//
// Owner 2026-12-08: "Add to 50 and never repeat". A random pick can repeat, so
// the fallback lane no longer picks randomly. Each language keeps a deck: a
// shuffled permutation of every joke index. Every ask takes the next index off
// the deck; when the deck is empty it is reshuffled for the next pass.
//
// Two details that a naive shuffle gets wrong:
//  1. the reshuffled deck's FIRST joke must differ from the LAST joke of the
//     previous pass — otherwise the boundary looks like a repeat;
//  2. the deck survives a reload, so a page refresh does not restart the run.
//
// Pure client-side, offline, deterministic given a seed. Storage is injectable
// for tests and falls back to an in-memory map when there is no localStorage.

import { asJokeLang, JOKE_BANK, jokesForLength, type JokeLang } from './joke-bank';
import { resolveLibraryLength, type LibraryLength } from './library-length';
import { fitAssistantReply } from './spoken-lang';

export const JOKE_DECK_VERSION = 1;
export const JOKE_DECK_KEY_PREFIX = 'amoji.jokeDeck.v1';

export interface JokeDeckState {
  v: number;
  lang: JokeLang;
  /** Bank size the deck was built for — a changed bank rebuilds the deck. */
  size: number;
  /** Indices still to be told, in order. Drawn from the front. */
  remaining: number[];
  /** Index of the last joke told, or -1 when none yet. */
  last: number;
  /** PRNG state so a reshuffle stays deterministic. */
  rng: number;
}

export interface JokeDeckStore {
  read(key: string): string | null;
  write(key: string, value: string): void;
  remove?(key: string): void;
}

export function jokeDeckKey(lang: JokeLang, length?: LibraryLength): string {
  return length
    ? `${JOKE_DECK_KEY_PREFIX}.${lang}.${length}`
    : `${JOKE_DECK_KEY_PREFIX}.${lang}`;
}

// ---------- deterministic PRNG (mulberry32) ----------

function nextRandom(state: number): { value: number; state: number } {
  let s = (state + 0x6d2b79f5) >>> 0;
  const t = s;
  let x = Math.imul(t ^ (t >>> 15), t | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  const value = (x ^ (x >>> 14)) >>> 0;
  return { value: value / 4294967296, state: s };
}

/** Fisher–Yates over 0..n-1, deterministic from `rng`. */
function shuffleIndices(n: number, rng: number): { order: number[]; rng: number } {
  const order = Array.from({ length: n }, (_, i) => i);
  let state = rng;
  for (let i = n - 1; i > 0; i -= 1) {
    const step = nextRandom(state);
    state = step.state;
    const j = Math.floor(step.value * (i + 1));
    const a = order[i]!;
    order[i] = order[j]!;
    order[j] = a;
  }
  return { order, rng: state };
}

/**
 * A fresh deck for `size` jokes. Deterministic for a given seed.
 * `avoidFirst` is the joke that must not open this deck (the previous pass's
 * last joke); when the shuffle puts it first, it is swapped with a random
 * other slot so the boundary never repeats.
 */
export function createJokeDeck(
  lang: string | undefined,
  seed: number,
  opts?: { size?: number; avoidFirst?: number },
): JokeDeckState {
  const L = asJokeLang(lang);
  const size = opts?.size ?? JOKE_BANK[L].length;
  const shuffled = shuffleIndices(size, (Math.abs(Math.trunc(seed)) || 1) >>> 0);
  const order = shuffled.order;
  const avoid = opts?.avoidFirst ?? -1;
  if (size > 1 && avoid >= 0 && order[0] === avoid) {
    const pick = Math.floor(nextRandom(shuffled.rng).value * (size - 1)) + 1;
    const a = order[0]!;
    order[0] = order[pick]!;
    order[pick] = a;
  }
  return { v: JOKE_DECK_VERSION, lang: L, size, remaining: order, last: -1, rng: shuffled.rng };
}

/** True when the stored value is a usable deck for this language + bank size. */
export function isValidJokeDeck(raw: unknown, lang: JokeLang, size: number): raw is JokeDeckState {
  if (!raw || typeof raw !== 'object') return false;
  const d = raw as Partial<JokeDeckState>;
  if (d.v !== JOKE_DECK_VERSION) return false;
  if (d.lang !== lang) return false;
  if (d.size !== size) return false;
  if (!Number.isInteger(d.rng)) return false;
  if (!Array.isArray(d.remaining) || d.remaining.length > size) return false;
  if (typeof d.last !== 'number' || !Number.isInteger(d.last) || d.last < -1 || d.last >= size) return false;
  const seen = new Set<number>();
  for (const n of d.remaining) {
    if (!Number.isInteger(n) || n < 0 || n >= size) return false;
    if (seen.has(n)) return false;
    seen.add(n);
  }
  return true;
}

/**
 * Draw the next joke index. Consumes one slot; reshuffles (avoiding `last`)
 * when the pass is exhausted. Deterministic: the returned deck carries the
 * advanced PRNG state, so the next reshuffle is reproducible.
 */
export function drawJokeIndex(deck: JokeDeckState): { index: number; deck: JokeDeckState } {
  let working = deck;
  if (working.remaining.length === 0) {
    const size = working.size;
    const shuffled = shuffleIndices(size, working.rng);
    const order = shuffled.order;
    if (size > 1 && working.last >= 0 && order[0] === working.last) {
      const pick = Math.floor(nextRandom(shuffled.rng).value * (size - 1)) + 1;
      const a = order[0]!;
      order[0] = order[pick]!;
      order[pick] = a;
    }
    working = { ...working, remaining: order, rng: shuffled.rng };
  }
  const index = working.remaining[0]!;
  return {
    index,
    deck: { ...working, remaining: working.remaining.slice(1), last: index },
  };
}

// ---------- storage ----------

const memory = new Map<string, string>();

/** Default store: localStorage when present, else a process-level memory map. */
export const defaultJokeStore: JokeDeckStore = {
  read(key) {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(key);
        if (raw != null) return raw;
      }
    } catch {
      /* private mode / blocked */
    }
    return memory.get(key) ?? null;
  },
  write(key, value) {
    memory.set(key, value);
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
    } catch {
      /* quota / private mode — the memory copy still keeps the run going */
    }
  },
  remove(key) {
    memory.delete(key);
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};

function parseDeck(raw: string | null, lang: JokeLang, size: number): JokeDeckState | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isValidJokeDeck(parsed, lang, size) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Load this language's deck, rebuilding it when the stored value is missing,
 * stale (old version / bank size changed) or corrupt. Never throws.
 */
export function loadJokeDeck(
  lang: string | undefined,
  opts?: { seed?: number; store?: JokeDeckStore },
): JokeDeckState {
  const L = asJokeLang(lang);
  const size = JOKE_BANK[L].length;
  const store = opts?.store ?? defaultJokeStore;
  let raw: string | null = null;
  try {
    raw = store.read(jokeDeckKey(L));
  } catch {
    raw = null;
  }
  const existing = parseDeck(raw, L, size);
  if (existing) return existing;
  const seed = opts?.seed ?? Math.floor(Math.random() * 2 ** 31);
  return createJokeDeck(L, seed, { size });
}

export function saveJokeDeck(
  deck: JokeDeckState,
  store: JokeDeckStore = defaultJokeStore,
): void {
  try {
    store.write(jokeDeckKey(deck.lang), JSON.stringify(deck));
  } catch {
    /* never break a joke because storage failed */
  }
}

/**
 * Full live path: load (or rebuild) the deck, draw the next joke, persist it,
 * and return the joke text. Consecutive calls in one session walk the whole
 * bank exactly once before any joke returns.
 */
export function nextLocalJoke(
  lang: string | undefined,
  opts?: { seed?: number; store?: JokeDeckStore },
): string {
  const L = asJokeLang(lang);
  const deck = loadJokeDeck(L, opts);
  const { index, deck: nextDeck } = drawJokeIndex(deck);
  saveJokeDeck(nextDeck, opts?.store ?? defaultJokeStore);
  return JOKE_BANK[L][index]!;
}

/**
 * Length-aware live path. Named short / medium / long in the user line wins.
 * Unspecified asks default to medium, or rotate medium → short → long when
 * `rotateWhenUnspecified` is set (repeat Joke chip taps).
 */
export function nextLibraryJoke(
  lang: string | undefined,
  userText = '',
  opts?: {
    seed?: number;
    store?: JokeDeckStore;
    rotationIndex?: number;
    rotateWhenUnspecified?: boolean;
  },
): string {
  const L = asJokeLang(lang);
  const length = resolveLibraryLength(userText, opts?.rotationIndex ?? 0, {
    rotateWhenUnspecified: opts?.rotateWhenUnspecified === true,
  });
  const bank = jokesForLength(L, length);
  const store = opts?.store ?? defaultJokeStore;
  const key = jokeDeckKey(L, length);
  let raw: string | null = null;
  try {
    raw = store.read(key);
  } catch {
    raw = null;
  }
  const existing = parseDeck(raw, L, bank.length);
  const seed = opts?.seed ?? Math.floor(Math.random() * 2 ** 31);
  const deck = existing ?? createJokeDeck(L, seed, { size: bank.length });
  const { index, deck: nextDeck } = drawJokeIndex(deck);
  try {
    store.write(key, JSON.stringify(nextDeck));
  } catch {
    /* never break a joke because storage failed */
  }
  const line = bank[index] ?? bank[0] ?? '';
  // zh banks still hold some Simplified lines; convert those. Yue is already
  // spoken Cantonese — OpenCC would rewrite 伙記 into 夥記.
  return L === 'zh' ? fitAssistantReply(line, 'zh') : line;
}

/** Test / Settings helper — forget the stored deck for one language. */
export function resetJokeDeck(lang: string | undefined, store: JokeDeckStore = defaultJokeStore): void {
  const L = asJokeLang(lang);
  try {
    store.remove?.(jokeDeckKey(L));
    store.remove?.(jokeDeckKey(L, 'short'));
    store.remove?.(jokeDeckKey(L, 'medium'));
    store.remove?.(jokeDeckKey(L, 'long'));
  } catch {
    /* ignore */
  }
}
