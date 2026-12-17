import { describe, expect, it } from 'vitest';
import { cantoNanoAvailable } from '../lib/canto-nano';
import { formatVoiceChain, freeVoiceHops } from '../lib/tts-chain';

describe('free TTS chain', () => {
  it('is HTTP MP3 first, then Edge neural, then speechSynthesis last', () => {
    for (const locale of ['en', 'zh', 'ja']) {
      expect(freeVoiceHops(locale, { cantoNano: false })).toEqual(['gtts', 'edge', 'synth']);
    }
  });

  it('adds canto-tts-nano for Yue only when that runtime is present', () => {
    expect(cantoNanoAvailable()).toBe(false);
    expect(freeVoiceHops('yue', { cantoNano: cantoNanoAvailable() })).toEqual(['gtts', 'edge', 'synth']);
    expect(freeVoiceHops('yue', { cantoNano: true })).toEqual(['gtts', 'edge', 'canto-nano', 'synth']);
    expect(freeVoiceHops('zh', { cantoNano: true })).toEqual(['gtts', 'edge', 'synth']);
  });

  it('drops Edge when the neural toggle is off and can show an opt-in lead', () => {
    expect(formatVoiceChain(freeVoiceHops('en', { edge: false }))).toBe('gtts→synth');
    expect(formatVoiceChain(freeVoiceHops('yue', { cantoNano: true }), 'openai')).toBe(
      'openai→gtts→edge→canto-nano→synth',
    );
  });

  it('keeps the HTTP MP3 tier ahead of speechSynthesis', () => {
    const hops = freeVoiceHops('yue', { cantoNano: true });
    expect(hops.indexOf('gtts')).toBeLessThan(hops.indexOf('synth'));
    expect(hops.indexOf('edge')).toBeLessThan(hops.indexOf('synth'));
  });

  it('can be told to skip the HTTP tier', () => {
    expect(freeVoiceHops('en', { gtts: false })).toEqual(['edge', 'synth']);
  });

  it('preferMale puts Edge neural + OS synth ahead of gTTS pitch-fallback', () => {
    expect(freeVoiceHops('en', { preferMale: true })).toEqual(['edge', 'synth', 'gtts']);
    expect(freeVoiceHops('yue', { preferMale: true, cantoNano: true })).toEqual([
      'edge',
      'synth',
      'gtts',
      'canto-nano',
    ]);
    expect(freeVoiceHops('zh', { preferMale: true, edge: false })).toEqual(['synth', 'gtts']);
  });
});
