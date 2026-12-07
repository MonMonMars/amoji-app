/**
 * Owner 2026-12-07: "the poke voice now overlap with the talking … never over
 * lap". The resume waits for the poke clip's REAL end. A clip whose load dies
 * without `ended`/`error` must not deadlock the speech queue, so the overlay
 * has a fallback: it cuts the element, reports done, and the held reply
 * continues.
 *
 * This file runs the REAL `play-voice-clip` overlay (fake element) for:
 *   4. no `ended` ever fires → the queue still resumes (no deadlock);
 * plus the replacement rule that makes test 3 possible in production: a
 * replaced clip never reports done, so two rapid pokes resume once.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openChatSpeechGate } from '../lib/chat-speech-gate';

class FakeAudio {
  static made: FakeAudio[] = [];
  src: string;
  preload = '';
  volume = 1;
  currentTime = 0;
  paused = true;
  ended = false;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onplay: (() => void) | null = null;

  constructor(src?: string) {
    this.src = src ?? '';
    FakeAudio.made.push(this);
  }
  load(): void {}
  pause(): void { this.paused = true; }
  play(): Promise<void> { this.paused = false; return Promise.resolve(); }
}

vi.stubGlobal('Audio', FakeAudio);

const state = vi.hoisted(() => ({ sfx: true, muted: false }));
const gttsCalls: Array<{ text: string; resolve: () => void }> = [];

vi.mock('../lib/asset', () => ({ assetUrl: (file: string) => file }));

vi.mock('../lib/audio-output', () => ({
  startHtmlAudioOnDefaultSpeakers: async () => {},
  createDefaultAudioContext: () => null,
  ensureCompanionPlaybackRoute: () => {},
  resumeSharedAudioOutput: () => {},
  micCommsRoutingLatchActive: () => false,
  pinDefaultOutputAsync: async () => {},
  primeDefaultSpeakerBeforeSynth: () => {},
  htmlAudioStartMode: () => 'gesture-safe',
  markMicCommsRoutingLatch: () => {},
  resetDefaultSinkCacheForTests: () => {},
  resetSharedAudioContextForTests: () => {},
  MASTER_OUTPUT_CAP: 0.85,
}));

vi.mock('../lib/playback-volume', () => ({
  applyPlaybackVolume: () => {},
  forcePlaybackVolume: () => {},
  getPlaybackVolume: () => 1,
}));

vi.mock('../lib/speech', () => ({
  followAudioElement: () => {},
  noteSpeechStarted: () => {},
  notifySpeaking: () => {},
  isSpeaking: () => false,
  holdLipSync: () => {},
  finishLipSync: () => {},
  endLipSync: () => {},
}));

vi.mock('../lib/music', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/music')>();
  return {
    ...actual,
    isLibraryClipAudible: () => false,
    endPerformanceMusic: () => {},
  };
});

vi.mock('../lib/sfx', () => ({
  sfxEnabled: () => state.sfx,
  setSfxEnabled: (on: boolean) => { state.sfx = on; },
  resumeSfxContext: () => {},
  sfxVoiceHold: () => {},
  sfxVoiceRelease: () => {},
  playPokeSfx: () => {},
  playMoveSfx: () => {},
  playLaughSfx: () => {},
  playUiClick: () => {},
  nextUiClickAt: () => null,
  applySfxLevel: () => {},
  ambientPlaying: () => false,
  ambientStart: () => {},
  ambientStop: () => {},
  applyAmbientMute: () => {},
  ambientGainSnapshot: () => null,
}));

vi.mock('../lib/master-mute', () => ({
  isMasterMuted: () => state.muted,
  setMasterMuted: (m: boolean) => { state.muted = m; },
  toggleMasterMute: () => (state.muted = !state.muted),
  subscribeMasterMute: () => () => {},
  restoreMediaElementsAfterUnmute: () => {},
  kickOutputsSyncAfterUnmute: () => {},
}));

vi.mock('../lib/gtts', () => ({
  PITCH_BIAS_MALE: 0.64,
  PITCH_BIAS_FEMALE: 1.30,
  GTTS_PITCH_BIAS_MIN: 0.38,
  GTTS_PITCH_BIAS_MAX: 1.72,
  GTTS_YUE_MALE_PACE_FLOOR: 0.38,
  stopGtts: () => {},
  pauseGttsForTabHide: () => {},
  pauseAfterClause: () => 0,
  splitClauses: (text: string) => [text],
  splitChunks: (text: string) => [text],
  speakGtts: (text: string, opts: Record<string, unknown>) => new Promise<void>((resolve) => {
    gttsCalls.push({ text, resolve });
    (opts.onPlaying as (() => void) | undefined)?.();
  }),
}));

vi.mock('../lib/edge-tts', () => ({
  pauseEdgeForTabHide: () => {},
  speakEdge: () => Promise.reject(new Error('edge blocked')),
  stopEdge: () => {},
  getTtsProxy: () => null,
  resolveEdgeVoice: () => ({ name: 'stub' }),
  edgeEndpointsDead: () => true,
  resetEdgeHealth: () => {},
}));

import {
  OVERLAY_CLIP_FALLBACK_MS,
  playVoiceClipOverlay,
  resetVoiceClipWarmForTests,
} from '../lib/play-voice-clip';
import * as voice from '../lib/voice';

async function flush(): Promise<void> {
  for (let i = 0; i < 40; i += 1) await Promise.resolve();
}

describe('overlay clip completion is guaranteed', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeAudio.made.length = 0;
    gttsCalls.length = 0;
    openChatSpeechGate();
    resetVoiceClipWarmForTests();
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, String(v)); },
      removeItem: (k: string) => { store.delete(k); },
      clear: () => { store.clear(); },
    });
    voice.setVoiceEnabled(true);
  });

  afterEach(() => {
    voice.stopSpeaking();
    openChatSpeechGate();
    resetVoiceClipWarmForTests();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    FixtureReset();
    FakeAudio.made.length = 0;
    gttsCalls.length = 0;
    state.sfx = true;
    state.muted = false;
  });

  it('reports done (and cuts the element) when `ended` never fires', () => {
    const onEnded = vi.fn();
    playVoiceClipOverlay('/clips/poke.mp3', { onEnded, endFallbackMs: 6000 });
    const audio = FakeAudio.made.at(-1)!;

    vi.advanceTimersByTime(5999);
    expect(onEnded).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2);

    expect(onEnded).toHaveBeenCalledTimes(1);
    // A timed-out clip must not keep sounding under the resumed speech.
    expect(audio.paused).toBe(true);
  });

  it('reports done once on a real end, and never again from the fallback', () => {
    const onEnded = vi.fn();
    playVoiceClipOverlay('/clips/poke.mp3', { onEnded, endFallbackMs: 6000 });
    const audio = FakeAudio.made.at(-1)!;

    audio.ended = true;
    audio.onended!();
    expect(onEnded).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(OVERLAY_CLIP_FALLBACK_MS + 20_000);
    expect(onEnded).toHaveBeenCalledTimes(1);
  });

  it('a replaced clip never reports done — only the last clip resumes', () => {
    const first = vi.fn();
    const last = vi.fn();
    playVoiceClipOverlay('/clips/first.mp3', { onEnded: first, endFallbackMs: 6000 });
    const firstAudio = FakeAudio.made.at(-1)!;
    playVoiceClipOverlay('/clips/last.mp3', { onEnded: last, endFallbackMs: 6000 });

    expect(firstAudio.paused).toBe(true); // replaced, not stacked
    vi.advanceTimersByTime(6000);
    expect(first).not.toHaveBeenCalled();
    expect(last).toHaveBeenCalledTimes(1);
  });

  it('4. the held reply resumes at the next sentence when the poke clip dies without `ended`', async () => {
    // Two sentences: the audible first one is dropped, the second must still
    // arrive through the fallback (owner 2026-12-07: never replay sentence 1).
    voice.speak('One. Two.', 'a01-shino', 'en');
    await flush();
    expect(gttsCalls.map((call) => call.text)).toEqual(['One.']);

    // Tapped mid-line; the fake element's load never ends or errors.
    voice.playPokeSfxPriority('/clips/poke.mp3');
    expect(gttsCalls.map((call) => call.text)).toEqual(['One.']);

    await vi.advanceTimersByTimeAsync(OVERLAY_CLIP_FALLBACK_MS);
    await flush();

    // The fallback released the hold: the unspoken sentence continues, once.
    expect(gttsCalls.map((call) => call.text)).toEqual(['One.', 'Two.']);
    expect(voice.lastSpeechResumeTrace()).toEqual({
      interrupted: 1,
      resumed: 2,
      sentences: 2,
      status: 'resumed',
    });
    expect(voice.speechPending()).toBe(true);

    gttsCalls[1]!.resolve();
    await flush();
    expect(voice.speechPending()).toBe(false);
  }, 30_000);
});

/** `vi.unstubAllGlobals()` drops `Audio`; the next describe needs it back. */
function FixtureReset(): void {
  vi.stubGlobal('Audio', FakeAudio);
}
