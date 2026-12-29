/**
 * J-138 — THE IPHONE MICROPHONE THAT STOPS, AND THEN CANNOT COME BACK.
 *
 * Owner (2026-12-13):
 *   「the mic in PC works perfectly as usual. but the mic in iphone still not
 *     stable, sometimes can work, but most of the time not working, and it
 *     stoppes very soon even it works」
 *
 * This is a REPEAT report (J-008, J-101, J-102's open note). The diagnostic
 * split is deliberate and is what these contracts encode:
 *
 *   A. "stops very soon" — a held capture that ENDS is treated as a verdict
 *      about the microphone, and nothing re-opens it for the same session.
 *   B. "most of the time not working" — the teardown paths stopped the engine
 *      but kept the ONE capture lease (`lib/voice-session.ts`), so every later
 *      attempt was refused `busy` for the rest of the mount.
 *   C. the level graph was a FRESH `AudioContext` created in a promise
 *      continuation. `lib/mic-session.ts` already documents why that is fatal
 *      on iOS ("a context created in a promise continuation is `suspended`, and
 *      a suspended graph returns silence"). A suspended graph reads 0 for ever:
 *      the orb is lit, the VAD never opens a segment, and no error is raised.
 *
 * Source contracts are used for the parts that only run inside the chat
 * component (there is no iPhone in CI — the repo's own `ios-audio-wiring`
 * precedent), and behaviour is tested on the engine itself.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { createAlwaysOnCapture } from '../lib/mic-always-on';
import { decideCaptureRecovery, MAX_CAPTURE_RESTARTS } from '../lib/mic-capture-recovery';
import { VAD_END_MS } from '../lib/voice-activity';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');

const chat = read('components/ChatPanel.tsx');
const engineSrc = read('lib/mic-always-on.ts');

/** The source between two unique markers (throws when a marker moved). */
function block(src: string, startMarker: string, endMarker: string): string {
  const start = src.indexOf(startMarker);
  expect(start, `missing start marker: ${startMarker}`).toBeGreaterThan(-1);
  const end = src.indexOf(endMarker, start);
  expect(end, `missing end marker: ${endMarker}`).toBeGreaterThan(start);
  return src.slice(start, end);
}

describe('J-138 A/B — the held capture always hands the ONE capture slot back', () => {
  it('endVoiceMode releases the lease through one named helper', () => {
    const endVoice = block(chat, 'const endVoiceMode =', 'const beginVoiceMode');
    // J-138: a teardown that stops the engine but keeps the lease makes every
    // later capture impossible (`voice-session` refuses it as `busy`).
    expect(endVoice).toContain('dropHeldCapture()');
    expect(endVoice).not.toMatch(/alwaysOnRef\.current\.stop\(\)/);
  });

  it('the failed / track-ended handler releases the lease before deciding anything', () => {
    const phases = block(chat, 'onPhase: (phase, note) =>', 'onRoute: (label) =>');
    expect(phases).toContain('dropHeldCapture()');
    // The old handler nulled the engine ref and left the lease held.
    expect(phases).not.toContain('alwaysOnBrokenRef.current = true;\n            alwaysOnRef.current = null;');
  });

  it('a stopped capture is RESTARTED for the same session, not latched off once', () => {
    const phases = block(chat, 'onPhase: (phase, note) =>', 'onRoute: (label) =>');
    expect(phases).toContain('decideCaptureRecovery(');
    expect(phases).toContain('alwaysOnLossesRef');
    // Bounded: the decision, not an unbounded retry loop.
    expect(phases).toContain("decision.action === 'restart'");
  });

  it('when restarting is exhausted, the orb is turned OFF (never a lit, deaf orb)', () => {
    const phases = block(chat, 'onPhase: (phase, note) =>', 'onRoute: (label) =>');
    // J-101 shipped the auto path leaving `micState` at `armed` after a
    // `track-ended`: the button glowed over a capture that could not hear.
    const fallback = phases.slice(phases.indexOf("decision.action === 'restart'"));
    expect(fallback).toContain("dispatchMic({ type: 'turn-off' })");
    expect(fallback).toContain('alwaysOnBrokenRef.current = true');
  });
});

