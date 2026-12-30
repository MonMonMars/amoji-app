/**
 * J-005 — No two voice buttons may play the same speaker.
 *
 * Owner (Pixel, Designer), 2026-12-05, verbatim:
 *
 *   "Delete the duplicate buttons."
 *
 * Two layers are pinned here:
 *
 * 1. BUTTONS — on every visible surface, two enabled buttons resolve to two
 *    speaker identities. When the device reports fewer voices than the row was
 *    built for, the duplicate overflow button is REMOVED (omitted), not kept
 *    with an "≈ same system voice" label. That honest label survives only for
 *    the transient mid-session shrink the row was already built around.
 *
 * 2. EDGE CAST — every roster character owns its own pitch/pace slot in every
 *    locale/gender. The real 119 Japanese females (one voice: Nanami) and 56
 *    Japanese males (one voice: Keita) no longer wrap their pitch × pace
 *    combinations, and the effective resolved signature stays unique even
 *    where J-127 substitutes a held-back timbre (HiuGaai → HiuMaan).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { edgeCastRoster, edgeCastVoice } from '../lib/edge-cast';
import { DEFAULT_TTS_PROXY, resolveEdgeVoice, setTtsProxy } from '../lib/edge-tts';
import { addVoiceOption, voiceAddRemaining } from '../lib/voice-capability';
import {
  distinctHostedButtons,
  gttsSpeakerKey,
  selectRelayFemaleButtons,
  selectRelayLibraryButtons,
  selectRelayVoiceButtons,
  selectTtsButtons,
} from '../lib/tts-button-registry';
import {
  planRenderedRow,
  trimSynthPlan,
  type SynthFallbackAssignment,
} from '../lib/voice-synth-plan';
import { resetVoiceExtras } from '../lib/voice-extras';
import { resetVoicePicks } from '../lib/voice-picks';
import {
  APPLE_VOICES,
  WINDOWS_VOICES,
  type FixtureVoice,
} from './fixtures/os-voice-fixtures';

const here = path.dirname(fileURLToPath(import.meta.url));
const LOCALES = ['yue', 'zh', 'ja', 'en'] as const;
type Locale = (typeof LOCALES)[number];

/** iOS lists several names but synthesizes only one voice per language. */
const IOS_SIZED: readonly FixtureVoice[] = [
  { name: 'Samantha', lang: 'en-US', localService: true, default: true },
  { name: 'Sin-ji', lang: 'zh-HK', localService: true, default: true },
  { name: 'Ting-Ting', lang: 'zh-CN', localService: true, default: true },
  { name: 'Kyoko', lang: 'ja-JP', localService: true, default: true },
];

beforeEach(() => {
  setTtsProxy(DEFAULT_TTS_PROXY);
  resetVoicePicks();
  resetVoiceExtras();
});

afterEach(() => {
  setTtsProxy(DEFAULT_TTS_PROXY);
  resetVoicePicks();
  resetVoiceExtras();
});

function addEveryExtra(locale: Locale): void {
  let guard = 0;
  while (voiceAddRemaining(locale) > 0 && guard < 20) {
    addVoiceOption(locale);
    guard += 1;
  }
}

interface PickerButton {
  id: string;
  gender: 'female' | 'male';
  edgeVoiceId: string;
}

/** Every button a user can tap on the picker/rail surfaces for one language. */
function pickerButtons(locale: Locale): PickerButton[] {
  return [
    ...selectTtsButtons(locale),
    ...selectRelayFemaleButtons(locale),
    ...selectRelayVoiceButtons(locale),
    ...selectRelayLibraryButtons(locale),
  ].map((button) => ({
    id: button.id,
    gender: button.deliveryGender,
    edgeVoiceId: button.edgeVoiceId,
  }));
}

/** The row plan the picker/rail would render on this device. */
function rowFor(
  locale: Locale,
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
    library: selectRelayLibraryButtons(locale),
    voices,
    platform,
    builtFor,
  });
}

