/**
 * REGRESSION — owner report, repeated across builds:
 *
 *   "Many voice buttons, but many voices are the same. Please don't use the
 *    same voice in different voice buttons."
 *
 * …and the owner's decision on 2026-12-05, asked directly:
 *
 *   "Delete the duplicate buttons."
 *
 * The hosted tier was already one-Edge-id-per-button (see
 * voice-one-button-one-voice.test.ts). The remaining collapse was the LAST
 * hop: speechSynthesis. `pickVoice()` was asked only for a character + gender,
 * so every picker button in a language resolved through the same matrix list
 * and `selectBrowserVoice()` returned the FIRST matching installed voice.
 * Three English female buttons all fell to Zira; two Cantonese female buttons
 * both fell to Tracy. The id storage was right; the device hop discarded it.
 *
 * Revision `.364` made that honest by ANNOTATING the overflow buttons
 * ("≈ same system voice"). The owner rejected the annotation: two buttons that
 * produce one speaker are the defect, whatever the note says. So the row now
 * OMITS the duplicate (lib/voice-synth-plan.ts `trimSynthPlan` /
 * `planRenderedRow`) and keeps the note only for the transient case where a
 * device reports fewer voices mid-session than the row was built for.
 *
 * This file pins:
 *   1. a device with enough voices gets a one-to-one mapping, deterministically;
 *   2. a duplicate button is ABSENT — the row's buttons equal its distinct
 *      speakers, and two kept buttons never share a voice;
 *   3. a realistic iOS-sized list (one voice per language) omits the overflow;
 *   4. every language keeps ≥1 female and ≥1 male button;
 *   5. a mid-session shrink keeps the built buttons and labels them (the one
 *      surviving use of the honest note);
 *   6. a second hosted button with the same Google `tl` speaker is withheld
 *      when the neural relay cannot make it a different person.
 *
 * No browser is needed: the raw `speechSynthesis.getVoices()` list is injected.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  deviceCandidates,
  deviceVoicesAreDistinct,
  planRenderedRow,
  planSynthFallback,
  planSynthFallbackForChoice,
  trimSynthPlan,
  visibleChoiceIds,
  type SynthFallbackAssignment,
} from '../lib/voice-synth-plan';
import {
  distinctHostedButtons,
  selectRelayVoiceButtons,
  gttsSpeakerKey,
} from '../lib/tts-button-registry';
import { selectBrowserVoice } from '../lib/voice-catalog';
import { DEFAULT_TTS_PROXY, setTtsProxy } from '../lib/edge-tts';
import { resetVoicePicks } from '../lib/voice-picks';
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

beforeEach(() => {
  // The relay is CONFIGURED (identity), which is what makes the male row
  // resolvable. Availability is passed explicitly to the row planner.
  setTtsProxy(DEFAULT_TTS_PROXY);
  resetVoicePicks();
});

afterEach(() => {
  setTtsProxy(DEFAULT_TTS_PROXY);
  resetVoicePicks();
});

/** The row the picker would render for one language, device voices injected. */
function rowFor(
  locale: (typeof LOCALES)[number],
  relayAvailable: boolean,
  voices: readonly FixtureVoice[],
  platform: 'windows' | 'macos' | 'ios' | 'android',
  builtFor?: Parameters<typeof planRenderedRow>[0]['builtFor'],
) {
  return planRenderedRow({
    locale,
    relayAvailable,
    hosted: distinctHostedButtons(locale, relayAvailable),
    male: selectRelayVoiceButtons(locale),
    voices,
    platform,
    builtFor,
  });
}

function keptAssignments(
  locale: (typeof LOCALES)[number],
  gender: 'female' | 'male',
  plan: ReturnType<typeof rowFor>,
): SynthFallbackAssignment[] {
  const kept = new Set(plan.kept);
  return [...plan.assignments.values()].filter(
    (assignment) => kept.has(assignment.choiceId) && assignment.voiceName,
  );
}

/**
 * The invariant the owner asked for, stated exactly: on the row that actually
 * renders, two buttons NEVER share one speaker. A labelled row is allowed only
 * when the planner says the sharing is transient (`labelled`).
 */
