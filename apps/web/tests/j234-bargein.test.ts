/**
 * J-234 — full-duplex barge-in (owner Pixel, 2026-12-30, verbatim):
 *
 *   "and once it talks, I cannot stop her talking even I said anything, may be
 *    mic disable or something. as I said, normally I can stop her when I talk,
 *    and she will continue her words or reply for my new topic. you can learn
 *    the process from CHAT GPT or GROK CHAT. etc."
 *
 * ROOT CAUSE PINNED HERE
 * ----------------------
 * J-228 re-armed the 350 ms echo guard on every TTS audio start (one per
 * sentence). The guard latched `min(frames)` as her echo, and J-231's bar was
 * `1.9x` that latch. If the owner was already talking, EVERY guard frame was
 * his voice, so the latch became his voice and the bar became 1.9x his own
 * voice — a normal-to-loud interruption could never clear it. While he kept
 * talking, J-231's release (`raw < base` for 700 ms) could never fire either.
 * The mic was capturing but mathematically deaf until she finished.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_BARGE_BAR,
  createBargeGate,
  bargeThreshold,
  stepBargeGate,
  ECHO_SILENCE_RELEASE_MS,
} from '../lib/barge-gate';
import { createAlwaysOnCapture } from '../lib/mic-always-on';
import { VAD_FLOOR_MIN } from '../lib/voice-activity';

const PANEL = readFileSync(join(__dirname, '../components/ChatPanel.tsx'), 'utf8');
const ENGINE = readFileSync(join(__dirname, '../lib/mic-always-on.ts'), 'utf8');

function levelHarness(opts: { speaking: () => boolean; audioSeq?: () => number; onBargeIn?: () => void; onSpeechStart?: (info: { duringCompanion: boolean }) => void }) {
  const ticks: Array<() => void> = [];
  let level = 0.0005;
  let now = 0;
  const track = { label: 'iPhone咪高風', readyState: 'live', stop: vi.fn() };
  const getUserMedia = vi.fn(async () => ({
    getTracks: () => [track],
    getAudioTracks: () => [track],
  }));
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  const starts: Array<{ duringCompanion: boolean }> = [];
  const engine = createAlwaysOnCapture({
    getStream: async () => getUserMedia() as unknown as MediaStream,
    readLevel: () => level,
    createRecordTap: async () => ({
      stream: null as unknown as MediaStream,
      backend: () => 'script' as const,
      phase: () => 'live' as const,
      gain: () => 1,
      setGainFromPeak: () => 1,
      clearPcm: () => {},
      pcmFrames: () => 128,
      peekWav: () => null,
      takeWav: () => null,
      disconnect: () => {},
    }),
    isCompanionSpeaking: opts.speaking,
    companionAudioSeq: opts.audioSeq,
    onBargeIn: opts.onBargeIn,
    onSpeechStart: (info) => {
      starts.push(info);
      opts.onSpeechStart?.(info);
    },
    onSegment: () => undefined,
    now: () => now,
    setIntervalFn: (fn) => { ticks.push(fn); return ticks.length; },
    clearIntervalFn: () => { ticks.length = 0; },
    frameMs: 100,
  });
  const run = (frames: number) => {
    for (let i = 0; i < frames; i += 1) {
      now += 100;
      for (const tick of [...ticks]) tick();
    }
  };
  return { engine, starts, run, setLevel: (n: number) => { level = n; } };
}

describe('J-234 barge gate (pure model)', () => {
  it('caps the barge bar at a normal speaking level however loud her bleed latch was', () => {
    const base = 0.0132;
    expect(bargeThreshold(base, 0.05)).toBeCloseTo(0.05 * 1.35, 6);
    // A guard poisoned by the owner's own voice (0.08..0.5) cannot exceed 0.07.
    expect(bargeThreshold(base, 0.08)).toBeCloseTo(MAX_BARGE_BAR, 6);
    expect(bargeThreshold(base, 0.5)).toBeCloseTo(MAX_BARGE_BAR, 6);
    expect(MAX_BARGE_BAR).toBeLessThan(0.08); // normal speech clears it
    expect(bargeThreshold(base, 0)).toBe(base);
  });

  it('measures her bleed only from audible guard frames (silent TTS fetch does not set near-zero or poison)', () => {
    const base = 0.0132;
    let state = createBargeGate();
    // Silent fetch gap: room tone below base must NOT become a "bleed" latch.
    for (let i = 0; i < 4; i += 1) {
      state = stepBargeGate(state, { speaking: true, inGuard: true, raw: 0.0005, baseBar: base }).state;
    }
    expect(state.bleed).toBe(0);
    // Real audio starts, bleed 0.05 arrives.
    for (let i = 0; i < 4; i += 1) {
      state = stepBargeGate(state, { speaking: true, inGuard: true, raw: 0.05, baseBar: base }).state;
    }
    expect(state.bleed).toBeCloseTo(0.05, 6);
  });

  it('releases the latched bleed after 700 ms of room tone while speaking (J-231 preserved)', () => {
    const base = 0.0132;
    let state = createBargeGate();
    state = stepBargeGate(state, { speaking: true, inGuard: true, raw: 0.05, baseBar: base }).state;
    for (let i = 0; i < 6; i += 1) {
      state = stepBargeGate(state, { speaking: true, inGuard: false, raw: 0.0005, baseBar: base }).state;
    }
    expect(state.bleed).toBeCloseTo(0.05, 6);
    for (let i = 0; i < 2; i += 1) {
      state = stepBargeGate(state, { speaking: true, inGuard: false, raw: 0.0005, baseBar: base }).state;
    }
    expect(ECHO_SILENCE_RELEASE_MS).toBe(700);
    expect(state.bleed).toBe(0);
  });
});

describe('J-234 full-duplex barge-in while she speaks', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('owner voice above her 0.05 bleed (0.08) triggers barge-in and opens his segment', async () => {
    let speaking = false;
    let seq = 0;
    const barges: number[] = [];
    const h = levelHarness({ speaking: () => speaking, audioSeq: () => seq, onBargeIn: () => barges.push(1) });
    await h.engine.start();

    speaking = true;
    seq += 1;
    h.setLevel(0.05); // her measured speaker bleed
    h.run(4); // guard beat
    expect(h.starts).toHaveLength(0);
    expect(barges).toHaveLength(0);

    // Before J-234: bar = 0.05 * 1.9 = 0.095 -> 0.08 was rejected forever.
    h.setLevel(0.08); // owner speaks — clearly above her bleed
    h.run(4);
    expect(barges).toHaveLength(1);
    expect(h.starts).toHaveLength(1);
    expect(h.starts[0]!.duringCompanion).toBe(true);
  });

  it('a sentence-boundary guard that sampled his voice cannot set the bar against him (J-228 regression seam)', async () => {
    let speaking = false;
    let seq = 0;
    const barges: number[] = [];
    const h = levelHarness({ speaking: () => speaking, audioSeq: () => seq, onBargeIn: () => barges.push(1) });
    await h.engine.start();

    speaking = true;
    seq += 1;
    // He is already talking when her next sentence's audio starts: the whole
    // 350 ms guard is his voice at 0.08 (before J-234: echo=0.08, bar=0.152).
    h.setLevel(0.08);
    h.run(4);
    expect(barges).toHaveLength(0); // guard beat stays silent
    // He keeps talking at his normal loudness — must interrupt her, not be
    // measured against 1.9x himself.
    h.run(4);
    expect(barges).toHaveLength(1);
    expect(h.starts).toHaveLength(1);
    expect(h.starts[0]!.duringCompanion).toBe(true);
  });

  it('her own steady speaker bleed alone NEVER self-interrupts', async () => {
    let speaking = false;
    let seq = 0;
    const barges: number[] = [];
    const h = levelHarness({ speaking: () => speaking, audioSeq: () => seq, onBargeIn: () => barges.push(1) });
    await h.engine.start();

    speaking = true;
    seq += 1;
    h.setLevel(0.05);
    h.run(50); // 5 seconds of continuous bleed
    expect(barges).toHaveLength(0);
    expect(h.starts).toHaveLength(0);

    // Her bleed staying within the normal variation band also stays under bar.
    h.setLevel(0.06);
    h.run(30);
    expect(barges).toHaveLength(0);
    expect(h.starts).toHaveLength(0);
  });

  it('her real TTS audio starting late is guarded on the real start, and does not self-barge on echo (J-228)', async () => {
    let speaking = false;
    let seq = 0;
    const barges: number[] = [];
    const h = levelHarness({ speaking: () => speaking, audioSeq: () => seq, onBargeIn: () => barges.push(1) });
    await h.engine.start();

    speaking = true; // reply committed, TTS still fetching
    h.setLevel(0.0005);
    h.run(6);
    // Real audio starts: re-arm the guard, measure bleed 0.05.
    seq += 1;
    h.setLevel(0.05);
    h.run(4);
    h.run(10);
    expect(barges).toHaveLength(0);
    expect(h.starts).toHaveLength(0);
  });

  it('after a barge-in her speech is cut, the mic stays live, and the next utterance opens', async () => {
    let speaking = false;
    let seq = 0;
    const barges: number[] = [];
    const h = levelHarness({
      speaking: () => speaking,
      audioSeq: () => seq,
      onBargeIn: () => {
        barges.push(1);
        // ChatPanel.onBargeIn hard-stops her TTS here (stopSpeakingForInterrupt).
        speaking = false;
      },
    });
    await h.engine.start();

    speaking = true;
    seq += 1;
    h.setLevel(0.05);
    h.run(4);
    h.setLevel(0.08);
    h.run(4);
    expect(barges).toHaveLength(1);
    expect(h.starts).toHaveLength(1);
    expect(h.engine.phase()).toBe('armed');
    expect(h.engine.isOn()).toBe(true);

    // He finishes the interruption (segment closes on quiet) and speaks again.
    h.setLevel(0.0005);
    h.run(16);
    expect(h.engine.phase()).toBe('armed');
    h.setLevel(0.06);
    h.run(4);
    expect(h.starts).toHaveLength(2);
    expect(h.engine.phase()).toBe('armed');
  });
});

describe('J-234 wiring contracts', () => {
  it('always-on uses the one barge gate, not the old sticky echo-bars-against-himself threshold', () => {
    expect(ENGINE).toContain("from './barge-gate'");
    expect(ENGINE).toContain('stepBargeGate');
    expect(ENGINE).not.toContain('echoThreshold(');
    expect(ENGINE).not.toContain('silentWhileSpeakingMs = 0;');
    // Attribution evidence still records the conservative bar.
    expect(ENGINE).toContain('segBarAtStart = gate.attributionThreshold');
  });

  it('barge-in hard-stops her speech (cut, not duck) and resets no capture', () => {
    const barge = PANEL.slice(PANEL.indexOf('onBargeIn: () => {'), PANEL.indexOf('onPhase: (phase, note)'));
    expect(barge).toContain('preserveCutNow()');
    expect(barge).toContain('stopSpeakingForInterrupt()');
    expect(barge).not.toContain('pauseSpeechForOverlay()');
    expect(barge).not.toContain('stopCapture');
    expect(barge).not.toContain('alwaysOnRef.current.stop');
  });

  it('a short backchannel while she talks continues her remaining words instead of only deferring', () => {
    const apply = PANEL.slice(PANEL.indexOf('const applyInterruption ='), PANEL.indexOf('const resumeInterrupted ='));
    const backchannel = apply.slice(
      apply.indexOf("route === 'barge-continue-keep-words'"),
      apply.indexOf("// interrupt-switch"),
    );
    expect(backchannel).toContain('stopSpeakingForInterrupt()');
    expect(backchannel).toContain('takeInterruptedTurn({ characterId, target: \'answer\' })');
    expect(backchannel).toContain('speakAnswerResume(turn, false)');
    // Still falls back to the continue-later line when nothing was cut.
    expect(backchannel).toContain('continueLaterLine(lang)');
  });

  it('VAD floor stays frozen while she speaks (J-228 preserved)', () => {
    expect(ENGINE).toContain('freezeFloor: speaking || inGuard');
    expect(VAD_FLOOR_MIN).toBeGreaterThan(0);
  });
});
