/**
 * J-191 — finish and harden the J-189 caption / loading / voice stream.
 *
 * Pins:
 *   1. heard caption restore covers Whisper's paraphrase family for the two
 *      owner asks, and never rewrites unrelated speech or typed text;
 *   2. eye-colour (Mayu blue), favourite-star and commercial-song asks are
 *      answered locally in the wider spoken wordings (對眼 / 鍾意 / 米高積臣 …);
 *   3. the pre-baked waiting MP3s are warmed as real audio elements on desktop
 *      and ride the gesture-primed pooled element on iPhone (a 2 s timer has no
 *      tap of its own to unlock a cold `new Audio`);
 *   4. the waiting clip cut is scoped to its own session and a poke cuts a
 *      playing waiting clip instead of layering over it.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { restoreYueHeardCaption } from '../lib/yue-heard-caption';
import {
  isCommercialSongAsk,
  isEyeColorAsk,
  isFavoriteStarAsk,
  serveCompanionLocalTurn,
} from '../lib/companion-local-asks';
import { commitHeardCaption } from '../lib/caption-commit';

const ROOT = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8');

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

describe('J-191 heard caption restore — paraphrase family', () => {
  it('restores eye-colour and favourite-star Mandarin twists to his Cantonese', () => {
    for (const twisted of [
      '你的眼睛是什么颜色?',
      '你的眼睛是什麼顏色?',
      '你的眼是什么颜色？',
      '你的眼珠是甚麼顏色',
      '你的眼睛係咩顏色',
      '你眼睛什么颜色呀',
      '你的眼睛是什么颜色的。',
    ]) {
      expect(restoreYueHeardCaption(twisted, 'yue'), twisted).toBe('你隻眼係咩顏色？');
    }
    for (const twisted of [
      '你喜欢哪个明星或者歌手?',
      '你喜歡哪個明星或者歌手？',
      '你有没有喜欢哪个明星或者歌手呀?',
      '你喜歡哪個明星或歌手',
      '你有喜欢哪个明星或者歌手吗',
      '你有沒有鍾意邊個明星或者歌手',
    ]) {
      expect(restoreYueHeardCaption(twisted, 'yue'), twisted).toBe('你有冇喜歡邊個明星或者歌手？');
    }
  });

  it('leaves other speech and every non-yue / typed path untouched', () => {
    // J-198: Whisper's Mandarin weather rewrite is restored to spoken Cantonese.
    expect(restoreYueHeardCaption('今天天气怎么样?', 'yue')).toBe('今日天氣點樣？');
    expect(restoreYueHeardCaption('你今日食咗飯未？', 'yue')).toBe('你今日食咗飯未？');
    expect(restoreYueHeardCaption('你隻眼係咩顏色？', 'yue')).toBe('你隻眼係咩顏色？');
    expect(restoreYueHeardCaption('你的眼睛是什么颜色?', 'zh')).toBe('你的眼睛是什么颜色?');
    expect(restoreYueHeardCaption('What colour are your eyes?', 'yue')).toBe('What colour are your eyes?');
    expect(commitHeardCaption('你的眼睛是什么颜色?')).toBe('你的眼睛是什么颜色?');
  });
});

describe('J-191 local asks — wider spoken wordings', () => {
  it('eye colour: 對眼 / 眼珠 / Mandarin twist all hit the blue look card', () => {
    for (const ask of [
      '你隻眼係咩顏色？',
      '你對眼係咩顏色呀？',
      '你對眼係咩色？',
      '你的眼睛是什么颜色?',
      '你的眼珠是甚麼顏色？',
      'What colour are your eyes?',
    ]) {
      expect(isEyeColorAsk(ask), ask).toBe(true);
      const turn = serveCompanionLocalTurn({ text: ask, lang: 'yue', characterId: 'a274-maidswimsuitcosplay' });
      expect(turn?.kind, ask).toBe('eyes');
      expect(turn?.line).toContain('藍色');
    }
    // A statement about an unrelated eye/colour does not become the eye card.
    expect(isEyeColorAsk('我今日眼睛好攰')).toBe(false);
  });

  it('favourite star: 鍾意 wording is answered locally', () => {
    for (const ask of [
      '你有冇喜歡邊個明星或者歌手呀？',
      '你有冇鍾意邊個明星或者歌手呀？',
      '你喜欢哪个明星或者歌手?',
    ]) {
      expect(isFavoriteStarAsk(ask), ask).toBe(true);
      const turn = serveCompanionLocalTurn({ text: ask, lang: 'yue', characterId: 'a274-maidswimsuitcosplay' });
      expect(turn?.kind, ask).toBe('favorite');
    }
  });

  it('commercial songs: all Michael Jackson transliterations and dropped verbs refuse promptly', () => {
    for (const ask of [
      '可不可以帮我播Michael Jackson 的歌呀?',
      '可不可以帮我播迈克尔杰克逊的歌呀?',
      '可不可以幫我播米高積臣啲歌呀?',
      '播米高積遜嘅歌',
      '麥可傑克森的歌曲',
      'Michael Jackson 的歌',
      'play a Taylor Swift song',
      '周杰倫的歌',
    ]) {
      expect(isCommercialSongAsk(ask), ask).toBe(true);
      const turn = serveCompanionLocalTurn({ text: ask, lang: 'yue', characterId: 'a274-maidswimsuitcosplay' });
      expect(turn?.kind, ask).toBe('commercial-song');
      expect(turn?.line).toContain('原創歌');
    }
    // Not every mention of an artist is a song request.
    expect(isCommercialSongAsk('Do you like Michael Jackson?')).toBe(false);
    expect(isCommercialSongAsk('你鍾意 Michael Jackson 嗎？')).toBe(false);
  });
});

// ---- waiting clip playback (real play-voice-clip + waiting-clips) ----------

class FakeAudio {
  static made: FakeAudio[] = [];
  src = '';
  preload = '';
  volume = 1;
  currentTime = 0;
  paused = true;
  ended = false;
  playbackRate = 1;
  dataset: Record<string, string> = {};
  attrs: Record<string, string> = {};
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onplay: (() => void) | null = null;
  constructor(src?: string) {
    if (src) this.src = src;
    FakeAudio.made.push(this);
  }
  setAttribute(name: string, value: string): void { this.attrs[name] = value; }
  addEventListener(): void {}
  removeEventListener(): void {}
  load(): void {}
  pause(): void { this.paused = true; }
  play(): Promise<void> { this.paused = false; return Promise.resolve(); }
}

vi.mock('../lib/asset', () => ({ assetUrl: (file: string) => file }));
vi.mock('../lib/audio-output', () => ({
  startHtmlAudioOnDefaultSpeakers: async (audio: { paused: boolean }) => { audio.paused = false; },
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

const flush = () => new Promise<void>((r) => setTimeout(r, 0));

beforeEach(() => {
  FakeAudio.made = [];
  vi.stubGlobal('Audio', FakeAudio);
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true })));
});

afterEach(async () => {
  const clip = await import('../lib/play-voice-clip');
  clip.resetVoiceClipWarmForTests();
  const unlock = await import('../lib/audio-unlock');
  unlock.resetAudioUnlockForTests();
  vi.unstubAllGlobals();
});

describe('J-191 waiting clips — preloaded, gesture-authorised', () => {
  it('desktop: preload warms every waiting MP3 and playVoiceClip reuses it', async () => {
    vi.stubGlobal('navigator', { userAgent: CHROME_UA, maxTouchPoints: 0 });
    const clips = await import('../lib/waiting-clips');
    const voiceClip = await import('../lib/play-voice-clip');
    clips.preloadWaitingClips('yue', 'a274-maidswimsuitcosplay');

    const paths = clips.listWaitingClipPaths('yue', 'female');
    expect(FakeAudio.made.length).toBe(paths.length);
    expect(FakeAudio.made.every((a) => a.preload === 'auto')).toBe(true);
    expect(FakeAudio.made.map((a) => a.src).sort()).toEqual([...paths].sort());
    expect(globalThis.fetch).toHaveBeenCalledTimes(paths.length);

    const target = paths[0]!;
    const madeBefore = FakeAudio.made.length;
    const played = voiceClip.playVoiceClip(target, '等我諗下');
    await flush();
    // Reused the warmed element instead of creating a cold `new Audio`.
    expect(FakeAudio.made.length).toBe(madeBefore);
    const el = FakeAudio.made.find((a) => a.src === target)!;
    expect(el.paused).toBe(false);
    el.onended?.();
    await expect(played).resolves.toBeUndefined();
    expect(voiceClip.isVoiceClipPlaying()).toBe(false);
  });

  it('iPhone: playVoiceClip rides the gesture-primed pooled element and frees it on cut', async () => {
    vi.stubGlobal('navigator', { userAgent: IPHONE_UA, maxTouchPoints: 5 });
    vi.stubGlobal('window', { Audio: FakeAudio });
    const clips = await import('../lib/waiting-clips');
    const unlock = await import('../lib/audio-unlock');
    const voiceClip = await import('../lib/play-voice-clip');

    unlock.primeAudioUnlockInGesture();
    await flush();
    expect(unlock.audioUnlockState().phase).toBe('unlocked');
    const pooled = FakeAudio.made[0]!;

    clips.preloadWaitingClips('yue', 'a274-maidswimsuitcosplay');
    // No 40-element warm pool on iPhone; the pooled element is the player.
    expect(FakeAudio.made.length).toBe(1);

    const target = clips.waitingClipPath('yue', 'female', 'think', 0, 0);
    const played = voiceClip.playVoiceClip(target, '等我諗下').catch((err: unknown) => err);
    await flush();
    expect(FakeAudio.made.length).toBe(1);
    expect(pooled.src).toBe(target);
    expect(unlock.ttsElementInUse()).toBe(true);

    // The answer arrives and cuts the waiting clip.
    voiceClip.stopVoiceClip();
    expect(pooled.src).toBe('');
    expect(unlock.ttsElementInUse()).toBe(false);
    await played;
  });

  it('waiting session cut only stops its own clip; a poke cuts a playing waiting clip', () => {
    const voice = read('lib/voice.ts');
    expect(voice).toContain('activeWaitingClipSession');
    expect(voice).toMatch(/if \(activeWaitingClipSession === sessionId\) \{\s*activeWaitingClipSession = null;\s*stopVoiceClip\(\);/);
    expect(voice).toContain('const waitingClipOwnsSpeaker = activeWaitingClipSession !== null;');
    expect(voice).toContain('if (active || queued.length > 0 || waitingClipOwnsSpeaker) stopSpeaking();');
  });

  it('wiring: preload warms clips, iPhone uses the pooled element, loading never toggles ambient', () => {
    expect(read('lib/waiting-clips.ts')).toContain('warmFiles(paths)');
    const clip = read('lib/play-voice-clip.ts');
    expect(clip).toContain('acquireTtsAudioElement(url)');
    expect(clip).toContain('releaseTtsAudioElement(audio)');
    expect(clip).toContain('export function warmVoiceClips');
    expect(read('lib/voice-clip-warm.ts')).toContain('export function warmFiles');
    const unlock = read('lib/audio-unlock.ts');
    expect(unlock).toContain('export function releaseTtsAudioElement');
    // Background sound is OFF by default (owner 2026-12-21): the loading
    // phase does not hold/release an ambient bed that is never running.
    expect(read('lib/sfx.ts')).not.toContain('holdAmbientForLoad');
    expect(read('lib/sfx.ts')).not.toContain('releaseAmbientLoadHold');
  });
});
