/**
 * Owner 2026-11-30: "while I select the button, you have blocked the view of the
 * character … make the button one by one showing at the chat room, using very
 * small number buttons, at the chat room left side or right side empty space."
 *
 * The r282 idle picker was a `fixed inset-0 z-40` bottom sheet with a dark scrim,
 * which is exactly what covered her. These tests pin the replacement contract:
 *   1. two narrow numbered rails live in the side margin and never intersect the
 *      projected character column at 375×667 / 390×844 / 430×932 / desktop;
 *   2. the visible chip is tiny while the tap target stays ≥ 44×44;
 *   3. every chip has a real, localized accessible name; left group precedes
 *      right group in DOM order (keyboard order);
 *   4. nothing animates (so `prefers-reduced-motion` cannot be ignored).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ChatIdlePokeRails from '../components/ChatIdlePokeRails';
import {
  CHAT_RAIL_METRICS,
  characterColumnWidthPx,
  chatRailLayout,
  railChipPx,
  railHitPx,
  rectsIntersect,
} from '../lib/chat-rails-geometry';
import { listIdlePickerRows } from '../lib/idle-chat-picker';
import { POKE_LINES, POKE_SPEECH_ZONES, POKE_VOICE_CHIPS } from '../lib/poke-speech';
import { LANGS, t } from '../lib/prefs';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

const VIEWPORTS = [
  { name: '375×667', width: 375, height: 667 },
  { name: '390×844', width: 390, height: 844 },
  { name: '430×932', width: 430, height: 932 },
  { name: '1440×900 desktop', width: 1440, height: 900 },
];

const noop = () => undefined;

function markup(lang: 'en' | 'yue' | 'zh' | 'ja', pinnedClipId: string | null = null) {
  return renderToStaticMarkup(
    <ChatIdlePokeRails
      lang={lang}
      pinnedClipId={pinnedClipId}
      onPick={noop}
      onAuto={noop}
      onPokeVoice={noop}
    />,
  );
}

describe('chat rails never cover the character', () => {
  for (const vp of VIEWPORTS) {
    it(`keeps both rails outside the projected character column at ${vp.name}`, () => {
      const l = chatRailLayout({ width: vp.width, height: vp.height });
      // Quote the actual rects in the failure message so a regression says which
      // edge moved, not just "true !== false".
      const detail = JSON.stringify({
        character: l.characterColumn,
        leftChip: l.leftChip,
        rightChip: l.rightChip,
        leftHit: l.leftHit,
        rightHit: l.rightHit,
      });
      expect(rectsIntersect(l.characterColumn, l.leftChip), detail).toBe(false);
      expect(rectsIntersect(l.characterColumn, l.rightChip), detail).toBe(false);
      expect(rectsIntersect(l.characterColumn, l.leftHit), detail).toBe(false);
      expect(rectsIntersect(l.characterColumn, l.rightHit), detail).toBe(false);
      // The projected column is the camera-derived one, not an arbitrary guess.
      expect(l.characterColumn.width).toBeCloseTo(characterColumnWidthPx(vp.height), 6);
    });

    it(`keeps both chips fully on screen at ${vp.name}`, () => {
      const l = chatRailLayout({ width: vp.width, height: vp.height });
      expect(l.leftChip.left).toBeGreaterThanOrEqual(0);
      expect(l.rightChip.left + l.rightChip.width).toBeLessThanOrEqual(vp.width);
      expect(l.columnHeight).toBeGreaterThan(0);
    });
  }

  it('has a genuine margin for the 44px tap column at phone width', () => {
    const l = chatRailLayout({ width: 375, height: 667 });
    expect(l.hitPx).toBe(44);
    // 44px tap column vs the character's left edge — this is the real clearance.
    expect(l.characterColumn.left).toBeGreaterThan(l.leftHit.left + l.leftHit.width);
    expect(l.rightHit.left).toBeGreaterThan(l.characterColumn.left + l.characterColumn.width);
  });

  it('shrink-wraps the chip instead of the tap target on very narrow phones', () => {
    expect(railHitPx(375)).toBe(44);
    expect(railChipPx(375)).toBe(22);
    expect(railHitPx(390)).toBe(44);
    expect(railHitPx(1440)).toBe(44);
    // 320px: the visible chip shrinks first, the tap target stays ~40px.
    expect(railChipPx(320)).toBe(20);
    expect(railHitPx(320)).toBeGreaterThanOrEqual(40);
    const l = chatRailLayout({ width: 320, height: 568 });
    expect(rectsIntersect(l.characterColumn, l.leftHit), JSON.stringify(l)).toBe(false);
    expect(rectsIntersect(l.characterColumn, l.rightHit), JSON.stringify(l)).toBe(false);
  });

  it('respects safe-area insets: the rail band never leaves the viewport', () => {
    // iPhone 14 Pro portrait-ish insets.
    const l = chatRailLayout({ width: 390, height: 844, safeTop: 47, safeBottom: 34, safeLeft: 0, safeRight: 0 });
    expect(l.columnTop).toBe(47 + CHAT_RAIL_METRICS.topClearPx);
    expect(l.columnTop + l.columnHeight).toBeLessThanOrEqual(844 - 34);
  });
});

describe('numbered chips: idle left, poke voice right', () => {
  it('numbers the idle rail 1..N in the stable picker order', () => {
    const rows = listIdlePickerRows();
    expect(rows.length).toBeGreaterThan(4);
    const html = markup('en');
    for (let n = 1; n <= rows.length; n += 1) {
      expect(html, `idle chip ${n}`).toContain(`data-testid="chat-rail-idle-${n}"`);
      expect(html).toContain(`>${n}</span>`);
    }
    expect(html).toContain('data-testid="chat-rail-idle-auto"');
  });

  it('numbers the poke voice rail 1..9, grouped head → side → front', () => {
    expect(POKE_VOICE_CHIPS.map((c) => c.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(POKE_VOICE_CHIPS.map((c) => c.zone)).toEqual([
      'head', 'head', 'head',
      'side', 'side', 'side',
      'front', 'front', 'front',
    ]);
    const html = markup('en');
    for (let n = 1; n <= 9; n += 1) {
      expect(html, `poke chip ${n}`).toContain(`data-testid="chat-rail-poke-${n}"`);
    }
  });

  it('every poke chip maps to exactly one shipped line in every language', () => {
    for (const lang of LANGS.map((l) => l.id)) {
      for (const chip of POKE_VOICE_CHIPS) {
        const bank = POKE_LINES[chip.zone][lang];
        expect(bank[chip.variant], `${chip.zone}.${lang}.${chip.variant}`).toBeTruthy();
      }
    }
    // The numbered list assumes every language has the same bank length.
    for (const zone of POKE_SPEECH_ZONES) {
      const lengths = LANGS.map((l) => POKE_LINES[zone][l.id].length);
      expect(new Set(lengths).size, `${zone} bank length differs by language`).toBe(1);
    }
  });
});

describe('rail accessibility and localisation', () => {
  it('labels both groups and every chip, in the active language', () => {
    const en = markup('en');
    for (const label of [t('en', 'chatRailsGroupIdle'), t('en', 'chatRailsGroupPoke')]) {
      expect(en).toContain(`aria-label="${label}"`);
    }
    const labels = [...en.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1]);
    // 2 group labels + auto + every idle + every poke. All non-empty.
    expect(labels.length).toBeGreaterThanOrEqual(2 + 1 + listIdlePickerRows().length + 9);
    for (const label of labels) expect(label?.trim().length).toBeGreaterThan(0);
    // Each chip names its number.
    for (let n = 1; n <= listIdlePickerRows().length; n += 1) {
      expect(en).toContain(t('en', 'chatRailsIdleAria', { n: String(n), name: listIdlePickerRows()[n - 1]!.shortName }));
    }
  });

  it('is genuinely translated for yue / zh / ja (no English aria labels)', () => {
    for (const lang of ['yue', 'zh', 'ja'] as const) {
      const html = markup(lang);
      expect(html, lang).toContain(t(lang, 'chatRailsGroupIdle'));
      expect(html, lang).toContain(t(lang, 'chatRailsGroupPoke'));
      expect(html, lang).not.toContain('Idle pose 1:');
      expect(html, lang).not.toContain('Poke voice 1:');
    }
    expect(markup('yue')).toContain('閒置姿勢 1：');
  });

  it('marks the pinned chip and the auto state for assistive tech', () => {
    const rows = listIdlePickerRows();
    const pinned = markup('en', rows[2]!.clipId);
    // The chip at position 3 is pressed; the auto chip is not.
    const chip3 = pinned.slice(pinned.indexOf('data-testid="chat-rail-idle-3"'));
    expect(chip3.slice(0, 400)).toContain('aria-pressed="true"');
    const auto = pinned.slice(pinned.indexOf('data-testid="chat-rail-idle-auto"'));
    expect(auto.slice(0, 400)).toContain('aria-pressed="false"');
    expect(markup('en', null)).toMatch(/data-testid="chat-rail-idle-auto"[\s\S]{0,200}aria-pressed="true"/);
  });

  it('keeps a visible focus ring inside the button (never clipped)', () => {
    const src = read('components/ChatIdlePokeRails.tsx');
    // Negative outline offset draws the ring inside the 44px box, so an
    // `overflow` container cannot clip it.
    expect(src).toContain('focus-visible:outline-offset-[-4px]');
    expect(src).toContain('focus-visible:outline-2');
    expect(src).toContain('focus-visible:outline-white');
  });

  it('orders the DOM left group before the right group (keyboard order)', () => {
    const html = markup('en');
    expect(html.indexOf('data-testid="chat-rails-idle"')).toBeLessThan(
      html.indexOf('data-testid="chat-rails-poke"'),
    );
  });
});

describe('rails are passive overlay-free chips', () => {
  const src = read('components/ChatIdlePokeRails.tsx');

  it('does not mount an overlay, sheet, scrim or full-screen dialog', () => {
    expect(src).not.toContain('fixed inset-0');
    expect(src).not.toContain('backdrop-blur');
    expect(src).not.toContain('role="dialog"');
    expect(src).not.toContain('bg-black/45');
  });

  it('passes empty rail space through to the stage (pointer-events)', () => {
    expect(src).toContain('pointer-events-none absolute inset-0');
    expect(src).toContain('pointer-events-auto');
  });

  it('has no entrance animation, so prefers-reduced-motion has nothing to disable', () => {
    expect(src).not.toMatch(/\banimate-/);
    expect(src).not.toMatch(/\btransition-/);
    expect(src).not.toContain('fx-fade-in');
    expect(src).not.toContain('fx-sheet-in');
  });

  it('positions itself from the shared geometry module', () => {
    expect(src).toContain('CHAT_RAIL_METRICS');
    expect(src).toContain('hitMax');
    expect(src).toContain('chipMax');
    expect(src).toContain('env(safe-area-inset-top');
    expect(src).toContain('env(safe-area-inset-bottom');
    expect(src).toContain('env(safe-area-inset-left');
    expect(src).toContain('env(safe-area-inset-right');
  });

  it('the chat room mounts the rails and no longer opens the old sheet', () => {
    const chat = read('app/chat/page.tsx');
    expect(chat).toContain('<ChatIdlePokeRails');
    expect(chat).not.toContain('idlePickerOpen');
    expect(chat).not.toContain('<IdlePickerSheet');
    expect(chat).toContain('playPokeBurst(character.id, prefs.lang, zone, variant)');
  });
});
