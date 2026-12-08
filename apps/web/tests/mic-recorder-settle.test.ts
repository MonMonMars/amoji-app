/**
 * THE RECORDER MUST PROVE IT IS RECORDING (`.386`).
 *
 * The owner's iPhone, live `r2026-12-08.385`, gate showing permission GRANTED:
 *
 *     recorder-plain · watchdog
 *
 * Two and a half minutes of "prepare" and 22 seconds of waiting, after which
 * the app admitted nothing at all. The mechanism, traced line by line:
 *
 *  1. `getUserMedia` resolved and the track still said `readyState: 'live'`,
 *     so the liveness gate passed;
 *  2. `new MediaRecorder(stream)` + `start()` did not throw — but the recorder
 *     NEVER entered `'recording'`; it settled at `'inactive'` (the iOS "ghost
 *     stream" shape the liveness gate cannot catch, because the track was live
 *     at the instant it was checked);
 *  3. at `maxMs` (20 s) `stopAndTranscribe` saw `recorder.state === 'inactive'`
 *     and RETURNED — it never called `finish()`, so the turn was unwakeable;
 *  4. at `maxMs + 2 s` the engine's watchdog fired and reported `watchdog`,
 *     while `captured` had already been set from the phase string, so the
 *     ladder never tried another rung.
 *
 * These tests pin the fixes. The first two FAIL against `.385`: it hangs until
 * the watchdog, and the only detail it can ever produce is `watchdog`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  RECORDER_MUTE_GRACE_MS,
  RECORDER_SETTLE_MS,
  RECORDER_TIMESLICE_MS,
  STREAM_DEAD_RETRY_MS,
  startRecording,
} from '../lib/mic-recorder';
import { probeMicInput, type MicOutcome } from '../lib/mic-engine';
import { capabilityFromEnv } from '../lib/audio-capability';
import { __resetVoiceSessionForTests } from '../lib/voice-session';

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

interface Recording {
  text?: string;
  error?: string;
  detail?: string;
}

/** A track that can be made to die the way WebKit kills one. */
function makeTrack(spec: { readyState?: string; muted?: boolean } = {}) {
  const listeners = new Map<string, Set<() => void>>();
  const track = {
    stop: vi.fn(),
    readyState: spec.readyState ?? 'live',
    muted: spec.muted ?? false,
    addEventListener(type: string, fn: () => void) {
      const set = listeners.get(type) ?? new Set();
      set.add(fn);
      listeners.set(type, set);
    },
    removeEventListener(type: string, fn: () => void) {
      listeners.get(type)?.delete(fn);
    },
    fire(type: string) {
      if (type === 'ended') track.readyState = 'ended';
      if (type === 'mute') track.muted = true;
      if (type === 'unmute') track.muted = false;
      for (const fn of listeners.get(type) ?? []) fn();
    },
    listenerCount: (type: string) => listeners.get(type)?.size ?? 0,
  };
  return track;
}

/**
 * One phone-shaped device.
 *
 * `behaviour` decides what `start()` really does, which is the whole point:
 * a recorder that answers `state: 'recording'` and one that silently stays
 * `inactive` must not be treated the same.
 */
