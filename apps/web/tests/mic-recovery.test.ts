import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { probeMic, requestMic } from '../lib/mic-preflight';
import {
  classifyMicError,
  micEnvIssue,
  micIssueCopy,
  micIssueFromRecognitionError,
  micIssueNeedsReload,
  micIssueRetryable,
  type MicIssue,
} from '../lib/mic-recovery';
import type { Lang } from '../lib/prefs';
import { listenContinuous } from '../lib/listen';
import { __resetVoiceSessionForTests } from '../lib/voice-session';

/**
 * The recovery contract for the chat mic (input side).
 *
 * Owner report: "The mic turned off. Cannot turn on the mic button." The old
 * path turned every getUserMedia failure into a silent `micDismissed`, which
 * looks exactly like a dead button. These tests pin the opposite: a failure is
 * classified, explained, and the very next attempt re-probes.
 */

const web = join(__dirname, '..');
const chat = readFileSync(join(web, 'components/ChatPanel.tsx'), 'utf8');

const IPhoneUA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

type FakeMediaDevices = { getUserMedia: ReturnType<typeof vi.fn> };
type FakeWindow = {
  isSecureContext?: boolean;
  SpeechRecognition?: unknown;
  matchMedia?: (q: string) => { matches: boolean };
  location?: { reload: ReturnType<typeof vi.fn> };
};

const realNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
const realWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');

function setGlobals(opts: {
  mediaDevices?: FakeMediaDevices | null;
  secureContext?: boolean;
  speechApi?: boolean;
  ua?: string;
}) {
  const win: FakeWindow = {
    isSecureContext: opts.secureContext ?? true,
    matchMedia: () => ({ matches: false }),
    location: { reload: vi.fn() },
  };
  if (opts.speechApi !== false) win.SpeechRecognition = class {};
  Object.defineProperty(globalThis, 'window', { value: win, configurable: true, writable: true });
  const md = opts.mediaDevices === null ? undefined : opts.mediaDevices ?? { getUserMedia: vi.fn() };
  Object.defineProperty(globalThis, 'navigator', {
    value: { userAgent: opts.ua ?? IPhoneUA, maxTouchPoints: 5, mediaDevices: md },
    configurable: true,
    writable: true,
  });
  return { win, md };
}

function notAllowed() {
  const err = new Error('Permission denied');
  err.name = 'NotAllowedError';
  return err;
}

beforeEach(() => {
  setGlobals({});
});

afterEach(() => {
  // Restore the real Node globals so no other test in this file/shared run
  // sees the fake device.
  if (realNavigator) Object.defineProperty(globalThis, 'navigator', realNavigator);
  if (realWindow) Object.defineProperty(globalThis, 'window', realWindow);
  else delete (globalThis as { window?: unknown }).window;
});

