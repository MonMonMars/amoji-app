/**
 * J-210 — iPhone Safari live voice captions roll while he speaks.
 *
 * Owner (Pixel, iPhone Safari, 2026-12-23):
 *   「now the iphone can recognize my voice, but super slow to display my
 *     voice caption, please show it immediately. show my voice caption
 *     immediately」
 *
 * On origin/main (.522) the iPhone always-on profile capped a whole utterance
 * at ONE provisional `/stt` cut at 500 ms (`iphonePartialMaxPerSegment() === 1`).
 * After that single cut no provisional words could paint until the utterance
 * ended and the final Whisper RTT returned. This suite pins the rolling
 * schedule, the engine's multi-partial cadence, the display-only tiny-fragment
 * gate, the stale partial guard and the unchanged echo/final authority.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createAlwaysOnCapture } from '../lib/mic-always-on';
import {
  iphonePartialMaxPerSegment,
  iphonePartialSchedule,
} from '../lib/iphone-poke-speed';
import { deviceProfileFrom } from '../lib/render-budget';
import { assessPartialTranscript, assessTranscript } from '../lib/stt-guard';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');

const iPhone = deviceProfileFrom({
  devicePixelRatio: 3,
  coarsePointer: true,
  maxTouchPoints: 5,
  screenWidth: 390,
  screenHeight: 844,
});

const pcRetina = deviceProfileFrom({
  devicePixelRatio: 2,
  coarsePointer: false,
  maxTouchPoints: 0,
  screenWidth: 1512,
  screenHeight: 982,
});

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

function harness(opts: {
  minMs?: number;
  everyMs?: number;
  maxPerSegment?: number;
  companion?: boolean;
  playbackLevel?: number;
} = {}) {
  const ticks: Array<() => void> = [];
  const trackHandlers = new Map<string, Set<() => void>>();
  let level = 0.0005;
  let now = 0;
  const track = {
    label: 'iPhone咪高風',
    readyState: 'live' as string,
    stop: vi.fn(),
    addEventListener: (type: string, cb: () => void) => {
      const set = trackHandlers.get(type) ?? new Set<() => void>();
      set.add(cb);
      trackHandlers.set(type, set);
    },
    removeEventListener: (type: string, cb: () => void) => {
      trackHandlers.get(type)?.delete(cb);
    },
  };
  const getUserMedia = vi.fn(async () => ({
    getTracks: () => [track],
    getAudioTracks: () => [track],
  }));
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });

  const seenPartials: Array<{ ms: number; seq: number; size: number; peak: number }> = [];
  const segments: Array<{ ms: number; cause: string; voicedFrames: number }> = [];
  const speechStarts: number[] = [];
  const engine = createAlwaysOnCapture({
    getStream: async () => getUserMedia() as unknown as MediaStream,
    readLevel: () => level,
    isCompanionSpeaking: () => opts.companion === true,
    playbackLevel: () => opts.playbackLevel ?? 0,
    createRecordTap: async () => ({
      stream: { getTracks: () => [], getAudioTracks: () => [] } as unknown as MediaStream,
      backend: () => 'script' as const,
      phase: () => 'live' as const,
      gain: () => 1,
      setGainFromPeak: () => 1,
      clearPcm: () => {},
      pcmFrames: () => 128,
      peekWav: () => ({
        blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/wav' }),
        peak: 0.4,
        rms: 0.1,
        frames: 128,
        sampleRate: 16_000,
        gain: 1,
      }),
      takeWav: () => ({
        blob: new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'audio/wav' }),
        peak: 0.4,
        rms: 0.1,
        frames: 128,
        sampleRate: 16_000,
        gain: 1,
      }),
      disconnect: () => {},
    }),
    onSpeechStart: () => { speechStarts.push(now); },
    onSegment: (s) => segments.push({ ms: s.ms, cause: s.cause, voicedFrames: s.voicedFrames }),
    onPartial: (p) => seenPartials.push({ ms: p.ms, seq: p.seq, size: p.blob.size, peak: p.peak }),
    now: () => now,
    setIntervalFn: (fn) => { ticks.push(fn); return ticks.length; },
    clearIntervalFn: () => { ticks.length = 0; },
    frameMs: 100,
    partialMinMs: opts.minMs,
    partialEveryMs: opts.everyMs,
    partialMaxPerSegment: opts.maxPerSegment,
  });

  const run = (frames: number, ms = 100) => {
    for (let i = 0; i < frames; i += 1) {
      now += ms;
      for (const tick of [...ticks]) tick();
    }
  };
  return {
    engine,
    seenPartials,
    segments,
    speechStarts,
    run,
    setLevel: (next: number) => { level = next; },
  };
}

describe('J-210 iPhone rolling partial schedule', () => {
  it('lifts the 1-partial cap to a rolling iPhone schedule within the latency budget', () => {
    const sched = iphonePartialSchedule(iPhone, { appleTouch: true });
    expect(sched.minMs).toBeGreaterThanOrEqual(150);
    expect(sched.minMs).toBeLessThanOrEqual(300);
    expect(sched.everyMs).toBeGreaterThanOrEqual(250);
    expect(sched.everyMs).toBeLessThanOrEqual(400);
    expect(sched.maxPerSegment).toBeGreaterThanOrEqual(8);
    expect(sched.maxPerSegment).toBeLessThanOrEqual(12);
    expect(sched.minMs).toBeLessThan(500);
    expect(sched.everyMs).toBeLessThan(700);
    expect(iphonePartialMaxPerSegment(iPhone, { appleTouch: true })).toBe(sched.maxPerSegment);
    expect(sched.maxPerSegment).toBeGreaterThan(1);
  });

  it('keeps PC Chrome at the old one-partial / 500 / 700 schedule', () => {
    const sched = iphonePartialSchedule(pcRetina, { appleTouch: false });
    expect(sched).toEqual({ minMs: 500, everyMs: 700, maxPerSegment: 1 });
    expect(iphonePartialMaxPerSegment(pcRetina, { appleTouch: false })).toBe(1);
    // A non-phone Apple touch device (e.g. desktop-size) is not the iPhone path.
    expect(iphonePartialSchedule(pcRetina, { appleTouch: true }).maxPerSegment).toBe(1);
  });
});

describe('J-210 always-on engine rolls multiple partials per utterance', () => {
  beforeEach(() => { vi.unstubAllGlobals(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('emits a rolling sequence with the iPhone schedule, not one cut', async () => {
    const sched = iphonePartialSchedule(iPhone, { appleTouch: true });
    const h = harness({
      minMs: sched.minMs,
      everyMs: sched.everyMs,
      maxPerSegment: sched.maxPerSegment,
    });
    expect(await h.engine.start()).toBe(true);
    h.run(4); // quiet room
    h.setLevel(0.3);
    h.run(4); // VAD speech onset opens the segment
    expect(h.engine.inSpeech()).toBe(true);
    h.run(50); // ~5 s of continuous speech

    expect(h.seenPartials.length).toBe(sched.maxPerSegment);
    expect(h.seenPartials.map((p) => p.seq)).toEqual(
      Array.from({ length: sched.maxPerSegment }, (_, i) => i + 1),
    );
    // First cut respects the low onset floor; every later cut respects everyMs.
    expect(h.seenPartials[0]!.ms).toBeGreaterThanOrEqual(sched.minMs);
    expect(h.seenPartials[0]!.ms).toBeLessThanOrEqual(sched.minMs + 300);
    for (let i = 1; i < h.seenPartials.length; i += 1) {
      const gap = h.seenPartials[i]!.ms - h.seenPartials[i - 1]!.ms;
      expect(gap, `partial ${i + 1} spacing`).toBeGreaterThanOrEqual(sched.everyMs);
      expect(h.seenPartials[i]!.ms).toBeGreaterThan(h.seenPartials[i - 1]!.ms);
    }
    expect(h.seenPartials.every((p) => p.size > 0)).toBe(true);
    // Still display-only: no chat segment was committed while he is talking.
    expect(h.segments).toEqual([]);

    // The final segment remains the only authority, and a new utterance resets.
    h.setLevel(0.0005);
    h.run(19); // past RECORDER_TRAIL_MS
    expect(h.segments).toHaveLength(1);
    expect(h.segments[0]!.cause).toBe('speech-end');
    expect(h.segments[0]!.voicedFrames).toBeGreaterThan(0);

    h.setLevel(0.3);
    h.run(4);
    const firstOfNext = h.seenPartials.length;
    h.run(12);
    expect(h.seenPartials.length).toBeGreaterThan(firstOfNext);
    expect(h.seenPartials[firstOfNext]!.seq).toBe(1);
  });

  it('never emits a partial for her own echo during companion playback', async () => {
    const h = harness({
      minMs: 150,
      everyMs: 300,
      maxPerSegment: 10,
      companion: true,
      playbackLevel: 0.05, // bar 0.095; 0.10 is over the bar but under bar × 1.15
    });
    expect(await h.engine.start()).toBe(true);
    h.run(5); // pass the echo guard beat
    h.setLevel(0.1);
    h.run(20);
    expect(h.speechStarts.length).toBeGreaterThan(0);
    expect(h.seenPartials).toEqual([]);
  });
});

describe('J-210 display-only partial gate keeps tiny fragments', () => {
  it('accepts short real fragments the whole-turn gate rejects', () => {
    // Whole-turn gate: lone ASCII letter and repeat history are rejected.
    expect(assessTranscript({ text: 'I', lang: 'en' }).accept).toBe(false);
    expect(assessTranscript({ text: 'a', lang: 'en' }).accept).toBe(false);
    expect(assessTranscript({ text: 'hey' }).accept).toBe(true);
    expect(assessPartialTranscript({ text: 'I', lang: 'en' }).accept).toBe(true);
    expect(assessPartialTranscript({ text: 'a', lang: 'en' }).accept).toBe(true);
    expect(assessPartialTranscript({ text: '你', lang: 'yue' }).accept).toBe(true);
    expect(assessPartialTranscript({ text: '嗯', lang: 'yue' }).accept).toBe(true);
    expect(assessPartialTranscript({ text: '我', lang: 'yue' }).accept).toBe(true);
  });

  it('still rejects hallucinations, punctuation noise and Latin mash', () => {
    expect(assessPartialTranscript({ text: '字幕志愿者', lang: 'zh' }).accept).toBe(false);
    expect(assessPartialTranscript({ text: '感谢观看', lang: 'zh' }).accept).toBe(false);
    expect(assessPartialTranscript({ text: '  ...  ', lang: 'yue' }).accept).toBe(false);
    expect(assessPartialTranscript({ text: 'messitsxzaxs', lang: 'yue' }).accept).toBe(false);
    expect(assessPartialTranscript({ text: '哈哈哈哈', lang: 'zh' }).accept).toBe(false);
    // The repeated-phrase collapse still applies to a tiny Whisper loop.
    const collapsed = assessPartialTranscript({ text: '你身高是多少你身高是多少你身高是多少', lang: 'yue' });
    expect(collapsed).toMatchObject({ accept: true, text: '你身高是多少' });
  });

  it('is display-only: it does not consult the accepted-turn repetition window', () => {
    // The turn gate rejects a repeated accepted transcript; the partial gate
    // must still let the same words paint while he is speaking them again.
    const turn = assessTranscript({ text: '你身高是多少', recent: ['你身高是多少'], lang: 'yue' });
    expect(turn.accept).toBe(false);
    expect(assessPartialTranscript({ text: '你身高是多少', lang: 'yue' }).accept).toBe(true);
  });
});

describe('J-210 ChatPanel wiring: rolling partials, coalesced, stale-dropped', () => {
  const chat = read('components/ChatPanel.tsx');
  const partialBlock = chat.slice(
    chat.indexOf('onPartial: (partial) =>'),
    chat.indexOf('onSegment: (segment) => {', chat.indexOf('onPartial: (partial) =>')),
  );

  it('passes the rolling schedule into the always-on engine', () => {
    expect(chat).toContain('iphonePartialSchedule');
    expect(chat).toContain('partialMinMs: partialSchedule.minMs');
    expect(chat).toContain('partialEveryMs: partialSchedule.everyMs');
    expect(chat).toContain('partialMaxPerSegment: partialSchedule.maxPerSegment');
    expect(chat).not.toContain('iphonePartialMaxPerSegment');
    expect(partialBlock).toContain('requestPartial(gen, async () =>');
    expect(partialBlock).toContain('partialAllowed(gen)');
    expect(partialBlock).toContain('partialPaintedRef');
    expect(partialBlock).toContain('partial.seq <= painted.seq');
    expect(partialBlock).toContain('assessPartialTranscript({ text: heard, lang })');
    expect(partialBlock).toContain('setLiveText(preferSelectedScript(commitHeardCaption(partialVerdict.text), lang))');
    expect(partialBlock).toContain("'partial:spoke'");
  });

  it('keeps single-inflight coalescing and final/settle authority intact', () => {
    expect(chat).toContain('createVoiceIoSession');
    expect(partialBlock).toContain('settleSttRef.current.painted');
    expect(chat).toContain('onOwnerSegmentClose()');
    expect(chat).toContain('partialSttAbortRef');
    const always = read('lib/mic-always-on.ts');
    // J-225: the partial condition now also gates on the closing state.
    const start = always.indexOf('if (segmentOpen && !isClosingUtterance(vad.utterance)');
    expect(start).toBeGreaterThan(-1);
    const end = always.indexOf('if (closesSegment(step.event))');
    const block = always.slice(start, end);
    expect(block).toContain('attributableToPlayback');
    expect(block).toContain('partialsThisSegment < partialMax');
    expect(block).toContain('now - lastPartialAt >= partialEveryMs');
  });

  it('keeps the canonical quick-poke path free of extra tap work', () => {
    expect(read('lib/iphone-poke-speed.ts')).toContain('fastPokeTap: true');
    expect(partialBlock).not.toContain('playPokeBurst');
  });
});
