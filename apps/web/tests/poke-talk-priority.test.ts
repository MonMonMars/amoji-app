/**
 * Owner 2026-12-07: "the poke voice now overlap with the talking, please show
 * the poke first and continue the talking after the poke voice. never over lap".
 *
 * The poke is a PRIORITY + RESUME event in the speech layer, not a second
 * channel. This file pins the contract:
 *   1. the utterance is STOPPED before the poke element is started (ordering,
 *      not merely "both happened");
 *   2. the remaining sentences resume in order — the sentence that was already
 *      audible is dropped (never repeated, never half-repeated), nothing queued
 *      is skipped, the reply is not replayed from the top, and no poke *line*
 *      is added (owner 2026-12-07: "when the poke voice ended, the phase
 *      restart from beginning … start from the point the phase got stopped");
 *      if the cut landed on the LAST sentence, nothing is spoken again and the
 *      room goes idle;
 *   3. two rapid pokes still resume exactly once, after the last clip;
 *   5. mute / leaving the room drops the resume instead of speaking into the
 *      wrong context;
 *   6. a plain reply with no poke still plays start to finish (no regression).
 *
 * Test 4 (a clip that never fires `ended` still resumes) lives in
 * `poke-overlay-fallback.test.ts`, which runs the real overlay element.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeChatSpeechGate, openChatSpeechGate } from '../lib/chat-speech-gate';
import { recordedPokeClip } from '../lib/voice-clips';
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

/** Ordered trace: the speech teardown must appear before the poke element. */
const trace = vi.hoisted(() => [] as string[]);
/** One entry per overlay the production path starts. */
const overlays = vi.hoisted(() => [] as Array<{ file: string; onEnded?: () => void }>);

vi.mock('../lib/play-voice-clip', () => ({
  isVoiceClipPlaying: () => false,
  playGestureClipSync: () => {},
  playVoiceClip: () => Promise.resolve(),
  playVoiceClipOverlay: (file: string, opts?: { onEnded?: () => void }) => {
    trace.push('poke-clip');
    overlays.push({ file, onEnded: opts?.onEnded });
  },
  stopVoiceClip: () => { trace.push('voice-clip-stopped'); },
  stopVoiceClipOverlay: () => {},
}));

const gttsCalls: Array<{ text: string; resolve: () => void }> = [];

