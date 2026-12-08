/**
 * Owner report 2026-12-07 21:16:
 * "the poke voice still using the old poke voice …"
 *
 * The pin is persisted, so a catalogue change must INVALIDATE it — otherwise a
 * browser that pinned last week's take keeps serving it forever. This suite
 * starts from a POISONED browser (the old key, the deleted chip 13, an old
 * take, a gallery Skip) and asserts the body resolves chip 2 for BOTH genders,
 * and that the stale value is not left in storage.
 *
 * It also pins the structural guarantee: every resolvable body-voice code is a
 * take in `POKE_REACTION_SFX` (so no path can return CMA00354 or any other clip
 * outside the current numbered rail).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CMA_REACTION_GALLERY_KEY,
  POKE_REACTION_SFX,
  cmaReactionPath,
  forgetCmaReactionPickCache,
  pokeReactionTake,
  resetCmaReactionPicks,
} from '../lib/cma-reaction-gallery';
import {
  POKE_VOICE_KEY,
  POKE_VOICE_LEGACY_KEYS,
  POKE_VOICE_OPTIONS,
  loadPokeVoiceCode,
  ownerPokeVoicePath,
  savePokeVoiceCode,
} from '../lib/poke-voice-picker';
import { POKE_VOICE_DEFAULT_FAMILY } from '../lib/poke-speech';
import { recordedPokeClip } from '../lib/voice-clips';

const BODY_ZONES = [
  'head', 'chest', 'breast', 'torso', 'belly', 'side', 'back',
  'butt', 'hand', 'hands', 'arm', 'armL', 'armR',
  'legs', 'legL', 'legR', 'foot', 'default', 'nonsense',
] as const;

const RAIL_CODES = new Set(
  POKE_REACTION_SFX.flatMap((sfx) => Object.values(sfx.takes).map((take) => take!.code)),
);
const FEMALE_OH = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'female')!;
const MALE_OH = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'male')!;

let store: Map<string, string>;

function poison(key: string, value: string): void {
  store.set(key, value);
}

beforeEach(() => {
  store = new Map<string, string>();
  (globalThis as { localStorage?: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => store.clear(),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() { return store.size; },
  } as Storage;
  resetCmaReactionPicks();
  forgetCmaReactionPickCache();
});

afterEach(() => {
  resetCmaReactionPicks();
  forgetCmaReactionPickCache();
  delete (globalThis as { localStorage?: Storage }).localStorage;
});

describe('a stale poke-voice pin cannot survive a catalogue change', () => {
  it('deletes the old v1 key on read and never migrates its value', () => {
    // The owner's browser may still hold the pre-renumber key. It must not be
    // parsed at all — CMA00354 is enough to reproduce "still the old voice".
    poison('amoji.pokeVoice.v1', '"CMA00354"');
    expect(POKE_VOICE_LEGACY_KEYS).toContain('amoji.pokeVoice.v1');
    expect(loadPokeVoiceCode('female')).toBeNull();
    expect(store.has('amoji.pokeVoice.v1')).toBe(false);
    expect(store.has(POKE_VOICE_KEY)).toBe(false); // not migrated
    expect(ownerPokeVoicePath('female')).toBeNull();
  });

  it('body poke is chip 2 for female with the old key + deleted clip poisoned', () => {
    poison('amoji.pokeVoice.v1', '"CMA00354"');
    poison(POKE_VOICE_KEY, '"CMA00354"');
    // Old gallery Skip on chip 2 used to fall through to the zone table, whose
    // female head/arms row was CMA00354 on live .378.
    poison(CMA_REACTION_GALLERY_KEY, JSON.stringify({ [FEMALE_OH.code]: 'skip', [MALE_OH.code]: 'skip' }));
    forgetCmaReactionPickCache();

    for (const zone of BODY_ZONES) {
      const path = recordedPokeClip('female', zone);
      expect(path, zone).toContain(FEMALE_OH.file);
      expect(path, zone).not.toContain('CMA00354');
    }
    // The stale v2 value is removed, not quietly kept for the next read.
    expect(store.has(POKE_VOICE_KEY)).toBe(false);
    expect(loadPokeVoiceCode('female')).toBeNull();
  });

  it('body poke is chip 2 for male with the same poisoned browser', () => {
    poison('amoji.pokeVoice.v1', '"CMA00354"');
    poison(POKE_VOICE_KEY, '"CMA00354"');
    poison(CMA_REACTION_GALLERY_KEY, JSON.stringify({ [MALE_OH.code]: 'skip' }));
    forgetCmaReactionPickCache();

    for (const zone of BODY_ZONES) {
      const path = recordedPokeClip('male', zone);
      expect(path, zone).toContain(MALE_OH.file);
      expect(path, zone).not.toContain('CMA00354');
    }
    expect(store.has(POKE_VOICE_KEY)).toBe(false);
  });

  it('a v2 pin to a code that no longer exists fails closed and is removed', () => {
    for (const stale of ['CMA00354', 'CMA99999', 'CMA00621', 'CMA00565', 'CMA00642', 'not json']) {
      store.clear();
      poison(POKE_VOICE_KEY, stale.startsWith('CMA') ? `"${stale}"` : stale);
      expect(loadPokeVoiceCode('female'), stale).toBeNull();
      expect(store.has(POKE_VOICE_KEY), `${stale} must not stay in storage`).toBe(false);
      expect(recordedPokeClip('female', 'head'), stale).toContain(FEMALE_OH.file);
    }
  });
});

describe('every resolvable body voice is a current rail take', () => {
  it('every selected option resolves to its own POKE_REACTION_SFX code', () => {
    for (const option of POKE_VOICE_OPTIONS) {
      expect(RAIL_CODES.has(option.code), `${option.code} is not a rail take`).toBe(true);
      store.clear();
      expect(savePokeVoiceCode(option.code)).toBe(option.code);
      const path = recordedPokeClip(option.gender, 'head');
      expect(path).toBe(cmaReactionPath(option.file));
      const code = path.match(/CMA\d{5}/)?.[0] ?? '';
      expect(RAIL_CODES.has(code), `${code} resolved outside POKE_REACTION_SFX`).toBe(true);
    }
  });

  it('no stale/empty state returns CMA00354 or a non-rail clip', () => {
    const poisoned = [
      '',
      '{}',
      `"${'CMA00354'}"`,
      '"CMA99999"',
      '"CMA00351"', // old per-zone soft-oh, no longer a chip
      '"CMA00318"', // old male effort, no longer a chip
    ];
    for (const raw of poisoned) {
      store.clear();
      if (raw) poison(POKE_VOICE_KEY, raw);
      for (const gender of ['female', 'male'] as const) {
        for (const zone of BODY_ZONES) {
          const path = recordedPokeClip(gender, zone);
          expect(path, `${gender}/${zone} must not be CMA00354`).not.toContain('CMA00354');
          const code = path.match(/CMA\d{5}/)?.[0] ?? '';
          expect(RAIL_CODES.has(code), `${gender}/${zone} → ${code} outside the rail`).toBe(true);
        }
      }
    }
  });
});
