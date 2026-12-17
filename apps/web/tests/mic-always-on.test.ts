/**
 * ALWAYS-ON CAPTURE + BARGE-IN (owner, 2026-12-09).
 *
 * 「How about the mic can always working whatever the character is talking or
 *  not. And the character stop talking if the user talk」
 *
 * The room now holds ONE capture for the session and cuts AUDIO segments
 * locally, so there is no turn that can expire under him. Two behaviours matter
 * and both are pure decisions here:
 *
 *   1. a segment opens on sustained speech over the measured floor and closes
 *      on quiet — nothing else closes it;
 *   2. her voice yields the moment a NEW segment starts (barge-in), and not on
 *      every frame of a segment that is already open.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  closesSegment,
  createVad,
  attributableToPlayback,
  shouldBargeIn,
  vadStep,
  VOICE_OVER_BAR_RATIO,
  VAD_END_MS,
  VAD_FLOOR_MIN,
  VAD_SEGMENT_MAX_MS,
  VAD_START_FRAMES,
} from '../lib/voice-activity';
import { createAlwaysOnCapture } from '../lib/mic-always-on';
import type { GainedRecordTap } from '../lib/mic-capture-gain';

/** Fake live PCM tap — production requires one; tests have no Web Audio graph. */
function fakeRecordTap(): GainedRecordTap {
  const chunks: Float32Array[] = [new Float32Array(128).fill(0.2)];
  return {
    stream: { getTracks: () => [], getAudioTracks: () => [] } as unknown as MediaStream,
    backend: () => 'script',
    phase: () => 'live',
    gain: () => 1,
    setGainFromPeak: () => 1,
    clearPcm: () => { chunks.length = 0; chunks.push(new Float32Array(128).fill(0.2)); },
    pcmFrames: () => chunks.reduce((n, c) => n + c.length, 0),
    peekWav: () => ({
      blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/wav' }),
      peak: 0.4,
      rms: 0.1,
      frames: 128,
      sampleRate: 48_000,
      gain: 1,
    }),
    takeWav: () => ({
      blob: new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'audio/wav' }),
      peak: 0.4,
      rms: 0.1,
      frames: 128,
      sampleRate: 48_000,
      gain: 1,
    }),
    disconnect: () => {},
  };
}

describe('the activity rule', () => {
  it('needs sustained frames over the floor, not one loud sample', () => {
    let s = createVad();
    let started = false;
    for (let i = 0; i < VAD_START_FRAMES - 1; i += 1) {
      const step = vadStep(s, i * 100, 0.4);
      s = step.state;
      if (step.event === 'speech-start') started = true;
    }
    expect(started).toBe(false);
    const step = vadStep(s, 900, 0.4);
    expect(step.event).toBe('speech-start');
    expect(step.state.inSpeech).toBe(true);
  });

  it('nothing below the absolute floor is speech, however quiet the room', () => {
    let s = createVad();
    for (let i = 0; i < 40; i += 1) {
      const step = vadStep(s, i * 100, VAD_FLOOR_MIN * 0.5);
      s = step.state;
      expect(step.event).not.toBe('speech-start');
    }
  });

  it('closes a segment after the quiet window, not before', () => {
    let s = createVad();
    for (let i = 0; i < 3; i += 1) s = vadStep(s, i * 100, 0.3).state;
    const start = 300;
    let closedAt: number | null = null;
    for (let t = start + 100; t < start + VAD_END_MS + 500; t += 100) {
      const step = vadStep(s, t, 0.0005);
      s = step.state;
      if (step.event === 'speech-end') { closedAt = t; break; }
    }
    expect(closedAt).not.toBeNull();
    expect((closedAt ?? 0) - start).toBeGreaterThanOrEqual(VAD_END_MS);
  });

  it('caps a segment so one endless sound cannot grow forever', () => {
    let s = createVad();
    for (let i = 0; i < 3; i += 1) s = vadStep(s, i * 100, 0.3).state;
    let capped: number | null = null;
    for (let t = 300; t < VAD_SEGMENT_MAX_MS + 2_000; t += 100) {
      const step = vadStep(s, t, 0.3);
      s = step.state;
      if (step.event === 'segment-max') { capped = t; break; }
    }
    expect(capped).not.toBeNull();
    expect((capped ?? 0) - 200).toBeGreaterThanOrEqual(VAD_SEGMENT_MAX_MS - 200);
  });

  it('the floor learns from quiet frames only', () => {
    let s = createVad();
    // A low standing room tone (under the initial threshold) is absorbed as the
    // floor, so the threshold follows the room instead of being a fixed number.
    for (let i = 0; i < 200; i += 1) s = vadStep(s, i * 100, 0.008).state;
    expect(s.floor).toBeGreaterThan(VAD_FLOOR_MIN);
  });

  it('barge-in is a NEW segment while she speaks — nothing else', () => {
    expect(shouldBargeIn('speech-start', true)).toBe(true);
    expect(shouldBargeIn('speech-start', false)).toBe(false);
    expect(shouldBargeIn('speech-end', true)).toBe(false);
    expect(shouldBargeIn(null, true)).toBe(false);
    expect(shouldBargeIn('segment-max', true)).toBe(false);
    expect(closesSegment('speech-end')).toBe(true);
    expect(closesSegment('segment-max')).toBe(true);
    expect(closesSegment('speech-start')).toBe(false);
  });
});