vi.mock('../lib/gtts', () => ({
  PITCH_BIAS_MALE: 0.64,
  PITCH_BIAS_FEMALE: 1.30,
  GTTS_PITCH_BIAS_MIN: 0.38,
  GTTS_PITCH_BIAS_MAX: 1.72,
  GTTS_YUE_MALE_PACE_FLOOR: 0.38,
  stopGtts: () => { trace.push('speech-stopped'); },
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

function startReply(lines: string[]): void {
  for (const line of lines) voice.speak(line, 'a01-shino', 'en');
}

describe('poke SFX outranks talking (priority + resume)', () => {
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
    trace.length = 0;
    overlays.length = 0;
    gttsCalls.length = 0;
    voice.setVoiceEnabled(true);
  });

  afterEach(() => {
    voice.stopSpeaking();
    openChatSpeechGate();
    vi.unstubAllGlobals();
    trace.length = 0;
    overlays.length = 0;
    gttsCalls.length = 0;
    state.sfx = true;
    state.muted = false;
  });

  it('1. stops the utterance before the poke element starts', async () => {
    startReply(['A reply she is still giving on a topic.']);
    await flush();
    expect(said()).toEqual(['A reply she is still giving on a topic.']);

    trace.length = 0;
    voice.playPokeSfxPriority(POKE);

    // Ordering, not just "both happened": the engine is cut FIRST.
    expect(trace).toContain('speech-stopped');
    expect(trace).toContain('poke-clip');
    expect(trace.indexOf('speech-stopped')).toBeLessThan(trace.indexOf('poke-clip'));
    // The poke clip is the only thing sounding while she is cut.
    expect(overlays).toHaveLength(1);
    expect(overlays[0]!.file).toBe(POKE);
    expect(voice.speechPending()).toBe(true); // the reply is held, not dropped

    // Nothing new was spoken over the clip.
    expect(said()).toHaveLength(1);
  }, 30_000);

  it('2. resumes at the next unspoken sentence — the interrupted one is not repeated', async () => {
    startReply(['One.', 'Two.', 'Three.']);
    await flush();
    expect(said()).toEqual(['One.']);

    voice.playPokeSfxPriority(POKE);
    overlays[0]!.onEnded!();
    await flush();

    // Owner 2026-12-07: sentence 1 was already audible, so it is DROPPED — not
    // replayed. The next unspoken sentence starts the resume.
    expect(said()).toEqual(['One.', 'Two.']);
    expect(voice.lastSpeechResumeTrace()).toMatchObject({ status: 'resumed' });

    gttsCalls[1]!.resolve();
    await flush();
    expect(said()).toEqual(['One.', 'Two.', 'Three.']);

    gttsCalls[2]!.resolve();
    await flush();
    expect(voice.speechPending()).toBe(false);
  }, 30_000);

  it('2b. a body poke takes the same cut + resume path, with no spoken poke line', async () => {
    startReply(['She is in the middle of a thought.']);
    await flush();

    voice.playPokeBurst('a01-shino', 'en', 'torso', 0, { allowSpeech: true });
    await flush();

    expect(trace.indexOf('speech-stopped')).toBeLessThan(trace.indexOf('poke-clip'));
    expect(overlays.at(-1)!.file).toBe(recordedPokeClip('female', 'torso'));
    // Held, not replaced by a poke line.
    expect(said()).toEqual(['She is in the middle of a thought.']);

    overlays.at(-1)!.onEnded!();
    await flush();
    // This was the LAST sentence: nothing is left, so she stays silent (the
    // owner's second acceptable behaviour) instead of repeating it.
    expect(said()).toEqual(['She is in the middle of a thought.']);
    expect(voice.speechPending()).toBe(false);
    expect(voice.lastSpeechResumeTrace()).toMatchObject({ status: 'idle', resumed: null });
  }, 30_000);

  it('3. two rapid pokes resume exactly once, after the last clip', async () => {
    startReply(['One.', 'Two.']);
    await flush();
    expect(said()).toEqual(['One.']);

    voice.playPokeSfxPriority(POKE);
    voice.playPokeSfxPriority(POKE);
    expect(overlays).toHaveLength(2);

    // The replaced clip's late `ended` must not jump the queue.
    overlays[0]!.onEnded!();
    await flush();
    expect(said()).toEqual(['One.']);

    // The last clip ends: one resume, once, at the next unspoken sentence.
    overlays[1]!.onEnded!();
    await flush();
    expect(said()).toEqual(['One.', 'Two.']);
  }, 30_000);

  it('5. mute during the poke drops the resume instead of speaking into it', async () => {
    startReply(['One.', 'Two.']);
    await flush();
    expect(said()).toEqual(['One.']);

    voice.playPokeSfxPriority(POKE);
    voice.setVoiceEnabled(false); // mute -> stopSpeaking() retires the hold
    overlays[0]!.onEnded!();
    await flush();

    expect(said()).toEqual(['One.']);
    expect(voice.speechPending()).toBe(false);
    voice.setVoiceEnabled(true);
  }, 30_000);

  it('5b. leaving the room during the poke drops the resume', async () => {
    startReply(['One.', 'Two.']);
    await flush();
    expect(said()).toEqual(['One.']);

    voice.playPokeSfxPriority(POKE);
    closeChatSpeechGate(); // leaving chat
    overlays[0]!.onEnded!();
    await flush();

    expect(said()).toEqual(['One.']);
    expect(voice.speechPending()).toBe(false);
  }, 30_000);

  it('6. a plain reply with no poke still plays start to finish', async () => {
    startReply(['First.', 'Second.']);
    await flush();
    expect(said()).toEqual(['First.']);
    expect(overlays).toHaveLength(0);

    gttsCalls[0]!.resolve();
    await flush();
    expect(said()).toEqual(['First.', 'Second.']);

    gttsCalls[1]!.resolve();
    await flush();
    expect(voice.speechPending()).toBe(false);
  }, 30_000);
});
