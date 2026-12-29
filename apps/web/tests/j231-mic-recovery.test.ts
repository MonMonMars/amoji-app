import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createAlwaysOnCapture } from '../lib/mic-always-on';
import { VAD_END_MS, VAD_FLOOR_MIN } from '../lib/voice-activity';
import { captureLossCause, decideCaptureRecovery, MAX_CAPTURE_RESTARTS } from '../lib/mic-capture-recovery';

const engineSrc = readFileSync(resolve(__dirname, '../lib/mic-always-on.ts'), 'utf8');

/** Level-based harness (readLevel) — the same shape as tests/j228-stall-and-latency. */
function levelHarness(opts: { speaking: () => boolean; audioSeq?: () => number }) {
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
    onSpeechStart: (info) => starts.push(info),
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

describe('J-231 — the mic must not go deaf after a few turns', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('releases a latched echo level when speaking stays true but her audio is silent', async () => {
    // The guard beat catches HIS voice (or a silent TTS start): echoLevel = 0.05,
    // so the bar becomes 0.095 while `speaking` remains true for the reply.
    let speaking = false;
    let seq = 0;
    const h = levelHarness({ speaking: () => speaking, audioSeq: () => seq });
    await h.engine.start();

    speaking = true;
    seq += 1;
    h.setLevel(0.05);
    h.run(4); // 400 ms guard beat: measured as "her echo"
    expect(h.starts).toHaveLength(0);

    // Her audio never actually arrives; only room tone is under the mic.
    h.setLevel(0.0005);
    h.run(4);
    expect(h.starts).toHaveLength(0);
    h.run(4); // >= 700 ms of room tone while speaking
    h.setLevel(0.04); // normal conversational voice
    h.run(4);
    expect(h.starts, 'mic stayed deaf behind a stale echo bar').toHaveLength(1);
    expect(h.starts[0]!.duringCompanion).toBe(true);
  });

  it('keeps the echo bar while her real speaker bleed continues (no self-barge)', async () => {
    let speaking = false;
    let seq = 0;
    const h = levelHarness({ speaking: () => speaking, audioSeq: () => seq });
    await h.engine.start();

    speaking = true;
    seq += 1;
    h.setLevel(0.05);
    h.run(4); // guard beat: echoLevel = 0.05 -> bar 0.095
    h.setLevel(0.03); // her sustained speaker bleed, above base 0.006
    h.run(12);
    expect(h.starts).toHaveLength(0);
    h.setLevel(0.04); // his voice is below the echo bar
    h.run(4);
    expect(h.starts).toHaveLength(0);
  });

  it('does not freeze the floor while a stale speaking flag is held', async () => {
    // Even if `speaking` never clears, real speech at a normal level must open.
    let speaking = false;
    const h = levelHarness({ speaking: () => speaking });
    await h.engine.start();
    speaking = true;
    h.setLevel(0.0005);
    h.run(12);
    h.setLevel(0.04);
    h.run(4);
    expect(h.starts).toHaveLength(1);
  });
});

