/**
 * THE SILENT ROUTE — a turn whose microphone delivered no voice is NAMED, and
 * named EARLY (owner measurement, 2026-12-09).
 *
 * The owner recorded six silent seconds on a Bluetooth ear ring and the
 * service answered with 「字幕志愿者 李宗盛」 — an invented line. Inside the
 * chat room the same route makes the turn look like it "turns off": the
 * recorder runs, nothing is heard, and the only thing that eventually closes
 * it is the 25 s ceiling.
 *
 * These tests pin three properties:
 *
 *   1. a turn with NO frame above the speech threshold ends with
 *      `silent-route` well before the turn ceiling, and the detail names the
 *      input route and the measured frame counts;
 *   2. that recording is NOT uploaded — an invented transcript may not reach
 *      the chat as the owner's words;
 *   3. a turn that DID contain speech keeps the normal `silence` ending and is
 *      uploaded as before (no regression to the path that works).
 *
 * A probe (the pre-chat gate's 1.5 s self-test) is exempt by construction: a
 * quiet room is a PASS there. That is asserted too, so the gate path cannot
 * gain this verdict by accident.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { startMicCapture, type MicCaptureResult } from '../lib/mic-session';
import {
  MIC_SILENCE_MS,
  MIC_SILENT_ROUTE_MS,
  MIC_SPEECH_FRAMES,
  MIC_TURN_MS,
  type MicSessionState,
} from '../lib/mic-state';
import { resetSharedAudioContextForTests } from '../lib/audio-output';
import { __setCreateGainedRecordTapForTests } from '../lib/mic-capture-gain';
import { __resetVoiceSessionForTests } from '../lib/voice-session';
import { livePcmTapStub } from './helpers/live-pcm-tap';

describe('the numbers', () => {
  it('a never-spoke turn is named at 4 s, long before the 25 s ceiling', () => {
    expect(MIC_SILENT_ROUTE_MS).toBe(4_000);
    // Long enough for a person to tap and then start speaking…
    expect(MIC_SILENT_ROUTE_MS).toBeGreaterThan(MIC_SILENCE_MS);
    // …and short enough that nobody waits half a minute to be told nothing.
    expect(MIC_SILENT_ROUTE_MS * 4).toBeLessThan(MIC_TURN_MS);
    expect(MIC_SPEECH_FRAMES).toBeGreaterThanOrEqual(2);
  });
});

describe('a route that delivers no voice', () => {
  it('ends with `silent-route` before the ceiling, naming the route and the frames', async () => {
    makeDevice('iPhone咪高風');
    const { results, transcribe } = capture();
    setLevel(0); // the ear-ring route: capture runs, nothing is heard

    await vi.advanceTimersByTimeAsync(MIC_SILENT_ROUTE_MS + 400);

    expect(results).toHaveLength(1);
    expect(results[0]?.code).toBe('silent-route');
    expect(results[0]?.route).toBe('iPhone咪高風');
    expect(results[0]?.detail).toContain('route:iPhone咪高風');
    expect(results[0]?.detail).toContain('voiced:0/');
    // NOTHING was uploaded: an invented transcript is worse than none.
    expect(transcribe).not.toHaveBeenCalled();
    // And it did not wait for the 25 s ceiling.
    await vi.advanceTimersByTimeAsync(MIC_TURN_MS);
    expect(results).toHaveLength(1);
  });

  it('a late close still names the route even when the labels are hidden', async () => {
    makeDevice('');
    const { results } = capture();
    setLevel(0);
    await vi.advanceTimersByTimeAsync(MIC_SILENT_ROUTE_MS + 400);
    expect(results[0]?.code).toBe('silent-route');
    expect(results[0]?.detail).toContain('route:unknown');
  });
});

describe('a turn that did contain speech is unchanged', () => {
  it('keeps the normal 2.4 s silence ending, and uploads the words', async () => {
    makeDevice('iPhone咪高風');
    const { results, states, transcribe } = capture({
      transcribe: async () => ({ ok: true as const, text: '你好' }),
    });

    await vi.advanceTimersByTimeAsync(800); // proof window + voiced frames
    expect(results).toEqual([]);
    setLevel(0); // he stops talking
    await vi.advanceTimersByTimeAsync(MIC_SILENCE_MS - 200);
    expect(results).toEqual([]);
    await vi.advanceTimersByTimeAsync(400);

    expect(transcribe).toHaveBeenCalledTimes(1);
    expect(results[0]?.text).toBe('你好');
    expect(results[0]?.cause).toBe('silence');
    expect(states.find((s) => s.phase === 'stopping')?.stoppedBy).toBe('silence');
  });

  it('does not name `silent-route` merely because the last frames are quiet', async () => {
    makeDevice('iPhone咪高風');
    const { results } = capture({ transcribe: async () => ({ ok: false as const, error: 'empty' }) });
    await vi.advanceTimersByTimeAsync(800);
    setLevel(0);
    await vi.advanceTimersByTimeAsync(MIC_SILENCE_MS + 400);
    // Speech DID occur, so the honest ending is the service's `empty` with the
    // silence cause — never the silent-route verdict.
    expect(results).toHaveLength(1);
    expect(results[0]?.code).toBe('empty');
    expect(results[0]?.detail).toContain('stt:empty');
    expect(results[0]?.detail).toContain('cause:silence');
  });
});

describe('the gate probe is exempt', () => {
  it('a quiet probe still settles as a probe, not a silent route', async () => {
    makeDevice('iPhone咪高風');
    const results: MicCaptureResult[] = [];
    const transcribe = vi.fn(async () => ({ ok: false as const, error: 'empty' as const }));
    startMicCapture({
      intent: 'probe',
      lang: 'en',
      strategy: 'recorder-plain',
      onResult: (r) => results.push(r),
      transcribe,
    });
    setLevel(0);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(results).toHaveLength(1);
    expect(results[0]?.code).not.toBe('silent-route');
    expect(results[0]?.code).toBe('empty');
  });
});

/* ------------------------------------------------------------------ *
 * The phone-shaped device (mirrors mic-turn-ceiling.test.ts)
 * ------------------------------------------------------------------ */

