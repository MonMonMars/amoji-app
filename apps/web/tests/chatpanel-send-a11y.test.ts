import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

describe('ChatPanel sendBtn localized a11y', () => {
  it('names the send control via sendBtn i18n', () => {
    const panel = read('components/ChatPanel.tsx');
    expect(panel).toContain("aria-label={t(lang, 'sendBtn')}");
    expect(panel).not.toContain('aria-label="send"');
    expect(panel).toContain("t(lang, 'micOff')");
  });

  it('ships sendBtn copy for en/yue/zh/ja', () => {
    const prefs = read('lib/prefs.ts');
    expect(prefs).toContain("| 'sendBtn'");
    expect(prefs).toContain("sendBtn: { en: 'Send', yue: '傳送', zh: '发送', ja: '送信' }");
  });

  it('draws a send arrow, not a question-mark fallback', () => {
    const panel = read('components/ChatPanel.tsx');
    const start = panel.indexOf("aria-label={t(lang, 'sendBtn')}");
    expect(start).toBeGreaterThan(-1);
    const button = panel.slice(start, panel.indexOf('</button>', start));
    expect(button).toContain('data-testid="chat-send-arrow"');
    expect(button).toContain('<svg');
    expect(button).not.toMatch(/^\s*\?\s*$/m);
  });

  it('uses the old grey translucent circular button with an up arrow, not orange-red accent + right arrow', () => {
    const panel = read('components/ChatPanel.tsx');
    const labelAt = panel.indexOf("aria-label={t(lang, 'sendBtn')}");
    expect(labelAt).toBeGreaterThan(-1);
    const start = panel.lastIndexOf('<button', labelAt);
    const button = panel.slice(start, panel.indexOf('</button>', labelAt));
    expect(button).toContain('rounded-full');
    expect(button).toContain('bg-white/15');
    expect(button).toContain('border-white/15');
    expect(button).toContain('text-white/70');
    expect(button).toContain('disabled:opacity-40');
    expect(button).not.toContain('backgroundColor: accent');
    expect(button).not.toContain('M4 11h11.2L10.6 6.4');
    expect(button).toContain('M12 19V6M6 12l6-6 6 6');
    expect(button).toContain('stroke="currentColor"');
    expect(button).toContain('fill="none"');
  });
});
