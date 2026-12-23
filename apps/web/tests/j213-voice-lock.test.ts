/**
 * J-213 — one character = one voice, start to end.
 *
 * Owner report (Pixel/Mon, 2026-12-23, iPhone Safari):
 * "I don'tkno why , sometimes the voice will change to another TTS voice,
 *  please make sure the same character only use one voice from start to end.
 *  no suddenlly change to other character voice."
 *
 * Proves the explicit voice-identity model (lib/voice-lock.ts):
 *   1. Pure identity resolution is deterministic per (character, lang, choice)
 *      and names the same Edge id / gTTS tl that performSpeak uses.
 *   2. Runtime pin: first audible tier wins; later hops are restricted to that
 *      tier (no transient-failure hop to a different speaker).
 *   3. Behavioural: a locked gTTS character stays gTTS when gTTS fails on the
 *      next turn (no Edge/synth voice swap); an Edge-fallback lock stays Edge
 *      even when gTTS recovers; mid-line gTTS failure resumes the SAME tl
 *      remainder and never touches Edge; sing follows the same lock as chat;
 *      another character's pin is independent.
 *   4. Waiting clips: a pre-recorded fixed-voice MP3 may play only when the
 *      character's locked Edge speaker is the one it was baked with; HiuGaai /
 *      gTTS / OS-voice characters never hear HiuMaan's waiting clip.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  WAITING_CLIP_VOICES,
  hopsForVoiceLock,
  pinVoiceTier,
  pinnedVoiceTier,
  resetVoiceLockForTests,
  resolveVoiceLockIdentity,
  waitingClipMatchesVoice,
} from '../lib/voice-lock';
import { selectTtsButtons } from '../lib/tts-button-registry';

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

const h = vi.hoisted(() => ({
  gttsCalls: [] as Array<{ text: string; opts: Record<string, unknown> }>,
  edgeCalls: [] as Array<{ text: string; opts: Record<string, unknown> }>,
  gttsMode: 'ok' as 'ok' | 'fail' | 'partial',
  partialUsed: false,
  edgeShouldFail: false,
}));

vi.mock('../lib/gtts', () => ({
  PITCH_BIAS_MALE: 0.64,
  PITCH_BIAS_FEMALE: 1.3,
  GTTS_PITCH_BIAS_MIN: 0.38,
  GTTS_PITCH_BIAS_MAX: 1.72,
  GTTS_YUE_MALE_PACE_FLOOR: 0.38,
  stopGtts: vi.fn(),
  pauseGttsForTabHide: vi.fn(),
  resumeGttsForTabShow: vi.fn(),
  pauseAfterClause: () => 0,
  splitClauses: (text: string) => [text],
  splitChunks: (text: string) => [text],
  speakGtts: (text: string, opts: Record<string, unknown>) => {
    h.gttsCalls.push({ text, opts });
    if (h.gttsMode === 'fail') return Promise.reject(new Error('gtts blocked'));
    if (h.gttsMode === 'partial' && !h.partialUsed) {
      h.partialUsed = true;
      (opts.onPlaying as (() => void) | undefined)?.();
      (opts.onProgress as ((n: number) => void) | undefined)?.(4);
      return Promise.reject(new Error('gtts chunk stalled'));
    }
    (opts.onPlaying as (() => void) | undefined)?.();
    return Promise.resolve();
  },
}));

vi.mock('../lib/edge-tts', () => ({
  pauseEdgeForTabHide: vi.fn(),
  resumeEdgeForTabShow: vi.fn(),
  speakEdge: (text: string, opts: Record<string, unknown>) => {
    h.edgeCalls.push({ text, opts });
    if (h.edgeShouldFail) return Promise.reject(new Error('edge offline'));
    (opts.onPlaying as (() => void) | undefined)?.();
    return Promise.resolve();
  },
  stopEdge: vi.fn(),
  getTtsProxy: () => 'https://stub',
  resolveEdgeVoice: () => ({ name: 'stub' }),
  edgeEndpointsDead: () => false,
  resetEdgeHealth: vi.fn(),
}));

vi.mock('../lib/play-voice-clip', () => ({
  isVoiceClipPlaying: () => false,
  playGestureClipSync: () => {},
  playVoiceClip: () => Promise.resolve(),
  playVoiceClipOverlay: () => {},
  stopVoiceClip: () => {},
  stopVoiceClipOverlay: () => {},
}));

async function flush(): Promise<void> {
  for (let i = 0; i < 40; i += 1) await Promise.resolve();
}

const CHOICE = 'gtts:en-US:f:mid';

describe('voice identity model (pure)', () => {
  it('resolves one deterministic identity per character + language + choice', () => {
    const a = resolveVoiceLockIdentity('a01-shino', 'en', CHOICE);
    const b = resolveVoiceLockIdentity('a01-shino', 'en', CHOICE);
    expect(a).toEqual(b);
    expect(a.edgeVoiceId).toBe('en-US-JennyNeural');
    expect(a.gttsTl).toBe('en-US');
    expect(a.canonicalTier).toBe('gtts');
    expect(a.key).toContain('a01-shino');
    expect(a.key).toContain(CHOICE);
    expect(resolveVoiceLockIdentity('a02-shibu', 'en', CHOICE).key).not.toBe(a.key);
  });

  it('Cantonese: HiuMaan is a gTTS-canonical identity; HiuGaai is Edge-only', () => {
    const yue = selectTtsButtons('yue');
    const hiuMaan = yue.find((b) => b.edgeVoiceId === 'zh-HK-HiuMaanNeural')!;
    const hiuGaai = yue.find((b) => b.edgeVoiceId === 'zh-HK-HiuGaaiNeural')!;
    expect(hiuMaan).toBeTruthy();
    expect(hiuGaai).toBeTruthy();
    const m = resolveVoiceLockIdentity('a01-shino', 'yue', hiuMaan.id);
    const g = resolveVoiceLockIdentity('a01-shino', 'yue', hiuGaai.id);
    expect(m.edgeVoiceId).toBe('zh-HK-HiuMaanNeural');
    expect(m.canonicalTier).toBe('gtts');
    expect(g.edgeVoiceId).toBe('zh-HK-HiuGaaiNeural');
    expect(g.canonicalTier).toBe('edge');
  });

  it('male pins lock to their real male Edge speaker', () => {
    const male = resolveVoiceLockIdentity('a01-shino', 'yue', 'edge:zh-HK-WanLungNeural');
    expect(male.deliveryGender).toBe('male');
    expect(male.edgeVoiceId).toBe('zh-HK-WanLungNeural');
    expect(male.canonicalTier).toBe('edge');
  });

  it('first audible tier wins the runtime pin and never gets overwritten', () => {
    resetVoiceLockForTests();
    const id = resolveVoiceLockIdentity('a01-shino', 'en', CHOICE);
    expect(pinnedVoiceTier(id)).toBeNull();
    expect(pinVoiceTier(id, 'gtts')).toBe('gtts');
    // A later transient success on another tier cannot hijack the lock.
    expect(pinVoiceTier(id, 'edge')).toBe('gtts');
    expect(pinnedVoiceTier(id)).toBe('gtts');
    const other = resolveVoiceLockIdentity('a02-shibu', 'en', CHOICE);
    expect(pinnedVoiceTier(other)).toBeNull();
    resetVoiceLockForTests();
    expect(pinnedVoiceTier(id)).toBeNull();
  });

  it('locked hops restrict to one tier and fail closed when that tier is unavailable', () => {
    expect(hopsForVoiceLock(['gtts', 'edge', 'synth'], null)).toEqual(['gtts', 'edge', 'synth']);
    expect(hopsForVoiceLock(['gtts', 'edge', 'synth'], 'gtts')).toEqual(['gtts']);
    expect(hopsForVoiceLock(['gtts', 'edge', 'synth'], 'edge')).toEqual(['edge']);
    expect(hopsForVoiceLock(['gtts', 'edge', 'synth'], 'synth')).toEqual(['synth']);
    expect(hopsForVoiceLock(['gtts', 'synth'], 'edge')).toEqual([]);
    expect(hopsForVoiceLock(['edge'], 'gtts')).toEqual([]);
    expect(hopsForVoiceLock(['gtts', 'edge', 'synth'], 'openai')).toEqual([]);
  });
});

describe('waiting clips never voice another character', () => {
  it('matches the generated clip voices (script and runtime stay in lock-step)', () => {
    const script = read('scripts/generate-waiting-clips.mjs');
    for (const byGender of Object.values(WAITING_CLIP_VOICES)) {
      for (const voice of Object.values(byGender)) {
        expect(script, voice).toContain(voice);
      }
    }
  });

  it('HiuGaai / gTTS / OS identities cannot play the HiuMaan-baked wait clip', () => {
    const yue = selectTtsButtons('yue');
    const hiuMaan = yue.find((b) => b.edgeVoiceId === 'zh-HK-HiuMaanNeural')!;
    const hiuGaai = yue.find((b) => b.edgeVoiceId === 'zh-HK-HiuGaaiNeural')!;
    const gaai = resolveVoiceLockIdentity('a01-shino', 'yue', hiuGaai.id);
    expect(waitingClipMatchesVoice(gaai, 'edge')).toBe(false);
    expect(waitingClipMatchesVoice(gaai)).toBe(false);

    const maan = resolveVoiceLockIdentity('a01-shino', 'yue', hiuMaan.id);
    // Before any sound: canonical gTTS → wait clip must stay silent.
    expect(waitingClipMatchesVoice(maan)).toBe(false);
    expect(waitingClipMatchesVoice(maan, 'gtts')).toBe(false);
    // Relay actually spoke HiuMaan: the wait clip is now the SAME woman.
    expect(waitingClipMatchesVoice(maan, 'edge')).toBe(true);
    // Device synth is not HiuMaan even though the Edge id names her.
    expect(waitingClipMatchesVoice(maan, 'synth')).toBe(false);
  });

  it('male / other-locale locked Edge speakers match only their own baked clip', () => {
    const wanLung = resolveVoiceLockIdentity('a01-shino', 'yue', 'edge:zh-HK-WanLungNeural');
    expect(waitingClipMatchesVoice(wanLung, 'edge')).toBe(true);
    const xiaoyi = resolveVoiceLockIdentity('a01-shino', 'zh', 'edge:zh-CN-XiaoyiNeural');
    expect(waitingClipMatchesVoice(xiaoyi, 'edge')).toBe(false);
    const enGuy = resolveVoiceLockIdentity('a01-shino', 'en', 'edge:en-US-GuyNeural');
    expect(waitingClipMatchesVoice(enGuy, 'edge')).toBe(true);
  });
});

describe('runtime: same character keeps its voice across turns, failures and singing', () => {
  beforeEach(() => {
    h.gttsCalls.length = 0;
    h.edgeCalls.length = 0;
    h.gttsMode = 'ok';
    h.partialUsed = false;
    h.edgeShouldFail = false;
    resetVoiceLockForTests();
  });

  afterEach(async () => {
    const voice = await import('../lib/voice');
    const picks = await import('../lib/voice-picks');
    try { voice.stopSpeaking(); } catch { /* ignore */ }
    picks.resetVoicePicks();
    resetVoiceLockForTests();
  });

  async function withPicks(): Promise<typeof import('../lib/voice')> {
    const picks = await import('../lib/voice-picks');
    picks.resetVoicePicks();
    picks.saveVoicePick('en', CHOICE);
    return import('../lib/voice');
  }

  it('a gTTs-locked character stays gTTs when gTTs fails on the next turn — never Edge', async () => {
    const voice = await withPicks();
    voice.speak('First turn in the locked voice.', 'j213-a', 'en', undefined, undefined, 1, 0, { resumable: true });
    await flush();
    expect(h.gttsCalls).toHaveLength(1);
    expect(h.edgeCalls).toHaveLength(0);
    expect(h.gttsCalls[0]!.opts.tl).toBe('en-US');

    // New turn interrupts speech; the lock must survive.
    voice.stopSpeakingForInterrupt();
    h.gttsMode = 'fail';
    voice.speak('Second turn after a transient failure.', 'j213-a', 'en', undefined, undefined, 1, 0, { resumable: true });
    await flush();
    expect(h.gttsCalls).toHaveLength(2);
    expect(h.edgeCalls).toHaveLength(0);
  }, 20_000);

  it('an Edge-fallback lock stays Edge when gTTs recovers on the next turn', async () => {
    const voice = await withPicks();
    h.gttsMode = 'fail';
    voice.speak('First turn falls to the relay before any sound.', 'j213-b', 'en', undefined, undefined, 1, 0, { resumable: true });
    await flush();
    expect(h.edgeCalls).toHaveLength(1);
    expect(h.edgeCalls[0]!.opts.voiceId).toBe('en-US-JennyNeural');

    voice.stopSpeakingForInterrupt();
    h.gttsMode = 'ok';
    voice.speak('Second turn must not hop back to Google.', 'j213-b', 'en', undefined, undefined, 1, 0, { resumable: true });
    await flush();
    // Still only the initial failed gTTS probe — the locked turn never calls it.
    expect(h.gttsCalls).toHaveLength(1);
    expect(h.edgeCalls).toHaveLength(2);
  }, 20_000);

  it('a mid-line gTTs failure resumes the SAME Google speaker and never switches to Edge', async () => {
    const voice = await withPicks();
    h.gttsMode = 'partial';
    voice.speak('The first part is already spoken and the rest must resume here.', 'j213-c', 'en', undefined, undefined, 1, 0, { resumable: true });
    await flush();
    expect(h.gttsCalls.length).toBeGreaterThanOrEqual(2);
    expect(h.gttsCalls[1]!.opts.tl).toBe(h.gttsCalls[0]!.opts.tl);
    expect(h.gttsCalls[1]!.text).not.toBe(h.gttsCalls[0]!.text);
    expect(h.edgeCalls).toHaveLength(0);
  }, 20_000);

  it('one character pin never leaks to another character', async () => {
    const voice = await withPicks();
    voice.speak('Character A locks Google.', 'j213-d1', 'en', undefined, undefined, 1, 0, { resumable: true });
    await flush();
    expect(h.gttsCalls).toHaveLength(1);
    h.gttsMode = 'fail';
    voice.speak('Character B falls to the relay independently.', 'j213-d2', 'en', undefined, undefined, 1, 0, { resumable: true });
    await flush();
    expect(h.edgeCalls).toHaveLength(1);
    expect(h.edgeCalls[0]!.opts.voiceId).toBe('en-US-JennyNeural');
  }, 20_000);

  it('singing uses the same locked voice as chat instead of the Edge cast voice', async () => {
    const voice = await withPicks();
    voice.speak('Chat locks the character to Google first.', 'j213-e', 'en', undefined, undefined, 1, 0, { resumable: true });
    await flush();
    expect(h.gttsCalls).toHaveLength(1);
    voice.sing('la la la la', 'j213-e', 'en');
    await flush();
    expect(h.edgeCalls).toHaveLength(0);
    expect(h.gttsCalls).toHaveLength(2);
    expect(h.gttsCalls[1]!.opts.tl).toBe('en-US');
  }, 20_000);
});

