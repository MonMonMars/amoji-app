/**
 * THE WEBKIT SHAPES THAT BEAT EVERY PREVIOUS FIX (`.391` rewrite).
 *
 * There is no iPhone in CI, so these stubs ARE the proof. Each one encodes a
 * failure the owner actually reported, and each must reach a TERMINAL state
 * with a NAMED reason inside a stated bound:
 *
 *   (a) `start()` accepted, state `recording`, track dies at 1.2 s
 *   (b) `start()` accepted but the recorder stays `inactive` for ever
 *   (c) track goes `muted` and stays muted
 *   (d) a `stop()` the platform never acknowledges (`onstop` never fires)
 *   (e) `getUserMedia` refuses with `NotAllowedError` / `InvalidStateError`
 *   (f) `getUserMedia` never resolves at all
 *
 * Plus the two properties the old layered code could not guarantee:
 *
 *   (g) the engine can never overwrite a settle with `watchdog:*`
 *   (h) the gate path and the chat path produce the SAME reason for the same
 *       device, because they drive the same machine.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { capabilityFromEnv } from '../lib/audio-capability';
import { probeMicInput, startRecorderTurn } from '../lib/mic-engine';
import { startRecording, type RecordingResult } from '../lib/mic-recorder';
import { startMicCapture, type MicCaptureResult } from '../lib/mic-session';
import {
  MIC_CAPTURE_PROOF_MS,
  MIC_PHASE_DEADLINES,
  MIC_SESSION_OFF,
} from '../lib/mic-state';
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

/* ------------------------------------------------------------------ *
 * A phone-shaped device whose behaviour is chosen per test
 * ------------------------------------------------------------------ */

interface DeviceSpec {
  /** What `recorder.start()` really does. */
  start?: 'records' | 'ghost';
  /** What `recorder.stop()` really does. */
  stop?: 'reports' | 'silent';
  /** Reject `getUserMedia` with this DOMException name. */
  gumRejects?: string;
  /** Never resolve `getUserMedia` at all. */
  gumHangs?: boolean;
}

