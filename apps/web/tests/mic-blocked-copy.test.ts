/**
 * Owner diagnostics, 2026-12-06:
 *   Browser: "Pc chrome" · tap the mic: "It asks, and I can see it is blocked /
 *   no option to allow."
 *
 * That is a permission-layer block: Chrome already holds a "no" for the origin
 * (or has prompting disabled), so `getUserMedia` rejects with NotAllowedError
 * and no Allow affordance is ever shown. No application code can grant itself
 * a permission the browser has recorded. These tests pin that the app says so
 * plainly, names the three places that CAN lift it (Chrome site controls,
 * Chrome's global switch, Windows privacy), and keeps Retry a real gesture.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { micIssueCopy, micPlatform } from '../lib/mic-recovery';
import { probeSpeechInput, probeSpeechInputDetail } from '../lib/listen';
import { speechUiFromProbe } from '../components/PreChatAudioGate';
import { LANGS, t } from '../lib/prefs';

const web = join(__dirname, '..');
const chat = readFileSync(join(web, 'components/ChatPanel.tsx'), 'utf8');
const gate = readFileSync(join(web, 'components/PreChatAudioGate.tsx'), 'utf8');

const realNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
const realWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');

afterEach(() => {
  if (realNavigator) Object.defineProperty(globalThis, 'navigator', realNavigator);
  else delete (globalThis as { navigator?: unknown }).navigator;
  if (realWindow) Object.defineProperty(globalThis, 'window', realWindow);
  else delete (globalThis as { window?: unknown }).window;
});

describe('a desktop-Chrome block is unmistakable and actionable', () => {
  it('says the app cannot override the browser and names all three Chrome/Windows checks', () => {
    const copy = micIssueCopy('denied', 'en', { platform: 'chrome-desktop' });
    const all = [copy.title, copy.body, ...copy.steps].join('\n');
    expect(all.toLowerCase()).toContain('cannot override');
    // 1 — the address-bar site control
    expect(all).toContain('address bar');
    // 2 — Chrome's global "can sites ask" switch
    expect(all).toContain('chrome://settings/content/microphone');
    expect(all.toLowerCase()).toContain('sites can ask');
    // 3 — the Windows privacy toggle a Chrome-only check would never find
    expect(all).toContain('Privacy & security');
    expect(all.toLowerCase()).toContain('desktop apps');
    // It is a block, not a dead button: both recovery actions stay real.
    expect(copy.retry).not.toBeNull();
    expect(copy.reload).not.toBeNull();
  });

  it('keeps the iPhone Settings path for an Apple denial', () => {
    const copy = micIssueCopy('denied', 'en', { apple: true, standalone: false });
    expect(copy.body).toContain('Settings › Safari › Microphone');
    expect(copy.body.toLowerCase()).toContain('cannot override');
    // No desktop chrome:// detour on a phone.
    expect(copy.body).not.toContain('chrome://settings');
    expect(copy.steps).toEqual([]);
  });

  it('gives a generic browser the site-settings steps without inventing Chrome menus', () => {
    const copy = micIssueCopy('denied', 'en', { platform: 'other' });
    expect(copy.steps.length).toBeGreaterThan(0);
    expect(copy.body.toLowerCase()).toContain('cannot override');
    expect(copy.body).not.toContain('chrome://settings');
  });

  it('never dresses a busy device or a missing mic up as a browser block', () => {
    for (const issue of ['busy', 'no-device', 'constraint', 'error'] as const) {
      const copy = micIssueCopy(issue, 'en', { platform: 'chrome-desktop' });
      expect(copy.steps, issue).toEqual([]);
      expect(copy.body.toLowerCase(), issue).not.toContain('chrome://settings');
    }
  });

  it('localizes every chrome-block line in all four languages', () => {
    const en = micIssueCopy('denied', 'en', { platform: 'chrome-desktop' });
    for (const { id } of LANGS) {
      const copy = micIssueCopy('denied', id, { platform: 'chrome-desktop' });
      expect(copy.title.trim(), id).not.toBe('');
      expect(copy.body.trim(), id).not.toBe('');
      expect(copy.steps, id).toHaveLength(en.steps.length);
      // The literal URL is language-independent and must survive translation.
      expect(copy.steps.join(' '), id).toContain('chrome://settings/content/microphone');
      expect(copy.steps.join(' '), id).toContain('Windows');
      if (id !== 'en') {
        expect(copy.title, id).not.toBe(en.title);
        expect(copy.body, id).not.toBe(en.body);
        // A translated body should not be a copy of the English paragraph.
        expect(copy.body, id).not.toContain('Chrome has this site');
      }
    }
  });
});

describe('the gate reports which cause it actually found', () => {
  it('keeps a service-off block separate from a site-permission block', () => {
    expect(speechUiFromProbe({ outcome: 'denied', issue: 'denied' })).toBe('blocked');
    expect(speechUiFromProbe({ outcome: 'denied', issue: 'service-blocked' })).toBe('service-off');
    expect(speechUiFromProbe({ outcome: 'denied', issue: 'busy' })).toBe('busy');
  });

  it('carries the classified issue into the DOM for runtime diagnosis', () => {
    expect(gate).toContain('data-issue={micIssue ?? undefined}');
    expect(gate).toContain('data-reason={speechReason ?? undefined}');
    expect(gate).toContain('setMicIssue(probe.issue)');
    expect(gate).toContain('probeSpeechInputDetail');
  });

  it('shows the Chrome, global-switch and Windows steps in the blocked help', () => {
    expect(gate).toContain("t(lang, 'gateMicFixTitle')");
    expect(gate).toContain("t(lang, 'gateMicFixChrome')");
    expect(gate).toContain("t(lang, 'gateMicFixChromeGlobal')");
    expect(gate).toContain("t(lang, 'gateMicFixWindows')");
    expect(t('en', 'gateMicFixChromeGlobal')).toContain('chrome://settings/content/microphone');
    expect(t('en', 'gateMicFixWindows')).toContain('Privacy & security');
    // Plain statement of the limit, and the Enter button is still never gated.
    expect(t('en', 'gateMicFixTitle').toLowerCase()).toContain('cannot override');
    expect(gate).not.toMatch(/pre-chat-enter-chat[\s\S]{0,120}disabled/);
  });

  it('renders the ordered steps in the chat notice too', () => {
    expect(chat).toContain('data-testid="mic-issue-steps"');
    expect(chat).toContain('micCopy.steps.map');
    // The Retry remains the gesture-bound mic() path.
    expect(chat).toMatch(/data-testid="mic-issue-retry"[\s\S]*?onClick=\{\(\) => mic\(\)\}/);
    // And a failed probe still ends the live state: `listening` is derived from
    // the mic machine, so the `fail` dispatch clears it by construction. The
    // window widened because the raw detail is recorded in the same branch.
    expect(chat).toContain('const listening = isMicLive(micState)');
    expect(chat).toMatch(/probe\.outcome === 'denied'[\s\S]{0,320}?dispatchMic\(\{ type: 'fail'/);
  });
});

describe('probeSpeechInputDetail exposes the raw recognizer code', () => {
  class FakeRecognition {
    static instances: FakeRecognition[] = [];
    lang = '';
    interimResults = false;
    maxAlternatives = 1;
    continuous = false;
    onstart: (() => void) | null = null;
    onresult: (() => void) | null = null;
    onerror: ((e: { error?: string }) => void) | null = null;
    onend: (() => void) | null = null;
    constructor() {
      FakeRecognition.instances.push(this);
    }
    start(): void {}
    stop(): void {}
    abort(): void {}
  }

  beforeEach(() => {
    FakeRecognition.instances = [];
    Object.defineProperty(globalThis, 'window', {
      value: { SpeechRecognition: FakeRecognition },
      configurable: true,
      writable: true,
    });
  });

  it('separates not-allowed from service-not-allowed, and keeps the public state', async () => {
    const denied = probeSpeechInputDetail('en');
    FakeRecognition.instances[0]!.onerror?.({ error: 'not-allowed' });
    await expect(denied).resolves.toEqual({ state: 'blocked', code: 'not-allowed' });

    FakeRecognition.instances = [];
    const off = probeSpeechInputDetail('en');
    FakeRecognition.instances[0]!.onerror?.({ error: 'service-not-allowed' });
    await expect(off).resolves.toEqual({ state: 'blocked', code: 'service-not-allowed' });

    FakeRecognition.instances = [];
    const legacy = probeSpeechInput('en');
    FakeRecognition.instances[0]!.onerror?.({ error: 'not-allowed' });
    await expect(legacy).resolves.toBe('blocked');
  });
});

describe('micPlatform names the real device', () => {
  it('detects desktop Chrome, iPhone, and everything else', () => {
    const ua = (value: string) => {
      Object.defineProperty(globalThis, 'navigator', {
        value: { userAgent: value },
        configurable: true,
        writable: true,
      });
    };
    ua('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
    expect(micPlatform()).toBe('chrome-desktop');
    ua('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1');
    expect(micPlatform()).toBe('apple');
    ua('Mozilla/5.0 (Android 14; Mobile; rv:121.0) Gecko/121.0 Firefox/121.0');
    expect(micPlatform()).toBe('other');
  });

  it('has genuine, translated copy for every new gate key', () => {
    const keys = [
      'gateMicFixTitle',
      'gateMicFixChrome',
      'gateMicFixChromeGlobal',
      'gateMicFixWindows',
      'gateMicFixIphone',
      'gateMicFixNote',
      'gateSpeechBlocked',
      'gateSpeechServiceOff',
    ] as const;
    for (const key of keys) {
      for (const { id } of LANGS) expect(t(id, key).trim(), `${key}.${id}`).not.toBe('');
      for (const lang of ['yue', 'zh', 'ja'] as const) {
        expect(t(lang, key), `${key}.${lang}`).not.toBe(t('en', key));
      }
    }
  });
});
