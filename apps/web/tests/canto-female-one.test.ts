/**
 * OWNER 2026-12-13 (J-127), verbatim:
 *
 *   「I find out cantonese female voice 2 is sound too old, better not use it.
 *     keep it in library. we only use cantonese female voice 1 for now.」
 *
 * Three facts this file pins, in the owner's own order:
 *   1. the Cantonese chat speaker is voice 1 — `zh-HK-HiuMaanNeural`, in the
 *      default choice, in every character's Edge cast, and after a stale pin;
 *   2. voice 2 (`zh-HK-HiuGaaiNeural`, `gtts:yue-HK:f:mid`) is KEPT in the
 *      library — same row, same id, still offered in Settings — so "keep it in
 *      library" is not a deletion;
 *   3. a saved pick that names voice 2 from BEFORE this decision is stale: it
 *      falls back to voice 1 without throwing and never silently revives her.
 *
 * Mandarin is deliberately untouched: he named Cantonese only, so the Mandarin
 * rows are asserted unchanged rather than guessed at.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHARACTERS } from '../lib/prefs';
import { edgeCastVoice } from '../lib/edge-cast';
import { resolveEdgeVoice } from '../lib/edge-tts';
import { HELD_BACK_EDGE_VOICE_IDS, isShippingEdgeVoice } from '../lib/voice-catalog';
import { selectTtsButtons, TIER_A_COUNTS } from '../lib/tts-button-registry';
import { resetVoiceExtras } from '../lib/voice-extras';

const VOICE_ONE = 'zh-HK-HiuMaanNeural';
const VOICE_TWO = 'zh-HK-HiuGaaiNeural';
const CHOICE_ONE = 'gtts:yue:f:mid';
const CHOICE_TWO = 'gtts:yue-HK:f:mid';

const FEMALE_CHARACTERS = CHARACTERS.filter((c) => c.gender === 'female');

afterEach(async () => {
  const picks = await import('../lib/voice-picks');
  picks.resetVoicePicks();
  resetVoiceExtras();
});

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

describe('the Cantonese chat speaker is voice 1', () => {
  it('resolves the default and the preferred female choice to HiuMaan', async () => {
    const capability = await import('../lib/voice-capability');
    const picks = await import('../lib/voice-picks');

    expect(capability.defaultVoiceChoice('yue').id).toBe(CHOICE_ONE);
    expect(capability.defaultVoiceChoice('yue').edgeVoiceId).toBe(VOICE_ONE);
    expect(capability.preferredVoiceChoiceForGender('yue', 'female').edgeVoiceId).toBe(VOICE_ONE);
    expect(picks.activeVoiceChoice('yue', 'female').id).toBe(CHOICE_ONE);
  });

  it('gives every female character voice 1 in the Edge cast — voice 2 is never the speaker', () => {
    // The cast still ASSIGNS both timbres so each of the 121 women keeps a
    // unique pitch/pace signature; the SPEAKER the line reaches is voice 1.
    expect(
      FEMALE_CHARACTERS.some((c) => edgeCastVoice(c.id, 'yue')?.id === VOICE_TWO),
      'the cast still uses both timbres (kept, not deleted)',
    ).toBe(true);

    for (const character of FEMALE_CHARACTERS) {
      const voice = resolveEdgeVoice({ lang: 'yue', gender: 'female', character: character.id });
      expect(voice.name, character.id).toBe(VOICE_ONE);
      expect(voice.ssmlLang).toBe('zh-HK');
    }
  });

  it('keeps the character\'s own pitch and pace so two women do not sound identical', () => {
    const castTwo = FEMALE_CHARACTERS.find((c) => edgeCastVoice(c.id, 'yue')?.id === VOICE_TWO);
    expect(castTwo, 'a character cast on voice 2 exists').toBeDefined();
    const personal = edgeCastVoice(castTwo!.id, 'yue')!;
    const resolved = resolveEdgeVoice({ lang: 'yue', gender: 'female', character: castTwo!.id });
    // Only the speaker changed; the personal signature survives.
    expect(resolved.pitch).toBe(personal.pitch);
    expect(resolved.rate).toBe(personal.rate);
  });

  it('still plays voice 2 when a caller names it explicitly (library audition)', () => {
    // An explicit id is an audition of that exact row (TTS-003 in Settings),
    // not a default. Substituting here would be the second-label bug.
    const voice = resolveEdgeVoice({ lang: 'yue', gender: 'female', voiceId: VOICE_TWO });
    expect(voice.name).toBe(VOICE_TWO);
  });
});

describe('voice 2 is kept in the library, not deleted', () => {
  it('keeps her catalogue row, choice id, Edge speaker and picker button', async () => {
    const capability = await import('../lib/voice-capability');
    const kept = capability.voiceChoiceById(CHOICE_TWO);
    expect(kept, 'voice 2 must still resolve').toBeDefined();
    expect(kept!.edgeVoiceId).toBe(VOICE_TWO);
    expect(kept!.n).toBe(2);
    expect(isShippingEdgeVoice(VOICE_TWO), 'still a servable Edge speaker').toBe(true);
    // Not deleted, not renumbered: Cantonese still lists two female rows.
    expect(TIER_A_COUNTS.yue).toBe(2);
    expect(capability.distinctVoiceCount('yue')).toBe(2);
    const females = selectTtsButtons('yue').filter((b) => b.deliveryGender === 'female');
    expect(females.map((b) => b.edgeVoiceId).sort()).toEqual([VOICE_TWO, VOICE_ONE]);
  });

  it('names her as held back rather than unservable', () => {
    expect(HELD_BACK_EDGE_VOICE_IDS).toContain(VOICE_TWO);
    // `shipping: false` in this catalogue means "the endpoint refuses it" —
    // she is not that, she is a taste decision. Nothing else is held back.
    expect(HELD_BACK_EDGE_VOICE_IDS).toHaveLength(1);
  });

  it('honours a Settings tap on her now — "selectable later" stays true', async () => {
    const picks = await import('../lib/voice-picks');
    picks.saveVoicePick('yue', CHOICE_TWO);
    expect(picks.voicePickFor('yue', 'female')).toBe(CHOICE_TWO);
    expect(picks.activeVoiceChoice('yue', 'female').edgeVoiceId).toBe(VOICE_TWO);
  });
});

describe('a stale saved pick on voice 2 falls back to voice 1', () => {
  it('drops the pin without throwing and never speaks voice 2', async () => {
    const h = withStorage({
      'amoji.voiceChoices.v2': JSON.stringify({ yue: { female: CHOICE_TWO } }),
    });
    try {
      vi.resetModules();
      const picks = await import('../lib/voice-picks');
      const capability = await import('../lib/voice-capability');
      const character = FEMALE_CHARACTERS[0]!;

      expect(() => picks.loadVoicePicks()).not.toThrow();
      expect(picks.voicePickFor('yue', 'female'), 'stale pin is dropped').toBeNull();

      const effective = picks.effectiveVoiceChoice('yue', character.id);
      expect(effective.id).toBe(CHOICE_ONE);
      expect(effective.pinned).toBe(false);
      expect(effective.playable).toBe(true);
      expect(effective.choice?.edgeVoiceId).toBe(VOICE_ONE);
      expect(picks.effectiveVoiceChoiceId('yue', character.id)).toBe(CHOICE_ONE);
      expect(picks.activeVoiceChoice('yue', 'female').id).toBe(CHOICE_ONE);
    } finally {
      h.restore();
      vi.resetModules();
    }
  });

  it('drops the stale pin on reload too — it cannot come back', async () => {
    const h = withStorage({
      'amoji.voiceChoices.v2': JSON.stringify({ yue: { female: CHOICE_TWO } }),
    });
    try {
      vi.resetModules();
      const picks = await import('../lib/voice-picks');
      picks.resetVoicePicks(true); // re-read the same stored payload
      expect(picks.voicePickFor('yue', 'female')).toBeNull();
      picks.resetVoicePicks(true);
      expect(picks.voicePickFor('yue', 'female')).toBeNull();
      // The male pin path is untouched by the Cantonese female decision.
      picks.saveVoicePick('yue', 'edge:zh-HK-WanLungNeural');
      expect(picks.voicePickFor('yue', 'male')).toBe('edge:zh-HK-WanLungNeural');
    } finally {
      h.restore();
      vi.resetModules();
    }
  });
});

describe('Mandarin is untouched — he named Cantonese only', () => {
  it('keeps both Mandarin females and the Mainland default', async () => {
    const capability = await import('../lib/voice-capability');
    expect(capability.preferredVoiceChoiceForGender('zh', 'female').id).toBe('gtts:zh-CN:f:mid');
    expect(capability.distinctVoiceCount('zh')).toBe(2);
    const females = selectTtsButtons('zh').filter((b) => b.deliveryGender === 'female');
    expect(females.map((b) => b.id).sort()).toEqual(['gtts:zh-CN:f:mid', 'gtts:zh-TW:f:mid']);
    expect(selectTtsButtons('zh').every((b) => b.edgeVoiceId !== VOICE_TWO)).toBe(true);
  });
});
