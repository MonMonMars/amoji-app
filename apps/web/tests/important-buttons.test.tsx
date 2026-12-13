/**
 * J-116 — one button system for IMPORTANT actions.
 *
 * The owner asked for the select back / confirm pair, and every other
 * consequential confirm, exit and close-popup control, to share one detailed
 * coloured button with a real pressed state. These tests pin the shared
 * component, its press wiring, the 44 px target, the reduced-motion path, and
 * the fact that each converted action is rendered by <ImportantButton> rather
 * than another hand-rolled <button> with ad-hoc classes.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ImportantButton, {
  IMPORTANT_ACTION_VARIANTS,
  IMPORTANT_DEFAULT_ICON,
  nextImportantPressed,
} from '../components/ImportantButton';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');
const css = read('app/globals.css');

/** Every important action that must be rendered by the shared component. */
const SHARED_ACTIONS = [
  { file: 'components/SelectionBoard.tsx', marker: 'data-testid="select-back"', action: 'back' },
  { file: 'components/SelectionBoard.tsx', marker: 'data-testid="selection-confirm-cta"', action: 'primary' },
  { file: 'components/SettingsSheet.tsx', marker: 'ref={settingsCloseRef}', action: 'close' },
  { file: 'components/PreChatAudioGate.tsx', marker: 'data-testid="pre-chat-audio-back"', action: 'back' },
  { file: 'components/PreChatAudioGate.tsx', marker: 'data-testid="pre-chat-enter-chat"', action: 'primary' },
  { file: 'components/LegalGate.tsx', marker: 'data-testid="legal-accept"', action: 'primary' },
  { file: 'components/ReportDialog.tsx', marker: 'ref={closeRef}', action: 'close' },
  { file: 'components/ReportDialog.tsx', marker: 'data-testid="report-submit"', action: 'primary' },
  { file: 'components/CrisisHelplineDialog.tsx', marker: 'ref={closeRef}', action: 'close' },
  { file: 'components/CrisisHelplineDialog.tsx', marker: 'data-testid="crisis-dialog-close"', action: 'close' },
  { file: 'components/MiniGamePicker.tsx', marker: 'ref={pickerCloseRef}', action: 'close' },
  { file: 'components/StorySetupPanel.tsx', marker: 'data-testid="story-start"', action: 'primary' },
  { file: 'components/QuickSetup.tsx', marker: 'data-testid={backTestId}', action: 'back' },
  { file: 'components/QuickSetup.tsx', marker: 'data-testid="setup-start"', action: 'primary' },
  { file: 'app/page.tsx', marker: 'data-testid="splash-start"', action: 'primary' },
] as const;

describe('ImportantButton — the shared important-action control', () => {
  it('renders every variant with the shared class, action marker and a real icon', () => {
    for (const variant of IMPORTANT_ACTION_VARIANTS) {
      const html = renderToStaticMarkup(
        <ImportantButton variant={variant}>Continue</ImportantButton>,
      );
      expect(html).toContain(`important-btn important-btn--${variant}`);
      expect(html).toContain(`data-important-action="${variant}"`);
      expect(html).toContain('data-pressed="false"');
      expect(html).toContain('type="button"');
      // Inline 24 px stroke SVG, matching ArcFan / StatusPlate (no emoji).
      expect(html).toContain('important-btn__icon');
      expect(html).toContain('<svg');
      expect(html).toContain('stroke="currentColor"');
      expect(html).toContain('important-btn__label');
      expect(html).toContain('Continue');
      if (IMPORTANT_DEFAULT_ICON[variant]) {
        expect(html).toContain('aria-hidden="true"');
      }
    }
  });

  it('keeps the label semantics and a caller-supplied accent on primary', () => {
    const html = renderToStaticMarkup(
      <ImportantButton variant="primary" accent="#38bdf8" aria-label="Start the chat">
        START
      </ImportantButton>,
    );
    expect(html).toContain('aria-label="Start the chat"');
    expect(html).toContain('--important-accent:#38bdf8');
  });

  it('close-popup is a 44 px icon-only key, with the label still exposed', () => {
    const html = renderToStaticMarkup(<ImportantButton variant="close" aria-label="Close" />);
    expect(html).toContain('data-icon-only');
    expect(html).toContain('aria-label="Close"');
    expect(css).toContain('.important-btn[data-icon-only]');
    expect(css).toContain('width: 2.75rem');
  });

  it('icon override null removes the glyph (back/danger can be text-only)', () => {
    const html = renderToStaticMarkup(
      <ImportantButton variant="danger" icon={null}>Discard</ImportantButton>,
    );
    expect(html).not.toContain('important-btn__icon');
    expect(html).toContain('Discard');
  });

  it('renders the disabled state natively', () => {
    const html = renderToStaticMarkup(
      <ImportantButton variant="primary" disabled>Go</ImportantButton>,
    );
    expect(html).toContain('disabled=""');
  });
});

