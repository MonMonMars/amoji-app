/**
 * OWNER 2026-12-07 — "two female cantonese voice still sound the same, delete
 * one of them if they are the same. keep both if they are different"
 *
 * What the audit found:
 *   - On the NEURAL tier the two Cantonese female buttons are two different
 *     speakers: zh-HK-HiuMaanNeural vs zh-HK-HiuGaaiNeural. Through the live
 *     relay on 2026-12-07 they answered different bytes (14 112 vs 15 408) and
 *     different durations (2.352 s vs 2.568 s).
 *   - On the GOOGLE tier they are ONE woman: `tl=yue` and `tl=yue-HK` returned
 *     a byte-identical MP3 (37 056 B, md5 C2E4522BB0B8E96C0E5D4F492174383B).
 *     The female free chain and the picker preview used to start gTTS first,
 *     so the shared Google speaker always won — the duplicate he hears.
 *
 * So the honest fix is NOT to delete a real neural voice (Rule 13). It is to
 * make the second button genuinely distinguishable: `buttonCannotUseGtts`
 * refuses the shared MP3 speaker for HiuGaai (Edge only, fail closed), in the
 * picker preview, the select-board greeting and the chat chain. This file pins
 * that decision and the pairwise-distinctness guard for every language with
 * more than one female button.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  edgeProsodyForTier,
  edgeVoiceIdForTier,
  ssmlLangForEdgeId,
  type VoiceLocale,
} from '../lib/voice-catalog';
import {
  buttonCannotUseGtts,
  gttsSpeakerIsShared,
  gttsSpeakerKey,
  selectTtsButtons,
} from '../lib/tts-button-registry';
import { freeVoiceHops } from '../lib/tts-chain';
import { DEFAULT_TTS_PROXY, setTtsProxy } from '../lib/edge-tts';
import { resetVoiceExtras } from '../lib/voice-extras';
import { resetVoicePicks } from '../lib/voice-picks';

const here = path.dirname(fileURLToPath(import.meta.url));
const LOCALES: readonly VoiceLocale[] = ['yue', 'zh', 'ja', 'en'];
const YUE_FEMALE = ['gtts:yue:f:mid', 'gtts:yue-HK:f:mid'] as const;

interface AudibleIdentity {
  engine: 'edge' | 'gtts';
  /** BCP-47 language of the speaker that actually plays first. */
  lang: string;
  /** Speaker id: Edge short name, or the Google speaker key. */
  voice: string;
  rate: number;
  pitch: number;
}

/**
 * The speaker a button plays FIRST, using the same decision the app uses:
 * the neural tier when the button is neural-first, otherwise the Google MP3.
 */