describe('J-005 visible voice buttons resolve one-to-one to speakers', () => {
  it('relay up: every picker button resolves to its own Edge speaker (incl. Add extras)', () => {
    for (const locale of LOCALES) {
      addEveryExtra(locale);
      const buttons = pickerButtons(locale);
      expect(buttons.length, locale).toBeGreaterThanOrEqual(2);
      const ids = buttons.map((b) => b.id);
      expect(new Set(ids).size, `${locale}: duplicate button id`).toBe(ids.length);
      const speakers = buttons.map((b) =>
        resolveEdgeVoice({ lang: locale, gender: b.gender, voiceId: b.edgeVoiceId }).name,
      );
      expect(speakers.every((speaker, i) => speaker === buttons[i]!.edgeVoiceId), locale).toBe(true);
      expect(new Set(speakers).size, `${locale}: ${speakers.join(', ')}`).toBe(speakers.length);
    }
  });

  it('relay down: hosted buttons with one Google speaker keep only the first button', () => {
    for (const locale of LOCALES) {
      const all = selectTtsButtons(locale);
      const shown = distinctHostedButtons(locale, false);
      expect(shown.length, locale).toBeLessThanOrEqual(all.length);
      const speakerKeys = shown.map((b) => gttsSpeakerKey(b.tl));
      expect(new Set(speakerKeys).size, `${locale}: ${speakerKeys.join(', ')}`).toBe(shown.length);
    }
    // The owner's repeated example: yue and yue-HK are the same Google woman.
    expect(distinctHostedButtons('yue', false).map((b) => b.tl)).toEqual(['yue']);
    expect(gttsSpeakerKey('yue-HK')).toBe(gttsSpeakerKey('yue'));
  });

  it('device with fewer voices: duplicate overflow buttons are omitted and never labelled', () => {
    // Windows has one English female (Zira) and two English males (Mark/David)
    // for the three-button rows; iOS has one usable voice per language.
    for (const [voices, platform] of [
      [WINDOWS_VOICES, 'windows'],
      [APPLE_VOICES, 'macos'],
      [IOS_SIZED, 'ios'],
    ] as const) {
      let sawOmission = false;
      for (const locale of LOCALES) {
        const plan = rowFor(locale, false, voices, platform);
        expect(plan.labelled, `${platform} ${locale} first build must not label`).toEqual([]);
        expect(new Set(plan.kept).size).toBe(plan.kept.length);
        expect(plan.omitted.every((id) => !plan.kept.includes(id))).toBe(true);
        if (plan.omitted.length > 0) sawOmission = true;

        const kept = new Set(plan.kept);
        for (const gender of ['female', 'male'] as const) {
          const rows = [...plan.assignments.values()].filter(
            (a) => kept.has(a.choiceId) && a.voiceName && pickerButtons(locale).some(
              (b) => b.id === a.choiceId && b.gender === gender,
            ),
          );
          const voicesUsed = rows.map((a) => a.voiceName!);
          expect(new Set(voicesUsed).size, `${platform} ${locale} ${gender}: ${voicesUsed.join(', ')}`)
            .toBe(voicesUsed.length);
        }
      }
      expect(sawOmission, `${platform}: at least one duplicate row must be omitted`).toBe(true);
    }
  });

  it('keeps the honest label only for a transient mid-session shrink', () => {
    const assignment = (id: string, voiceName: string | null, distinct = true): SynthFallbackAssignment => ({
      choiceId: id,
      voiceName,
      distinct,
      sharedWith: distinct ? undefined : 'a',
    });
    const plan = [
      assignment('a', 'Zira'),
      assignment('b', 'Zira', false),
      assignment('c', 'Zira', false),
    ];
    // First build: remove the duplicate buttons.
    expect(trimSynthPlan(plan)).toEqual({ keep: ['a'], omitted: ['b', 'c'], labelled: [] });
    // Row built for three speakers, then the device reports one: keep + note.
    expect(trimSynthPlan(plan, { builtFor: 3 })).toEqual({
      keep: ['a', 'b', 'c'],
      omitted: [],
      labelled: ['b', 'c'],
    });
    // Real row: iOS-sized list removes the overflow, no labels.
    const ios = rowFor('en', false, IOS_SIZED, 'ios');
    const female = selectTtsButtons('en').filter((b) => b.deliveryGender === 'female').map((b) => b.id);
    expect(ios.kept.filter((id) => female.includes(id))).toEqual([female[0]]);
    expect(ios.omitted).toEqual(expect.arrayContaining([female[1], female[2]]));
    expect(ios.labelled).toEqual([]);
  });

  it('picker source filters omitted ids and only labels rowPlan.labelled buttons', () => {
    const picker = fs.readFileSync(path.join(here, '../components/VoicePicker.tsx'), 'utf8');
    const rail = fs.readFileSync(path.join(here, '../components/TtsVoiceRow.tsx'), 'utf8');
    expect(picker).toContain('const omittedIds = new Set(rowPlan.omitted);');
    expect(picker).toContain('const sharedRows = rowPlan.labelled;');
    expect(picker).toContain('const sharesDeviceVoice = rowPlan.labelled.includes(button.id);');
    expect(rail).toContain('const omitted = new Set(planRenderedRow({');
    expect(rail).toContain('.filter((button) => !omitted.has(button.id));');
  });
});

