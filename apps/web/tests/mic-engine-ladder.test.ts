/**
 * THE MICROPHONE ENGINE — the ladder itself (2026-12-08 rewrite).
 *
 * The owner: "I suggest to write the mic program again if you cannot fix it
 * within 24 hour". The rewrite is not another branch inside the old probe; it
 * is one ordered list of self-contained capture strategies with one rule:
 * DESCEND ONLY AFTER THE PREVIOUS CAPTURE IS GONE, and stop at the first
 * winner.
 *
 * What this file pins:
 *  1. the ladder's order and family filter are a contract, not an accident;
 *  2. rungs descend in order, the first winner stops the run, and each rung
 *     asks for exactly what it says it asks for;
 *  3. a remembered winner is tried first, and a failure still re-descends and
 *     rewrites the stored winner (a stale pin can never lock the ladder out);
 *  4. no two capture strategies ever overlap — the single lease is observed
 *     from outside (a stream that is still open when the next request starts
 *     would be a second capture client, and this fails).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { capabilityFromEnv } from '../lib/audio-capability';
import {
  MIC_STRATEGIES,
  MIC_STRATEGY_KEY,
  micLadderFor,
  probeMicInput,
  readRememberedStrategy,
  rememberStrategy,
  type MicStorage,
  type MicStrategyId,
} from '../lib/mic-engine';
import { MIC_AUDIO_CONSTRAINTS, __resetVoiceSessionForTests, beginCapture } from '../lib/voice-session';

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

function memoryStore(): MicStorage & { raw(): Map<string, string> } {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, v); },
    removeItem: (k) => { map.delete(k); },
    raw: () => map,
  };
}

/**
 * A phone-shaped environment whose MediaRecorder can REFUSE a given shape, so
 * every rung's failure is deterministic and observable from outside.
 */
