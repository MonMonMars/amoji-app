/**
 * PERMANENT REGRESSION — owner report: "all female voices sound the same in
 * mandarin", and (2026-12-02 audit) Cantonese and Japanese each exposed ONE
 * reachable female voice.
 *
 * Root cause was reachability, not synthesis: the catalogue already had
 * `zh-HK-HiuGaaiNeural`, `ja-JP-AoiNeural` and `ja-JP-MayuNeural`, but none of
 * them was a shipping Edge id, so `resolveEdgeVoice` ignored the id and every
 * female tap fell back to the locale default (`zh-HK-HiuMaanNeural`,
 * `ja-JP-NanamiNeural`). Two labels, one sound.
 *
 * This file asserts the two things the owner can hear:
 *
 *   1. every locale has at least TWO distinct resolved female voices; and
 *   2. no two TAP-ABLE buttons in one locale resolve to the same voice.
 *
 * "Tap-able" is the same surface the Settings page renders: the picker grid +
 * the relay male row + user-added extras + catalogue rows that still get an
 * audition control. A catalogue row whose voice the picker already offers is
 * not a button (see ttsAppPickHasAudition) — that is the de-dupe, and the pairs
 * the owner named are asserted here so the audition cannot quietly come back.
 *
 * It also pins the "one button, one voice" invariant: a tap stores its own id
 * and resolves to its own Edge speaker, never the tier default. Nothing here
 * changes when a pick applies (next reply, never mid-utterance — see
 * voice-one-utterance-one-voice.test.ts).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  isFemaleNeuralVoice,
  isMaleNeuralVoice,
  type VoiceLocale,
} from '../lib/voice-catalog';
import {
  addVoiceOption,
  voiceAddRemaining,
  voiceChoiceById,
} from '../lib/voice-capability';
import {
  pickerEdgeVoiceIds,
  selectRelayVoiceButtons,
  selectTtsButtons,
} from '../lib/tts-button-registry';
import {
  ttsAppPickById,
  ttsAppPickGender,
  ttsAppPickHasAudition,
  ttsAppPicksForLocale,
} from '../lib/tts-app-picks';
import { DEFAULT_TTS_PROXY, resolveEdgeVoice, setTtsProxy } from '../lib/edge-tts';
import { resetVoiceExtras } from '../lib/voice-extras';
import { resetVoicePicks, saveVoicePick, voicePickFor } from '../lib/voice-picks';

const LOCALES: readonly VoiceLocale[] = ['yue', 'zh', 'ja', 'en'];

interface TapButton {
  id: string;
  gender: 'female' | 'male';
  edgeVoiceId: string;
  surface: 'picker' | 'relay' | 'catalogue';
}

function addEveryExtra(locale: VoiceLocale): void {
  let guard = 0;
  while (voiceAddRemaining(locale) > 0 && guard < 20) {
    addVoiceOption(locale);
    guard += 1;
  }
}

/** Every control the Settings page can actually render a sound for. */
function tapButtons(locale: VoiceLocale): TapButton[] {
  const picker = selectTtsButtons(locale).map((b) => ({
    id: `picker:${b.id}`,
    gender: b.deliveryGender,
    edgeVoiceId: b.edgeVoiceId,
    surface: 'picker' as const,
  }));
  const relay = selectRelayVoiceButtons(locale).map((b) => ({
    id: `relay:${b.id}`,
    gender: b.deliveryGender,
    edgeVoiceId: b.edgeVoiceId,
    surface: 'relay' as const,
  }));
  const offered = pickerEdgeVoiceIds(locale);
  const catalogue = ttsAppPicksForLocale(locale)
    .filter((row) => ttsAppPickHasAudition(row, offered))
    .map((row) => ({
      id: `catalogue:${row.id}`,
      gender: ttsAppPickGender(row),
      edgeVoiceId: row.edgeVoiceId!,
      surface: 'catalogue' as const,
    }));
  return [...picker, ...relay, ...catalogue];
}

function resolved(locale: VoiceLocale, button: TapButton): string {
  return resolveEdgeVoice({
    lang: locale,
    gender: button.gender,
    voiceId: button.edgeVoiceId,
  }).name;
}

beforeEach(() => {
  setTtsProxy(DEFAULT_TTS_PROXY);
  resetVoicePicks();
  resetVoiceExtras();
});

afterEach(() => {
  resetVoicePicks();
  resetVoiceExtras();
  setTtsProxy(DEFAULT_TTS_PROXY);
});

