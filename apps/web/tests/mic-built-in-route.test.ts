/**
 * PREFER THE BUILT-IN INPUT — and degrade cleanly (owner measurement, 2026-12-09).
 *
 * On the owner's iPhone the system default route was a Bluetooth ear ring that
 * delivered silence, while `iPhone咪高風` transcribed him perfectly. iOS hides
 * labels until a grant, so a real turn opens the default, reads the device
 * list, and re-opens pinned to the built-in id when exactly one is identifiable.
 *
 * The conservatism is part of the contract (M-1): ambiguity, a refused
 * `deviceId`, a missing API or a probe must all keep what the browser gave.
 * These tests pin both the pure decision and the call site that executes it,
 * so a future refactor cannot silently drop the preference (M-5).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  isDeviceSelectionRefusal,
  namesInputDevice,
  preferredBuiltInInputId,
  withInputDevice,
  type InputDeviceLike,
} from '../lib/mic-route';
import { startMicCapture } from '../lib/mic-session';
import { resetSharedAudioContextForTests } from '../lib/audio-output';
import { __setCreateGainedRecordTapForTests } from '../lib/mic-capture-gain';
import { __resetVoiceSessionForTests } from '../lib/voice-session';
import { MIC_SILENCE_MS, MIC_SILENT_ROUTE_MS, MIC_TURN_MS } from '../lib/mic-state';
import { livePcmTapStub } from './helpers/live-pcm-tap';

const OWNER_DEVICES: InputDeviceLike[] = [
  { deviceId: 'default', kind: 'audioinput', label: 'Default' },
  { deviceId: 'bt', kind: 'audioinput', label: 'OHR687 Acer Rose Gold Ear Ring' },
  { deviceId: 'builtin', kind: 'audioinput', label: 'iPhone咪高風' },
];

describe('the pure decision', () => {
  it('picks the unique built-in input on the owner\'s device list', () => {
    expect(preferredBuiltInInputId(OWNER_DEVICES)).toBe('builtin');
  });

  it('never picks a pseudo id, even if a label looks built-in', () => {
    expect(preferredBuiltInInputId([{ deviceId: 'default', label: 'Built-in Microphone' }])).toBeNull();
  });

  it('keeps the default when two built-ins are ambiguous', () => {
    expect(preferredBuiltInInputId([
      { deviceId: 'a', label: 'Built-in Microphone 1' },
      { deviceId: 'b', label: 'Built-in Microphone 2' },
    ])).toBeNull();
  });

  it('an unambiguous iPhone/iPad label breaks a tie', () => {
    expect(preferredBuiltInInputId([
      { deviceId: 'a', label: 'Built-in Microphone' },
      { deviceId: 'b', label: 'iPhone咪高風' },
    ])).toBe('b');
  });

  it('keeps the default when only a Bluetooth route exists', () => {
    expect(preferredBuiltInInputId([
      { deviceId: 'bt', label: 'OHR687 Acer Rose Gold Ear Ring' },
    ])).toBeNull();
  });

  it('keeps the default for an empty / missing list', () => {
    expect(preferredBuiltInInputId([])).toBeNull();
    expect(preferredBuiltInInputId(null)).toBeNull();
    expect(preferredBuiltInInputId(undefined)).toBeNull();
  });

  it('adds an exact deviceId without dropping the tuning already asked for', () => {
    const base = { audio: { echoCancellation: false, noiseSuppression: false } } as MediaStreamConstraints;
    const next = withInputDevice(base, 'builtin');
    expect(next.audio).toMatchObject({
      echoCancellation: false,
      noiseSuppression: false,
      deviceId: { exact: 'builtin' },
    });
  });

  it('knows when a request already named a device', () => {
    expect(namesInputDevice({ audio: { deviceId: { exact: 'x' } } })).toBe(true);
    expect(namesInputDevice({ audio: true })).toBe(false);
    expect(namesInputDevice(undefined)).toBe(false);
  });

  it('treats an over-constrained / missing device as a fallback, not a failure', () => {
    expect(isDeviceSelectionRefusal({ name: 'OverconstrainedError' })).toBe(true);
    expect(isDeviceSelectionRefusal({ name: 'NotFoundError' })).toBe(true);
    expect(isDeviceSelectionRefusal({ name: 'NotAllowedError' })).toBe(false);
    expect(isDeviceSelectionRefusal(new Error('boom'))).toBe(false);
  });
});

describe('the call site the room uses', () => {
  it('re-opens a real turn pinned to the built-in id, and records its label', async () => {
    const h = makeDevice();
    const result = vi.fn();
    startMicCapture({
      intent: 'turn',
      lang: 'en',
      strategy: 'recorder-plain',
      maxMs: MIC_TURN_MS,
      transcribe: vi.fn(async () => ({ ok: true as const, text: '你好' })),
      onResult: result,
    });
    await vi.advanceTimersByTimeAsync(50);

    expect(h.calls.length).toBeGreaterThanOrEqual(2);
    expect(h.calls[1]).toMatchObject({ audio: { deviceId: { exact: 'builtin' } } });
    expect(h.track.label).toBe('iPhone咪高風');
    // The turn still runs and ends normally.
    await vi.advanceTimersByTimeAsync(600); // voiced frames arm the endpointer
    h.setLevel(0); // he stops talking
    await vi.advanceTimersByTimeAsync(MIC_SILENCE_MS + 200);
    expect(result).toHaveBeenCalledTimes(1);
    expect(result.mock.calls[0]?.[0]).toMatchObject({ text: '你好', route: 'iPhone咪高風' });
  });

  it('falls back to the default request on OverconstrainedError instead of failing', async () => {
    const h = makeDevice({ refuseExplicit: true });
    const result = vi.fn();
    startMicCapture({
      intent: 'turn',
      lang: 'en',
      strategy: 'recorder-plain',
      maxMs: MIC_TURN_MS,
      transcribe: vi.fn(async () => ({ ok: true as const, text: 'ok' })),
      onResult: result,
    });
    await vi.advanceTimersByTimeAsync(50);

    // default → explicit (refused) → default again
    expect(h.calls).toHaveLength(3);
    expect(h.calls[2]).not.toMatchObject({ audio: { deviceId: { exact: 'builtin' } } });
    expect(result).not.toHaveBeenCalled(); // still capturing, not failed
    await vi.advanceTimersByTimeAsync(600);
    h.setLevel(0);
    await vi.advanceTimersByTimeAsync(MIC_SILENCE_MS + 200);
    expect(result).toHaveBeenCalledTimes(1);
    expect(result.mock.calls[0]?.[0]).toMatchObject({ text: 'ok' });
  });

  it('a probe never re-opens — the fixed gate path keeps its single getUserMedia', async () => {
    const h = makeDevice();
    startMicCapture({
      intent: 'probe',
      lang: 'en',
      strategy: 'recorder-plain',
      transcribe: vi.fn(async () => ({ ok: false as const, error: 'empty' as const })),
      onResult: vi.fn(),
    });
    await vi.advanceTimersByTimeAsync(2_000);
    expect(h.calls).toHaveLength(1);
    expect(h.calls[0]).not.toMatchObject({ audio: { deviceId: { exact: 'builtin' } } });
  });

  it('a silent built-in route is named with the label it really used', async () => {
    const h = makeDevice({ level: 0 });
    const result = vi.fn();
    startMicCapture({
      intent: 'turn',
      lang: 'en',
      strategy: 'recorder-plain',
      maxMs: MIC_TURN_MS,
      transcribe: vi.fn(async () => ({ ok: true as const, text: 'never' })),
      onResult: result,
    });
    await vi.advanceTimersByTimeAsync(MIC_SILENT_ROUTE_MS + 400);
    expect(result).toHaveBeenCalledTimes(1);
    expect(result.mock.calls[0]?.[0]).toMatchObject({ code: 'silent-route', route: h.track.label });
  });
});

/* ------------------------------------------------------------------ *
 * A phone-shaped device whose route is switchable for the test
 * ------------------------------------------------------------------ */

