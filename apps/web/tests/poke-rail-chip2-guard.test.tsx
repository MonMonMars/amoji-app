/**
 * Owner 2026-12-07, verbatim:
 *   1. "for the poke voice on the right, delete 13, keep all others. please add
 *      number to the voices in side the Poke voice button on the right, so I
 *      can tell you which one to keep"
 *   2. "as I said, all poke voice use number 2 for now, but many new added
 *      character still using 13, which sound bad."
 *
 * This file is the structural guard for both sentences:
 *   - chip 13 (`smile`, CMA00354) is gone and its slot is not re-filled;
 *   - the remaining rail is numbered with no gaps and chip 2 keeps the exact
 *     `oh` recording it had before;
 *   - EVERY character in the cast — and a character added later — resolves a
 *     body poke to chip 2, with no per-character mapping to remember;
 *   - no poke-voice surface (rail / picker / body-poke / zone fallback) can
 *     resolve the deleted clip;
 *   - Rule 3: one chip, one distinct recording.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ChatIdlePokeRails from '../components/ChatIdlePokeRails';
import {
  POKE_CHIP_13_DELETED_CODE,
  POKE_CHIP_13_DELETED_FILE,
  POKE_REACTION_NUMBERS,
  POKE_REACTION_SFX,
  cmaReactionPath,
  isDeletedPokeChip13,
  pokeReactionTake,
} from '../lib/cma-reaction-gallery';
import { POKE_VOICE_OPTIONS, pokeVoiceOptionsFor } from '../lib/poke-voice-picker';
import {
  POKE_VOICE_CHIPS,
  POKE_VOICE_DEFAULT_FAMILY,
  POKE_VOICE_DEFAULT_NUMBER,
  pokeVoiceChipsFor,
} from '../lib/poke-speech';
import { ALL_CHARACTERS, CHARACTERS, t } from '../lib/prefs';
import { RECORDED_POKE_ZONE, recordedPokeClip } from '../lib/voice-clips';
import { characterVoiceGender } from '../lib/voice-gender';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

const BODY_ZONES = [
  'head', 'chest', 'breast', 'torso', 'belly', 'side', 'back',
  'butt', 'hand', 'hands', 'arm', 'armL', 'armR',
  'legs', 'legL', 'legR', 'foot', 'default', 'nonsense',
] as const;

/** A character added AFTER today: not in the cast table, so it must inherit. */
const FUTURE_CHARACTER = { id: 'zz-poke-rail-future-cast', gender: 'female' as const };

class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  get length() { return this.m.size; }
}

let storage: MemoryStorage;

beforeEach(() => {
  storage = new MemoryStorage();
  vi.stubGlobal('localStorage', storage);
  vi.resetModules();
});

afterEach(() => vi.unstubAllGlobals());

describe('chip 13 is deleted; the rest are numbered with no gaps', () => {
  it('has exactly the pre-delete rail minus one chip', () => {
    // Before this change the rail had 12 chips. One is gone.
    expect(POKE_VOICE_CHIPS).toHaveLength(11);
    expect(POKE_REACTION_SFX).toHaveLength(11);
    expect(pokeVoiceChipsFor('female')).toHaveLength(11);
  });

  it('removes the smile family and never re-fills slot 13', () => {
    expect(POKE_REACTION_SFX.some((s) => s.n === 13)).toBe(false);
    expect(POKE_VOICE_CHIPS.some((c) => c.n === 13)).toBe(false);
    expect(POKE_REACTION_SFX.some((s) => s.family === ('smile' as never))).toBe(false);
    const takes = POKE_REACTION_SFX.flatMap((s) =>
      [s.takes.female, s.takes.male].filter((x): x is NonNullable<typeof x> => Boolean(x)),
    );
    expect(takes.some((take) => isDeletedPokeChip13(take.code))).toBe(false);
    expect(takes.some((take) => isDeletedPokeChip13(take.file))).toBe(false);
    // 13 is not silently replaced by another take.
    expect(POKE_REACTION_NUMBERS).not.toContain(13);
  });

  it('numbers 2…12 in visual order, exactly one more than the row above', () => {
    expect(POKE_REACTION_NUMBERS).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    for (let i = 1; i < POKE_REACTION_NUMBERS.length; i += 1) {
      expect(POKE_REACTION_NUMBERS[i]).toBe(POKE_REACTION_NUMBERS[i - 1]! + 1);
    }
    expect(POKE_VOICE_CHIPS.map((c) => c.n)).toEqual(POKE_REACTION_NUMBERS);
  });

  it('keeps chip 2 as the exact `oh` clip it was before the deletion', () => {
    expect(POKE_VOICE_DEFAULT_NUMBER).toBe(2);
    expect(POKE_VOICE_DEFAULT_FAMILY).toBe('oh');
    const chip2 = POKE_VOICE_CHIPS.find((c) => c.n === 2)!;
    expect(chip2.family).toBe('oh');
    expect(chip2.takes.female).toEqual({
      code: 'CMA00480',
      file: 'CMA00480_universal_female_oh.mp3',
    });
    expect(chip2.takes.male).toEqual({
      code: 'CMA00560',
      file: 'CMA00560_universal_male_oh.mp3',
    });
  });
});

