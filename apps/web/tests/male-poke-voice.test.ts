// J-125 — the male poke voice.
//
// Owner, verbatim (2026-12-13):
//   「the male poke voice is now super ugly, please find me new ones and let me select」
//
// Two things are pinned here:
//   (1) the REJECTED configuration is gone from a man's poke — the female
//       `{ surprise: 0.62 }` contour lifted WanLung by +0.2126 pitch, which
//       edge-cast.ts already says reads as female;
//   (2) every auditionable male option is a REAL male neural, sits inside the
//       non-artifact pitch band, and names the same speaker as the relay seed
//       it is auditioned through.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { isMaleNeuralVoice } from '../lib/voice-catalog';
import { RELAY_MALE_SEEDS, allRelayMaleChoices } from '../lib/voice-capability';
import {
  DEFAULT_MALE_POKE_VOICE_ID,
  FEMALE_POKE_PROSODY,
  MALE_POKE_PITCH_BAND,
  MALE_POKE_PROSODY,
  MALE_POKE_VOICE_OPTIONS,
  REJECTED_MALE_SURPRISE_WEIGHT,
  defaultMalePokeVoice,
  malePokeVoiceById,
  malePokeVoiceChoiceId,
  malePokeVoiceIsValid,
  pokePlanPitch,
  pokeProsodyFor,
} from '../lib/male-poke-voice';

const here = fileURLToPath(new URL('.', import.meta.url));

describe('male poke voice options', () => {
  it('are numbered 1..N with unique, stable ids', () => {
    MALE_POKE_VOICE_OPTIONS.forEach((option, i) => {
      expect(option.n, `option ${i}`).toBe(i + 1);
      expect(option.id).toBe(`mp${i + 1}`);
    });
    expect(new Set(MALE_POKE_VOICE_OPTIONS.map((o) => o.id)).size).toBe(MALE_POKE_VOICE_OPTIONS.length);
    expect(new Set(MALE_POKE_VOICE_OPTIONS.map((o) => o.edgeVoiceId)).size).toBe(MALE_POKE_VOICE_OPTIONS.length);
  });

  it('every option is a real male neural inside the non-artifact band', () => {
    for (const option of MALE_POKE_VOICE_OPTIONS) {
      expect(isMaleNeuralVoice(option.edgeVoiceId), option.edgeVoiceId).toBe(true);
      expect(option.pitch, `${option.id} pitch`).toBeGreaterThanOrEqual(MALE_POKE_PITCH_BAND.min);
      expect(option.pitch, `${option.id} pitch`).toBeLessThanOrEqual(MALE_POKE_PITCH_BAND.max);
      expect(malePokeVoiceIsValid(option), option.id).toBe(true);
    }
  });

  it('names exactly the male speakers the relay actually serves (drift guard)', () => {
    // The rail is built from RELAY_MALE_SEEDS; this list is the pickable
    // subset. Equality means a seed added/removed upstream cannot leave the
    // audition list pointing at a speaker the relay does not carry.
    expect(MALE_POKE_VOICE_OPTIONS.map((o) => o.edgeVoiceId)).toEqual(
      RELAY_MALE_SEEDS.map((seed) => seed.edgeVoiceId),
    );
  });

  it('ships a default that is one of the options and is WanLung on Cantonese', () => {
    const def = malePokeVoiceById(DEFAULT_MALE_POKE_VOICE_ID);
    expect(def).not.toBeNull();
    expect(def!.locale).toBe('yue');
    expect(def!.edgeVoiceId).toBe('zh-HK-WanLungNeural');
  });

  it('gives every language its own default man', () => {
    expect(defaultMalePokeVoice('yue').edgeVoiceId).toBe('zh-HK-WanLungNeural');
    expect(defaultMalePokeVoice('zh').edgeVoiceId).toBe('zh-CN-YunjianNeural');
    expect(defaultMalePokeVoice('ja').edgeVoiceId).toBe('ja-JP-KeitaNeural');
    expect(defaultMalePokeVoice('en').edgeVoiceId).toBe('en-US-GuyNeural');
  });

  it('auditions through the existing voice-rail choice id', () => {
    for (const option of MALE_POKE_VOICE_OPTIONS) {
      expect(malePokeVoiceChoiceId(option)).toBe(`edge:${option.edgeVoiceId}`);
    }
  });

  it('quotes the same rail number the owner actually sees', () => {
    // The rail numbers males after that language's female buttons. Asserting
    // against allRelayMaleChoices() (not a copy of the numbers) means "keep
    // number 3" cannot drift when a female button is added upstream.
    for (const option of MALE_POKE_VOICE_OPTIONS) {
      const live = allRelayMaleChoices().find((choice) => choice.edgeVoiceId === option.edgeVoiceId);
      expect(live, option.edgeVoiceId).toBeDefined();
      expect(option.railNumber, option.id).toBe(live!.n);
    }
  });
});

describe('poke prosody: female keeps the owner reaction, male drops the lift', () => {
  it('keeps the owner-approved female reaction byte-identical', () => {
    expect(FEMALE_POKE_PROSODY).toEqual({
      emotionHints: { surprise: 0.62 },
      intensity: 1.05,
      rateBias: 0,
    });
    expect(pokeProsodyFor('female')).toBe(FEMALE_POKE_PROSODY);
  });

  it('uses neutral pitch and a small pace lift for a man', () => {
    expect(pokeProsodyFor('male')).toBe(MALE_POKE_PROSODY);
    expect(MALE_POKE_PROSODY.emotionHints).toBeUndefined();
    expect(MALE_POKE_PROSODY.rateBias).toBeGreaterThan(0);
  });

  it('the rejected female contour is above the band — that is why it was rejected', () => {
    const rejected = pokePlanPitch({
      emotionHints: { surprise: REJECTED_MALE_SURPRISE_WEIGHT },
      intensity: 1.05,
      rateBias: 0,
    });
    // +0.2126 on a man's neural: the measured "super ugly" lift.
    expect(rejected).toBeGreaterThan(MALE_POKE_PITCH_BAND.max);
    expect(rejected).toBeCloseTo(0.2126, 3);
    // The shipped male plan is exactly neutral, inside the band.
    expect(pokePlanPitch(MALE_POKE_PROSODY)).toBe(0);
  });

  it('playPokeBurst no longer applies the rejected config to any line', () => {
    const voice = readFileSync(join(here, '../lib/voice.ts'), 'utf8');
    const burst = voice.slice(
      voice.indexOf('export function playPokeBurst'),
      voice.indexOf('export function playLaughBurst'),
    );
    // Strip `//` comments: the MERGE NOTE legitimately quotes the rejected
    // literal, so only executable code is checked.
    const code = burst.replace(/\/\/[^\n]*/g, '');
    expect(code).toContain('pokeProsodyFor');
    expect(code).toContain('pokeSpeechLine');
    // The literal rejected contour must not live in the poke path any more.
    expect(code).not.toContain('surprise: 0.62');
  });
});