function makeDevice(opts: { refuseExplicit?: boolean; level?: number } = {}) {
  const calls: Array<Record<string, unknown>> = [];
  const track = {
    label: 'OHR687 Acer Rose Gold Ear Ring',
    readyState: 'live',
    muted: false,
    stop: vi.fn(),
    getSettings: () => ({ deviceId: 'bt' }),
    addEventListener() {},
    removeEventListener() {},
  };
  const builtInTrack = {
    ...track,
    label: 'iPhone咪高風',
    getSettings: () => ({ deviceId: 'builtin' }),
  };
  let level = opts.level ?? 0.5;

  const getUserMedia = vi.fn(async (constraints: Record<string, unknown>) => {
    calls.push(constraints);
    const audio = constraints.audio as { deviceId?: { exact?: string } } | undefined;
    if (audio?.deviceId?.exact === 'builtin') {
      if (opts.refuseExplicit) {
        throw Object.assign(new Error('constraint'), { name: 'OverconstrainedError' });
      }
      track.label = 'iPhone咪高風';
      return { getTracks: () => [builtInTrack], getAudioTracks: () => [builtInTrack] };
    }
    return { getTracks: () => [track], getAudioTracks: () => [track] };
  });

  class FakeRecorder {
    static isTypeSupported = () => true;
    mimeType = 'audio/mp4';
    state: 'inactive' | 'recording' = 'inactive';
    ondataavailable: ((e: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    onerror: (() => void) | null = null;
    start() { this.state = 'recording'; }
    stop() {
      this.state = 'inactive';
      this.ondataavailable?.({ data: new Blob([new Uint8Array([1, 2, 3])], { type: this.mimeType }) });
      this.onstop?.();
    }
  }
  class FakeAnalyser {
    fftSize = 1024;
    getFloatTimeDomainData(buf: Float32Array) { buf.fill(level); }
  }
  class FakeAudioContext {
    state: 'running' | 'suspended' = 'running';
    destination = {};
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
    createAnalyser() { return new FakeAnalyser(); }
    createGain() { return { gain: { value: 1 }, connect() {}, disconnect() {} }; }
    resume() { this.state = 'running'; return Promise.resolve(); }
  }

  vi.stubGlobal('navigator', {
    mediaDevices: {
      getUserMedia,
      enumerateDevices: async () => OWNER_DEVICES,
    },
  });
  vi.stubGlobal('window', { MediaRecorder: FakeRecorder, AudioContext: FakeAudioContext });
  resetSharedAudioContextForTests();
  return { calls, track, setLevel: (next: number) => { level = next; } };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.unstubAllGlobals();
  __resetVoiceSessionForTests();
  resetSharedAudioContextForTests();
  __setCreateGainedRecordTapForTests(async (s) => livePcmTapStub(s));
});

afterEach(() => {
  __setCreateGainedRecordTapForTests(null);
  __resetVoiceSessionForTests();
  resetSharedAudioContextForTests();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
