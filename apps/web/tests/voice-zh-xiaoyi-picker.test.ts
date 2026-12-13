/**
 * ONE more Mandarin female — and she must be a different person.
 *
 * The 2026-12-07 read-only audit (report kept outside the repo at
 * `C:\Users\User\tts-audit-2026-12-07.md`) POSTed every Edge id in the owner's
 * TTS catalogue to the live relay. `zh-CN-XiaoyiNeural` answered 200
 * `audio/mpeg`, 21888 bytes / 3.648 s — the only relay-reachable id that fills
 * a gap the owner can hear (Mandarin 2F → 3F). She was already `shipping: true`
 * and already the bright-tier speaker; what was missing was a button.
 *
 * Why she is an `edge:` choice and not a third gTTS seed: Google's MP3 endpoint
 * has exactly two distinct Mandarin speakers (zh-CN, zh-TW). A third seed would
 * have to carry `tl=zh-CN`, which already belongs to Xiaoxiao — the same id and
 * the same woman under a second label. Bible rule 3 forbids that, so Xiaoyi is
 * modelled like the relay male voices (her own id, Edge only) and her chain is
 * pinned here: `neuralOnly` → Edge only, fail closed, never Xiaoxiao's MP3.
 *
 * Deliberately DECLINED in the same audit (asserted below so they cannot sneak
 * in as buttons):
 *   - `zh-TW-HsiaoYuNeural` — second Taiwan female; zh-TW is already HsiaoChen.
 *   - `zh-CN-liaoning-XiaobeiNeural`, `zh-CN-shaanxi-XiaoniNeural` — provincial
 *     accents; together with Xiaoyi that would be four Mandarin females, the
 *     "many buttons, one sound" complaint the owner made three times.
 *   - every one of the 36 reachable English extras — en is already 3F/3M.
 * Also fixed here: `en-IN-PrabhatNeural` is rejected by the relay (502,
 * `upstream closed 1006`, 4 attempts), so it must never be a shipping button.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  RELAY_FEMALE_SEEDS,
  deliveryGenderForChoice,
  edgeChoiceId,
  freeTierCeiling,
  relayFemaleChoicesFor,
  voiceChoiceById,
} from '../lib/voice-capability';
import {
  buttonCannotUseGtts,
  deliveredButtonTier,
  pickerEdgeVoiceIds,
  selectRelayFemaleButtons,
  selectRelayLibraryButtons,
  selectRelayVoiceButtons,
  selectTtsButtons,
} from '../lib/tts-button-registry';
import { freeVoiceHops } from '../lib/tts-chain';
import { DEFAULT_TTS_PROXY, resolveEdgeVoice, setTtsProxy } from '../lib/edge-tts';
import { VOICE_CATALOG, isFemaleNeuralVoice, isShippingEdgeVoice, type VoiceLocale } from '../lib/voice-catalog';
import { resetVoiceExtras } from '../lib/voice-extras';
import { activeVoiceChoice, resetVoicePicks, saveVoicePick, voicePickFor } from '../lib/voice-picks';
import { ttsAppPickById, ttsAppPickHasAudition } from '../lib/tts-app-picks';

const here = path.dirname(fileURLToPath(import.meta.url));
const LOCALES: readonly VoiceLocale[] = ['yue', 'zh', 'ja', 'en'];
const XIAOYI = 'zh-CN-XiaoyiNeural';
const XIAOYI_ID = edgeChoiceId(XIAOYI);

interface Render {
  md5: string;
  bytes: number;
  durationMs: number;
  f0: number;
  spectrum: number[];
  env: number[];
}

const fixture = JSON.parse(
  fs.readFileSync(path.join(here, 'fixtures/voice-audio-fingerprints.json'), 'utf8'),
) as { renders: Record<string, Render> };

/** The audit's perceptual distance (same formula as voice-audio-fingerprints). */
function distance(a: Render, b: Render): number {
  if (a.md5 === b.md5) return 0;
  const spec = a.spectrum.reduce((sum, v, i) => sum + Math.abs(v - b.spectrum[i]), 0) / a.spectrum.length;
  const env = a.env.reduce((sum, v, i) => sum + Math.abs(v - b.env[i]), 0) / a.env.length;
  const f0 = Math.abs(Math.log2((a.f0 + 1) / (b.f0 + 1)));
  return spec + 2 * env + 0.5 * f0;
}

const DUPLICATE_DISTANCE = 0.12;

/** Every female button the Mandarin picker shows. */
function zhFemaleButtons() {
  return [...selectTtsButtons('zh'), ...selectRelayFemaleButtons('zh')];
}