describe('wiring: lock is enforced on live speak / sing / waiting seams', () => {
  const voiceSrc = read('lib/voice.ts');

  it('performSpeak computes one identity and restricts its hops to the pinned tier', () => {
    const perf = voiceSrc.slice(voiceSrc.indexOf('function performSpeak'), voiceSrc.indexOf('function performClip'));
    expect(perf).toContain('resolveVoiceLockIdentity(characterId, lang, voicePin)');
    expect(perf).toContain('hopsForVoiceLock(baseHops, pinnedVoiceTier(voiceIdentity))');
    expect(perf).toContain('pinVoiceTier(voiceIdentity, \'gtts\')');
    expect(perf).toContain('pinVoiceTier(voiceIdentity, \'edge\')');
    expect(perf).not.toContain('noteStickyTtsHop');
    // A started Edge/gTTS line cannot fall through to another speaker.
    expect(perf).toMatch(/if \(pinnedVoiceTier\(voiceIdentity\)\) \{\s*settle\(\);\s*return;\s*\}/);
  });

  it('the waiting seam checks the character voice against the baked clip speaker', () => {
    const wait = voiceSrc.slice(voiceSrc.indexOf('function enqueueWaitingLine'), voiceSrc.indexOf('let waitingPhaseController'));
    expect(wait).toContain('resolveVoiceLockIdentity(ctx.characterId, lang, waitPin)');
    expect(wait).toContain('waitingClipMatchesVoice(waitIdentity)');
    expect(wait.indexOf('waitingClipMatchesVoice(waitIdentity)')).toBeLessThan(wait.indexOf('waitingClipForSpokenLine'));
  });

  it('performSing resolves the same identity and obeys the runtime pin', () => {
    const sing = voiceSrc.slice(voiceSrc.indexOf('function performSing'), voiceSrc.indexOf('export function playPokeSfxPriority'));
    expect(sing).toContain('resolveVoiceLockIdentity(characterId, lang, voicePin)');
    expect(sing).toContain('hopsForVoiceLock(baseHops, pinnedVoiceTier(singIdentity))');
    expect(sing).toContain('pinVoiceTier(singIdentity');
  });
});
