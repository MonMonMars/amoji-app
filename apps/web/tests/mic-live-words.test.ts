/**
 * J-101 — WORDS WHILE HE IS STILL TALKING, AND A ROOM THAT LISTENS BY ITSELF.
 *
 * Owner (2026-12-12):
 *   「I need to press the mic button every time I want to speak and I talk, and
 *     wait. And it will display my words after a long time. If I don't press
 *     the mic button, it show nothing. It should show my words immediately and
 *     no delay, and no need to press the mic button since we have turned on the
 *     mic at the settings page before go to chat room.」
 *
 * Three contracts are pinned here, all on fakes (no device):
 *   1. the held capture emits a PROVISIONAL cut of the open segment, at a
 *      bounded cadence, so the room can paint words before the utterance ends;
 *   2. a partial is display only — its counters reset with a new segment, so a
 *      late response cannot repaint another utterance;
 *   3. a held stream whose track ENDS is REPORTED (`track-ended`) instead of
 *      going silently deaf, and the room latches off always-on for the load so
 *      the mic button falls back to a tap that works.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { createAlwaysOnCapture } from '../lib/mic-always-on';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');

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

function harness(partials: { min?: number; every?: number; max?: number } = {}) {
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

  const seenPartials: Array<{ ms: number; seq: number; size: number }> = [];
  const segments: Array<{ ms: number; cause: string }> = [];
  const phases: Array<{ phase: string; note?: string }> = [];

  const engine = createAlwaysOnCapture({
    getStream: async () => getUserMedia() as unknown as MediaStream,
    readLevel: () => level,
    // J-160: production refuses arm without a live PCM tap; tests inject one.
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
    }),
    onSegment: (s) => segments.push({ ms: s.ms, cause: s.cause }),
    onPartial: (p) => seenPartials.push({ ms: p.ms, seq: p.seq, size: p.blob.size }),
    onPhase: (phase, note) => phases.push({ phase, note }),
    now: () => now,
    setIntervalFn: (fn) => { ticks.push(fn); return ticks.length; },
    clearIntervalFn: () => { ticks.length = 0; },
    frameMs: 100,
    partialMinMs: partials.min ?? 500,
    partialEveryMs: partials.every ?? 700,
    partialMaxPerSegment: partials.max ?? 3,
  });

  const run = (frames: number, ms = 100) => {
    for (let i = 0; i < frames; i += 1) {
      now += ms;
      for (const tick of [...ticks]) tick();
    }
  };
  const fire = (type: string) => {
    for (const cb of [...(trackHandlers.get(type) ?? [])]) cb();
  };
  return {
    engine,
    track,
    seenPartials,
    segments,
    phases,
    run,
    fire,
    setLevel: (next: number) => { level = next; },
  };
}

describe('J-101 provisional words while he is still speaking', () => {
  beforeEach(() => { vi.unstubAllGlobals(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('emits a partial cut mid-utterance, not only after the silence', async () => {
    const h = harness();
    await h.engine.start();
    h.run(6); // quiet room
    expect(h.seenPartials).toEqual([]);

    h.setLevel(0.3);
    h.run(4); // speech onset (segment opens ~300 ms in)
    expect(h.engine.inSpeech()).toBe(true);
    // Default partialMinMs (500) has not elapsed yet after onset: no provisional.
    expect(h.seenPartials).toEqual([]);

    h.run(6); // keep talking past the partialMinMs floor
    expect(h.seenPartials.length).toBeGreaterThan(0);
    expect(h.seenPartials[0]?.seq).toBe(1);
    expect(h.seenPartials[0]?.size).toBeGreaterThan(0);
    // Still a provisional cut: nothing has been committed yet.
    expect(h.segments).toEqual([]);
  });

  it('is bounded: cadence, count, and one reset per new utterance', async () => {
    const h = harness({ min: 700, every: 1200, max: 2 });
    await h.engine.start();
    h.run(4);
    h.setLevel(0.3);
    h.run(40); // 4 s of continuous speech
    expect(h.seenPartials).toHaveLength(2);
    expect(h.seenPartials.map((p) => p.seq)).toEqual([1, 2]);

    // End the utterance, then speak again: the sequence starts over.
    h.setLevel(0.0005);
    h.run(19); // past VAD_END_MS (1.8 s)
    expect(h.engine.inSpeech()).toBe(false);
    h.setLevel(0.3);
    h.run(20);
    const after = h.seenPartials.slice(2);
    expect(after.length).toBeGreaterThan(0);
    expect(after[0]?.seq).toBe(1);
  });

  it('the final segment is still the only authority', async () => {
    const h = harness();
    await h.engine.start();
    h.run(4);
    h.setLevel(0.3);
    h.run(20);
    h.setLevel(0.0005);
    h.run(19); // past VAD_END_MS (1.8 s)
    // Partials never become segments; exactly one segment closes the utterance.
    expect(h.segments).toHaveLength(1);
    expect(h.segments[0]?.cause).toBe('speech-end');
    expect(h.seenPartials.length).toBeGreaterThan(0);
  });

  it('a provisional cut is never made from her own echo (structural pin)', () => {
    const src = read('lib/mic-always-on.ts');
    // J-225: the partial condition now also gates on the closing state.
    const start = src.indexOf('if (segmentOpen && !isClosingUtterance(vad.utterance)');
    const end = src.indexOf("if (closesSegment(step.event))");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const block = src.slice(start, end);
    expect(block).toContain('attributableToPlayback');
    expect(block).toContain('partialMax');
  });
});

describe('J-101 a held stream that ends is reported, never silently deaf', () => {
  beforeEach(() => { vi.unstubAllGlobals(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('reports track-ended when the platform ends the track', async () => {
    const h = harness();
    expect(await h.engine.start()).toBe(true);
    expect(h.engine.phase()).toBe('armed');
    h.track.readyState = 'ended';
    h.fire('ended');
    expect(h.phases).toContainEqual({ phase: 'failed', note: 'track-ended' });
  });

  it('also notices an ended track on the next tick (no event to rely on)', async () => {
    const h = harness();
    expect(await h.engine.start()).toBe(true);
    h.track.readyState = 'ended';
    h.run(1);
    expect(h.phases).toContainEqual({ phase: 'failed', note: 'track-ended' });
  });
});

describe('J-101 the room listens on entry and paints the provisional line', () => {
  const chat = read('components/ChatPanel.tsx');

  it('always-on no longer demands the iOS 16.4 Audio Session API', () => {
    const start = chat.indexOf('const alwaysOnSupported = () =>');
    const end = chat.indexOf('};', start);
    const block = chat.slice(start, end);
    expect(block).toContain('isAppleTouchDevice');
    expect(block).toContain('MediaRecorder');
    expect(block).not.toContain("'audioSession' in");
    // A stream that ended is latched off so the tap path takes over.
    expect(block).toContain('alwaysOnBrokenRef');
  });

  it('auto-starts the held capture when the mic was granted at the door', () => {
    const start = chat.indexOf('// ---- J-101: iPhone listens WITHOUT a tap');
    const end = chat.indexOf("if (micPath !== 'speech-recognition') return;");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const block = chat.slice(start, end);
    expect(block).toContain('alwaysOnSupported()');
    expect(block).toContain('micPreflightGrantedThisSession()');
    expect(block).toContain('startAlwaysOn(true)');
  });

  it('paints provisional words in the existing live slot, and retires them', () => {
    const start = chat.indexOf('onPartial: (partial) =>');
    const end = chat.indexOf('onSegment: (segment) => {', start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const block = chat.slice(start, end);
    expect(block).toContain('transcribeAudio(partial.blob');
    expect(block).toContain('skipNormalize: true');
    expect(block).toContain('partialSttAbortRef');
    expect(chat.split('const partialSttAbortRef').length - 1).toBe(1);
    expect(chat).toContain('iphonePartialSchedule');
    expect(block).toContain('setLiveText(preferSelectedScript(commitHeardCaption(partialVerdict.text), lang))');
    expect(block).toContain("markMicTrace(");
    expect(block).toContain("'partial:spoke'");
    // A late partial may not paint across utterances (J-174 voice-io STT queue).
    expect(block).toContain('partialAllowed');
    expect(block).toContain('requestPartial');
    // J-164: provisional words stay until Whisper returns; retire on reject/empty.
    // J-177: an accepted final keeps the live caption until send() commits.
    const seg = chat.slice(end, chat.indexOf('alwaysOnRef.current = built;', end));
    expect(seg).not.toMatch(/onOwnerSegmentOpen[\s\S]*setLiveText\(''\)/);
    expect(seg).toContain("setLiveText('')");
    expect(seg).toContain('segment:spoke');
    expect(seg).toContain('skipNormalize: isAppleTouchDevice()');
    expect(seg).toContain('transcribeAudio(segment.blob');
    const accept = seg.indexOf('sttRecentRef.current = rememberTranscript');
    const apply = seg.indexOf('applyInterruption(verdict.text, cls, duringCompanion)');
    expect(accept).toBeGreaterThan(-1);
    expect(apply).toBeGreaterThan(accept);
    expect(seg.slice(accept, apply)).not.toContain("setLiveText('')");
  });
});
