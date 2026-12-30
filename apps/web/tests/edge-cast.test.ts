import { describe, expect, it } from 'vitest';
import { edgeCastRoster, edgeCastVoice } from '../lib/edge-cast';
import { isFemaleNeuralVoice, isMaleNeuralVoice } from '../lib/voice-catalog';

const LOCALES = ['yue', 'zh', 'ja', 'en'] as const;

describe('per-character Edge cast', () => {
  it('gives every roster character a unique signature in every locale (no wrapping)', () => {
    const roster = edgeCastRoster();
    expect(roster.length).toBeGreaterThan(40);
    for (const locale of LOCALES) {
      const seen = new Set<string>();
      const femaleVoices = new Set<string>();
      for (const c of roster) {
        const voice = edgeCastVoice(c.id, locale);
        expect(voice, c.id).not.toBeNull();
        const key = `${voice!.id}|${voice!.pitch}|${voice!.rate}`;
        // J-005: every real roster character has a distinct pitch/pace slot;
        // the widened ladders cover Japanese 119F / 56M without wrapping.
        expect(seen.has(key), `${locale} ${c.id} shares ${key}`).toBe(false);
        seen.add(key);
        if (c.gender === 'female') {
          expect(isFemaleNeuralVoice(voice!.id), voice!.id).toBe(true);
          expect(isMaleNeuralVoice(voice!.id), voice!.id).toBe(false);
          expect(voice!.pitch, `${locale} ${c.id}`).toBeGreaterThanOrEqual(0);
          femaleVoices.add(voice!.id);
        } else {
          expect(isMaleNeuralVoice(voice!.id), voice!.id).toBe(true);
          expect(isFemaleNeuralVoice(voice!.id), voice!.id).toBe(false);
          expect(voice!.pitch, `${locale} ${c.id}`).toBeLessThanOrEqual(0);
        }
      }
      expect(femaleVoices.size).toBeGreaterThan(0);
      expect(seen.size).toBe(roster.length);
    }
  });

  it('keeps male Cantonese SSML rate offsets conversational, not sluggish', () => {
    const males = edgeCastRoster().filter((c) => c.gender === 'male');
    const rates = males.map((c) => edgeCastVoice(c.id, 'yue')!.rate);
    expect(rates.every((r) => r >= 0.02)).toBe(true);
    expect(Math.min(...rates)).toBeGreaterThanOrEqual(0.02);
  });

  it('spreads English and Mandarin across many neural voices, and keeps Yue on zh-HK', () => {
    const females = edgeCastRoster().filter((c) => c.gender === 'female');
    const ids = (locale: string) => new Set(females.map((c) => edgeCastVoice(c.id, locale)!.id));
    expect(ids('en').size).toBeGreaterThan(10);
    expect(ids('zh').size).toBeGreaterThan(2);
    expect([...ids('yue')].every((id) => id.startsWith('zh-HK-'))).toBe(true);
    // Both reachable Cantonese female neurals are used across the cast.
    expect(ids('yue').size).toBe(2);
    expect(ids('ja')).toEqual(new Set(['ja-JP-NanamiNeural']));
    const shared = females.filter((c) => edgeCastVoice(c.id, 'ja')!.id === 'ja-JP-NanamiNeural');
    expect(shared.length).toBe(females.length);
    const pitches = new Set(shared.map((c) => `${edgeCastVoice(c.id, 'ja')!.pitch}|${edgeCastVoice(c.id, 'ja')!.rate}`));
    // J-005: Nanami's widened ladder gives every woman her own pitch/pace slot.
    expect(pitches.size).toBe(shared.length);
    expect(pitches.size).toBeGreaterThan(100);
  });
});