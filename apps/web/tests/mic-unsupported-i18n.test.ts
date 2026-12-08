import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { t } from '../lib/prefs';

const web = join(__dirname, '..');
const chatPanel = readFileSync(join(web, 'components/ChatPanel.tsx'), 'utf8');

// Owner, 2026-12-07: "both voice and mic not working in my iphone safari, but
// both working in my PC chrome". The old copy told an iPhone-Chrome user to
// "use Safari, or type" — advice that was FALSE, because Safari's own
// SpeechRecognition is the thing that cannot carry a chat session. What must
// survive is the honesty: a browser that truly has no capture path says so on
// screen, in the user's language, and never renders a live-looking dead control.
describe('a browser with no capture path at all says so honestly', () => {
  it('never uses a modal alert and never latches a silent dead mic', () => {
    expect(chatPanel).not.toContain('window.alert');
    expect(chatPanel).toContain("dispatchMic({ type: 'fail', issue: 'no-speech-api' })");
    // A classified reason is a visible `failed` branch, never a silent control:
    // `micIssue` is read out of the machine, so the notice cannot be lost.
    expect(chatPanel).toContain('const micIssue = micFailedIssue(micState)');
    // On arrival, not only after a doomed tap — and only when the capability
    // probe says there is no path at all (iPhone Safari now HAS one: recorder).
    expect(chatPanel).toMatch(/useEffect\(\(\) => \{\s*if \(micPath !== 'none'\) return;/);
    expect(chatPanel).toContain('data-testid="mic-issue"');
  });

  it('does not promise Safari any more (Safari is the browser that failed)', () => {
    expect(chatPanel).toContain("t(lang, 'micVoiceUnavailable')");
    const en = t('en', 'micVoiceUnavailable');
    expect(en).not.toContain('Safari');
    expect(en.toLowerCase()).toContain('typing');
    expect(t('en', 'micVoiceUnavailable')).not.toBe(t('en', 'micOff'));
  });

  it('no longer falls through to English for zh and ja', () => {
    for (const lang of ['yue', 'zh', 'ja'] as const) {
      expect(t(lang, 'micVoiceUnavailable').length).toBeGreaterThan(0);
      expect(t(lang, 'micVoiceUnavailable')).not.toBe(t('en', 'micVoiceUnavailable'));
    }
  });

  it('keeps the actionable advice in English (typing still works)', () => {
    expect(t('en', 'micVoiceUnavailable').toLowerCase()).toContain('typing');
    expect(t('en', 'micVoiceUnavailable')).toContain('browser');
  });
});
