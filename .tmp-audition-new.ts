/**
 * The tap helper the Mandarin branch consumes (owner coordination, 2026-12-08).
 *
 * `selectAndAuditionVoice()` is the ONE tap path for a voice chip: pin the
 * choice, then start the greeting synchronously. `playVoiceGreeting` is
 * single-flight inside lib/voice.ts, so a second tap interrupts the first line
 * rather than stacking two speakers — the behaviour the owner asked for when he
 * said he wants to audition each voice before pruning.
 *
 * The module is mocked here on purpose: this test is about the contract the
 * other branch imports (`saveVoicePick` then `playVoiceGreeting`, same ids),
 * not about the audio chain.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  saveVoicePick: vi.fn((locale: string, id: string) => ({ pinned: [locale, id] })),
  playVoiceGreeting: vi.fn(),
}));

vi.mock('../lib/voice', () => ({
  playVoiceGreeting: mocks.playVoiceGreeting,
}));

vi.mock('../lib/voice-picks', () => ({
  saveVoicePick: mocks.saveVoicePick,
}));

import { selectAndAuditionVoice } from '../lib/voice-rail';
import {
  MALE_POKE_VOICE_OPTIONS,
  malePokeVoiceChoiceId,
} from '../lib/male-poke-voice';


beforeEach(() => {
  mocks.saveVoicePick.mockClear();
  mocks.playVoiceGreeting.mockClear();
});

describe('selectAndAuditionVoice', () => {
  it('pins the choice and auditions it in one synchronous call', () => {
    selectAndAuditionVoice('kizuna', 'zh', 'gtts:zh-CN:f:mid');
    expect(mocks.saveVoicePick).toHaveBeenCalledTimes(1);
    expect(mocks.saveVoicePick).toHaveBeenCalledWith('zh', 'gtts:zh-CN:f:mid');
    expect(mocks.playVoiceGreeting).toHaveBeenCalledTimes(1);
    expect(mocks.playVoiceGreeting).toHaveBeenCalledWith('kizuna', 'zh', 'gtts:zh-CN:f:mid');
    // Pin before speak: a greeting must never play a voice that was not saved.
    expect(mocks.saveVoicePick.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.playVoiceGreeting.mock.invocationCallOrder[0],
    );
  });

  it('is not async — iOS would drop a play() deferred past the tap', () => {
    const result = selectAndAuditionVoice('kizuna', 'yue', 'edge:zh-HK-WanLungNeural');
    expect(result).toBeUndefined();
    expect(mocks.playVoiceGreeting).toHaveBeenCalled();
  });

  it('auditions every J-125 male poke option through the same tap path', () => {
    // J-125: "please find me new ones and let me select". Each option is a real
    // male Edge speaker already on the voice rail; tapping it pins AND speaks in
    // one gesture, so the owner can hear each and name a number.
    for (const option of MALE_POKE_VOICE_OPTIONS) {
      mocks.saveVoicePick.mockClear();
      mocks.playVoiceGreeting.mockClear();
      selectAndAuditionVoice('kizuna', option.locale, malePokeVoiceChoiceId(option));
      expect(mocks.saveVoicePick).toHaveBeenCalledWith(option.locale, malePokeVoiceChoiceId(option));
      expect(mocks.playVoiceGreeting).toHaveBeenCalledWith('kizuna', option.locale, malePokeVoiceChoiceId(option));
    }
  });
});