describe('mic failure is classified, never a bare "denied"', () => {
  it('maps NotAllowedError to a sticky "denied" that explains the Settings path', async () => {
    const getUserMedia = vi.fn().mockRejectedValue(notAllowed());
    setGlobals({ mediaDevices: { getUserMedia } });
    const probe = await probeMic();
    expect(probe.outcome).toBe('denied');
    expect(probe.issue).toBe('denied');
    expect(probe.errorName).toBe('NotAllowedError');
    // Back-compat outcome for the gate / Settings callers.
    expect(await requestMic()).toBe('denied');
    const copy = micIssueCopy('denied', 'en', { apple: true, standalone: false });
    expect(copy.title.length).toBeGreaterThan(0);
    expect(copy.body).toContain('Settings › Safari › Microphone');
    expect(copy.retry).not.toBeNull();
    expect(copy.reload).not.toBeNull();
    expect(micIssueRetryable('denied')).toBe(true);
    expect(micIssueNeedsReload('denied')).toBe(true);
  });

  it('does NOT latch: the next tap re-probes and can succeed after a denial', async () => {
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(notAllowed())
      .mockResolvedValueOnce({ getTracks: () => [{ stop: vi.fn() }] });
    setGlobals({ mediaDevices: { getUserMedia } });

    const first = await probeMic();
    expect(first.issue).toBe('denied');

    const second = await probeMic();
    expect(second.outcome).toBe('granted');
    expect(second.issue).toBeNull();
    // Two independent calls — no cached rejection, no once-only guard.
    expect(getUserMedia).toHaveBeenCalledTimes(2);
  });

  it('classifies transient and hardware failures so the UI can say the right thing', () => {
    const named = (name: string) => classifyMicError(Object.assign(new Error(name), { name }));
    expect(named('NotReadableError')).toBe('busy');
    expect(named('AbortError')).toBe('busy');
    // Legacy Chromium name for a device another stream still holds.
    expect(named('DeviceInUseError')).toBe('busy');
    expect(named('NotFoundError')).toBe('no-device');
    // OUR audio options were rejected — not a missing microphone.
    expect(named('OverconstrainedError')).toBe('constraint');
    expect(named('SecurityError')).toBe('insecure');
    expect(named('SomethingElse')).toBe('error');
    expect(micIssueRetryable('busy')).toBe(true);
    expect(micIssueRetryable('no-device')).toBe(true);
    expect(micIssueNeedsReload('busy')).toBe(false);
  });

  it('maps recognizer onerror codes onto the same vocabulary', () => {
    expect(micIssueFromRecognitionError('not-allowed')).toBe('denied');
    // The service being off is NOT the per-site permission — different screen.
    expect(micIssueFromRecognitionError('service-not-allowed')).toBe('service-blocked');
    // 'network' is the online speech service being unreachable while the mic
    // itself is fine — the desktop-Chrome failure with no transcript.
    expect(micIssueFromRecognitionError('network')).toBe('service-unreachable');
    // 'audio-capture' means the recognizer could not get the capture device —
    // almost always another capture client still holding the page's ONE audio
    // session. It is BUSY; "no microphone found" sent the owner to hardware
    // settings for a working mic.
    expect(micIssueFromRecognitionError('audio-capture')).toBe('busy');
    expect(micIssueFromRecognitionError('no-speech')).toBeNull();
    expect(micIssueFromRecognitionError('aborted')).toBeNull();
    expect(micIssueFromRecognitionError(undefined)).toBeNull();
    // An unmapped code is still a real failure — never a silent null.
    expect(micIssueFromRecognitionError('language-not-supported')).toBe('error');
    const copy = micIssueCopy('service-blocked', 'en', { apple: true, standalone: false });
    expect(copy.body).toContain('Enable Dictation');
    expect(copy.body).not.toContain('Safari › Microphone');
    expect(copy.retry).not.toBeNull();
    // Unreachable speech service is a THIRD cause, not "mic blocked".
    const net = micIssueCopy('service-unreachable', 'en', { apple: false, standalone: false });
    expect(net.title).toContain('speech service');
    expect(net.body).toContain('microphone is fine');
    expect(net.retry).not.toBeNull();
    expect(net.reload).toBeNull();
  });
});

