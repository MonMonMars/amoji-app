import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { probeSpeechInput } from '../lib/listen';

/**
 * The door's speech self-test.
 *
 * A granted `getUserMedia` says the microphone opened — NOT that the browser's
 * speech recognizer can reach its service. On desktop Chrome the recognizer
 * depends on an online service; when that is blocked, the owner gets a glowing
 * listening orb and no transcript, which is exactly "the mic still does not
 * work" while her voice is fine. These tests pin an honest probe so the gate
 * can say "speech service unreachable" instead of nothing.
 */

class FakeRecognition {
  static instances: FakeRecognition[] = [];
  static throwOnStart: Error | null = null;
  lang = '';
  interimResults = false;
  maxAlternatives = 1;
  continuous = false;
  aborted = false;
  onstart: (() => void) | null = null;
  onresult: (() => void) | null = null;
  onerror: ((e: { error?: string }) => void) | null = null;
  onend: (() => void) | null = null;
  constructor() {
    FakeRecognition.instances.push(this);
  }
  start(): void {
    if (FakeRecognition.throwOnStart) throw FakeRecognition.throwOnStart;
  }
  stop(): void {}
  abort(): void {
    this.aborted = true;
  }
}

const realWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');

function install(throwOnStart: Error | null = null) {
  FakeRecognition.instances = [];
  FakeRecognition.throwOnStart = throwOnStart;
  Object.defineProperty(globalThis, 'window', {
    value: { SpeechRecognition: FakeRecognition },
    configurable: true,
    writable: true,
  });
}

const latest = () => FakeRecognition.instances[FakeRecognition.instances.length - 1]!;

describe('probeSpeechInput answers honestly, never silently', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    if (realWindow) Object.defineProperty(globalThis, 'window', realWindow);
    else delete (globalThis as { window?: unknown }).window;
  });

  it('reports unsupported without a recognizer API (iPhone Chrome)', async () => {
    Object.defineProperty(globalThis, 'window', { value: {}, configurable: true, writable: true });
    await expect(probeSpeechInput('en')).resolves.toBe('unsupported');
  });

  it('reports ok once the recognizer attaches and settles without an error', async () => {
    install();
    const result = probeSpeechInput('en', { settleMs: 50, timeoutMs: 500 });
    latest().onstart?.();
    vi.advanceTimersByTime(50);
    await expect(result).resolves.toBe('ok');
    expect(latest().aborted).toBe(true);
  });

  it('names an unreachable speech service from a network error', async () => {
    install();
    const result = probeSpeechInput('en', { settleMs: 50, timeoutMs: 500 });
    latest().onerror?.({ error: 'network' });
    await expect(result).resolves.toBe('unreachable');
  });

  it('separates a blocked permission/dictation from an unreachable service', async () => {
    install();
    const blocked = probeSpeechInput('en');
    latest().onerror?.({ error: 'service-not-allowed' });
    await expect(blocked).resolves.toBe('blocked');

    install();
    const denied = probeSpeechInput('en');
    latest().onerror?.({ error: 'not-allowed' });
    await expect(denied).resolves.toBe('blocked');
  });

  it('reports a busy capture device as busy, not a permission denial', async () => {
    install();
    const result = probeSpeechInput('en');
    latest().onerror?.({ error: 'audio-capture' });
    await expect(result).resolves.toBe('busy');
  });

  it('maps a throwing start() onto the same vocabulary', async () => {
    install(Object.assign(new Error('no permission'), { name: 'NotAllowedError' }));
    await expect(probeSpeechInput('en')).resolves.toBe('blocked');
  });

  it('does not hang forever when the recognizer never attaches', async () => {
    install();
    const result = probeSpeechInput('en', { timeoutMs: 100 });
    vi.advanceTimersByTime(100);
    await expect(result).resolves.toBe('error');
    expect(latest().aborted).toBe(true);
  });
});

describe('the chat room renders the classified reason instead of swallowing it', () => {
  const chat = readFileSync(join(__dirname, '..', 'components/ChatPanel.tsx'), 'utf8');

  it('a recognizer end reason becomes a visible, retryable notice', () => {
    expect(chat).toMatch(/onEnd: \(reason\)[\s\S]*?micIssueFromRecognitionError\(reason\)/);
    // J-093: the notice still renders whenever it is classified, now through
    // the one audio-attention slot (it is the top-ranked claim, so this stays
    // true whenever the mic notice is wanted). J-102: a recognised end reason
    // arrives via the mic() tap path, so the evidence policy shows it; a
    // transient blip still has to be confirmed twice (`mic-notice-policy`).
    expect(chat).toMatch(
      /micIssue && micCopy && micNoticeAllowed && audioAttentionAllows\('mic', audioAttention\)/,
    );
    expect(chat).toContain('data-testid="mic-issue-retry"');
    // A failed attach is a `failed` state (never live), and a clean end is
    // `off`: the union makes "listening while failed" unrepresentable.
    const onEnd = chat.slice(chat.indexOf('onEnd: (reason)'));
    expect(onEnd).toContain("dispatchMic(issue ? { type: 'fail', issue } : { type: 'turn-off' })");
  });

  it('the retry is the same gesture-bound mic() path, not a dead branch', () => {
    expect(chat).toMatch(/data-testid="mic-issue-retry"[\s\S]*?onClick=\{\(\) => mic\(\)\}/);
    const mic = chat.slice(chat.indexOf('const mic = () => {'), chat.indexOf('const micCopy ='));
    expect(mic).toContain("dispatchMic({ type: 'request' })");
    expect(mic).toContain('reacquireMicForVoiceMode()');
  });
});
