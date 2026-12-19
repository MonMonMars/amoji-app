import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { continueLaterLine } from '../lib/barge-continue-later';

describe('barge continue-later (J-175)', () => {
  it('returns a short deferral in each selected language', () => {
    expect(continueLaterLine('en')).toMatch(/continue|later|listening/i);
    expect(continueLaterLine('yue')).toMatch(/之後|繼續/);
    expect(continueLaterLine('yue')).not.toMatch(/我聽緊你/);
    expect(continueLaterLine('zh')).toMatch(/之后|之後|继续|繼續|听|聽/);
    expect(continueLaterLine('ja')).toMatch(/あとで|続け/);
  });

  it('falls back to English for unknown lang', () => {
    expect(continueLaterLine('xx')).toBe(continueLaterLine('en'));
  });

  it('conversation barge hard-stops then offers continue-later (not duck)', () => {
    const panel = readFileSync(join(__dirname, '../components/ChatPanel.tsx'), 'utf8');
    const barge = panel.slice(
      panel.indexOf('onBargeIn: () => {'),
      panel.indexOf('onPhase: (phase, note)'),
    );
    expect(barge).toContain('stopSpeakingForInterrupt()');
    expect(barge).not.toContain('pauseSpeechForOverlay()');
    expect(panel).toContain('continueLaterLine(lang)');
    expect(panel).toContain("from '../lib/barge-continue-later'");
  });
});