describe('J-005 Edge cast roster fits every real voice without wrapping', () => {
  it('covers 119 females and 56 males, each with a distinct slot in every locale', () => {
    const roster = edgeCastRoster();
    const female = roster.filter((c) => c.gender === 'female');
    const male = roster.filter((c) => c.gender === 'male');
    expect(female.length).toBe(119);
    expect(male.length).toBe(56);

    for (const locale of LOCALES) {
      for (const [gender, list] of [['female', female], ['male', male]] as const) {
        const slots = new Set<string>();
        const speakers = new Set<string>();
        for (const character of list) {
          const cast = edgeCastVoice(character.id, locale);
          expect(cast, `${locale} ${character.id}`).not.toBeNull();
          if (gender === 'male') {
            // Natural male range: never lifted above neutral, never below -0.14.
            expect(cast!.pitch, `${locale} ${character.id}`).toBeLessThanOrEqual(0);
            expect(cast!.pitch, `${locale} ${character.id}`).toBeGreaterThanOrEqual(-0.14);
          } else {
            expect(cast!.pitch, `${locale} ${character.id}`).toBeGreaterThanOrEqual(0);
          }
          slots.add(`${cast!.id}|${cast!.pitch}|${cast!.rate}`);

          // Effective speaker AFTER held-back substitution: two characters may
          // never collapse onto one name+pitch+pace (the J-127 yue pair).
          const resolved = resolveEdgeVoice({ lang: locale, gender, character: character.id });
          const speaker = `${resolved.name}|${resolved.pitch}|${resolved.rate}`;
          expect(speakers.has(speaker), `${locale} ${gender} ${character.id} shares ${speaker}`).toBe(false);
          speakers.add(speaker);
        }
        expect(slots.size, `${locale} ${gender} edge-cast slots wrapped`).toBe(list.length);
        expect(speakers.size, `${locale} ${gender} effective speakers collided`).toBe(list.length);
      }
    }
  });

  it('keeps the Japanese single-voice pair distinct: 119 Nanami women, 56 Keita men', () => {
    const roster = edgeCastRoster();
    const femaleKeys = new Set(
      roster.filter((c) => c.gender === 'female').map((c) => {
        const v = edgeCastVoice(c.id, 'ja')!;
        return `${v.id}|${v.pitch}|${v.rate}`;
      }),
    );
    const maleKeys = new Set(
      roster.filter((c) => c.gender === 'male').map((c) => {
        const v = edgeCastVoice(c.id, 'ja')!;
        return `${v.id}|${v.pitch}|${v.rate}`;
      }),
    );
    expect(femaleKeys.size).toBe(119);
    expect(maleKeys.size).toBe(56);
    expect([...femaleKeys].every((key) => key.startsWith('ja-JP-NanamiNeural|'))).toBe(true);
    expect([...maleKeys].every((key) => key.startsWith('ja-JP-KeitaNeural|'))).toBe(true);
  });
});
