/**
 * The voice row must be honest: a button exists only when that engine can
 * actually produce a different sound on this device.
 *
 * Background: the browser voice row used to render 58 Edge neural buttons.
 * The Edge read-aloud endpoint refuses this app's client token (403 with it,
 * 401 without — verified from Node), so every tap fell through to the Google
 * Translate MP3 tier, which selects a speaker with `tl` and has no voice-id
 * parameter at all. Fifty-eight buttons, one sound. That is the report.
 */
import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  edgeSampleText,
  edgeVoiceId,
  isFemaleNeuralVoice,
  isMaleNeuralVoice,
  isShippingEdgeVoice,
} from '../lib/voice-catalog';
import { resetVoicePicks, saveVoicePick, voicePickFor, activeVoiceChoice, loadVoicePicks } from '../lib/voice-picks';
import { resetVoiceExtras } from '../lib/voice-extras';
import { buildEdgeSsml, DEFAULT_TTS_PROXY, setTtsProxy } from '../lib/edge-tts';
import {
  distinctHostedButtons,
  selectRelayVoiceButtons,
  selectTtsButtons,
  isSingleVoiceLocale,
  TIER_A_COUNTS,
} from '../lib/tts-button-registry';
import { planRenderedRow } from '../lib/voice-synth-plan';
import { WINDOWS_VOICES } from './fixtures/os-voice-fixtures';
import {
  ENGINE_VERDICTS,
  VOICE_CHOICES,
  addVoiceOption,
  deliveryGenderForChoice,
  distinctVoiceCount,
  engineIsOffered,
  engineStatus,
  hiddenEngines,
  preferredVoiceChoiceForGender,
  tlForChoice,
  voiceAddRemaining,
  voiceChoicesFor,
} from '../lib/voice-capability';

const here = path.dirname(fileURLToPath(import.meta.url));
const row = fs.readFileSync(path.resolve(here, '../components/TtsVoiceRow.tsx'), 'utf8');
const picker = fs.readFileSync(path.resolve(here, '../components/VoicePicker.tsx'), 'utf8');

afterEach(() => {
  resetVoicePicks();
  resetVoiceExtras();
  setTtsProxy(DEFAULT_TTS_PROXY);
  delete (globalThis as { localStorage?: Storage }).localStorage;
});

/** Minimal localStorage for a test that must start from a stored payload. */
function withStorage(seed: Record<string, string>): void {
  const g = globalThis as { localStorage?: Storage };
  const map = new Map(Object.entries(seed));
  g.localStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
    clear: () => map.clear(),
    key: (i: number) => [...map.keys()][i] ?? null,
    get length() { return map.size; },
  } as unknown as Storage;
}

describe('engine audit', () => {
  it('classifies every engine the catalog mentions', () => {
    const catalogEngines = new Set(
      [
        'edge', 'speech', 'kokoro', 'piper', 'melotts', 'bark', 'canto-nano',
        'silencio2', 'chatterbox-turbo', 'vui-nano', 'lure-tts',
      ],
    );
    for (const engine of catalogEngines) {
      expect(engineStatus(engine), engine).not.toBeNull();
    }
    // Held/refused engines stay out of the selectable set.
    for (const held of ['cosyvoice', 'voxcpm2', 'qwen3-tts', 'coqui', 'fish-speech', 'f5-tts']) {
      expect(engineIsOffered(held)).toBe(false);
    }
  });

  it('records Edge as dead and Google Translate as the only working engine', () => {
    expect(engineStatus('edge')).toBe('dead');
    expect(engineStatus('gtts')).toBe('works');
    const working = ENGINE_VERDICTS.filter((v) => v.status === 'works').map((v) => v.engine);
    expect(working).toEqual(['gtts']);
  });

  it('keeps the iOS-muted and key-gated engines out of the free button set', () => {
    // speechSynthesis is muted by the iOS silent switch; OpenAI needs a key.
    // Neither may masquerade as a free pickable button.
    expect(engineStatus('speech')).toBe('browser');
    expect(engineStatus('openai')).toBe('gated');
    expect(engineIsOffered('speech')).toBe(false);
    expect(engineIsOffered('openai')).toBe(false);
  });

  it('marks the unbundled models as not-bundled rather than pretending', () => {
    for (const engine of ['kokoro', 'piper', 'melotts', 'bark', 'canto-nano', 'silencio2', 'chatterbox-turbo', 'vui-nano', 'lure-tts']) {
      expect(engineStatus(engine), engine).toBe('not-bundled');
    }
    expect(hiddenEngines().every((v) => v.status !== 'works')).toBe(true);
  });

  it('gives every verdict a real evidence string', () => {
    for (const verdict of ENGINE_VERDICTS) {
      expect(verdict.evidence.trim().length, verdict.engine).toBeGreaterThan(20);
    }
  });
});