describe('J-138 C — the always-on level graph can measure on a phone', () => {
  it('uses the shared, gesture-primed AudioContext, never a fresh one', () => {
    expect(engineSrc).toContain('createDefaultAudioContext');
    // The old code did `new Ctor()` inside an async continuation.
    expect(engineSrc).not.toMatch(/new Ctor\(\)/);
  });

  it('resumes a suspended graph — a suspended graph returns silence', () => {
    expect(engineSrc).toMatch(/String\(ctx\.state\) !== 'running'/);
    expect(engineSrc).toMatch(/\.resume\(\)/);
  });

  it('reports a graph that never becomes measurable instead of sitting armed and deaf', () => {
    expect(engineSrc).toContain('graph-suspended');
  });
});

/* ------------------------------------------------------------------ *
 * Behaviour: many consecutive utterances, one capture, no fresh tap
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

function harness() {
  const ticks: Array<() => void> = [];
  let level = 0.0005;
  let now = 0;
  const track = {
    label: 'iPhone咪高風',
    readyState: 'live' as string,
    stop: vi.fn(),
  };
  const getUserMedia = vi.fn(async () => ({
    getTracks: () => [track],
    getAudioTracks: () => [track],
  }));
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });

  const segments: Array<{ ms: number; cause: string }> = [];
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
      peekWav: () => null,
      takeWav: () => ({
        blob: new Blob([new Uint8Array([1])], { type: 'audio/wav' }),
        peak: 0.4,
        rms: 0.1,
        frames: 128,
        sampleRate: 48_000,
        gain: 1,
      }),
      disconnect: () => {},
    }),
    onSegment: (s) => segments.push({ ms: s.ms, cause: s.cause }),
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

  return {
    engine,
    getUserMedia,
    segments,
    run,
    speak: () => { level = 0.3; },
    quiet: () => { level = 0.0005; },
  };
}

describe('J-138 — one held stream survives many consecutive utterances', () => {
  beforeEach(() => { vi.unstubAllGlobals(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('opens ONE stream and transcribes eight utterances in a row', async () => {
    const h = harness();
    expect(await h.engine.start()).toBe(true);
    h.run(4);

    for (let turn = 1; turn <= 8; turn += 1) {
      h.speak();
      h.run(4);
      expect(h.engine.inSpeech(), `turn ${turn} never opened`).toBe(true);
      h.quiet();
      // J-173: VAD_END_MS from mic-utterance (1.8 s) — quiet frames must not close early.
      h.run(Math.ceil(VAD_END_MS / 100) + 2);
      expect(h.engine.inSpeech(), `turn ${turn} never closed`).toBe(false);
    }

    // Eight utterances, ONE capture, and no tap between them.
    expect(h.segments).toHaveLength(8);
    expect(h.getUserMedia).toHaveBeenCalledTimes(1);
    expect(h.engine.phase()).toBe('armed');
  });
});

/* ------------------------------------------------------------------ *
 * The table that decides what a dead session means
 * ------------------------------------------------------------------ */

describe('J-138 — the recovery table', () => {
  it('restarts a platform hiccup with no tap, bounded', () => {
    expect(decideCaptureRecovery({ note: 'track-ended', restartsSoFar: 0 }))
      .toEqual({ action: 'restart', attempt: 1, cause: 'track-ended' });
    expect(decideCaptureRecovery({ note: 'track-ended', restartsSoFar: 1 }))
      .toEqual({ action: 'restart', attempt: 2, cause: 'track-ended' });
    // Budget spent: the orb must not stay lit over a capture that cannot hear.
    expect(decideCaptureRecovery({ note: 'track-ended', restartsSoFar: MAX_CAPTURE_RESTARTS }))
      .toEqual({ action: 'fallback', cause: 'track-ended' });
  });

  it('never restarts what a retry cannot cure', () => {
    // A permission verdict needs the owner, not another attempt.
    expect(decideCaptureRecovery({ note: 'NotAllowedError', restartsSoFar: 0 }))
      .toEqual({ action: 'fallback', cause: 'denied' });
    // No gesture has unlocked a graph: only a press can.
    expect(decideCaptureRecovery({ note: 'graph-suspended', restartsSoFar: 0 }))
      .toEqual({ action: 'fallback', cause: 'graph-suspended' });
    // J-231: an armed session that lost its graph mid-conversation is a
    // platform hiccup and restarts, bounded.
    expect(decideCaptureRecovery({ note: 'analyser-suspended', restartsSoFar: 0 }))
      .toEqual({ action: 'restart', attempt: 1, cause: 'graph-interrupted' });
    // The one capture slot is held by something else.
    expect(decideCaptureRecovery({ note: 'busy', restartsSoFar: 0 }))
      .toEqual({ action: 'fallback', cause: 'busy' });
  });

  it('treats an unknown note as a fallback, and a negative counter as zero', () => {
    expect(decideCaptureRecovery({ note: 'OverconstrainedError', restartsSoFar: 0 }))
      .toEqual({ action: 'fallback', cause: 'other' });
    expect(decideCaptureRecovery({ note: 'track-ended', restartsSoFar: -3 }))
      .toEqual({ action: 'restart', attempt: 1, cause: 'track-ended' });
  });
});

