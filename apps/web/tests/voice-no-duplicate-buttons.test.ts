/**
 * NO TWO ENABLED BUTTONS PLAY ONE VOICE — owner report 2026-11-30:
 *
 *   "I found out many different voice buttons, but they are the same voice. if
 *    they are the same, please delete the duplicated voices."
 *
 * #627 ("one button, one voice per language") was real for the picker grid:
 * every `gtts:*` button now carries a distinct `edgeVoiceId` instead of the one
 * tier default per (locale, gender). Its test only looked at
 * `selectTtsButtons` + `selectRelayVoiceButtons`.
 *
 * The Settings page renders a SECOND button surface on the same screen: the
 * TTS keep/delete catalogue (`TTS-001…218`), whose Edge rows each had an
 * audition button. Twenty of those rows named a voice the picker already
 * offers, so Settings showed two buttons for one speaker — e.g. grid
 * `gtts:en-US:f:mid` and TTS-117 both resolve to `en-US-JennyNeural`. Same
 * sound, two ids, which is exactly the owner's report.
 *
 * The invariant below is the one #627 should have asserted: resolve EVERY
 * enabled button through the real endpoint resolver and fail loudly if two of
 * them land on the same neural voice in one language.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isFemaleNeuralVoice,
  isMaleNeuralVoice,
  isShippingEdgeVoice,
  type VoiceLocale,
} from '../lib/voice-catalog';
import {
  addVoiceOption,
  voiceAddRemaining,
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
import { resetVoicePicks } from '../lib/voice-picks';
import { CHARACTERS } from '../lib/prefs';

const here = path.dirname(fileURLToPath(import.meta.url));
const LOCALES = ['yue', 'zh', 'ja', 'en'] as const;

/** Settings source, so a future UI edit cannot quietly re-add the duplicates. */
const catalogue = fs.readFileSync(path.join(here, '../components/TtsAppPicksPanel.tsx'), 'utf8');

function addEveryExtra(locale: VoiceLocale): void {
  let guard = 0;
  while (voiceAddRemaining(locale) > 0 && guard < 20) {
    addVoiceOption(locale);
    guard += 1;
  }
}

interface EnabledButton {
  id: string;
  gender: 'female' | 'male';
  edgeVoiceId: string;
  /** Where the user taps it — for the failure message. */
  surface: 'picker' | 'relay' | 'add' | 'catalogue';
}

/**
 * Every button the user can actually tap in this language, right now:
 *  - the gTTS grid (shipping + any Add extras),
 *  - the relay male row,
 *  - catalogue rows that still render an audition button.
 */
function enabledButtons(locale: VoiceLocale): EnabledButton[] {
  const picker = selectTtsButtons(locale);
  const relay = selectRelayVoiceButtons(locale);
  const relayFemale = selectRelayFemaleButtons(locale);
  // J-128: the library speakers are picker buttons now, so the duplicate
  // guard MUST see them too.
  const library = selectRelayLibraryButtons(locale);
  const offered = pickerEdgeVoiceIds(locale);
  const catalogueButtons = ttsAppPicksForLocale(locale)
    .filter((row) => ttsAppPickHasAudition(row, offered))
    .map((row) => ({
      id: `catalogue:${row.id}`,
      gender: ttsAppPickGender(row),
      edgeVoiceId: row.edgeVoiceId!,
      surface: 'catalogue' as const,
    }));
  return [
    ...picker.map((b) => ({
      id: `picker:${b.id}`,
      gender: b.deliveryGender,
      edgeVoiceId: b.edgeVoiceId,
      surface: 'picker' as const,
    })),
    ...relay.map((b) => ({
      id: `relay:${b.id}`,
      gender: b.deliveryGender,
      edgeVoiceId: b.edgeVoiceId,
      surface: 'relay' as const,
    })),
    ...relayFemale.map((b) => ({
      id: `relay-f:${b.id}`,
      gender: b.deliveryGender,
      edgeVoiceId: b.edgeVoiceId,
      surface: 'relay' as const,
    })),
    ...library.map((b) => ({
      id: `library:${b.id}`,
      gender: b.deliveryGender,
      edgeVoiceId: b.edgeVoiceId,
      surface: 'picker' as const,
    })),
    ...catalogueButtons,
  ];
}