describe('one button per genuinely different voice', () => {
  it('offers distinct speakers only — three per gender per language, no clones', () => {
    // 58 Edge short names all collapsed to one voice; the old fix then made
    // female/male × deep/mid/bright clones of the SAME female MP3. The owner
    // then asked for a trim (2026-12-01) and no repeated voice: one button per
    // real speaker, capped at three per gender. 2026-12-02 restored the second
    // Cantonese Edge female (HiuGaai), so the female grid is
    // yue 2 + zh 2 + ja 1 + en 3 = 8. Japanese keeps ONE: the pool refuses
    // Aoi/Mayu with 1007 "Unsupported voice".
    expect(selectTtsButtons()).toHaveLength(8);
    expect(selectTtsButtons('yue')).toHaveLength(2);
    expect(selectTtsButtons('zh')).toHaveLength(2);
    expect(selectTtsButtons('ja')).toHaveLength(1);
    expect(selectTtsButtons('en')).toHaveLength(3);
  });

  it('keeps every button on the truthful female source and the natural tier', () => {
    for (const locale of ['yue', 'zh', 'ja', 'en'] as const) {
      const buttons = selectTtsButtons(locale);
      expect(buttons.every((b) => b.deliveryGender === 'female'), locale).toBe(true);
      expect(buttons.every((b) => b.pitchTier === 'mid'), locale).toBe(true);
    }
  });

  it('marks single-speaker langs (ja) vs multi-speaker (zh/en/yue)', () => {
    expect(distinctVoiceCount('yue')).toBe(2);
    expect(distinctVoiceCount('ja')).toBe(1);
    // zh has TWO, not three: zh-HK is the zh-CN MP3 (measured 2026-12-01), so
    // the only genuinely distinct Mandarin gTTS females are zh-CN and zh-TW.
    expect(distinctVoiceCount('zh')).toBe(2);
    expect(distinctVoiceCount('en')).toBe(3);
    // yue ships two Google codes (yue, yue-HK), so it is no longer a
    // single-code locale — the two Edge speakers differ even though the gTTS
    // fallback is one woman. Japanese keeps one code and one reachable Edge
    // speaker (Aoi/Mayu 502 "Unsupported voice").
    expect(isSingleVoiceLocale('ja')).toBe(true);
    expect(isSingleVoiceLocale('yue')).toBe(false);
    expect(isSingleVoiceLocale('zh')).toBe(false);
    expect(isSingleVoiceLocale('en')).toBe(false);
  });

  it('never produces duplicate choice ids', () => {
    for (const locale of ['yue', 'zh', 'ja', 'en'] as const) {
      const ids = selectTtsButtons(locale).map((b) => b.id);
      expect(new Set(ids).size, locale).toBe(ids.length);
    }
  });

  it('numbers buttons 1..n inside each language', () => {
    for (const locale of ['yue', 'zh', 'ja', 'en'] as const) {
      expect(selectTtsButtons(locale).map((b) => b.n)).toEqual(
        selectTtsButtons(locale).map((_, i) => i + 1),
      );
    }
  });

  it('agrees with TIER_A_COUNTS', () => {
    expect(TIER_A_COUNTS).toEqual({ yue: 2, zh: 2, ja: 1, en: 3 });
  });

  it('labels each button with its actual source gender and natural tier', () => {
    for (const button of selectTtsButtons()) {
      expect(button.deliveryGender).toBe('female');
      expect(button.pitchTier).toBe('mid');
    }
  });

  it('Add cannot push a language past the three-per-gender ceiling', () => {
    // Every language is already at its catalogue ceiling (yue female is 2 of
    // 3, but the pool has no third Cantonese female), so Add is inert and
    // hidden. It must never be the path that grows the row back to nine.
    for (const locale of ['yue', 'zh', 'ja', 'en'] as const) {
      expect(voiceAddRemaining(locale), locale).toBe(0);
      expect(addVoiceOption(locale), locale).toBeNull();
    }
    expect(selectTtsButtons('en')).toHaveLength(3);
  });
});

