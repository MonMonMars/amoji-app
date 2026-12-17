/**
 * J-165 — top Back was a fat md pill; owner: "too large".
 * Icon-only sm (2.5rem circle), same as popup Close chrome.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..');
function read(rel: string): string {
  return readFileSync(join(root, rel), 'utf8');
}

const SITES = [
  { file: 'components/SelectionBoard.tsx', marker: 'data-testid="select-back"' },
  { file: 'components/PreChatAudioGate.tsx', marker: 'data-testid="pre-chat-audio-back"' },
  { file: 'components/QuickSetup.tsx', marker: 'data-testid={backTestId}' },
] as const;

describe('J-165 top Back is compact', () => {
  it('uses ImportantButton sm (icon-only) at every top Back site', () => {
    for (const site of SITES) {
      const src = read(site.file);
      const at = src.indexOf(site.marker);
      expect(at, site.marker).toBeGreaterThan(-1);
      const open = src.lastIndexOf('<ImportantButton', at);
      expect(open).toBeGreaterThan(-1);
      const tag = src.slice(open, src.indexOf('/>', open) + 2);
      expect(tag, `${site.file}: size`).toContain('size="sm"');
      expect(tag, `${site.file}: icon-only`).not.toMatch(/>\s*\{t\([^)]*'back'\)\}\s*</);
      expect(tag, `${site.file}: keeps name`).toContain("aria-label={t(lang, 'back')}");
    }
  });

  it('sm face is the compact 2.5rem circle in globals.css', () => {
    const css = read('app/globals.css');
    const sm = css.slice(css.indexOf('.important-btn--sm'));
    expect(sm).toContain('width: 2.5rem');
    expect(sm).toContain('height: 2.5rem');
  });
});
