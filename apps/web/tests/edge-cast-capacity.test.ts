/**
 * The Cantonese cast must never crash the app again.
 *
 * 2026-12-05: the roster grew to 77 female characters while `POOLS.yue.female`
 * held one voice (1 × 10 pitch × 5 pace = 50 slots). `combosFor` threw at
 * module load, so anything importing `lib/voice` — including
 * `poke-speech-idle-gate.test.ts` — failed at collection and the app could not
 * boot. The owner restored HiuGaai as a second Cantonese female (2 × 10 × 5 =
 * 100 slots) and asked for a cast that degrades instead of throwing if a
 * voice list shrinks again.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildEdgeCast, edgeCastRoster, edgeCastVoice } from '../lib/edge-cast';

/**
 * The three Cantonese neural voices confirmed on the live consumer list
 * (speech.platform.bing.com/voices/list, HTTP 200, 315 voices, 2026-12-05).
 * No invented ids: casting a name absent from that list fails the whole line.
 */
const CONFIRMED_ZH_HK = [
  'zh-HK-HiuGaaiNeural',
  'zh-HK-HiuMaanNeural',
  'zh-HK-WanLungNeural',
] as const;
const CONFIRMED_YUE_FEMALE = ['zh-HK-HiuGaaiNeural', 'zh-HK-HiuMaanNeural'] as const;

const roster = edgeCastRoster();
const females = roster.filter((c) => c.gender === 'female');
const males = roster.filter((c) => c.gender === 'male');

function yueTriple(characterId: string): string {
  const voice = edgeCastVoice(characterId, 'yue')!;
  return `${voice.id}|${voice.pitch}|${voice.rate}`;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Cantonese cast capacity', () => {
  it('imports without throwing and covers every character in yue', () => {
    // A module-scope throw would have stopped this file collecting at all.
    expect(roster.length).toBeGreaterThan(0);
    for (const character of roster) {
      expect(edgeCastVoice(character.id, 'yue'), character.id).not.toBeNull();
    }
  });

  it('keeps two distinct Cantonese female voices, HiuGaai pinned by id', () => {
    const ids = new Set(females.map((c) => edgeCastVoice(c.id, 'yue')!.id));
    expect(ids.size).toBeGreaterThanOrEqual(2);
    // The owner's 2026-12-05 decision: a future agent must not silently drop
    // HiuGaai and take the pool back under capacity.
    expect(ids.has('zh-HK-HiuGaaiNeural'), 'HiuGaai must stay in the cast pool').toBe(true);
    expect(ids.has('zh-HK-HiuMaanNeural'), 'HiuMaan must stay in the cast pool').toBe(true);
  });

  it('uses only confirmed zh-HK ids for the Cantonese cast', () => {
    for (const character of females) {
      const id = edgeCastVoice(character.id, 'yue')!.id;
      expect(CONFIRMED_YUE_FEMALE, character.id).toContain(id);
    }
    for (const character of males) {
      const id = edgeCastVoice(character.id, 'yue')!.id;
      expect(CONFIRMED_ZH_HK, character.id).toContain(id);
      expect(id, character.id).toBe('zh-HK-WanLungNeural');
    }
  });

  it('gives every female a unique voice/pitch/rate triple', () => {
    // The single-HiuMaan pool only had 50 slots; the roster is past that.
    expect(females.length).toBeGreaterThan(50);
    const triples = females.map((c) => yueTriple(c.id));
    expect(new Set(triples).size, `unique triples for ${females.length} females`).toBe(females.length);
  });

  it('degrades a too-small pool to a complete cast without throwing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ids = Array.from({ length: 12 }, (_, i) => `tiny-${i}`);
    // 1 voice × 2 pitches × 2 paces = 4 slots for 12 characters.
    const cast = buildEdgeCast(
      ids,
      [{ id: 'zh-HK-HiuGaaiNeural', ssmlLang: 'zh-HK' }],
      [0, 0.1],
      [0, 0.05],
      'tiny female',
    );

    expect(cast.size).toBe(ids.length);
    for (const id of ids) expect(cast.get(id), id).toBeDefined();

    // Wrapping reuses the four real combinations cyclically; it never invents
    // a voice or a pitch/pace pair.
    const triples = new Set(
      [...cast.values()].map((v) => `${v.id}|${v.pitch}|${v.rate}`),
    );
    expect(triples.size).toBe(4);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toMatch(/12 tiny female characters.*4 .*slots/i);
  });

  it('covers every male with a distinct triple and never throws', () => {
    expect(males.length).toBeGreaterThan(0);
    const triples = males.map((c) => yueTriple(c.id));
    expect(new Set(triples).size, `unique triples for ${males.length} males`).toBe(males.length);
    for (const voice of males.map((c) => edgeCastVoice(c.id, 'yue')!)) {
      expect(voice.id).toBe('zh-HK-WanLungNeural');
      expect(voice.pitch).toBeLessThanOrEqual(0);
    }
  });
});
