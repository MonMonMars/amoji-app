/**
 * Pixel: spoken loading "um…" filler is off — it never matched reply TTS.
 * Bare um stubs and speakThinkingFiller must not hit gTTS.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface GttsCall {
  text: string;
  opts: Record<string, unknown>;
}

const calls: GttsCall[] = [];
const clipCalls: string[] = [];

vi.mock('../lib/gtts', () => ({
  PITCH_BIAS_MALE: 0.64,
  PITCH_BIAS_FEMALE: 1.30,
  GTTS_PITCH_BIAS_MIN: 0.38,
  GTTS_PITCH_BIAS_MAX: 1.72,
  GTTS_YUE_MALE_PACE_FLOOR: 0.38,
  stopGtts: () => {},
  speakGtts: (text: string, opts: Record<string, unknown>) => {
    calls.push({ text, opts });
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

/** Deterministic settle: drain microtasks, then run any queued 0 ms tier hops. */
async function settle(): Promise<void> {
  for (let i = 0; i < 12; i += 1) await Promise.resolve();
  await vi.advanceTimersByTimeAsync(40);
}

beforeEach(() => {
  vi.useFakeTimers();
  calls.length = 0;
  clipCalls.length = 0;
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe('loading filler voice disabled', () => {
  // The first test in this file pays voice.ts's transform cost; a loaded
  // runner can spend several seconds there, so give it room.
  it('speakThinkingFiller does not speak any TTS', async () => {
    const voice = await import('../lib/voice');
    voice.speakThinkingFiller('a01-shino', 'yue', undefined, 'hello');
    // Advance past the old filler window on the fake clock instead of sleeping
    // 3.2 s of real time (the sleep made this test wall-clock dependent).
    await vi.advanceTimersByTimeAsync(3_200);
    await settle();
    expect(calls).toEqual([]);
    expect(clipCalls).toEqual([]);
  }, 30_000);

  it('bare um / think stubs never reach gTTS or um clips', async () => {
    const voice = await import('../lib/voice');
    for (const stub of ['um……', '嗯……', 'um…… let me think.', '嗯……等我諗下。', 'ha……']) {
      voice.speak(stub, 'a01-shino', 'en', { joy: 0.4 });
    }
    await settle();
    expect(calls).toEqual([]);
    expect(clipCalls.every((f) => !/\/um(_long)?[^/]*\.mp3$/i.test(f))).toBe(true);
  }, 15_000);

  it('strong love mood does not play um lead clip before a real reply', async () => {
    const voice = await import('../lib/voice');
    voice.speak('The real answer is here.', 'a01-shino', 'yue', { love: 0.95 });
    await settle();
    expect(clipCalls.every((f) => !/\/um(_long)?[^/]*\.mp3$/i.test(f))).toBe(true);
    expect(calls.some((c) => /real answer|答案|喺度/i.test(c.text) || c.text.length > 0)).toBe(true);
  }, 15_000);

  it('a real reply still speaks normally', async () => {
    const voice = await import('../lib/voice');
    voice.speakThinkingFiller('a01-shino', 'en', undefined, 'hello');
    voice.speak('The real answer is here.', 'a01-shino', 'en', { joy: 0.4 });
    await settle();
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.some((c) => /real answer/i.test(c.text))).toBe(true);
  }, 15_000);
});
