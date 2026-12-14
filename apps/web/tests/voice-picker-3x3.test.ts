/**
 * THE PICKER CEILING — 2026-12-01 "trim, no repeats" → 2026-12-13 "more choices".
 *
 * Owner, 2026-12-01:
 *   "still have so many useless or repeated voice button"
 *   "trim: A, but no repeat the same voice please"
 *
 * Owner, 2026-12-13 (J-128):
 *   "yes, I would Like more choices, please try to use the voices in our library
 *    first, we found alot in our library"
 *
 * The 3+3 trim was a de-duplication rule, not a supply rule: it cut the picker
 * to the first three speakers per gender because the old buttons resolved to
 * one sound. J-128 does not relax the de-duplication — it removes the TRIM. The
 * picker now offers every Edge speaker the free read-aloud pool really serves,
 * and this file pins the ceiling to the CATALOGUE rather than to the number 3:
 *
 *   - every count is EXACT (so a locale cannot silently lose or regrow a
 *     speaker),
 *   - the expected count is derived from `VOICE_CATALOG` (so a future row that
 *     is not wired in fails here, not on the phone),
 *   - every resolved Edge id is still pairwise DISTINCT (the owner's "they all
 *     sound the same" guard), and
 *   - the label's gender still matches the real speaker.
 *
 * A short row is still allowed — but only where the catalogue really has
 * nothing else: Cantonese has exactly 2 female + 1 male, Japanese exactly 1 + 1
 * (Aoi/Mayu/Daichi/Naoki answer 502 "Unsupported voice").
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  selectRelayFemaleButtons,
  selectRelayLibraryButtons,
  selectRelayVoiceButtons,
  selectTtsButtons,
} from '../lib/tts-button-registry';
import {
  freeTierCeiling,
  showsFreeTierLimitNote,
  voiceAddRemaining,
} from '../lib/voice-capability';
import { t } from '../lib/prefs';
import { resetVoiceExtras } from '../lib/voice-extras';
import { resetVoicePicks } from '../lib/voice-picks';
import { DEFAULT_TTS_PROXY, setTtsProxy } from '../lib/edge-tts';
import {
  VOICE_CATALOG,
  isFemaleNeuralVoice,
  isMaleNeuralVoice,
  type VoiceLocale,
} from '../lib/voice-catalog';

const LOCALES: readonly VoiceLocale[] = ['yue', 'zh', 'ja', 'en'];

/** Exactly what the picker must show, per gender, after J-128. */
const EXPECTED: Record<VoiceLocale, { female: number; male: number }> = {
  yue: { female: 2, male: 1 },
  // Two Google Mandarin women + Xiaoyi on the relay + HsiaoYu/Xiaobei/Xiaoni
  // from the library = 6F; four men (Yunjian/Yunxi/Yunyang + Yunxia).
  zh: { female: 6, male: 4 },
  ja: { female: 1, male: 1 },
  en: { female: 22, male: 20 },
};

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

function femaleButtons(locale: VoiceLocale) {
  return [
    ...selectTtsButtons(locale),
    ...selectRelayFemaleButtons(locale),
    ...selectRelayLibraryButtons(locale).filter((b) => b.deliveryGender === 'female'),
  ];
}

function maleButtons(locale: VoiceLocale) {
  return [
    ...selectRelayVoiceButtons(locale),
    ...selectRelayLibraryButtons(locale).filter((b) => b.deliveryGender === 'male'),
  ];
}

function resolvedIds(locale: VoiceLocale): string[] {
  return [...femaleButtons(locale), ...maleButtons(locale)].map((b) => b.edgeVoiceId);
}

/** The catalogue ceiling: every servable Edge row for that locale + gender. */
function catalogueCeiling(locale: VoiceLocale, gender: 'female' | 'male'): number {
  return VOICE_CATALOG.filter(
    (row) => row.engine === 'edge' && row.shipping && row.locale === locale && row.gender === gender,
  ).length;
}

