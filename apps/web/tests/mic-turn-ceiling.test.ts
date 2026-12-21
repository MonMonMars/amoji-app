/**
 * PROBE vs TURN — the owner's second defect, and the numbers that must never
 * be confused again.
 *
 * Owner, 2026-12-09, iPhone Chrome, CHAT ROOM:
 * 「I tested in iPhone chrome. If I keep pressing the mic button in the chat
 * room. It will turn off immediately. But I have a very short period of time to
 * speak on mic. And mic button and mic turned off again.」
 *
 * Two things are pinned here:
 *
 *  1. THE CEILING. A chat turn is a human speaking: its budget is
 *     `MIC_TURN_MS` (25 s), and nothing can hand it a probe's 1.5 s. The
 *     pre-chat gate keeps its 1.5 s self-test — that number is CORRECT there
 *     and must not be lengthened either.
 *  2. THE END OF A TURN IS NAMED. Silence ends a turn (`cause:silence`), the
 *     turn ceiling ends a turn (`cause:ceiling`), and a MUTED track is never
 *     read as "he stopped talking": the mute grace window owns it and names it
 *     `track-muted`. The old endpointer saw zeros on a muted iOS track and
 *     closed the microphone with no explanation at all.
 *
 * A reducer-only test cannot catch a caller that passes the wrong number, so
 * the call-site guard below drives the SAME entry point `ChatPanel` uses.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { capabilityFromEnv } from '../lib/audio-capability';
import { probeMicInput, startRecorderTurn } from '../lib/mic-engine';
import { RECORDER_PROBE_MS, RECORDER_TURN_MS } from '../lib/mic-recorder';
import { startMicCapture, type MicCaptureResult } from '../lib/mic-session';
import {
  MIC_MIN_TURN_MS,
  MIC_PROBE_MS,
  MIC_SILENCE_MS,
  MIC_SPEECH_FRAMES,
  MIC_TURN_MS,
  micCeilingFor,
  type MicSessionState,
} from '../lib/mic-state';
import { MIC_TURN_TIMEOUT_MS } from '../lib/mic-tap';
import { resetSharedAudioContextForTests } from '../lib/audio-output';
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
 * The numbers
 * ------------------------------------------------------------------ */

describe('probe and turn are two named budgets, not one knob', () => {
  it('the gate keeps its 1.5 s self-test', () => {
    expect(MIC_PROBE_MS).toBe(1_500);
    expect(RECORDER_PROBE_MS).toBe(MIC_PROBE_MS);
    expect(micCeilingFor('probe')).toBe(1_500);
    // A shorter explicit probe budget is honoured (tests use 5 ms).
    expect(micCeilingFor('probe', 5)).toBe(5);
  });

  it('a chat turn is 25 s: tens of seconds, never a probe', () => {
    expect(MIC_TURN_MS).toBe(25_000);
    expect(RECORDER_TURN_MS).toBe(MIC_TURN_MS);
    expect(micCeilingFor('turn')).toBe(25_000);
    // The product must not be able to hide a 1.5 s cap: it is >16× the probe.
    expect(MIC_TURN_MS / MIC_PROBE_MS).toBeGreaterThan(10);
  });

  it('a turn can never be given a probe-sized ceiling', () => {
    // THE BUG THIS FILE EXISTS FOR. Omission → 25 s.
    expect(micCeilingFor('turn', undefined)).toBe(MIC_TURN_MS);
    // The 1.5 s probe value → clamped up to a turn that can outlive its own
    // silence window. A caller cannot smuggle the probe in as a turn.
    expect(micCeilingFor('turn', MIC_PROBE_MS)).toBe(MIC_MIN_TURN_MS);
    expect(micCeilingFor('turn', 0)).toBe(MIC_TURN_MS);
    // A deliberate short-but-legal turn is honoured.
    expect(micCeilingFor('turn', 5_000)).toBe(5_000);
  });

  it('25 s of audio + the 15 s transcribe deadline fits the panel watchdog', () => {
    // The panel gives up on a whole turn at 45 s (lib/mic-tap.ts). If the
    // recording ceiling grew, the machine would be killed before it settled.
    expect(MIC_TURN_MS + 15_000).toBeLessThanOrEqual(MIC_TURN_TIMEOUT_MS);
  });

  it('the silence window sits in the ChatGPT/Gemini conversational band', () => {
    // J-154: was 2 400 ms (walkie-talkie lag before upload); research Rank 2
    // targets OpenAI's 500 ms default / Gemini's 500–800 ms recommendation.
    expect(MIC_SILENCE_MS).toBe(1_000);
    expect(MIC_SILENCE_MS).toBeGreaterThanOrEqual(500);
    expect(MIC_SILENCE_MS).toBeLessThanOrEqual(1_800);
    // One stray sample may not arm the endpointer.
    expect(MIC_SPEECH_FRAMES).toBeGreaterThanOrEqual(2);
  });
});

