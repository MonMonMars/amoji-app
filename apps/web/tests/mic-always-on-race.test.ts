/**
 * J-138 — THE HELD MIC MUST NOT COME BACK FROM THE DEAD.
 *
 * Owner (2026-12-13, iOS 27.2.1): the microphone "stops at random points",
 * very soon after it opens, and sometimes works at all — with no pattern
 * (not "when she talks", not "after a pause", not "after a fixed time").
 *
 * A random early stop is not a timer. It is two operations interleaving:
 *
 *   1. `start()` is waiting on `getUserMedia` (200 ms–2 s on iOS: the
 *      permission sheet, the route settling, and the tuned→plain retry after
 *      an `OverconstrainedError` each add a wait).
 *   2. Something ends the session in that window — a tap-off, the model-wait
 *      giving up, `endVoiceMode()` from a page-hide, or a newer start.
 *
 * The old engine had no session identity: `stop()` cleared what existed and
 * emitted `off`, then the pending `getUserMedia` resolved and the continuation
 * ARMED the capture anyway — with no owner left to ever stop it. The owner's
 * report is exactly that shape: the orb lights by itself, the device stays
 * held (so every later capture is `busy`), and only a reload clears it.
 *
 * These tests interleave the two operations. They are deliberately about
 * OBSERVED behaviour (phases, tracks, segments, `onClosed`), never about how
 * the fix is written.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { createAlwaysOnCapture } from '../lib/mic-always-on';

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

function makeTrack(label = 'iPhone咪高風') {
  const handlers = new Map<string, Set<() => void>>();
  const track = {
    label,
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
  const fire = (type: string) => {
    for (const cb of [...(handlers.get(type) ?? [])]) cb();
  };
  return { track, fire };
}

function makeStream(track: ReturnType<typeof makeTrack>['track']) {
  return {
    getTracks: () => [track],
    getAudioTracks: () => [track],
  } as unknown as MediaStream;
}

interface Harness {
  engine: ReturnType<typeof createAlwaysOnCapture>;
  phases: Array<{ phase: string; note?: string }>;
  segments: Array<{ ms: number; cause: string }>;
  closed: string[];
  ticks: Array<() => void>;
  run(frames: number): void;
  setLevel(level: number): void;
  /** The grant the Nth `getUserMedia` call will answer with, when told to. */
  grant(index: number): { resolve: () => void; reject: (name: string) => void; track: ReturnType<typeof makeTrack>['track'] };
  status(index: number): 'live' | 'ended';
}

function harness(): Harness {
  const ticks: Array<() => void> = [];
  const phases: Array<{ phase: string; note?: string }> = [];
  const segments: Array<{ ms: number; cause: string }> = [];
  const closed: string[] = [];
  let level = 0.0005;
  let now = 0;

  const grants: Array<{
    resolve: () => void;
    reject: (name: string) => void;
    track: ReturnType<typeof makeTrack>['track'];
  }> = [];

  vi.stubGlobal('MediaRecorder', FakeRecorder);
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn() } });

  const engine = createAlwaysOnCapture({
    getStream: () => new Promise<MediaStream>((resolve, reject) => {
      const entry = makeTrack();
      grants.push({
        resolve: () => resolve(makeStream(entry.track)),
        reject: (name) => reject(Object.assign(new Error(name), { name })),
        track: entry.track,
      });
    }),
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
    onPhase: (phase, note) => phases.push({ phase, note }),
    onSegment: (s) => segments.push({ ms: s.ms, cause: s.cause }),
    onClosed: (cause: string) => closed.push(cause),
    now: () => now,
    setIntervalFn: (fn) => { ticks.push(fn); return ticks.length; },
    clearIntervalFn: () => { ticks.length = 0; },
    frameMs: 100,
  });

  const grant = (index: number) => {
    const entry = grants[index];
    if (!entry) throw new Error(`no capture #${index} was requested (have ${grants.length})`);
    return entry;
  };

  return {
    engine,
    phases,
    segments,
    closed,
    ticks,
    run: (frames: number, ms = 100) => {
      for (let i = 0; i < frames; i += 1) {
        now += ms;
        for (const tick of [...ticks]) tick();
      }
    },
    setLevel: (next: number) => { level = next; },
    grant,
    status: (index: number) => (grants[index]?.track.readyState === 'ended' ? 'ended' : 'live'),
  };
}

