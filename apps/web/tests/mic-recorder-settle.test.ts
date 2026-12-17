/**
 * THE RECORDER ADAPTER MUST ALWAYS SETTLE — and must never invent a reason.
 *
 * History: `.385`'s phone printed `recorder-plain · watchdog` after 22 s and
 * `.386` tried to fix that with a one-shot 400 ms `verifyRecording` sample plus
 * a `verifyTimer`/`maxTimer`/`settleTimer` trio. The owner's `.390` phone still
 * failed (「Mic Still not working」), so `.391` rewrote the seam: the truth is
 * now the pure reducer in `lib/mic-state.ts`, executed by `lib/mic-session.ts`.
 * `lib/mic-recorder.ts` is a THIN adapter that translates the model's phases
 * and named failures into the room's existing vocabulary.
 *
 * These tests pin the adapter contract only. The WebKit shapes themselves —
 * track dying at 1.2 s, a recorder that never opens, a mute that persists, a
 * `stop()` nobody acknowledges — are proven against the runtime in
 * `tests/mic-settle-webkit.test.ts`, and the model's rules in
 * `tests/mic-state-reducer.test.ts`.
 *
 * The owner's failure vocabulary is deliberately preserved:
 *   `inactive-no-data` · `track-ended` · `track-muted` · `open-timeout`
 * The anonymous `watchdog:<state>` is GONE — by design.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  MIC_CAPTURE_PROOF_MS,
  MIC_MUTE_GRACE_MS,
  MIC_PHASE_DEADLINES,
  MIC_TIMESLICE_MS,
} from '../lib/mic-state';
import { startRecording } from '../lib/mic-recorder';
import { probeMicInput, type MicOutcome } from '../lib/mic-engine';
import { capabilityFromEnv } from '../lib/audio-capability';
import { __setCreateGainedRecordTapForTests } from '../lib/mic-capture-gain';
import { __resetVoiceSessionForTests } from '../lib/voice-session';
import { livePcmTapStub } from './helpers/live-pcm-tap';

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
 * One phone-shaped device. `behaviour` decides what `start()` really does,
 * which is the whole point: a recorder that answers `state: 'recording'` and
 * one that silently stays `inactive` must not be treated the same.
 */
function harness(behaviour: 'records' | 'ghost' | 'stops-never-reports') {
  const track = makeTrack();
  const starts: unknown[][] = [];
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
    constructor(_stream: unknown) {
      instances.push(this as unknown as { state: string });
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
  return { track, starts, instances, getUserMedia };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.unstubAllGlobals();
  __resetVoiceSessionForTests();
  __setCreateGainedRecordTapForTests(async (s) => livePcmTapStub(s));
});

