/**
 * OWNER 2026-12-07 (third report) — "same request, if the voice is the same,
 * please delete the duplicated voice button, now seems many voice are the same"
 *
 * Bible rule 3 is about SOUND, not configuration: two buttons with different
 * ids that render to the same MP3 are duplicates. This suite is the permanent
 * audio-level guard. It loads the committed fingerprint fixture (rendered
 * 2026-12-07 through the real relay and the real Google MP3 tier, so CI needs
 * no network) and asserts that every enabled button, per language and gender,
 * is pairwise distinct — plus that the chain refuses to serve a button from a
 * speaker another button already owns.
 *
 * The duplicate that was found: `tl=yue` and `tl=yue-HK` are ONE Google MP3
 * (byte-identical, md5 6F1533878530C921584B8C55F7D301A6). Two Cantonese female
 * buttons, one woman. The speakers are genuinely different on the neural tier
 * (spectral distance 0.389, md5 and duration both differ), so the fix is not to
 * delete a real voice: it is to stop delivering the second button through the
 * shared MP3 speaker. Deleting a button whose render is distinct would be the
 * exact mistake that produced this third report in reverse.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_TTS_PROXY, setTtsProxy } from '../lib/edge-tts';
import { resetVoiceExtras } from '../lib/voice-extras';
import { resetVoicePicks } from '../lib/voice-picks';
import type { VoiceLocale } from '../lib/voice-catalog';
import {
  TTS_BUTTON_REGISTRY,
  buttonCannotUseGtts,
  deliveredButtonTier,
  distinctHostedButtons,
  gttsSpeakerKey,
  gttsSpeakerOwnerId,
  selectRelayFemaleButtons,
  selectRelayLibraryButtons,
  selectRelayVoiceButtons,
  selectTtsButtons,
  type RelayVoiceButton,
  type TtsButtonVoice,
} from '../lib/tts-button-registry';
import { freeVoiceHops } from '../lib/tts-chain';

const here = path.dirname(fileURLToPath(import.meta.url));
const LOCALES: readonly VoiceLocale[] = ['yue', 'zh', 'ja', 'en'];
/** Cluster threshold used by the audit: below this, two renders are one voice. */
const DUPLICATE_DISTANCE = 0.12;

interface Render {
  md5: string;
  bytes: number;
  durationMs: number;
  f0: number;
  spectrum: number[];
  env: number[];
}

interface Fixture {
  probe: Record<VoiceLocale, string>;
  renders: Record<string, Render>;
  renderedAt: string;
}

const fixture = JSON.parse(
  fs.readFileSync(path.join(here, 'fixtures/voice-audio-fingerprints.json'), 'utf8'),
) as Fixture;

/**
 * The audit's perceptual distance: mean spectral-band L1 + 2× mean envelope
 * L1 + ½ |log₂(f0 ratio)|. It clustered 65 real renders and found exactly one
 * duplicate pair, so the numbers it produces are the ones we hold ourselves to.
 */
function distance(a: Render, b: Render): number {
  if (a.md5 === b.md5) return 0;
  const spec = a.spectrum.reduce((sum, v, i) => sum + Math.abs(v - b.spectrum[i]), 0) / a.spectrum.length;
  const env = a.env.reduce((sum, v, i) => sum + Math.abs(v - b.env[i]), 0) / a.env.length;
  const f0 = Math.abs(Math.log2((a.f0 + 1) / (b.f0 + 1)));
  return spec + 2 * env + 0.5 * f0;
}

type Button = TtsButtonVoice | RelayVoiceButton;

function buttonsFor(locale: VoiceLocale): Button[] {
  return [
    ...selectTtsButtons(locale),
    ...selectRelayFemaleButtons(locale),
    ...selectRelayVoiceButtons(locale),
    // J-128: every new library speaker must be a different SOUND, not just a
    // different id. The fixture already has a render for each of them.
    ...selectRelayLibraryButtons(locale),
  ];
}