describe('a duplicate button is deleted, never annotated', () => {
  it('drops the repeated English female buttons on a one-voice device', () => {
    // Windows 11 reports ONE English female system voice (Zira). The row used
    // to keep US/UK/AU and mark two of them "≈ same system voice"; the owner
    // chose deletion, so only #1 survives.
    setTtsProxy(DEFAULT_TTS_PROXY);
    const plan = planRenderedRow({
      locale: 'en',
      relayAvailable: false,
      hosted: distinctHostedButtons('en', false),
      male: selectRelayVoiceButtons('en'),
      voices: WINDOWS_VOICES,
      platform: 'windows',
    });
    const female = selectTtsButtons('en').map((b) => b.id);
    expect(plan.kept.filter((id) => female.includes(id))).toEqual([female[0]]);
    expect(plan.omitted).toEqual(expect.arrayContaining([female[1], female[2]]));
    // Absent, not annotated.
    expect(plan.labelled).toEqual([]);
  });

  it('keeps one female and one male button per language after the trim', () => {
    setTtsProxy(DEFAULT_TTS_PROXY);
    for (const locale of ['yue', 'zh', 'ja', 'en'] as const) {
      const plan = planRenderedRow({
        locale,
        relayAvailable: false,
        hosted: distinctHostedButtons(locale, false),
        male: selectRelayVoiceButtons(locale),
        voices: WINDOWS_VOICES,
        platform: 'windows',
      });
      const kept = new Set(plan.kept);
      const female = selectTtsButtons(locale).map((b) => b.id).filter((id) => kept.has(id));
      const male = selectRelayVoiceButtons(locale).map((b) => b.id).filter((id) => kept.has(id));
      expect(female.length, `${locale} female`).toBeGreaterThanOrEqual(1);
      expect(male.length, `${locale} male`).toBeGreaterThanOrEqual(1);
    }
  });

  it('the row trims through the omission planner and never labels', () => {
    expect(row).toContain('planRenderedRow');
    expect(row).toContain('deviceVoices');
    expect(row).toContain('!omitted.has(button.id)');
    // The ≈ note lives only in Settings, and only for a transient shrink.
    expect(row).not.toContain('voiceDeviceShared');
  });
});