/* ------------------------------------------------------------------ *
 * The engine — fakes only, no device
 * ------------------------------------------------------------------ */

class FakeRecorder {
  static isTypeSupported = () => true;
  mimeType = 'audio/mp4';
  state: 'inactive' | 'recording' = 'inactive';
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  start() {
    this.state = 'recording';
    this.ondataavailable?.({ data: new Blob([new Uint8Array([1, 2, 3])]) });
  }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob([new Uint8Array([4, 5, 6])]) });
    this.onstop?.();
  }
}

function harness(opts: { speaking?: () => boolean } = {}) {
  const ticks: Array<() => void> = [];
  let level = 0.0005;
  let now = 0;
  const track = {
    label: 'iPhone咪高風',
    readyState: 'live',
    stop: vi.fn(),
  };
  const getUserMedia = vi.fn(async () => ({
    getTracks: () => [track],
    getAudioTracks: () => [track],
  }));
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });

  const segments: Array<{ ms: number; cause: string; size: number; fromPlayback: boolean }> = [];
  const phases: string[] = [];
  const barges: number[] = [];
  const starts: number[] = [];

  const engine = createAlwaysOnCapture({
    getStream: async () => getUserMedia() as unknown as MediaStream,
    readLevel: () => level,
    createRecordTap: async () => fakeRecordTap(),
    isCompanionSpeaking: opts.speaking,
    onBargeIn: () => barges.push(now),
    onSpeechStart: () => starts.push(now),
    onSegment: (s) => segments.push({ ms: s.ms, cause: s.cause, size: s.blob.size, fromPlayback: s.fromPlayback }),
    onPhase: (p) => phases.push(p),
    now: () => now,
    setIntervalFn: (fn) => { ticks.push(fn); return ticks.length; },
    clearIntervalFn: () => { ticks.length = 0; },
    frameMs: 100,
  });

  /** Advance the fake clock and deliver one tick per `frames`. */
  const run = (frames: number, ms = 100) => {
    for (let i = 0; i < frames; i += 1) {
      now += ms;
      for (const tick of [...ticks]) tick();
    }
  };
  return {
    engine,
    getUserMedia,
    track,
    segments,
    phases,
    barges,
    starts,
    run,
    setLevel: (next: number) => { level = next; },
  };
}