function audibleIdentity(locale: VoiceLocale, id: string): AudibleIdentity {
  const button = selectTtsButtons(locale).find((b) => b.id === id);
  if (!button) throw new Error(`unknown button ${locale} ${id}`);
  if (buttonCannotUseGtts(locale, id)) {
    const prosody = edgeProsodyForTier(button.pitchTier);
    return {
      engine: 'edge',
      lang: ssmlLangForEdgeId(button.edgeVoiceId),
      voice: button.edgeVoiceId,
      rate: prosody.rate,
      pitch: prosody.pitch,
    };
  }
  const key = gttsSpeakerKey(button.tl);
  return { engine: 'gtts', lang: key, voice: key, rate: 1, pitch: 1 };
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

describe('the two Cantonese female buttons', () => {
  it('are two real neural speakers, not one id twice', () => {
    const female = selectTtsButtons('yue').filter((b) => b.deliveryGender === 'female');
    expect(female).toHaveLength(2);
    expect(female.map((b) => b.edgeVoiceId).sort()).toEqual([
      'zh-HK-HiuGaaiNeural',
      'zh-HK-HiuMaanNeural',
    ]);
  });

  it('share ONE Google speaker — the duplication the owner heard', () => {
    // If this ever stops being true (gTTS splits the two codes), the
    // neural-first rule can be removed; until then it is the proof.
    expect(gttsSpeakerKey('yue')).toBe(gttsSpeakerKey('yue-HK'));
    expect(gttsSpeakerIsShared('yue', 'yue')).toBe(true);
    expect(gttsSpeakerIsShared('yue', 'yue-HK')).toBe(true);
    // Other languages do not collapse, so they keep the gTTS-first default.
    for (const locale of ['zh', 'ja', 'en'] as const) {
      for (const button of selectTtsButtons(locale)) {
        expect(gttsSpeakerIsShared(locale, button.tl), `${locale} ${button.tl}`).toBe(false);
      }
    }
  });

  it('sends only the non-default Cantonese woman to the neural tier first', () => {
    // HiuMaan OWNS the Google `yue` speaker; her gTTS line is honest.
    expect(buttonCannotUseGtts('yue', 'gtts:yue:f:mid')).toBe(false);
    // HiuGaai exists only on Edge, so the shared MP3 is forbidden for her.
    expect(buttonCannotUseGtts('yue', 'gtts:yue-HK:f:mid')).toBe(true);
    // Nothing else is neural-only.
    for (const locale of ['zh', 'ja', 'en'] as const) {
      for (const button of selectTtsButtons(locale)) {
        expect(buttonCannotUseGtts(locale, button.id), `${locale} ${button.id}`).toBe(false);
      }
    }
  });

  it('puts Edge alone for HiuGaai and gTTS first for HiuMaan', () => {
    // Fail closed: no gTTS and no shared device voice behind HiuGaai.
    expect(freeVoiceHops('yue', { neuralOnly: true })).toEqual(['edge']);
    expect(freeVoiceHops('yue', {})[0]).toBe('gtts');
  });

  it('does not start the gTTS preview for the neural-only button', () => {
    // Source guard: the picker preview must not race the shared Google MP3
    // against the neural voice for HiuGaai — and, since 2026-12-08, must not
    // race it against HiuMaan's neural id either (`neuralFirst`).
    const voice = fs.readFileSync(path.join(here, '../lib/voice.ts'), 'utf8');
    expect(voice).toContain('buttonCannotUseGtts');
    expect(voice).toContain('relayMale || neuralOnly || neuralFirst ? Promise.resolve()');
    expect(voice).toContain('neuralOnly: neuralOnlyChoice');
    expect(voice).toContain('preferEdge: neuralFirstChoice');
  });
});

describe('every language with >1 female button is pairwise distinct', () => {
  it('has different audible identities (engine + lang/voice + rate + pitch)', () => {
    for (const locale of LOCALES) {
      const female = selectTtsButtons(locale).filter((b) => b.deliveryGender === 'female');
      if (female.length < 2) continue;
      const rows = female.map((b) => ({
        id: b.id,
        identity: audibleIdentity(locale, b.id),
      }));
      const keys = rows.map(({ identity }) => JSON.stringify(identity));
      expect(
        new Set(keys).size,
        `${locale}: ${rows
          .map(({ id, identity }) => `${id} -> ${JSON.stringify(identity)}`)
          .join('; ')}`,
      ).toBe(keys.length);
    }
  });

  it('keeps the Cantonese pair distinct in both directions', () => {
    const a = audibleIdentity('yue', YUE_FEMALE[0]);
    const b = audibleIdentity('yue', YUE_FEMALE[1]);
    expect(a).not.toEqual(b);
    expect(a.engine).toBe('gtts');
    expect(b.engine).toBe('edge');
    expect(b.voice).toBe('zh-HK-HiuGaaiNeural');
    expect(b.lang).toBe('zh-HK');
    // ...and the neural ids themselves are different speakers.
    expect(edgeVoiceIdForTier('yue', 'female', 'mid')).toBe('zh-HK-HiuMaanNeural');
    expect(b.voice).not.toBe(edgeVoiceIdForTier('yue', 'female', 'mid'));
  });
});
