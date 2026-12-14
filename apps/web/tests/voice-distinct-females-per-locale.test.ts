/**
 * PERMANENT REGRESSION — owner report: "all female voices sound the same in
 * mandarin". The 2026-12-02 audit (every tap-able button resolved) found the
 * real cause was REACHABILITY, not synthesis: Cantonese had ONE reachable
 * female voice even though `zh-HK-HiuGaaiNeural` was already in the catalogue,
 * because it was not a shipping Edge id, so `resolveEdgeVoice` ignored it and
 * every female tap fell back to `zh-HK-HiuMaanNeural`. Two labels, one sound.
 *
 * Japanese was the same shape but cannot be fixed the same way: `ja-JP-AoiNeural`
 * and `ja-JP-MayuNeural` are catalogued, but the free read-aloud pool refuses
 * them (`upstream closed 1007: Unsupported voice`, HTTP 502) while Nanami and
 * Keita answered 200 in the same run on 2026-12-02. Shipping a refused id
 * would fall back to the locale default after the 502 — a second label over
 * Nanami's audio, i.e. the very bug this file guards. So the test pins the
 * honest ceiling instead of a wish, and pins that the refused ids cannot come
 * back as buttons.
 *
 * What it asserts:
 *
 *   1. every locale reaches the number of distinct resolved female voices the
 *      pool really serves (yue 2, zh 2, ja 1, en 3 — all >= 2 except the
 *      refused Japanese pool);
 *   2. no two TAP-ABLE buttons in one locale resolve to the same voice; and
 *   3. every female-labelled button resolves to a female speaker.
 *
 * "Tap-able" is the surface the Settings page renders: the picker grid + the
 * relay male row + user-added extras + catalogue rows that still get an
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
  isShippingEdgeVoice,
  type VoiceLocale,
} from '../lib/voice-catalog';
import {
  addVoiceOption,
  voiceAddRemaining,
  voiceChoiceById,
  voiceChoicesFor,
} from '../lib/voice-capability';
import {
  pickerEdgeVoiceIds,
  selectRelayFemaleButtons,
  selectRelayLibraryButtons,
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

/**
 * Distinct female voices the picker really serves, as a MINIMUM: catalogue
 * rows that are not picker buttons can add more (Mandarin's Xiaobei/Xiaoni/
 * HsiaoYu auditions, English's regional extras). Mandarin is 3 from
 * 2026-12-07: zh-CN (Xiaoxiao), zh-TW (HsiaoChen) and Xiaoyi on her own relay
 * id. Japanese is 1 on purpose: Aoi/Mayu answer 502 "Unsupported voice"
 * (probed 2026-12-02), and a refused id would just replay Nanami. Raised only
 * with a probe that proves the extra speaker returns audio.
 */
const REACHABLE_FEMALES: Record<VoiceLocale, number> = { yue: 2, zh: 3, ja: 1, en: 3 };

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
  // The ONE relay female seed (Xiaoyi) is a picker button too, and must be in
  // the duplicate check or it could silently become Xiaoxiao's second label.
  const relayFemale = selectRelayFemaleButtons(locale).map((b) => ({
    id: `relay-f:${b.id}`,
    gender: b.deliveryGender,
    edgeVoiceId: b.edgeVoiceId,
    surface: 'relay' as const,
  }));
  // J-128 library speakers: every remaining servable Edge row is a picker
  // button, so the duplicate guard must include them or a second label could
  // hide among them.
  const library = selectRelayLibraryButtons(locale).map((b) => ({
    id: `library:${b.id}`,
    gender: b.deliveryGender,
    edgeVoiceId: b.edgeVoiceId,
    surface: 'picker' as const,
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
  return [...picker, ...relay, ...relayFemale, ...library, ...catalogue];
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

describe('every locale exposes the female voices the pool really serves', () => {
  it('counts the resolved voices, not the labels', () => {
    for (const locale of LOCALES) {
      addEveryExtra(locale);
      const female = tapButtons(locale)
        .filter((b) => b.gender === 'female')
        .map((b) => resolved(locale, b));
      const distinct = new Set(female);
      expect(distinct.size, `${locale}: ${[...distinct].join(', ')}`)
        .toBeGreaterThanOrEqual(REACHABLE_FEMALES[locale]);
      // Every locale except the refused Japanese pool still has a choice.
      if (locale !== 'ja') {
        expect(distinct.size, `${locale}: ${[...distinct].join(', ')}`)
          .toBeGreaterThanOrEqual(2);
      }
      // Female-labelled means a female speaker, never a man.
      for (const voice of distinct) {
        expect(isFemaleNeuralVoice(voice), `${locale} ${voice}`).toBe(true);
        expect(isMaleNeuralVoice(voice), `${locale} ${voice}`).toBe(false);
      }
    }
  }, 20_000);

  it('names the Cantonese voice the audit found missing', () => {
    const yue = new Set(
      tapButtons('yue').filter((b) => b.gender === 'female').map((b) => resolved('yue', b)),
    );
    expect(yue.has('zh-HK-HiuMaanNeural'), 'HiuMaan').toBe(true);
    expect(yue.has('zh-HK-HiuGaaiNeural'), 'HiuGaai').toBe(true);
    // Both are shipping ids: without that, resolveEdgeVoice falls back to
    // HiuMaan and the second button is a second label over one woman.
    expect(isShippingEdgeVoice('zh-HK-HiuGaaiNeural')).toBe(true);
  }, 20_000);

  it('keeps the voices the free pool refuses out of the picker', () => {
    // Probed 2026-12-02: these answer `upstream closed 1007: Unsupported
    // voice` (502), not audio, so a button for one would end up replaying
    // Nanami — two buttons, one sound.
    for (const id of ['ja-JP-AoiNeural', 'ja-JP-MayuNeural']) {
      expect(isShippingEdgeVoice(id), id).toBe(false);
      expect(pickerEdgeVoiceIds('ja'), id).not.toContain(id);
    }
    // ...and the one Japanese female that works is still a real button.
    const ja = new Set(
      tapButtons('ja').filter((b) => b.gender === 'female').map((b) => resolved('ja', b)),
    );
    expect(ja.has('ja-JP-NanamiNeural'), 'Nanami').toBe(true);
    expect(
      voiceChoicesFor('ja').some((c) => c.edgeVoiceId === 'ja-JP-NanamiNeural'),
      'Nanami must stay a picker choice',
    ).toBe(true);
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

  it('withholds every catalogue audition the picker already offers', () => {
    // J-128: the picker now offers every servable Edge speaker, so the
    // keep/delete row keeps its verdict but never a second button for the same
    // sound. The specific pairs the owner named are still pinned above.
    for (const locale of LOCALES) {
      for (const pick of ttsAppPicksForLocale(locale)) {
        if (pick.kind !== 'edge') continue;
        const id = pick.edgeVoiceId;
        if (!id || !isShippingEdgeVoice(id)) continue;
        expect(
          ttsAppPickHasAudition(pick, pickerEdgeVoiceIds(locale)),
          `${locale} ${pick.id} (${id}) must not be a second button`,
        ).toBe(false);
      }
    }
    // The row itself is never removed: Maisie (TTS-143) is still a catalogue row.
    expect(ttsAppPickById('TTS-143')?.edgeVoiceId).toBe('en-GB-MaisieNeural');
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