describe('the always-on engine', () => {
  beforeEach(() => { vi.unstubAllGlobals(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('opens ONE stream and keeps it armed', async () => {
    const h = harness();
    expect(await h.engine.start()).toBe(true);
    expect(h.getUserMedia).toHaveBeenCalledTimes(1);
    expect(h.engine.phase()).toBe('armed');
    expect(h.engine.route()).toBe('iPhone咪高風');
    // A second start is a no-op, not a second capture.
    expect(await h.engine.start()).toBe(true);
    expect(h.getUserMedia).toHaveBeenCalledTimes(1);
  });

  it('uploads one speech segment and nothing for silence', async () => {
    const h = harness();
    await h.engine.start();
    h.run(10); // quiet room
    expect(h.segments).toEqual([]);
    expect(h.starts).toEqual([]);

    h.setLevel(0.3);
    h.run(4); // speech onset
    expect(h.starts).toHaveLength(1);
    expect(h.engine.inSpeech()).toBe(true);

    h.setLevel(0.0005);
    h.run(Math.ceil(VAD_END_MS / 100) + 2); // he stops (past endpointer quiet window)
    expect(h.engine.inSpeech()).toBe(false);
    expect(h.segments).toHaveLength(1);
    expect(h.segments[0]?.size).toBeGreaterThan(0);
    expect(h.segments[0]?.cause).toBe('speech-end');
  });

  it('BARGE-IN: his new segment cuts her mid-utterance', async () => {
    let speaking = true;
    const h = harness({ speaking: () => speaking });
    await h.engine.start();
    h.setLevel(0.03); // her own echo as the microphone hears it
    // Her playback onset is ignored for one guard beat: the session switch
    // itself must not register as his voice (ECHO_GUARD_MS). The echo level is
    // measured here, and becomes the bar he has to beat.
    h.run(4);
    expect(h.barges).toHaveLength(0);
    h.setLevel(0.3); // he speaks over her
    h.run(5);
    expect(h.barges).toHaveLength(1);

    // A segment that is already open must NOT keep interrupting her.
    h.run(10);
    expect(h.barges).toHaveLength(1);

    // She is silent now: a new segment is not a barge-in.
    speaking = false;
    h.setLevel(0.0005);
    h.run(10);
    h.setLevel(0.3);
    h.run(4);
    expect(h.barges).toHaveLength(1);
  });

  it('HER OWN ECHO is never uploaded as his speech', async () => {
    // She is audible and the microphone hears her at a steady echo level. The
    // bar is derived from that measured level, so no segment opens and Whisper
    // is never handed her own voice (the self-transcript loop).
    const h = harness({ speaking: () => true });
    await h.engine.start();
    h.setLevel(0.05);
    h.run(40); // 4 s of steady echo
    expect(h.starts).toEqual([]);
    expect(h.segments).toEqual([]);
    expect(h.barges).toEqual([]);
  });

  it('a voice louder than her echo still barges in', async () => {
    const h = harness({ speaking: () => true });
    await h.engine.start();
    h.setLevel(0.05);
    h.run(20); // her echo is measured
    h.setLevel(0.4); // he speaks over it
    h.run(8);
    expect(h.barges).toHaveLength(1);
  });

  it('a route change ignores the analyser for one guard beat', async () => {
    // A Bluetooth set connecting (or the built-in input taking over) changes
    // the level her own voice leaks into the mic. The transition must not be
    // read as his voice: the analyser is ignored for one beat from the change.
    const h = harness({ speaking: () => true });
    await h.engine.start();
    h.setLevel(0.05);
    h.run(10); // echo measured on the old route
    h.engine.holdEchoGuard(400);
    h.setLevel(0.4); // the switch spike
    h.run(3); // still inside the 400 ms beat
    expect(h.barges).toHaveLength(0);
    h.run(3); // past the beat: now a voice is judged normally
    expect(h.barges).toHaveLength(1);
  });

  it('stop() gives the device back and reports off', async () => {
    const h = harness();
    await h.engine.start();
    h.setLevel(0.3);
    h.run(4);
    h.engine.stop();
    expect(h.engine.phase()).toBe('off');
    expect(h.track.stop).toHaveBeenCalled();
    expect(h.phases.at(-1)).toBe('off');
  });

  it('a refused capture fails honestly instead of arming a dead button', async () => {
    const h = harness();
    h.getUserMedia.mockRejectedValueOnce(Object.assign(new Error('no'), { name: 'NotAllowedError' }));
    expect(await h.engine.start()).toBe(false);
    expect(h.engine.phase()).toBe('failed');
  });
});

/* ------------------------------------------------------------------ *
 * LOCAL ATTRIBUTION — decided before the upload (J-079)
 *
 * J-078 recorded this limit: a segment that cleared the echo bar was still
 * POSTed to `/stt` and only the returned transcript was filtered by
 * `isCompanionEcho`, so her voice left the device and a remote round trip was
 * the thing that noticed. These tests pin the local decision: a segment that
 * only TIPS over her own echo bar is hers and is not uploaded; a voice that
 * clears it with room to spare still is.
 * ------------------------------------------------------------------ */

describe('the attribution rule', () => {
  it('never attributes a segment recorded in silence to her playback', () => {
    expect(attributableToPlayback({
      duringCompanion: false,
      barAtStart: 0.5,
      peak: 0.6,
      startedInEchoGuard: false,
    })).toBe(false);
  });

  it('attributes a segment that only tips over her echo bar', () => {
    // The bar was derived from a quiet guard beat (0.095); her louder syllable
    // reaches 0.10 — 5% over, i.e. her echo, not a voice.
    expect(attributableToPlayback({
      duringCompanion: true,
      barAtStart: 0.095,
      peak: 0.1,
      startedInEchoGuard: false,
    })).toBe(true);
  });

  it('keeps a voice that clears the bar by the margin', () => {
    expect(attributableToPlayback({
      duringCompanion: true,
      barAtStart: 0.095,
      peak: 0.095 * VOICE_OVER_BAR_RATIO + 0.001,
      startedInEchoGuard: false,
    })).toBe(false);
  });

  it('an ignore-window start can never be uploaded', () => {
    expect(attributableToPlayback({
      duringCompanion: true,
      barAtStart: 0,
      peak: 9,
      startedInEchoGuard: true,
    })).toBe(true);
  });
});

describe('the engine claims her echo locally', () => {
  it('her echo that tips over the bar is marked fromPlayback — not uploaded', async () => {
    const h = harness({ speaking: () => true });
    await h.engine.start();
    h.setLevel(0.05);
    h.run(20); // her echo measured during the guard beat → bar 0.095
    expect(h.segments).toEqual([]);
    h.setLevel(0.1); // her louder syllable clears 0.095 by 5%
    h.run(4);
    h.setLevel(0.0005);
    h.run(Math.ceil(VAD_END_MS / 100) + 2);
    expect(h.segments).toHaveLength(1);
    expect(h.segments[0]?.fromPlayback).toBe(true);
  });

  it('a voice that clears the bar with room to spare is still his', async () => {
    const h = harness({ speaking: () => true });
    await h.engine.start();
    h.setLevel(0.05);
    h.run(20);
    h.setLevel(0.4);
    h.run(6);
    h.setLevel(0.0005);
    h.run(Math.ceil(VAD_END_MS / 100) + 2);
    expect(h.segments).toHaveLength(1);
    expect(h.segments[0]?.fromPlayback).toBe(false);
  });

  it('his voice in silence is never attributed to playback', async () => {
    const h = harness();
    await h.engine.start();
    h.run(6);
    h.setLevel(0.3);
    h.run(4);
    h.setLevel(0.0005);
    h.run(Math.ceil(VAD_END_MS / 100) + 2);
    expect(h.segments).toHaveLength(1);
    expect(h.segments[0]?.fromPlayback).toBe(false);
  });
});

describe('the room acts on the local verdict BEFORE the upload', () => {
  const panelSrc = readFileSync(join(__dirname, '../components/ChatPanel.tsx'), 'utf8');
  const from = panelSrc.indexOf('onSegment: (segment) => {');
  const block = panelSrc.slice(from, panelSrc.indexOf('alwaysOnRef.current = engine;', from));

  it('a segment marked as her playback returns without calling transcribeAudio', () => {
    expect(from).toBeGreaterThan(0);
    const verdict = block.indexOf('segment.fromPlayback');
    const upload = block.indexOf('transcribeAudio(');
    expect(verdict).toBeGreaterThan(0);
    expect(upload).toBeGreaterThan(verdict);
    // The verdict branch closes with `return` before the upload is reached.
    const branch = block.slice(verdict, upload);
    expect(branch).toContain('return;');
    expect(branch).toContain('segment:echo-local');
    // Her interrupted reply is continued — an echo is not an answer.
    // J-161: false barge from her echo must rewind, not skip the cut sentence.
    expect(branch).toContain('resumeSpeechWithRewind');
    expect(branch).not.toContain('resumeSpeechAfterOverlay');
  });

  it('keeps the transcript filter as the SECOND line of defence', () => {
    expect(block).toContain('isCompanionEcho(heard, companionLinesForEcho())');
    expect(block.indexOf('isCompanionEcho(heard')).toBeGreaterThan(block.indexOf('transcribeAudio('));
  });
});
