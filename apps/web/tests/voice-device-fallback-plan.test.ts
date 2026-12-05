/**
 * REGRESSION — owner report, repeated across builds:
 *
 *   "Many voice buttons, but many voices are the same. Please don't use the
 *    same voice in different voice buttons."
 *
 * The hosted tier was already one-Edge-id-per-button (see
 * voice-one-button-one-voice.test.ts). The remaining collapse was the LAST
 * hop: speechSynthesis. `pickVoice()` was asked only for a character + gender,
 * so every picker button in a language resolved through the same matrix list
 * and `selectBrowserVoice()` returned the FIRST matching installed voice.
 * Three English female buttons all fell to Zira; two Cantonese female buttons
 * both fell to Tracy. The id storage was right; the device hop discarded it.
 *
 * `lib/voice-synth-plan.ts` now assigns installed voices in BUTTON ORDER. This
 * test pins:
 *   1. a device with enough voices gets a one-to-one mapping, deterministically;
 *   2. a collision the device genuinely cannot avoid is FLAGGED, never claimed
 *      as a distinct voice;
 *   3. a realistic iOS-sized list (one voice per language) degrades honestly;
 *   4. a second hosted button with the same Google `tl` speaker is withheld
 *      when the neural relay cannot make it a different person.
 *
 * No browser is needed: the raw `speechSynthesis.getVoices()` list is injected.
 */
import { describe, expect, it } from 'vitest';
import {
  deviceCandidates,
  deviceVoicesAreDistinct,
  planSynthFallback,
  planSynthFallbackForChoice,
  visibleChoiceIds,
  type SynthFallbackAssignment,
} from '../lib/voice-synth-plan';
import {
  distinctHostedButtons,
  gttsSpeakerKey,
} from '../lib/tts-button-registry';
import { selectBrowserVoice } from '../lib/voice-catalog';
import {
  APPLE_VOICES,
  WINDOWS_VOICES,
  type FixtureVoice,
} from './fixtures/os-voice-fixtures';

const LOCALES = ['yue', 'zh', 'ja', 'en'] as const;

/**
 * iOS: the engine LISTS several voices but synthesizes one per language. The
 * extra entries are here on purpose so the plan has to use the usability
 * model, not the raw count.
 */
const IOS_SIZED: readonly FixtureVoice[] = [
  { name: 'Samantha', lang: 'en-US', localService: true, default: true },
  { name: 'Sin-ji', lang: 'zh-HK', localService: true, default: true },
  { name: 'Ting-Ting', lang: 'zh-CN', localService: true, default: true },
  { name: 'Kyoko', lang: 'ja-JP', localService: true, default: true },
];

/** macOS with several English females installed — enough for three buttons. */
const MACOS_EN: readonly FixtureVoice[] = [
  { name: 'Samantha', lang: 'en-US', localService: true, default: true },
  { name: 'Karen', lang: 'en-AU', localService: true },
  { name: 'Moira', lang: 'en-IE', localService: true },
  { name: 'Tessa', lang: 'en-ZA', localService: true },
  { name: 'Sin-ji', lang: 'zh-HK', localService: true, default: true },
  { name: 'Kyoko', lang: 'ja-JP', localService: true, default: true },
];

function everyPlan(
  voices: readonly FixtureVoice[],
  platform: 'windows' | 'macos' | 'ios' | 'android',
): SynthFallbackAssignment[] {
  return LOCALES.flatMap((locale) => (['female', 'male'] as const).flatMap((gender) =>
    planSynthFallback(locale, gender, visibleChoiceIds(locale, gender), { voices, platform })));
}

/**
 * The invariant the owner asked for, stated exactly: two buttons may share a
 * device voice ONLY when the plan says so. A row that claims `distinct` must
 * own its name; a row that does not must name the button it shares with and
 * carry the same voice as that button.
 */
