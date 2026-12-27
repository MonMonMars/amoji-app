/**
 * J-225 — iPhone close latency, one explicit close model (rule 16). 
 *
 * Owner Pixel, live iPhone trace on `.540` (2026-12-27):
 *   mic#2 · tap→close 6994ms · rule:segment:spoke · ms:3369 · peak:1.000 ·
 *   voiced:15/31 · pcm:worklet · sttWait:1056ms · route:iPhone咪高風
 *
 * This suite pins:
 *   1. the exact before accounting — 2 569 lead + (2 169 talk + 1 200 tail) +
 *      1 056 sttWait = 6 994 ms — and the after budget (armed early, close cut
 *      at the first confirmed quiet frame, no partial race);
 *   2. the engine close cut: 200 ms after the last voiced frame (was 600 ms),
 *      no provisional partial during closing, resume keeps one segment;
 *   3. tap-finish commits immediately, with or without a close cut;
 *   4. planFinalUpload reuses only this segment generation's cut;
 *   5. the STT partial runner drops coalesced work at closing and reopens on
 *      resume (final upload never races a partial);
 *   6. no word cut: a one-frame quiet dip does not emit a close cut; a clause
 *      pause < trail still shares one segment; peak 1.000 does not stall VAD;
 *   7. guards / wiring: echo + transcript gates untouched, model wait gone.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAlwaysOnCapture } from '../lib/mic-always-on';
import {
  RECORDER_SETTLE_MS,
  RECORDER_TRAIL_MS,
  createUtterance,
  isClosingUtterance,
  utteranceStep,
} from '../lib/mic-utterance';
import {
  accountClose,
  createCloseTimeline,
  formatCloseTail,
  markCloseClosed,
  markCloseCut,
  markCloseResolved,
  markCloseSpeech,
  markCloseTap,
  planFinalUpload,
} from '../lib/mic-close';
import { createMicTrace } from '../lib/mic-diag';
import { createSttPartialRunner } from '../lib/mic-stt-queue';
import { createVoiceIoSession } from '../lib/voice-io-session';
import type { GainedRecordTap } from '../lib/mic-capture-gain';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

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

function harness(peak = 1) {
  const ticks: Array<() => void> = [];
  let level = 0.0005;
  let now = 0;
  let takeCount = 0;
  const partials: Array<{ at: number; ms: number; seq: number; peak: number }> = [];
  const settles: Array<{ at: number; key: string; ms: number; quietMs: number; peak: number }> = [];
  const segments: Array<{
    at: number;
    ms: number;
    cause: string;
    settleKey?: string;
    talkMs: number;
    tailMs: number;
    peak: number;
    voicedFrames: number;
    totalFrames: number;
  }> = [];
  let cancels = 0;

  vi.stubGlobal('MediaRecorder', {
    isTypeSupported: () => true,
    mimeType: 'audio/mp4',
    state: 'inactive',
    start() {},
    stop() {},
  });
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn() } });

  const tap: GainedRecordTap = {
    stream: makeStream(),
    backend: () => 'worklet',
    phase: () => 'live',
    gain: () => 1,
    setGainFromPeak: () => 1,
    clearPcm: () => {},
    pcmFrames: () => 48_000,
    peekWav: () => ({
      blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/wav' }),
      peak,
      rms: 0.1,
      frames: 48_000,
      sampleRate: 48_000,
      gain: 1,
    }),
    takeWav: () => {
      takeCount += 1;
      return {
        blob: new Blob([new Uint8Array([1, 2, 3, takeCount])], { type: 'audio/wav' }),
        peak,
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
      at: now,
      key: cut.key,
      ms: cut.ms,
      quietMs: cut.quietMs,
      peak: cut.peak,
    }),
    onSettleCancel: () => { cancels += 1; },
    onSegment: (s) => segments.push({
      at: now,
      ms: s.ms,
      cause: s.cause,
      settleKey: s.settleKey,
      talkMs: s.talkMs ?? 0,
      tailMs: s.tailMs ?? 0,
      peak: s.peak,
      voicedFrames: s.voicedFrames,
      totalFrames: s.totalFrames,
    }),
    onPartial: (p) => partials.push({ at: now, ms: p.ms, seq: p.seq, peak: p.peak }),
    now: () => now,
    setIntervalFn: (fn) => { ticks.push(fn); return ticks.length; },
    clearIntervalFn: () => { ticks.length = 0; },
    frameMs: 100,
    partialMinMs: 200,
    partialEveryMs: 320,
    partialMaxPerSegment: 12,
  });

  const run = (frames: number) => {
    for (let i = 0; i < frames; i += 1) {
      now += 100;
      for (const tick of [...ticks]) tick();
    }
  };

  return {
    engine,
    partials,
    settles,
    segments,
    cancels: () => cancels,
    now: () => now,
    run,
    speak(frames: number) {
      level = 0.379;
      run(frames);
    },
    quiet(frames: number) {
      level = 0.0005;
      run(frames);
    },
  };
}

beforeEach(() => { vi.unstubAllGlobals(); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('J-225 accounting: where the owner’s 6 994 ms went', () => {
  it('adds up the exact before trace: lead 2 569 + talk 2 169 + tail 1 200 + sttWait 1 056', () => {
    // Absolute clock = ms since the tap. The old trace printed `ms:3369`
    // (talk+tail) and `sttWait:1056`, leaving the 2 569 ms lead invisible.
    const t = createCloseTimeline();
    markCloseTap(t, 0);
    markCloseSpeech(t, 2_569);
    markCloseCut(t, 5_338); // old 500 ms quiet settle inside the tail
    markCloseClosed(t, 5_938);
    markCloseResolved(t, 6_994);
    const a = accountClose(t, { talkMs: 2_169, tailMs: 1_200 });
    expect(a.leadMs).toBe(2_569);
    expect(a.talkMs).toBe(2_169);
    expect(a.tailMs).toBe(1_200);
    expect(a.sttWaitMs).toBe(1_056);
    expect(a.sttRttMs).toBe(1_656);
    expect(a.postSpeechMs).toBe(2_256);
    expect(a.tapToCloseMs).toBe(6_994);
    // The old line's own arithmetic closes exactly.
    expect((a.leadMs ?? 0) + (a.talkMs ?? 0) + (a.tailMs ?? 0) + (a.sttWaitMs ?? 0)).toBe(6_994);
  });

  it('prints an additive phone line under the 200-char budget', () => {
    const t = createCloseTimeline();
    markCloseTap(t, 0);
    markCloseSpeech(t, 2_569);
    markCloseCut(t, 5_338);
    markCloseClosed(t, 5_938);
    markCloseResolved(t, 6_994);
    const tail = formatCloseTail(t, { talkMs: 2_169, tailMs: 1_200 });
    expect(tail).toContain('lead:2569ms');
    expect(tail).toContain('talk:2169ms');
    expect(tail).toContain('tail:1200ms');
    expect(tail).toContain('sttRtt:1656ms');
    const trace = createMicTrace();
    trace.start(2, 0, 'iPhone咪高風');
    const note = `ms:3369 · peak:1.000 · voiced:15/31 · pcm:worklet · sttWait:1056ms${tail}`;
    const line = trace.close(6_994, 'segment:spoke', note);
    expect(line).toContain('mic#2 · tap→close 6994ms · rule:segment:spoke');
    expect(line).toContain('sttWait:1056ms');
    expect(line).toContain('lead:2569ms');
    expect(line).toContain('route:iPhone咪高風');
    expect(line.length).toBeLessThan(200);
  });

  it('after budget: early-arm + close cut at first confirmed quiet → prompt close', () => {
    // Same spoken segment (2 169 talk + 1 200 tail) and same uncompeted RTT
    // (1 656 ms). Capture is armed before the tap so lead is just onset
    // (~400 ms), and the close cut starts at last voiced + 200 ms instead of
    // +600 ms, so sttWait drops 400 ms and post-speech drops under 2 s.
    const t = createCloseTimeline();
    markCloseTap(t, 0);
    markCloseSpeech(t, 400);
    const lastVoicedAt = 400 + 2_169;
    markCloseCut(t, lastVoicedAt + 200); // two quiet ticks: detect + confirm
    markCloseClosed(t, 400 + 3_369);
    markCloseResolved(t, lastVoicedAt + 200 + 1_656);
    const a = accountClose(t, { talkMs: 2_169, tailMs: 1_200 });
    expect(a.leadMs).toBe(400);
    expect(a.sttWaitMs).toBe(656);
    expect(a.postSpeechMs).toBe(1_856);
    expect(a.tapToCloseMs).toBe(4_425);
    expect(a.postSpeechMs!).toBeLessThan(2_000);
    expect(a.tapToCloseMs!).toBeLessThan(5_000);
    expect(a.tapToCloseMs!).toBeLessThan(6_994 - 2_000);
  });

  it('tap-finish closes immediately: no tail wait and no settle needed', () => {
    const t = createCloseTimeline();
    markCloseTap(t, 0);
    markCloseSpeech(t, 300);
    markCloseClosed(t, 1_300); // user tapped while speaking; tail is 0
    markCloseResolved(t, 1_900); // one Whisper RTT (~600 ms)
    const a = accountClose(t, { talkMs: 1_000, tailMs: 0 });
    expect(a.sttWaitMs).toBe(600);
    expect(a.postSpeechMs).toBe(600); // only Whisper, never 1 200 ms of quiet
    expect(a.tapToCloseMs).toBe(1_900);
  });
});

describe('J-225 model: closing state and planFinalUpload', () => {
  it('one quiet tick is not a close cut; the second confirms and closes, resume reopens', () => {
    let s = createUtterance();
    let t = 0;
    ({ state: s } = utteranceStep(s, t, true, RECORDER_TRAIL_MS, 20_000, RECORDER_SETTLE_MS));
    expect(isClosingUtterance(s)).toBe(false);
    // Single dropped frame mid-word: quiet clock starts, NO settle yet.
    t += 100;
    const dip = utteranceStep(s, t, false, RECORDER_TRAIL_MS, 20_000, RECORDER_SETTLE_MS);
    s = dip.state;
    expect(dip.event).toBeNull();
    expect(isClosingUtterance(s)).toBe(true);
    // Voice returns immediately: same utterance, no cut was ever sent.
    t += 100;
    const back = utteranceStep(s, t, true, RECORDER_TRAIL_MS, 20_000, RECORDER_SETTLE_MS);
    s = back.state;
    expect(back.event).toBeNull();
    expect(isClosingUtterance(s)).toBe(false);
    expect(s.startedAt).toBe(0);
    // Now a real stop: tick 1 starts quiet, tick 2 at 100 ms emits settle.
    t += 100;
    const q1 = utteranceStep(s, t, false, RECORDER_TRAIL_MS, 20_000, RECORDER_SETTLE_MS);
    s = q1.state;
    expect(q1.event).toBeNull();
    t += 100;
    const q2 = utteranceStep(s, t, false, RECORDER_TRAIL_MS, 20_000, RECORDER_SETTLE_MS);
    s = q2.state;
    expect(q2.event).toBe('settle');
    expect(isClosingUtterance(s)).toBe(true);
    // Voice resumes inside the 1 200 ms trail: cancel cut, keep segment.
    t += 100;
    const resume = utteranceStep(s, t, true, RECORDER_TRAIL_MS, 20_000, RECORDER_SETTLE_MS);
    s = resume.state;
    expect(resume.event).toBe('resume');
    expect(s.startedAt).toBe(0);
    expect(isClosingUtterance(s)).toBe(false);
  });

  it('planFinalUpload reuses only the same segment generation and key', () => {
    expect(planFinalUpload({
      segmentSettleKey: '3:1',
      segmentGen: 5,
      candidate: { key: '3:1', gen: 5 },
    })).toEqual({ kind: 'reuse-settle', key: '3:1' });
    expect(planFinalUpload({
      segmentSettleKey: undefined,
      segmentGen: 5,
      candidate: null,
    })).toEqual({ kind: 'fresh-upload', reason: 'no-cut' });
    expect(planFinalUpload({
      segmentSettleKey: '3:2',
      segmentGen: 5,
      candidate: { key: '3:1', gen: 5 },
    })).toEqual({ kind: 'fresh-upload', reason: 'stale-key' });
    expect(planFinalUpload({
      segmentSettleKey: '3:1',
      segmentGen: 6,
      candidate: { key: '3:1', gen: 5 },
    })).toEqual({ kind: 'fresh-upload', reason: 'stale-gen' });
  });
});

describe('J-225 always-on engine (fake clock)', () => {
  it('starts the close cut 200 ms after last voiced, with no partial during closing', async () => {
    const h = harness();
    await h.engine.start();
    h.speak(21); // 3 onset + 18 voiced → segment open at t=300, last voiced 2100
    const lastVoicedAt = h.now();
    expect(h.segments).toHaveLength(0);
    h.quiet(13); // 2nd quiet tick = settle; 13th quiet tick = 1 200 ms commit
    expect(h.settles).toHaveLength(1);
    expect(h.settles[0]!.at).toBe(lastVoicedAt + 200);
    expect(h.settles[0]!.quietMs).toBe(RECORDER_SETTLE_MS);
    expect(h.settles[0]!.quietMs).toBe(100);
    // J-225: no provisional `/stt` may fire in the close window.
    expect(h.partials.length).toBeGreaterThan(0);
    expect(h.partials.every((p) => p.at <= lastVoicedAt)).toBe(true);
    expect(h.segments).toHaveLength(1);
    expect(h.segments[0]!.settleKey).toBe(h.settles[0]!.key);
    expect(h.segments[0]!.tailMs).toBeGreaterThanOrEqual(RECORDER_TRAIL_MS);
    expect(h.segments[0]!.ms).toBe(3_100); // t=300 → t=3400
  });

  it('peak:1.000 (full-scale input) does not stall the VAD close', async () => {
    const h = harness(1);
    await h.engine.start();
    h.speak(21);
    h.quiet(13);
    expect(h.settles).toHaveLength(1);
    expect(h.settles[0]!.peak).toBe(1);
    expect(h.segments).toHaveLength(1);
    expect(h.segments[0]!.peak).toBe(1);
    expect(h.segments[0]!.cause).toBe('speech-end');
  });

  it('voice resuming after the close cut cancels it, reopens partials, and keeps ONE segment', async () => {
    const h = harness();
    await h.engine.start();
    h.speak(10); // last voiced 1000
    h.quiet(2); // settle at 1200
    expect(h.settles).toHaveLength(1);
    const firstKey = h.settles[0]!.key;
    expect(h.cancels()).toBe(0);
    h.speak(4); // voice returns: resume, not a new segment
    expect(h.cancels()).toBe(1);
    expect(h.segments).toHaveLength(0);
    const resumedAt = 1_300;
    expect(h.partials.some((p) => p.at >= resumedAt)).toBe(true);
    h.quiet(13); // second quiet run → fresh settle key, one committed segment
    expect(h.settles).toHaveLength(2);
    expect(h.settles[1]!.key).not.toBe(firstKey);
    expect(h.segments).toHaveLength(1);
    expect(h.segments[0]!.settleKey).toBe(h.settles[1]!.key);
    expect(h.segments[0]!.tailMs).toBeGreaterThanOrEqual(RECORDER_TRAIL_MS);
  });

  it('finishNow (tap-to-close) emits the segment synchronously with no tail wait', async () => {
    const h = harness();
    await h.engine.start();
    h.speak(10);
    const tappedAt = h.now();
    expect(h.settles).toHaveLength(0);
    expect(h.engine.finishNow()).toBe(true);
    expect(h.segments).toHaveLength(1);
    expect(h.segments[0]!.at).toBe(tappedAt);
    expect(h.segments[0]!.settleKey).toBeUndefined();
    expect(h.segments[0]!.tailMs).toBeLessThan(RECORDER_TRAIL_MS);
    expect(h.engine.isOn()).toBe(true);
  });

  it('finishNow during the quiet window reuses the close cut key immediately', async () => {
    const h = harness();
    await h.engine.start();
    h.speak(10);
    h.quiet(2);
    expect(h.settles).toHaveLength(1);
    const tappedAt = h.now();
    expect(h.engine.finishNow()).toBe(true);
    expect(h.segments).toHaveLength(1);
    expect(h.segments[0]!.at).toBe(tappedAt);
    expect(h.segments[0]!.settleKey).toBe(h.settles[0]!.key);
    expect(h.segments[0]!.tailMs).toBeLessThan(RECORDER_TRAIL_MS);
  });
});

describe('J-225 STT queue: final upload never races a partial', () => {
  it('onClosing drops a coalesced partial and refuses new ones until onReopen', async () => {
    const runner = createSttPartialRunner();
    const gen = runner.onSegmentOpen();
    const runs: number[] = [];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    runner.requestPartial(gen, async () => {
      runs.push(1);
      await gate;
    });
    runner.requestPartial(gen, async () => { runs.push(2); });
    expect(runs).toEqual([1]);
    runner.onClosing();
    release();
    await vi.waitFor(() => expect(runner.snapshot().partialInflight).toBe(false));
    await Promise.resolve();
    expect(runs).toEqual([1]); // coalesced #2 never starts
    runner.requestPartial(gen, async () => { runs.push(3); });
    await Promise.resolve();
    expect(runs).toEqual([1]); // refused while closing
    runner.onReopen();
    runner.requestPartial(gen, async () => { runs.push(4); });
    await vi.waitFor(() => expect(runs).toEqual([1, 4]));
  });

  it('voice-io-session exposes close-cut / reopen to the runner', async () => {
    const io = createVoiceIoSession();
    expect(typeof io.onOwnerCloseCut).toBe('function');
    expect(typeof io.onOwnerCloseCutCancel).toBe('function');
    const gen = io.onOwnerSegmentOpen({ duringCompanion: false, playingClass: 'conversation' });
    io.onOwnerCloseCut();
    let ran = false;
    io.stt.requestPartial(gen, async () => { ran = true; });
    await Promise.resolve();
    expect(ran).toBe(false);
    io.onOwnerCloseCutCancel();
    io.stt.requestPartial(gen, async () => { ran = true; });
    await vi.waitFor(() => expect(ran).toBe(true));
  });
});

describe('J-225 wiring: guards intact, model wait gone', () => {
  const chat = read('components/ChatPanel.tsx');
  const engineSrc = read('lib/mic-always-on.ts');

  it('ChatPanel owns the timeline and closes partials before the final upload', () => {
    expect(chat).toContain('const closeTimelineRef = useRef(createCloseTimeline())');
    expect(chat).toContain('markCloseSpeech(closeTimelineRef.current');
    expect(chat).toContain('markCloseCut(closeTimelineRef.current');
    expect(chat).toContain('markCloseClosed(closeTimelineRef.current');
    expect(chat).toContain('markCloseResolved(closeTimelineRef.current');
    expect(chat).toContain('formatCloseTail(closeTimelineRef.current');
    expect(chat).toContain('planFinalUpload({');
    const settle = chat.slice(chat.indexOf('onSettle: (cut) => {'), chat.indexOf('onSettleCancel: () => {'));
    expect(settle.indexOf('onOwnerCloseCut()')).toBeLessThan(settle.indexOf('transcribeAudio(cut.blob'));
    expect(chat).toContain('voiceIoRef.current.onOwnerCloseCutCancel()');
  });

  it('engine gates partials on the closing state from mic-utterance', () => {
    expect(engineSrc).toContain('isClosingUtterance(vad.utterance)');
    expect(engineSrc).toContain('!activeSettle');
  });

  it('always-on capture no longer waits for the 3D model', () => {
    expect(chat).not.toContain('waitForModelReady');
    expect(chat).not.toContain('modelWaitRef');
    expect(chat).not.toContain('MODEL_READY_WAIT_MS');
    expect(chat).not.toContain("markMicTrace('wait:model')");
  });

  it('same-voice, echo, repetition and silent-route guards stay in place', () => {
    expect(chat).toContain('isCompanionEcho(heard, companionLinesForEcho())');
    expect(chat).toContain('assessTranscript({');
    expect(chat).toContain('assessPartialTranscript({ text: heard, lang })');
    expect(chat).toContain('alwaysOnSegmentMayUpload(segment)');
    expect(chat).toContain('if (segment.fromPlayback)');
    expect(chat).toContain('applyInterruption(verdict.text, cls, duringCompanion)');
    expect(chat).toContain("recordMicTrace('segment:spoke'");
  });
});
