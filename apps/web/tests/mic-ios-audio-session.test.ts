/**
 * THE iOS AUDIO-SESSION HANDOVER (owner, 2026-12-08, `.383`).
 *
 * The phone printed, verbatim, in the pre-chat gate:
 *
 *     recorder-basic-mime · InvalidStateError
 *
 * Three rungs, one identical failure, and the gate rendering its catch-all
 * `error` (a `MediaRecorder` refusal maps to `unsupported`). Only
 * `getUserMedia` rejecting fits that: `captured` cannot become true until
 * `recorder.start()` returns, so no rung ever had a stream — and
 * `InvalidStateError` is the name `classifyMicError` does not know.
 *
 * WebKit refuses capture for exactly that name when the page has declared its
 * audio session `playback` (w3c/audio-session#46). The app declares `playback`
 * on purpose, to stop TTS routing to the earpiece — and that declaration
 * outlives the gate sample, so every mic tap on that page failed.
 *
 * These tests pin the three things that make the phone able to open at all:
 *  1. the session is handed to `play-and-record` before `getUserMedia` and put
 *     back exactly as it was when the capture releases (every exit path);
 *  2. a playback request arriving mid-capture may NOT break the capture;
 *  3. a stream that comes back dead is stopped, retried once after a beat, and
 *     reported with its track state — never silently attached to a recorder.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  __resetAudioSessionForTests,
  captureAudioSessionHeld,
  holdCaptureAudioSession,
  readAudioSessionType,
  releaseCaptureAudioSession,
  requestPlaybackAudioSession,
  requestPlayAndRecordAudioSession,
} from '../lib/audio-session';
import {
  __resetVoiceSessionForTests,
  beginCapture,
  requestCaptureStream,
} from '../lib/voice-session';
import { MIC_PLAIN_CONSTRAINTS } from '../lib/voice-session';
import { __setCreateGainedRecordTapForTests } from '../lib/mic-capture-gain';
import { RECORDER_TURN_MS, STREAM_DEAD_RETRY_MS, startRecording, streamAudioState } from '../lib/mic-recorder';
import { livePcmTapStub } from './helpers/live-pcm-tap';

interface FakeSession { type: string }

/** An iOS-shaped `navigator`: a real-ish Audio Session plus getUserMedia. */
function stubIosSession(opts: { type?: string } = {}): {
  session: FakeSession;
  typeAtRequest: string[];
  getUserMedia: ReturnType<typeof vi.fn>;
} {
  const session: FakeSession = { type: opts.type ?? 'playback' };
  const typeAtRequest: string[] = [];
  const getUserMedia = vi.fn(async () => {
    typeAtRequest.push(session.type);
    const track = { stop: vi.fn(), readyState: 'live' as const, muted: false };
    return { getTracks: () => [track], getAudioTracks: () => [track] };
  });
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia }, audioSession: session });
  return { session, typeAtRequest, getUserMedia };
}

const flush = () => new Promise<void>((r) => { setTimeout(r, 0); });
const wait = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); });

beforeEach(() => {
  __resetAudioSessionForTests();
  __resetVoiceSessionForTests();
  vi.unstubAllGlobals();
  __setCreateGainedRecordTapForTests(async (s) => livePcmTapStub(s));
});

afterEach(() => {
  __setCreateGainedRecordTapForTests(null);
  __resetAudioSessionForTests();
  __resetVoiceSessionForTests();
  vi.unstubAllGlobals();
});

describe('the session has ONE owner', () => {
  it('hands the session to play-and-record and puts back exactly what it found', () => {
    const { session } = stubIosSession({ type: 'playback' });
    expect(readAudioSessionType()).toBe('playback');

    const hold = holdCaptureAudioSession('test');
    expect(session.type).toBe('play-and-record');
    expect(captureAudioSessionHeld()).toBe(true);

    releaseCaptureAudioSession(hold);
    expect(session.type).toBe('playback');
    expect(captureAudioSessionHeld()).toBe(false);

    // A release is idempotent — a double cleanup must not restore twice.
    releaseCaptureAudioSession(hold);
    expect(session.type).toBe('playback');
  });

  it('restores `auto` when that is what the document had', () => {
    const { session } = stubIosSession({ type: 'auto' });
    const hold = holdCaptureAudioSession('test');
    expect(session.type).toBe('play-and-record');
    releaseCaptureAudioSession(hold);
    expect(session.type).toBe('auto');
  });

  it('ref-counts overlapping holders (a probe beside the VAD)', () => {
    const { session } = stubIosSession({ type: 'playback' });
    const first = holdCaptureAudioSession('probe');
    const second = holdCaptureAudioSession('vad');
    releaseCaptureAudioSession(first);
    // The second holder is still capturing: the session must stay recordable.
    expect(session.type).toBe('play-and-record');
    releaseCaptureAudioSession(second);
    expect(session.type).toBe('playback');
  });

  it('a playback request during a capture is deferred, never applied mid-record', () => {
    const { session } = stubIosSession({ type: 'playback' });
    const hold = holdCaptureAudioSession('recorder');
    // A reply TTS / the chat room mounting asks for playback right now.
    requestPlaybackAudioSession();
    expect(session.type).toBe('play-and-record');
    // …and the request is honoured the moment the capture is over, because the
    // next line must not come out of the earpiece.
    releaseCaptureAudioSession(hold);
    expect(session.type).toBe('playback');
  });

  it('write requests are no-ops rather than a second writer', () => {
    const { session } = stubIosSession({ type: 'playback' });
    requestPlayAndRecordAudioSession();
    expect(session.type).toBe('play-and-record');
    requestPlaybackAudioSession();
    expect(session.type).toBe('playback');
  });

  it('is a quiet no-op on a platform without the Audio Session API (PC Chrome)', () => {
    vi.stubGlobal('navigator', { mediaDevices: {} });
    expect(readAudioSessionType()).toBe('unsupported');
    const hold = holdCaptureAudioSession('test');
    expect(hold).toBeNull();
    expect(() => releaseCaptureAudioSession(hold)).not.toThrow();
    expect(() => requestPlaybackAudioSession()).not.toThrow();
  });
});