describe('voice row and picker are capability-gated', () => {
  it('the row builds its buttons from the gated registry, not Edge names', () => {
    // The row goes through the same gated registry, then withholds a hosted
    // button whose Google `tl` speaker is already on the row (no relay).
    expect(row).toContain('distinctHostedButtons');
    expect(row).toContain('distinctHostedButtons(lang, relayUp)');
    expect(row).not.toContain('EDGE_VOICE_BUTTONS');
    expect(row).not.toContain('genderFemale');
    expect(row).not.toContain('genderMale');
  });

  it('the row explains a short row as a free-tier limit, not a bug', () => {
    // yue is 2F/1M and ja is 1F/1M in the free pool, so the row says by how
    // much the tier falls short instead of offering a duplicate speaker.
    expect(row).toContain('freeTierCeiling');
    expect(row).toContain('showsFreeTierLimitNote');
    expect(row).toContain("t(lang, 'voiceFreeTierLimit'");
    expect(row).toContain('tts-voice-limit-note');
    expect(row).not.toContain('isSingleVoiceLocale');
  });

  it('the settings picker lists only offered voices and names the dead engines', () => {
    expect(picker).toContain('selectTtsButtons(locale)');
    expect(picker).not.toContain('EDGE_VOICE_BUTTONS');
    expect(picker).toContain("t(lang, 'voiceEnginesUnavailable')");
    expect(picker).toContain('showsFreeTierLimitNote');
  });

  it('a button previews the exact speaker it stands for', () => {
    // The rail delegates the pin+audition pair to the one shared helper, which
    // the Mandarin branch also imports (lib/voice-rail.ts).
    expect(row).toContain('selectAndAuditionVoice(characterId, button.locale, button.id)');
    expect(picker).toContain('previewVoiceChoice(button.locale, button.id)');
  });

  it('preview/greeting no longer claim to address an Edge short name', () => {
    const voice = fs.readFileSync(path.resolve(here, '../lib/voice.ts'), 'utf8');
    expect(voice).toContain('export function previewVoiceChoice');
    expect(voice).not.toContain('export function previewEdgeVoice');
    // The greeting passes the chosen region through to the live tier.
    const greetStart = voice.indexOf('export function playVoiceGreeting');
    const greetEnd = voice.indexOf('export function previewLibraryContent', greetStart) > 0
      ? voice.indexOf('export function previewLibraryContent', greetStart)
      : voice.indexOf('export function previewLibraryClip', greetStart);
    const greet = voice.slice(greetStart, greetEnd);
    expect(greet).toContain('tlForChoice(lang, lineChoice)');
    expect(greet).toContain('tl,');
  });
});

describe('pin storage names a real voice', () => {
  it('pins a choice id and returns it for that language', () => {
    expect(voicePickFor('en')).toBeNull();
    saveVoicePick('en', 'gtts:en-GB:f:mid');
    expect(voicePickFor('en')).toBe('gtts:en-GB:f:mid');
    expect(activeVoiceChoice('en').tl).toBe('en-GB');
    expect(activeVoiceChoice('en').pitchTier).toBe('mid');
  });

  it('refuses an id that belongs to another language', () => {
    saveVoicePick('ja', 'gtts:en-GB:f:mid');
    expect(voicePickFor('ja')).toBeNull();
    expect(activeVoiceChoice('ja').tl).toBe('ja');
  });

  it('migrates legacy pins without gender or pitch suffix to the female source', () => {
    saveVoicePick('en', 'gtts:en-US');
    expect(voicePickFor('en')).toBe('gtts:en-US:f:mid');
    saveVoicePick('yue', 'gtts:yue');
    expect(voicePickFor('yue')).toBe('gtts:yue:f:mid');
    // A legacy "male" id was the same female speaker — resolve truthfully.
    saveVoicePick('en', 'gtts:en-GB:m');
    expect(voicePickFor('en')).toBe('gtts:en-GB:f:mid');
    saveVoicePick('en', 'gtts:en-GB:m:bright');
    expect(voicePickFor('en')).toBe('gtts:en-GB:f:mid');
  });

  it('migrates legacy Taiwan gTTS pins to Taiwan Mandarin female mid', () => {
    saveVoicePick('zh', 'gtts:zh-TW');
    expect(voicePickFor('zh')).toBe('gtts:zh-TW:f:mid');
    expect(activeVoiceChoice('zh').tl).toBe('zh-TW');
  });

  it('refuses an id that no longer exists', () => {
    saveVoicePick('en', 'en-US-AriaNeural');
    expect(voicePickFor('en')).toBeNull();
    expect(activeVoiceChoice('en').tl).toBe('en-US');
  });

  it('falls back to a speaker from the SAME language, never another one', () => {
    for (const locale of ['yue', 'zh', 'ja', 'en'] as const) {
      const choice = activeVoiceChoice(locale);
      expect(choice.locale).toBe(locale);
      expect(tlForChoice(locale, null)).toBe(choice.tl);
    }
  });

  it('pinned delivery reports the source gender; unpinned falls back to the companion', () => {
    for (const locale of ['yue', 'zh', 'ja', 'en'] as const) {
      expect(deliveryGenderForChoice(locale, null, 'male')).toBe('male');
      expect(deliveryGenderForChoice(locale, null, 'female')).toBe('female');
      // There is no male gTTS source, so this resolver keeps the female
      // speaker rather than a falsely-labelled / pitch-shifted "male".
      expect(preferredVoiceChoiceForGender(locale, 'male').deliveryGender).toBe('female');
      expect(preferredVoiceChoiceForGender(locale, 'female').deliveryGender).toBe('female');
      // The picker-level default is gender-aware: a male companion is shown
      // the male relay voice, never the female Google speaker (owner
      // 2026-11-26: "default use male or female based on the gender").
      expect(activeVoiceChoice(locale, 'male').deliveryGender).toBe('male');
      expect(activeVoiceChoice(locale, 'female').deliveryGender).toBe('female');
      expect(tlForChoice(locale, preferredVoiceChoiceForGender(locale, 'male').id).length).toBeGreaterThan(1);
      expect(tlForChoice(locale, preferredVoiceChoiceForGender(locale, 'female').id).length).toBeGreaterThan(1);
    }
  });
});