describe('J-138 stop() while getUserMedia is in flight', () => {
  beforeEach(() => { vi.unstubAllGlobals(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('never arms the capture that was turned off, and stops the late grant', async () => {
    const h = harness();
    const start = h.engine.start(); // getUserMedia is pending
    expect(h.engine.phase()).toBe('opening');

    // The owner turns it off (or `endVoiceMode()` runs) BEFORE the grant lands.
    h.engine.stop();
    expect(h.engine.phase()).toBe('off');

    const grant = h.grant(0);
    grant.resolve(); // the phone finally answers
    const ok = await start;

    // THE LOSING SIDE MUST NOT WIN: no armed phase, no live capture.
    expect(ok).toBe(false);
    expect(h.phases.map((p) => p.phase)).not.toContain('armed');
    expect(h.engine.phase()).toBe('off');
    // The grant nobody asked for is given back to the device.
    expect(grant.track.stop).toHaveBeenCalled();
    // ... and the session it belonged to is reported closed exactly once.
    expect(h.closed).toEqual(['stop']);

    // Nothing may record from it either: ticks are dead.
    h.setLevel(0.3);
    h.run(10);
    expect(h.segments).toEqual([]);
  });

  it('a newer start supersedes an older one: only the newer grant is live', async () => {
    const h = harness();
    const first = h.engine.start(); // grant #1 pending
    h.engine.stop();
    const second = h.engine.start(); // grant #2 pending

    const firstGrant = h.grant(0);
    firstGrant.resolve(); // the FIRST (cancelled) request answers late
    await first;

    const secondGrant = h.grant(1);
    secondGrant.resolve();
    expect(await second).toBe(true);

    expect(firstGrant.track.stop).toHaveBeenCalled();
    expect(secondGrant.track.stop).not.toHaveBeenCalled();
    expect(h.engine.phase()).toBe('armed');
    // Exactly one live session was announced, and the cancelled one closed.
    expect(h.phases.filter((p) => p.phase === 'armed')).toHaveLength(1);
    expect(h.closed).toEqual(['stop']);
  });
});

describe('J-138 the room gives the device back', () => {
  const chat = readFileSync(join(__dirname, '..', 'components/ChatPanel.tsx'), 'utf8');
  const between = (from: string, to: string) => {
    const start = chat.indexOf(from);
    const end = chat.indexOf(to, start + 1);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    return chat.slice(start, end);
  };

  it('the failed branch decides by the one table, and a restart tears nothing down by hand', () => {
    const engineOptions = between('let engine: AlwaysOnCapture | null = null;', 'onSpeechStart:');
    // ONE teardown: whatever ended the session, the lease and the handle go back.
    expect(engineOptions).toContain('onClosed:');
    expect(engineOptions).toContain('lease.release()');
    expect(engineOptions).toContain('alwaysOnLeaseRef.current = lease');

    const failed = between("} else if (phase === 'failed') {", 'onRoute: (label) =>');
    // J-101's first answer — latch off for the load on the first `track-ended`
    // — is gone: the policy is the recovery table.
    expect(failed).toContain('decideCaptureRecovery(');
    const restart = failed.slice(
      failed.indexOf("decision.action === 'restart'"),
      failed.indexOf('// Nothing a retry can cure'),
    );
    // The session closure is the only owner of the device; a restart must not
    // stop or release behind its back while it is still closing.
    expect(restart).not.toContain('alwaysOnRef.current = null');
    expect(restart).not.toContain('lease.release()');
    expect(restart).not.toContain('dropHeldCapture()');
    // The exhausted path DOES give the device back before turning the orb off.
    expect(failed.slice(failed.indexOf('// Nothing a retry can cure'))).toContain('dropHeldCapture()');
  });

  it('one starter: a second start cannot retire the one already in flight', () => {
    const body = between('const startAlwaysOn = async', 'const stopAlwaysOn');
    const oneOwner = body.indexOf('if (alwaysOnRef.current) return true;');
    const lease = body.indexOf("tryBeginCapture('recorder', 'chat-always-on')");
    const retire = body.indexOf('++alwaysOnGenRef.current');
    expect(oneOwner).toBeGreaterThan(-1);
    // The lease is taken BEFORE the generation is bumped, so a start that
    // cannot own the device can never cancel the one that does.
    expect(lease).toBeGreaterThan(-1);
    expect(retire).toBeGreaterThan(lease);
  });

  it('a tap clears the track-ended suspension and the restart budget', () => {
    const body = between('const mic = () => {', '// ONE decision table for every path');
    expect(body).toContain('alwaysOnBrokenRef.current = false');
    expect(body).toContain('alwaysOnLossesRef.current = 0');
    // ... and a tap while the model is still loading does not cancel the start.
    expect(body).toContain('always-on:preparing');
    const preparing = body.slice(body.indexOf('always-on:preparing'));
    expect(preparing.slice(0, preparing.indexOf('return;'))).not.toContain('stopAlwaysOn()');
  });
});

describe('J-138 the session owns its own ending', () => {
  beforeEach(() => { vi.unstubAllGlobals(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('a track that ends closes the session: tracks stopped, one onClosed', async () => {
    const h = harness();
    const start = h.engine.start();
    const grant = h.grant(0);
    grant.resolve();
    expect(await start).toBe(true);

    grant.track.readyState = 'ended';
    h.run(1); // the per-tick check, no event relied on

    expect(h.phases).toContainEqual({ phase: 'failed', note: 'track-ended' });
    expect(grant.track.stop).toHaveBeenCalled();
    expect(h.closed).toEqual(['track-ended']);
    // The engine keeps the named failure; it is no longer ARMED.
    expect(h.engine.phase()).toBe('failed');
    expect(h.engine.isOn()).toBe(false);

    // Ticks are dead, so a dead track can never open another segment.
    h.setLevel(0.3);
    h.run(10);
    expect(h.segments).toEqual([]);
  });

  it('a failed start still reports closed, so no capture lease is left behind', async () => {
    const h = harness();
    const start = h.engine.start();
    h.grant(0).reject('NotAllowedError');
    expect(await start).toBe(false);
    expect(h.closed).toEqual(['failed']);
    expect(h.engine.phase()).toBe('failed');
  });

  it('stop() twice closes once — release is not a loop', async () => {
    const h = harness();
    const start = h.engine.start();
    const grant = h.grant(0);
    grant.resolve();
    await start;

    h.engine.stop();
    h.engine.stop();
    expect(h.closed).toEqual(['stop']);
    expect(grant.track.stop).toHaveBeenCalledTimes(1);
  });
});
