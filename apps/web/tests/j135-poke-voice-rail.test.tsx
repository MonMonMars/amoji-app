/**
 * J-135 — the poke voice rail on the RIGHT of the chat room, pruned to the
 * owner's keep list.
 *
 * Owner 2026-12-13, verbatim:
 *
 *   「the poke voice in the right, you still didn't delet yet」
 *
 * The instruction he was referring to, verbatim:
 *
 *   「Following are more comments on the right side in chat room, poke voice,
 *    but you can do them later... 1. keep 2, delete 3, keep 4, keep 5, delete
 *    6, keep 7, delete 8, keep 9, delete 10, keep 11, keep 12. 2. all the VXX
 *    are the same voices, please delete all VXX. 3. add more voice in here and
 *    allow scrolling, I will select」
 *
 * And how numbering should behave, verbatim:
 *
 *   「keep the voice number I selected, delete the one I say delete, and no
 *    need gap. add new ones follow the biggest number」
 *
 * These assertions are on the PAINTED rail (`ChatIdlePokeRails`), not on the
 * data function, because "still didn't delete" is a claim about what he sees.
 *
 * Old → current, so the next "delete N" cannot be guessed wrong again:
 *   #2  oh     CMA00480 / CMA00560 → #2 (kept; body-poke default)
 *   #4  gasp   CMA00483            → #4
 *   #5  ah     CMA00557            → #5
 *   #7  ow     CMA00500 / CMA00561 → #7
 *   #9  giggle CMA00364            → #9
 *   #11 um     CMA00363            → #11
 *   #12 wow    CMA00366            → #12
 *   NEW gasp · Woven   CMA00360    → #13
 *   NEW giggle · Light CMA00353    → #14
 *   NEW what  CMA00490 / CMA00550  → #15
 *   NEW hey   CMA00495 (male only) → #16
 *
 * J-137 restored the numbers he spoke after J-135 briefly renumbered the
 * survivors 1…11. #1/#3/#6/#8/#10 stay retired; the appended voices follow the
 * biggest kept number (#12).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

import ChatIdlePokeRails from '../components/ChatIdlePokeRails';
import {
  POKE_RAIL_ADDED_TAKES,
  POKE_RAIL_DELETED_TAKES,
  POKE_RAIL_KEEP_TAKES,
  POKE_RAIL_RETIRED_NUMBERS,
  POKE_REACTION_SFX,
  buildPokeRail,
} from '../lib/cma-reaction-gallery';
import {
  POKE_VOICE_KEY,
  POKE_VOICE_LEGACY_KEYS,
  loadPokeVoiceCode,
  savePokeVoiceCode,
} from '../lib/poke-voice-picker';
import { POKE_VOICE_CHIPS } from '../lib/poke-speech';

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
});

afterEach(() => vi.unstubAllGlobals());

function rail(gender: 'female' | 'male') {
  return renderToStaticMarkup(
    <ChatIdlePokeRails
      lang="en"
      gender={gender}
      pinnedClipId={null}
      onPick={() => {}}
      onAuto={() => {}}
      onPokeVoice={() => {}}
    />,
  );
}

const paintedCodes = (html: string) =>
  [...html.matchAll(/data-poke-code="([^"]+)"/g)].map((m) => m[1]);
const paintedNumbers = (html: string) =>
  [...html.matchAll(/data-poke-number="(\d+)"/g)].map((m) => Number(m[1]));

/**
 * The EXACT rail, written out. A future agent who quietly re-adds a voice the
 * owner deleted has to edit this list, and the reason is right above it.
 */
const FEMALE_RAIL = [
  'CMA00480', // #2  oh      — kept, body-poke default
  'CMA00483', // #4  gasp    — kept
  'CMA00557', // #5  ah      — kept
  'CMA00500', // #7  ow      — kept
  'CMA00364', // #9  giggle  — kept
  'CMA00363', // #11 um      — kept
  'CMA00366', // #12 wow     — kept
  'CMA00360', // #13 gasp · Woven   — appended from the library
  'CMA00353', // #14 giggle · Light — appended from the library
  'CMA00490', // #15 what           — appended from the library
] as const;

const MALE_RAIL = [
  'CMA00560', // #2  oh
  'CMA00561', // #7  ow
  'CMA00550', // #15 what
  'CMA00495', // #16 hey — male-only, so a female character never sees it
] as const;