function expectNoUnmarkedCollision(plans: readonly SynthFallbackAssignment[]): void {
  const owners = new Map<string, string>();
  for (const plan of plans) {
    if (!plan.voiceName) continue;
    if (plan.distinct) {
      const prior = owners.get(plan.voiceName);
      expect(
        prior,
        `${plan.choiceId} claims ${plan.voiceName}, already claimed by ${prior ?? 'nobody'}`,
      ).toBeUndefined();
      owners.set(plan.voiceName, plan.choiceId);
    } else {
      expect(plan.sharedWith, `${plan.choiceId} shares ${plan.voiceName} without naming the owner`).toBeTruthy();
    }
  }
}

describe('the device fallback is one button → one voice when the device allows it', () => {
  it('maps three English female buttons to three different macOS voices', () => {
    const ids = visibleChoiceIds('en', 'female');
    expect(ids.length).toBe(3);
    const plans = planSynthFallback('en', 'female', ids, { voices: MACOS_EN, platform: 'macos' });
    expect(plans.every((row) => row.distinct)).toBe(true);
    expect(new Set(plans.map((row) => row.voiceName)).size).toBe(3);
    // Registry order, not hash luck. `buildInventory` sorts local voices by
    // name, so the first three are Karen, Moira, Samantha.
    expect(plans.map((row) => row.voiceName)).toEqual(['Karen', 'Moira', 'Samantha']);
    expectNoUnmarkedCollision(plans);
  });

  it('uses both Mandarin male device voices for the two male buttons Windows has', () => {
    const ids = visibleChoiceIds('zh', 'male');
    expect(ids.length).toBeGreaterThanOrEqual(2);
    const plans = planSynthFallback('zh', 'male', ids, { voices: WINDOWS_VOICES, platform: 'windows' });
    const distinct = plans.filter((row) => row.distinct);
    expect(new Set(distinct.map((row) => row.voiceName)).size).toBe(distinct.length);
    expectNoUnmarkedCollision(plans);
  });

  it('is deterministic across calls', () => {
    const ids = visibleChoiceIds('ja', 'female');
    const first = planSynthFallback('ja', 'female', ids, { voices: WINDOWS_VOICES, platform: 'windows' });
    const second = planSynthFallback('ja', 'female', ids, { voices: WINDOWS_VOICES, platform: 'windows' });
    expect(second).toEqual(first);
  });

  it('gives the SECOND button the second voice, not the first one again', () => {
    const ids = visibleChoiceIds('zh', 'female');
    const plans = planSynthFallback('zh', 'female', ids, { voices: WINDOWS_VOICES, platform: 'windows' });
    expect(plans[0]!.voiceName).not.toBe(plans[1]!.voiceName);
    const second = planSynthFallbackForChoice(ids[1]!, 'zh', 'female', {
      voices: WINDOWS_VOICES,
      platform: 'windows',
    });
    expect(second.voiceName).toBe(plans[1]!.voiceName);
    expect(second.distinct).toBe(true);
  });
});

describe('a device limit is flagged, never dressed up as a distinct voice', () => {
  it('Windows English has ONE female device voice; the other two buttons say they share it', () => {
    // The exact real-device shape: Microsoft Zira is the only en-US female in
    // the captured Windows 11 list, while the picker ships US/UK/AU buttons.
    const ids = visibleChoiceIds('en', 'female');
    const plans = planSynthFallback('en', 'female', ids, { voices: WINDOWS_VOICES, platform: 'windows' });
    expect(plans.filter((row) => row.distinct)).toHaveLength(1);
    for (const plan of plans.slice(1)) {
      expect(plan.distinct).toBe(false);
      expect(plan.sharedWith).toBe(ids[0]);
      expect(plan.voiceName).toBe(plans[0]!.voiceName);
    }
    expect(deviceVoicesAreDistinct('en', 'female', { voices: WINDOWS_VOICES, platform: 'windows' })).toBe(false);
    expectNoUnmarkedCollision(plans);
  });

  it('never makes two DISTINCT rows point at one voice — on any fixture', () => {
    for (const [voices, platform] of [
      [WINDOWS_VOICES, 'windows'],
      [APPLE_VOICES, 'macos'],
      [IOS_SIZED, 'ios'],
      [MACOS_EN, 'macos'],
    ] as const) {
      expectNoUnmarkedCollision(everyPlan(voices, platform));
    }
  });
});

