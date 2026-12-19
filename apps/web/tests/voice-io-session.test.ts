/**
 * J-174 — voice I/O session + STT queue.
 */
import { describe, expect, it, vi } from 'vitest';
import { createSttPartialRunner, reduceSttQueue, sttFinalAllowed, sttPartialAllowed } from '../lib/mic-stt-queue';
import { companionOutputActive, createVoiceIoSession } from '../lib/voice-io-session';
import { reduceVoiceOut } from '../lib/voice-out-session';

describe('mic-stt-queue', () => {
  it('invalidates partials after segment-open bumps generation', () => {
    let s = reduceSttQueue(reduceSttQueue(reduceSttQueue({ segmentGen: 0, finalGen: 0, partialInflight: false, segmentOpen: false }, { type: 'segment-open' }), { type: 'segment-open' }), { type: 'segment-open' });
    expect(s.segmentGen).toBe(3);
    expect(s.segmentOpen).toBe(true);
    expect(sttPartialAllowed(s, 2)).toBe(false);
    expect(sttPartialAllowed(s, 3)).toBe(true);
    expect(sttFinalAllowed(s, 3)).toBe(true);
  });

  it('drops a late partial after the segment closes, but still allows the final (J-177)', () => {
    let s = reduceSttQueue(
      { segmentGen: 0, finalGen: 0, partialInflight: false, segmentOpen: false },
      { type: 'segment-open' },
    );
    expect(sttPartialAllowed(s, 1)).toBe(true);
    s = reduceSttQueue(s, { type: 'segment-close' });
    expect(s.segmentOpen).toBe(false);
    expect(s.segmentGen).toBe(1);
    // Late iPhone /stt partial must not repaint 「有没有参照」 after the final.
    expect(sttPartialAllowed(s, 1)).toBe(false);
    // The authoritative final for this same generation may still land.
    expect(sttFinalAllowed(s, 1)).toBe(true);
  });

  it('coalesces partials while one is in flight', async () => {
    const runner = createSttPartialRunner();
    const gen = runner.onSegmentOpen();
    const runs: number[] = [];
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    runner.requestPartial(gen, async () => {
      runs.push(1);
      await gate;
    });
    runner.requestPartial(gen, async () => { runs.push(2); });
    expect(runs).toEqual([1]);
    release();
    await vi.waitFor(() => expect(runs).toEqual([1, 2]));
  });

  it('does not start a partial after segment-close', async () => {
    const runner = createSttPartialRunner();
    const gen = runner.onSegmentOpen();
    runner.onSegmentClose();
    let ran = false;
    runner.requestPartial(gen, async () => { ran = true; });
    await Promise.resolve();
    expect(ran).toBe(false);
    expect(runner.snapshot().segmentOpen).toBe(false);
  });
});

describe('voice-out-session', () => {
  it('freezes barge class through segment open', () => {
    let s = reduceVoiceOut(reduceVoiceOut(
      { segmentClass: 'conversation', segmentDuringCompanion: false, bargeClass: null },
      { type: 'barge-arm', playingClass: 'news' },
    ), {
      type: 'segment-open',
      duringCompanion: true,
      playingClass: 'conversation',
    });
    expect(s.segmentClass).toBe('news');
    expect(s.bargeClass).toBeNull();
  });
});

describe('voice-io-session', () => {
  it('drops stale finals when a new segment opens', () => {
    const io = createVoiceIoSession();
    const g1 = io.onOwnerSegmentOpen({ duringCompanion: false, playingClass: 'conversation' });
    io.onOwnerSegmentClose();
    io.onOwnerSegmentOpen({ duringCompanion: false, playingClass: 'conversation' });
    expect(io.finalAllowed(g1)).toBe(false);
  });

  it('companion output active when any duplex signal is on', () => {
    expect(companionOutputActive({
      speaking: false,
      speechPending: false,
      musicPlaying: false,
      libraryClip: false,
    })).toBe(false);
    expect(companionOutputActive({
      speaking: false,
      speechPending: true,
      musicPlaying: false,
      libraryClip: false,
    })).toBe(true);
  });
});