describe('the painted rail is exactly the keep list + the appended library voices', () => {
  it('paints every kept / appended take, in order, for a female companion', () => {
    expect(paintedCodes(rail('female'))).toEqual([...FEMALE_RAIL]);
  });

  it('paints the male takes only — availability, never a silent chip', () => {
    expect(paintedCodes(rail('male'))).toEqual([...MALE_RAIL]);
  });

  it('paints none of the four voices he deleted (3, 6, 8, 10)', () => {
    for (const gender of ['female', 'male'] as const) {
      const html = rail(gender);
      const codes = paintedCodes(html);
      for (const deleted of POKE_RAIL_DELETED_TAKES) {
        expect(codes, `${gender} paints deleted ${deleted}`).not.toContain(deleted);
      }
      // The exact codes behind old chips 3 / 6 / 8 / 10, spelled out so the
      // "which four" question can never be reopened by accident.
      for (const gone of ['CMA00496', 'CMA00498', 'CMA00469', 'CMA00645', 'CMA00623', 'CMA00566', 'CMA00350']) {
        expect(codes, `${gender} paints ${gone}`).not.toContain(gone);
      }
      for (const family of ['huh', 'argh', 'ouch', 'ha', 'smile']) {
        expect(html, `${gender} paints family ${family}`).not.toContain(`data-poke-family="${family}"`);
      }
    }
  });

  it('never paints a V-numbered library row (owner: delete all VXX)', () => {
    for (const gender of ['female', 'male'] as const) {
      const html = rail(gender);
      expect(html).not.toContain('chat-dense-voice');
      expect(html).not.toContain('data-voice-lib-key');
      expect(html).not.toMatch(/>V\d+</);
    }
  });
});

describe('numbering', () => {
  it('keeps the numbers he spoke (2/4/5/7/9/11/12) and appends 13…16', () => {
    expect(paintedNumbers(rail('female'))).toEqual([2, 4, 5, 7, 9, 11, 12, 13, 14, 15]);
    expect(paintedNumbers(rail('male'))).toEqual([2, 7, 15, 16]);
    expect(POKE_REACTION_SFX.map((s) => s.n)).toEqual([2, 4, 5, 7, 9, 11, 12, 13, 14, 15, 16]);
  });

  it('leaves the deleted slots empty — never paints 1, 3, 6, 8 or 10', () => {
    for (const gender of ['female', 'male'] as const) {
      const html = rail(gender);
      for (const retired of POKE_RAIL_RETIRED_NUMBERS) {
        expect(html, `${gender} paints retired ${retired}`).not.toContain(`data-poke-number="${retired}"`);
        expect(html, `${gender} badge ${retired}`).not.toContain(`data-poke-number-badge="${retired}"`);
      }
    }
    expect([...POKE_RAIL_RETIRED_NUMBERS]).toEqual([1, 3, 6, 8, 10]);
  });

  it('appends the library voices after the biggest kept number, with no gap', () => {
    expect(POKE_RAIL_KEEP_TAKES).toHaveLength(7);
    expect(POKE_RAIL_ADDED_TAKES).toHaveLength(4);
    expect(POKE_REACTION_SFX).toHaveLength(11);
    const highestKept = Math.max(...POKE_RAIL_KEEP_TAKES.map((s) => s.n));
    expect(highestKept).toBe(12);
    expect(POKE_RAIL_ADDED_TAKES.map((s) => s.n)).toEqual([13, 14, 15, 16]);
    for (let i = 1; i < POKE_RAIL_ADDED_TAKES.length; i++) {
      expect(POKE_RAIL_ADDED_TAKES[i]!.n).toBe(POKE_RAIL_ADDED_TAKES[i - 1]!.n + 1);
    }
  });
});