describe('the picker offers every servable speaker, not a three-per-gender trim', () => {
  it('shows exactly the expected number per gender', () => {
    for (const locale of LOCALES) {
      expect(femaleButtons(locale), `${locale} female`).toHaveLength(EXPECTED[locale].female);
      expect(maleButtons(locale), `${locale} male`).toHaveLength(EXPECTED[locale].male);
      // Never below the older standing requirement.
      expect(femaleButtons(locale).length, locale).toBeGreaterThanOrEqual(1);
      expect(maleButtons(locale).length, locale).toBeGreaterThanOrEqual(1);
    }
  });

  it('matches the catalogue: no servable speaker is left unwired', () => {
    for (const locale of LOCALES) {
      expect(femaleButtons(locale).length, `${locale} female catalogue`)
        .toBe(catalogueCeiling(locale, 'female'));
      expect(maleButtons(locale).length, `${locale} male catalogue`)
        .toBe(catalogueCeiling(locale, 'male'));
    }
  });

  it('still cannot regrow through Add or a stored extra', () => {
    for (const locale of LOCALES) {
      expect(voiceAddRemaining(locale), locale).toBe(0);
      expect(resolvedIds(locale)).toHaveLength(EXPECTED[locale].female + EXPECTED[locale].male);
    }
  });

  it('resolves every button to a pairwise-DISTINCT neural id', () => {
    for (const locale of LOCALES) {
      const ids = resolvedIds(locale);
      expect(new Set(ids).size, `${locale}: ${ids.join(', ')}`).toBe(ids.length);
      // Gender truth travels with the id, not the label.
      for (const id of femaleButtons(locale).map((b) => b.edgeVoiceId)) {
        expect(isFemaleNeuralVoice(id), id).toBe(true);
        expect(isMaleNeuralVoice(id), id).toBe(false);
      }
      for (const id of maleButtons(locale).map((b) => b.edgeVoiceId)) {
        expect(isMaleNeuralVoice(id), id).toBe(true);
        expect(isFemaleNeuralVoice(id), id).toBe(false);
      }
    }
  });

  it('numbers the library block AFTER every primary button (append only)', () => {
    for (const locale of LOCALES) {
      const primary = [
        ...selectTtsButtons(locale),
        ...selectRelayFemaleButtons(locale),
        ...selectRelayVoiceButtons(locale),
      ].map((b) => b.n);
      const library = selectRelayLibraryButtons(locale).map((b) => b.n);
      if (library.length === 0) continue;
      expect(Math.min(...library), `${locale} library starts after primary`)
        .toBeGreaterThan(Math.max(...primary));
      // Unique inside the language, and never a gap-closing renumber.
      const all = [...primary, ...library];
      expect(new Set(all).size, `${locale} numbers unique`).toBe(all.length);
    }
  });
});

describe('the free-tier note explains a short row instead of looking broken', () => {
  it('counts the very speakers the row renders', () => {
    for (const locale of LOCALES) {
      const ceiling = freeTierCeiling(locale);
      expect(ceiling.female, `${locale} female`).toBe(femaleButtons(locale).length);
      expect(ceiling.male, `${locale} male`).toBe(maleButtons(locale).length);
    }
  });

  it('shows only where the tier is short of three per gender', () => {
    expect(showsFreeTierLimitNote('yue')).toBe(true);
    expect(showsFreeTierLimitNote('ja')).toBe(true);
    // zh and en now clear 3 per gender from the library, so no shortfall note.
    expect(showsFreeTierLimitNote('zh')).toBe(false);
    expect(showsFreeTierLimitNote('en')).toBe(false);
  });

  it('reads correctly in all four UI languages with the real numbers', () => {
    const UIS = ['en', 'yue', 'zh', 'ja'] as const;
    for (const locale of ['yue', 'ja'] as const) {
      const ceiling = freeTierCeiling(locale);
      const english = t('en', 'voiceFreeTierLimit', {
        language: t('en', ceiling.languageKey),
        female: String(ceiling.female),
        male: String(ceiling.male),
      });
      for (const ui of UIS) {
        const vars = {
          language: t(ui, ceiling.languageKey),
          female: String(ceiling.female),
          male: String(ceiling.male),
        };
        const note = t(ui, 'voiceFreeTierLimit', vars);
        expect(note, `${ui}/${locale}`).not.toContain('{');
        expect(note, `${ui}/${locale}`).toContain(String(ceiling.female));
        expect(note, `${ui}/${locale}`).toContain(String(ceiling.male));
        expect(note, `${ui}/${locale}`).toContain(vars.language);
        expect(note.trim().length, `${ui}/${locale}`).toBeGreaterThan(8);
        // Genuine translations, not the English column pasted in.
        if (ui !== 'en') expect(note, `${ui}/${locale}`).not.toBe(english);
      }
    }
    // The sentence the owner will actually read on the Cantonese picker.
    expect(t('en', 'voiceFreeTierLimit', {
      language: t('en', 'voiceRegionCantonese'),
      female: '2',
      male: '1',
    })).toBe('Cantonese: 2 female + 1 male available on the free voice tier.');
    expect(t('en', 'voiceFreeTierLimit', {
      language: t('en', 'voiceRegionJapanese'),
      female: '1',
      male: '1',
    })).toBe('Japanese: 1 female + 1 male available on the free voice tier.');
  });
});