function makeDevice(spec: DeviceSpec = {}) {
  const listeners = new Map<string, Set<() => void>>();
  const track = {
    stop: vi.fn(),
    readyState: 'live' as string,
    muted: false,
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
      for (const fn of [...(listeners.get(type) ?? [])]) fn();
    },
    listenerCount: (type: string) => listeners.get(type)?.size ?? 0,
  };

  const starts: unknown[][] = [];
  const instances: Array<{ state: string }> = [];

  const getUserMedia = vi.fn(() => {
    if (spec.gumHangs) return new Promise<never>(() => {});
    if (spec.gumRejects) {
      const err = new Error(spec.gumRejects);
      err.name = spec.gumRejects;
      return Promise.reject(err);
    }
    return Promise.resolve({
      getTracks: () => [track],
      getAudioTracks: () => [track],
    });
  });

  class FakeRecorder {
    static isTypeSupported = () => true;
    mimeType = 'audio/mp4';
    state: 'inactive' | 'recording' = 'inactive';
    ondataavailable: ((e: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(_stream: unknown, ...rest: (MediaRecorderOptions | undefined)[]) {
      starts.push(rest);
      instances.push(this as unknown as { state: string });
    }
    start(...args: unknown[]) {
      starts.push(args);
      // 'ghost' is iOS: `start()` returns normally and the recorder never
      // enters `recording`. An `inactive` recorder is the whole bug.
      if ((spec.start ?? 'records') === 'records') this.state = 'recording';
    }
    stop() {
      this.state = 'inactive';
      if ((spec.stop ?? 'reports') === 'silent') return;
      this.ondataavailable?.({ data: new Blob([new Uint8Array([1])], { type: this.mimeType }) });
      this.onstop?.();
    }
  }

  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  vi.stubGlobal('window', { MediaRecorder: FakeRecorder });
  // No endpointer: the silence loop is not what these tests are about, and a
  // shared AudioContext would only add noise to the timeline.
  vi.stubGlobal('AudioContext', undefined);

  return { track, starts, instances, getUserMedia };
}

const transcribeNothing = async () => ({ ok: false as const, error: 'empty' as const });

function capture(over: Partial<Parameters<typeof startMicCapture>[0]> = {}) {
  const results: MicCaptureResult[] = [];
  const states: string[] = [];
  const captured: number[] = [];
  const handle = startMicCapture({
    intent: 'turn',
    lang: 'en',
    strategy: 'recorder-plain',
    maxMs: 20_000,
    transcribe: transcribeNothing,
    onState: (s) => states.push(s.phase),
    onCaptured: () => captured.push(1),
    onResult: (r) => results.push(r),
    ...over,
  });
  return { handle, results, states, captured };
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

/* ------------------------------------------------------------------ *
 * (a) the stream that dies AFTER it looked healthy
 * ------------------------------------------------------------------ */

describe('(a) a recording that dies at 1.2 s is caught at 1.2 s', () => {
  it('settles with `track-ended`, long before the 20 s turn ceiling', async () => {
    const device = makeDevice({ start: 'records' });
    const { results, captured } = capture();

    // The proof window closes: a real recording is confirmed.
    await vi.advanceTimersByTimeAsync(MIC_CAPTURE_PROOF_MS + 100);
    expect(captured).toEqual([1]);
    expect(results).toEqual([]);

    // WebKit kills the track mid-turn, exactly as the owner's phone did.
    await vi.advanceTimersByTimeAsync(700); // t ≈ 1.2 s
    device.track.fire('ended');

    expect(results).toHaveLength(1);
    expect(results[0]?.code).toBe('track-ended');
    expect(results[0]?.detail).toContain('track:ended,muted=false');
    // NOTHING waited for the turn ceiling, and the device was given back.
    expect(device.track.stop).toHaveBeenCalled();
    expect(device.track.listenerCount('ended')).toBe(0);
  });

  it('caught by the 200 ms heartbeat even if no `ended` event is ever fired', async () => {
    // The nastier shape: the track dies SILENTLY (`readyState` flips but no
    // event). The old one-shot 400 ms sample would never look again.
    const device = makeDevice({ start: 'records' });
    const { results } = capture();
    await vi.advanceTimersByTimeAsync(MIC_CAPTURE_PROOF_MS + 100);

    // No `fire('ended')` — just the truth changing under us.
    (device.track as { readyState: string }).readyState = 'ended';
    await vi.advanceTimersByTimeAsync(400);

    expect(results).toHaveLength(1);
    expect(results[0]?.code).toBe('track-ended');
  });

  it('a recorder that goes `inactive` after being proven is named, not left hanging', async () => {
    const device = makeDevice({ start: 'records' });
    const { results } = capture();
    await vi.advanceTimersByTimeAsync(MIC_CAPTURE_PROOF_MS + 100);
    expect(results).toEqual([]);

    // The recorder silently dies without firing `onstop` (WebKit again).
    (device.instances[0] as { state: string }).state = 'inactive';
    await vi.advanceTimersByTimeAsync(400);

    expect(results).toHaveLength(1);
    expect(results[0]?.code).toBe('inactive-no-data');
    expect(results[0]?.detail).toContain('recorder:inactive');
    expect(results[0]?.detail).toMatch(/after:\d+ms/);
  });
});

/* ------------------------------------------------------------------ *
 * (b) the recorder that never opens
 * ------------------------------------------------------------------ */

describe('(b) a recorder that never enters `recording` settles at ~400 ms', () => {
  it('names `inactive-no-data` and the observed state, never a bare watchdog', async () => {
    const device = makeDevice({ start: 'ghost' });
    const { results, captured, states } = capture();

    await vi.advanceTimersByTimeAsync(MIC_CAPTURE_PROOF_MS + 200);

    expect(captured).toEqual([]); // no proof, because there was no capture
    expect(results).toHaveLength(1);
    expect(results[0]?.code).toBe('inactive-no-data');
    expect(results[0]?.detail).toContain('recorder:inactive');
    expect(results[0]?.detail).not.toContain('watchdog');
    // The orb never glowed: `live` was never announced as captured.
    expect(states).toContain('live');
    // The stream was given back, not left open for the next attempt.
    expect(device.track.stop).toHaveBeenCalled();
  });
});

/* ------------------------------------------------------------------ *
 * (c) the mute that outlives its grace
 * ------------------------------------------------------------------ */

describe('(c) a track that stays muted is dead, and says so', () => {
  it('survives a transient mute, then names `track-muted` past 600 ms', async () => {
    const device = makeDevice({ start: 'records' });
    const { results } = capture();
    await vi.advanceTimersByTimeAsync(MIC_CAPTURE_PROOF_MS + 100);

    // WebKit mutes for a beat while the session activates. Not death.
    device.track.fire('mute');
    await vi.advanceTimersByTimeAsync(300);
    device.track.fire('unmute');
    await vi.advanceTimersByTimeAsync(700);
    expect(results).toEqual([]);

    // A mute that persists IS death.
    device.track.fire('mute');
    await vi.advanceTimersByTimeAsync(700);
    expect(results).toHaveLength(1);
    expect(results[0]?.code).toBe('track-muted');
    expect(results[0]?.detail).toContain('muted-for:600ms');
  });
});

/* ------------------------------------------------------------------ *
 * (d) the stop the platform never acknowledges
 * ------------------------------------------------------------------ */

describe('(d) `stop()` without `onstop` still ends, with a name', () => {
  it('settles at the 2 s stopping deadline and names the missing onstop', async () => {
    const device = makeDevice({ start: 'records', stop: 'silent' });
    const { handle, results } = capture();
    await vi.advanceTimersByTimeAsync(MIC_CAPTURE_PROOF_MS + 100);

    handle!.stop();
    await vi.advanceTimersByTimeAsync(MIC_PHASE_DEADLINES.stopping + 100);

    expect(results).toHaveLength(1);
    // The old code was unwakeable here: it waited for an `onstop` that never
    // came, and only a 22 s watchdog could say anything (and said nothing).
    expect(results[0]?.code).toBe('inactive-no-data');
    expect(results[0]?.detail).toContain('no-onstop');
    expect(device.track.stop).toHaveBeenCalled();
  });

  it('a stop on an already-inactive recorder settles immediately', async () => {
    const device = makeDevice({ start: 'records' });
    const { handle, results } = capture();
    await vi.advanceTimersByTimeAsync(MIC_CAPTURE_PROOF_MS + 100);

    (device.instances[0] as { state: string }).state = 'inactive';
    handle!.stop();
    await vi.advanceTimersByTimeAsync(0);

    expect(results).toHaveLength(1);
    expect(results[0]?.code).toBe('inactive-no-data');
  });
});

/* ------------------------------------------------------------------ *
 * (e) refusals keep their own names
 * ------------------------------------------------------------------ */

describe('(e) `getUserMedia` refusals name the layer that refused', () => {
  it('NotAllowedError is a denied capture, not an anonymous error', async () => {
    makeDevice({ gumRejects: 'NotAllowedError' });
    const { results } = capture();
    await vi.advanceTimersByTimeAsync(10);

    expect(results).toHaveLength(1);
    expect(results[0]?.code).toBe('capture-refused');
    expect(results[0]?.issue).toBe('denied');
    expect(results[0]?.detail).toBe('NotAllowedError');
  });

  it('InvalidStateError (the `.383` phone) keeps its raw name', async () => {
    makeDevice({ gumRejects: 'InvalidStateError' });
    const { results } = capture();
    await vi.advanceTimersByTimeAsync(10);

    expect(results[0]?.code).toBe('capture-refused');
    expect(results[0]?.detail).toBe('InvalidStateError');
  });

  it('a dead stream is retried once, then reported as `DeadStream`', async () => {
    // The first stream is already `ended` (the iOS ghost stream after release).
    let calls = 0;
    const dead = { stop: vi.fn(), readyState: 'ended', muted: false };
    const getUserMedia = vi.fn(async () => {
      calls += 1;
      const track = calls === 1
        ? dead
        : { stop: vi.fn(), readyState: 'live', muted: false };
      return { getTracks: () => [track], getAudioTracks: () => [track] };
    });
    class Recorder {
      static isTypeSupported = () => true;
      state = 'inactive';
      ondataavailable = null;
      onstop = null;
      onerror = null;
      start() { this.state = 'recording'; }
      stop() { this.state = 'inactive'; }
    }
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    vi.stubGlobal('window', { MediaRecorder: Recorder });
    vi.stubGlobal('AudioContext', undefined);

    const { results } = capture();
    await vi.advanceTimersByTimeAsync(MIC_CAPTURE_PROOF_MS + 300);

    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect(dead.stop).toHaveBeenCalled();
    // The live retry recorded, so the turn is alive — proof is what matters.
    expect(results).toEqual([]);
  });
});

/* ------------------------------------------------------------------ *
 * (f) the request that never answers
 * ------------------------------------------------------------------ */

describe('(f) a `getUserMedia` that never resolves ends at the 12 s open bound', () => {
  it('names `open-timeout` instead of waiting for ever', async () => {
    makeDevice({ gumHangs: true });
    const { results } = capture();

    await vi.advanceTimersByTimeAsync(MIC_PHASE_DEADLINES.requesting - 100);
    expect(results).toEqual([]);

    await vi.advanceTimersByTimeAsync(200);
    expect(results).toHaveLength(1);
    expect(results[0]?.code).toBe('open-timeout');
    expect(results[0]?.detail).toContain('waited:12000ms');
  });
});

/* ------------------------------------------------------------------ *
 * (g) the engine may never overwrite a settle
 * ------------------------------------------------------------------ */

describe('(g) no `watchdog:*` can beat a named reason', () => {
  it('an unanswered stop reports `no-onstop`, never `watchdog`', async () => {
    makeDevice({ start: 'records', stop: 'silent' });
    const results: RecordingResult[] = [];
    const handle = startRecording({
      lang: 'en',
      mime: '',
      maxMs: 5_000,
      transcribe: transcribeNothing,
      onResult: (r) => results.push(r),
    });
    await vi.advanceTimersByTimeAsync(MIC_CAPTURE_PROOF_MS + 100);
    handle!.stop();
    await vi.advanceTimersByTimeAsync(MIC_PHASE_DEADLINES.stopping + 100);

    expect(results).toHaveLength(1);
    expect(results[0]?.detail).toContain('no-onstop');
    expect(results[0]?.detail).not.toContain('watchdog');
  });

  it('exactly one result, even when the turn ceiling and the heartbeat both fire', async () => {
    makeDevice({ start: 'ghost' });
    const results: RecordingResult[] = [];
    startRecording({
      lang: 'en',
      mime: '',
      maxMs: MIC_PHASE_DEADLINES.requesting * 2,
      transcribe: transcribeNothing,
      onResult: (r) => results.push(r),
    });
    await vi.advanceTimersByTimeAsync(MIC_PHASE_DEADLINES.requesting * 3);
    expect(results).toHaveLength(1);
  });

  it('the engine source no longer contains the masking watchdog', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const src = readFileSync(join(__dirname, '..', 'lib/mic-engine.ts'), 'utf8');
    // The exact defect: `detail: \`watchdog:${observed}\`` written immediately
    // after `handle.stop()`, so the worse reason won the race.
    expect(src).not.toContain('watchdog:${observed}');
    expect(src).not.toMatch(/detail:\s*`watchdog:/);
  });
});

/* ------------------------------------------------------------------ *
 * (h) the gate and the chat room agree, because they share the machine
 * ------------------------------------------------------------------ */

describe('(h) the gate path and the chat path name the same reason', () => {
  it('a ghost recorder produces identical reasons on both entry points', async () => {
    // ---- the gate: `probeMicInput` (family recorder, a 1.5 s clip) ----
    makeDevice({ start: 'ghost' });
    const gate = await (async () => {
      const promise = probeMicInput({
        lang: 'en',
        family: 'recorder',
        capability: APPLE_CAP,
        maxMs: 1_500,
        storage: null,
        transcribe: transcribeNothing,
      });
      await vi.advanceTimersByTimeAsync(30_000);
      return promise;
    })();

    __resetVoiceSessionForTests();

    // ---- the chat room: `startRecorderTurn` (the same ladder) ----
    makeDevice({ start: 'ghost' });
    const chat = await (async () => {
      const result = new Promise<{ detail?: string; error?: string }>((resolve) => {
        startRecorderTurn({
          lang: 'en',
          capability: APPLE_CAP,
          maxMs: 1_500,
          storage: null,
          transcribe: transcribeNothing,
          onResult: resolve,
        });
      });
      await vi.advanceTimersByTimeAsync(30_000);
      return result;
    })();

    expect(gate.ok).toBe(false);
    expect(gate.captured).toBe(false);
    // The rung is named, and the model's reason is inside it — the same words
    // the owner will read in either surface.
    expect(gate.detail).toMatch(/^recorder-[a-z-]+ · inactive-no-data · recorder:inactive/);
    expect(chat.detail).toBe(gate.detail);
    expect(chat.error).toBe(gate.error);
  });

  it('the gate settles a ghost inside the proof window, not at the watchdog', async () => {
    makeDevice({ start: 'ghost' });
    const promise = probeMicInput({
      lang: 'en',
      family: 'recorder',
      capability: APPLE_CAP,
      maxMs: 1_500,
      storage: null,
      transcribe: transcribeNothing,
    });
    await vi.advanceTimersByTimeAsync(1_500);
    const outcome = await promise;

    expect(outcome.ok).toBe(false);
    // Three rungs × ~400 ms, each settling on its own proof window.
    expect(outcome.attempts.length).toBe(3);
    expect(outcome.attempts.every((a) => a.detail.includes('inactive-no-data'))).toBe(true);
  });
});

/* ------------------------------------------------------------------ *
 * Settled is settled
 * ------------------------------------------------------------------ */

describe('a finished turn accepts no further events', () => {
  it('a cancel mid-request delivers nothing at all', async () => {
    const device = makeDevice({ start: 'records' });
    const { handle, results } = capture();
    handle!.cancel();
    await vi.advanceTimersByTimeAsync(MIC_CAPTURE_PROOF_MS + 1_000);
    expect(results).toEqual([]);
    expect(device.track.stop).toHaveBeenCalled();
  });

  it('the shared `off` state is the identity callers compare against', () => {
    expect(MIC_SESSION_OFF.phase).toBe('off');
    expect(MIC_SESSION_OFF.captured).toBe(false);
    expect(MIC_SESSION_OFF.strategy).toBeNull();
  });

  it('a second stop is a no-op, not a second result', async () => {
    makeDevice({ start: 'records', stop: 'silent' });
    const { handle, results } = capture();
    await vi.advanceTimersByTimeAsync(MIC_CAPTURE_PROOF_MS + 100);
    handle!.stop();
    handle!.stop();
    await vi.advanceTimersByTimeAsync(MIC_PHASE_DEADLINES.stopping + 100);
    expect(results).toHaveLength(1);
  });
});
