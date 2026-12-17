/**
 * EVERYTHING IS VISIBLE WHEN IT FAILS (2026-12-08).
 *
 * The reason two attempts at this bug shipped and still failed is that the app
 * THREW THE TRUTH AWAY. The owner could only report "mic not working"; nobody
 * could tell whether `getUserMedia` was refused, which constraint was
 * over-constrained, whether the recorder opened, or whether the relay answered.
 *
 * So the failure detail is PERMANENT INSTRUMENTATION, not a debug flag:
 * `data-mic-detail="recorder-plain · NotReadableError"` plus a line of tiny dim
 * text, on the gate and in the chat room. It must be absent — and change no
 * layout — whenever the microphone works, so a working phone looks exactly as
 * it did before.
 *
 * The engine half of this is executed (real calls, real blobs). The component
 * half renders the gate for real with `react-dom/server` (this repo ships no
 * DOM test environment — see tests/brain-optional-ui.test.tsx) and pins the
 * guarded conditional, so the attribute cannot be emitted on a healthy start.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { capabilityFromEnv } from '../lib/audio-capability';
import { formatMicDetail, probeMicInput, startRecorderTurn } from '../lib/mic-engine';
import { __setCreateGainedRecordTapForTests } from '../lib/mic-capture-gain';
import { __resetVoiceSessionForTests } from '../lib/voice-session';
import { livePcmTapStub } from './helpers/live-pcm-tap';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

// Imported AFTER the router mock so the gate never touches a real router.
import PreChatAudioGate from '../components/PreChatAudioGate';

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

const APPLE_CAP = capabilityFromEnv({
  userAgent: IPHONE_UA,
  maxTouchPoints: 5,
  hasSpeechRecognition: true,
  hasMediaRecorder: true,
  hasGetUserMedia: true,
  hasAudioElement: true,
  isTypeSupported: () => true,
});

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');
const gateSource = () => read('components/PreChatAudioGate.tsx');
const chatSource = () => read('components/ChatPanel.tsx');

class OneShotRecorder {
  static isTypeSupported = () => true;
  mimeType = 'audio/mp4';
  state: 'inactive' | 'recording' = 'inactive';
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  start() { this.state = 'recording'; }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob([new Uint8Array([1])], { type: this.mimeType }) });
    this.onstop?.();
  }
}

function stubDevice(errorName: string | null) {
  const getUserMedia = vi.fn(async () => {
    if (errorName) {
      const err = new Error(errorName);
      err.name = errorName;
      throw err;
    }
    const tracks = [{ stop: vi.fn() }];
    return { getTracks: () => tracks };
  });
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  vi.stubGlobal('window', { MediaRecorder: OneShotRecorder });
  vi.stubGlobal('AudioContext', undefined);
}

beforeEach(() => {
  vi.unstubAllGlobals();
  __setCreateGainedRecordTapForTests(async (s) => livePcmTapStub(s));
});

afterEach(() => {
  __setCreateGainedRecordTapForTests(null);
  __resetVoiceSessionForTests();
  vi.unstubAllGlobals();
});

describe('formatMicDetail is the whole vocabulary', () => {
  it('names the rung and the raw error, never a generic string', () => {
    expect(formatMicDetail('recorder-plain', 'NotReadableError')).toBe(
      'recorder-plain · NotReadableError',
    );
    expect(formatMicDetail('recognizer-direct', 'service-not-allowed')).toBe(
      'recognizer-direct · service-not-allowed',
    );
    // An empty raw reason is said out loud, not silently dropped.
    expect(formatMicDetail('recorder-plain', '')).toBe('recorder-plain · unknown');
  });
});

describe('the engine carries the raw name on failure and nothing on success', () => {
  it('a refused capture reports the failing rung and the DOMException name', async () => {
    stubDevice('NotReadableError');
    const outcome = await probeMicInput({
      lang: 'en',
      family: 'recorder',
      capability: APPLE_CAP,
      maxMs: 5,
      storage: null,
      transcribe: async () => ({ ok: true, text: 'never' }),
    });
    expect(outcome.ok).toBe(false);
    // `<rung> · <raw DOMException.name> · session:<audioSession.type>`. The
    // suffix is the `.385` addition: without it a phone report cannot tell
    // "the session was playback, so getUserMedia refused" from "we handed the
    // session over and it still refused". This stub has no `navigator.
    // audioSession`, i.e. the PC Chrome shape.
    expect(outcome.detail).toBe('recorder-basic-mime · NotReadableError');
  });

  it('a working capture reports an empty detail — nothing to render', async () => {
    stubDevice(null);
    const outcome = await probeMicInput({
      lang: 'en',
      family: 'recorder',
      capability: APPLE_CAP,
      maxMs: 5,
      storage: null,
      transcribe: async () => ({ ok: true, text: 'hello' }),
    });
    expect(outcome.ok).toBe(true);
    expect(outcome.detail).toBe('');
  });

  it('a chat turn carries the detail to its caller, and none when it succeeds', async () => {
    stubDevice(null);
    const ok = await new Promise<{ detail?: string; text?: string }>((resolve) => {
      startRecorderTurn({
        lang: 'en',
        capability: APPLE_CAP,
        maxMs: 5,
        storage: null,
        transcribe: async () => ({ ok: true, text: 'hi' }),
        onResult: resolve,
      });
    });
    expect(ok.text).toBe('hi');
    expect(ok.detail).toBeUndefined();
  });
});

describe('the rendered surface stays clean until something actually fails', () => {
  it('a freshly mounted gate emits no data-mic-detail at all', () => {
    const html = renderToStaticMarkup(<PreChatAudioGate />);
    // The mic card exists…
    expect(html).toContain('data-testid="pre-chat-mic-section"');
    // …and carries no failure instrumentation before any attempt.
    expect(html).not.toContain('data-mic-detail');
    expect(html).not.toContain('pre-chat-mic-detail');
  });

  it('the gate renders the attribute only inside a truthy guard', () => {
    const src = gateSource();
    const guard = src.indexOf('{micDetail ? (');
    const attr = src.indexOf('data-mic-detail={micDetail}');
    expect(guard).toBeGreaterThan(-1);
    expect(attr).toBeGreaterThan(guard);
    // Clear on success: the engine's `ok` sets null, never a stale string.
    expect(src).toContain('setMicDetail(outcome.ok ? null : outcome.detail || null)');
    // And a new tap starts from nothing, so a fixed phone never shows an old failure.
    expect(src).toContain('setMicDetail(null)');
  });

  it('the chat room renders the same attribute in its failure notice', () => {
    const src = chatSource();
    const guard = src.indexOf('{micDetail ? (');
    const attr = src.indexOf('data-mic-detail={micDetail}');
    expect(guard).toBeGreaterThan(-1);
    expect(attr).toBeGreaterThan(guard);
    // Inside the mic-issue notice, which only renders on a failure.
    const notice = src.indexOf('data-testid="mic-issue"');
    expect(notice).toBeGreaterThan(-1);
    expect(notice).toBeLessThan(guard);
    expect(src).toContain('setMicDetail(null)');
  });
});
