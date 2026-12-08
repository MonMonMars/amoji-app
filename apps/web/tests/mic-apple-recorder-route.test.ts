import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { capabilityFromEnv } from '../lib/audio-capability';
import { micIssueCopy, micIssueFromRecognitionError } from '../lib/mic-recovery';
import { probeMicInput } from '../lib/mic-engine';
import { SPEECH_PROBE_MS } from '../lib/mic-recorder';
import type { SttResult } from '../lib/speech-to-text';
import { speechProbeRoute, __resetVoiceSessionForTests } from '../lib/voice-session';
import { micUiFromOutcome, speechUiFromOutcome } from '../components/PreChatAudioGate';

/**
 * "380 still mic not working" — the Apple path, pinned, now through the ENGINE.
 *
 * Two claims:
 *   1. Apple devices transcribe by RECORDING (MediaRecorder → `/stt`), not by
 *      `webkitSpeechRecognition`. That is the path that does not contend for
 *      the page's one audio session.
 *   2. The recognizer's `audio-capture` is classified BUSY ("something else
 *      holds the microphone"), not `no-device` ("no microphone found"). The old
 *      classification sent the owner to hardware settings for a working mic.
 *
 * REWRITTEN 2026-12-08 with the engine: the old `probeSpeechWithRecorder`
 * helper is gone (one capture owner, Bible rule 16), so these same behaviours
 * are now asserted on `probeMicInput`'s ladder outcome. The semantics are
 * unchanged — including the first rung being the PLAIN `{ audio: true }`
 * request, constructed with no `MediaRecorderOptions` at all.
 */

class FakeMediaRecorder {
  static isTypeSupported = (_mime: string) => true;
  static instances: FakeMediaRecorder[] = [];
  mimeType: string;
  state: 'inactive' | 'recording' = 'inactive';
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public stream: unknown, public opts?: { mimeType?: string }) {
    this.mimeType = opts?.mimeType ?? 'audio/webm';
    FakeMediaRecorder.instances.push(this);
  }
  start() { this.state = 'recording'; }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob([new Uint8Array([1, 2, 3])], { type: this.mimeType }) });
    this.onstop?.();
  }
}

type Stt = SttResult;

function stubCapture(over: {
  permission?: 'grant' | 'deny';
  hasRecorder?: boolean;
} = {}) {
  const tracks = [{ stop: vi.fn() }];
  const getUserMedia = vi.fn(async () => {
    if (over.permission === 'deny') {
      const err = new Error('busy');
      err.name = 'NotReadableError';
      throw err;
    }
    return { getTracks: () => tracks };
  });
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  const win: Record<string, unknown> = {};
  if (over.hasRecorder !== false) win.MediaRecorder = FakeMediaRecorder;
  vi.stubGlobal('window', win);
  // The endpointer reads the shared default context; its absence still ends
  // the probe on the max timer, which is all this self-test needs.
  vi.stubGlobal('AudioContext', undefined);
  return { getUserMedia, tracks };
}

const settle = () => new Promise<void>((r) => setTimeout(r, 60));

/** The device the owner reported on: iPhone Safari with a recorder. */
const APPLE_CAP = capabilityFromEnv({
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  maxTouchPoints: 5,
  hasSpeechRecognition: true,
  hasMediaRecorder: true,
  hasGetUserMedia: true,
  hasAudioElement: true,
  isTypeSupported: () => true,
});

beforeEach(() => {
  FakeMediaRecorder.instances.length = 0;
  vi.unstubAllGlobals();
});

afterEach(() => {
  __resetVoiceSessionForTests();
  vi.unstubAllGlobals();
});

const run = (transcribe: () => Promise<Stt>) =>
  probeMicInput({
    lang: 'en',
    family: 'recorder',
    capability: APPLE_CAP,
    maxMs: 1,
    storage: null,
    transcribe: () => transcribe(),
  });