describe('the keep list is identity-based, not index-based', () => {
  it('keeps the same speakers and the same numbers when the input order is reversed', () => {
    const reversed = buildPokeRail([...POKE_RAIL_KEEP_TAKES].reverse());
    const codesOf = (list: ReturnType<typeof buildPokeRail>) =>
      list
        .flatMap((sfx) => [sfx.takes.female?.code, sfx.takes.male?.code])
        .filter((c): c is string => Boolean(c))
        .sort();
    expect(codesOf(reversed)).toEqual(
      codesOf(buildPokeRail([...POKE_RAIL_KEEP_TAKES])),
    );
    // The numbers travel with the seed, so reversing cannot renumber anyone.
    expect(reversed.map((sfx) => sfx.n)).toEqual(POKE_RAIL_KEEP_TAKES.map((s) => s.n));
    expect(reversed[0]!.family).toBe('oh');
    expect(reversed.at(-1)!.family).toBe('wow');
  });

  it('rejects a duplicated number instead of painting two chips with one face', () => {
    expect(() =>
      buildPokeRail([
        { n: 2, family: 'oh', female: 'CMA00480' },
        { n: 2, family: 'gasp', female: 'CMA00483' },
      ]),
    ).toThrow(/duplicated/);
  });

  it('never lets a seed name a take the owner deleted', () => {
    const seeded = [...POKE_RAIL_KEEP_TAKES, ...POKE_RAIL_ADDED_TAKES].flatMap((s) => [
      s.female,
      s.male,
    ]);
    for (const deleted of POKE_RAIL_DELETED_TAKES) {
      expect(seeded, `${deleted} is in a seed`).not.toContain(deleted);
    }
  });
});

describe('a stale saved pick cannot resurrect a deleted voice', () => {
  it('drops the v2 generation on sight instead of migrating it', () => {
    storage.setItem('amoji.pokeVoice.v2', 'CMA00480');
    expect(loadPokeVoiceCode('female')).toBeNull();
    // Deleted, not merely ignored: the next read cannot see it either.
    expect(storage.getItem('amoji.pokeVoice.v2')).toBeNull();
  });

  it('drops a live-generation pin that names a take he deleted', () => {
    for (const dead of ['CMA00496', 'CMA00469', 'CMA00623', 'CMA00350', 'CMA00354']) {
      storage.clear();
      storage.setItem(POKE_VOICE_KEY, dead);
      expect(loadPokeVoiceCode('female'), dead).toBeNull();
      expect(storage.getItem(POKE_VOICE_KEY), `${dead} stayed in storage`).toBeNull();
    }
  });

  it('still round-trips a live take, so a tap keeps persisting', () => {
    expect(savePokeVoiceCode('CMA00483')).toBe('CMA00483');
    expect(storage.getItem(POKE_VOICE_KEY)).toBe('CMA00483');
    expect(loadPokeVoiceCode('female')).toBe('CMA00483');
    // And every painted chip is a live pin target.
    const live = new Set(
      POKE_VOICE_CHIPS.flatMap((c) => [c.takes.female?.code, c.takes.male?.code]).filter(Boolean),
    );
    for (const code of [...FEMALE_RAIL, ...MALE_RAIL]) expect(live.has(code), code).toBe(true);
  });

  it('writes the v3 key and keeps every older generation in the drop list', () => {
    expect(POKE_VOICE_KEY).toBe('amoji.pokeVoice.v3');
    expect(POKE_VOICE_LEGACY_KEYS).toContain('amoji.pokeVoice.v1');
    expect(POKE_VOICE_LEGACY_KEYS).toContain('amoji.pokeVoice.v2');
    expect(POKE_VOICE_LEGACY_KEYS).not.toContain(POKE_VOICE_KEY);
  });
});

describe('one scrollable column, one tap to audition', () => {
  it('is a single vertically scrolling column', () => {
    const html = rail('female');
    expect((html.match(/data-testid="chat-rails-poke"/g) ?? [])).toHaveLength(1);
    const tag = html.slice(Math.max(0, html.indexOf('data-testid="chat-rails-poke"') - 400));
    expect(tag).toContain('chat-rail-scroll');
    expect(tag).toContain('overflow-y-auto');
    expect(tag).toContain('overscroll-contain');
  });

  it('renders each chip as its own button with the owner-facing number', () => {
    const html = rail('female');
    expect((html.match(/data-poke-rail-chip=/g) ?? [])).toHaveLength(FEMALE_RAIL.length);
    for (const n of [2, 4, 5, 7, 9, 11, 12, 13, 14, 15]) {
      expect(html).toContain(`data-poke-number-badge="${n}"`);
    }
    // #2 is still the body-poke default family, whatever else moves.
    expect(html).toContain('data-poke-voice-default="1"');
  });
});