/* ------------------------------------------------------------------ *
 * Type-level guards: omission must not compile
 * ------------------------------------------------------------------ */

/* Never executed; `tsc --noEmit` is the assertion. */
export function __typeGuardATurnMustStateItsCeiling() {
  // @ts-expect-error — `maxMs` is required: a forgotten argument is not a
  // silently shortened recording.
  startRecorderTurn({ lang: 'en', storage: null, onResult: () => {} });
}

/* Never executed; `tsc --noEmit` is the assertion. */
export function __typeGuardACaptureMustSayProbeOrTurn() {
  // @ts-expect-error — `intent` is required: the ceiling cannot be chosen for
  // the caller, because probe and turn mean different things.
  startMicCapture({ lang: 'en', onResult: () => {} });
}

/* ------------------------------------------------------------------ *
 * The call site `ChatPanel` uses
 * ------------------------------------------------------------------ */

describe('the chat room is not capped at the probe budget', () => {
  it('`ChatPanel.beginRecorderTurn` passes the turn ceiling explicitly', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const src = readFileSync(join(__dirname, '..', 'components/ChatPanel.tsx'), 'utf8');
    const call = src.slice(src.indexOf('const beginRecorderTurn'), src.indexOf('recorderRef.current = handle'));
    expect(call).toContain('startRecorderTurn({');
    // The one line that must never regress.
    expect(call).toContain('maxMs: MIC_TURN_MS');
    // And it must not be the probe constant under another name.
    expect(call).not.toContain('SPEECH_PROBE_MS');
    expect(call).not.toContain('1_500');
  });

  it('a turn still records at 5 s — the owner is not cut off mid-sentence', async () => {
    vi.useFakeTimers();
    const device = makeDevice();
    const results: Array<{ text?: string; error?: string; detail?: string }> = [];
    const transcribe = vi.fn(async () => ({ ok: false as const, error: 'empty' as const }));

    startRecorderTurn({
      lang: 'en',
      capability: APPLE_CAP,
      maxMs: MIC_TURN_MS,
      storage: null,
      transcribe,
      onResult: (r) => results.push(r),
    });

    // Proof (400 ms) + 4.6 s of speech: still recording, nothing settled.
    await vi.advanceTimersByTimeAsync(5_000);
    expect(device.recorders[0]?.state).toBe('recording');
    expect(results).toEqual([]);
    expect(transcribe).not.toHaveBeenCalled();

    // The ceiling is the only thing that can end a turn nobody stopped.
    await vi.advanceTimersByTimeAsync(MIC_TURN_MS);
    expect(results).toHaveLength(1);
    // `startRecorderTurn` reports the room's `MicIssue`, which for an empty
    // recording is `heard-nothing` — never a generic `error`.
    expect(results[0]?.error).toBe('heard-nothing');
    expect(results[0]?.detail).toContain('cause:ceiling');
  });

  it('the gate probe still stops at 1.5 s — it was not lengthened', async () => {
    vi.useFakeTimers();
    makeDevice();
    const transcribe = vi.fn(async () => ({ ok: true as const, text: '' }));
    const promise = probeMicInput({
      lang: 'en',
      family: 'recorder',
      capability: APPLE_CAP,
      storage: null,
      transcribe,
    });

    await vi.advanceTimersByTimeAsync(MIC_PROBE_MS - 200);
    expect(transcribe).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(400);
    await promise;
    // The probe's own 1.5 s ceiling stopped the recorder — not 25 s.
    expect(transcribe).toHaveBeenCalledTimes(1);
  });
});

/* ------------------------------------------------------------------ *
 * Silence is a NAMED end of turn
 * ------------------------------------------------------------------ */