function expectOneButtonPerSpeaker(
  locale: (typeof LOCALES)[number],
  plan: ReturnType<typeof rowFor>,
  label: string,
): void {
  for (const gender of ['female', 'male'] as const) {
    const rows = keptAssignments(locale, gender, plan);
    const owners = new Map<string, string>();
    for (const row of rows) {
      const prior = owners.get(row.voiceName!);
      if (!prior) {
        owners.set(row.voiceName!, row.choiceId);
        continue;
      }
      expect(
        plan.labelled.includes(row.choiceId),
        `${label}: ${row.choiceId} renders a second button on ${row.voiceName} without a transient label`,
      ).toBe(true);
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
  });

  it('renders all three English female buttons on macOS — no duplicates to omit', () => {
    const plan = rowFor('en', false, MACOS_EN, 'macos');
    const female = visibleChoiceIds('en', 'female');
    expect(plan.kept.filter((id) => female.includes(id))).toEqual(female);
    expect(plan.omitted).toEqual([]);
    expect(plan.labelled).toEqual([]);
    expectOneButtonPerSpeaker('en', plan, 'macos en');
  });

  it('uses both Mandarin male device voices for the two male buttons Windows has', () => {
    const ids = visibleChoiceIds('zh', 'male');
    expect(ids.length).toBeGreaterThanOrEqual(2);
    const plans = planSynthFallback('zh', 'male', ids, { voices: WINDOWS_VOICES, platform: 'windows' });
    const distinct = plans.filter((row) => row.distinct);
    expect(new Set(distinct.map((row) => row.voiceName)).size).toBe(distinct.length);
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

describe('a duplicate button is OMITTED, not labelled', () => {
  it('keeps one English female button on Windows, because Zira is the only voice', () => {
    // The exact real-device shape: Microsoft Zira is the only en-US female in
    // the captured Windows 11 list, while the picker ships US/UK/AU buttons.
    const plan = rowFor('en', false, WINDOWS_VOICES, 'windows');
    const female = visibleChoiceIds('en', 'female');
    expect(plan.kept.filter((id) => female.includes(id))).toEqual([female[0]]);
    expect(plan.omitted).toEqual(expect.arrayContaining([female[1], female[2]]));
    // Absent, not annotated.
    expect(plan.labelled).toEqual([]);
    expectOneButtonPerSpeaker('en', plan, 'windows en');
  });

  it('keeps two English male buttons on Windows, because Mark and David are two men', () => {
    const male = visibleChoiceIds('en', 'male');
    expect(male.length).toBe(3);
    const plan = rowFor('en', false, WINDOWS_VOICES, 'windows');
    expect(plan.kept.filter((id) => male.includes(id))).toEqual(male.slice(0, 2));
    expect(plan.omitted.filter((id) => male.includes(id))).toEqual([male[2]]);
    expect(plan.labelled).toEqual([]);
  });

  it('keeps two Mandarin male buttons on Windows, not three', () => {
    const male = visibleChoiceIds('zh', 'male');
    expect(male.length).toBe(3);
    const plan = rowFor('zh', false, WINDOWS_VOICES, 'windows');
    expect(plan.kept.filter((id) => male.includes(id))).toHaveLength(2);
    expect(plan.omitted).toEqual([male[2]]);
  });

  it('makes the button count equal the distinct speaker count on every row', () => {
    for (const locale of LOCALES) {
      const plan = rowFor(locale, false, WINDOWS_VOICES, 'windows');
      for (const gender of ['female', 'male'] as const) {
        const rows = keptAssignments(locale, gender, plan);
        expect(rows.length, `${locale} ${gender}`).toBeGreaterThan(0);
        expect(new Set(rows.map((row) => row.voiceName)).size, `${locale} ${gender}`)
          .toBe(rows.length);
      }
      expectOneButtonPerSpeaker(locale, plan, `windows ${locale}`);
    }
  });

  it('never leaves a language without a female and a male button', () => {
    for (const locale of LOCALES) {
      const plan = rowFor(locale, false, WINDOWS_VOICES, 'windows');
      const kept = new Set(plan.kept);
      const female = visibleChoiceIds(locale, 'female').filter((id) => kept.has(id));
      const male = visibleChoiceIds(locale, 'male').filter((id) => kept.has(id));
      expect(female.length, `${locale} female`).toBeGreaterThanOrEqual(1);
      expect(male.length, `${locale} male`).toBeGreaterThanOrEqual(1);
    }
  });

  it('omits rather than hides when the device lists no voice at all', () => {
    // An empty list is "not known", not "none": nothing is claimed, so the
    // hosted buttons stay. Hiding them here would remove real voices blind.
    const plan = rowFor('en', false, [], 'windows');
    expect(plan.omitted).toEqual([]);
    expect(plan.kept).toEqual([
      ...visibleChoiceIds('en', 'female'),
      ...visibleChoiceIds('en', 'male'),
    ]);
  });

  it('never makes two kept rows share a voice on any fixture', () => {
    for (const [voices, platform] of [
      [WINDOWS_VOICES, 'windows'],
      [APPLE_VOICES, 'macos'],
      [IOS_SIZED, 'ios'],
      [MACOS_EN, 'macos'],
    ] as const) {
      for (const locale of LOCALES) {
        expectOneButtonPerSpeaker(locale, rowFor(locale, false, voices, platform), `${platform} ${locale}`);
      }
    }
  });
});

describe('trimSynthPlan states the omission contract directly', () => {
  const assignment = (id: string, voiceName: string | null, distinct = true): SynthFallbackAssignment => ({
    choiceId: id,
    voiceName,
    distinct,
    sharedWith: distinct ? undefined : 'first',
  });

  it('drops every repeat of a voice, keeping the first button', () => {
    const trimmed = trimSynthPlan([
      assignment('a', 'Zira'),
      assignment('b', 'Zira', false),
      assignment('c', 'Zira', false),
    ]);
    expect(trimmed.keep).toEqual(['a']);
    expect(trimmed.omitted).toEqual(['b', 'c']);
    expect(trimmed.labelled).toEqual([]);
  });

  it('keeps two different voices', () => {
    const trimmed = trimSynthPlan([assignment('a', 'Zira'), assignment('b', 'David')]);
    expect(trimmed.keep).toEqual(['a', 'b']);
    expect(trimmed.omitted).toEqual([]);
  });

  it('keeps buttons whose device voice is unknown — no proof of a duplicate', () => {
    const trimmed = trimSynthPlan([assignment('a', null, false), assignment('b', null, false)]);
    expect(trimmed.keep).toEqual(['a', 'b']);
    expect(trimmed.omitted).toEqual([]);
  });

  it('labels (does not omit) only when the row was built for more voices', () => {
    const trimmed = trimSynthPlan([
      assignment('a', 'Zira'),
      assignment('b', 'Zira', false),
      assignment('c', 'Zira', false),
    ], { builtFor: 3 });
    expect(trimmed.keep).toEqual(['a', 'b', 'c']);
    expect(trimmed.omitted).toEqual([]);
    expect(trimmed.labelled).toEqual(['b', 'c']);
  });
});

describe('iOS-sized list omits the overflow honestly', () => {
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

  it('renders one English female button, not three clones of Samantha', () => {
    const female = visibleChoiceIds('en', 'female');
    const plan = rowFor('en', false, IOS_SIZED, 'ios');
    expect(plan.kept.filter((id) => female.includes(id))).toEqual([female[0]]);
    expect(plan.omitted).toEqual([female[1], female[2]]);
    expect(plan.labelled).toEqual([]);
    expect(plan.assignments.get(female[1]!)?.voiceName).toBe('Samantha');
    expect(deviceVoicesAreDistinct('en', 'female', { voices: IOS_SIZED, platform: 'ios' })).toBe(false);
  });

  it('says nothing rather than inventing a voice when the list is empty', () => {
    const plans = planSynthFallback('yue', 'female', visibleChoiceIds('yue', 'female'), {
      voices: [],
      platform: 'ios',
    });
    expect(plans.every((row) => row.voiceName === null && row.distinct === false)).toBe(true);
    // …and an empty list therefore removes no button.
    expect(rowFor('yue', false, [], 'ios').omitted).toEqual([]);
  });
});

describe('a mid-session shrink is the only case that keeps + labels a duplicate', () => {
  it('keeps the buttons the row was built for when the device reports fewer voices later', () => {
    const first = rowFor('en', false, MACOS_EN, 'macos');
    const female = visibleChoiceIds('en', 'female');
    expect(first.kept.filter((id) => female.includes(id))).toEqual(female);
    expect(first.builtFor.female).toBeGreaterThanOrEqual(female.length);

    // Same row, later: the device now reports one English female voice.
    const shrunk = rowFor('en', false, WINDOWS_VOICES, 'windows', first.builtFor);
    expect(shrunk.kept.filter((id) => female.includes(id))).toEqual(female);
    expect(shrunk.omitted.filter((id) => female.includes(id))).toEqual([]);
    expect(shrunk.labelled).toEqual([female[1], female[2]]);
  });

  it('does not use the transient label on a first build', () => {
    const plan = rowFor('en', false, WINDOWS_VOICES, 'windows');
    expect(plan.labelled).toEqual([]);
  });
});

describe('hosted duplicates are withheld when the relay cannot make them different', () => {
  it('keeps both Cantonese females with the neural relay', () => {
    const withRelay = distinctHostedButtons('yue', true);
    const without = distinctHostedButtons('yue', false);
    expect(withRelay.map((b) => b.tl)).toEqual(['yue', 'yue-HK']);
    expect(without.map((b) => b.tl)).toEqual(['yue']);
    // The two Google codes are the SAME speaker; that is why one is withheld.
    expect(gttsSpeakerKey('yue-HK')).toBe(gttsSpeakerKey('yue'));
  });

  it('renders both Cantonese neurals even on a one-voice device, with the relay', () => {
    // The owner's example: HiuGaai and HiuMaan are two real women on the tier
    // that plays first, so they both stay even though Windows lists one
    // Cantonese system voice (Tracy).
    const plan = rowFor('yue', true, WINDOWS_VOICES, 'windows');
    const female = visibleChoiceIds('yue', 'female');
    expect(female).toHaveLength(2);
    expect(plan.kept.filter((id) => female.includes(id))).toEqual(female);
    expect(plan.omitted).toEqual([]);
  });

  it('renders only the one Cantonese female the device can really produce without it', () => {
    const plan = rowFor('yue', false, WINDOWS_VOICES, 'windows');
    const female = visibleChoiceIds('yue', 'female');
    expect(plan.kept.filter((id) => female.includes(id))).toEqual([female[0]]);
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
