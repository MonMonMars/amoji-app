/**
 * MANDARIN FEMALES MUST BE GENUINELY DIFFERENT — owner report 2026-12-01:
 *
 *   "seems all female voice sound the same in mandarin"
 *
 * Two causes, both measured:
 *
 * 1. The picker offered three Mandarin females, but the third was
 *    `{ tl: 'zh-HK', edgeVoiceId: 'zh-CN-XiaoyiNeural' }`. Google's endpoint
 *    picks its speaker from `tl` alone, and `tl=zh-HK` is the SAME speaker as
 *    `tl=zh-CN`:
 *
 *      zh-CN : 19008 bytes  md5 5E7BAF4BA011…
 *      zh-HK : 19008 bytes  md5 5E7BAF4BA011…   <-- BYTE-IDENTICAL
 *      zh-TW : 18240 bytes  md5 48C18F796972…   <-- genuinely distinct
 *
 *    (re-measured 2026-12-01 with four sentences: the endpoint re-encodes the
 *    same speaker on a fresh request, but zh-HK always matched a zh-CN take
 *    and zh-TW never did. `tl=zh` was not stable, so it is not offered.)
 *    zh-HK is a Cantonese tag anyway — it must never return as a Mandarin
 *    female. Two distinct buttons is the honest ceiling.
 *
 * 2. Every unpinned character line resolved to the default button, so every
 *    female character spoke the one zh-CN woman. `effectiveVoiceChoiceId` now
 *    gives a Mandarin female her cast region (zh-CN or zh-TW) unless the user
 *    has pinned a voice.
 *
 * This file pins both, plus the removal fallback, so nobody re-adds the
 * duplicate or collapses the characters again.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EDGE_CAST_TABLE, DEFAULT_TTS_PROXY, setTtsProxy } from '../lib/edge-tts';
import {
  freeTierCeiling,
  shippingVoiceChoicesFor,
  showsFreeTierLimitNote,
  tlForChoice,
  voiceChoiceById,
} from '../lib/voice-capability';
import {
  effectiveVoiceChoiceId,
  resetVoicePicks,
  saveVoicePick,
  voicePickFor,
} from '../lib/voice-picks';
import { edgeCastVoice } from '../lib/edge-cast';
import {
  isFemaleNeuralVoice,
  isMaleNeuralVoice,
  isShippingEdgeVoice,
} from '../lib/voice-catalog';
import { CHARACTERS } from '../lib/prefs';

const ZH_FEMALE = CHARACTERS.filter((c) => c.gender === 'female');

beforeEach(() => {
  setTtsProxy(DEFAULT_TTS_PROXY);
  resetVoicePicks();
});

afterEach(() => {
  resetVoicePicks();
  setTtsProxy(DEFAULT_TTS_PROXY);
});

describe('the Mandarin female picker has no duplicate button', () => {
  it('offers exactly the two real gTTS speakers, zh-CN and zh-TW', () => {
    const female = shippingVoiceChoicesFor('zh').filter((c) => c.deliveryGender === 'female');
    expect(female.map((c) => c.tl)).toEqual(['zh-CN', 'zh-TW']);
    expect(new Set(female.map((c) => c.tl)).size).toBe(female.length);
  });

  it('never re-adds zh-HK as a Mandarin female (same MP3 as zh-CN)', () => {
    const female = shippingVoiceChoicesFor('zh').filter((c) => c.deliveryGender === 'female');
    expect(female.some((c) => c.tl === 'zh-HK')).toBe(false);
    // The removed pin no longer resolves to a button either.
    expect(voiceChoiceById('gtts:zh-HK:f:mid')).toBeUndefined();
  });

  it('tells the truth in the free-tier note: six females, four males', () => {
    // Two Google Mandarin women (zh-CN, zh-TW) + Xiaoyi on the relay since
    // 2026-12-07, and three library women + one library male since J-128
    // (2026-12-13) — so the borderline note is not shown.
    expect(freeTierCeiling('zh')).toMatchObject({ female: 6, male: 4 });
    expect(showsFreeTierLimitNote('zh')).toBe(false);
  });
});

describe('the per-character Mandarin CAST is not one voice', () => {
  it('spreads female characters across more than one resolved Mandarin voice', () => {
    const female = Object.entries(EDGE_CAST_TABLE)
      .map(([id, row]) => [id, row.zh!] as const)
      .filter(([, voice]) => isFemaleNeuralVoice(voice));
    expect(female.length).toBeGreaterThan(3);
    const voices = new Set(female.map(([, voice]) => voice));
    expect(voices.size, [...voices].join(', ')).toBeGreaterThan(1);
    // The Taiwan female is what makes a free-tier comparison audible.
    expect(voices.has('zh-TW-HsiaoChenNeural')).toBe(true);
    for (const [id, voice] of female) {
      expect(isShippingEdgeVoice(voice), `${id} → ${voice}`).toBe(true);
      expect(isMaleNeuralVoice(voice), `${id} → ${voice}`).toBe(false);
    }
  });

  it('keeps every male character on a male Mandarin voice', () => {
    const male = Object.entries(EDGE_CAST_TABLE)
      .map(([id, row]) => [id, row.zh!] as const)
      .filter(([, voice]) => isMaleNeuralVoice(voice));
    expect(male.length).toBeGreaterThan(0);
    for (const [id, voice] of male) {
      expect(isFemaleNeuralVoice(voice), `${id} → ${voice}`).toBe(false);
      expect(isShippingEdgeVoice(voice), `${id} → ${voice}`).toBe(true);
    }
  });
});

describe('character lines spread across the two real Mandarin speakers', () => {
  it('gives unpinned female characters both zh-CN and zh-TW', () => {
    const tls = new Set(
      ZH_FEMALE.map((c) => tlForChoice('zh', effectiveVoiceChoiceId('zh', c.id))),
    );
    expect(tls.size, [...tls].join(', ')).toBeGreaterThan(1);
    for (const tl of tls) expect(['zh-CN', 'zh-TW']).toContain(tl);
    // The Taiwan bucket really exists in the live roster, not just the table.
    const taiwan = ZH_FEMALE.filter((c) => edgeCastVoice(c.id, 'zh')?.ssmlLang === 'zh-TW');
    expect(taiwan.length).toBeGreaterThan(0);
    expect(taiwan.length).toBeLessThan(ZH_FEMALE.length);
  });

  it('leaves Cantonese, Japanese and English character defaults untouched', () => {
    const expected = { yue: 'yue', ja: 'ja', en: 'en-US' } as const;
    for (const locale of ['yue', 'ja', 'en'] as const) {
      for (const character of ZH_FEMALE.slice(0, 12)) {
        expect(
          tlForChoice(locale, effectiveVoiceChoiceId(locale, character.id)),
          `${locale} ${character.id}`,
        ).toBe(expected[locale]);
      }
    }
  });

  it('a saved pin always beats the cast region', () => {
    const taiwan = ZH_FEMALE.find((c) => edgeCastVoice(c.id, 'zh')?.ssmlLang === 'zh-TW')!;
    saveVoicePick('zh', 'gtts:zh-CN:f:mid');
    expect(tlForChoice('zh', effectiveVoiceChoiceId('zh', taiwan.id))).toBe('zh-CN');
    resetVoicePicks();
    saveVoicePick('zh', 'gtts:zh-TW:f:mid');
    expect(tlForChoice('zh', effectiveVoiceChoiceId('zh', taiwan.id))).toBe('zh-TW');
  });
});

describe('a saved zh-HK Mandarin pick degrades to a real voice, never silence', () => {
  function withStorage(seed: Record<string, string>) {
    const g = globalThis as { localStorage?: Storage };
    const prev = g.localStorage;
    const map = new Map(Object.entries(seed));
    g.localStorage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => { map.set(k, v); },
      removeItem: (k: string) => { map.delete(k); },
      clear: () => map.clear(),
      key: (i: number) => [...map.keys()][i] ?? null,
      get length() { return map.size; },
    } as unknown as Storage;
    return { restore: () => { g.localStorage = prev; } };
  }

  it('drops the removed pin and resolves that character to a shipping Mandarin female', async () => {
    const h = withStorage({
      'amoji.voiceChoices.v2': JSON.stringify({
        zh: { female: 'gtts:zh-HK:f:mid' },
      }),
    });
    vi.resetModules();
    const picks = await import('../lib/voice-picks');

    const female = CHARACTERS.find((c) => c.gender === 'female')!;
    const effective = picks.effectiveVoiceChoice('zh', female.id);

    // The duplicate pin is gone...
    expect(picks.voicePickFor('zh', 'female')).toBeNull();
    // ...and a real Mandarin female takes over (never null, never silent).
    expect(effective.id).not.toBeNull();
    expect(effective.playable).toBe(true);
    expect(['zh-CN', 'zh-TW']).toContain(effective.choice!.tl);
    expect(isShippingEdgeVoice(effective.choice!.edgeVoiceId!)).toBe(true);

    h.restore();
    vi.resetModules();
  });
});