describe('every character — including one added later — resolves body poke to chip 2', () => {
  it('iterates the whole cast and gets the chip-2 take at every body zone', () => {
    expect(CHARACTERS.length).toBeGreaterThan(10);
    for (const character of ALL_CHARACTERS) {
      const gender = characterVoiceGender(character.id);
      const take = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, gender);
      expect(take, `${character.id} (${gender}) has a chip-2 take`).toBeTruthy();
      const expected = cmaReactionPath(take!.file);
      for (const zone of BODY_ZONES) {
        expect(recordedPokeClip(gender, zone), `${character.id} ${gender} ${zone}`).toBe(expected);
      }
    }
  });

  it('inherits chip 2 for a brand-new character with no mapping edit', () => {
    // The body-poke resolver takes a GENDER, never a character id, so there is
    // no cast table entry anyone can forget to add. Prove that shape in code…
    const src = read('lib/voice-clips.ts');
    expect(src).toMatch(/export function recordedPokeClip\(gender: VoiceClipGender, zone\?: string\)/);
    expect(src).not.toMatch(/recordedPokeClip\([^)]*characterId/);
    // …and prove the runtime result for an id that is not in the table yet.
    const gender = characterVoiceGender(FUTURE_CHARACTER.id);
    const take = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, gender)!;
    for (const zone of BODY_ZONES) {
      expect(recordedPokeClip(gender, zone), `future ${gender} ${zone}`).toBe(
        cmaReactionPath(take.file),
      );
    }
  });

  it('both genders get their own chip-2 recording, never the other gender’s', () => {
    const female = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'female')!;
    const male = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'male')!;
    expect(recordedPokeClip('female', 'head')).toContain(female.file);
    expect(recordedPokeClip('female', 'head')).toContain('_female_');
    expect(recordedPokeClip('male', 'head')).toContain(male.file);
    expect(recordedPokeClip('male', 'head')).toContain('_male_');
    expect(recordedPokeClip('female', 'head')).not.toBe(recordedPokeClip('male', 'head'));
  });

  it('a stale pin to the deleted chip fails closed onto chip 2', () => {
    storage.setItem('amoji.pokeVoice.v1', JSON.stringify(POKE_CHIP_13_DELETED_CODE));
    const female = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'female')!;
    for (const zone of BODY_ZONES) {
      expect(recordedPokeClip('female', zone), zone).toBe(cmaReactionPath(female.file));
    }
  });
});

