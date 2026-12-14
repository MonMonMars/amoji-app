/**
 * 「we can resume a little bit earlier of the stopped point」 — owner, 2026-12-14.
 *
 * The REWIND, proven on the real serial speech queue (not just arithmetic):
 *
 *   · a backchannel resume after a mid-clause cut replays THAT clause from its
 *     own beginning, then continues in order — the lead-in, never a fragment;
 *   · the poke path is UNCHANGED: it still drops the clause that was audible
 *     (`poke-speech-resume.test.ts` pins it), so a poke never repeats a word;
 *   · a stored answer resumes one sentence boundary earlier than the cut.
 *
 * The same harness as `poke-speech-resume.test.ts` so the two suites read as
 * one contract: the poke drops, the barge-in resume backtracks.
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

async function flush(): Promise<void> {
  for (let i = 0; i < 40; i += 1) await Promise.resolve();
}

const said = () => gttsCalls.map((call) => call.text);

const REPLY = 'One is the first. Two is the second. Three is the third. Four is the last.';

describe('a barge-in resume backs up to the clause that was cut', () => {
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

  it('cut while sentence 2 was audible → sentence 2 is REPLAYED from its start', async () => {
    voice.speak(REPLY, 'a01-shino', 'en');
    await flush();
    // Sentence 1 finishes; sentence 2 is now audible and gets cut.
    gttsCalls[0]!.resolve();
    await flush();
    expect(said()).toEqual(['One is the first.', 'Two is the second.']);

    const token = voice.pauseSpeechForOverlay();
    // The reply is held: nothing is left sounding.
    expect(voice.speechPending()).toBe(true);

    voice.resumeSpeechWithRewind(token);
    await flush();

    // The clause he was hearing is played AGAIN, from its beginning — the
    // lead-in — and then the reply continues in order.
    expect(said()).toEqual([
      'One is the first.',
      'Two is the second.',
      'Two is the second.',
    ]);
    expect(voice.lastSpeechResumeTrace()).toEqual({
      interrupted: 2,
      resumed: 2,
      sentences: 4,
      status: 'resumed',
      rewound: true,
    });

    gttsCalls[2]!.resolve();
    await flush();
    expect(said()).toEqual([
      'One is the first.',
      'Two is the second.',
      'Two is the second.',
      'Three is the third.',
    ]);
  }, 30_000);

  it('the POKE path still drops the audible clause — no repeat was added', async () => {
    voice.speak(REPLY, 'a01-shino', 'en');
    await flush();
    gttsCalls[0]!.resolve();
    await flush();

    voice.playPokeSfxPriority('/voice-clips/cma-reaction/CMA00480_universal_female_oh.mp3');
    overlays[0]!.onEnded!();
    await flush();

    // Unchanged from `poke-speech-resume.test.ts`: sentence 2 is not replayed.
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
  }, 30_000);

  it('a one-clause reply cut mid-clause is replayed whole — the only honest lead-in', async () => {
    voice.speak('Only this one.', 'a01-shino', 'en');
    await flush();
    // The stub tier reports audio on dispatch, so this line WAS audible when
    // the cut landed: a one-clause reply therefore replays from its start,
    // which is exactly "one boundary earlier" with nothing before it.
    const token = voice.pauseSpeechForOverlay();
    voice.resumeSpeechWithRewind(token);
    await flush();
    expect(said()).toEqual(['Only this one.', 'Only this one.']);
    expect(voice.lastSpeechResumeTrace()).toMatchObject({ interrupted: 1, resumed: 1, rewound: true });
  }, 30_000);

  it('a hold taken before ANY line started resumes it once, not twice', async () => {
    // Nothing queued yet: the hold parks the next line instead of replaying it.
    const token = voice.pauseSpeechForOverlay();
    voice.speak('First and only.', 'a01-shino', 'en');
    await flush();
    expect(said()).toEqual([]);
    voice.resumeSpeechWithRewind(token);
    await flush();
    expect(said()).toEqual(['First and only.']);
  }, 30_000);

  it('a stale token cannot resume a newer hold', async () => {
    voice.speak(REPLY, 'a01-shino', 'en');
    await flush();
    gttsCalls[0]!.resolve();
    await flush();
    const first = voice.pauseSpeechForOverlay();
    voice.stopSpeaking();
    openChatSpeechGate();
    voice.resumeSpeechWithRewind(first);
    await flush();
    // The held reply was retired by the stop: nothing new is spoken.
    expect(said()).toEqual(['One is the first.', 'Two is the second.']);
  }, 30_000);
});