function harness(behaviour: 'records' | 'ghost' | 'stops-never-reports') {
  const track = makeTrack();
  const starts: unknown[][] = [];
  const constructions: number[] = [];
  const instances: Array<{ state: string }> = [];
  const getUserMedia = vi.fn(async () => ({
    getTracks: () => [track],
    getAudioTracks: () => [track],
  }));

  class FakeRecorder {
    static isTypeSupported = () => true;
    mimeType = 'audio/mp4';
    state: 'inactive' | 'recording' = 'inactive';
    ondataavailable: ((e: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(_stream: unknown, ...rest: (MediaRecorderOptions | undefined)[]) {
      constructions.push(rest.length + 1);
      instances.push(this as never);
    }
    start(...args: unknown[]) {
      starts.push(args);
      // 'ghost' is iOS: start() returns normally and the recorder never opens.
      if (behaviour !== 'ghost') this.state = 'recording';
    }
    stop() {
      this.state = 'inactive';
      // 'stops-never-reports' is a recorder whose `onstop` never fires.
      if (behaviour === 'stops-never-reports') return;
      this.ondataavailable?.({ data: new Blob([new Uint8Array([1])], { type: this.mimeType }) });
      this.onstop?.();
    }
  }

  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  vi.stubGlobal('window', { MediaRecorder: FakeRecorder });
  vi.stubGlobal('AudioContext', undefined);
  return { track, starts, constructions, instances, getUserMedia };
}

beforeEach(() => {
  vi.useFakeTimers();
  __resetVoiceSessionForTests();
  vi.unstubAllGlobals();
});

afterEach(() => {
  __resetVoiceSessionForTests();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('stopAndTranscribe always settles', () => {
  it('settles with `inactive-no-data` when the recorder went inactive without an `onstop`', async () => {
    const env = harness('records');
    const results: Recording[] = [];
    const transcribe = vi.fn(async () => ({ ok: true as const, text: 'never' }));
    startRecording({
      lang: 'en',
      mime: '',
      maxMs: 5_000,
      transcribe,
      onResult: (r) => results.push(r),
    });

    // The stream + recorder exist and the settle window confirmed a REAL
    // recording, so this is not the ghost-stream case.
    await vi.advanceTimersByTimeAsync(RECORDER_SETTLE_MS + 50);
    expect(results).toEqual([]);

    // WebKit silently kills the recorder: state goes inactive, no event fires
    // (no `onstop`, no `onerror`, no track `ended`).
    const instance = env.instances[0];
    expect(instance?.state).toBe('recording');
    (instance as unknown as { state: string }).state = 'inactive';

    // Run out the turn's own ceiling. `.385` returned here and hung for 2 s
    // more until the engine watchdog said `watchdog`.
    await vi.advanceTimersByTimeAsync(5_000);
    expect(results).toHaveLength(1);
    expect(results[0]).toEqual({ error: 'error', detail: 'inactive-no-data' });
    expect(transcribe).not.toHaveBeenCalled();
    expect(env.track.stop).toHaveBeenCalled();
  });

  it('abandons a recorder that never entered `recording`, naming it', async () => {
    const env = harness('ghost');
    const results: Recording[] = [];
    startRecording({
      lang: 'en',
      mime: '',
      maxMs: 5_000,
      transcribe: async () => ({ ok: true as const, text: 'never' }),
      onResult: (r) => results.push(r),
    });

    await vi.advanceTimersByTimeAsync(RECORDER_SETTLE_MS + STREAM_DEAD_RETRY_MS + 50);
    expect(results).toHaveLength(1);
    expect(results[0]?.error).toBe('error');
    // The observed recorder state is IN the detail: the next phone report can
    // never be a bare `watchdog` again.
    expect(results[0]?.detail?.startsWith('never-recording:inactive')).toBe(true);
    // The dead stream was stopped, not left open for the next rung to fight.
    expect(env.track.stop).toHaveBeenCalled();
  });
});

describe('the track is the device, so it is watched', () => {
  it('settles immediately with `track-ended` when the track dies mid-turn', async () => {
    const env = harness('records');
    const results: Recording[] = [];
    const transcribe = vi.fn(async () => ({ ok: true as const, text: 'never' }));
    startRecording({
      lang: 'en',
      mime: '',
      maxMs: 20_000,
      transcribe,
      onResult: (r) => results.push(r),
    });

    // Well past the settle window: a real recording is confirmed.
    await vi.advanceTimersByTimeAsync(RECORDER_SETTLE_MS + 100);
    expect(results).toEqual([]);
    expect(transcribe).not.toHaveBeenCalled();

    env.track.fire('ended');
    // Settled at once — no 20 s timer, no upload of a corpse.
    expect(results).toEqual([{ error: 'error', detail: 'track-ended' }]);
    expect(transcribe).not.toHaveBeenCalled();
    // The listener is detached with the session; nothing is left armed.
    expect(env.track.listenerCount('ended')).toBe(0);
  });

  it('names a mute that outlives the grace window, and survives a transient one', async () => {
    const env = harness('records');
    const results: Recording[] = [];
    startRecording({
      lang: 'en',
      mime: '',
      maxMs: 20_000,
      transcribe: async () => ({ ok: true as const, text: 'never' }),
      onResult: (r) => results.push(r),
    });
    await vi.advanceTimersByTimeAsync(RECORDER_SETTLE_MS + 100);

    // WebKit mutes the track for a beat while the session activates. That is
    // NOT death: an `unmute` before the grace window must leave it recording.
    env.track.fire('mute');
    await vi.advanceTimersByTimeAsync(RECORDER_MUTE_GRACE_MS - 100);
    env.track.fire('unmute');
    await vi.advanceTimersByTimeAsync(RECORDER_MUTE_GRACE_MS + 100);
    expect(results).toEqual([]);

    // A mute that persists is a dead track, and it is named as one.
    env.track.fire('mute');
    await vi.advanceTimersByTimeAsync(RECORDER_MUTE_GRACE_MS + 50);
    expect(results).toEqual([{ error: 'error', detail: 'track-muted' }]);
  });
});

describe('the recorder is fed a timeslice and proves it opened', () => {
  it('calls start() with RECORDER_TIMESLICE_MS, not a bare start()', async () => {
    const env = harness('records');
    startRecording({
      lang: 'en',
      mime: '',
      maxMs: 5_000,
      transcribe: async () => ({ ok: true as const, text: 'never' }),
      onResult: () => {},
    });
    await vi.advanceTimersByTimeAsync(RECORDER_SETTLE_MS + 50);
    expect(env.starts).toEqual([[RECORDER_TIMESLICE_MS]]);
  });

  it('fires onCaptured only after the settle window, never on the phase alone', async () => {
    harness('records');
    const captured: number[] = [];
    startRecording({
      lang: 'en',
      mime: '',
      maxMs: 5_000,
      transcribe: async () => ({ ok: true as const, text: 'never' }),
      onCaptured: () => captured.push(1),
      onResult: () => {},
    });
    // `start()` returned and the phase already says `recording`…
    await vi.advanceTimersByTimeAsync(0);
    expect(captured).toEqual([]);
    // …but the proof arrives only when the window closes.
    await vi.advanceTimersByTimeAsync(RECORDER_SETTLE_MS + 50);
    expect(captured).toEqual([1]);
  });

  it('a ghost recorder never fires onCaptured', async () => {
    harness('ghost');
    const captured: number[] = [];
    startRecording({
      lang: 'en',
      mime: '',
      maxMs: 5_000,
      transcribe: async () => ({ ok: true as const, text: 'never' }),
      onCaptured: () => captured.push(1),
      onResult: () => {},
    });
    await vi.advanceTimersByTimeAsync(RECORDER_SETTLE_MS + STREAM_DEAD_RETRY_MS + 50);
    expect(captured).toEqual([]);
  });
});

/* ------------------------------------------------------------------ *
 * The engine: `captured` must not lie, and the ladder must descend
 * ------------------------------------------------------------------ */

/** A ladder harness whose FIRST recorder never opens and whose second works. */
function engineHarness() {
  const getUserMedia = vi.fn(async () => {
    const track = makeTrack();
    return { getTracks: () => [track], getAudioTracks: () => [track] };
  });
  let built = 0;

  class FakeRecorder {
    static isTypeSupported = () => true;
    mimeType = 'audio/mp4';
    state: 'inactive' | 'recording' = 'inactive';
    ondataavailable: ((e: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    onerror: (() => void) | null = null;
    private readonly opens: boolean;
    constructor(_stream: unknown) {
      this.opens = built > 0;
      built += 1;
    }
    start() {
      // Rung 1 is the iOS ghost: start() returns, nothing opens.
      if (this.opens) this.state = 'recording';
    }
    stop() {
      this.state = 'inactive';
      this.ondataavailable?.({ data: new Blob([new Uint8Array([1])], { type: this.mimeType }) });
      this.onstop?.();
    }
  }

  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  vi.stubGlobal('window', { MediaRecorder: FakeRecorder });
  vi.stubGlobal('AudioContext', undefined);
  return { getUserMedia };
}

describe('a rung that never entered `recording` does not count as captured', () => {
  it('reports captured:false and descends to the next rung', async () => {
    engineHarness();
    const attempts: MicOutcome['attempts'] = [];
    const promise = probeMicInput({
      lang: 'en',
      family: 'recorder',
      capability: APPLE_CAP,
      maxMs: 1_000,
      storage: null,
      transcribe: async () => ({ ok: true as const, text: 'hello' }),
      onAttempt: (a) => attempts.push(a),
    });
    await vi.advanceTimersByTimeAsync(10_000);
    const outcome = await promise;

    // Two rungs had to run: the ghost one, then the one that opened.
    expect(attempts.map((a) => a.strategy)).toEqual(['recorder-plain', 'recorder-tuned']);
    // THE BUG, ASSERTED: the first rung must NOT claim it captured audio.
    expect(attempts[0]?.captured).toBe(false);
    expect(attempts[0]?.detail.startsWith('never-recording:inactive')).toBe(true);
    expect(outcome.ok).toBe(true);
    expect(outcome.strategy).toBe('recorder-tuned');
  });
});

describe('the watchdog detail carries the observed state', () => {
  it('reports `watchdog:<state>` instead of a bare `watchdog`', async () => {
    // A recorder that opens and never answers `stop()`: only the watchdog can
    // end the rung, and it must say what the recorder was doing.
    const track = makeTrack();
    const getUserMedia = vi.fn(async () => ({
      getTracks: () => [track],
      getAudioTracks: () => [track],
    }));
    class SilentStopRecorder {
      static isTypeSupported = () => true;
      mimeType = 'audio/mp4';
      state: 'inactive' | 'recording' = 'inactive';
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      onerror: (() => void) | null = null;
      start() { this.state = 'recording'; }
      stop() { this.state = 'inactive'; /* onstop never fires */ }
    }
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    vi.stubGlobal('window', { MediaRecorder: SilentStopRecorder });
    vi.stubGlobal('AudioContext', undefined);

    const promise = probeMicInput({
      lang: 'en',
      family: 'recorder',
      capability: APPLE_CAP,
      maxMs: 1_000,
      storage: null,
      transcribe: async () => ({ ok: true as const, text: 'never' }),
    });
    await vi.advanceTimersByTimeAsync(20_000);
    const outcome = await promise;

    // `.385` said exactly `recorder-... · watchdog`, which named nothing.
    // Now the observed recorder state rides along — and it is the truth:
    // our own `stop()` was issued at the max timer, the recorder settled at
    // `inactive`, and its `onstop` never came.
    expect(outcome.detail).toBe('recorder-plain · watchdog:inactive');
  });
});