function resolved(locale: VoiceLocale, edgeVoiceId: string): string {
  return resolveEdgeVoice({ lang: locale, gender: 'female', voiceId: edgeVoiceId }).name;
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

describe('Xiaoyi is the ONE Mandarin female button this adds', () => {
  it('seeds exactly one relay female, in Mandarin, on her own Edge id', () => {
    expect(RELAY_FEMALE_SEEDS).toHaveLength(1);
    expect(RELAY_FEMALE_SEEDS[0]).toMatchObject({ locale: 'zh', edgeVoiceId: XIAOYI });
    for (const locale of LOCALES) {
      const choices = relayFemaleChoicesFor(locale);
      if (locale === 'zh') expect(choices).toHaveLength(1);
      else expect(choices, locale).toEqual([]);
    }
    const choice = voiceChoiceById(XIAOYI_ID)!;
    expect(choice).toBeDefined();
    expect(choice.engine).toBe('edge');
    expect(choice.edgeVoiceId).toBe(XIAOYI);
    expect(choice.deliveryGender).toBe('female');
    expect(isShippingEdgeVoice(XIAOYI)).toBe(true);
    expect(isFemaleNeuralVoice(XIAOYI)).toBe(true);
  });

  it('the Mandarin female picker keeps Xiaoyi on her own id, after the two Google women', () => {
    const female = zhFemaleButtons();
    // The gTTS grid still has only its two real Google speakers…
    expect(selectTtsButtons('zh').filter((b) => b.deliveryGender === 'female')).toHaveLength(2);
    // …and the picker shows exactly one more: Xiaoyi.
    expect(female.map((b) => b.id)).toEqual([
      'gtts:zh-CN:f:mid',
      'gtts:zh-TW:f:mid',
      XIAOYI_ID,
    ]);
    const voices = new Set(female.map((b) => resolved('zh', b.edgeVoiceId)));
    expect(voices.size).toBe(3);
    expect([...voices].sort()).toEqual([
      'zh-CN-XiaoxiaoNeural',
      'zh-CN-XiaoyiNeural',
      'zh-TW-HsiaoChenNeural',
    ]);
    // The note above it counts every button the row renders, and since J-128
    // that includes the three library Mandarin women + the library male.
    expect(freeTierCeiling('zh')).toMatchObject({ female: 6, male: 4 });
  });

  it('is reachable by her own id and survives as the user pin', () => {
    const first = selectRelayFemaleButtons('zh')[0]!;
    expect(first.edgeVoiceId).toBe(XIAOYI);
    expect(first.n).toBe(3); // #1 #2 gTTS females, then Xiaoyi; males follow at #4.

    saveVoicePick('zh', XIAOYI_ID);
    expect(voicePickFor('zh', 'female')).toBe(XIAOYI_ID);
    expect(activeVoiceChoice('zh', 'female').id).toBe(XIAOYI_ID);
    expect(activeVoiceChoice('zh', 'female').edgeVoiceId).toBe(XIAOYI);
    // A male character must not inherit her, and her label never flips gender.
    expect(deliveryGenderForChoice('zh', XIAOYI_ID, 'male')).toBe('female');
    // The relay receives her own name, not a tier default.
    expect(resolved('zh', XIAOYI)).toBe(XIAOYI);
  });
});

describe('her speaker is not shared with another Mandarin female (rule 3)', () => {
  it('is neural-only: the Google MP3 tier is forbidden for her', () => {
    // Her gTTS handle is zh-CN, which Xiaoxiao's button owns. If the chain ever
    // served her over it, this would be Xiaoxiao with Xiaoyi's label.
    expect(voiceChoiceById(XIAOYI_ID)!.tl).toBe('zh-CN');
    expect(buttonCannotUseGtts('zh', XIAOYI_ID)).toBe(true);
    expect(freeVoiceHops('zh', { neuralOnly: true })).toEqual(['edge']);
    expect(freeVoiceHops('zh', { neuralOnly: true, edge: false })).toEqual([]);
    expect(deliveredButtonTier('zh', XIAOYI_ID, true)).toBe('edge');
    // Without the relay she has no honest tier at all — withheld, not borrowed.
    expect(deliveredButtonTier('zh', XIAOYI_ID, false)).toBe('withheld');
  });

  it('her rendered audio is far from both Google Mandarin women', () => {
    const xiaoyi = fixture.renders[`edge:${XIAOYI}`]!;
    // Audit evidence (own sentence): 21888 B / 3.648 s, relay HTTP 200.
    expect(xiaoyi.bytes).toBeGreaterThan(1000);
    for (const key of ['gtts:zh-CN', 'gtts:zh-TW'] as const) {
      const other = fixture.renders[key]!;
      expect(distance(xiaoyi, other), `Xiaoyi vs ${key}`).toBeGreaterThanOrEqual(DUPLICATE_DISTANCE);
      expect(xiaoyi.md5).not.toBe(other.md5);
    }
    // And she is not the other Mandarin female button's speaker, either.
    const names = zhFemaleButtons()
      .filter((b) => b.edgeVoiceId !== XIAOYI)
      .map((b) => resolved('zh', b.edgeVoiceId));
    expect(names).not.toContain(XIAOYI);
  });
});

describe('the J-128 library block: what the 2026-12-07 trim declined is offered now', () => {
  it('the three declined Mandarin women are library buttons, exactly once each', () => {
    // 2026-12-07 declined them to hold the row at 3F. Owner 2026-12-13 asked
    // for the library instead ("we found alot in our library"), so they are
    // offered — still ONE button per speaker, on their own neural id.
    for (const id of [
      'zh-TW-HsiaoYuNeural',
      'zh-CN-liaoning-XiaobeiNeural',
      'zh-CN-shaanxi-XiaoniNeural',
    ]) {
      expect(pickerEdgeVoiceIds('zh').has(id), id).toBe(true);
      expect(
        selectRelayLibraryButtons('zh').filter((b) => b.edgeVoiceId === id),
        id,
      ).toHaveLength(1);
      expect(
        zhFemaleButtons()
          .map((b) => b.edgeVoiceId)
          .filter((resolvedId) => resolvedId === id),
        id,
      ).toHaveLength(0); // never a second row for the same speaker
    }
    // Maisie is a real English library button now, still just one button.
    expect(selectRelayFemaleButtons('en')).toEqual([]);
    expect(pickerEdgeVoiceIds('en').has('en-GB-MaisieNeural')).toBe(true);
    expect(
      selectRelayLibraryButtons('en').filter((b) => b.edgeVoiceId === 'en-GB-MaisieNeural'),
    ).toHaveLength(1);
    // The same-person *Multilingual* variants stay non-shipping.
    for (const id of [
      'en-US-AndrewMultilingualNeural',
      'en-US-BrianMultilingualNeural',
      'en-US-AvaMultilingualNeural',
      'en-US-EmmaMultilingualNeural',
    ]) {
      expect(isShippingEdgeVoice(id), id).toBe(false);
    }
  });

  it('stops Prabhat: the relay rejects it, so it is not a shipping button', () => {
    // 2026-12-07 audit: HTTP 502 / `upstream closed 1006` on 4 attempts.
    // A button that cannot speak is worse than no button.
    expect(isShippingEdgeVoice('en-IN-PrabhatNeural')).toBe(false);
    const row = VOICE_CATALOG.find((v) => v.engine === 'edge' && v.id === 'en-IN-PrabhatNeural')!;
    expect(row).toBeDefined();
    expect(row.shipping).toBe(false);
    for (const locale of LOCALES) {
      const exposed = [
        ...selectTtsButtons(locale),
        ...selectRelayFemaleButtons(locale),
        ...selectRelayVoiceButtons(locale),
      ].some((b) => b.edgeVoiceId === 'en-IN-PrabhatNeural');
      expect(exposed, locale).toBe(false);
      expect(pickerEdgeVoiceIds(locale).has('en-IN-PrabhatNeural'), locale).toBe(false);
    }
    // Its catalogue row therefore offers no audition control either.
    const pick = ttsAppPickById('TTS-124')!;
    expect(pick.edgeVoiceId).toBe('en-IN-PrabhatNeural');
    expect(ttsAppPickHasAudition(pick, pickerEdgeVoiceIds('en'))).toBe(false);
  });
});

describe('both voice surfaces render the relay female row', () => {
  const picker = fs.readFileSync(path.resolve(here, '../components/VoicePicker.tsx'), 'utf8');
  const row = fs.readFileSync(path.resolve(here, '../components/TtsVoiceRow.tsx'), 'utf8');

  it('the Settings picker puts her in the female grid, not the male group', () => {
    expect(picker).toContain('selectRelayFemaleButtons');
    // She still sits with the female rows; the J-128 library block appends
    // after her (females first), never into the male group.
    expect(picker).toContain('...selectRelayFemaleButtons(locale), ...allLibraryRows.filter((b) => b.deliveryGender === \'female\')');
  });

  it('the select-board row appends her with the gated registry', () => {
    expect(row).toContain('selectRelayFemaleButtons');
    expect(row).toContain('selectRelayFemaleButtons(lang)');
  });

  it('the male-unavailable note cannot speak for her', () => {
    // The note's wording is male-specific; a disabled female row must not
    // trigger it.
    expect(row).toContain("b.deliveryGender === 'male' && b.unavailableReason");
  });
});