afterEach(() => {
  __setCreateGainedRecordTapForTests(null);
  __resetVoiceSessionForTests();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('the adapter always settles, and names what happened', () => {
  it('a recorder that goes inactive without an `onstop` settles `inactive-no-data`', async () => {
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

    // The stream + recorder exist and the proof window confirmed a recording.
    await vi.advanceTimersByTimeAsync(MIC_CAPTURE_PROOF_MS + 50);
    expect(results).toEqual([]);

    // WebKit silently kills the recorder: state goes inactive, no event fires.
    (env.instances[0] as { state: string }).state = 'inactive';

    // The turn ceiling arrives; the stop is issued and nothing comes back, so
    // the stopping deadline names it. `.385` returned here and hung.
    await vi.advanceTimersByTimeAsync(5_000 + MIC_PHASE_DEADLINES.stopping + 100);
    expect(results).toHaveLength(1);
    expect(results[0]?.error).toBe('error');
    expect(results[0]?.detail).toMatch(/^(inactive-no-data|inactive-no-data · no-onstop)/);
    expect(transcribe).not.toHaveBeenCalled();
    expect(env.track.stop).toHaveBeenCalled();
  });

  it('a recorder that never enters `recording` is abandoned inside the proof window', async () => {
    const env = harness('ghost');
    const results: Recording[] = [];
    startRecording({
      lang: 'en',
      mime: '',
      maxMs: 5_000,
      transcribe: async () => ({ ok: true as const, text: 'never' }),
      onResult: (r) => results.push(r),
    });

    await vi.advanceTimersByTimeAsync(MIC_CAPTURE_PROOF_MS + 100);
    expect(results).toHaveLength(1);
    expect(results[0]?.error).toBe('error');
    // The observed recorder state is IN the detail: a phone report can never
    // be a bare `watchdog` again.
    expect(results[0]?.detail?.startsWith('inactive-no-data · recorder:inactive')).toBe(true);
    // The dead stream was stopped, not left open for the next rung to fight.
    expect(env.track.stop).toHaveBeenCalled();
  });
});

describe('the track is the device, so it is watched', () => {
  it('settles at once with `track-ended` when the track dies mid-turn', async () => {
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

    // Well past the proof window: a real recording is confirmed.
    await vi.advanceTimersByTimeAsync(MIC_CAPTURE_PROOF_MS + 100);
    expect(results).toEqual([]);
    expect(transcribe).not.toHaveBeenCalled();

    env.track.fire('ended');
    // Settled at once — no 20 s timer, no upload of a corpse.
    expect(results).toHaveLength(1);
    expect(results[0]?.detail?.startsWith('track-ended')).toBe(true);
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
    await vi.advanceTimersByTimeAsync(MIC_CAPTURE_PROOF_MS + 100);

    // WebKit mutes the track for a beat while the session activates. That is
    // NOT death: an `unmute` before the grace window must leave it recording.
    env.track.fire('mute');
    await vi.advanceTimersByTimeAsync(MIC_MUTE_GRACE_MS - 100);
    env.track.fire('unmute');
    await vi.advanceTimersByTimeAsync(MIC_MUTE_GRACE_MS + 100);
    expect(results).toEqual([]);

    // A mute that persists is a dead track, and it is named as one.
    env.track.fire('mute');
    await vi.advanceTimersByTimeAsync(MIC_MUTE_GRACE_MS + 50);
    expect(results).toHaveLength(1);
    expect(results[0]?.detail?.startsWith('track-muted')).toBe(true);
  });
});

describe('the recorder is fed a timeslice and proves it opened', () => {
  it('calls start() with the timeslice, not a bare start()', async () => {
    const env = harness('records');
    startRecording({
      lang: 'en',
      mime: '',
      maxMs: 5_000,
      transcribe: async () => ({ ok: true as const, text: 'never' }),
      onResult: () => {},
    });
    await vi.advanceTimersByTimeAsync(MIC_CAPTURE_PROOF_MS + 50);
    expect(env.starts).toEqual([[MIC_TIMESLICE_MS]]);
  });

  it('fires onCaptured only after the proof window, never on the phase alone', async () => {
    harness('records');
    const captured: number[] = [];
    const states: string[] = [];
    startRecording({
      lang: 'en',
      mime: '',
      maxMs: 5_000,
      transcribe: async () => ({ ok: true as const, text: 'never' }),
      onCaptured: () => captured.push(1),
      onState: (s) => states.push(s.phase),
      onResult: () => {},
    });
    // `start()` returned and the recorder says `recording`…
    await vi.advanceTimersByTimeAsync(0);
    expect(captured).toEqual([]);
    // …but the proof arrives only when the window closes.
    await vi.advanceTimersByTimeAsync(MIC_CAPTURE_PROOF_MS + 50);
    expect(captured).toEqual([1]);
    expect(states).toContain('recording');
  });

  it('a ghost recorder never fires onCaptured and never reports `recording`', async () => {
    harness('ghost');
    const captured: number[] = [];
    const states: string[] = [];
    startRecording({
      lang: 'en',
      mime: '',
      maxMs: 5_000,
      transcribe: async () => ({ ok: true as const, text: 'never' }),
      onCaptured: () => captured.push(1),
      onState: (s) => states.push(s.phase),
      onResult: () => {},
    });
    await vi.advanceTimersByTimeAsync(MIC_CAPTURE_PROOF_MS + 100);
    expect(captured).toEqual([]);
    // The orb may not glow over a capture that never existed.
    expect(states).not.toContain('recording');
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
    expect(attempts[0]?.detail.startsWith('inactive-no-data')).toBe(true);
    expect(outcome.ok).toBe(true);
    expect(outcome.strategy).toBe('recorder-tuned');
  });
});

describe('a stop the platform never acknowledges is named, not masked', () => {
  it('reports the missing `onstop`, and never `watchdog:*`', async () => {
    // A recorder that opens and never answers `stop()`: only a deadline can
    // end the rung, and it must say what actually happened.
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

    // `.385`/`.386` said `recorder-... · watchdog` (then `watchdog:inactive`),
    // which named nothing actionable. Now the missing `onstop` is the reason.
    expect(outcome.detail).toContain('no-onstop');
    expect(outcome.detail).not.toContain('watchdog');
  });
});
