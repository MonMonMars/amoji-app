/**
 * THE VOICE LIBRARY INVENTORY — J-128, owner 2026-12-13:
 *
 *   "yes, I would Like more choices, please try to use the voices in our
 *    library first, we found alot in our library"
 *
 * Every row of `VOICE_CATALOG` must land in exactly one bucket, so a future row
 * cannot be silently orphaned (added to the catalogue but never offered, or
 * offered while the pool refuses it):
 *
 *   picker-primary  — a real Edge id that already had a button (the gTTS grid,
 *                     Xiaoyi, the male relay seeds);
 *   picker-library  — a real Edge id from the catalogue that J-128 newly wired
 *                     into the picker/rail (the owner's "voices in our library");
 *   device-fallback — an OS `speechSynthesis` name, used only when installed;
 *                     not a picker button on any device;
 *   unusable        — `shipping: false`: refused by the free read-aloud pool
 *                     (502/1007), a Multilingual near-duplicate of a voice we
 *                     already offer, or weights that are not in this repo.
 *
 * Also pins the wiring itself: each library speaker resolves through the relay
 * to its OWN id, appears in the rail with a contiguous number, and is absent
 * (not a dead chip) when no relay is configured.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  VOICE_CATALOG,
  isFemaleNeuralVoice,
  isMaleNeuralVoice,
  type VoiceLocale,
  type VoiceOption,
} from '../lib/voice-catalog';
import {
  RELAY_FEMALE_SEEDS,
  RELAY_MALE_SEEDS,
  VOICE_CHOICES,
  edgeChoiceId,
  edgeRelayConfigured,
  relayLibrarySeeds,
  voiceChoiceById,
} from '../lib/voice-capability';
import { VOICE_LIBRARY } from '../lib/voice-library';
import {
  pickerEdgeVoiceIds,
  selectRelayLibraryButtons,
} from '../lib/tts-button-registry';
import { voiceRailButtons, voiceRailEntries } from '../lib/voice-rail';
import { resetVoicePicks, saveVoicePick, voicePickFor } from '../lib/voice-picks';
import { DEFAULT_TTS_PROXY, setTtsProxy } from '../lib/edge-tts';

const LOCALES: readonly VoiceLocale[] = ['yue', 'zh', 'ja', 'en'];

type RowClass = 'picker-primary' | 'picker-library' | 'device-fallback' | 'unusable';

function primaryEdgeIds(): Set<string> {
  return new Set([
    ...VOICE_CHOICES.map((c) => c.edgeVoiceId),
    ...RELAY_FEMALE_SEEDS.map((s) => s.edgeVoiceId),
    ...RELAY_MALE_SEEDS.map((s) => s.edgeVoiceId),
  ].filter((id): id is string => typeof id === 'string' && id.length > 0));
}

function classify(row: VoiceOption): RowClass {
  if (row.engine === 'edge') {
    if (!row.shipping) return 'unusable';
    return primaryEdgeIds().has(row.id) ? 'picker-primary' : 'picker-library';
  }
  if (row.engine === 'speech') return 'device-fallback';
  return 'unusable';
}

beforeEach(() => {
  setTtsProxy(DEFAULT_TTS_PROXY);
});

afterEach(() => {
  setTtsProxy(DEFAULT_TTS_PROXY);
});

describe('every catalogue row is classified, none orphaned', () => {
  it('covers the whole catalogue with the exact expected counts', () => {
    const counts: Record<RowClass, number> = {
      'picker-primary': 0,
      'picker-library': 0,
      'device-fallback': 0,
      unusable: 0,
    };
    for (const row of VOICE_CATALOG) counts[classify(row)] += 1;
    expect(VOICE_CATALOG.length).toBe(111);
    expect(counts).toEqual({
      'picker-primary': 17,
      'picker-library': 40,
      'device-fallback': 20,
      unusable: 34,
    });
  });

  it('offers every servable Edge row: shipping edge = primary + library', () => {
    const shippingEdge = VOICE_CATALOG.filter((row) => row.engine === 'edge' && row.shipping);
    const offered = VOICE_CATALOG.filter((row) => {
      const cls = classify(row);
      return cls === 'picker-primary' || cls === 'picker-library';
    });
    expect(offered.length).toBe(shippingEdge.length);
    expect(offered.map((row) => row.id).sort()).toEqual(shippingEdge.map((row) => row.id).sort());
  });

  it('wires each library row exactly once, in its own locale', () => {
    const libraryRows = VOICE_CATALOG.filter((row) => classify(row) === 'picker-library');
    // The frozen table (`lib/voice-library.ts`) must name exactly those rows —
    // in both directions, so a catalogue addition OR a table typo fails here.
    expect(VOICE_LIBRARY.length).toBe(40);
    expect(VOICE_LIBRARY.map((v) => `${v.locale}:${v.edgeVoiceId}`).sort()).toEqual(
      libraryRows.map((row) => `${row.locale}:${row.id}`).sort(),
    );
    expect(relayLibrarySeeds().map((s) => `${s.locale}:${s.edgeVoiceId}`).sort()).toEqual(
      libraryRows.map((row) => `${row.locale}:${row.id}`).sort(),
    );
    for (const row of libraryRows) {
      expect(pickerEdgeVoiceIds(row.locale).has(row.id), `${row.locale} ${row.id}`).toBe(true);
      // Exactly one library button for this id, with the resolved gender.
      const buttons = selectRelayLibraryButtons(row.locale).filter((b) => b.edgeVoiceId === row.id);
      expect(buttons, `${row.locale} ${row.id}`).toHaveLength(1);
      expect(buttons[0]!.deliveryGender, row.id).toBe(row.gender);
      expect(isMaleNeuralVoice(row.id), row.id).toBe(row.gender === 'male');
      expect(isFemaleNeuralVoice(row.id), row.id).toBe(row.gender === 'female');
      // The chip must have a real name and a region label.
      const entry = VOICE_LIBRARY.find((v) => v.edgeVoiceId === row.id)!;
      expect(entry.name.trim().length, row.id).toBeGreaterThan(0);
      expect(entry.labelKey, row.id).toBeTruthy();
      expect(entry.n, row.id).toBeGreaterThan(0);
    }
  });

  it('never exposes an unusable row, and says why it is unusable', () => {
    for (const row of VOICE_CATALOG) {
      if (classify(row) !== 'unusable') continue;
      expect(row.shipping, `${row.locale} ${row.id}`).toBe(false);
      expect(row.notes.trim().length, `${row.locale} ${row.id} needs a reason`).toBeGreaterThan(8);
      for (const locale of LOCALES) {
        expect(pickerEdgeVoiceIds(locale).has(row.id), `${locale} ${row.id}`).toBe(false);
      }
    }
    // The pool-refused Edge ids the audit measured are pinned by name.
    const refused = [
      'zh-TW-YunJheNeural',
      'ja-JP-AoiNeural',
      'ja-JP-MayuNeural',
      'ja-JP-DaichiNeural',
      'ja-JP-NaokiNeural',
      'en-IN-PrabhatNeural',
    ];
    for (const id of refused) {
      const row = VOICE_CATALOG.find((r) => r.engine === 'edge' && r.id === id)!;
      expect(row, id).toBeDefined();
      expect(classify(row), id).toBe('unusable');
      expect(relayLibrarySeeds().some((s) => s.edgeVoiceId === id), id).toBe(false);
    }
    // Multilingual near-duplicates of a voice we already offer stay out too.
    for (const id of [
      'en-US-AndrewMultilingualNeural',
      'en-US-BrianMultilingualNeural',
      'en-US-AvaMultilingualNeural',
      'en-US-EmmaMultilingualNeural',
    ]) {
      const row = VOICE_CATALOG.find((r) => r.id === id)!;
      expect(classify(row), id).toBe('unusable');
    }
  });

  it('classifies OS speech names as device fallback, never picker buttons', () => {
    const speech = VOICE_CATALOG.filter((row) => row.engine === 'speech');
    expect(speech.length).toBe(20);
    for (const row of speech) {
      expect(classify(row)).toBe('device-fallback');
      for (const locale of LOCALES) {
        expect(pickerEdgeVoiceIds(locale).has(row.id), `${locale} ${row.id}`).toBe(false);
      }
    }
  });
});

describe('every library speaker is a real, speakable, numbered pick', () => {
  it('resolves through the relay to its own Edge id', () => {
    expect(edgeRelayConfigured()).toBe(true);
    for (const seed of relayLibrarySeeds()) {
      const choice = voiceChoiceById(edgeChoiceId(seed.edgeVoiceId));
      expect(choice, seed.edgeVoiceId).toBeDefined();
      expect(choice!.engine).toBe('edge');
      expect(choice!.edgeVoiceId).toBe(seed.edgeVoiceId);
      expect(choice!.locale).toBe(seed.locale);
      expect(choice!.deliveryGender).toBe(seed.gender);
      // The chip must show a speaker name, not just the region again.
      expect(choice!.label?.trim().length, seed.edgeVoiceId).toBeGreaterThan(0);
    }
  });

  it('numbers every button of a language uniquely, library appended last', () => {
    for (const locale of LOCALES) {
      const buttons = voiceRailButtons(locale, true);
      const numbers = buttons.map((b) => b.n);
      expect(new Set(numbers).size, `${locale} n unique`).toBe(numbers.length);
      const library = buttons.filter((b) => b.id.startsWith('edge:'));
      // Every library button keeps a number, never 0/undefined.
      for (const button of library) expect(button.n).toBeGreaterThan(0);
    }
  });

  it('renders every library voice in the rail, contiguous, not blocked', () => {
    for (const locale of LOCALES) {
      const entries = voiceRailEntries(voiceRailButtons(locale, true), locale);
      expect(entries.map((e) => e.index)).toEqual(entries.map((_, i) => i + 1));
      const speakerIds = new Set(entries.map((e) => e.speaker));
      for (const seed of relayLibrarySeeds().filter((s) => s.locale === locale)) {
        expect(speakerIds.has(seed.edgeVoiceId), `${locale} ${seed.edgeVoiceId}`).toBe(true);
      }
      expect(entries.filter((e) => e.blocked), `${locale} blocked chips`).toEqual([]);
      // No two chips in a language show the same speaker.
      expect(speakerIds.size).toBe(entries.length);
    }
  });

  it('does not invent library buttons when no relay is configured', () => {
    setTtsProxy(null);
    expect(edgeRelayConfigured()).toBe(false);
    for (const locale of LOCALES) {
      expect(selectRelayLibraryButtons(locale), locale).toEqual([]);
    }
  });

  it('accepts a library pick as a real saved pin', () => {
    for (const seed of VOICE_LIBRARY) {
      const id = edgeChoiceId(seed.edgeVoiceId);
      saveVoicePick(seed.locale, id);
      expect(voicePickFor(seed.locale, seed.gender), seed.edgeVoiceId).toBe(id);
      resetVoicePicks();
    }
  });
});
