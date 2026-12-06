import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { t } from '../lib/prefs';

const web = join(__dirname, '..');
const chatPanel = readFileSync(join(web, 'components/ChatPanel.tsx'), 'utf8');

describe('a browser with no speech API says so honestly (iPhone Chrome)', () => {
  it('never uses a modal alert and never latches a silent dead mic', () => {
    // iPhone Chrome is WKWebView: no SpeechRecognition. An alert was both
    // unusable advice and dismissible; the sentence must stay on screen.
    expect(chatPanel).not.toContain('window.alert');
    // The machine's `failed` branch IS the persistent notice — one state, so it
    // can never coexist with a lit orb.
    expect(chatPanel).toContain("dispatchMic({ type: 'fail', issue: 'no-speech-api' })");
    expect(chatPanel).toContain('const micIssue = micFailedIssue(micState)');
    // On arrival, not only after a doomed tap.
    expect(chatPanel).toMatch(/useEffect\(\(\) => \{\s*if \(!listenSupported\(\)\) dispatchMic/);
    expect(chatPanel).toContain('data-testid="mic-issue"');
  });

  it('names Safari in the hero mic accessible label instead of “tap to turn on”', () => {
    expect(chatPanel).toContain("t(lang, 'micVoiceUnavailable')");
    const en = t('en', 'micVoiceUnavailable');
    expect(en).toContain('Safari');
    expect(t('en', 'micVoiceUnavailable')).not.toBe(t('en', 'micOff'));
  });

  it('no longer falls through to English for zh and ja', () => {
    for (const lang of ['yue', 'zh', 'ja'] as const) {
      expect(t(lang, 'micVoiceUnavailable').length).toBeGreaterThan(0);
      expect(t(lang, 'micVoiceUnavailable')).not.toBe(t('en', 'micVoiceUnavailable'));
    }
  });

  it('keeps the actionable advice in English (Safari or Chrome)', () => {
    expect(t('en', 'micVoiceUnavailable')).toContain('Safari');
    expect(t('en', 'micVoiceUnavailable').toLowerCase()).toContain('type');
  });
});
