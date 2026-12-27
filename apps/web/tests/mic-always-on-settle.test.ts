/**
 * J-198 — always-on two-stage close (owner Pixel `.512`):
 *   mic#2 · tap→close 10312ms · rule:segment:spoke · ms:4586 · peak:0.379 ·
 *   voiced:20/47 · pcm:worklet
 *
 * The 4 586 ms segment carried 1 800 ms of trailing silence and Whisper only
 * STARTED after it. These tests pin the engine side of the explicit model:
 *   - ONE speculative `onSettle` cut after RECORDER_SETTLE_MS quiet;
 *   - `onSettleCancel` if voice resumes before commit — same segment, no split;
 *   - `onSegment.settleKey` matches the cut; a new quiet run gets a new key;
 *   - `finishNow()` (tap-to-close) commits immediately with the same key, and
 *     leaves the held session armed (never a `stop` clip);
 *   - preroll is preserved because nothing clears PCM on segment open.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAlwaysOnCapture } from '../lib/mic-always-on';
import { RECORDER_SETTLE_MS, RECORDER_TRAIL_MS } from '../lib/mic-utterance';
import type { GainedRecordTap } from '../lib/mic-capture-gain';

class FakeRecorder {
  static isTypeSupported = () => true;
  mimeType = 'audio/mp4';
  state: 'inactive' | 'recording' = 'inactive';
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  start() { this.state = 'recording'; }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob([new Uint8Array([4, 5, 6])]) });
    this.onstop?.();
  }
}

function makeStream() {
  const handlers = new Map<string, Set<() => void>>();
  const track = {
    label: 'iPhone咪高風',
    readyState: 'live' as string,
    stop: vi.fn(),
    addEventListener: (type: string, cb: () => void) => {
      const set = handlers.get(type) ?? new Set<() => void>();
      set.add(cb);
      handlers.set(type, set);
    },
    removeEventListener: (type: string, cb: () => void) => {
      handlers.get(type)?.delete(cb);
    },
  };
  return { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream;
}

function harness() {
  const ticks: Array<() => void> = [];
  let level = 0.0005;
  let now = 0;
  let takeCount = 0;
  const settles: Array<{ key: string; ms: number; peak: number; quietMs: number; size: number }> = [];
  const segments: Array<{
    ms: number;
    cause: string;
    settleKey?: string;
    talkMs?: number;
    tailMs?: number;
  }> = [];
  let cancelCount = 0;
  let peaks = 0;

  vi.stubGlobal('MediaRecorder', FakeRecorder);
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn() } });

  const tap: GainedRecordTap = {
    stream: makeStream(),
    backend: () => 'worklet',
    phase: () => 'live',
    gain: () => 1,
    setGainFromPeak: () => 1,
    // J-182: a real PCM tap keeps a preroll buffer; nothing clears it mid-turn.
    clearPcm: () => {},
    pcmFrames: () => 48_000,
    peekWav: () => {
      peaks += 1;
      return {
        blob: new Blob([new Uint8Array(peaks)], { type: 'audio/wav' }),
        peak: 0.379,
        rms: 0.1,
        frames: 48_000,
        sampleRate: 48_000,
        gain: 1,
      };
    },
    takeWav: () => {
      takeCount += 1;
      return {
        blob: new Blob([new Uint8Array(peaks + takeCount)], { type: 'audio/wav' }),
        peak: 0.379,
        rms: 0.1,
        frames: 48_000,
        sampleRate: 48_000,
        gain: 1,
      };
    },
    disconnect: () => {},
  };

  const engine = createAlwaysOnCapture({
    getStream: async () => makeStream(),
    readLevel: () => level,
    createRecordTap: async () => tap,
    onPhase: () => {},
    onSettle: (cut) => settles.push({
      key: cut.key,
      ms: cut.ms,
      peak: cut.peak,
      quietMs: cut.quietMs,
      size: cut.blob.size,
    }),
    onSettleCancel: () => { cancelCount += 1; },
    onSegment: (s) => segments.push({
      ms: s.ms,
      cause: s.cause,
      settleKey: s.settleKey,
      talkMs: s.talkMs,
      tailMs: s.tailMs,
    }),
    now: () => now,
    setIntervalFn: (fn) => { ticks.push(fn); return ticks.length; },
    clearIntervalFn: () => { ticks.length = 0; },
    frameMs: 100,
  });

  return {
    engine,
    settles,
    segments,
    cancelCount: () => cancelCount,
    run(frames: number) {
      for (let i = 0; i < frames; i += 1) {
        now += 100;
        for (const tick of [...ticks]) tick();
      }
    },
    speak(frames: number) {
      level = 0.379;
      this.run(frames);
    },
    quiet(frames: number) {
      level = 0.0005;
      this.run(frames);
    },
  };
}

describe('J-198 always-on settle model', () => {
  beforeEach(() => { vi.unstubAllGlobals(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('emits ONE settle cut after RECORDER_SETTLE_MS quiet, then commits with the same key at 1 200 ms', async () => {
    const h = harness();
    await h.engine.start();
    h.speak(4); // 3 frames onset + segment open
    expect(h.segments).toHaveLength(0);

    // Quiet frames: the first quiet frame starts the quiet clock, settle after
    // RECORDER_SETTLE_MS quiet (J-225: 2nd quiet frame at 100 ms), end at
    // 1 200 ms quiet (13th).
    const settleAfterQuietFrames = Math.round(RECORDER_SETTLE_MS / 100) + 1;
    const endAfterQuietFrames = Math.round(RECORDER_TRAIL_MS / 100) + 1;
    h.quiet(settleAfterQuietFrames - 1);
    expect(h.settles).toHaveLength(0);
    h.quiet(1);
    expect(h.settles).toHaveLength(1);
    expect(h.settles[0]!.quietMs).toBe(RECORDER_SETTLE_MS);
    expect(h.segments).toHaveLength(0); // segment still open (tail protection)

    const remaining = endAfterQuietFrames - settleAfterQuietFrames;
    h.quiet(remaining - 1);
    expect(h.segments).toHaveLength(0);
    h.quiet(1);
    expect(h.segments).toHaveLength(1);
    expect(h.segments[0]!.cause).toBe('speech-end');
    expect(h.segments[0]!.settleKey).toBe(h.settles[0]!.key);
    expect(h.segments[0]!.tailMs).toBeGreaterThanOrEqual(RECORDER_TRAIL_MS);
    expect(h.engine.isOn()).toBe(true);
  });

  it('voice resuming after settle cancels the cut and keeps ONE segment with a fresh key', async () => {
    const h = harness();
    await h.engine.start();
    h.speak(4);
    h.quiet(Math.round(RECORDER_SETTLE_MS / 100) + 1);
    expect(h.settles).toHaveLength(1);
    const firstKey = h.settles[0]!.key;

    // Voice returns: resume event cancels the speculative cut, no new segment.
    h.speak(3);
    expect(h.cancelCount()).toBe(1);
    expect(h.segments).toHaveLength(0);

    // Second quiet run: new settle key, commit reuses THAT key.
    h.quiet(Math.round(RECORDER_SETTLE_MS / 100) + 1);
    expect(h.settles).toHaveLength(2);
    expect(h.settles[1]!.key).not.toBe(firstKey);
    h.quiet(Math.round((RECORDER_TRAIL_MS - RECORDER_SETTLE_MS) / 100));
    expect(h.segments).toHaveLength(1);
    expect(h.segments[0]!.settleKey).toBe(h.settles[1]!.key);
    expect(h.engine.inSpeech()).toBe(false);
  });

  it('a short clause pause (< 1 200 ms) later resuming does not split the sentence', async () => {
    const h = harness();
    await h.engine.start();
    h.speak(4);
    h.quiet(6); // 500 ms → settle, but not commit
    h.speak(4); // continues the same sentence
    expect(h.segments).toHaveLength(0);
    h.quiet(13); // 1st quiet frame starts the clock, so 13 frames = 1 200 ms
    expect(h.segments).toHaveLength(1);
    expect(h.segments[0]!.cause).toBe('speech-end');
  });

  it('finishNow() is tap-to-close: commits immediately, keeps the held session, and reuses the settle key', async () => {
    const h = harness();
    await h.engine.start();
    h.speak(4);
    h.quiet(6); // settle cut exists, tail still open
    expect(h.settles).toHaveLength(1);
    expect(h.segments).toHaveLength(0);

    expect(h.engine.finishNow()).toBe(true);
    expect(h.segments).toHaveLength(1);
    expect(h.segments[0]!.cause).toBe('speech-end');
    expect(h.segments[0]!.settleKey).toBe(h.settles[0]!.key);
    // Tap-to-close never tears down the held capture.
    expect(h.engine.isOn()).toBe(true);
    expect(h.engine.phase()).toBe('armed');
    // Second finishNow with nothing open does nothing.
    expect(h.engine.finishNow()).toBe(false);
    expect(h.segments).toHaveLength(1);

    // The next sentence is still captured on the same session.
    h.speak(4);
    h.quiet(13);
    expect(h.segments).toHaveLength(2);
  });

  it('finishNow() before any settle commits a normal segment without a settle key', async () => {
    const h = harness();
    await h.engine.start();
    h.speak(4);
    expect(h.engine.finishNow()).toBe(true);
    expect(h.segments).toHaveLength(1);
    expect(h.segments[0]!.settleKey).toBeUndefined();
    expect(h.segments[0]!.cause).toBe('speech-end');
  });

  it('session teardown still marks cause stop and clears the active settle', async () => {
    const h = harness();
    await h.engine.start();
    h.speak(4);
    h.quiet(6);
    expect(h.settles).toHaveLength(1);
    h.engine.stop();
    expect(h.segments).toHaveLength(1);
    expect(h.segments[0]!.cause).toBe('stop');
    expect(h.cancelCount()).toBe(1);
  });
});