describe('every locale offers at least two distinct female voices', () => {
  it('counts the resolved voices, not the labels', () => {
    for (const locale of LOCALES) {
      addEveryExtra(locale);
      const female = tapButtons(locale)
        .filter((b) => b.gender === 'female')
        .map((b) => resolved(locale, b));
      const distinct = new Set(female);
      expect(distinct.size, `${locale}: ${[...distinct].join(', ')}`)
        .toBeGreaterThanOrEqual(2);
      // Female-labelled means a female speaker, never a man.
      for (const voice of distinct) {
        expect(isFemaleNeuralVoice(voice), `${locale} ${voice}`).toBe(true);
        expect(isMaleNeuralVoice(voice), `${locale} ${voice}`).toBe(false);
      }
    }
  }, 20_000);

  it('names the Cantonese and Japanese voices the audit found missing', () => {
    const yue = new Set(
      tapButtons('yue').filter((b) => b.gender === 'female').map((b) => resolved('yue', b)),
    );
    expect(yue.has('zh-HK-HiuMaanNeural'), 'HiuMaan').toBe(true);
    expect(yue.has('zh-HK-HiuGaaiNeural'), 'HiuGaai').toBe(true);

    const ja = new Set(
      tapButtons('ja').filter((b) => b.gender === 'female').map((b) => resolved('ja', b)),
    );
    expect(ja.has('ja-JP-NanamiNeural'), 'Nanami').toBe(true);
    expect(ja.has('ja-JP-AoiNeural'), 'Aoi').toBe(true);
    expect(ja.has('ja-JP-MayuNeural'), 'Mayu').toBe(true);
  }, 20_000);
});

describe('no two tap-able buttons in one locale share a voice', () => {
  it('resolves every button to its own configured Edge id', () => {
    for (const locale of LOCALES) {
      addEveryExtra(locale);
      for (const button of tapButtons(locale)) {
        expect(resolved(locale, button), `${locale} ${button.id}`)
          .toBe(button.edgeVoiceId);
      }
    }
  }, 20_000);

  it('has no duplicate resolved voice per locale', () => {
    for (const locale of LOCALES) {
      addEveryExtra(locale);
      const byVoice = new Map<string, string[]>();
      for (const button of tapButtons(locale)) {
        const voice = resolved(locale, button);
        (byVoice.get(voice) ?? byVoice.set(voice, []).get(voice)!).push(button.id);
      }
      const duplicates = [...byVoice].filter(([, ids]) => ids.length > 1);
      expect(
        duplicates,
        `${locale}: two buttons resolve to one voice: ${duplicates
          .map(([voice, ids]) => `${voice} <- ${ids.join(' + ')}`)
          .join('; ')}`,
      ).toEqual([]);
    }
  }, 20_000);

  it('withholds the duplicate catalogue auditions the owner listed', () => {
    // Each pair is one speaker behind two controls. The keep/delete row stays;
    // only its duplicate audition button is removed.
    const duplicates: Array<[VoiceLocale, string]> = [
      ['yue', 'TTS-001'],
      ['yue', 'TTS-002'],
      ['yue', 'TTS-003'],
      ['zh', 'TTS-027'],
      ['zh', 'TTS-028'],
      ['zh', 'TTS-030'],
      ['zh', 'TTS-031'],
      ['zh', 'TTS-036'],
      ['ja', 'TTS-058'],
      ['ja', 'TTS-059'],
      ['en', 'TTS-115'],
      ['en', 'TTS-117'],
      ['en', 'TTS-118'],
      ['en', 'TTS-120'],
      ['en', 'TTS-140'],
      ['en', 'TTS-144'],
    ];
    for (const [locale, pickId] of duplicates) {
      const row = ttsAppPickById(pickId);
      expect(row, pickId).toBeDefined();
      expect(row!.locales, pickId).toContain(locale);
      expect(
        ttsAppPickHasAudition(row!, pickerEdgeVoiceIds(locale)),
        `${locale} ${pickId} must not render a second button for ${row!.edgeVoiceId}`,
      ).toBe(false);
    }
  });

  it('keeps a catalogue audition when the picker does not offer that voice', () => {
    // De-dupe must not empty the catalogue: TTS-143 (Maisie) is unique.
    const row = ttsAppPickById('TTS-143')!;
    expect(ttsAppPickHasAudition(row, pickerEdgeVoiceIds('en'))).toBe(true);
  });
});

describe('a pick reaches the voice the user tapped', () => {
  it('round-trips every female picker button through storage', () => {
    for (const locale of LOCALES) {
      for (const button of selectTtsButtons(locale)) {
        const id = button.id;
        const choice = voiceChoiceById(id);
        expect(choice, `${locale} ${id}`).toBeDefined();
        expect(choice!.edgeVoiceId, `${locale} ${id}`).toBe(button.edgeVoiceId);

        saveVoicePick(locale, id);
        expect(voicePickFor(locale, 'female'), `${locale} ${id}`).toBe(id);
        expect(
          resolveEdgeVoice({ lang: locale, gender: 'female', voiceId: button.edgeVoiceId }).name,
          `${locale} ${id}`,
        ).toBe(button.edgeVoiceId);
        resetVoicePicks();
      }
    }
  }, 20_000);

  it('does not let a female pick resolve to a male voice (or the reverse)', () => {
    for (const locale of LOCALES) {
      for (const button of tapButtons(locale)) {
        const voice = resolved(locale, button);
        expect(voice === button.edgeVoiceId, `${locale} ${button.id}`).toBe(true);
        expect(isMaleNeuralVoice(voice), `${locale} ${button.id}`)
          .toBe(button.gender === 'male');
      }
    }
  }, 20_000);
});
