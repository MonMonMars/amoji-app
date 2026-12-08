import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { capabilityFromEnv } from '../lib/audio-capability';
import { micIssueCopy, micIssueFromRecognitionError } from '../lib/mic-recovery';
import { probeSpeechWithRecorder, SPEECH_PROBE_MS } from '../lib/mic-recorder';
import type { SttResult } from '../lib/speech-to-text';
import { speechProbeRoute, __resetVoiceSessionForTests } from '../lib/voice-session';

/**
 * "380 still mic not working" — the Apple path, pinned.
 *
 * Two claims:
 *   1. Apple devices transcribe by RECORDING (MediaRecorder → `/stt`), not by
 *      `webkitSpeechRecognition`. That is the path that does not contend for
 *      the page's one audio session.
 *   2. The recognizer's `audio-capture` is classified BUSY ("something else
 *      holds the microphone"), not `no-device` ("no microphone found"). The old
 *      classification sent the owner to hardware settings for a working mic.
 *
 * A relay that is not deployed must degrade to `unreachable`, which the gate
 * renders as "the transcription service did not answer" — never a silent mic.
 */

class FakeMediaRecorder {
  static isTypeSupported = (_mime: string) => true;
  static instances: FakeMediaRecorder[] = [];
  mimeType: string;
  state: 'inactive' | 'recording' = 'inactive';
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public stream: unknown, opts?: { mimeType?: string }) {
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

const settle = () => new Promise<void>((r) => setTimeout(r, 40));

beforeEach(() => {
  FakeMediaRecorder.instances.length = 0;
  vi.unstubAllGlobals();
});

afterEach(() => {
  __resetVoiceSessionForTests();
  vi.unstubAllGlobals();
});

const run = (transcribe: () => Promise<Stt>, mime = 'audio/mp4') =>
  probeSpeechWithRecorder('en', {
    mime,
    maxMs: 1,
    transcribe: () => transcribe(),
  });

describe('the recorder speech probe proves the phone path end-to-end', () => {
  it('is a short check, not a full turn', () => {
    expect(SPEECH_PROBE_MS).toBeGreaterThanOrEqual(1_000);
    expect(SPEECH_PROBE_MS).toBeLessThanOrEqual(3_000);
  });

  it('a transcript means the path works', async () => {
    stubCapture();
    const result = run(async () => ({ ok: true, text: 'hello' }));
    await settle();
    expect(await result).toBe('ok');
    expect(FakeMediaRecorder.instances[0]?.mimeType).toBe('audio/mp4');
  });

  it('a silent clip that the service transcribed as empty is still OK', async () => {
    // Device + permission + relay all worked; the room was quiet.
    stubCapture();
    const result = run(async () => ({ ok: false, error: 'empty' }));
    await settle();
    expect(await result).toBe('ok');
  });

  it('a missing /stt route degrades honestly to unreachable', async () => {
    stubCapture();
    const result = run(async () => ({ ok: false, error: 'no-service' }));
    await settle();
    expect(await result).toBe('unreachable');
  });

  it('an unreachable relay is unreachable, not "mic broken"', async () => {
    stubCapture();
    const result = run(async () => ({ ok: false, error: 'network' }));
    await settle();
    expect(await result).toBe('unreachable');
  });

  it('a held device is busy', async () => {
    stubCapture({ permission: 'deny' });
    const result = run(async () => ({ ok: true, text: 'never' }));
    await settle();
    expect(await result).toBe('busy');
  });

  it('a browser with no MediaRecorder says unsupported', async () => {
    stubCapture({ hasRecorder: false });
    const result = run(async () => ({ ok: true, text: 'never' }));
    await settle();
    expect(await result).toBe('unsupported');
  });
});

describe('capture-path policy and honest classification', () => {
  it('Apple records; PC Chrome recognises', () => {
    const apple = capabilityFromEnv({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
      maxTouchPoints: 5,
      hasSpeechRecognition: true,
      hasMediaRecorder: true,
      hasGetUserMedia: true,
      hasAudioElement: true,
      isTypeSupported: () => true,
    });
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