describe('no poke-voice surface resolves the deleted clip', () => {
  it('rail and picker contain neither the code nor the file nor the family', () => {
    expect(POKE_VOICE_OPTIONS.some((o) => o.code === POKE_CHIP_13_DELETED_CODE)).toBe(false);
    expect(POKE_VOICE_OPTIONS.some((o) => o.file === POKE_CHIP_13_DELETED_FILE)).toBe(false);
    expect(POKE_VOICE_OPTIONS.some((o) => o.family === ('smile' as never))).toBe(false);
    for (const gender of ['female', 'male'] as const) {
      const options = pokeVoiceOptionsFor(gender);
      expect(options.some((o) => o.code === POKE_CHIP_13_DELETED_CODE)).toBe(false);
      expect(options.some((o) => o.file === POKE_CHIP_13_DELETED_FILE)).toBe(false);
    }
  });

  it('the zone-table fallback no longer mentions the deleted file', () => {
    const all = [
      ...Object.values(RECORDED_POKE_ZONE.female),
      ...Object.values(RECORDED_POKE_ZONE.male),
    ];
    expect(all).not.toContain(`/voice-clips/cma-reaction/${POKE_CHIP_13_DELETED_FILE}`);
    expect(all.some((p) => p.includes(POKE_CHIP_13_DELETED_CODE))).toBe(false);
  });

  it('recordedPokeClip never returns the deleted clip for any gender/zone', () => {
    for (const gender of ['female', 'male'] as const) {
      for (const zone of BODY_ZONES) {
        const path = recordedPokeClip(gender, zone);
        expect(path, `${gender} ${zone}`).not.toContain(POKE_CHIP_13_DELETED_CODE);
        expect(path, `${gender} ${zone}`).not.toContain(POKE_CHIP_13_DELETED_FILE);
      }
    }
  });
});

describe('Rule 3 — one chip, one distinct recording', () => {
  it('has no duplicate family, code or file on the same gender', () => {
    for (const gender of ['female', 'male'] as const) {
      const chips = pokeVoiceChipsFor(gender);
      expect(new Set(chips.map((c) => c.family)).size).toBe(chips.length);
      const takes = chips.map((c) => c.takes[gender]!);
      expect(new Set(takes.map((t) => t.code)).size).toBe(takes.length);
      expect(new Set(takes.map((t) => t.file)).size).toBe(takes.length);
    }
  });

  it('does not put chip 2’s recording in any other chip', () => {
    const chip2 = POKE_VOICE_CHIPS.find((c) => c.n === 2)!;
    for (const gender of ['female', 'male'] as const) {
      const code = chip2.takes[gender]!.code;
      const others = POKE_VOICE_CHIPS.filter((c) => c.n !== 2)
        .map((c) => c.takes[gender]?.code)
        .filter(Boolean);
      expect(others, gender).not.toContain(code);
    }
  });
});

describe('the number is inside every chip and its accessible name', () => {
  it('renders badge + number aria-label for every gender-visible chip', () => {
    const markup = (gender: 'female' | 'male') => renderToStaticMarkup(
      <ChatIdlePokeRails
        lang="en"
        gender={gender}
        pinnedClipId={null}
        onPick={() => {}}
        onAuto={() => {}}
        onPokeVoice={() => {}}
      />,
    );

    for (const gender of ['female', 'male'] as const) {
      const html = markup(gender);
      for (const chip of pokeVoiceChipsFor(gender)) {
        expect(html, `${gender} chip ${chip.n} badge`).toContain(`data-poke-number-badge="${chip.n}"`);
        expect(html, `${gender} chip ${chip.n} data`).toContain(`data-poke-number="${chip.n}"`);
        expect(html, `${gender} chip ${chip.n} aria`).toContain(
          `aria-label="${t('en', 'chatRailsPokeAria', { n: String(chip.n) })}"`,
        );
      }
    }
  });

  it('shows the same numbers in the poke-voice picker panel', () => {
    // `PokeVoicePicker` is a client component with a mount effect; this asserts
    // the data it renders from instead of re-implementing its markup.
    const railNumbers = new Set(POKE_REACTION_NUMBERS);
    for (const option of pokeVoiceOptionsFor('female')) {
      if (option.n == null) continue;
      expect(railNumbers.has(option.n), `${option.code} has a real rail number`).toBe(true);
    }
    expect(pokeVoiceOptionsFor('female').some((o) => o.n === 2)).toBe(true);
  });
});