describe('requestCaptureStream hands the session over BEFORE getUserMedia', () => {
  it('sets play-and-record in the same task as the request, restores on release', async () => {
    const { session, typeAtRequest } = stubIosSession({ type: 'playback' });
    const lease = beginCapture('probe', 'test:probe');
    expect(lease).not.toBeNull();

    const stream = await requestCaptureStream(lease!, MIC_PLAIN_CONSTRAINTS);
    // getUserMedia saw a session that is allowed to capture.
    expect(typeAtRequest).toEqual(['play-and-record']);
    expect(stream).toBeTruthy();

    // The caller stops its tracks, then releases — the restore comes last.
    stream.getTracks().forEach((t) => t.stop());
    lease!.release();
    expect(session.type).toBe('playback');
  });

  it('restores the session when the request is REFUSED', async () => {
    const session: FakeSession = { type: 'playback' };
    const getUserMedia = vi.fn(async () => {
      const err = new Error('refused');
      err.name = 'InvalidStateError';
      throw err;
    });
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia }, audioSession: session });

    const lease = beginCapture('probe', 'test:probe');
    await expect(requestCaptureStream(lease!, MIC_PLAIN_CONSTRAINTS)).rejects.toThrow();
    lease!.release();
    expect(session.type).toBe('playback');
  });
});

/* ------------------------------------------------------------------ *
 * The stream liveness gate
 * ------------------------------------------------------------------ */

interface Recording {
  text?: string;
  error?: string;
  detail?: string;
}

function recorderHarness(options: {
  streams: Array<{ readyState?: string; muted?: boolean }>;
  mime?: string;
}) {
  const tracks: { stop: ReturnType<typeof vi.fn>; readyState?: string; muted?: boolean }[] = [];
  const constructions: Array<{ args: number; options?: MediaRecorderOptions }> = [];
  const sessionAtRequest: string[] = [];
  const session: FakeSession = { type: 'playback' };

  const getUserMedia = vi.fn(async () => {
    sessionAtRequest.push(session.type);
    const spec = options.streams.shift() ?? { readyState: 'live' };
    const track = { stop: vi.fn(), readyState: spec.readyState, muted: spec.muted };
    tracks.push(track);
    return {
      getTracks: () => [track],
      getAudioTracks: () => [track],
    };
  });

  class FakeRecorder {
    static isTypeSupported = () => true;
    mimeType = 'audio/mp4';
    state: 'inactive' | 'recording' = 'inactive';
    ondataavailable: ((e: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(_stream: unknown, ...rest: (MediaRecorderOptions | undefined)[]) {
      constructions.push({ args: rest.length + 1, options: rest[0] });
    }
    start() { this.state = 'recording'; }
    stop() {
      this.state = 'inactive';
      this.ondataavailable?.({ data: new Blob([new Uint8Array([1])], { type: this.mimeType }) });
      this.onstop?.();
    }
  }

  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia }, audioSession: session });
  vi.stubGlobal('window', { MediaRecorder: FakeRecorder });
  vi.stubGlobal('AudioContext', undefined);
  return { tracks, constructions, sessionAtRequest, session, getUserMedia };
}

describe('streamAudioState — only a provably dead track is dead', () => {
  it('reads an ended track as dead and a live one as live', () => {
    const ended = { getAudioTracks: () => [{ readyState: 'ended', muted: false }] };
    const live = { getAudioTracks: () => [{ readyState: 'live', muted: true }] };
    expect(streamAudioState(ended as never)).toEqual({ live: false, label: 'ended,muted=false' });
    // `muted` is NOT dead: iOS reports it for a moment while the session opens.
    expect(streamAudioState(live as never)).toEqual({ live: true, label: 'live,muted=true' });
  });

  it('treats a missing readyState or a missing stream honestly', () => {
    expect(streamAudioState(undefined)).toEqual({ live: false, label: 'none' });
    expect(streamAudioState({ getTracks: () => [] } as never)).toEqual({
      live: false,
      label: 'no-audio-track',
    });
    // No readyState (a stub / an old browser) must not cost a second capture.
    expect(streamAudioState({ getTracks: () => [{ stop() {} }] } as never).live).toBe(true);
  });
});

