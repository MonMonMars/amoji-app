/**
 * THE PRIME SUSPECT, PINNED (2026-12-08).
 *
 * Every capture path used to ask for
 *
 *     { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
 *
 * and iOS Safari can reject exactly that with `OverconstrainedError` — most
 * often when the page's `AVAudioSession` is already in `playAndRecord` or on a
 * Bluetooth route. The gate then mapped "anything that is not blocked / busy /
 * no-device" to its catch-all `error`, whose Cantonese copy is
 *
 *     今次係一時失誤，唔係封鎖。再撳一次。
 *
 * which is the sentence the owner read on his iPhone. The raw
 * `DOMException.name` was discarded, so nobody could tell what had happened.
 *
 * THESE TESTS FAIL ON `.382`: the first request there carries the tuned
 * toggles, so a phone that refuses them never opens the microphone at all.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { capabilityFromEnv } from '../lib/audio-capability';
import { probeMicInput, type MicOutcome } from '../lib/mic-engine';
import { classifyMicError, micIssueCopy } from '../lib/mic-recovery';
import { micUiFromOutcome, speechUiFromOutcome } from '../components/PreChatAudioGate';
import { MIC_AUDIO_CONSTRAINTS, MIC_PLAIN_CONSTRAINTS, __resetVoiceSessionForTests } from '../lib/voice-session';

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

type Constraints = MediaStreamConstraints;

/** A working recorder that records exactly one chunk and stops on the timer. */
class OkRecorder {
  static isTypeSupported = () => true;
  mimeType = 'audio/mp4';
  state: 'inactive' | 'recording' = 'inactive';
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(_stream: unknown, public opts?: MediaRecorderOptions) {}
  start() { this.state = 'recording'; }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob([new Uint8Array([1, 2, 3])], { type: this.mimeType }) });
    this.onstop?.();
  }
}

function stubDevice(answer: (c: Constraints) => void) {
  const requests: Constraints[] = [];
  const tracks: { stop: ReturnType<typeof vi.fn> }[] = [];
  const getUserMedia = vi.fn(async (c: Constraints) => {
    requests.push(c);
    answer(c);
    const own = [{ stop: vi.fn() }];
    tracks.push(...own);
    return { getTracks: () => own };
  });
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  vi.stubGlobal('window', { MediaRecorder: OkRecorder });
  vi.stubGlobal('AudioContext', undefined);
  return { requests, tracks, getUserMedia };
}

const grant = () => undefined;
const throwNamed = (name: string) => () => {
  const err = new Error(name);
  err.name = name;
  throw err;
};

const run = (): Promise<MicOutcome> =>
  probeMicInput({
    lang: 'en',
    family: 'recorder',
    capability: APPLE_CAP,
    maxMs: 5,
    storage: null,
    transcribe: async () => ({ ok: true, text: 'hello' }),
  });

beforeEach(() => {
  vi.unstubAllGlobals();
});

afterEach(() => {
  __resetVoiceSessionForTests();
  vi.unstubAllGlobals();
});

describe('the plain request is the first thing the phone is asked for', () => {
  it('the module defaults to `{ audio: true }`, not the tuned toggles', () => {
    expect(MIC_PLAIN_CONSTRAINTS).toEqual({ audio: true });
    // The tuned toggles still exist — but only as the SECOND rung's request.
    expect(MIC_AUDIO_CONSTRAINTS).toEqual({
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    });
  });

  it('succeeds on `{ audio: true }` when the tuned toggles throw OverconstrainedError', async () => {
    // THE regression: a phone that over-constrains. Tuned is the only request
    // that can be refused this way, and it must never be the first one.
    const env = stubDevice((c) => {
      const audio = c.audio;
      if (audio && typeof audio === 'object' && audio.echoCancellation) {
        throwNamed('OverconstrainedError')();
      }
    });

    const outcome = await run();

    expect(outcome.ok).toBe(true);
    expect(outcome.strategy).toBe('recorder-plain');
    expect(outcome.captured).toBe(true);
    // The tuned request was never even attempted.
    expect(env.requests).toEqual([{ audio: true }]);
    expect(env.getUserMedia).toHaveBeenCalledTimes(1);
    // Mic and speech both read as working — this is the sentence the owner
    // should have seen instead of 「今次係一時失誤」.
    expect(micUiFromOutcome(outcome)).toBe('granted');
    expect(speechUiFromOutcome(outcome)).toBe('ok');
  });

  it('an OverconstrainedError is classified `constraint`, with real copy in every language', () => {
    // The concept already existed in mic-recovery; this pins that a refused
    // constraint can never collapse into the gate's catch-all `error`.
    const err = new Error('constraints');
    err.name = 'OverconstrainedError';
    expect(classifyMicError(err)).toBe('constraint');
    for (const lang of ['en', 'yue', 'zh', 'ja'] as const) {
      const copy = micIssueCopy('constraint', lang, { apple: true, standalone: false });
      expect(copy.title.trim(), `constraint.title.${lang}`).not.toBe('');
      expect(copy.body.trim(), `constraint.body.${lang}`).not.toBe('');
    }
  });

  it('a refused plain request descends to the tuned rung with the platform mime', async () => {
    // A device that refuses the bare request but accepts the tuned one: the
    // fallback must be real, and must ask for mp4 on iOS.
    let first = true;
    const env = stubDevice(() => {
      if (first) {
        first = false;
        throwNamed('OverconstrainedError')();
      }
    });

    const outcome = await run();

    expect(outcome.ok).toBe(true);
    expect(outcome.strategy).toBe('recorder-tuned');
    expect(env.requests).toEqual([{ audio: true }, { audio: MIC_AUDIO_CONSTRAINTS }]);
    expect(env.tracks.every((t) => t.stop.mock.calls.length === 1)).toBe(true);
  });

  it('a permission denial is `blocked`, never the catch-all error', async () => {
    stubDevice(throwNamed('NotAllowedError'));
    const outcome = await run();
    expect(outcome.ok).toBe(false);
    expect(outcome.error).toBe('denied');
    expect(micUiFromOutcome(outcome)).toBe('blocked');
    // The raw name is in the detail, so the next report names the layer — plus
    // the audio-session type the rung ran under (this stub has no
    // `navigator.audioSession`, i.e. PC Chrome) and no track to report.
    expect(outcome.detail).toBe('recorder-basic-mime · NotAllowedError');
  });

  it('a missing device is `no-device`, and the copy is not "temporary failure"', async () => {
    stubDevice(throwNamed('NotFoundError'));
    const outcome = await run();
    expect(outcome.error).toBe('no-device');
    expect(micUiFromOutcome(outcome)).toBe('no-device');
  });
});
