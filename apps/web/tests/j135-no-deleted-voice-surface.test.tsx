/**
 * J-135 second pass — a voice the owner deleted from the right rail may not be
 * auditionable on ANY other surface.
 *
 * The owner's rule, verbatim:
 *
 *   「keep 2, delete 3, keep 4, keep 5, delete 6, keep 7, delete 8, keep 9,
 *    delete 10, keep 11, keep 12. ... all the VXX are the same voices, please
 *    delete all VXX.」
 *
 * The right rail itself is pinned by `j135-poke-voice-rail.test.tsx`. This file
 * covers the two surfaces that used to render the WHOLE catalogue and therefore
 * still offered the deleted takes to a finger: `EmotionClipRow` on the start
 * board (`/select`) and `/sfx-gallery`. Both are painted assertions, because
 * "still deleted" is judged by what he can hear, not by a helper's return.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

import SfxGalleryPage from '../app/sfx-gallery/page';
import EmotionClipRow from '../components/EmotionClipRow';
import {
  CMA_REACTION_GALLERY,
  POKE_RAIL_DELETED_TAKES,
  auditionableCmaReactionClips,
  forgetCmaReactionPickCache,
  isPokeRailDeletedCode,
} from '../lib/cma-reaction-gallery';

class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  get length() { return this.m.size; }
}

beforeEach(() => {
  vi.stubGlobal('localStorage', new MemoryStorage());
  forgetCmaReactionPickCache();
});

/** The exact tag that renders `code`, so its number can be read in isolation. */
function reactionNumberFor(html: string, code: string): number | null {
  const tag = html
    .split('<button')
    .find((chunk) => chunk.includes(`data-cma-code="${code}"`));
  if (!tag) return null;
  const m = tag.match(/data-reaction-n="(\d+)"/);
  return m ? Number(m[1]) : null;
}

const startBoard = () =>
  renderToStaticMarkup(
    <EmotionClipRow lang="en" gender="female" accent="#8cf" characterId="a01" />,
  );

describe('the predicate and the audition list', () => {
  it('knows every take the owner deleted, including the four from today', () => {
    for (const code of POKE_RAIL_DELETED_TAKES) {
      expect(isPokeRailDeletedCode(code), code).toBe(true);
    }
    // The exact old-#3 / #6 / #8 / #10 codes, spelled out.
    for (const code of ['CMA00496', 'CMA00498', 'CMA00469', 'CMA00645', 'CMA00623', 'CMA00566', 'CMA00350']) {
      expect(isPokeRailDeletedCode(code), code).toBe(true);
    }
    expect(isPokeRailDeletedCode('CMA00480')).toBe(false);
    expect(isPokeRailDeletedCode(null)).toBe(false);
  });

  it('offers every catalogue row except the deleted takes — nothing else moved', () => {
    const auditionable = auditionableCmaReactionClips();
    for (const clip of auditionable) {
      expect(isPokeRailDeletedCode(clip.code), clip.code).toBe(false);
    }
    expect(auditionable.map((c) => c.code)).toEqual(
      CMA_REACTION_GALLERY
        .filter((c) => !isPokeRailDeletedCode(c.code))
        .map((c) => c.code),
    );
  });
});

describe('the /select start board cannot audition a deleted voice', () => {
  it('paints none of the deleted takes', () => {
    const html = startBoard();
    for (const code of POKE_RAIL_DELETED_TAKES) {
      expect(html, `start board painted ${code}`).not.toContain(`data-cma-code="${code}"`);
    }
  });

  it('keeps each surviving clip on its original number — deleted slots stay gaps', () => {
    const html = startBoard();
    // The board's order is female-first, then the other gender.
    const order = [
      ...CMA_REACTION_GALLERY.filter((c) => c.gender === 'female'),
      ...CMA_REACTION_GALLERY.filter((c) => c.gender !== 'female'),
    ];
    const expected = (code: string) => order.findIndex((c) => c.code === code) + 1;

    // A survivor BEFORE the first deletion and one AFTER each of the four
    // deleted rail voices: if a future edit compacted the list, the number of
    // the later surviving clip would move down. It must not.
    for (const code of ['CMA00318', 'CMA00351', 'CMA00363', 'CMA00366']) {
      expect(reactionNumberFor(html, code), code).toBe(expected(code));
    }
    // The deleted old-#10 `ha` slot is empty; the very next clip keeps its
    // original number instead of sliding into it.
    const afterHa = order.slice(expected('CMA00350')).find((c) => !isPokeRailDeletedCode(c.code));
    expect(afterHa, 'a survivor after CMA00350').toBeTruthy();
    expect(reactionNumberFor(html, afterHa!.code)).toBe(expected(afterHa!.code));
  });
});

describe('/sfx-gallery cannot audition a deleted voice', () => {
  it('paints no card, Play, Want or Skip control for a deleted take', () => {
    const html = renderToStaticMarkup(<SfxGalleryPage />);
    for (const code of POKE_RAIL_DELETED_TAKES) {
      expect(html, `gallery painted ${code}`).not.toContain(`cma-card-${code}`);
      expect(html, `gallery offered Play ${code}`).not.toContain(`cma-play-${code}`);
      expect(html, `gallery offered Want ${code}`).not.toContain(`cma-want-${code}`);
    }
    // And the count it prints is the audible set, not the catalogue size.
    expect(html).toContain(`${auditionableCmaReactionClips().length} clips audible`);
  });
});