describe('ImportantButton — press state is wired, not CSS-only', () => {
  it('pins the press rule, including disabled and every release path', () => {
    expect(nextImportantPressed(false, 'down')).toBe(true);
    expect(nextImportantPressed(true, 'down')).toBe(true);
    expect(nextImportantPressed(true, 'up')).toBe(false);
    expect(nextImportantPressed(true, 'leave')).toBe(false);
    expect(nextImportantPressed(true, 'cancel')).toBe(false);
    expect(nextImportantPressed(true, 'blur')).toBe(false);
    expect(nextImportantPressed(false, 'key-down')).toBe(true);
    expect(nextImportantPressed(true, 'key-up')).toBe(false);
    // Disabled never presses, whichever input asks.
    expect(nextImportantPressed(false, 'down', true)).toBe(false);
    expect(nextImportantPressed(false, 'key-down', true)).toBe(false);
  });

  it('wires pointer + keyboard handlers to the pressed attribute', () => {
    const src = read('components/ImportantButton.tsx');
    expect(src).toContain('onPointerDown={handlePointerDown}');
    expect(src).toContain('onPointerUp={handlePointerUp}');
    expect(src).toContain('onPointerLeave={handlePointerLeave}');
    expect(src).toContain('onPointerCancel={handlePointerCancel}');
    expect(src).toContain('onKeyDown={handleKeyDown}');
    expect(src).toContain('onKeyUp={handleKeyUp}');
    expect(src).toContain("data-pressed={pressed ? 'true' : 'false'}");
    expect(src).toContain("nextImportantPressed(prev, 'down', disabled)");
    expect(src).toContain("nextImportantPressed(prev, 'key-down', disabled)");
    // The depressed styling hangs off that attribute as well as :active.
    expect(css).toContain(".important-btn[data-pressed='true']");
    expect(css).toMatch(
      /\.important-btn:active,[\s\S]{0,120}\.important-btn\[data-pressed='true'\][\s\S]{0,160}translateY\(3px\)/,
    );
  });

  it('disabled never depresses (CSS guard + native disabled)', () => {
    expect(css).toContain('.important-btn:disabled:active');
    expect(css).toContain(".important-btn:disabled[data-pressed='true']");
    // Native disabled is what stops the handler from firing at all.
    const html = renderToStaticMarkup(
      <ImportantButton variant="primary" disabled>Go</ImportantButton>,
    );
    expect(html).toContain('disabled=""');
  });
});

describe('ImportantButton — target, reduced motion and colour tokens', () => {
  it('is at least 44 × 44 px and has no double-tap delay', () => {
    const block = css.slice(
      css.indexOf('.important-btn {'),
      css.indexOf('.important-btn__icon'),
    );
    expect(block).toContain('min-width: 2.75rem'); // 44 px
    expect(block).toContain('min-height: 2.75rem'); // 44 px
    expect(block).toContain('touch-action: manipulation');
    expect(block).toContain('-webkit-tap-highlight-color: transparent');
  });

  it('respects prefers-reduced-motion but keeps a visible pressed state', () => {
    const reduceAt = css.indexOf(
      '@media (prefers-reduced-motion: reduce)',
      css.indexOf('.important-btn {'),
    );
    expect(reduceAt).toBeGreaterThan(-1);
    const reduceBlock = css.slice(reduceAt, reduceAt + 700);
    expect(reduceBlock).toContain('.important-btn { transition: none; }');
    expect(reduceBlock).toContain(".important-btn[data-pressed='true']");
    expect(reduceBlock).toContain('transform: none');
    expect(reduceBlock).toContain('filter: brightness(0.78)');
    expect(reduceBlock).toContain('inset 0 4px 9px');
  });

  it('keeps coloured fills with shading, a moulded gloss and a per-variant edge', () => {
    expect(css).toContain('background-image: linear-gradient(');
    expect(css).toContain('.important-btn::before');
    expect(css).toContain('.important-btn--primary');
    expect(css).toContain('.important-btn--back');
    expect(css).toContain('.important-btn--danger');
    expect(css).toContain('.important-btn--close');
    expect(css).toContain('--important-edge');
    expect(css).toContain('0 4px 0 var(--important-edge)');
  });

  it('leaves the old one-off CTA styles deleted (no dead CSS)', () => {
    expect(css).not.toContain('.fx-start {');
    expect(css).not.toContain('splash-start-pulse');
  });
});

describe('Important actions all use the shared component', () => {
  it('pins the converted list (a new bespoke confirm/back/close fails this)', () => {
    expect(SHARED_ACTIONS.length).toBeGreaterThanOrEqual(14);

    for (const { file, marker, action } of SHARED_ACTIONS) {
      const src = read(file);
      expect(src, `${file} imports ImportantButton`).toMatch(
        /from '(\.\/|\.\.\/components\/)ImportantButton'/,
      );

      const at = src.indexOf(marker);
      expect(at, `${file} contains ${marker}`).toBeGreaterThan(-1);
      const open = src.lastIndexOf('<', at);
      expect(src.slice(open, open + 20), `${file}: ${marker}`).toContain('<ImportantButton');

      // No hand-rolled <button> may still own that action.
      const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      expect(src, `${file}: ${marker} is not a bespoke button`).not.toMatch(
        new RegExp(`<button[^>]{0,240}${escaped}`),
      );
      // And its variant matches the action it performs.
      const element = src.slice(open, open + 400);
      expect(element, `${file}: ${marker} variant`).toContain(`variant="${action}"`);
    }
  });

  it('does not repaint chips, toggles or rail items with the important style', () => {
    // The shared class must not leak into small non-consequential controls.
    for (const file of [
      'components/SelectTopBars.tsx',
      'components/TtsVoiceRow.tsx',
      'components/EmotionClipRow.tsx',
      'components/ArcFan.tsx',
      'components/selectors.tsx',
    ]) {
      expect(read(file), file).not.toContain('important-btn');
    }
  });
});
