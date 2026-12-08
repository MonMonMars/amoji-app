/**
 * THE 3 + 3 RULE — owner report 2026-12-01:
 *
 *   "still have so many useless or repeated voice button"
 *   "trim: A, but no repeat the same voice please"
 *
 * After #640 each button finally played its own neural speaker, but the grid
 * still had eleven English females and five English males. The owner wants a
 * picker he can read: three female + three male per language, every one a
 * different person.
 *
 * This file is the ceiling. It is deliberately EXACT (not `>=`) so the grid
 * cannot silently regrow, and it is asserted on the RESOLVED Edge id rather
 * than the label, because a label is what lied the first time: two rows named
 * different regions can resolve to one speaker.
 *
 * Where a language cannot reach three, the expected number is the catalogue
 * ceiling, not a wish — 2026-12-02: the Edge pool serves TWO Cantonese
 * females (HiuMaan, HiuGaai), but only one Cantonese male (WanLung) and, in
 * Japanese, only one of each (Nanami, Keita — Aoi/Mayu answer 502 "Unsupported
 * voice"). The short rows therefore stop short and say so.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { selectRelayFemaleButtons, selectRelayVoiceButtons, selectTtsButtons } from '../lib/tts-button-registry';
import {
  RELAY_FEMALE_SEEDS,
  RELAY_MALE_SEEDS,
  VOICE_PICKER_PER_GENDER,
  freeTierCeiling,
  showsFreeTierLimitNote,
  voiceAddRemaining,
  voiceChoicesFor,
} from '../lib/voice-capability';
import { t } from '../lib/prefs';
import { resetVoiceExtras } from '../lib/voice-extras';
import { resetVoicePicks } from '../lib/voice-picks';
import { DEFAULT_TTS_PROXY, setTtsProxy } from '../lib/edge-tts';
import { isFemaleNeuralVoice, isMaleNeuralVoice, type VoiceLocale } from '../lib/voice-catalog';

const LOCALES: readonly VoiceLocale[] = ['yue', 'zh', 'ja', 'en'];

/** Exactly what the picker must show. `3` is the rule; the smaller numbers are
 *  the free pool's real ceiling (see the header comment). */
const EXPECTED: Record<VoiceLocale, { female: number; male: number }> = {
  yue: { female: 2, male: 1 },
  // THREE, not two: the gTTS grid has zh-CN and zh-TW, and 2026-12-07 added
  // Xiaoyi as a third Mandarin female on her OWN relay id (21888 B / 3.648 s,
  // 0.670 from the zh-CN Google render). The old rejected third button was
  // tl=zh-HK, the same MP3 as zh-CN — that is not what this is.
  zh: { female: 3, male: 3 },
  ja: { female: 1, male: 1 },
  en: { female: 3, male: 3 },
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

function resolvedIds(locale: VoiceLocale): string[] {
  return [
    ...selectTtsButtons(locale).map((b) => b.edgeVoiceId),
    ...selectRelayFemaleButtons(locale).map((b) => b.edgeVoiceId),
    ...selectRelayVoiceButtons(locale).map((b) => b.edgeVoiceId),
  ];
}

/** The female buttons the picker shows: the gTTS grid + the relay female row. */
function femaleButtons(locale: VoiceLocale) {
  return [...selectTtsButtons(locale), ...selectRelayFemaleButtons(locale)];
}

describe('three female + three male per language, or the catalogue ceiling', () => {
  it('shows exactly the expected number per gender', () => {
    for (const locale of LOCALES) {
      const female = femaleButtons(locale);
      const male = selectRelayVoiceButtons(locale);
      expect(female, `${locale} female`).toHaveLength(EXPECTED[locale].female);
      expect(male, `${locale} male`).toHaveLength(EXPECTED[locale].male);
      // Never above the rule…
      expect(female.length).toBeLessThanOrEqual(VOICE_PICKER_PER_GENDER);
      expect(male.length).toBeLessThanOrEqual(VOICE_PICKER_PER_GENDER);
      // …and never below the older standing requirement.
      expect(female.length, locale).toBeGreaterThanOrEqual(1);
      expect(male.length, locale).toBeGreaterThanOrEqual(1);
    }
  });

  it('reaches three per gender wherever the catalogue can', () => {
    for (const locale of LOCALES) {
      const row = EXPECTED[locale];
      for (const gender of ['female', 'male'] as const) {
        if (row[gender] < VOICE_PICKER_PER_GENDER) {
          // A short row is only allowed to be short because the catalogue of
          // that gender really has nothing else in the free pool.
          const catalogue = gender === 'male'
            ? RELAY_MALE_SEEDS.filter((s) => s.locale === locale).length
            : voiceChoicesFor(locale).filter((c) => c.deliveryGender === 'female').length
              + RELAY_FEMALE_SEEDS.filter((s) => s.locale === locale).length;
          expect(catalogue, `${locale} ${gender} catalogue ceiling`).toBe(row[gender]);
        } else {
          expect(row[gender], `${locale} ${gender}`).toBe(VOICE_PICKER_PER_GENDER);
        }
      }
    }
  });

  it('resolves six (or the ceiling) pairwise-DISTINCT neural ids per language', () => {
    for (const locale of LOCALES) {
      const ids = resolvedIds(locale);
      expect(ids.length, locale).toBe(EXPECTED[locale].female + EXPECTED[locale].male);
      expect(new Set(ids).size, `${locale}: ${ids.join(', ')}`).toBe(ids.length);
      // Gender truth travels with the id, not the label.
      for (const id of femaleButtons(locale).map((b) => b.edgeVoiceId)) {
        expect(isFemaleNeuralVoice(id), id).toBe(true);
        expect(isMaleNeuralVoice(id), id).toBe(false);
      }
      for (const id of selectRelayVoiceButtons(locale).map((b) => b.edgeVoiceId)) {
        expect(isMaleNeuralVoice(id), id).toBe(true);
        expect(isFemaleNeuralVoice(id), id).toBe(false);
      }
    }
  });

  it('cannot regrow through Add or a stored extra', () => {
    for (const locale of LOCALES) {
      expect(voiceAddRemaining(locale), locale).toBe(0);
      expect(resolvedIds(locale)).toHaveLength(
        EXPECTED[locale].female + EXPECTED[locale].male,
      );
    }
  });
});

describe('the free-tier note explains a short row instead of looking broken', () => {
  it('counts the very speakers the row renders', () => {
    for (const locale of LOCALES) {
      const ceiling = freeTierCeiling(locale);
      expect(ceiling.female, `${locale} female`).toBe(femaleButtons(locale).length);
      expect(ceiling.male, `${locale} male`).toBe(
        RELAY_MALE_SEEDS.filter((s) => s.locale === locale).length,
      );
    }
  });

  it('shows only where the tier is short of three per gender', () => {
    expect(showsFreeTierLimitNote('yue')).toBe(true);
    expect(showsFreeTierLimitNote('ja')).toBe(true);
    // zh is FULL from 2026-12-07: two Google Mandarin women + Xiaoyi on the
    // relay = 3F, and three men. It no longer needs the shortfall note.
    expect(showsFreeTierLimitNote('zh')).toBe(false);
    expect(showsFreeTierLimitNote('en')).toBe(false);
  });

  it('reads correctly in all four UI languages with the real numbers', () => {
    const UIS = ['en', 'yue', 'zh', 'ja'] as const;
    for (const locale of ['yue', 'ja', 'zh'] as const) {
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
