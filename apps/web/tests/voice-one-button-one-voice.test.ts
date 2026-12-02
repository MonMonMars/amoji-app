/**
 * ONE BUTTON, ONE VOICE — owner report 2026-11-29:
 *
 *   "there are many voice button in each language, but they all sound like the
 *    same voice. Please make sure one voice has one button, each language at
 *    least has one male and one fmale voice."
 *
 * Root cause this file locks down: every hosted female button resolved its
 * neural speaker with `edgeVoiceIdForTier(locale, gender, tier)`. The only
 * shipping tier is `mid`, so that is exactly ONE id per (language, gender):
 * all five English female buttons played `en-US-JennyNeural`, both Mandarin
 * female buttons played `zh-CN-XiaoxiaoNeural`. The pick was never wrong in
 * storage — it was discarded at the neural-id step, so the buttons existed and
 * the sound did not change.
 *
 * The contract below is deliberately end-to-end: a button's id → the resolver →
 * the SSML `<voice>` name. Audio is the owner's test; this proves that the id
 * that reaches the endpoint is the one the user tapped.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  VOICE_CATALOG,
  edgeSampleText,
  edgeVoiceIdForTier,
  isFemaleNeuralVoice,
  isMaleNeuralVoice,
  isShippingEdgeVoice,
} from '../lib/voice-catalog';
import {
  addVoiceOption,
  edgeVoiceIdForChoice,
  relayMaleChoicesFor,
  voiceChoicesFor,
} from '../lib/voice-capability';
import { selectRelayVoiceButtons, selectTtsButtons } from '../lib/tts-button-registry';
import { buildEdgeSsml, resolveEdgeVoice } from '../lib/edge-tts';
import { DEFAULT_TTS_PROXY, setTtsProxy } from '../lib/edge-tts';
import { edgeCastVoice } from '../lib/edge-cast';
import { CHARACTERS } from '../lib/prefs';
import { resetVoiceExtras } from '../lib/voice-extras';
import { resetVoicePicks, saveVoicePick, voicePickFor } from '../lib/voice-picks';

const here = path.dirname(fileURLToPath(import.meta.url));
const LOCALES = ['yue', 'zh', 'ja', 'en'] as const;
type Locale = (typeof LOCALES)[number];

/** The buttons a user can actually tap in one language. */
function visibleButtons(locale: Locale) {
  return [...selectTtsButtons(locale), ...selectRelayVoiceButtons(locale)];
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

describe('one button = one engine voice', () => {
  it('gives every visible button its own Edge id (no duplicates in a locale)', () => {
    for (const locale of LOCALES) {
      const buttons = visibleButtons(locale);
      expect(buttons.length, locale).toBeGreaterThanOrEqual(2);
      const ids = buttons.map((b) => b.edgeVoiceId);
      expect(ids.every((id) => typeof id === 'string' && id.length > 0), locale).toBe(true);
      expect(new Set(ids).size, `${locale}: ${ids.join(',')}`).toBe(ids.length);
    }
  });

  it('stays one-button-one-voice after the user taps every Add button', () => {
    for (const locale of LOCALES) {
      resetVoicePicks();
      resetVoiceExtras();
      let guard = 0;
      while (addVoiceOption(locale) && guard < 20) guard += 1;
      const buttons = visibleButtons(locale);
      const ids = buttons.map((b) => b.edgeVoiceId);
      expect(ids.length, locale).toBeGreaterThanOrEqual(2);
      expect(new Set(ids).size, `${locale}: ${ids.join(',')}`).toBe(ids.length);
      // Coverage survives the extra buttons too.
      expect(buttons.some((b) => b.deliveryGender === 'male'), locale).toBe(true);
      expect(buttons.some((b) => b.deliveryGender === 'female'), locale).toBe(true);
    }
  });

  it('names only real free Edge voices, gender-correct for the button', () => {
    for (const locale of LOCALES) {
      for (const button of visibleButtons(locale)) {
        expect(isShippingEdgeVoice(button.edgeVoiceId), button.edgeVoiceId).toBe(true);
        if (button.deliveryGender === 'male') {
          expect(isMaleNeuralVoice(button.edgeVoiceId), button.edgeVoiceId).toBe(true);
          expect(isFemaleNeuralVoice(button.edgeVoiceId), button.edgeVoiceId).toBe(false);
        } else {
          expect(isFemaleNeuralVoice(button.edgeVoiceId), button.edgeVoiceId).toBe(true);
          expect(isMaleNeuralVoice(button.edgeVoiceId), button.edgeVoiceId).toBe(false);
        }
      }
    }
  });

  it('offers at least one male and one female voice in every language', () => {
    for (const locale of LOCALES) {
      const buttons = visibleButtons(locale);
      const male = buttons.filter((b) => b.deliveryGender === 'male');
      const female = buttons.filter((b) => b.deliveryGender === 'female');
      expect(male.length, `${locale} male`).toBeGreaterThanOrEqual(1);
      expect(female.length, `${locale} female`).toBeGreaterThanOrEqual(1);
      // And those male voices are genuinely the pool's males, per language.
      for (const b of male) expect(isMaleNeuralVoice(b.edgeVoiceId), b.edgeVoiceId).toBe(true);
    }
  });

  it('documents the collapse it fixes: the tier fallback is ONE id per gender', () => {
    // This is not a wish — it is the old behaviour, kept visible so nobody
    // "simplifies" the per-button id back to this call.
    const en = new Set(selectTtsButtons('en').map(() => edgeVoiceIdForTier('en', 'female', 'mid')));
    expect(en).toEqual(new Set(['en-US-JennyNeural']));
    const zh = new Set(selectTtsButtons('zh').map(() => edgeVoiceIdForTier('zh', 'female', 'mid')));
    expect(zh.size).toBe(1);
    // ...while each button really does carry a different id. Three per gender
    // since the 2026-12-01 trim.
    expect(new Set(selectTtsButtons('en').map((b) => b.edgeVoiceId)).size).toBe(3);
  });
});

describe('an explicit pick survives to the SSML', () => {
  it('resolveEdgeVoice pins the tapped id, not the locale default', () => {
    for (const locale of LOCALES) {
      for (const button of visibleButtons(locale)) {
        const resolved = resolveEdgeVoice({
          lang: locale,
          gender: button.deliveryGender,
          voiceId: button.edgeVoiceId,
        });
        expect(resolved.name, `${locale} ${button.id}`).toBe(button.edgeVoiceId);
      }
    }
  });

  it('buildEdgeSsml emits the picked voice name for every button', () => {
    for (const locale of LOCALES) {
      for (const button of visibleButtons(locale)) {
        const ssml = buildEdgeSsml(edgeSampleText(locale), {
          lang: locale,
          gender: button.deliveryGender,
          voiceId: button.edgeVoiceId,
        });
        expect(ssml, `${locale} ${button.id}`).toContain(`voice name='${button.edgeVoiceId}'`);
      }
    }
  });

  it('different buttons in one language synthesize different voices', () => {
    for (const locale of LOCALES) {
      const names = visibleButtons(locale).map((button) => buildEdgeSsml(edgeSampleText(locale), {
        lang: locale,
        gender: button.deliveryGender,
        voiceId: button.edgeVoiceId,
      }).match(/voice name='([^']+)'/)?.[1]);
      expect(new Set(names).size, `${locale}: ${names.join(',')}`).toBe(names.length);
    }
  });

  it('the chat pin → neural id helper returns the button it was pinned to', () => {
    for (const locale of LOCALES) {
      for (const button of visibleButtons(locale)) {
        expect(
          edgeVoiceIdForChoice(button.id, button.deliveryGender),
          `${locale} ${button.id}`,
        ).toBe(button.edgeVoiceId);
        // And the pin survives a round trip through storage.
        saveVoicePick(locale, button.id);
        const stored = voicePickFor(locale, button.deliveryGender);
        expect(stored, `${locale} ${button.id}`).toBe(button.id);
        expect(edgeVoiceIdForChoice(stored, button.deliveryGender), stored ?? '').toBe(button.edgeVoiceId);
      }
      resetVoicePicks();
    }
  });
});

describe('the male/female invariant (#406/#410/#413)', () => {
  it('never lets an explicit pick flip the delivery gender', () => {
    // A female button cannot voice a male line, and vice versa.
    expect(edgeVoiceIdForChoice('gtts:en-US:f:mid', 'male')).toBeUndefined();
    expect(edgeVoiceIdForChoice('edge:en-US-GuyNeural', 'female')).toBeUndefined();
    expect(edgeVoiceIdForChoice('edge:zh-CN-WanLungNeural', 'female')).toBeUndefined();
    // The same ids are fine for their own gender.
    expect(edgeVoiceIdForChoice('gtts:en-US:f:mid', 'female')).toBe('en-US-JennyNeural');
    expect(edgeVoiceIdForChoice('edge:en-US-GuyNeural', 'male')).toBe('en-US-GuyNeural');
  });

  it('keeps every male button male and every female button female', () => {
    for (const locale of LOCALES) {
      for (const button of visibleButtons(locale)) {
        const id = edgeVoiceIdForChoice(button.id, button.deliveryGender);
        expect(id, `${locale} ${button.id}`).toBeDefined();
        expect(isMaleNeuralVoice(id!), button.id).toBe(button.deliveryGender === 'male');
      }
    }
  });
});

describe('nothing can go silent', () => {
  it('an unknown pin falls back to a real shipping id, not to nothing', () => {
    expect(edgeVoiceIdForChoice('gtts:xx-XX:f:mid')).toBeUndefined();
    expect(edgeVoiceIdForChoice(null)).toBeUndefined();
    for (const locale of LOCALES) {
      for (const gender of ['female', 'male'] as const) {
        const fallback = edgeVoiceIdForTier(locale, gender, 'mid');
        expect(isShippingEdgeVoice(fallback), `${locale}/${gender} ${fallback}`).toBe(true);
        expect(
          gender === 'male' ? isMaleNeuralVoice(fallback) : isFemaleNeuralVoice(fallback),
          `${locale}/${gender} ${fallback}`,
        ).toBe(true);
      }
    }
  });

  it('every ja/zh tier id is a voice the free pool actually serves', () => {
    // The ja female TIER ids deliberately stay on Nanami: the picker's Aoi and
    // Mayu are explicit per-button pins, not tier defaults. The male tier ids
    // must never name the unverified Daichi/Naoki/YunJhe.
    for (const locale of ['ja', 'zh'] as const) {
      for (const gender of ['female', 'male'] as const) {
        for (const tier of ['deep', 'mid', 'bright'] as const) {
          expect(isShippingEdgeVoice(edgeVoiceIdForTier(locale, gender, tier))).toBe(true);
        }
      }
    }
  });
});

describe('the roster is truthful', () => {
  it('does not re-use a shipping Edge id across catalog rows', () => {
    const ids = VOICE_CATALOG.filter((v) => v.shipping && v.engine === 'edge').map((v) => v.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('does not ship a MALE voice the free read-aloud pool refuses', () => {
    // Aoi/Mayu were listed here with Daichi/Naoki/YunJhe on 2026-11-29. The
    // 2026-12-02 re-probe got 502 for every voice (including verified-good
    // HiuMaan), so those refusals were a relay outage, not voice-specific.
    // Aoi and Mayu are now shipping FEMALE picker voices; the male ids below
    // remain unverified and stay non-shipping.
    const refused = [
      'ja-JP-DaichiNeural',
      'ja-JP-NaokiNeural',
      'zh-TW-YunJheNeural',
    ];
    for (const id of refused) expect(isShippingEdgeVoice(id), id).toBe(false);
  });

  it('keeps the whole character cast on real, shipping Edge voices', () => {
    expect(CHARACTERS.length).toBeGreaterThan(40);
    for (const locale of LOCALES) {
      for (const character of CHARACTERS) {
        const cast = edgeCastVoice(character.id, locale);
        expect(cast, `${locale} ${character.id}`).not.toBeNull();
        expect(isShippingEdgeVoice(cast!.id), `${locale} ${character.id} → ${cast!.id}`).toBe(true);
        const male = isMaleNeuralVoice(cast!.id);
        const female = isFemaleNeuralVoice(cast!.id);
        expect(male || female, `${locale} ${character.id} → ${cast!.id}`).toBe(true);
        // A cast voice must never contradict the character's gender.
        expect(male, `${locale} ${character.id} → ${cast!.id}`).toBe(character.gender === 'male');
      }
    }
  });

  it('offers exactly three males per language where the pool has them', () => {
    const expected: Record<Locale, string[]> = {
      // Cantonese has exactly one male in the free pool; plain, not padded.
      yue: ['zh-HK-WanLungNeural'],
      zh: ['zh-CN-YunjianNeural', 'zh-CN-YunxiNeural', 'zh-CN-YunyangNeural'],
      ja: ['ja-JP-KeitaNeural'],
      en: [
        'en-US-GuyNeural',
        'en-GB-RyanNeural',
        'en-AU-WilliamMultilingualNeural',
      ],
    };
    for (const locale of LOCALES) {
      expect(relayMaleChoicesFor(locale).map((c) => c.edgeVoiceId), locale).toEqual(expected[locale]);
      for (const id of expected[locale]) expect(isShippingEdgeVoice(id), id).toBe(true);
    }
  });
});

describe('the pipeline is wired to the pick, not to the tier', () => {
  const voice = fs.readFileSync(path.resolve(here, '../lib/voice.ts'), 'utf8');

  function fnBody(name: string, nextName: string): string {
    const start = voice.indexOf(`export function ${name}`);
    const end = voice.indexOf(nextName, start);
    return voice.slice(start, end === -1 ? undefined : end);
  }

  it('chat threads the pinned choice’s Edge id before any tier default', () => {
    const speak = voice.slice(voice.indexOf('const beginTts'), voice.indexOf('const runAt'));
    expect(speak).toContain('edgeVoiceIdForChoice(voicePin, spokenGender)');
    expect(speak.indexOf('edgeVoiceIdForChoice(voicePin, spokenGender)'))
      .toBeLessThan(speak.indexOf('chatMaleEdgeVoiceId(lang, voicePin, spokenGender, pitchTier)'));
  });

  it('greeting and preview pass the tapped id', () => {
    const greet = fnBody('playVoiceGreeting', 'previewLibraryClip');
    expect(greet).toContain('edgeVoiceIdForChoice(lineChoice, delivery)');
    const preview = fnBody('previewVoiceChoice', 'export function previewOsVoice');
    expect(preview).toContain('edgeVoiceIdForChoice(choiceId, previewGender)');
  });

  it('every shipping gTTS button actually carries an Edge id', () => {
    for (const locale of LOCALES) {
      for (const choice of voiceChoicesFor(locale)) {
        expect(choice.edgeVoiceId, `${locale} ${choice.id}`).toBeTruthy();
        expect(isShippingEdgeVoice(choice.edgeVoiceId!), choice.edgeVoiceId!).toBe(true);
      }
    }
  });
});
