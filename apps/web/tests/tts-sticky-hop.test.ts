import { describe, expect, it } from 'vitest';
import { freeVoiceHops, preferStickyHop } from '../lib/tts-chain';

describe('preferStickyHop (J-161 mid-reply voice identity)', () => {
  it('puts the hop that already spoke at the front', () => {
    const hops = freeVoiceHops('en');
    expect(preferStickyHop(hops, 'edge')[0]).toBe('edge');
    expect(preferStickyHop(hops, 'gtts')[0]).toBe('gtts');
  });

  it('leaves hops unchanged when sticky is missing or not in the chain', () => {
    const hops = freeVoiceHops('en');
    expect(preferStickyHop(hops, null)).toEqual(hops);
    expect(preferStickyHop(hops, 'canto-nano')).toEqual(hops);
  });

  it('female default prefers edge before synth so a gTTS flake stays neural', () => {
    expect(freeVoiceHops('en')).toEqual(['gtts', 'edge', 'synth']);
    expect(freeVoiceHops('yue', { cantoNano: true })).toEqual([
      'gtts',
      'edge',
      'canto-nano',
      'synth',
    ]);
  });
});
