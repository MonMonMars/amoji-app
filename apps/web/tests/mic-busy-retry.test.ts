import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * A leaked / still-closing capture is a RETRY, not a permission denial.
 *
 * `reacquireMicForVoiceMode` is the manual mic-on path. It must:
 *   1. stop the previous Silero stream in the click task,
 *   2. start getUserMedia in that same task (the gesture contract), and
 *   3. when the device answers `NotReadableError` (DeviceInUse), tear down and
 *      probe once more instead of reporting `denied`.
 *
 * The mock below is honest about its limits: it proves the ORDER of our calls
 * and the retry, not that a real Safari honoured the gesture.
 */

const vad = vi.hoisted(() => ({
  releaseMicCaptureNow: vi.fn(() => Promise.resolve()),
  waitForVadRelease: vi.fn(() => Promise.resolve()),
}));

vi.mock('../lib/vad', () => ({
  releaseMicCaptureNow: vad.releaseMicCaptureNow,
  waitForVadRelease: vad.waitForVadRelease,
}));

import { probeMic, reacquireMicForVoiceMode } from '../lib/mic-preflight';

type Track = { stop: ReturnType<typeof vi.fn> };
type Stream = { getTracks: () => Track[] };

const realNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
const realWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');

function stream(): Stream {
  const track = { stop: vi.fn() };
  return { getTracks: () => [track] };
}

function named(name: string): Error {
  return Object.assign(new Error(name), { name });
}

function setGlobals(getUserMedia: ReturnType<typeof vi.fn>) {
  Object.defineProperty(globalThis, 'window', {
    value: { isSecureContext: true, SpeechRecognition: class {}, matchMedia: () => ({ matches: false }) },
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'navigator', {
    value: { userAgent: '', mediaDevices: { getUserMedia } },
    configurable: true,
    writable: true,
  });
}

beforeEach(() => {
  vad.releaseMicCaptureNow.mockClear();
  vad.waitForVadRelease.mockClear();
});

afterEach(() => {
  if (realNavigator) Object.defineProperty(globalThis, 'navigator', realNavigator);
  else delete (globalThis as { navigator?: unknown }).navigator;
  if (realWindow) Object.defineProperty(globalThis, 'window', realWindow);
  else delete (globalThis as { window?: unknown }).window;
});

describe('manual mic-on: DeviceInUse is retried after a stream teardown', () => {
  it('releases before probing, then retries once after NotReadableError', async () => {
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(named('NotReadableError'))
      .mockResolvedValueOnce(stream());
    setGlobals(getUserMedia);

    const result = await reacquireMicForVoiceMode();

    expect(result.outcome).toBe('granted');
    expect(result.issue).toBeNull();
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    // The previous capture was torn down before the first probe...
    expect(vad.releaseMicCaptureNow.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(vad.releaseMicCaptureNow.mock.invocationCallOrder[0]).toBeLessThan(
      getUserMedia.mock.invocationCallOrder[0],
    );
  });

  it('does NOT retry a permission denial', async () => {
    const getUserMedia = vi.fn().mockRejectedValue(named('NotAllowedError'));
    setGlobals(getUserMedia);

    const result = await reacquireMicForVoiceMode();

    expect(result.issue).toBe('denied');
    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });

  it('keeps the honest "busy" reason if the retry is refused', async () => {
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(named('NotReadableError'))
      .mockRejectedValueOnce(named('NotAllowedError'));
    setGlobals(getUserMedia);

    const result = await reacquireMicForVoiceMode();

    // Even though the second call says NotAllowedError, the truthful cause of
    // the tap is the busy device — do not send the owner to site settings.
    expect(result.issue).toBe('busy');
  });
});

describe('probeMic is single-flight', () => {
  it('shares one getUserMedia request between overlapping callers', async () => {
    const gate: { release?: (value: Stream) => void } = {};
    const getUserMedia = vi.fn(
      () => new Promise<Stream>((resolve) => { gate.release = resolve; }),
    );
    setGlobals(getUserMedia);

    const a = probeMic();
    const b = probeMic();
    await Promise.resolve();
    expect(getUserMedia).toHaveBeenCalledTimes(1);

    gate.release?.(stream());
    const [first, second] = await Promise.all([a, b]);
    expect(first.outcome).toBe('granted');
    expect(second).toBe(first);

    // Once settled, the next tap is a fresh probe (never a cached result).
    getUserMedia.mockResolvedValueOnce(stream());
    const third = await probeMic();
    expect(third.outcome).toBe('granted');
    expect(getUserMedia).toHaveBeenCalledTimes(2);
  });
});