function resolvedName(locale: VoiceLocale, button: EnabledButton): string {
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

describe('one resolved voice = one enabled button, per language', () => {
  it('has no duplicate resolved voice across every button surface', () => {
    for (const locale of LOCALES) {
      addEveryExtra(locale);
      const buttons = enabledButtons(locale);
      expect(buttons.length, locale).toBeGreaterThanOrEqual(2);

      const byVoice = new Map<string, string[]>();
      for (const button of buttons) {
        const voice = resolvedName(locale, button);
        // A button whose id does not reach the endpoint is the #627 bug; it
        // must be fixed by carrying its own id, never by deleting the button.
        expect(voice, `${locale} ${button.id} configured ${button.edgeVoiceId}`)
          .toBe(button.edgeVoiceId);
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
  });

  it('withholds the catalogue audition when the picker already offers that voice', () => {
    // The exact pairs the owner heard. TTS-117 is `en-US-JennyNeural`, which
    // the first English grid button already speaks; the keep/delete row stays,
    // but it no longer offers a second button for the same sound.
    const pairs: Array<[VoiceLocale, string, string]> = [
      ['yue', 'TTS-002', 'zh-HK-HiuMaanNeural'],
      ['zh', 'TTS-028', 'zh-CN-XiaoxiaoNeural'],
      // 2026-12-07: Xiaoyi is now the picker's third Mandarin female, so her
      // catalogue row must not offer a second button for the same speaker.
      ['zh', 'TTS-035', 'zh-CN-XiaoyiNeural'],
      ['ja', 'TTS-059', 'ja-JP-NanamiNeural'],
      ['en', 'TTS-117', 'en-US-JennyNeural'],
    ];
    for (const [locale, pickId, voice] of pairs) {
      const row = ttsAppPickById(pickId)!;
      expect(row.edgeVoiceId, pickId).toBe(voice);
      expect(pickerEdgeVoiceIds(locale).has(voice), `${locale} ${voice}`).toBe(true);
      expect(ttsAppPickHasAudition(row, pickerEdgeVoiceIds(locale)), pickId).toBe(false);
    }
  });

  it('withholds every catalogue audition the widened picker now offers', () => {
    // J-128 widened the picker to every servable Edge speaker, so no shipping
    // Edge catalogue row can keep a second button: the keep/delete row stays
    // (`ttsAppPickById` still resolves it), only the duplicate is gone. This
    // replaces the pre-J-128 case where Maisie was "not offered" — she is now
    // a picker button, which is exactly the owner's request.
    const row = ttsAppPickById('TTS-143')!;
    expect(row.edgeVoiceId).toBe('en-GB-MaisieNeural');
    expect(pickerEdgeVoiceIds('en').has('en-GB-MaisieNeural')).toBe(true);
    expect(ttsAppPickHasAudition(row, pickerEdgeVoiceIds('en'))).toBe(false);

    for (const locale of LOCALES) {
      for (const pick of ttsAppPicksForLocale(locale)) {
        if (pick.kind !== 'edge') continue;
        const id = pick.edgeVoiceId;
        if (!id || !isShippingEdgeVoice(id)) continue;
        expect(
          ttsAppPickHasAudition(pick, pickerEdgeVoiceIds(locale)),
          `${locale} ${pick.id} ${id} must not be a second button`,
        ).toBe(false);
      }
    }
  });

  it('renders the audition only through the de-duplicating helper', () => {
    // Source guard: a future edit that goes back to `row.kind === 'edge'`
    // directly would resurrect every duplicate on the same Settings screen.
    expect(catalogue).toContain('ttsAppPickHasAudition(row, offered)');
    expect(catalogue).toContain('canAudition && (');
    expect(catalogue).not.toMatch(/\{row\.kind === 'edge' && !!row\.edgeVoiceId && isShippingEdgeVoice/);
  });
});

describe('the owner gender requirement survives the dedupe', () => {
  it('keeps at least one male and one female resolved voice per language', () => {
    for (const locale of LOCALES) {
      addEveryExtra(locale);
      const buttons = enabledButtons(locale);
      const male = buttons.filter((b) => {
        const voice = resolvedName(locale, b);
        return isMaleNeuralVoice(voice);
      });
      const female = buttons.filter((b) => {
        const voice = resolvedName(locale, b);
        return isFemaleNeuralVoice(voice);
      });
      expect(male.length, `${locale} male (${buttons.map((b) => b.id).join(',')})`)
        .toBeGreaterThanOrEqual(1);
      expect(female.length, `${locale} female (${buttons.map((b) => b.id).join(',')})`)
        .toBeGreaterThanOrEqual(1);
      // And the label matches the real voice on every button.
      for (const button of buttons) {
        const voice = resolvedName(locale, button);
        expect(isMaleNeuralVoice(voice), `${locale} ${button.id} -> ${voice}`)
          .toBe(button.gender === 'male');
      }
    }
  });
});

describe('a removed button id falls back to that language default, never silence', () => {
  function withStorage(seed: Record<string, string>) {
    const g = globalThis as { localStorage?: Storage };
    const prev = g.localStorage;
    const map = new Map(Object.entries(seed));
    g.localStorage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => { map.set(k, v); },
      removeItem: (k: string) => { map.delete(k); },
      clear: () => map.clear(),
      key: (i: number) => [...map.keys()][i] ?? null,
      get length() { return map.size; },
    } as unknown as Storage;
    return { restore: () => { g.localStorage = prev; } };
  }

  it('drops a stored id that no longer exists and uses the default voice', async () => {
    // `gtts:en-IE:f:mid` was never shipped (Google's en-IE MP3 is byte-identical
    // to en-GB, so it is exactly the kind of duplicate button that got removed).
    // A user who tapped it before this change still has it in localStorage.
    const h = withStorage({
      'amoji.voiceChoices.v2': JSON.stringify({
        en: { female: 'gtts:en-IE:f:mid' },
      }),
    });
    vi.resetModules();
    const picks = await import('../lib/voice-picks');
    const capability = await import('../lib/voice-capability');

    const femaleCharacter = CHARACTERS.find((c) => c.gender === 'female')!;
    const effective = picks.effectiveVoiceChoice('en', femaleCharacter.id);
    const fallback = capability.preferredVoiceChoiceForGender('en', 'female');

    // The removed pin is gone...
    expect(picks.voicePickFor('en', 'female')).toBeNull();
    // ...and the language default takes over.
    expect(effective.id).toBe(fallback.id);
    expect(effective.pinned).toBe(false);
    expect(effective.playable).toBe(true);
    // Never an empty/null voice, never silence.
    expect(effective.id).not.toBeNull();
    expect(isShippingEdgeVoice(effective.choice!.edgeVoiceId!), effective.id!).toBe(true);
    expect(picks.activeVoiceChoice('en', 'female').id).toBe(fallback.id);

    h.restore();
    vi.resetModules();
  });

  it('a STALE Cantonese pick on the held-back voice falls back to voice 1 (J-127)', async () => {
    // UPDATED 2026-12-13 (J-127). This case used to assert that a stored
    // `gtts:yue-HK:f:mid` pin was honoured, because HiuGaai came back on
    // 2026-12-02 as a distinct Edge speaker. The owner has since ruled that
    // voice out of default use — 「cantonese female voice 2 is sound too old,
    // better not use it. keep it in library. we only use cantonese female
    // voice 1 for now.」 — so a pin written BEFORE that decision is stale: it
    // must resolve to voice 1 instead of quietly reviving voice 2. The voice
    // itself is not deleted, and a NEW Settings tap on her is honoured (the
    // sibling test below).
    const h = withStorage({
      'amoji.voiceChoices.v2': JSON.stringify({
        yue: { female: 'gtts:yue-HK:f:mid' },
      }),
    });
    try {
      vi.resetModules();
      const picks = await import('../lib/voice-picks');
      const capability = await import('../lib/voice-capability');

      const femaleCharacter = CHARACTERS.find((c) => c.gender === 'female')!;
      const effective = picks.effectiveVoiceChoice('yue', femaleCharacter.id);

      expect(picks.voicePickFor('yue', 'female'), 'stale pin is dropped, not spoken').toBeNull();
      expect(effective.id).toBe('gtts:yue:f:mid');
      expect(effective.pinned).toBe(false);
      expect(effective.playable).toBe(true);
      expect(effective.choice?.edgeVoiceId).toBe('zh-HK-HiuMaanNeural');
      // Voice 2 is KEPT in the library — she is not deleted or renumbered.
      expect(capability.voiceChoiceById('gtts:yue-HK:f:mid')?.edgeVoiceId)
        .toBe('zh-HK-HiuGaaiNeural');
      expect(isShippingEdgeVoice('zh-HK-HiuGaaiNeural')).toBe(true);
      expect(picks.activeVoiceChoice('yue', 'female').id).toBe('gtts:yue:f:mid');
      expect(capability.defaultVoiceChoice('yue').edgeVoiceId).toBe('zh-HK-HiuMaanNeural');
    } finally {
      h.restore();
      vi.resetModules();
    }
  });

  it('a NEW Settings pick on the kept Cantonese voice is still honoured (J-127)', async () => {
    // "keep it in library": the owner can still choose voice 2 himself. An
    // explicit saveVoicePick tap is consent, so it must speak the voice it
    // names — only a pre-decision stored pin is stale.
    const h = withStorage({});
    try {
      vi.resetModules();
      const picks = await import('../lib/voice-picks');

      picks.saveVoicePick('yue', 'gtts:yue-HK:f:mid');
      expect(picks.voicePickFor('yue', 'female')).toBe('gtts:yue-HK:f:mid');
      expect(picks.activeVoiceChoice('yue', 'female').edgeVoiceId).toBe('zh-HK-HiuGaaiNeural');
    } finally {
      h.restore();
      vi.resetModules();
    }
  });
});