describe('tl mapping', () => {
  it('maps each language to its default speaker', () => {
    expect(tlForChoice('yue', null)).toBe('yue');
    expect(tlForChoice('zh', null)).toBe('zh-CN');
    expect(tlForChoice('ja', null)).toBe('ja');
    expect(tlForChoice('en', null)).toBe('en-US');
  });

  it('honours a pinned choice for this language and ignores a foreign one', () => {
    expect(tlForChoice('en', 'gtts:en-AU:f:mid')).toBe('en-AU');
    expect(tlForChoice('en', 'gtts:zh-CN:m:mid')).toBe('en-US');
    expect(tlForChoice('zh', 'gtts:zh-CN:m:deep')).toBe('zh-CN');
  });

  it('drops a pin whose speaker was trimmed away and keeps a real default', () => {
    // en-IN (gTTS) was a real button before the 2026-12-01 trim, the Cantonese
    // male gTTS id never existed at all, and YunJhe / Prabhat are refused by
    // the free pool (502). A saved pin must degrade to the language default,
    // never to silence. (Since J-128 Yunxia and Sam ARE buttons, so their pins
    // are kept — the next test pins that.)
    const stored = {
      yue: { male: 'gtts:yue-HK:m:mid' },
      zh: { male: 'edge:zh-TW-YunJheNeural' },
      en: { female: 'gtts:en-IN:f:mid', male: 'edge:en-IN-PrabhatNeural' },
    };
    withStorage({ 'amoji.voiceChoices.v2': JSON.stringify(stored) });
    resetVoicePicks(true);
    for (const locale of ['yue', 'zh', 'en'] as const) {
      expect(voicePickFor(locale), locale).toBeNull();
      const fallback = activeVoiceChoice(locale);
      expect(fallback.locale).toBe(locale);
      expect(voiceChoicesFor(locale).map((c) => c.id), locale).toContain(fallback.id);
      expect(tlForChoice(locale, null), locale).toBe(fallback.tl);
    }
    // The dead ids are gone from the loaded map too, so a later save writes a
    // clean payload instead of reviving them.
    expect(loadVoicePicks()).toEqual({});
  });

  it('keeps a pin on a J-128 library speaker, even across a relay cooldown', () => {
    // Owner, 2026-12-13: "please try to use the voices in our library first".
    // A library speaker is a real id, so a pin on it must survive a cleared
    // relay or an Edge breaker cooldown instead of being silently dropped
    // (`lib/voice-picks.ts` pinTarget names the library seeds for exactly this).
    withStorage({
      'amoji.voiceChoices.v2': JSON.stringify({
        zh: { male: 'edge:zh-CN-YunxiaNeural' },
        en: { male: 'edge:en-HK-SamNeural', female: 'edge:en-GB-MaisieNeural' },
      }),
    });
    resetVoicePicks(true);
    expect(voicePickFor('zh', 'male')).toBe('edge:zh-CN-YunxiaNeural');
    expect(voicePickFor('en', 'male')).toBe('edge:en-HK-SamNeural');
    expect(voicePickFor('en', 'female')).toBe('edge:en-GB-MaisieNeural');
  });

  it('keeps a still-valid pin from the same payload', () => {
    withStorage({
      'amoji.voiceChoices.v2': JSON.stringify({
        en: { female: 'gtts:en-AU:f:mid', male: 'edge:en-GB-RyanNeural' },
        ja: { female: 'gtts:ja:f:mid' },
      }),
    });
    resetVoicePicks(true);
    expect(voicePickFor('en', 'female')).toBe('gtts:en-AU:f:mid');
    expect(voicePickFor('en', 'male')).toBe('edge:en-GB-RyanNeural');
    expect(voicePickFor('ja', 'female')).toBe('gtts:ja:f:mid');
    expect(activeVoiceChoice('en', 'male').deliveryGender).toBe('male');
  });

  it('uses real Google Translate codes', () => {
    for (const choice of VOICE_CHOICES) {
      // Google accepts both a bare language ('yue', 'ja') and a language-region
      // pair ('zh-TW', 'en-GB'); both are live and both select a speaker.
      expect(choice.tl).toMatch(/^[a-z]{2,3}(-[A-Z]{2})?$/);
      expect(voiceChoicesFor(choice.locale)).toContain(choice);
    }
  });
});

