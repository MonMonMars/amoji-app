import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  awaitHtmlAudioReady,
  ensureCompanionPlaybackRoute,
  getDefaultSinkId,
  htmlAudioStartMode,
  isDefaultSinkId,
  markMicCommsRoutingLatch,
  micCommsRoutingLatchActive,
  pinDefaultOutput,
  pinDefaultOutputAsync,
  resetDefaultSinkCacheForTests,
  startHtmlAudioOnDefaultSpeakers,
} from '../lib/audio-output';

describe('default audio output', () => {
  beforeEach(() => {
    resetDefaultSinkCacheForTests();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('forces playback session so mic communications sink does not steal TTS', () => {
    const nav = globalThis.navigator as Navigator & { audioSession?: { type: string } };
    const prev = nav.audioSession;
    nav.audioSession = { type: 'play-and-record' };
    ensureCompanionPlaybackRoute();
    expect(nav.audioSession.type).toBe('playback');
    if (prev) nav.audioSession = prev;
    else delete (nav as { audioSession?: { type: string } }).audioSession;
  });

  it('asks for the empty sink, then the default id', async () => {
    const calls: string[] = [];
    const node = {
      setSinkId(id: string) {
        calls.push(id);
        return id === '' ? Promise.reject(new Error('unsupported')) : Promise.resolve();
      },
    };
    await pinDefaultOutputAsync(node);
    expect(calls).toEqual(['', 'default']);
  });

  it('ignores nodes that cannot choose a sink', () => {
    expect(() => pinDefaultOutput(null)).not.toThrow();
    expect(() => pinDefaultOutput({})).not.toThrow();
  });

  it('awaits pin before callers proceed (async helper)', async () => {
    const calls: string[] = [];
    const node = {
      setSinkId(id: string) {
        calls.push(id);
        return Promise.resolve();
      },
    };
    await pinDefaultOutputAsync(node);
    expect(calls[0]).toBe('');
    expect(getDefaultSinkId()).toBe('');
  });

  it('never caches a hardware device id as the preferred sink', async () => {
    const poisoned = {
      setSinkId(id: string) {
        if (id === 'communications-headset-uuid') return Promise.resolve();
        return Promise.reject(new Error(`unexpected ${id}`));
      },
      sinkId: 'communications-headset-uuid',
    };
    const ok: string[] = [];
    await pinDefaultOutputAsync({
      setSinkId(id: string) {
        ok.push(id);
        return Promise.resolve();
      },
    });
    expect(ok).toEqual(['']);
    expect(getDefaultSinkId()).toBe('');
    const later: string[] = [];
    await pinDefaultOutputAsync({
      setSinkId(id: string) {
        later.push(id);
        return Promise.resolve();
      },
      sinkId: poisoned.sinkId,
    });
    expect(later).toEqual(['']);
    expect(later.every((id) => id === '' || id === 'default')).toBe(true);
  });

  it('re-pins to default when the element already latched a communications sink', async () => {
    const calls: string[] = [];
    await pinDefaultOutputAsync({
      sinkId: 'communications-headset-uuid',
      setSinkId(id: string) {
        calls.push(id);
        return Promise.resolve();
      },
    });
    expect(calls).toEqual(['']);
    expect(getDefaultSinkId()).toBe('');
    expect(isDefaultSinkId(getDefaultSinkId())).toBe(true);
  });

  it('source never copies AudioContext.sinkId into preferredSinkId', () => {
    const src = readFileSync(join(__dirname, '../lib/audio-output.ts'), 'utf8');
    expect(src).not.toMatch(/sharedCtx[\s\S]{0,80}\.sinkId/);
    expect(src).toContain("id === '' || id === 'default'");
    expect(src).toContain('Never copy AudioContext.sinkId');
  });

  it('pin-before-play awaits default sink before play (chat mic route)', async () => {
    const order: string[] = [];
    const audio = {
      setSinkId(id: string) {
        order.push(`sink:${id}`);
        return Promise.resolve();
      },
      play() {
        order.push('play');
        return Promise.resolve();
      },
    } as unknown as HTMLAudioElement;
    await startHtmlAudioOnDefaultSpeakers(audio, 'pin-before-play');
    expect(order[0]).toBe('sink:');
    expect(order).toContain('play');
    expect(order.indexOf('sink:')).toBeLessThan(order.indexOf('play'));
  });

  it('gesture-safe plays first and only pins on reject-retry', async () => {
    const order: string[] = [];
    let attempts = 0;
    const audio = {
      setSinkId(id: string) {
        order.push(`sink:${id}`);
        return Promise.resolve();
      },
      play() {
        attempts += 1;
        order.push(`play:${attempts}`);
        if (attempts === 1) return Promise.reject(new Error('NotAllowedError'));
        return Promise.resolve();
      },
    } as unknown as HTMLAudioElement;
    await startHtmlAudioOnDefaultSpeakers(audio, 'gesture-safe');
    expect(order[0]).toBe('play:1');
    expect(order).toContain('sink:');
    expect(order).toContain('play:2');
    expect(order.indexOf('play:1')).toBeLessThan(order.indexOf('sink:'));
  });

  it('gesture-safe retries play a third time after pin if the second attempt fails', async () => {
    const order: string[] = [];
    let attempts = 0;
    const audio = {
      setSinkId(id: string) {
        order.push(`sink:${id}`);
        return Promise.resolve();
      },
      play() {
        attempts += 1;
        order.push(`play:${attempts}`);
        if (attempts < 3) return Promise.reject(new Error('NotAllowedError'));
        return Promise.resolve();
      },
    } as unknown as HTMLAudioElement;
    await startHtmlAudioOnDefaultSpeakers(audio, 'gesture-safe');
    expect(order).toEqual(['play:1', 'sink:', 'play:2', 'play:3']);
  });

  it('a retired greeting never starts playing (stillWanted false)', async () => {
    let played = 0;
    const audio = {
      setSinkId: () => Promise.resolve(),
      play() { played += 1; return Promise.resolve(); },
    } as unknown as HTMLAudioElement;
    await expect(
      startHtmlAudioOnDefaultSpeakers(audio, 'gesture-safe', () => false),
    ).rejects.toThrow('canceled');
    expect(played).toBe(0);
  });

  it('a greeting retired between retries does not start on the retry', async () => {
    let played = 0;
    let wanted = true;
    const audio = {
      setSinkId: () => Promise.resolve(),
      play() {
        played += 1;
        // First attempt fails; the newer tap retires this line while the sink
        // pin is in flight, so the retry must not speak (overlap bug).
        wanted = false;
        return Promise.reject(new Error('NotAllowedError'));
      },
    } as unknown as HTMLAudioElement;
    await expect(
      startHtmlAudioOnDefaultSpeakers(audio, 'gesture-safe', () => wanted),
    ).rejects.toThrow('canceled');
    expect(played).toBe(1);
  });


  it('iPhone chat (explicit pin / mic latch) waits before play; taps stay play-first', () => {
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
      maxTouchPoints: 5,
    });
    // J-157: queued chat TTS must not force play-first (head-word crop).
    expect(htmlAudioStartMode(true)).toBe('pin-before-play');
    markMicCommsRoutingLatch(true);
    expect(htmlAudioStartMode(false)).toBe('pin-before-play');
    // Real card/select taps keep the gesture window.
    expect(htmlAudioStartMode(true, true)).toBe('gesture-safe');
    expect(htmlAudioStartMode(false, true)).toBe('gesture-safe');
    markMicCommsRoutingLatch(false);
  });

  it('pin-before-play waits for canplay before the first play (head-word crop)', async () => {
    const order: string[] = [];
    const listeners = new Map<string, () => void>();
    const audio = {
      readyState: 0,
      currentTime: 1.5,
      setSinkId(id: string) {
        order.push(`sink:${id}`);
        return Promise.resolve();
      },
      play() {
        order.push('play');
        return Promise.resolve();
      },
      addEventListener(type: string, fn: () => void) {
        listeners.set(type, fn);
        order.push(`listen:${type}`);
        // Resolve buffer readiness after the waiter is armed.
        if (type === 'canplay') void Promise.resolve().then(() => fn());
      },
      removeEventListener(type: string) {
        listeners.delete(type);
      },
    } as unknown as HTMLAudioElement;
    await startHtmlAudioOnDefaultSpeakers(audio, 'pin-before-play');
    expect(order.indexOf('listen:canplay')).toBeGreaterThanOrEqual(0);
    expect(order.indexOf('listen:canplay')).toBeLessThan(order.indexOf('play'));
    expect(audio.currentTime).toBe(0);
  });

  it('awaitHtmlAudioReady returns already when samples are buffered', async () => {
    const audio = { readyState: 2 } as unknown as HTMLAudioElement;
    expect(await awaitHtmlAudioReady(audio, 50)).toBe('already');
  });

  it('pin-before-play accepts a shorter follow-up ready budget (J-161)', async () => {
    const order: string[] = [];
    const audio = {
      readyState: 0,
      currentTime: 0,
      setSinkId() { return Promise.resolve(); },
      play() {
        order.push('play');
        return Promise.resolve();
      },
      addEventListener(type: string, fn: () => void) {
        order.push(`listen:${type}`);
        if (type === 'canplay') void Promise.resolve().then(() => fn());
      },
      removeEventListener() { /* stub */ },
    } as unknown as HTMLAudioElement;
    await startHtmlAudioOnDefaultSpeakers(audio, 'pin-before-play', undefined, 80);
    expect(order.indexOf('listen:canplay')).toBeLessThan(order.indexOf('play'));
  });

  it('htmlAudioStartMode upgrades gesture paths after mic play-and-record', () => {
    resetDefaultSinkCacheForTests();
    expect(htmlAudioStartMode(false)).toBe('gesture-safe');
    expect(htmlAudioStartMode(true)).toBe('pin-before-play');
    markMicCommsRoutingLatch(true);
    expect(micCommsRoutingLatchActive()).toBe(true);
    expect(htmlAudioStartMode(false)).toBe('pin-before-play');
    markMicCommsRoutingLatch(false);
    expect(htmlAudioStartMode(false)).toBe('gesture-safe');
  });

  it('gestureTap on card audition stays play-first even when mic latch is on', () => {
    markMicCommsRoutingLatch(true);
    expect(htmlAudioStartMode(false, true)).toBe('gesture-safe');
    expect(htmlAudioStartMode(true, true)).toBe('gesture-safe');
    markMicCommsRoutingLatch(false);
  });

  it('gesture-safe play kicks sink pin before play when mic latch is on', async () => {
    markMicCommsRoutingLatch(true);
    const order: string[] = [];
    const audio = {
      setSinkId(id: string) {
        order.push(`sink:${id}`);
        return Promise.resolve();
      },
      play() {
        order.push('play');
        return Promise.resolve();
      },
    } as unknown as HTMLAudioElement;
    await startHtmlAudioOnDefaultSpeakers(audio, 'gesture-safe');
    expect(order[0]).toBe('sink:');
    expect(order[1]).toBe('play');
    markMicCommsRoutingLatch(false);
  });
});