describe('platform gaps degrade to an explanation, not a dead button', () => {
  it('survives navigator.mediaDevices being absent (old WebView / locked-down browser)', async () => {
    setGlobals({ mediaDevices: null });
    expect(micEnvIssue()).toBe('no-media-devices');
    const probe = await probeMic(); // must not throw
    expect(probe.outcome).toBe('unsupported');
    expect(probe.issue).toBe('no-media-devices');
    const copy = micIssueCopy('no-media-devices', 'en');
    expect(copy.title.length).toBeGreaterThan(0);
    // Nothing to retry in-page; the reload is the honest action.
    expect(copy.retry).toBeNull();
    expect(copy.reload).not.toBeNull();
  });

  it('reports a non-secure context before touching getUserMedia', async () => {
    const getUserMedia = vi.fn();
    setGlobals({ mediaDevices: { getUserMedia }, secureContext: false });
    expect(micEnvIssue()).toBe('insecure');
    const probe = await probeMic();
    expect(probe.outcome).toBe('unsupported');
    expect(probe.issue).toBe('insecure');
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it('reports a browser with no SpeechRecognition as unsupported', async () => {
    setGlobals({ speechApi: false });
    const probe = await probeMic();
    expect(probe.outcome).toBe('unsupported');
    expect(probe.issue).toBe('no-speech-api');
  });

  it('ships a readable explanation in every language', () => {
    const langs: Lang[] = ['en', 'yue', 'zh', 'ja'];
    const issues: MicIssue[] = [
      'no-speech-api',
      'insecure',
      'no-media-devices',
      'denied',
      'service-blocked',
      'service-unreachable',
      'busy',
      'no-device',
      'constraint',
      'error',
    ];
    for (const issue of issues) {
      const en = micIssueCopy(issue, 'en', { apple: false, standalone: false });
      expect(en.title.length).toBeGreaterThan(3);
      expect(en.body.length).toBeGreaterThan(3);
      for (const lang of langs) {
        const copy = micIssueCopy(issue, lang, { apple: lang === 'en', standalone: false });
        expect(copy.title.length).toBeGreaterThan(0);
        expect(copy.body.length).toBeGreaterThan(0);
      }
      for (const lang of ['yue', 'zh', 'ja'] as const) {
        expect(micIssueCopy(issue, lang, { apple: false, standalone: false }).title).not.toBe(en.title);
      }
    }
  });
});

describe('ChatPanel keeps the hero mic recoverable', () => {
  it('never renders the hero mic as a disabled control', () => {
    const start = chat.indexOf('data-mic-issue={micIssue ?? undefined}');
    expect(start).toBeGreaterThan(-1);
    const button = chat.slice(start, chat.indexOf('</button>', start));
    // No `disabled` prop/attribute — the only occurrences allowed are prose.
    expect(button).not.toMatch(/\sdisabled(?:=|\s|>)/);
    // A failure is visible, and both recovery actions are real buttons.
    expect(chat).toContain('data-testid="mic-issue"');
    expect(chat).toContain('data-testid="mic-issue-retry"');
    expect(chat).toContain('data-testid="mic-issue-reload"');
  });

  it('clears the last error on every tap and re-probes in that tap', () => {
    const micFn = chat.slice(chat.indexOf('const mic = () => {'), chat.indexOf('const micCopy ='));
    // Every tap re-enters the machine at `requesting`, which cannot carry a
    // stale `failed` reason, so the control can never latch off.
    expect(micFn).toContain("dispatchMic({ type: 'request' })");
    expect(micFn).toContain('reacquireMicForVoiceMode()');
    // Retry button calls the same mic() path, not a dead setState-only branch.
    expect(chat).toMatch(/data-testid="mic-issue-retry"[\s\S]*?onClick=\{\(\) => mic\(\)\}/);
  });

  it('explains a denial from the probe and from the recognizer onerror', () => {
    // The refusal branch classifies the reason (`denied` when the probe did not
    // classify it), dispatches the visible failure, then records the raw detail
    // for `data-mic-detail`.
    expect(chat).toMatch(
      /probe\.outcome === 'denied'[\s\S]{0,160}?const issue = probe\.issue \?\? 'denied'/,
    );
    expect(chat).toMatch(/probe\.outcome === 'denied'[\s\S]{0,320}?dispatchMic\(\{ type: 'fail', issue \}\)/);
    expect(chat).toContain('onEnd: (reason)');
    expect(chat).toMatch(/onEnd: \(reason\)[\s\S]*?micIssueFromRecognitionError\(reason\)/);
    // A failed probe must not leave listening stuck on: a `failed` state is not
    // `isMicLive`, so the orb goes dark by construction, not by a second flag.
    expect(chat).toMatch(/probe\.outcome === 'denied'[\s\S]{0,320}?dispatchMic\(\{ type: 'fail'/);
  });

  it('clears the notice on a successful open', () => {
    const begin = chat.slice(chat.indexOf('const beginVoiceMode'), chat.indexOf('const mic = () => {'));
    // `requesting → armed` is the only path to a lit orb, and neither branch of
    // the union can hold a failure reason.
    expect(begin).toContain("dispatchMic({ type: 'request' })");
    expect(begin).toContain("dispatchMic({ type: 'opened' })");
  });

  it('does not let a stored "unsupported" gate record latch auto-open off', () => {
    // The old guard returned on the stored outcome alone, so one transient
    // non-secure/blocked probe disabled default-on for every future reload.
    expect(chat).toContain("rec?.mic === 'unsupported' && micEnvIssue()");
  });

  it('ends a live session on a REAL hide/pagehide so the next tap is a real ON', () => {
    // iOS kills the speech session on background/lock. Without reconciling, the
    // refs stayed latched ON over a dead recognizer and the next tap was spent
    // on endVoiceMode() (OFF) — "cannot turn the mic button on".
    //
    // 2026-12-09: a ONE-FRAME `hidden` is not a real hide. On the owner's phone
    // it flipped on every tap and closed the turn instantly (「我再開他又自己
    // 關掉」), so the immediate handler was replaced by `lib/mic-lifecycle.ts`
    // (grace, visible cancels, a late tick re-reads the document). A `pagehide`
    // is still immediate: the document really is going away.
    expect(chat).toContain('createMicLifecycleWatch(');
    expect(chat).toContain("window.addEventListener('pagehide', onHide)");
    expect(chat).toContain("endVoiceMode('lifecycle-pagehide')");
    expect(chat).toContain("endVoiceMode('lifecycle-hidden'");
    expect(chat).not.toMatch(/if \(document\.hidden\) endIfLive\(\)/);
  });
});

/**
 * A recognizer that cannot attach must not retry invisibly forever under a
 * "listening" button. `listenContinuous` used to restart on every onend and
 * ignored every onerror except not-allowed/service-not-allowed, so
 * 'audio-capture' (no mic captured) and a throwing start() spun at 250/500ms
 * forever while the UI still glowed — the exact shape of "the mic does not
 * work". These tests pin the escalation, and pin that ordinary silence still
 * restarts forever (no regression for long quiet stretches).
 */
describe('listenContinuous escalates a dead attach instead of spinning', () => {
  class FakeRecognition {
    static instances: FakeRecognition[] = [];
    static throwOnStart: Error | null = null;
    lang = '';
    interimResults = false;
    maxAlternatives = 1;
    continuous = false;
    onresult: ((e: { results: ArrayLike<{ isFinal?: boolean; 0?: { transcript?: string }; length?: number }>; resultIndex?: number }) => void) | null = null;
    onerror: ((e: { error?: string }) => void) | null = null;
    onend: (() => void) | null = null;
    constructor() {
      FakeRecognition.instances.push(this);
    }
    start(): void {
      if (FakeRecognition.throwOnStart) throw FakeRecognition.throwOnStart;
    }
    stop(): void {}
    abort(): void {}
  }

  const latest = () => FakeRecognition.instances[FakeRecognition.instances.length - 1];

  function install(throwOnStart: Error | null = null) {
    FakeRecognition.instances = [];
    FakeRecognition.throwOnStart = throwOnStart;
    (globalThis as { window?: unknown }).window = { SpeechRecognition: FakeRecognition };
  }

  /** One failed attach: onerror (optional) then onend, then the restart timer. */
  function failAttach(code?: string) {
    const rec = latest();
    if (code) rec.onerror?.({ error: code });
    rec.onend?.();
    vi.advanceTimersByTime(600);
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    FakeRecognition.instances = [];
    FakeRecognition.throwOnStart = null;
    // Every rule in lib/voice-session.ts is a module singleton; a test that
    // deliberately leaves a session live must not poison the next one.
    __resetVoiceSessionForTests();
  });

  it('ends with the real reason after repeated audio-capture', () => {
    install();
    const reasons: (string | undefined)[] = [];
    listenContinuous('en', { onFinal: () => {}, onEnd: (r) => reasons.push(r) });
    for (let i = 0; i < 4; i += 1) failAttach('audio-capture');
    expect(reasons).toEqual(['audio-capture']);
    // And it STOPS: no fifth recognizer, no further onEnd spam.
    const count = FakeRecognition.instances.length;
    vi.advanceTimersByTime(5_000);
    expect(FakeRecognition.instances.length).toBe(count);
    expect(reasons).toHaveLength(1);
    // The caller maps it to an actionable "microphone is busy" notice.
    expect(micIssueFromRecognitionError(reasons[0])).toBe('busy');
  });

  it('ends with "network" when the speech service never answers', () => {
    // Desktop Chrome's recognizer needs Google's online service. A network
    // that blocks it used to restart forever under a glowing "listening" orb
    // with no transcript — the owner's "user cannot speak".
    install();
    const reasons: (string | undefined)[] = [];
    listenContinuous('en', { onFinal: () => {}, onEnd: (r) => reasons.push(r) });
    for (let i = 0; i < 3; i += 1) failAttach('network');
    expect(reasons).toEqual(['network']);
    const count = FakeRecognition.instances.length;
    vi.advanceTimersByTime(5_000);
    expect(FakeRecognition.instances.length).toBe(count);
    expect(micIssueFromRecognitionError(reasons[0])).toBe('service-unreachable');
  });

  it('recovers from a network blip once a word is heard', () => {
    install();
    const reasons: (string | undefined)[] = [];
    listenContinuous('en', { onFinal: () => {}, onEnd: (r) => reasons.push(r) });
    failAttach('network');
    failAttach('network');
    latest().onresult?.({ results: [{ isFinal: true, 0: { transcript: 'hello' }, length: 1 }], resultIndex: 0 });
    // A word resets the streak: three MORE errors are needed to escalate.
    failAttach('network');
    failAttach('network');
    expect(reasons).toEqual([]);
    failAttach('network');
    expect(reasons).toEqual(['network']);
  });

  it('keeps restarting through silence (no-speech / bare onend) forever', () => {
    install();
    const reasons: (string | undefined)[] = [];
    const handle = listenContinuous('en', { onFinal: () => {}, onEnd: (r) => reasons.push(r) });
    for (let i = 0; i < 12; i += 1) failAttach(i % 2 === 0 ? 'no-speech' : undefined);
    expect(reasons).toEqual([]);
    expect(FakeRecognition.instances.length).toBe(13);
    // A session that never errors stays live; only one may exist at a time
    // (lib/voice-session.ts), so a test must hang up like the room does.
    handle.stop();
  });

  it('resets the failure streak as soon as a word is recognized', () => {
    install();
    const reasons: (string | undefined)[] = [];
    let finals = 0;
    const handle = listenContinuous('en', { onFinal: () => { finals += 1; }, onEnd: (r) => reasons.push(r) });
    for (let i = 0; i < 3; i += 1) failAttach('audio-capture');
    latest().onresult?.({ results: [{ isFinal: true, 0: { transcript: 'hello' }, length: 1 }], resultIndex: 0 });
    expect(finals).toBe(1);
    for (let i = 0; i < 3; i += 1) failAttach('audio-capture');
    expect(reasons).toEqual([]);
    handle.stop();
  });

  it('escalates a throwing start() to the reason the notice understands', () => {
    const denied = Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' });
    install(denied);
    const reasons: (string | undefined)[] = [];
    listenContinuous('en', { onFinal: () => {}, onEnd: (r) => reasons.push(r) });
    vi.advanceTimersByTime(3_000);
    expect(reasons).toEqual(['not-allowed']);
    expect(micIssueFromRecognitionError(reasons[0])).toBe('denied');
  });
});
