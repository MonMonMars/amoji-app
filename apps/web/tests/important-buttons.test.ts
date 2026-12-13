/**
 * J-116 — the important buttons are ONE shared, designed control.
 *
 * Owner 2026-12-13, verbatim:
 *   「the character selection page, the back on top and confirm button on
 *   bottom, both are very important buttons, please unify the style of these
 *   important button, use a more detail graphic designed button and in colored
 *   button with shading and proper icon. and add press down effect when press
 *   on it. so do all important confirm button, exist button , close pop up
 *   button. etc.」
 *
 * This test pins the shared component at every important site so a future
 * agent cannot quietly re-inline a one-off pill: select Back (top), select
 * START / Change (bottom), and all five popup Close controls. It also pins
 * the real press state in CSS (transform + inset shadow) and the
 * `prefers-reduced-motion` branch.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const component = read('components/ImportantButton.tsx');
const board = read('components/SelectionBoard.tsx');
const css = read('app/globals.css');

const POPUPS = [
  { file: 'components/SettingsSheet.tsx', label: "t(lang, 'close')" },
  { file: 'components/ReportDialog.tsx', label: "t(lang, 'reportCancel')" },
  { file: 'components/MiniGamePicker.tsx', label: 'ui.close' },
  { file: 'components/CrisisHelplineDialog.tsx', label: 'copy.popupClose' },
  { file: 'components/WardrobeSwap.tsx', label: 'copy.collapse' },
] as const;

describe('J-116 — one designed important button', () => {
  it('is one real, accessible component with an icon and a shared class', () => {
    expect(component).toContain('<button');
    expect(component).not.toContain('role="button"');
    expect(component).toContain("'aria-label': string");
    expect(component).toContain('aria-label={ariaLabel}');
    expect(component).toContain('important-btn important-btn--');
    expect(component).toContain('<svg');
    // One design source, not the old ui-btn/primary/embossed mix.
    expect(component).not.toContain('ui-btn');
    expect(component).not.toContain('fx-start');
  });

  it('is used for select Back (top) and select START/Change (bottom)', () => {
    expect(board).toContain("import ImportantButton from './ImportantButton'");
    // Back
    expect(board).toContain('data-testid="select-back"');
    expect(board).toContain('icon="back"');
    expect(board).toContain('variant="back"');
    // Confirm
    expect(board).toContain('data-testid="selection-confirm-cta"');
    expect(board).toContain('icon="confirm"');
    expect(board).toContain('accent={character.accent}');
    // The old hand-rolled style is retired from these controls.
    expect(board).not.toContain('fx-start');
  });

  it('is used for every popup Close control, with an icon and a name', () => {
    for (const popup of POPUPS) {
      const src = read(popup.file);
      expect(src, `${popup.file}: imports the shared button`).toContain(
        "import ImportantButton from './ImportantButton'",
      );
      expect(src, `${popup.file}: renders the shared button`).toContain('<ImportantButton');
      expect(src, `${popup.file}: carries the close icon`).toContain('icon="close"');
      expect(src, `${popup.file}: uses the close face`).toContain('variant="close"');
      expect(src, `${popup.file}: keeps its accessible name`).toContain(`aria-label={${popup.label}}`);
      // A bare glyph is not an accessible close control.
      expect(src, `${popup.file}: no bare close glyph`).not.toContain('>✕</button>');
      expect(src, `${popup.file}: no bare close glyph`).not.toContain('>×</button>');
    }
  });

  it('has a real press-down state and honours reduced motion', () => {
    expect(css).toContain('.important-btn:active');
    const active = css.slice(css.indexOf('.important-btn:active'));
    expect(active).toContain('transform: translateY(3px) scale(0.97)');
    expect(active).toContain('inset 0 4px 9px');
    // Focus is visible, not just a colour change.
    expect(css).toContain('.important-btn:focus-visible');
    // Reduced motion keeps feedback but removes the movement.
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)', css.indexOf('.important-btn:disabled')));
    expect(reduced).toContain('.important-btn');
    expect(reduced).toContain('transform: none');
    expect(reduced).toContain('.important-btn:active');
  });

  it('pins the designed face: colour, shading, size and icon', () => {
    expect(css).toContain('background-color: var(--imp-accent)');
    expect(css).toContain('linear-gradient(');
    expect(css).toContain('inset 0 1px 0 rgba(255, 255, 255, 0.92)');
    expect(css).toContain('inset 0 -3px 6px rgba(45, 20, 60, 0.34)');
    expect(css).toContain('.important-btn--sm');
    expect(css).toContain('.important-btn--md');
    expect(css).toContain('.important-btn--lg');
    expect(component).toContain('<svg');
  });
});
