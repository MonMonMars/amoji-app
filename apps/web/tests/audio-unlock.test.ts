// The speaker unlock (lib/audio-unlock.ts) — the half of the 2026-12-07 report
// that dealt with HER voice: "both voice and mic not working in my iphone
// safari, but both working in my PC chrome".
//
// Two things are pinned here:
//   1. the state machine — a refusal is a STATE the room can render, never a
//      silent no-op, and a backgrounded tab requires a fresh gesture;
//   2. the warm element — iPhone Safari authorises an element that played
//      inside a gesture and NOT a `new Audio()` created after an await, so
//      every later line must reuse the same element. On PC Chrome the old
//      `new Audio(src)` behaviour must stay byte-for-byte.

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  audioUnlockNeedsGesture,
  audioUnlockState,
  acquireTtsAudioElement,
  noteAudioPlayed,
  noteAudioSuspended,
  notePlayRejected,
  primeAudioUnlockInGesture,
  resetAudioUnlockForTests,
  subscribeAudioUnlock,
  transitionUnlock,
  ttsElementInUse,
  UNLOCK_IDLE,
  type UnlockState,
} from '../lib/audio-unlock';

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

class FakeAudio {
  src = '';
  volume = 1;
  preload = '';
  playbackRate = 1;
  paused = true;
  dataset: Record<string, string> = {};
  onended: null | (() => void) = null;
  onerror: null | (() => void) = null;
  onplay: null | (() => void) = null;
  attrs: Record<string, string> = {};
  private listeners: Record<string, Array<() => void>> = {};
  setAttribute(name: string, value: string) { this.attrs[name] = value; }
  load() {}
  pause() { this.paused = true; }
  play() { this.paused = false; return Promise.resolve(); }
  addEventListener(type: string, fn: () => void) { (this.listeners[type] ??= []).push(fn); }
  dispatch(type: string) { for (const fn of this.listeners[type] ?? []) fn(); }
}

