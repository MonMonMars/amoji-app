/**
 * Owner 2026-12-07 (Part B):
 *
 *   "For those idle button inside the BUTTON at the left, please release them
 *    out and just simply show them all at the left and I scroll up down to
 *    select, no need hide inside the button, same to the voice in the right
 *    side, releaset them out and easier for me to select."
 *
 * These tests pin the release: both numbered columns are rendered ALWAYS, with
 * no expand/collapse control, every chip keeps its number + accessible name,
 * and a PC wheel notch moves the column through the shared `handleColumnWheel`
 * policy.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

import ChatIdlePokeRails from '../components/ChatIdlePokeRails';
import { chatRailLayout, rectsIntersect } from '../lib/chat-rails-geometry';
import { listIdlePickerRows } from '../lib/idle-chat-picker';
import { deletedIdleRailNumbers, visibleIdleRailNumbers } from '../lib/idle-rail-prune';
import { pokeVoiceChipsFor } from '../lib/poke-speech';
import { t, type Lang } from '../lib/prefs';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');
const noop = () => undefined;

function markup(lang: Lang = 'en', gender: 'female' | 'male' = 'female') {
  return renderToStaticMarkup(
    <ChatIdlePokeRails
      lang={lang}
      gender={gender}
      pinnedClipId={null}
      onPick={noop}
      onAuto={noop}
      onPokeVoice={noop}
    />,
  );
}

describe('both rails are released — never behind a button', () => {
  it('renders two always-visible columns with no expand/collapse control', () => {
    const html = markup();
    expect(html).toContain('data-testid="chat-rails-idle"');
    expect(html).toContain('data-testid="chat-rails-poke"');
    // Explicit marker: there is no gate to open.
    expect((html.match(/data-rail-gate="none"/g) ?? [])).toHaveLength(2);

    const src = read('components/ChatIdlePokeRails.tsx');
    // No disclosure wiring anywhere in the rail.
    expect(src).not.toContain('aria-expanded');
    expect(src).not.toContain('aria-controls');
    expect(src).not.toContain('setOpen');
    expect(src).not.toContain('chat-rail-toggle');
    expect(src).not.toMatch(/Expand|Collapse/);
  });

  it('keeps his five idle chips, numbered and labelled, and deletes the rest', () => {
    const rows = listIdlePickerRows();
    // The committed 27-row ship set is untouched data…
    expect(rows).toHaveLength(27);
    const html = markup('en');
    // …but the owner deleted every pose except 1, 2, 7, 10 and 19 (J-131).
    const kept = visibleIdleRailNumbers();
    expect(kept).toEqual([1, 2, 7, 10, 19]);
    for (const n of kept) {
      expect(html, `chip ${n}`).toContain(`data-testid="chat-rail-idle-${n}"`);
      expect(html, `chip ${n} badge`).toContain(`data-idle-rail-chip="${n}"`);
      const row = rows[n - 1]!;
      const label = t('en', 'chatRailsIdleAria', {
        n: String(n),
        name: t('en', row.nameKey),
        purpose: t('en', row.purposeKey),
      });
      expect(html, `chip ${n} aria`).toContain(label);
    }
    for (const n of deletedIdleRailNumbers()) {
      expect(html, `deleted chip ${n}`).not.toContain(`data-testid="chat-rail-idle-${n}"`);
    }
  });

  it('keeps the poke numbers he spoke (2/4/5/7/9/11/12) and appends 13…16', () => {
    const chips = pokeVoiceChipsFor('female');
    expect(chips.map((c) => c.n)).toEqual([2, 4, 5, 7, 9, 11, 12, 13, 14, 15]);
    const html = markup();
    for (const chip of chips) {
      expect(html).toContain(`data-testid="chat-rail-poke-${chip.n}"`);
      expect(html).toContain(`data-poke-number="${chip.n}"`);
      expect(html).toContain(`data-poke-number-badge="${chip.n}"`);
      expect(html).toContain(t('en', 'chatRailsPokeAria', { n: String(chip.n) }));
    }
    for (const retired of [1, 3, 6, 8, 10]) {
      expect(html).not.toContain(`data-testid="chat-rail-poke-${retired}"`);
      expect(html).not.toContain(`data-poke-number="${retired}"`);
    }
    expect(html).toContain('data-poke-number="13"');
    expect(html).toContain('data-poke-number="15"');
    // `hey` (#16) is male-only, so the female rail never paints it.
    expect(html).not.toContain('data-testid="chat-rail-poke-16"');
  });

  it('scrolls each column with the shared vertical wheel policy', () => {
    const src = read('components/ChatIdlePokeRails.tsx');
    expect(src).toContain("from '../lib/wheel-nav'");
    expect(src).toContain('handleColumnWheel');
    // The listener must be non-passive (so preventDefault can work) and removed
    // on unmount — no leaked wheel handlers.
    expect(src).toContain('{ passive: false }');
    expect(src).toContain("removeEventListener('wheel'");
    // Touch scrolling is declared, not left to the browser default.
    expect(read('app/globals.css')).toMatch(/\.chat-rail-scroll\s*{[\s\S]*touch-action:\s*pan-y;/);
  });
});

describe('released rails still never cover her or the composer', () => {
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [390, 844],
    [430, 932],
    [1440, 900],
  ] as const) {
    it(`keeps both columns out of the character and the composer at ${width}×${height}`, () => {
      const layout = chatRailLayout({ width, height });
      expect(rectsIntersect(layout.leftHit, layout.characterColumn), 'left rail covers her').toBe(false);
      expect(rectsIntersect(layout.rightHit, layout.characterColumn), 'right rail covers her').toBe(false);
      // The column band ends at least the composer clear-zone above the bottom.
      const railBottom = layout.columnTop + layout.columnHeight;
      expect(height - railBottom).toBeGreaterThanOrEqual(72);
      // A narrow column, never the whole viewport.
      expect(layout.leftHit.width).toBeLessThanOrEqual(44);
      expect(layout.rightHit.width).toBeLessThanOrEqual(44);
      // It scrolls its own content instead of growing into the avatar.
      expect(layout.columnHeight).toBeLessThan(height);
    });
  }
});
