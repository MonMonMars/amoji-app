/**
 * Conversation log cap. J-185 keeps history for the same character;
 * `clearHistory` remains the Settings / character-switch wipe.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  HISTORY_MAX_TURNS,
  clearHistory,
  loadHistory,
  saveHistory,
} from '../lib/companion-store';

const mem = new Map<string, string>();
const ls = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => {
    mem.set(k, v);
  },
  removeItem: (k: string) => {
    mem.delete(k);
  },
  clear: () => mem.clear(),
  key: (i: number) => [...mem.keys()][i] ?? null,
  get length() {
    return mem.size;
  },
};

describe('companion history clear + cap (J-175)', () => {
  beforeEach(() => {
    mem.clear();
    (globalThis as { localStorage?: Storage }).localStorage = ls as unknown as Storage;
  });

  it('clearHistory wipes the stored conversation', () => {
    saveHistory([
      { role: 'user', content: 'hello' },
      { role: 'assistant', content: 'hi' },
    ]);
    expect(loadHistory()).toHaveLength(2);
    clearHistory();
    expect(loadHistory()).toHaveLength(0);
  });

  it('saveHistory truncates to HISTORY_MAX_TURNS', () => {
    const many = Array.from({ length: HISTORY_MAX_TURNS + 12 }, (_, i) => ({
      role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      content: `turn-${i}`,
    }));
    saveHistory(many);
    const loaded = loadHistory();
    expect(loaded).toHaveLength(HISTORY_MAX_TURNS);
    expect(loaded[0]!.content).toBe(`turn-12`);
    expect(loaded[loaded.length - 1]!.content).toBe(`turn-${HISTORY_MAX_TURNS + 11}`);
  });
});