describe('startRecording refuses to attach a recorder to a ghost stream', () => {
  it('stops the dead stream, waits, retries ONCE, and records on the live one', async () => {
    const env = recorderHarness({
      streams: [{ readyState: 'ended', muted: false }, { readyState: 'live', muted: false }],
    });
    const results: Recording[] = [];
    const started = Date.now();
    const handle = startRecording({
      lang: 'en',
      mime: '',
      maxMs: RECORDER_TURN_MS,
      transcribe: async () => ({ ok: true as const, text: 'hello' }),
      onResult: (r) => results.push(r as Recording),
    });
    expect(handle).not.toBeNull();
    // The dead-stream retry happens inside the rung, after a real beat.
    await wait(STREAM_DEAD_RETRY_MS + 80);
    const elapsed = Date.now() - started;

    // Two requests; the dead one's track was released before the retry.
    expect(env.getUserMedia).toHaveBeenCalledTimes(2);
    expect(env.tracks[0]?.stop).toHaveBeenCalled();
    expect(elapsed).toBeGreaterThanOrEqual(STREAM_DEAD_RETRY_MS - 20);
    // Exactly one recorder, built for the live stream, with NO options object.
    expect(env.constructions).toEqual([{ args: 1, options: undefined }]);
    // …and the capture ran under a recordable session the whole time.
    expect(env.sessionAtRequest).toEqual(['play-and-record', 'play-and-record']);

    handle!.stop();
    await flush();
    expect(results[0]).toEqual({ text: 'hello', cause: 'tap' });
    // Every exit path restores the session the page had before the capture.
    expect(env.session.type).toBe('playback');
  });

  it('gives up after one retry and reports the corpse instead of recording it', async () => {
    const env = recorderHarness({
      streams: [{ readyState: 'ended', muted: false }, { readyState: 'ended', muted: true }],
    });
    const results: Recording[] = [];
    startRecording({
      lang: 'en',
      mime: '',
      maxMs: RECORDER_TURN_MS,
      transcribe: async () => ({ ok: true as const, text: 'never' }),
      onResult: (r) => results.push(r as Recording),
    });
    await wait(STREAM_DEAD_RETRY_MS + 80);

    expect(env.getUserMedia).toHaveBeenCalledTimes(2);
    expect(env.constructions).toEqual([]);
    expect(env.tracks.every((t) => t.stop.mock.calls.length === 1)).toBe(true);
    expect(results[0]?.error).toBe('error');
    // The next phone report says WHICH thing was dead: the track, and the
    // session type the request ran under.
    expect(results[0]?.detail).toBe('DeadStream · track:ended,muted=true · session:play-and-record');
    expect(env.session.type).toBe('playback');
  });

  it('passes an options object only when there is a real mimeType', async () => {
    const env = recorderHarness({ streams: [{ readyState: 'live' }], mime: 'audio/mp4' });
    const handle = startRecording({
      lang: 'en',
      mime: 'audio/mp4',
      maxMs: RECORDER_TURN_MS,
      transcribe: async () => ({ ok: true as const, text: 'hi' }),
      onResult: () => {},
    });
    await flush();
    expect(env.constructions[0]?.args).toBe(2);
    expect(env.constructions[0]?.options).toEqual({ mimeType: 'audio/mp4' });
    handle!.stop();
    await flush();
  });
});

describe('every exit path gives the device and the session back', () => {
  it('cancel() mid-recording stops the track and restores the session', async () => {
    const env = recorderHarness({ streams: [{ readyState: 'live' }] });
    const results: Recording[] = [];
    const handle = startRecording({
      lang: 'en',
      mime: '',
      maxMs: RECORDER_TURN_MS,
      transcribe: async () => ({ ok: true as const, text: 'never' }),
      onResult: (r) => results.push(r as Recording),
    });
    await flush();
    expect(env.sessionAtRequest).toEqual(['play-and-record']);

    handle!.cancel();
    await flush();

    expect(env.tracks[0]?.stop).toHaveBeenCalled();
    expect(env.session.type).toBe('playback');
    // A cancel is the owner hanging up, not a failed turn: no result at all.
    expect(results).toEqual([]);
  });

  it('a cancel during the dead-stream beat does not reopen the microphone', async () => {
    const env = recorderHarness({
      streams: [{ readyState: 'ended', muted: false }, { readyState: 'live', muted: false }],
    });
    const handle = startRecording({
      lang: 'en',
      mime: '',
      maxMs: RECORDER_TURN_MS,
      transcribe: async () => ({ ok: true as const, text: 'never' }),
      onResult: () => {},
    });
    // The first (dead) stream has resolved; the retry is still 200ms away.
    await flush();
    handle!.cancel();
    await wait(STREAM_DEAD_RETRY_MS + 80);

    // The retry the loop would have made is skipped: no second capture while
    // the owner has already put the microphone away.
    expect(env.getUserMedia).toHaveBeenCalledTimes(1);
    expect(env.constructions).toEqual([]);
    expect(env.session.type).toBe('playback');
  });
});
