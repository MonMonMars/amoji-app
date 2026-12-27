/**
 * J-226 — a Japanese reply in a Cantonese room must be spoken in Japanese.
 *
 * Owner report (Pixel/Designer, 2026-12-27, Cantonese chat room, character
 * 岡本 麻由):
 *   "I asked Japanese in Cantonese chat room: はじめましてよろしくお願いします。
 *    It reply my in Japanese but no voice out at all:
 *    岡本 麻由
 *    はじめまして
 *    よろしくお願いします！"
 *
 * Mechanism proved here:
 *   - `speak()`/`performSpeak()` used the ROOM language (`yue`) for the TTS
 *     language and the J-213 voice identity. The character's Cantonese identity
 *     (Edge zh-HK-HiuMaanNeural / gTTS tl=yue) cannot speak kana; once that
 *     Cantonese identity was pinned to Edge on an earlier turn, J-213's
 *     fail-closed rule settled the Japanese line silently.
 *   - Now kana-bearing text is spoken in Japanese with the character's own
 *     Japanese identity (one voice per character per language, stable across
 *     turns, independent of the room-language tier pin); Cantonese / Mandarin /
 *     English lines in the same room keep the room language exactly as before.
 *   - `fitAssistantReply` / `preferSelectedScript` / `polishCantoneseReply` no
 *     longer run Chinese S/T conversion or Cantonese shaping over Japanese text.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  resetVoiceLockForTests,
  pinnedVoiceTier,
  resolveVoiceLockIdentity,
} from '../lib/voice-lock';
import {
  hasJapaneseKana,
  replySpeechLang,
} from '../lib/reply-speech-lang';
import { fitAssistantReply } from '../lib/spoken-lang';
import { preferSelectedScript } from '../lib/cjk-script';
import { shapeCompanionReply } from '../lib/reply-shape';

/** 岡本 麻由 (female) — the character from the owner report. */
const CHAR = 'a274-maidswimsuitcosplay';
/** A second, different character — must never share CHAR's voice pin. */
const OTHER = 'a01-shino';

const JP_LINE = 'はじめまして よろしくお願いします！';