/* ------------------------------------------------------------------ *
 * Behaviour: a graph the platform will not run is reported, never armed
 * ------------------------------------------------------------------ */

describe('J-138 C behaviour — a silent graph is a failure, not a session', () => {
  class FakeAnalyser {
    fftSize = 1024;
    getFloatTimeDomainData(buf: Float32Array) {
      // A real suspended graph delivers zeroes; a fake that delivered signal
      // would hide exactly the bug this suite exists for.
      buf.fill(0);
    }
  }

  function stubGraph(resumeTo: 'suspended' | 'running') {
    class FakeAudioContext {
      state: 'suspended' | 'running' = 'suspended';
      destination = {};
      constructor(_opts?: unknown) { /* the engine passes sink options */ }
      createGain() { return { gain: { value: 0 }, connect: () => undefined }; }
      createMediaStreamSource() { return { connect: () => undefined, disconnect: () => undefined }; }
      createAnalyser() { return new FakeAnalyser(); }
      resume() { this.state = resumeTo; return Promise.resolve(); }
    }
    vi.stubGlobal('window', { AudioContext: FakeAudioContext });
  }

  function captureHarness() {
    const track = { label: 'iPhone咪高風', readyState: 'live' as string, stop: vi.fn() };
    const stream = {
      getTracks: () => [track],
      getAudioTracks: () => [track],
    } as unknown as MediaStream;
    const phases: Array<{ phase: string; note?: string }> = [];
    const closed: string[] = [];
    return {
      track,
      phases,
      closed,
      build: (create: typeof createAlwaysOnCapture) => create({
        getStream: async () => stream,
        // No `readLevel`: this is the real analyser path the phone runs.
        // J-160: inject a live PCM tap — FakeAudioContext has no worklet/ScriptProcessor.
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
        onPhase: (phase, note) => { phases.push({ phase, note }); },
        onSegment: () => undefined,
        onClosed: (cause: string) => { closed.push(cause); },
      }),
    };
  }

  beforeEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

  it('is NOT armed when the shared graph stays suspended — it reports graph-suspended', async () => {
    stubGraph('suspended');
    const { createAlwaysOnCapture: fresh } = await import('../lib/mic-always-on');
    const h = captureHarness();
    const engine = h.build(fresh);

    expect(await engine.start()).toBe(false);
    // A refused start keeps the `failed` phase (the existing contract); what
    // matters is that it is NOT on and nothing is held.
    expect(engine.isOn()).toBe(false);
    expect(engine.phase()).toBe('failed');
    expect(h.phases).toContainEqual({ phase: 'failed', note: 'graph-suspended' });
    expect(h.phases.map((p) => p.phase)).not.toContain('armed');
    // The device is given back, not left held by a session nobody can use.
    expect(h.track.stop).toHaveBeenCalled();
    expect(h.closed).toEqual(['failed']);
  });

  it('is armed on a graph the gesture already unlocked', async () => {
    stubGraph('running');
    const { createAlwaysOnCapture: fresh } = await import('../lib/mic-always-on');
    const h = captureHarness();
    const engine = h.build(fresh);

    expect(await engine.start()).toBe(true);
    expect(engine.phase()).toBe('armed');
    expect(h.track.stop).not.toHaveBeenCalled();
  });
});
