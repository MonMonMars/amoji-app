/**
 * Owner report 2026-12-07 21:16:
 * "when the poke voice ended, the phase restart from beginning, please either
 * start from the point the phase got stopped, or end the old phase and idle
 * again."
 *
 * Chosen behaviour: resume from the NEXT UNSPOKEN SENTENCE. The sentence that
 * was already audible is dropped (never repeated, never half-repeated); if the
 * cut landed on the last sentence, nothing is spoken again and the room stays
 * idle. `lastSpeechResumeTrace()` carries the exact 1-based indices.
 *
 * The reply below is ONE `speak()` call with four sentences, which is what the
 * chat lane really does (the old tests split it into four calls by hand and so
 * never exercised the defect).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeChatSpeechGate, openChatSpeechGate } from '../lib/chat-speech-gate';
import * as voice from '../lib/voice';

const state = vi.hoisted(() => ({ sfx: true, muted: false }));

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

const overlays = vi.hoisted(() => [] as Array<{ file: string; onEnded?: () => void }>);

vi.mock('../lib/play-voice-clip', () => ({
  isVoiceClipPlaying: () => false,
  playGestureClipSync: () => {},
  playVoiceClip: () => Promise.resolve(),
  playVoiceClipOverlay: (file: string, opts?: { onEnded?: () => void }) => {
    overlays.push({ file, onEnded: opts?.onEnded });
  },
  stopVoiceClip: () => {},
  stopVoiceClipOverlay: () => {},
}));

const gttsCalls: Array<{ text: string; resolve: () => void }> = [];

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

const POKE = '/voice-clips/cma-reaction/CMA00480_universal_female_oh.mp3';

async function flush(): Promise<void> {
  for (let i = 0; i < 40; i += 1) await Promise.resolve();
}

const said = () => gttsCalls.map((call) => call.text);

const REPLY = 'One is the first. Two is the second. Three is the third. Four is the last.';

describe('poke resume starts at the next unspoken sentence', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, String(v)); },
      removeItem: (k: string) => { store.delete(k); },
      clear: () => { store.clear(); },
    });
    openChatSpeechGate();
    state.sfx = true;
    state.muted = false;
    overlays.length = 0;
    gttsCalls.length = 0;
    voice.setVoiceEnabled(true);
  });

  afterEach(() => {
    voice.stopSpeaking();
    openChatSpeechGate();
    vi.unstubAllGlobals();
    overlays.length = 0;
    gttsCalls.length = 0;
    state.sfx = true;
    state.muted = false;
  });

  it('splits one reply into four queued sentences, one at a time', async () => {
    voice.speak(REPLY, 'a01-shino', 'en');
    await flush();
    expect(said()).toEqual(['One is the first.']);
    expect(voice.speechPending()).toBe(true);
  }, 30_000);

  it('interrupted during sentence 2 resumes at 3 and 4, never 1 or 2', async () => {
    voice.speak(REPLY, 'a01-shino', 'en');
    await flush();

    // Sentence 1 finishes; sentence 2 is now playing.
    gttsCalls[0]!.resolve();
    await flush();
    expect(said()).toEqual(['One is the first.', 'Two is the second.']);

    // The poke cuts sentence 2 (it was audible) and plays alone.
    voice.playPokeSfxPriority(POKE);
    expect(overlays).toHaveLength(1);
    overlays[0]!.onEnded!();
    await flush();

    // The resume starts at sentence 3 — sentence 2 is NOT repeated.
    expect(said()).toEqual([
      'One is the first.',
      'Two is the second.',
      'Three is the third.',
    ]);
    expect(voice.lastSpeechResumeTrace()).toEqual({
      interrupted: 2,
      resumed: 3,
      sentences: 4,
      status: 'resumed',
    });

    gttsCalls[2]!.resolve();
    await flush();
    expect(said()).toEqual([
      'One is the first.',
      'Two is the second.',
      'Three is the third.',
      'Four is the last.',
    ]);

    gttsCalls[3]!.resolve();
    await flush();
    expect(voice.speechPending()).toBe(false);
    // Exactly four utterances, each once; nothing replayed.
    expect(said()).toEqual([
      'One is the first.',
      'Two is the second.',
      'Three is the third.',
      'Four is the last.',
    ]);
  }, 30_000);

  it('interrupted during the LAST sentence re-speaks nothing and goes idle', async () => {
    voice.speak('Only one. Then two.', 'a01-shino', 'en');
    await flush();

    gttsCalls[0]!.resolve();
    await flush();
    expect(said()).toEqual(['Only one.', 'Then two.']);

    voice.playPokeSfxPriority(POKE);
    overlays[0]!.onEnded!();
    await flush();

    expect(said()).toEqual(['Only one.', 'Then two.']);
    expect(voice.speechPending()).toBe(false);
    expect(voice.lastSpeechResumeTrace()).toEqual({
      interrupted: 2,
      resumed: null,
      sentences: 2,
      status: 'idle',
    });
  }, 30_000);
});