describe('Edge cast machinery still stands for the day Edge returns', () => {
  it('keeps gender-correct cast defaults', () => {
    expect(edgeVoiceId('yue', 'female')).toBe('zh-HK-HiuMaanNeural');
    expect(edgeVoiceId('zh', 'male')).toBe('zh-CN-YunjianNeural');
    expect(edgeVoiceId('ja', 'male')).toBe('ja-JP-KeitaNeural');
    expect(edgeVoiceId('en', 'female')).toBe('en-US-JennyNeural');
  });

  it('keeps the Cantonese neural ids distinct in SSML', () => {
    const male = buildEdgeSsml(edgeSampleText('yue'), {
      lang: 'yue', gender: 'female', voiceId: 'zh-HK-WanLungNeural',
    });
    const female = buildEdgeSsml(edgeSampleText('yue'), {
      lang: 'yue', gender: 'male', voiceId: 'zh-HK-HiuMaanNeural',
    });
    expect(male).toContain("voice name='zh-HK-WanLungNeural'");
    expect(female).toContain("voice name='zh-HK-HiuMaanNeural'");
    expect(isMaleNeuralVoice('zh-HK-WanLungNeural')).toBe(true);
    expect(isFemaleNeuralVoice('zh-HK-HiuMaanNeural')).toBe(true);
    expect(isShippingEdgeVoice('zh-HK-HiuMaanNeural')).toBe(true);
  });

  it('keeps the per-language sample lines the preview speaks', () => {
    expect(edgeSampleText('yue')).toBe('Hello，今日天氣幾好。我係你嘅語音助手。');
    expect(edgeSampleText('zh')).toBe('Hello，今天天氣不錯。我是你的語音助手。');
    expect(edgeSampleText('ja')).toBe('こんにちは。今日はいい天気ですね。私は音声アシスタントです。');
    expect(edgeSampleText('en')).toBe("Hi there. Nice to meet you. I'm your voice companion.");
  });
});
