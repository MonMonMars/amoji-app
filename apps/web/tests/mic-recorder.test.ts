// The iPhone microphone turn (lib/mic-recorder.ts).
//
// Safari's SpeechRecognition cannot carry a chat session, so the chat mic there
// records with MediaRecorder and posts the file to the worker's /stt route.
// These tests pin the lifecycle (one explicit machine, per Bible rule 16), the
// silent-recording endpointer, and the honest mapping of every failure onto the
// room's microphone vocabulary. They run against stubs: there is no phone in CI.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  isRecorderBusy,
  isRecorderPhaseLive,
  micIssueFromRecorderReason,
  RECORDER_IDLE,
  RECORDER_MAX_MS,
  rmsLevel,
  startRecording,
  transitionRecorder,
  type RecorderState,
} from '../lib/mic-recorder';
import { __setCreateGainedRecordTapForTests } from '../lib/mic-capture-gain';
import { MIC_CAPTURE_PROOF_MS, MIC_MIN_TURN_MS } from '../lib/mic-state';
import { MIC_TURN_TIMEOUT_MS } from '../lib/mic-tap';
import { __resetVoiceSessionForTests } from '../lib/voice-session';
import { livePcmTapStub } from './helpers/live-pcm-tap';

class FakeMediaRecorder {
  static isTypeSupported = (_mime: string) => true;
  static instances: FakeMediaRecorder[] = [];
  mimeType: string;
  state: 'inactive' | 'recording' = 'inactive';
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public stream: unknown, opts?: { mimeType?: string }) {
    // Safari refuses a mime it does not encode; mirror that with a throw.
    if (opts?.mimeType && !FakeMediaRecorder.isTypeSupported(opts.mimeType)) {
      throw new Error('NotSupportedError');
    }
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

const flush = () => new Promise<void>((r) => setTimeout(r, 0));
/**
 * The model only announces `recording` after the liveness PROOF window
 * (`MIC_CAPTURE_PROOF_MS`, 400 ms of an observed live, unmuted track). These
 * tests run on real timers, so the harness has to wait for that window rather
 * than a single microtask.
 *
 * It POLLS rather than sleeping a fixed `PROOF + 100 ms`: that fixed sleep
 * raced the model's own timer under parallel CI load and failed twice on
 * `build` with `expected [ 'requesting' ] to include 'recording'` — a harness
 * race, not a lost capture. Polling keeps the assertion (the phase MUST
 * arrive) and gives a stalled model a real deadline to fail against.
 */
async function waitForPhase(seen: string[], phase: string, what: string): Promise<void> {
  const budgetMs = Math.max(5_000, MIC_CAPTURE_PROOF_MS * 10);
  const deadline = Date.now() + budgetMs;
  while (!seen.includes(phase)) {
    if (Date.now() > deadline) {
      throw new Error(`timed out after ${budgetMs} ms waiting for ${what}; saw ${JSON.stringify(seen)}`);
    }
    await new Promise<void>((r) => setTimeout(r, 25));
  }
}

function stubCapture(over: { permission?: 'grant' | 'deny' } = {}) {
  const tracks = [{ stop: vi.fn() }];
  const getUserMedia = vi.fn(async () => {
    if (over.permission === 'deny') {
      const err = new Error('denied');
      err.name = 'NotAllowedError';
      throw err;
    }
    return { getTracks: () => tracks };
  });
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  vi.stubGlobal('window', { MediaRecorder: FakeMediaRecorder });
  // The endpointer reads the shared default context; without it the recorder
  // still works and ends on the max timer / second tap (covered below).
  vi.stubGlobal('AudioContext', undefined);
  return { getUserMedia, tracks };
}

beforeEach(() => {
  FakeMediaRecorder.instances.length = 0;
  vi.unstubAllGlobals();
  __resetVoiceSessionForTests();
  __setCreateGainedRecordTapForTests(async (s) => livePcmTapStub(s));
});

afterEach(() => {
  __setCreateGainedRecordTapForTests(null);
  __resetVoiceSessionForTests();
  vi.unstubAllGlobals();
});

describe('transitionRecorder', () => {
  it('idle → requesting → recording → uploading → idle', () => {
    let s: RecorderState = RECORDER_IDLE;
    s = transitionRecorder(s, { type: 'request' });
    expect(s.phase).toBe('requesting');
    s = transitionRecorder(s, { type: 'live' });
    expect(s.phase).toBe('recording');
    s = transitionRecorder(s, { type: 'stop' });
    expect(s.phase).toBe('uploading');
    s = transitionRecorder(s, { type: 'transcribed' });
    expect(s.phase).toBe('idle');
    expect(s.reason).toBeNull();
  });

  it('cannot start recording from a tap that was never requested', () => {
    const s = transitionRecorder(RECORDER_IDLE, { type: 'live' });
    expect(s.phase).toBe('idle');
  });

  it('a late stream after the user cancelled does not open the mic', () => {
    let s = transitionRecorder(RECORDER_IDLE, { type: 'request' });
    s = transitionRecorder(s, { type: 'reset' });
    expect(transitionRecorder(s, { type: 'live' }).phase).toBe('idle');
  });

  it('keeps a failure visible until something clears it', () => {
    const failed = transitionRecorder(transitionRecorder(RECORDER_IDLE, { type: 'request' }), {
      type: 'fail',
      reason: 'service',
    });
    expect(failed).toEqual({ phase: 'failed', reason: 'service' });
    expect(transitionRecorder(failed, { type: 'transcribed' })).toBe(failed);
    expect(transitionRecorder(failed, { type: 'reset' }).phase).toBe('idle');
  });

  it('reports busy and live phases truthfully', () => {
    expect(isRecorderBusy({ phase: 'requesting', reason: null })).toBe(true);
    expect(isRecorderBusy({ phase: 'uploading', reason: null })).toBe(true);
    expect(isRecorderBusy(RECORDER_IDLE)).toBe(false);
    expect(isRecorderPhaseLive('recording')).toBe(true);
    expect(isRecorderPhaseLive('uploading')).toBe(false);
  });
});

describe('rmsLevel (the silence endpointer)', () => {
  it('measures a silent frame as 0 and a full-scale frame as 1', () => {
    expect(rmsLevel(new Float32Array(64))).toBe(0);
    expect(rmsLevel(new Float32Array(64).fill(1))).toBeCloseTo(1, 6);
  });
  it('treats a quiet room as silence, not as speech', () => {
    expect(rmsLevel(new Float32Array(64).fill(0.004))).toBeLessThan(0.012);
  });
  it('never divides by zero on an empty buffer', () => {
    expect(rmsLevel(new Float32Array(0))).toBe(0);
  });
  it('caps a recording inside the panel\'s 45 s turn budget', () => {
    // 25 s of audio + the 15 s transcribe deadline must fit inside
    // `MIC_TURN_TIMEOUT_MS` (45 s), so the machine always settles before the
    // panel gives up on the turn. This is the invariant the old "20 s" number
    // was standing in for.
    expect(RECORDER_MAX_MS + 15_000).toBeLessThanOrEqual(MIC_TURN_TIMEOUT_MS);
    expect(RECORDER_MAX_MS).toBeGreaterThanOrEqual(MIC_MIN_TURN_MS);
  });
});

describe('micIssueFromRecorderReason — every failure is sayable', () => {
  it('maps each recorder reason onto the room vocabulary', () => {
    expect(micIssueFromRecorderReason('denied')).toBe('denied');
    expect(micIssueFromRecorderReason('busy')).toBe('busy');
    expect(micIssueFromRecorderReason('no-device')).toBe('no-device');
    expect(micIssueFromRecorderReason('constraint')).toBe('constraint');
    expect(micIssueFromRecorderReason('no-recorder')).toBe('no-recorder');
    expect(micIssueFromRecorderReason('service')).toBe('transcribe-unavailable');
    expect(micIssueFromRecorderReason('network')).toBe('service-unreachable');
    expect(micIssueFromRecorderReason('empty')).toBe('heard-nothing');
    expect(micIssueFromRecorderReason('too-long')).toBe('error');
    expect(micIssueFromRecorderReason('error')).toBe('error');
  });
});

describe('startRecording — the real capture path', () => {
  it('returns null (no dead record button) when the browser cannot record', () => {
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn() } });
    vi.stubGlobal('window', {});
    expect(startRecording({ lang: 'en', mime: 'audio/mp4', maxMs: RECORDER_MAX_MS, onResult: () => {} })).toBeNull();
  });

  it('records mp4 on Safari, uploads it, and hands back the transcript', async () => {
    stubCapture();
    const states: string[] = [];
    const results: Array<{ text?: string; error?: string }> = [];
    const transcribe = vi.fn(async () => ({ ok: true as const, text: 'hello there' }));

    const handle = startRecording({
      lang: 'en',
      mime: 'audio/mp4',
      maxMs: RECORDER_MAX_MS,
      transcribe,
      onState: (s) => states.push(s.phase),
      onResult: (r) => results.push(r as never),
    });
    expect(handle).not.toBeNull();
    await flush();
    expect(FakeMediaRecorder.instances.length).toBe(1);
    expect(FakeMediaRecorder.instances[0].mimeType).toBe('audio/mp4');
    expect(FakeMediaRecorder.instances[0].state).toBe('recording');
    // `recording` is announced only once the capture is PROVEN (400 ms).
    await waitForPhase(states, 'recording', 'the proven capture');
    expect(states).toContain('recording');

    handle!.stop();
    await flush();
    expect(transcribe).toHaveBeenCalledTimes(1);
    const [blob, lang] = transcribe.mock.calls[0] as unknown as [Blob, string];
    expect(blob.type).toBe('audio/mp4');
    expect(lang).toBe('en');
    expect(results[0]).toEqual({ text: 'hello there', cause: 'tap' });
    expect(states).toContain('uploading');
  });

  it('surfaces a refused permission as the actionable reason', async () => {
    stubCapture({ permission: 'deny' });
    const results: Array<{ text?: string; error?: string; detail?: string }> = [];
    startRecording({ lang: 'en', mime: 'audio/mp4', maxMs: RECORDER_MAX_MS, onResult: (r) => results.push(r as never) });
    await flush();
    // The reason AND the raw DOMException name: `detail` is what the room
    // shows in `data-mic-detail`, so a future report names the failing layer.
    expect(results[0]).toEqual({ error: 'denied', detail: 'NotAllowedError' });
  });

  it('says the service is missing instead of losing the recording', async () => {
    stubCapture();
    const results: Array<{ text?: string; error?: string; detail?: string }> = [];
    const states: string[] = [];
    const handle = startRecording({
      lang: 'en',
      mime: 'audio/mp4',
      maxMs: RECORDER_MAX_MS,
      transcribe: async () => ({ ok: false as const, error: 'no-service' }),
      onState: (s) => states.push(s.phase),
      onResult: (r) => results.push(r as never),
    });
    await flush();
    // A stop is only meaningful once the capture is live (the model refuses to
    // leave `requesting`/`opening` on a stop).
    await waitForPhase(states, 'recording', 'the proven capture');
    handle!.stop();
    await flush();
    expect(results[0]?.error).toBe('service');
    // The model's reason leads; the relay's own code follows it.
    expect(results[0]?.detail).toContain('stt:no-service');
  });

  it('cancel() stops the microphone and delivers nothing', async () => {
    const { tracks } = stubCapture();
    const results: unknown[] = [];
    const handle = startRecording({
      lang: 'en',
      mime: 'audio/mp4',
      maxMs: RECORDER_MAX_MS,
      transcribe: async () => ({ ok: true as const, text: 'should not arrive' }),
      onResult: (r) => results.push(r),
    });
    await flush();
    handle!.cancel();
    await flush();
    expect(results).toEqual([]);
    expect(tracks[0].stop).toHaveBeenCalled();
  });
});