describe('the endpointer ends a turn by silence, and says so', () => {
  it('records `stoppedBy: silence` and uploads what was heard', async () => {
    const device = makeDevice();
    const { results, states, transcribe } = capture({
      transcribe: async () => ({ ok: true as const, text: '你好' }),
    });

    // Proof window, then ~360 ms of real speech (2 frames × 120 ms).
    await vi.advanceTimersByTimeAsync(400);
    await vi.advanceTimersByTimeAsync(400);
    expect(results).toEqual([]);

    // He stops talking. The window is 2.4 s, not a breath.
    setLevel(0);
    await vi.advanceTimersByTimeAsync(MIC_SILENCE_MS - 200);
    expect(results).toEqual([]);

    await vi.advanceTimersByTimeAsync(400);
    expect(transcribe).toHaveBeenCalledTimes(1);
    expect(results[0]).toEqual({ text: '你好', cause: 'silence' });
    // The model recorded WHY the recording ended.
    const stopping = states.find((s) => s.phase === 'stopping');
    expect(stopping?.stoppedBy).toBe('silence');
    expect(states.at(-1)?.phase).toBe('off');
    expect(device.track.stop).toHaveBeenCalled();
  });

  it('a silence-ended turn that heard no words names the cause, not the device', async () => {
    makeDevice();
    const { results } = capture({
      transcribe: async () => ({ ok: false as const, error: 'empty' }),
    });
    await vi.advanceTimersByTimeAsync(800);
    setLevel(0);
    await vi.advanceTimersByTimeAsync(MIC_SILENCE_MS + 400);

    expect(results).toHaveLength(1);
    expect(results[0]?.code).toBe('empty');
    expect(results[0]?.detail).toContain('stt:empty');
    expect(results[0]?.detail).toContain('cause:silence');
  });
});

/* ------------------------------------------------------------------ *
 * Mute wins over silence
 * ------------------------------------------------------------------ */

describe('a muted track is never "he finished talking"', () => {
  it('the grace window names `track-muted` instead of silently ending the turn', async () => {
    const device = makeDevice();
    const { results, transcribe } = capture();

    await vi.advanceTimersByTimeAsync(800);
    expect(results).toEqual([]);

    // iOS mutes the track and the analyser now reads pure silence. The old
    // endpointer treated that as end-of-utterance and closed the mic with no
    // explanation; here the mute grace window owns the turn.
    device.track.muted = true;
    device.track.fire('mute');
    setLevel(0);
    await vi.advanceTimersByTimeAsync(MIC_SILENCE_MS + 600);

    expect(results).toHaveLength(1);
    expect(results[0]?.code).toBe('track-muted');
    expect(results[0]?.detail).toContain('muted-for:600ms');
    // Nothing was uploaded: a corpse is not a recording.
    expect(transcribe).not.toHaveBeenCalled();
  });
});

/* ------------------------------------------------------------------ *
 * Settled means settled
 * ------------------------------------------------------------------ */

describe('no deadline can fire after the machine settled', () => {
  it('a refused capture yields exactly one result, however long time runs', async () => {
    makeDevice({ gumRejects: 'NotAllowedError' });
    const { results } = capture();
    await vi.advanceTimersByTimeAsync(10);
    expect(results).toHaveLength(1);

    // Every deadline (open 12 s, proof, turn 25 s, transcribe 15 s) is in the
    // past now. A timer that survived settlement would add a second result.
    await vi.advanceTimersByTimeAsync(120_000);
    expect(results).toHaveLength(1);
  });
});

/* ------------------------------------------------------------------ *
 * A phone-shaped device
 * ------------------------------------------------------------------ */

let level = 0;
const setLevel = (next: number) => { level = next; };

function makeDevice(spec: { gumRejects?: string } = {}) {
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
  };

  const getUserMedia = vi.fn(() => {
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

  const recorders: Array<{ state: string }> = [];
  class FakeRecorder {
    static isTypeSupported = () => true;
    mimeType = 'audio/mp4';
    state: 'inactive' | 'recording' = 'inactive';
    ondataavailable: ((e: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor() { recorders.push(this as unknown as { state: string }); }
    start() { this.state = 'recording'; }
    stop() {
      this.state = 'inactive';
      this.ondataavailable?.({ data: new Blob([new Uint8Array([1, 2, 3])], { type: this.mimeType }) });
      this.onstop?.();
    }
  }

  // The endpointer reads the SHARED default context. A fake one lets the test
  // script "speech, then silence" without a real device.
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
  return { track, recorders, getUserMedia };
}

function capture(
  over: Partial<Parameters<typeof startMicCapture>[0]> = {},
) {
  const results: MicCaptureResult[] = [];
  const states: MicSessionState[] = [];
  const transcribe = vi.fn(over.transcribe ?? (async () => ({ ok: true as const, text: 'ok' })));
  const handle = startMicCapture({
    intent: 'turn',
    lang: 'en',
    strategy: 'recorder-plain',
    maxMs: MIC_TURN_MS,
    onState: (s) => states.push(s),
    onResult: (r) => results.push(r),
    ...over,
    transcribe,
  });
  return { handle, results, states, transcribe };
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