function makeEnv(
  refuse: (opts?: MediaRecorderOptions) => boolean = () => false,
  opts: { refuseTuned?: boolean; refuseRequest?: (n: number) => Error | null } = {},
) {
  const constructions: (MediaRecorderOptions | undefined)[] = [];
  /** How many arguments each `new MediaRecorder(...)` was given. */
  const constructionArgs: number[] = [];
  const requests: MediaStreamConstraints[] = [];
  const streams: { stop: ReturnType<typeof vi.fn> }[] = [];
  /** How many previously granted streams were still open when a request began. */
  const openAtRequest: number[] = [];
  const openCount = () => streams.filter((s) => s.stop.mock.calls.length === 0).length;
  /** True while the request on the wire is the tuned one (rung 2). */
  let tunedOnWire = false;

  class FakeRecorder {
    static isTypeSupported = () => true;
    mimeType = 'audio/mp4';
    state: 'inactive' | 'recording' = 'inactive';
    ondataavailable: ((e: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(_stream: unknown, ...rest: (MediaRecorderOptions | undefined)[]) {
      constructions.push(rest[0]);
      constructionArgs.push(rest.length + 1);
      if (refuse(rest[0]) || (opts.refuseTuned && tunedOnWire)) {
        const err = new Error('refused');
        err.name = 'NotSupportedError';
        throw err;
      }
    }
    start() { this.state = 'recording'; }
    stop() {
      this.state = 'inactive';
      this.ondataavailable?.({ data: new Blob([new Uint8Array([1])], { type: this.mimeType }) });
      this.onstop?.();
    }
  }

  const getUserMedia = vi.fn(async (constraints: MediaStreamConstraints) => {
    requests.push(constraints);
    const refusal = opts.refuseRequest?.(requests.length);
    if (refusal) throw refusal;
    openAtRequest.push(openCount());
    const audio = constraints.audio;
    tunedOnWire = Boolean(audio && typeof audio === 'object' && audio.echoCancellation);
    const tracks = [{ stop: vi.fn() }];
    streams.push(...tracks);
    return { getTracks: () => tracks };
  });

  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  vi.stubGlobal('window', { MediaRecorder: FakeRecorder });
  // No endpointer: the max timer ends each rung, which is all this test needs.
  vi.stubGlobal('AudioContext', undefined);
  return { constructions, constructionArgs, requests, openAtRequest, getUserMedia, streams };
}

const run = (storage: MicStorage | null, onAttempt?: (id: MicStrategyId) => void) =>
  probeMicInput({
    lang: 'en',
    family: 'recorder',
    capability: APPLE_CAP,
    maxMs: 5,
    storage,
    transcribe: async () => ({ ok: true, text: 'hello' }),
    onAttempt: (a) => onAttempt?.(a.strategy),
  });

beforeEach(() => {
  vi.unstubAllGlobals();
});

afterEach(() => {
  __resetVoiceSessionForTests();
  vi.unstubAllGlobals();
});

describe('the ladder is a contract', () => {
  it('is exactly the five strategies, in order', () => {
    expect(MIC_STRATEGIES.map((s) => s.id)).toEqual([
      'recorder-plain',
      'recorder-tuned',
      'recorder-basic-mime',
      'recognizer-direct',
      'recognizer-direct-unsupported-guard',
    ]);
    // The first rung is the plain request — the prime-suspect fix.
    expect(MIC_STRATEGIES[0]?.constraints).toEqual({ audio: true });
    expect(MIC_STRATEGIES[1]?.constraints).toEqual({ audio: MIC_AUDIO_CONSTRAINTS });
    expect(MIC_STRATEGIES[2]?.constraints).toEqual({ audio: true });
  });

  it('filters by device family and never crosses it', () => {
    expect(micLadderFor('recorder').map((s) => s.id)).toEqual([
      'recorder-plain',
      'recorder-tuned',
      'recorder-basic-mime',
    ]);
    expect(micLadderFor('recognizer').map((s) => s.id)).toEqual([
      'recognizer-direct',
      'recognizer-direct-unsupported-guard',
    ]);
    // A winner from another family is ignored, never promoted or smuggled in.
    expect(micLadderFor('recognizer', 'recorder-plain').map((s) => s.id)).toEqual([
      'recognizer-direct',
      'recognizer-direct-unsupported-guard',
    ]);
  });
});

describe('the ladder descends in order and stops at the first winner', () => {
  it('plain → tuned → bare, asking for exactly what each rung says', async () => {
    // The first two REQUESTS fail before any recorder exists (a transient
    // device refusal); the third opens. Rung 3 is the bare retry: no options
    // object at all — `{}` was never the fix (`.383` failed inside
    // getUserMedia, before a MediaRecorder existed).
    const env = makeEnv(() => false, {
      refuseRequest: (n) => {
        if (n > 2) return null;
        const err = new Error('refused');
        err.name = 'NotSupportedError';
        return err;
      },
    });
    const store = memoryStore();
    const outcome = await run(store);

    expect(outcome.ok).toBe(true);
    expect(outcome.strategy).toBe('recorder-basic-mime');
    expect(outcome.detail).toBe('');
    expect(outcome.attempts.map((a) => a.strategy)).toEqual([
      'recorder-plain',
      'recorder-tuned',
      'recorder-basic-mime',
    ]);

    // What getUserMedia was asked for, rung by rung.
    expect(env.requests).toEqual([
      { audio: true },
      { audio: MIC_AUDIO_CONSTRAINTS },
      { audio: true },
    ]);
    // Constructor shape: only the winning rung built one, and it was given
    // ONE argument — no `{}`, no `undefined` options object.
    expect(env.constructions).toEqual([undefined]);
    expect(env.constructionArgs).toEqual([1]);

    // The winner is remembered for the next session.
    expect(store.getItem(MIC_STRATEGY_KEY)).toBe('recorder-basic-mime');
  });

  it('never opens the next rung while the previous capture is still live', async () => {
    const env = makeEnv((opts) => opts === undefined);
    await run(memoryStore());
    // Every request saw ZERO previously granted, still-open streams. One
    // non-zero entry would mean two capture clients overlapped.
    expect(env.openAtRequest).toEqual([0, 0]);
    expect(env.getUserMedia).toHaveBeenCalledTimes(2);
  });

  it('a remembered winner is tried FIRST, and one capture is enough', async () => {
    const store = memoryStore();
    rememberStrategy('recorder-basic-mime', store);
    const env = makeEnv();
    const seen: MicStrategyId[] = [];
    const outcome = await run(store, (id) => seen.push(id));

    expect(outcome.strategy).toBe('recorder-basic-mime');
    expect(seen).toEqual(['recorder-basic-mime']);
    // One argument: a remembered bare rung must not invent an options object.
    expect(env.constructions).toEqual([undefined]);
    expect(env.constructionArgs).toEqual([1]);
  });

  it('a remembered winner that fails RE-DESCENDS and rewrites the winner', async () => {
    const store = memoryStore();
    rememberStrategy('recorder-tuned', store);
    // The tuned request itself is refused, so its in-place "retry with the
    // browser default" also lands in a refusal — the rung genuinely fails.
    const env = makeEnv(() => false, { refuseTuned: true });
    const seen: MicStrategyId[] = [];
    const outcome = await run(store, (id) => seen.push(id));

    // Fast path first, then the ladder from the top — a stale pin can slow the
    // first attempt but can never lock the phone out of a working rung.
    expect(seen).toEqual(['recorder-tuned', 'recorder-plain']);
    expect(outcome.ok).toBe(true);
    expect(outcome.strategy).toBe('recorder-plain');
    expect(store.getItem(MIC_STRATEGY_KEY)).toBe('recorder-plain');
    expect(env.requests[1]).toEqual({ audio: true });
  });

  it('a stale / unknown stored id is discarded, never honoured', () => {
    const store = memoryStore();
    store.setItem(MIC_STRATEGY_KEY, 'recorder-magic');
    store.setItem('amoji.micStrategy', 'recorder-tuned');
    store.setItem('amoji.micPath', 'recorder');
    expect(readRememberedStrategy(store)).toBeNull();
    // The older key is purged on sight.
    expect(store.raw().has('amoji.micStrategy')).toBe(false);
    expect(store.raw().has('amoji.micPath')).toBe(false);
    // …and the ladder falls back to the documented order.
    expect(micLadderFor('recorder', readRememberedStrategy(store)).map((s) => s.id)).toEqual([
      'recorder-plain',
      'recorder-tuned',
      'recorder-basic-mime',
    ]);
  });
});

describe('one capture client at a time', () => {
  it('the single lease refuses a second client while one is live', () => {
    makeEnv();
    const held = beginCapture('vad', 'test-holder');
    expect(held).not.toBeNull();
    expect(() => beginCapture('recorder', 'second-client')).toThrow(/capture already live/);
    held?.release();
    // …and the slot is genuinely free again, not merely "not throwing".
    const next = beginCapture('recorder', 'after-release');
    expect(next).not.toBeNull();
    next?.release();
  });

  it('a denied device stops the ladder rather than re-recording the user', async () => {
    // NotReadableError on every rung: the device is held by another app.
    const getUserMedia = vi.fn(async () => {
      const err = new Error('busy');
      err.name = 'NotReadableError';
      throw err;
    });
    class NeverRecorder { static isTypeSupported = () => true; }
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    vi.stubGlobal('window', { MediaRecorder: NeverRecorder });
    vi.stubGlobal('AudioContext', undefined);

    const outcome = await run(memoryStore());
    expect(outcome.ok).toBe(false);
    expect(outcome.captured).toBe(false);
    expect(outcome.error).toBe('busy');
    // Every rung failed BEFORE audio existed, so a retry was legal — but the
    // run ends with the reason, not with a fabricated "listening". The suffix
    // is the new evidence: which audio session the rung was run under (this
    // stub has no `navigator.audioSession`, i.e. PC Chrome).
    expect(outcome.detail).toBe('recorder-basic-mime · NotReadableError');
  });
});
