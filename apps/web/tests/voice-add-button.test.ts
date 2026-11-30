/**
 * Voice selection Add button: expands the free gTTS test pool per language
 * without inventing unpaid licensed voices.
 */
import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { selectTtsButtons } from '../lib/tts-button-registry';
import {
  addVoiceOption,
  SHIPPING_VOICE_IDS,
  voiceAddRemaining,
  voiceChoiceById,
} from '../lib/voice-capability';
import { VOICE_ADD_POOL, resetVoiceExtras, extraVoiceId } from '../lib/voice-extras';
import { resetVoicePicks, saveVoicePick, voicePickFor } from '../lib/voice-picks';

const here = path.dirname(fileURLToPath(import.meta.url));
const picker = fs.readFileSync(path.resolve(here, '../components/VoicePicker.tsx'), 'utf8');
const row = fs.readFileSync(path.resolve(here, '../components/TtsVoiceRow.tsx'), 'utf8');

afterEach(() => {
  resetVoicePicks();
  resetVoiceExtras();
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

describe('voice Add pool + button', () => {
  it('ships one truthful female source per shipping tl on each language', () => {
    for (const locale of ['yue', 'zh', 'ja', 'en'] as const) {
      const byTl = new Map<string, Set<string>>();
      for (const b of selectTtsButtons(locale)) {
        const set = byTl.get(b.tl) ?? new Set();
        set.add(b.deliveryGender);
        byTl.set(b.tl, set);
      }
      expect(byTl.size, locale).toBeGreaterThan(0);
      for (const [tl, genders] of byTl) {
        expect(genders.has('female'), `${locale} ${tl}`).toBe(true);
        // There is no male Google speaker; a "male" label would be a lie.
        expect(genders.has('male'), `${locale} ${tl}`).toBe(false);
      }
    }
  });

  it('keeps Add-pool ids off the shipping set and all on the female source', () => {
    for (const c of VOICE_ADD_POOL) {
      const id = extraVoiceId(c.tl, c.deliveryGender);
      expect(SHIPPING_VOICE_IDS.has(id), id).toBe(false);
      expect(c.deliveryGender).toBe('female');
      // A pool entry over a shipping speaker would collapse onto a button the
      // user can already tap, so it could only ever be a duplicate.
      const shippingIds = new Set(selectTtsButtons(c.locale).map((b) => b.edgeVoiceId));
      expect(shippingIds.has(c.edgeVoiceId), `${c.locale}/${c.tl}`).toBe(false);
      expect(c.edgeVoiceId).toMatch(/Neural$/);
    }
  });

  it('shows no Add button anywhere: every language is at three-per-gender', () => {
    // Owner 2026-12-01 trimmed the picker to 3+3 and said "no repeat the same
    // voice". The only pool survivors are near-duplicate English regions, so
    // Add is inert (room 0) in every language and the UI hides the control.
    for (const locale of ['yue', 'zh', 'ja', 'en'] as const) {
      expect(voiceAddRemaining(locale), locale).toBe(0);
      expect(addVoiceOption(locale), locale).toBeNull();
    }
    expect(VOICE_ADD_POOL.every((c) => c.locale === 'en')).toBe(true);
  });

  it('a stored Add extra from an older build is dropped, never played', () => {
    // Older builds could persist en-IE extra buttons. Room is now 0, so the
    // sanitizer must throw them away instead of regrowing the English grid.
    const legacy = {
      id: extraVoiceId('en-IE', 'female'),
      locale: 'en',
      engine: 'gtts',
      tl: 'en-IE',
      edgeVoiceId: 'en-IE-EmilyNeural',
      deliveryGender: 'female',
      pitchTier: 'mid',
      labelKey: 'voiceRegionIe',
      n: 99,
    };
    withStorage({ 'amoji.voiceExtras.v1': JSON.stringify([legacy]) });
    resetVoiceExtras(true);
    const ids = selectTtsButtons('en').map((b) => b.id);
    expect(ids).toHaveLength(3);
    expect(ids).not.toContain(legacy.id);
    expect(selectTtsButtons('en').map((b) => b.edgeVoiceId)).not.toContain('en-IE-EmilyNeural');
  });

  it('pins a surviving choice and resolves it after the trim', () => {
    const first = selectTtsButtons('zh')[0]!;
    expect(first.edgeVoiceId).toBe('zh-CN-XiaoxiaoNeural');
    saveVoicePick('zh', first.id);
    expect(voicePickFor('zh')).toBe(first.id);
    expect(voiceChoiceById(first.id)?.locale).toBe('zh');
  });

  it('puts an Add button in VoicePicker and TtsVoiceRow', () => {
    expect(picker).toContain('data-testid={`voice-add-${locale}`}');
    expect(picker).toContain("t(lang, 'voiceAdd')");
    expect(picker).toContain('addVoiceOption(locale)');
    expect(row).toContain('data-testid="tts-voice-add"');
    expect(row).toContain("t(lang, 'voiceAdd')");
    expect(row).toContain('addVoiceOption(lang)');
  });
});
