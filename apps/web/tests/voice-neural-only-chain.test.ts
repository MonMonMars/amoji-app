/**
 * RULE 3, BEHAVIOURAL — not a source grep.
 *
 * Owner 2026-12-07 (third report): "now seems many voice are the same".
 * `tl=yue` and `tl=yue-HK` are one Google MP3, so the second Cantonese female
 * button (HiuGaai) may only ever be spoken by her own neural id. These tests
 * replace the two audio tiers with spies and prove, at the call level, that:
 *
 *   - the SELECT-BOARD greeting never starts the MP3 tier for her (this is the
 *     site that was still racing gTTS and producing the duplicate),
 *   - the Settings preview never starts it either,
 *   - when Edge fails, she is never "salvaged" with gTTS; the shared device
 *     voice may speak her ONLY under her own prosody floor
 *     (lib/voice-speaker-prosody.ts), so even that fallback is audibly her and
 *     not HiuMaan.
 *
 * The first Cantonese woman's own Google MP3 is started only as a FALLBACK,
 * after the relay has failed, so the relay leads for both women and the pair
 * cannot collapse onto one Google clip.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const gttsCalls: Array<Record<string, unknown>> = [];
const edgeCalls: Array<Record<string, unknown>> = [];
let edgeShouldFail = false;

vi.mock('../lib/gtts', () => ({
  speakGtts: (text: string, opts?: Record<string, unknown>) => {
    gttsCalls.push({ text, ...(opts ?? {}) });
    return Promise.resolve();
  },
  stopGtts: vi.fn(),
  splitClauses: (text: string) => [text],
  pauseAfterClause: vi.fn(),
  pauseGttsForTabHide: vi.fn(),
  resumeGttsForTabShow: vi.fn(),
}));

vi.mock('../lib/edge-tts', () => ({
  speakEdge: (text: string, opts?: Record<string, unknown>) => {
    edgeCalls.push({ text, ...(opts ?? {}) });
    return edgeShouldFail ? Promise.reject(new Error('relay down')) : Promise.resolve();
  },
  stopEdge: vi.fn(),
  edgeEndpointsDead: () => false,
  resetEdgeHealth: vi.fn(),
  getTtsProxy: () => 'https://amoji-voice.monmonmars.workers.dev',
  resolveEdgeVoice: (id: string) => id,
  pauseEdgeForTabHide: vi.fn(),
  resumeEdgeForTabShow: vi.fn(),
}));

const { playVoiceGreeting, previewVoiceChoice, stopSpeaking } = await import('../lib/voice');
const { resetVoicePicks } = await import('../lib/voice-picks');
const { resetVoiceExtras } = await import('../lib/voice-extras');
const { cardGreetGate } = await import('../lib/card-greet');

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 20));

beforeEach(() => {
  gttsCalls.length = 0;
  edgeCalls.length = 0;
  edgeShouldFail = false;
  resetVoicePicks();
  resetVoiceExtras();
  // The shared single-flight gate debounces a repeat tap on the same card for
  // 600 ms; back-to-back `it` blocks must not silence each other.
  cardGreetGate.resetForTests();
  try { stopSpeaking(); } catch { /* no audio in node */ }
});

afterEach(() => {
  try { stopSpeaking(); } catch { /* no audio in node */ }
  resetVoicePicks();
  resetVoiceExtras();
});

describe('select-board greeting', () => {
  it('never starts the shared Google MP3 for the second Cantonese woman', async () => {
    playVoiceGreeting('generic-girl-a', 'yue', 'gtts:yue-HK:f:mid');
    await flush();
    expect(gttsCalls, 'gTTS would play HiuMaan under HiuGaai\'s label').toHaveLength(0);
    expect(edgeCalls).toHaveLength(1);
    expect(edgeCalls[0]!.voiceId).toBe('zh-HK-HiuGaaiNeural');
  });

  it('lets the relay speak the first Cantonese woman BEFORE the MP3 she owns', async () => {
    // Owner 2026-12-08: both buttons must play their own neural id, because the
    // relay is the only tier that carries two different Cantonese women. The
    // Google MP3 is still hers, but only as the fallback (next test).
    playVoiceGreeting('generic-girl-a', 'yue', 'gtts:yue:f:mid');
    await flush();
    expect(gttsCalls, 'the shared MP3 must not race the neural id').toHaveLength(0);
    expect(edgeCalls).toHaveLength(1);
    expect(String(edgeCalls[0]!.voiceId)).toMatch(/HiuMaan/);
  });

  it('still speaks the first Cantonese woman on the speaker she owns when the relay is dead', async () => {
    // The distinctness fix must not take her own speaker away from her: with no
    // relay answer, HiuMaan's Google MP3 is still the honest fallback.
    edgeShouldFail = true;
    playVoiceGreeting('generic-girl-a', 'yue', 'gtts:yue:f:mid');
    await flush();
    await flush();
    expect(gttsCalls).toHaveLength(1);
    expect(gttsCalls[0]!.tl).toBe('yue');
  });

  it('never turns her back into the Google woman when the relay dies', async () => {
    edgeShouldFail = true;
    playVoiceGreeting('generic-girl-a', 'yue', 'gtts:yue-HK:f:mid');
    await flush();
    await flush();
    expect(gttsCalls).toHaveLength(0);
    // A second Edge attempt (the neural retry) is allowed; a Google woman is not.
    expect(edgeCalls.length).toBeGreaterThanOrEqual(1);
  });
});

describe('settings preview', () => {
  it('auditions the second Cantonese woman on Edge only', async () => {
    await previewVoiceChoice('yue', 'gtts:yue-HK:f:mid');
    await flush();
    expect(gttsCalls).toHaveLength(0);
    expect(edgeCalls.some((c) => c.voiceId === 'zh-HK-HiuGaaiNeural')).toBe(true);
  });

  it('fails closed instead of retrying gTTS when Edge fails', async () => {
    edgeShouldFail = true;
    await previewVoiceChoice('yue', 'gtts:yue-HK:f:mid');
    await flush();
    expect(gttsCalls).toHaveLength(0);
  });
});