let level = 0;
const setLevel = (next: number) => { level = next; };

function makeDevice(label: string) {
  const listeners = new Map<string, Set<() => void>>();
  const track = {
    stop: vi.fn(),
    readyState: 'live' as string,
    muted: false,
    label,
    getSettings: () => ({ deviceId: 'built-in' }),
    addEventListener(type: string, fn: () => void) {
      const set = listeners.get(type) ?? new Set();
      set.add(fn);
      listeners.set(type, set);
    },
    removeEventListener(type: string, fn: () => void) {
      listeners.get(type)?.delete(fn);
    },
  };

  const getUserMedia = vi.fn(() => Promise.resolve({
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
    start() { this.state = 'recording'; }
    stop() {
      this.state = 'inactive';
      this.ondataavailable?.({ data: new Blob([new Uint8Array([1, 2, 3])], { type: this.mimeType }) });
      this.onstop?.();
    }
  }

  class FakeAnalyser {
    fftSize = 1024;
    getFloatTimeDomainData(buf: Float32Array) { buf.fill(level); }
  }
  class FakeAudioContext {
    state: 'running' | 'suspended' = 'running';
    destination = {};
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
    createAnalyser() { return new FakeAnalyser(); }
    createGain() { return { gain: { value: 1 }, connect() {}, disconnect() {} }; }
    resume() { this.state = 'running'; return Promise.resolve(); }
  }

  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  vi.stubGlobal('window', { MediaRecorder: FakeRecorder, AudioContext: FakeAudioContext });
  resetSharedAudioContextForTests();
  setLevel(0.5);
  return { track, getUserMedia };
}

function capture(
  over: Partial<Parameters<typeof startMicCapture>[0]> = {},
) {
  const results: MicCaptureResult[] = [];
  const states: MicSessionState[] = [];
  const transcribe = vi.fn(over.transcribe ?? (async () => ({ ok: true as const, text: 'ok' })));
  startMicCapture({
    intent: 'turn',
    lang: 'en',
    strategy: 'recorder-plain',
    maxMs: MIC_TURN_MS,
    onState: (s) => states.push(s),
    onResult: (r) => results.push(r),
    ...over,
    transcribe,
  });
  return { results, states, transcribe };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.unstubAllGlobals();
  __resetVoiceSessionForTests();
  resetSharedAudioContextForTests();
  __setCreateGainedRecordTapForTests(async (s) => livePcmTapStub(s));
  setLevel(0);
});

afterEach(() => {
  __setCreateGainedRecordTapForTests(null);
  __resetVoiceSessionForTests();
  resetSharedAudioContextForTests();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