const h = vi.hoisted(() => ({
  gttsCalls: [] as Array<{ text: string; opts: Record<string, unknown> }>,
  edgeCalls: [] as Array<{ text: string; opts: Record<string, unknown> }>,
  gttsMode: 'ok' as 'ok' | 'fail',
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

beforeEach(() => {
  h.gttsCalls.length = 0;
  h.edgeCalls.length = 0;
  h.gttsMode = 'ok';
  h.edgeShouldFail = false;
  resetVoiceLockForTests();
});

afterEach(async () => {
  const voice = await import('../lib/voice');
  const picks = await import('../lib/voice-picks');
  try { voice.stopSpeaking(); } catch { /* ignore */ }
  voice.resetFinishedLineForTests();
  picks.resetVoicePicks();
  resetVoiceLockForTests();
});

describe('reply speech language (pure)', () => {
  it('detects kana and only kana', () => {
    expect(hasJapaneseKana('はじめまして よろしくお願いします！')).toBe(true);
    expect(hasJapaneseKana('こんにちは')).toBe(true);
    expect(hasJapaneseKana('カタカナ')).toBe(true);
    expect(hasJapaneseKana('ｱｲｳ')).toBe(true);
    expect(hasJapaneseKana('我係岡本麻由')).toBe(false);
    expect(hasJapaneseKana('你好，今天天氣很好')).toBe(false);
    expect(hasJapaneseKana('Hello there!')).toBe(false);
    // Middle dot and long-vowel mark alone are not kana.
    expect(hasJapaneseKana('中・文ー')).toBe(false);
  });

  it('Japanese text in any room is spoken in Japanese; other lines keep the room language', () => {
    expect(replySpeechLang(JP_LINE, 'yue')).toBe('ja');
    expect(replySpeechLang(JP_LINE, 'zh')).toBe('ja');
    expect(replySpeechLang(JP_LINE, 'en')).toBe('ja');
    expect(replySpeechLang(JP_LINE, 'ja')).toBe('ja');
    expect(replySpeechLang('我今日好開心呀', 'yue')).toBe('yue');
    expect(replySpeechLang('我今日好开心', 'zh')).toBe('zh');
    expect(replySpeechLang('Hello, how are you?', 'en')).toBe('en');
    // An English reply inside a Cantonese room keeps the room selection.
    expect(replySpeechLang('Hello, how are you?', 'yue')).toBe('yue');
    // Mixed Cantonese + Japanese: kana present -> Japanese speech.
    expect(replySpeechLang('好呀！はじめまして', 'yue')).toBe('ja');
    // A Japanese room with no kana (names/numbers) stays Japanese.
    expect(replySpeechLang('岡本 麻由', 'ja')).toBe('ja');
  });

  it('keeps Japanese script intact through reply shaping in a Cantonese room', () => {
    const jp = '今日は会議に行きます。よろしくお願いします！';
    // Without the guard, toTraditional would rewrite 会 -> 會 and Cantonese
    // word swaps could rewrite kanji. Japanese must pass through untouched.
    expect(fitAssistantReply(jp, 'yue')).toBe(jp);
    expect(fitAssistantReply(JP_LINE, 'yue')).toBe(JP_LINE);
    expect(preferSelectedScript(jp, 'yue')).toBe(jp);
    expect(shapeCompanionReply(JP_LINE, { language: 'yue' })).toBe(JP_LINE);
    // Existing Cantonese / Mandarin shaping still works.
    expect(fitAssistantReply('今天天气怎么样？', 'yue')).toMatch(/今日/);
    expect(preferSelectedScript('我喜欢这首歌', 'zh')).toBe('我喜歡這首歌');
  });

  it('resolves the character Japanese identity separately from its Cantonese identity', async () => {
    const picks = await import('../lib/voice-picks');
    picks.resetVoicePicks();
    const jaChoice = picks.effectiveVoiceChoiceId('ja', CHAR);
    const yueChoice = picks.effectiveVoiceChoiceId('yue', CHAR);
    const ja = resolveVoiceLockIdentity(CHAR, 'ja', jaChoice);
    const again = resolveVoiceLockIdentity(CHAR, 'ja', jaChoice);
    const yue = resolveVoiceLockIdentity(CHAR, 'yue', yueChoice);
    expect(ja).toEqual(again);
    expect(ja.lang).toBe('ja');
    expect(ja.gttsTl).toBe('ja');
    expect(ja.edgeVoiceId).toBe('ja-JP-NanamiNeural');
    expect(ja.canonicalTier).toBe('gtts');
    expect(ja.key).toContain('|ja|');
    expect(ja.key).not.toBe(yue.key);
    expect(yue.gttsTl).toBe('yue');
    // Different characters keep separate Japanese identity keys.
    expect(resolveVoiceLockIdentity(OTHER, 'ja', jaChoice).key).not.toBe(ja.key);
  });
});

describe('runtime: Japanese reply in a Cantonese room is voiced in Japanese', () => {
  it('requests Japanese TTS for the reply and never drops it (room pin is yue)', async () => {
    const voice = await import('../lib/voice');
    const picks = await import('../lib/voice-picks');
    picks.resetVoicePicks();

    // ChatPanel.send: one utterance per reply opened in the ROOM language, its
    // pin captured immediately (this is exactly what a yue room does).
    const utterance = voice.beginSpeechUtterance('yue');
    voice.captureSpeechUtterancePin(utterance, CHAR);
    expect(utterance.voicePin).toBe(picks.effectiveVoiceChoiceId('yue', CHAR));

    voice.speak(
      JP_LINE,
      CHAR,
      'yue',
      undefined,
      undefined,
      1,
      0,
      voice.withUtterance({ resumable: true, emotionExpress: true }, utterance),
    );
    await flush();

    expect(h.gttsCalls).toHaveLength(1);
    expect(h.gttsCalls[0]!.text).toContain('はじめまして');
    expect(h.gttsCalls[0]!.opts.lang).toBe('ja');
    expect(h.gttsCalls[0]!.opts.tl).toBe('ja');
    // The Japanese chain starts on gTTS; no Cantonese Edge voice was asked.
    expect(h.edgeCalls).toHaveLength(0);
    // Voice lock pinned the Japanese identity (not the room-language one).
    const jaId = resolveVoiceLockIdentity(CHAR, 'ja', picks.effectiveVoiceChoiceId('ja', CHAR));
    const yueId = resolveVoiceLockIdentity(CHAR, 'yue', picks.effectiveVoiceChoiceId('yue', CHAR));
    expect(pinnedVoiceTier(jaId)).toBe('gtts');
    expect(pinnedVoiceTier(yueId)).toBeNull();
  }, 20_000);

  it('a Cantonese Edge lock does not silence a Japanese reply (no silent drop)', async () => {
    const voice = await import('../lib/voice');
    const picks = await import('../lib/voice-picks');
    picks.resetVoicePicks();

    // Earlier Cantonese turn: the yue female chain starts on Edge (HiuMaan)
    // and pins that tier for the character's Cantonese identity.
    voice.speak('我今日好開心呀！', CHAR, 'yue', undefined, undefined, 1, 0, { resumable: true });
    await flush();
    expect(h.edgeCalls).toHaveLength(1);
    expect(h.edgeCalls[0]!.opts.lang).toBe('yue');
    expect(h.edgeCalls[0]!.opts.voiceId).toBe('zh-HK-HiuMaanNeural');
    const yueId = resolveVoiceLockIdentity(CHAR, 'yue', picks.effectiveVoiceChoiceId('yue', CHAR));
    expect(pinnedVoiceTier(yueId)).toBe('edge');

    // New turn: Japanese reply in the same yue room. It must be voiced in
    // Japanese — not failed closed behind the yue Edge lock.
    voice.stopSpeakingForInterrupt();
    voice.speak(JP_LINE, CHAR, 'yue', undefined, undefined, 1, 0, { resumable: true });
    await flush();
    expect(h.gttsCalls).toHaveLength(1);
    expect(h.gttsCalls[0]!.opts.lang).toBe('ja');
    expect(h.gttsCalls[0]!.opts.tl).toBe('ja');
    expect(h.edgeCalls).toHaveLength(1);
    const jaId = resolveVoiceLockIdentity(CHAR, 'ja', picks.effectiveVoiceChoiceId('ja', CHAR));
    expect(pinnedVoiceTier(jaId)).toBe('gtts');
    expect(pinnedVoiceTier(yueId)).toBe('edge');
  }, 20_000);

  it('the same character keeps the same Japanese voice across turns (voice lock)', async () => {
    const voice = await import('../lib/voice');
    const picks = await import('../lib/voice-picks');
    picks.resetVoicePicks();

    voice.speak(JP_LINE, CHAR, 'yue', undefined, undefined, 1, 0, { resumable: true });
    await flush();
    expect(h.gttsCalls).toHaveLength(1);
    expect(h.gttsCalls[0]!.opts.tl).toBe('ja');

    voice.stopSpeakingForInterrupt();
    // A transient gTTS failure on the next Japanese turn must stay on the
    // locked gTTS Japanese speaker — never hop to another voice or go silent
    // mid-session.
    h.gttsMode = 'fail';
    voice.speak('はじめまして また会いました！', CHAR, 'yue', undefined, undefined, 1, 0, { resumable: true });
    await flush();
    expect(h.gttsCalls).toHaveLength(2);
    expect(h.gttsCalls[1]!.opts.lang).toBe('ja');
    expect(h.gttsCalls[1]!.opts.tl).toBe('ja');
    expect(h.edgeCalls).toHaveLength(0);
  }, 20_000);

  it('another character falls back to its own Japanese voice identity', async () => {
    const voice = await import('../lib/voice');
    const picks = await import('../lib/voice-picks');
    picks.resetVoicePicks();

    voice.speak(JP_LINE, CHAR, 'yue', undefined, undefined, 1, 0, { resumable: true });
    await flush();
    expect(h.gttsCalls).toHaveLength(1);
    const charId = resolveVoiceLockIdentity(CHAR, 'ja', picks.effectiveVoiceChoiceId('ja', CHAR));
    expect(pinnedVoiceTier(charId)).toBe('gtts');

    voice.stopSpeakingForInterrupt();
    h.gttsMode = 'fail';
    voice.speak('はじめまして よろしくお願いします！', OTHER, 'yue', undefined, undefined, 1, 0, { resumable: true });
    await flush();
    // OTHER's Japanese identity was unpinned, so it may fall back to the
    // Japanese Edge speaker on its OWN identity — never CHAR's locked pin.
    expect(h.gttsCalls).toHaveLength(2);
    expect(h.gttsCalls[1]!.opts.lang).toBe('ja');
    expect(h.edgeCalls).toHaveLength(1);
    expect(h.edgeCalls[0]!.opts.lang).toBe('ja');
    expect(h.edgeCalls[0]!.opts.voiceId).toBe('ja-JP-NanamiNeural');
    const otherId = resolveVoiceLockIdentity(OTHER, 'ja', picks.effectiveVoiceChoiceId('ja', OTHER));
    expect(otherId.key).not.toBe(charId.key);
    expect(pinnedVoiceTier(otherId)).toBe('edge');
    expect(pinnedVoiceTier(charId)).toBe('gtts');
  }, 20_000);

  it('non-Japanese replies in a Cantonese room keep the Cantonese voice', async () => {
    const voice = await import('../lib/voice');
    const picks = await import('../lib/voice-picks');
    picks.resetVoicePicks();
    // Force the yue chain past Edge to the MP3 tier so `tl` is observable.
    h.edgeShouldFail = true;

    voice.speak('我今日好開心呀！', CHAR, 'yue', undefined, undefined, 1, 0, { resumable: true });
    await flush();
    expect(h.gttsCalls).toHaveLength(1);
    expect(h.gttsCalls[0]!.opts.lang).toBe('yue');
    expect(h.gttsCalls[0]!.opts.tl).toBe('yue');

    voice.stopSpeakingForInterrupt();
    h.gttsMode = 'fail';
    // An English reply in the Cantonese room still follows the room language
    // (unchanged behaviour); it is not reclassified as Japanese.
    voice.speak('Hello, how are you today?', CHAR, 'yue', undefined, undefined, 1, 0, { resumable: true });
    await flush();
    expect(h.gttsCalls).toHaveLength(2);
    expect(h.gttsCalls[1]!.opts.lang).toBe('yue');
  }, 20_000);
});