describe('the recorder speech probe proves the phone path end-to-end', () => {
  it('is a short check, not a full turn', () => {
    expect(SPEECH_PROBE_MS).toBeGreaterThanOrEqual(1_000);
    expect(SPEECH_PROBE_MS).toBeLessThanOrEqual(3_000);
  });

  it('a transcript means the path works, and rung one won', async () => {
    stubCapture();
    const result = run(async () => ({ ok: true, text: 'hello' }));
    await settle();
    const outcome = await result;
    expect(outcome.ok).toBe(true);
    expect(outcome.strategy).toBe('recorder-plain');
    expect(outcome.detail).toBe('');
    // Exactly ONE recorder was constructed: no overlapping capture clients.
    expect(FakeMediaRecorder.instances).toHaveLength(1);
    // …and rung one passed NO options: the browser's own default mime.
    expect(FakeMediaRecorder.instances[0]?.opts).toBeUndefined();
  });

  it('a silent clip that the service transcribed as empty is still OK', async () => {
    // Device + permission + relay all worked; the room was quiet.
    stubCapture();
    const result = run(async () => ({ ok: false, error: 'empty' }));
    await settle();
    const outcome = await result;
    expect(outcome.ok).toBe(true);
    expect(outcome.captured).toBe(true);
  });

  it('a missing /stt route degrades honestly to unreachable', async () => {
    stubCapture();
    const result = run(async () => ({ ok: false, error: 'no-service' }));
    await settle();
    const outcome = await result;
    expect(outcome.error).toBe('transcribe-unavailable');
    expect(speechUiFromOutcome(outcome)).toBe('unreachable');
  });

  it('an unreachable relay is unreachable, not "mic broken"', async () => {
    stubCapture();
    const result = run(async () => ({ ok: false, error: 'network' }));
    await settle();
    const outcome = await result;
    expect(speechUiFromOutcome(outcome)).toBe('unreachable');
  });

  it('a held device is busy — and the engine stops, it does not re-record', async () => {
    stubCapture({ permission: 'deny' });
    const result = run(async () => ({ ok: true, text: 'never' }));
    await settle();
    const outcome = await result;
    expect(outcome.error).toBe('busy');
    expect(outcome.captured).toBe(false);
    expect(micUiFromOutcome(outcome)).toBe('busy');
    // Every rung failed BEFORE audio existed, so nothing was uploaded.
    expect(outcome.detail).toMatch(/^(recorder-plain|recorder-tuned|recorder-basic-mime) · NotReadableError$/);
  });

  it('a browser with no MediaRecorder says unsupported', async () => {
    stubCapture({ hasRecorder: false });
    const result = run(async () => ({ ok: true, text: 'never' }));
    await settle();
    const outcome = await result;
    expect(outcome.error).toBe('no-recorder');
    expect(micUiFromOutcome(outcome)).toBe('unsupported');
  });
});

describe('capture-path policy and honest classification', () => {
  it('Apple records; PC Chrome recognises', () => {
    const apple = APPLE_CAP;
    const chrome = capabilityFromEnv({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36',
      maxTouchPoints: 0,
      hasSpeechRecognition: true,
      hasMediaRecorder: true,
      hasGetUserMedia: true,
      hasAudioElement: true,
      isTypeSupported: () => true,
    });
    expect(speechProbeRoute(apple)).toBe('recorder');
    expect(speechProbeRoute(chrome)).toBe('recognition');
  });

  it('audio-capture is BUSY, and the copy says so', () => {
    expect(micIssueFromRecognitionError('audio-capture')).toBe('busy');
    expect(micIssueFromRecognitionError('audio-capture')).not.toBe('no-device');
    const copy = micIssueCopy('busy', 'en', { apple: true, standalone: false });
    expect(copy.title.toLowerCase()).toContain('busy');
    expect(copy.title.toLowerCase()).not.toContain('no microphone');
    // Busy is retryable in place — no reload, no hardware settings detour.
    expect(copy.retry).not.toBeNull();
    expect(copy.reload).toBeNull();
  });
});
