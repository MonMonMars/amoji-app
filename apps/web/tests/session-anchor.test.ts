import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  bridgeLooksLikeResumeAsk,
  buildSessionBridgeLine,
  peekSessionAnchor,
  previewFromTurn,
  resetSessionAnchorStoreForTests,
  saveSessionAnchor,
  takeSessionAnchor,
  SESSION_ANCHOR_MAX_AGE_MS,
} from '../lib/session-anchor';
import { LAST_THREAD_RESUME_BANNED } from '../lib/memory';

describe('session anchor bridge (J-167)', () => {
  beforeEach(() => {
    resetSessionAnchorStoreForTests();
  });

  it('stores per-character previews and isolates them', () => {
    saveSessionAnchor('hero-a', 'talked about the rainy walk home');
    saveSessionAnchor('hero-b', 'asked about the cat');
    expect(peekSessionAnchor('hero-a')?.preview).toContain('rainy walk');
    expect(peekSessionAnchor('hero-b')?.preview).toContain('cat');
  });

  it('take is one-shot', () => {
    saveSessionAnchor('hero-a', 'shared a quiet morning');
    const once = takeSessionAnchor('hero-a');
    expect(once?.preview).toContain('quiet morning');
    expect(takeSessionAnchor('hero-a')).toBeNull();
  });

  it('ignores stale anchors', () => {
    saveSessionAnchor('hero-a', 'old news', Date.now() - SESSION_ANCHOR_MAX_AGE_MS - 1_000);
    expect(peekSessionAnchor('hero-a')).toBeNull();
    expect(takeSessionAnchor('hero-a')).toBeNull();
  });

  it('bridge lines are statements, never resume asks', () => {
    for (const lang of ['en', 'yue', 'zh', 'ja'] as const) {
      const line = buildSessionBridgeLine(lang, 'the Triumph motorcycle');
      expect(line.length).toBeGreaterThan(8);
      expect(bridgeLooksLikeResumeAsk(line)).toBe(false);
      const banned = LAST_THREAD_RESUME_BANNED[lang]('the Triumph motorcycle');
      expect(line).not.toBe(banned);
    }
  });

  it('truncates long turns for speakable previews', () => {
    const long = 'x'.repeat(200);
    expect(previewFromTurn(long).length).toBeLessThanOrEqual(48);
  });

  it('ChatPanel notes turns and consumes the bridge on open', () => {
    const panel = readFileSync(join(__dirname, '../components/ChatPanel.tsx'), 'utf8');
    expect(panel).toContain('saveSessionAnchor');
    expect(panel).toContain('takeSessionAnchor');
    expect(panel).toContain('buildSessionBridgeLine');
    expect(panel).toContain('noteTurn');
  });
});