describe('iOS-sized list degrades honestly', () => {
  it('offers exactly one usable device voice per language', () => {
    // The list has three English voices, but iOS substitutes one per language;
    // the inventory model must not count the unreachable two.
    expect(deviceCandidates('en', 'female', { voices: IOS_SIZED, platform: 'ios' }).map((v) => v.name))
      .toEqual(['Samantha']);
    expect(deviceCandidates('zh', 'female', { voices: IOS_SIZED, platform: 'ios' }).map((v) => v.name))
      .toEqual(['Ting-Ting']);
    expect(deviceCandidates('ja', 'female', { voices: IOS_SIZED, platform: 'ios' }).map((v) => v.name))
      .toEqual(['Kyoko']);
  });

  it('marks every extra button instead of claiming a second speaker', () => {
    const ids = visibleChoiceIds('en', 'female');
    const plans = planSynthFallback('en', 'female', ids, { voices: IOS_SIZED, platform: 'ios' });
    expect(plans.filter((row) => row.distinct)).toHaveLength(1);
    expect(plans.every((row) => row.voiceName === 'Samantha')).toBe(true);
    expect(plans.every((row) => row.distinct === (row.choiceId === ids[0]))).toBe(true);
    expect(deviceVoicesAreDistinct('en', 'female', { voices: IOS_SIZED, platform: 'ios' })).toBe(false);
  });

  it('says nothing rather than inventing a voice when the list is empty', () => {
    const plans = planSynthFallback('yue', 'female', visibleChoiceIds('yue', 'female'), {
      voices: [],
      platform: 'ios',
    });
    expect(plans.every((row) => row.voiceName === null && row.distinct === false)).toBe(true);
  });
});

describe('hosted duplicates are withheld when the relay cannot make them different', () => {
  it('keeps both Cantonese females only with the neural relay', () => {
    const withRelay = distinctHostedButtons('yue', true);
    const without = distinctHostedButtons('yue', false);
    expect(withRelay.map((b) => b.tl)).toEqual(['yue', 'yue-HK']);
    expect(without.map((b) => b.tl)).toEqual(['yue']);
    // The two Google codes are the SAME speaker; that is why one is withheld.
    expect(gttsSpeakerKey('yue-HK')).toBe(gttsSpeakerKey('yue'));
  });

  it('does not trim locales whose Google codes are genuinely different speakers', () => {
    expect(distinctHostedButtons('zh', false).map((b) => b.tl)).toEqual(['zh-CN', 'zh-TW']);
    expect(distinctHostedButtons('en', false).map((b) => b.tl)).toEqual(['en-US', 'en-GB', 'en-AU']);
    expect(distinctHostedButtons('ja', false).map((b) => b.tl)).toEqual(['ja']);
  });
});

describe('selectBrowserVoice no longer always falls back to the first voice', () => {
  const voices = [
    { name: 'Samantha', lang: 'en-US' },
    { name: 'Karen', lang: 'en-AU' },
    { name: 'Moira', lang: 'en-IE' },
  ];

  it('rotates the no-name-match fallback by the caller offset', () => {
    expect(selectBrowserVoice(voices, 'female', ['Nobody'])?.name).toBe('Samantha');
    expect(selectBrowserVoice(voices, 'female', ['Nobody'], 1)?.name).toBe('Karen');
    expect(selectBrowserVoice(voices, 'female', ['Nobody'], 2)?.name).toBe('Moira');
    expect(selectBrowserVoice(voices, 'female', ['Nobody'], 3)?.name).toBe('Samantha');
  });

  it('still prefers an exact named voice over the offset', () => {
    expect(selectBrowserVoice(voices, 'female', ['Moira'], 1)?.name).toBe('Moira');
  });
});
