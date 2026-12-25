/**
 * J-214 — smile / laugh / think MP3s for emotion express + more expressions.
 *
 * Covers:
 *  · every new expression MP3 exists on disk and catalog paths resolve;
 *  · emotion / felt-mood → expression mapping (incl. thinking cue);
 *  · per-character cooldown, one burst per turn, anti-repeat variety;
 *  · performSpeak wiring: leads with the recorded burst then TTS body,
 *    never for loading filler or poke neutralPitch, mute/SFX gates present;
 *  · ChatPanel reply/local lines opt in; idle/utility lines do not.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BURST_CLIP_KINDS,
  BURST_CLIP_LABEL,
  CLIP_LIBRARY,
  emotionKindForFile,
  listClipLibrary,
} from '../lib/voice-clips';
import { emotionClipPath } from '../lib/emotion-clip-picks';
import {
  EMOTION_EXPRESS_COOLDOWN_MS,
  EMOTION_EXPRESS_MIN,
  EMOTION_EXPRESS_POOLS,
  chooseEmotionExpression,
  emotionExpressStateForTests,
  noteEmotionExpression,
  replySuggestsThinking,
  resetEmotionExpressForTests,
} from '../lib/emotion-express';
import { criticalChatAudioPaths } from '../lib/early-audio-preload';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => fs.readFileSync(path.join(here, rel), 'utf8');

const EXPRESS_KINDS = ['laugh', 'smile', 'think', 'chuckle', 'gasp', 'aww', 'sigh'] as const;
const LANGS = ['yue', 'zh', 'ja', 'en'] as const;
const GENDERS = ['female', 'male'] as const;

describe('J-214 emotion-express clips on disk and in the catalog', () => {
  it('ships smile / laugh / think and the new bursts for every locale + gender (>1.5 KB)', () => {
    for (const lang of LANGS) {
      for (const gender of GENDERS) {
        for (const kind of EXPRESS_KINDS) {
          const rel = `/voice-clips/${lang}/${gender}/${kind}.mp3`;
          const file = path.resolve(here, '../public', rel.slice(1));
          expect(fs.existsSync(file), rel).toBe(true);
          expect(fs.statSync(file).size, rel).toBeGreaterThan(1500);
          expect(emotionClipPath('j214-no-pick', lang, gender, kind)).toBe(rel);
        }
      }
    }
  });

  it('adds the new expression kinds to BURST_CLIP_KINDS and labels all four languages', () => {
    for (const kind of ['chuckle', 'gasp', 'aww', 'sigh', 'think']) {
      expect(BURST_CLIP_KINDS).toContain(kind);
    }
    for (const lang of LANGS) {
      for (const kind of ['chuckle', 'gasp', 'aww', 'sigh', 'think'] as const) {
        expect(BURST_CLIP_LABEL[lang][kind].length, `${lang}/${kind}`).toBeGreaterThan(0);
      }
    }
    expect(emotionKindForFile('think.mp3')).toBe('think');
    expect(emotionKindForFile('chuckle.mp3')).toBe('chuckle');
    expect(emotionKindForFile('gasp.mp3')).toBe('gasp');
    expect(emotionKindForFile('aww.mp3')).toBe('aww');
    // Existing select-board numbering must not shift.
    expect(listClipLibrary()).toHaveLength(110);
    expect(CLIP_LIBRARY.yue.female).toContain('laugh.mp3');
  });

  it('warms this locale/gender smile / laugh / think paths in the early preload', () => {
    for (const lang of LANGS) {
      const paths = criticalChatAudioPaths(lang, 'male');
      expect(paths).toContain(`/voice-clips/${lang}/male/smile.mp3`);
      expect(paths).toContain(`/voice-clips/${lang}/male/laugh.mp3`);
      expect(paths).toContain(`/voice-clips/${lang}/male/think.mp3`);
      expect(paths.some((p) => /\/um_long\.mp3$/.test(p))).toBe(false);
    }
  });
});

describe('J-214 emotion → expression policy', () => {
  beforeEach(() => resetEmotionExpressForTests());

  it('maps felt / core emotions to appropriate expressions', () => {
    const pick = (hints: Record<string, number>, id = 'j214-map') => {
      resetEmotionExpressForTests();
      return chooseEmotionExpression({ characterId: id, hints, now: 1_000 });
    };
    expect(pick({ joy: 0.9 })).toBe('laugh');
    expect(pick({ happy: 0.9 })).toBe('laugh');
    expect(pick({ excitement: 0.9 })).toBe('laugh');
    expect(pick({ surprise: 0.8 })).toBe('wow');
    expect(pick({ fear: 0.7 })).toBe('gasp');
    expect(pick({ sadness: 0.8 })).toBe('sigh');
    expect(pick({ love: 0.8 })).toBe('smile');
    expect(pick({ confusion: 0.7 })).toBe('think');
    expect(pick({ curiosity: 0.7 })).toBe('think');
    expect(pick({ contentment: 0.7 })).toBe('smile');
    expect(pick({ relief: 0.7 })).toBe('sigh');
    expect(pick({ embarrassment: 0.7 })).toBe('giggle');
  });

  it('every pool entry is a real recorded express clip (never loading "um")', () => {
    for (const [emotion, pool] of Object.entries(EMOTION_EXPRESS_POOLS)) {
      expect(pool.length, emotion).toBeGreaterThan(0);
      for (const kind of pool) {
        expect(BURST_CLIP_KINDS).toContain(kind);
        expect(kind).not.toBe('um');
      }
    }
  });

  it('soft emotion below the threshold stays silent; normal text does not trigger think', () => {
    expect(chooseEmotionExpression({ characterId: 'j214-soft', hints: { joy: 0.2 }, now: 1_000 })).toBeNull();
    expect(EMOTION_EXPRESS_MIN).toBeGreaterThan(0.5);
    expect(chooseEmotionExpression({
      characterId: 'j214-neutral',
      hints: { neutral: 0.9 },
      text: 'The weather is nice today.',
      now: 1_000,
    })).toBeNull();
    expect(replySuggestsThinking('The weather is nice today.')).toBe(false);
    expect(replySuggestsThinking('Hmm, let me think about that.')).toBe(true);
  });

  it('a quiet pondering reply may lead with the think hmm burst', () => {
    const kind = chooseEmotionExpression({
      characterId: 'j214-think',
      hints: {},
      text: '等我諗下，呢件事好有趣。',
      now: 1_000,
    });
    expect(kind).toBe('think');
  });

  it('cooldown allows one expression per window and variety prevents an immediate repeat', () => {
    const first = chooseEmotionExpression({ characterId: 'j214-cd', hints: { joy: 0.9 }, now: 100_000 });
    expect(first).toBe('laugh');
    // Same instant / inside the cooldown window → no second burst.
    expect(chooseEmotionExpression({ characterId: 'j214-cd', hints: { joy: 0.9 }, now: 100_000 })).toBeNull();
    expect(chooseEmotionExpression({
      characterId: 'j214-cd',
      hints: { joy: 0.9 },
      now: 100_000 + EMOTION_EXPRESS_COOLDOWN_MS - 1,
    })).toBeNull();
    // After the cooldown, the next happy beat picks a different take.
    const second = chooseEmotionExpression({
      characterId: 'j214-cd',
      hints: { joy: 0.9 },
      now: 100_000 + EMOTION_EXPRESS_COOLDOWN_MS,
    });
    expect(second).not.toBeNull();
    expect(second).not.toBe(first);
    expect(emotionExpressStateForTests('j214-cd')?.lastKind).toBe(second);
    // Another companion is not blocked by this character's cooldown.
    expect(chooseEmotionExpression({ characterId: 'j214-other', hints: { joy: 0.9 }, now: 100_000 })).toBe('laugh');
  });

  it('never repeats the last external burst (e.g. playLaughBurst)', () => {
    noteEmotionExpression('j214-funny', 'laugh', 50_000);
    expect(chooseEmotionExpression({
      characterId: 'j214-funny',
      hints: { joy: 0.9 },
      now: 50_000 + EMOTION_EXPRESS_COOLDOWN_MS,
    })).not.toBe('laugh');
  });
});

// ---- performSpeak integration (serial queue + recorded burst lead) ----------

interface SpeechCall {
  text: string;
  opts: Record<string, unknown>;
}
const gttsCalls: SpeechCall[] = [];
const clipCalls: string[] = [];

vi.mock('../lib/gtts', () => ({
  PITCH_BIAS_MALE: 0.64,
  PITCH_BIAS_FEMALE: 1.30,
  GTTS_PITCH_BIAS_MIN: 0.38,
  GTTS_PITCH_BIAS_MAX: 1.72,
  GTTS_YUE_MALE_PACE_FLOOR: 0.38,
  stopGtts: () => {},
  speakGtts: (text: string, opts: Record<string, unknown>) => {
    gttsCalls.push({ text, opts });
    (opts.onPlaying as (() => void) | undefined)?.();
    return Promise.resolve();
  },
}));

vi.mock('../lib/edge-tts', () => ({
  speakEdge: () => Promise.reject(new Error('edge blocked')),
  stopEdge: () => {},
  getTtsProxy: () => null,
  resolveEdgeVoice: () => 'stub',
  edgeEndpointsDead: () => true,
}));

vi.mock('../lib/sfx', () => ({
  sfxEnabled: () => true,
  sfxVoiceHold: () => {},
  sfxVoiceRelease: () => {},
  resumeSfxContext: () => {},
}));

vi.mock('../lib/play-voice-clip', () => ({
  isVoiceClipPlaying: () => false,
  playGestureClipSync: () => {},
  playVoiceClip: (file: string) => {
    clipCalls.push(file);
    return Promise.resolve();
  },
  playVoiceClipOverlay: () => {},
  stopVoiceClip: () => {},
}));

async function settle(): Promise<void> {
  for (let i = 0; i < 12; i += 1) await Promise.resolve();
  await vi.advanceTimersByTimeAsync(40);
}

beforeEach(() => {
  vi.useFakeTimers();
  gttsCalls.length = 0;
  clipCalls.length = 0;
  resetEmotionExpressForTests();
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  resetEmotionExpressForTests();
});

describe('J-214 emotion-express wiring in performSpeak', () => {
  it('leads a joyful reply with the recorded burst, then speaks the real body', async () => {
    const voice = await import('../lib/voice');
    voice.speak('The real answer is here.', 'j214-voice-a', 'en', { joy: 0.95 }, undefined, 1, 0, {
      emotionExpress: true,
    });
    await settle();
    expect(clipCalls).toHaveLength(1);
    expect(clipCalls[0]).toMatch(/\/voice-clips\/(en|universal)\/(female|male)\/(laugh|smile|giggle|chuckle)\.mp3$/);
    expect(gttsCalls.some((c) => /real answer/i.test(c.text))).toBe(true);
    // The verbal interjection is replaced by the non-verbal clip — no "ah!"
    // or laugh word is prepended to the spoken/caption text.
    expect(gttsCalls.every((c) => !/\bah!|haha|hehe/i.test(c.text))).toBe(true);
  }, 30_000);

  it('cooldown stops a second reply from stacking another burst', async () => {
    const voice = await import('../lib/voice');
    voice.speak('The real answer is here.', 'j214-voice-b', 'en', { joy: 0.95 }, undefined, 1, 0, {
      emotionExpress: true,
    });
    await settle();
    expect(clipCalls).toHaveLength(1);
    clipCalls.length = 0;
    gttsCalls.length = 0;
    voice.stopSpeaking();

    voice.speak('Another happy answer is here.', 'j214-voice-b', 'en', { joy: 0.95 }, undefined, 1, 0, {
      emotionExpress: true,
    });
    await settle();
    expect(clipCalls).toEqual([]);
    expect(gttsCalls.some((c) => /Another happy answer/i.test(c.text))).toBe(true);
  }, 30_000);

  it('one reply turn (shared utterance) never gets a second expression on its remainder', async () => {
    const voice = await import('../lib/voice');
    const utterance = voice.beginSpeechUtterance('en');
    voice.speak('The first happy sentence is here.', 'j214-voice-turn', 'en', { joy: 0.95 }, undefined, 1, 0, {
      emotionExpress: true,
      utterance,
    });
    await settle();
    expect(clipCalls).toHaveLength(1);
    clipCalls.length = 0;
    // Clear cooldown to prove the TURN guard alone blocks the remainder chunk.
    resetEmotionExpressForTests();
    voice.stopSpeaking();
    voice.speak('And this remainder continues the same reply.', 'j214-voice-turn', 'en', { joy: 0.95 }, undefined, 1, 0, {
      emotionExpress: true,
      utterance,
    });
    await settle();
    expect(clipCalls).toEqual([]);
  }, 30_000);

  it('plays the think mp3 for a confusion / pondering reply', async () => {
    const voice = await import('../lib/voice');
    voice.speak('Let me think about that for a moment.', 'j214-voice-c', 'ja', { confusion: 0.8 }, undefined, 1, 0, {
      emotionExpress: true,
    });
    await settle();
    expect(clipCalls).toHaveLength(1);
    expect(clipCalls[0]).toMatch(/\/voice-clips\/ja\/(female|male)\/think\.mp3$/);
    expect(gttsCalls.some((c) => /Let me think/i.test(c.text))).toBe(true);
  }, 30_000);

  it('loading filler stubs stay silent — no think clip and no TTS', async () => {
    const voice = await import('../lib/voice');
    voice.speak('um…… let me think.', 'j214-voice-d', 'en', { joy: 0.95 }, undefined, 1, 0, {
      emotionExpress: true,
    });
    await settle();
    expect(clipCalls).toEqual([]);
    expect(gttsCalls).toEqual([]);
  }, 30_000);

  it('poke neutralPitch never gains an emotion burst', async () => {
    const voice = await import('../lib/voice');
    voice.speak('Whoa, that tickles. Hold on.', 'j214-voice-e', 'en', { surprise: 0.6 }, undefined, 1, 0, {
      emotionExpress: true,
      neutralPitch: true,
    });
    await settle();
    expect(clipCalls).toEqual([]);
    expect(gttsCalls.some((c) => /Whoa, that tickles/i.test(c.text))).toBe(true);
  }, 30_000);

  it('utility lines without emotionExpress opt-in do not add a new burst', async () => {
    const voice = await import('../lib/voice');
    voice.speak('The answer is here.', 'j214-voice-f', 'en', { joy: 0.95 }, undefined, 1, 0);
    await settle();
    // No recorded clip lead for an unopt-ed line (old spoken tic stays TTS).
    expect(clipCalls).toEqual([]);
    expect(gttsCalls.length).toBeGreaterThan(0);
  }, 30_000);

  it('voices and local reply paths opt in; idle lines and poke stay out; gates remain', () => {
    const voiceSrc = read('../lib/voice.ts');
    const chatSrc = read('../components/ChatPanel.tsx');
    expect(voiceSrc).toContain('chooseEmotionExpression');
    expect(voiceSrc).toContain('expressKind = chooseEmotionExpression');
    expect(voiceSrc).toContain('sentenceLead');
    expect(voiceSrc).toContain('emotionExpress');
    expect(voiceSrc).toContain('sfxEnabled()');
    expect(voiceSrc).toContain('if (!text || !voiceOutputAllowed()) { settle(); return; }');
    expect(voiceSrc).toContain('noteEmotionExpression(characterId, \'laugh\')');
    expect(voiceSrc).toContain('expressedUtterances');
    expect(voiceSrc).toContain('const caption = leadKind && tic ? tic.text : text;');
    expect(chatSrc).toContain('emotionExpress: !opts?.idle && opts?.history !== false');
    expect(chatSrc).toMatch(/withUtterance\(\{ resumable: true, emotionExpress: true \}, utterance\)/);
    // J-219 reconciliation: J-211 removed the speculative onPartial speech
    // (the old `withUtterance(..., replyUtterance)` call inside onPartial), so
    // the reply utterance is now wrapped once per speakReply call through the
    // `utterance` parameter above. `replyUtterance` still exists and is passed
    // to both final reply paths; never re-add speculative streaming speech.
    expect(chatSrc).toContain('const replyUtterance = beginSpeechUtterance(lang);');
    expect(chatSrc).toMatch(/speakReply\([\s\S]{0,120}?replyUtterance\s*\)/);
    expect(chatSrc).not.toMatch(/withUtterance\(\{ resumable: true, emotionExpress: true \}, replyUtterance\)/);
  });
});