/** Real-analyser harness with a controllable fake AudioContext and track. */
function graphHarness(create: typeof createAlwaysOnCapture) {
  const state = { ctxState: 'running' as 'running' | 'interrupted', resumeWorks: true };
  let lastCtx: { state: string; resume: () => Promise<void> } | null = null;
  class FakeAnalyser {
    fftSize = 1024;
    getFloatTimeDomainData(buf: Float32Array) { buf.fill(0.01); }
  }
  class FakeAudioContext {
    get state() { return state.ctxState; }
    destination = {};
    constructor(_opts?: unknown) {
      lastCtx = this as unknown as { state: string; resume: () => Promise<void> };
    }
    createGain() { return { gain: { value: 0 }, connect: () => undefined }; }
    createMediaStreamSource() { return { connect: () => undefined, disconnect: () => undefined }; }
    createAnalyser() { return new FakeAnalyser(); }
    resume() {
      if (state.resumeWorks) state.ctxState = 'running';
      return Promise.resolve();
    }
  }
  vi.stubGlobal('window', { AudioContext: FakeAudioContext });

  const ticks: Array<() => void> = [];
  let now = 0;
  const track = { label: 'iPhone咪高風', readyState: 'live' as string, muted: false, stop: vi.fn() };
  const stream = {
    getTracks: () => [track],
    getAudioTracks: () => [track],
  } as unknown as MediaStream;
  const phases: Array<{ phase: string; note?: string }> = [];
  const closed: string[] = [];
  const engine = create({
    getStream: async () => stream,
    createRecordTap: async () => ({
      stream,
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
    onPhase: (phase, note) => phases.push({ phase, note }),
    onSegment: () => undefined,
    onClosed: (cause: string) => closed.push(cause),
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
  return { engine, phases, closed, run, state, track, getCtx: () => lastCtx };
}

describe('J-231 — mid-session graph / track liveness', () => {
  beforeEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

  async function armed() {
    const { createAlwaysOnCapture: fresh } = await import('../lib/mic-always-on');
    const h = graphHarness(fresh);
    expect(await h.engine.start()).toBe(true);
    expect(h.getCtx()).not.toBeNull();
    return h;
  }

  it('resumes an interrupted shared AudioContext instead of staying deaf', async () => {
    const h = await armed();
    h.state.ctxState = 'interrupted';
    h.state.resumeWorks = true;
    h.run(3);
    expect(h.engine.phase()).toBe('armed');
    expect(h.state.ctxState).toBe('running');
    expect(h.phases.some((p) => p.phase === 'failed')).toBe(false);
  });

  it('fails honestly with analyser-suspended when the graph cannot resume', async () => {
    const h = await armed();
    h.state.ctxState = 'interrupted';
    h.state.resumeWorks = false;
    h.run(10);
    expect(h.phases).toContainEqual({ phase: 'failed', note: 'analyser-suspended' });
    expect(h.engine.isOn()).toBe(false);
    expect(h.closed).toEqual(['failed']);
    expect(h.track.stop).toHaveBeenCalled();
  });

  it('fails honestly with track-muted when the track is muted mid-session', async () => {
    const h = await armed();
    h.track.muted = true;
    h.run(10);
    expect(h.phases).toContainEqual({ phase: 'failed', note: 'track-muted' });
    expect(h.closed).toEqual(['failed']);
    expect(h.track.stop).toHaveBeenCalled();
  });

  it('one-frame mute / interruption glitch neither fails nor stops capture', async () => {
    const h = await armed();
    h.track.muted = true;
    h.run(3);
    h.track.muted = false;
    h.state.ctxState = 'interrupted';
    h.state.resumeWorks = true;
    h.run(3);
    expect(h.engine.phase()).toBe('armed');
    expect(h.phases.some((p) => p.phase === 'failed')).toBe(false);
  });

  it('recovery policy restarts armed sessions that lost graph/track, bounded', () => {
    expect(captureLossCause('analyser-suspended')).toBe('graph-interrupted');
    expect(captureLossCause('track-muted')).toBe('track-muted');
    for (const note of ['analyser-suspended', 'track-muted']) {
      expect(decideCaptureRecovery({ note, restartsSoFar: 0 }).action).toBe('restart');
      expect(decideCaptureRecovery({ note, restartsSoFar: MAX_CAPTURE_RESTARTS }).action).toBe('fallback');
    }
    // Start-time suspended graph still needs a gesture: never a retry loop.
    expect(decideCaptureRecovery({ note: 'graph-suspended', restartsSoFar: 0 }).action).toBe('fallback');
  });

  it('wires the liveness model into the engine source', () => {
    expect(engineSrc).toContain('analyser.running()');
    expect(engineSrc).toContain("emitPhase('failed', 'analyser-suspended')");
    expect(engineSrc).toContain('liveTrack.muted');
    expect(engineSrc).toContain("emitPhase('failed', 'track-muted')");
    expect(engineSrc).toContain('ECHO_SILENCE_RELEASE_MS');
    expect(VAD_FLOOR_MIN).toBeGreaterThan(0);
    expect(VAD_END_MS).toBeGreaterThan(0);
  });
});