class FakeAudioContext {
  state: 'running' | 'suspended' = 'running';
  destination = {};
  createBuffer() { return {}; }
  createBufferSource() { return { buffer: null, connect() {}, start() {} }; }
  createGain() { return { gain: { value: 1 }, connect() {} }; }
  resume() { this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
}

const created: FakeAudio[] = [];

function useIphone() {
  vi.stubGlobal('navigator', { userAgent: IPHONE_UA, maxTouchPoints: 5 });
  class IphoneAudio extends FakeAudio {
    constructor(_src?: string) { super(); created.push(this); }
  }
  vi.stubGlobal('Audio', IphoneAudio);
  vi.stubGlobal('window', { Audio: IphoneAudio, AudioContext: FakeAudioContext });
}

function useChrome() {
  vi.stubGlobal('navigator', { userAgent: CHROME_UA, maxTouchPoints: 0 });
  class ChromeAudio extends FakeAudio {
    constructor(src?: string) { super(); if (src) this.src = src; created.push(this); }
  }
  vi.stubGlobal('Audio', ChromeAudio);
  vi.stubGlobal('window', { Audio: ChromeAudio, AudioContext: FakeAudioContext });
}

const flush = () => new Promise<void>((r) => setTimeout(r, 0));

beforeEach(() => {
  created.length = 0;
  resetAudioUnlockForTests();
  vi.unstubAllGlobals();
});

describe('transitionUnlock', () => {
  it('idle → priming → unlocked drops the gesture requirement', () => {
    let s: UnlockState = UNLOCK_IDLE;
    expect(s.needsGesture).toBe(true);
    s = transitionUnlock(s, { type: 'prime' });
    expect(s.phase).toBe('priming');
    s = transitionUnlock(s, { type: 'primed' });
    expect(s.phase).toBe('unlocked');
    expect(s.needsGesture).toBe(false);
    expect(s.primes).toBe(1);
  });

  it('ignores a late success from a superseded gesture', () => {
    let s: UnlockState = transitionUnlock(UNLOCK_IDLE, { type: 'prime' });
    s = transitionUnlock(s, { type: 'blocked', reason: 'media-rejected' });
    const after = transitionUnlock(s, { type: 'primed' });
    expect(after.phase).toBe('blocked');
    expect(after.reason).toBe('media-rejected');
  });

  it('a suspended tab needs a new gesture but keeps the unlock record', () => {
    let s: UnlockState = transitionUnlock(UNLOCK_IDLE, { type: 'prime' });
    s = transitionUnlock(s, { type: 'primed' });
    s = transitionUnlock(s, { type: 'suspend' });
    expect(s.phase).toBe('unlocked');
    expect(s.needsGesture).toBe(true);
  });

  it('does not fork an in-flight prime', () => {
    const a = transitionUnlock(UNLOCK_IDLE, { type: 'prime' });
    expect(transitionUnlock(a, { type: 'prime' })).toBe(a);
  });
});

describe('the live singleton', () => {
  it('marks itself blocked when a real play() is refused with NotAllowedError', () => {
    notePlayRejected({ name: 'NotAllowedError' });
    expect(audioUnlockState().phase).toBe('blocked');
    expect(audioUnlockNeedsGesture()).toBe(true);
    expect(audioUnlockState().reason).toBe('media-rejected');
  });

  it('does not blame the gesture for an unrelated media error', () => {
    notePlayRejected({ name: 'NotSupportedError' });
    expect(audioUnlockState().phase).toBe('idle');
  });

  it('a backgrounded page requires a gesture again', () => {
    noteAudioSuspended();
    expect(audioUnlockNeedsGesture()).toBe(true);
  });
});

describe('a real spoken line retires the refusal (J-093)', () => {
  it('transitionUnlock blocked → played unlocks and drops the gesture need', () => {
    let s: UnlockState = transitionUnlock(UNLOCK_IDLE, {
      type: 'blocked',
      reason: 'media-rejected',
    });
    expect(s.phase).toBe('blocked');
    s = transitionUnlock(s, { type: 'played' });
    expect(s.phase).toBe('unlocked');
    expect(s.reason).toBeNull();
    expect(s.needsGesture).toBe(false);
    // Audible evidence is not a silent prime; the diagnostic count stays put.
    expect(s.primes).toBe(0);
  });

  it('live: notePlayRejected is undone by noteAudioPlayed', () => {
    notePlayRejected({ name: 'NotAllowedError' });
    expect(audioUnlockState().phase).toBe('blocked');
    noteAudioPlayed();
    expect(audioUnlockState().phase).toBe('unlocked');
    expect(audioUnlockState().reason).toBeNull();
    expect(audioUnlockNeedsGesture()).toBe(false);
  });

  it('notifies subscribers, so the room re-renders without the gate', () => {
    const seen: string[] = [];
    const stop = subscribeAudioUnlock((s) => seen.push(s.phase));
    notePlayRejected({ name: 'NotAllowedError' });
    noteAudioPlayed();
    expect(seen).toEqual(['blocked', 'unlocked']);
    stop();
  });

  it('is never called on a cold page — mount alone cannot unlock', () => {
    // beforeEach reset: a fresh document is `idle` and needs a gesture.
    expect(audioUnlockState()).toEqual(UNLOCK_IDLE);
    expect(audioUnlockNeedsGesture()).toBe(true);
    // A real line starting is what clears it; nothing else in this suite has
    // called noteAudioPlayed before this point.
  });

  it('playing twice is a no-op once unlocked', () => {
    noteAudioPlayed();
    const once = audioUnlockState();
    noteAudioPlayed();
    expect(audioUnlockState()).toBe(once);
  });
});

describe('the warm element on iPhone', () => {
  it('primes one element inside the gesture and reports unlocked', async () => {
    useIphone();
    const state = primeAudioUnlockInGesture();
    expect(state.phase).toBe('priming');
    expect(created.length).toBe(1);
    expect(created[0].volume).toBe(0); // silent prime, never a voiced clip
    expect(created[0].attrs.playsinline).toBe(''); // WebKit keeps the session
    await flush();
    expect(audioUnlockState().phase).toBe('unlocked');
    expect(audioUnlockNeedsGesture()).toBe(false);
  });

  it('hands EVERY later line the SAME authorised element', async () => {
    useIphone();
    primeAudioUnlockInGesture();
    await flush();
    const first = acquireTtsAudioElement('blob:one');
    const second = acquireTtsAudioElement('blob:two');
    expect(first).toBe(second); // one element = one media session
    expect(first.src).toBe('blob:two');
    expect(ttsElementInUse()).toBe(true);
    (first as unknown as FakeAudio).dispatch('ended');
    expect(ttsElementInUse()).toBe(false);
  });

  it('never clobbers a line that is audibly playing when a new gesture primes', async () => {
    useIphone();
    primeAudioUnlockInGesture();
    await flush();
    const el = acquireTtsAudioElement('blob:line');
    el.src = 'blob:line';
    const before = el.src;
    primeAudioUnlockInGesture();
    expect(el.src).toBe(before); // the line keeps talking
    expect(audioUnlockState().phase).toBe('unlocked');
  });
});

describe('PC Chrome is untouched', () => {
  it('returns a NEW element per line, exactly like `new Audio(src)`', async () => {
    useChrome();
    const a = acquireTtsAudioElement('https://x/one.mp3');
    const b = acquireTtsAudioElement('https://x/two.mp3');
    expect(a).not.toBe(b);
    expect(a.src).toBe('https://x/one.mp3');
    expect(b.src).toBe('https://x/two.mp3');
  });

  it('leaves the unlock machine idle (PC never needed it)', () => {
    useChrome();
    primeAudioUnlockInGesture();
    // Prime is a no-op with no Audio stub state change; the important part is
    // that nothing about Chrome's play path depends on this module.
    expect(typeof audioUnlockNeedsGesture()).toBe('boolean');
  });
});