/** Fixture key for the speaker that actually delivers this button. */
function renderKey(locale: VoiceLocale, button: Button, relayHealthy = true): string | null {
  const tier = deliveredButtonTier(locale, button.id, relayHealthy);
  if (tier === 'withheld') return null;
  if (tier === 'edge') return `edge:${button.edgeVoiceId}`;
  if (!('tl' in button)) return null;
  return `gtts:${gttsSpeakerKey(button.tl)}`;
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

describe('the committed fingerprint fixture', () => {
  it('was rendered through the real tiers, one probe per language', () => {
    expect(fixture.renderedAt).toBe('2026-12-07');
    expect(Object.keys(fixture.probe).sort()).toEqual(['en', 'ja', 'yue', 'zh']);
    for (const [locale, probe] of Object.entries(fixture.probe)) {
      expect(probe.length, `${locale} probe must be a real sentence`).toBeGreaterThan(3);
    }
    // The renders the guard depends on all exist and carry a real signature.
    expect(Object.keys(fixture.renders).length).toBeGreaterThanOrEqual(60);
    for (const [key, render] of Object.entries(fixture.renders)) {
      expect(render.md5, key).toMatch(/^[0-9A-F]{32}$/);
      expect(render.bytes, key).toBeGreaterThan(1000);
      expect(render.durationMs, key).toBeGreaterThan(300);
      expect(render.f0, key).toBeGreaterThan(50);
      expect(render.spectrum, key).toHaveLength(20);
      expect(render.env, key).toHaveLength(32);
    }
  });

  it('still records the one duplicate pair the owner heard, as evidence', () => {
    const a = fixture.renders['gtts:yue'];
    const b = fixture.renders['gtts:yue-HK'];
    expect(a.md5).toBe(b.md5);
    expect(distance(a, b)).toBe(0);
  });
});

describe('every enabled button is a different sound (relay healthy)', () => {
  it('resolves each button to a recorded render', () => {
    for (const locale of LOCALES) {
      for (const button of buttonsFor(locale)) {
        const key = renderKey(locale, button);
        expect(key, `${locale} ${button.id} has no render key`).toBeTruthy();
        expect(fixture.renders[key!], `${locale} ${button.id} -> ${key} missing`).toBeTruthy();
      }
    }
  });

  it('is pairwise distinct per language and gender', () => {
    for (const locale of LOCALES) {
      for (const gender of ['female', 'male'] as const) {
        const rows = buttonsFor(locale)
          .filter((b) => b.deliveryGender === gender && renderKey(locale, b))
          .map((b) => ({ id: b.id, key: renderKey(locale, b)!, render: fixture.renders[renderKey(locale, b)!] }));
        for (let i = 0; i < rows.length; i += 1) {
          for (let j = i + 1; j < rows.length; j += 1) {
            const d = distance(rows[i].render, rows[j].render);
            expect(
              d,
              `${locale}/${gender}: ${rows[i].id} (${rows[i].key}) vs ${rows[j].id} (${rows[j].key}) are one voice`,
            ).toBeGreaterThanOrEqual(DUPLICATE_DISTANCE);
            expect(rows[i].render.md5, `${locale}/${gender}: identical bytes`).not.toBe(rows[j].render.md5);
          }
        }
      }
    }
  });

  it('keeps both Cantonese women, and they are 0.389 apart', () => {
    const female = selectTtsButtons('yue').filter((b) => b.deliveryGender === 'female');
    expect(female.map((b) => b.id)).toEqual(['gtts:yue:f:mid', 'gtts:yue-HK:f:mid']);
    // #1 is delivered by the Google MP3 she owns; #2 by her own neural id.
    expect(renderKey('yue', female[0])).toBe('gtts:yue');
    expect(renderKey('yue', female[1])).toBe('edge:zh-HK-HiuGaaiNeural');
    expect(distance(fixture.renders['gtts:yue'], fixture.renders['edge:zh-HK-HiuGaaiNeural']))
      .toBeGreaterThan(3 * DUPLICATE_DISTANCE);
  });
});

describe('rule 3 in the chain: no second button may borrow a speaker', () => {
  it('marks only the non-owner of a shared Google speaker as gTTS-prohibited', () => {
    for (const locale of LOCALES) {
      for (const button of selectTtsButtons(locale)) {
        const owner = gttsSpeakerOwnerId(locale, button.tl);
        const prohibited = buttonCannotUseGtts(locale, button.id);
        expect(owner, `${locale} ${button.id}`).toBeTruthy();
        expect(prohibited, `${locale} ${button.id}`).toBe(owner !== button.id);
      }
    }
    expect(buttonCannotUseGtts('yue', 'gtts:yue:f:mid')).toBe(false);
    expect(buttonCannotUseGtts('yue', 'gtts:yue-HK:f:mid')).toBe(true);
  });

  it('never delivers a non-owner through the shared gTTS speaker', () => {
    for (const locale of LOCALES) {
      for (const button of buttonsFor(locale)) {
        if (!buttonCannotUseGtts(locale, button.id)) continue;
        expect(deliveredButtonTier(locale, button.id, true), `${locale} ${button.id}`).toBe('edge');
        expect(deliveredButtonTier(locale, button.id, false), `${locale} ${button.id}`).toBe('withheld');
      }
    }
  });

  it('withholds the duplicate instead of relabelling it when the relay is down', () => {
    expect(distinctHostedButtons('yue', true).map((b) => b.id)).toEqual([
      'gtts:yue:f:mid',
      'gtts:yue-HK:f:mid',
    ]);
    expect(distinctHostedButtons('yue', false).map((b) => b.id)).toEqual(['gtts:yue:f:mid']);
    // Other languages do not collapse, so nothing is withheld there.
    for (const locale of ['zh', 'ja', 'en'] as const) {
      expect(distinctHostedButtons(locale, false)).toHaveLength(selectTtsButtons(locale).length);
    }
  });

  it('gives a neural-only button Edge as its single hop, with no fail-open tier', () => {
    expect(freeVoiceHops('yue', { neuralOnly: true })).toEqual(['edge']);
    expect(freeVoiceHops('yue', { neuralOnly: true, edge: false })).toEqual([]);
    // Nothing else changed: the owner of the Google speaker still uses gTTS first.
    expect(freeVoiceHops('yue', {})[0]).toBe('gtts');
  });

  it('does not start the gTTS tier for it in greet, preview or chat', () => {
    const voice = fs.readFileSync(path.join(here, '../lib/voice.ts'), 'utf8');
    expect(voice).toContain('buttonCannotUseGtts');
    // The greeting (select board) and the preview both gate the MP3 start.
    // `neuralFirst` (2026-12-08) also keeps the shared-speaker pair from
    // racing the Google woman against their two real neural ids.
    expect(voice.match(/if \(!relayMale && !neuralOnly && !neuralFirst\) void speakGtts/g)?.length).toBe(1);
    expect(voice).toContain('relayMale || neuralOnly || neuralFirst ? Promise.resolve()');
    // And the chat chain asks for the neural-first order for the shared pair
    // (Edge leads) and for the neural-only order for HiuGaai.
    expect(voice.match(/neuralOnly: neuralOnlyChoice/g)?.length).toBe(2);
    expect(voice.match(/preferEdge: neuralFirstChoice/g)?.length).toBe(2);
    expect(voice).not.toContain('preferEdge: preferNeuralFirst');
    // No tier may "salvage" a neural-only button with gTTS. The greeting and
    // preview device hops now allow the device voice ONLY through the
    // Cantonese prosody floor (checked below); every other choice still fails
    // closed, and no `if (neuralOnly) {` remains unconditional in them.
    expect(voice.match(/if \(neuralOnly\) \{/g)?.length).toBe(2);
    expect(voice).toContain('if (neuralOnly && !synthProsodyForChoice');
    expect(voice).toContain('synthProsodyForChoice(locale, choiceId)');
  });
});

describe('button counts, frozen (before -> after: unchanged, nothing deleted)', () => {
  it('matches the audited per-language/gender inventory', () => {
    const counts: Record<VoiceLocale, { female: number; male: number }> = {
      yue: { female: 2, male: 1 },
      // 3F from 2026-12-07: two Google women + Xiaoyi on her own relay id.
      zh: { female: 3, male: 3 },
      ja: { female: 1, male: 1 },
      en: { female: 3, male: 3 },
    };
    for (const locale of LOCALES) {
      const female = [
        ...TTS_BUTTON_REGISTRY.filter((b) => b.locale === locale && b.deliveryGender === 'female'),
        ...selectRelayFemaleButtons(locale),
      ];
      const male = selectRelayVoiceButtons(locale);
      expect(female).toHaveLength(counts[locale].female);
      expect(male).toHaveLength(counts[locale].male);
      // Every surviving id is still here — the duplicate SOUND was removed, not
      // a real speaker. `gtts:yue-HK:f:mid` is HiuGaai, a different neural woman.
    }
    // The gTTS grid itself is unchanged at eight Google speakers; the relay
    // vocabulary is eight men + the ONE female seed (Xiaoyi).
    expect(TTS_BUTTON_REGISTRY).toHaveLength(8);
    expect(LOCALES.reduce((n, l) => n + selectRelayVoiceButtons(l).length, 0)).toBe(8);
    expect(LOCALES.reduce((n, l) => n + selectRelayFemaleButtons(l).length, 0)).toBe(1);
  });

  it('does not let a future agent re-add a duplicate by widening the catalogue', () => {
    // Every hosted button in a language must OWN its Google speaker or be
    // explicitly neural-only; there is no third state where it shares silently.
    for (const locale of LOCALES) {
      for (const button of selectTtsButtons(locale)) {
        const owner = gttsSpeakerOwnerId(locale, button.tl);
        expect(owner === button.id || buttonCannotUseGtts(locale, button.id), `${locale} ${button.id}`).toBe(true);
      }
    }
  });
});
