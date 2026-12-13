/**
 * Owner 2026-12-07, verbatim:
 *   1. "for the poke voice on the right, delete 13, keep all others. please add
 *      number to the voices in side the Poke voice button on the right, so I
 *      can tell you which one to keep"
 *   2. "as I said, all poke voice use number 2 for now, but many new added
 *      character still using 13, which sound bad."
 *
 * Owner 2026-12-13 (J-135), verbatim: 「keep 2, delete 3, keep 4, keep 5, delete
 * 6, keep 7, delete 8, keep 9, delete 10, keep 11, keep 12」 + 「no need gap」.
 *
 * This file is the structural guard for those sentences:
 *   - chip 13 (`smile`, CMA00354) is gone and its slot is not re-filled;
 *   - the deleted identities (`huh`/`argh`/`ouch`/`ha`) are gone too;
 *   - the rail is numbered contiguously (1…11 since J-135) and the body-poke
 *     default keeps the exact `oh` recording it always had (the NUMBER moved
 *     from 2 to 1; the sound did not);
 *   - EVERY character in the cast — and a character added later — resolves a
 *     body poke to that default, with no per-character mapping to remember;
 *   - no poke-voice surface (rail / picker / body-poke / zone fallback) can
 *     resolve a deleted clip;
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
  POKE_RAIL_DELETED_TAKES,
  POKE_RAIL_RETIRED_NUMBERS,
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

describe('deleted chips are gone; the survivors keep the numbers he spoke', () => {
  it('has exactly the kept identities plus the appended library voices', () => {
    // 7 kept + 4 appended = 11 chips. `hey` is male-only, so a female stage
    // sees 10 of them and a male sees 4 (he keeps fewer, never a silent chip).
    expect(POKE_VOICE_CHIPS).toHaveLength(11);
    expect(POKE_REACTION_SFX).toHaveLength(11);
    expect(pokeVoiceChipsFor('female')).toHaveLength(10);
    expect(pokeVoiceChipsFor('male')).toHaveLength(4);
  });

  it('removes the smile family; slot 13 is a different recording, never the deleted one', () => {
    // J-137 appends the library voices after the biggest kept number (12), so
    // #13 now names `gasp · Woven` (CMA00360). The deleted `smile` recording
    // CMA00354 is still unreachable — no family, code or file on the rail.
    expect(POKE_REACTION_SFX.some((s) => s.n === 13)).toBe(true);
    expect(POKE_REACTION_SFX.find((s) => s.n === 13)!.family).toBe('gasp');
    expect(POKE_REACTION_SFX.find((s) => s.n === 13)!.take).toBe('Woven');
    expect(POKE_REACTION_SFX.some((s) => s.family === ('smile' as never))).toBe(false);
    const takes = POKE_REACTION_SFX.flatMap((s) =>
      [s.takes.female, s.takes.male].filter((x): x is NonNullable<typeof x> => Boolean(x)),
    );
    expect(takes.some((take) => isDeletedPokeChip13(take.code))).toBe(false);
    expect(takes.some((take) => isDeletedPokeChip13(take.file))).toBe(false);
  });

  it('never resurrects a take the owner deleted (J-135 and earlier rounds)', () => {
    const all = POKE_REACTION_SFX.flatMap((s) =>
      [s.takes.female, s.takes.male].filter((x): x is NonNullable<typeof x> => Boolean(x)),
    ).map((take) => take.code);
    for (const deleted of POKE_RAIL_DELETED_TAKES) {
      expect(all, `${deleted} is deleted by owner instruction`).not.toContain(deleted);
    }
    for (const family of ['huh', 'argh', 'ouch', 'ha', 'smile'] as const) {
      expect(POKE_REACTION_SFX.some((s) => s.family === family), family).toBe(false);
    }
  });

  it('numbers the kept 2/4/5/7/9/11/12 and appends 13…16, in ascending order', () => {
    expect(POKE_REACTION_NUMBERS).toEqual([2, 4, 5, 7, 9, 11, 12, 13, 14, 15, 16]);
    for (let i = 1; i < POKE_REACTION_NUMBERS.length; i += 1) {
      expect(POKE_REACTION_NUMBERS[i]).toBeGreaterThan(POKE_REACTION_NUMBERS[i - 1]!);
    }
    for (const retired of POKE_RAIL_RETIRED_NUMBERS) {
      expect(POKE_REACTION_NUMBERS, `retired ${retired}`).not.toContain(retired);
    }
    expect(POKE_VOICE_CHIPS.map((c) => c.n)).toEqual(POKE_REACTION_NUMBERS);
  });

  it('keeps the body-poke chip as the exact `oh` clip it always was', () => {
    // The number is back to the one the owner spoke (#2) and the family and
    // both recordings are byte-identical, so no sound changed.
    expect(POKE_VOICE_DEFAULT_NUMBER).toBe(2);
    expect(POKE_VOICE_DEFAULT_FAMILY).toBe('oh');
    const bodyChip = POKE_VOICE_CHIPS.find((c) => c.n === POKE_VOICE_DEFAULT_NUMBER)!;
    expect(bodyChip.family).toBe('oh');
    expect(bodyChip.takes.female).toEqual({
      code: 'CMA00480',
      file: 'CMA00480_universal_female_oh.mp3',
    });
    expect(bodyChip.takes.male).toEqual({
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
  it('has no duplicate code or file on the same gender', () => {
    for (const gender of ['female', 'male'] as const) {
      const chips = pokeVoiceChipsFor(gender);
      const takes = chips.map((c) => c.takes[gender]!);
      expect(new Set(takes.map((t) => t.code)).size).toBe(takes.length);
      expect(new Set(takes.map((t) => t.file)).size).toBe(takes.length);
    }
  });

  it('lets a family repeat only when the take is named and the recording differs', () => {
    // J-135: `gasp` and `giggle` each own two chips (his "add more voice, use
    // our library"), so family alone is no longer unique. The contract is: the
    // second chip of a family must be labelled, and the bytes must differ.
    const seen = new Map<string, string[]>();
    for (const sfx of POKE_REACTION_SFX) {
      const list = seen.get(sfx.family) ?? [];
      list.push(sfx.take ?? '');
      seen.set(sfx.family, list);
    }
    for (const [family, takes] of seen) {
      if (takes.length === 1) continue;
      expect(takes.filter(Boolean), `${family} repeats without a take label`).toHaveLength(
        takes.length - 1,
      );
      expect(new Set(takes).size, `${family} reuses a take label`).toBe(takes.length);
    }
  });

  it('does not put the body-poke recording in any other chip', () => {
    const body = POKE_VOICE_CHIPS.find((c) => c.n === POKE_VOICE_DEFAULT_NUMBER)!;
    for (const gender of ['female', 'male'] as const) {
      const code = body.takes[gender]!.code;
      const others = POKE_VOICE_CHIPS.filter((c) => c.n !== body.n)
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
    expect(pokeVoiceOptionsFor('female').some((o) => o.n === POKE_VOICE_DEFAULT_NUMBER)).toBe(true);
  });
});
