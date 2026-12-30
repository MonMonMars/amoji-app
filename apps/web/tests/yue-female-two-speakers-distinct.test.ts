/**
 * OWNER 2026-12-08 — "two cantonese female voice button , but they sound the
 * same to me. but I heard that two voice are very different while you are
 * testing inside cursor broswer. but two voice sound the same in safari and
 * chrome"
 *
 * What is actually true (verified against the live worker):
 *   - `zh-HK-HiuMaanNeural` → 200 / 27 216 bytes / sha256 7800AAAC…
 *   - `zh-HK-HiuGaaiNeural` → 200 / 32 544 bytes / sha256 4A3F6650…
 * The relay and the two Edge speakers are genuinely different. So the collapse
 * was client-side, on the LAST hop, and it had two causes:
 *
 *   1. The select-board greeting / Settings preview started the shared Google
 *      MP3 (`tl=yue` and `tl=yue-HK` are byte-identical) INSIDE the tap,
 *      before the neural id could answer. The Google woman won the speaker
 *      claim for HiuMaan, and HiuGaai (correctly refused gTTS) had no honest
 *      fallback when the relay was unreachable — she went silent.
 *   2. Even on the device voice, `pickVoice()` derived pitch/rate from gender
 *      + character colour only, never from the button, and
 *      `clampBrowserProsody()` (lib/speak-text.ts) squeezes everything into
 *      0.9–1.18 pitch / 0.92–1.12 rate. A device with ONE installed Cantonese
 *      voice therefore rendered both buttons as the same speaker at the same
 *      pitch and the same rate.
 *
 * The fix has two layers, and this file fails on the old behaviour:
 *   (a) the neural id speaks FIRST for these two buttons (Edge before gTTS),
 *       with gTTS only as HiuMaan's own fallback and never for HiuGaai;
 *   (b) `lib/voice-speaker-prosody.ts` gives each button a deterministic base
 *       pitch/rate (HiuGaai brighter/higher, HiuMaan calmer/lower) that lives
 *       INSIDE the clamp window, so no device can collapse them. Neither
 *       button may ever be silent.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  edgeCalls: [] as Array<{ text: string; opts: Record<string, unknown> }>,
  gttsCalls: [] as Array<{ text: string; opts: Record<string, unknown> }>,
  synthUtterances: [] as Array<Record<string, unknown>>,
  edgeMode: 'ok' as 'ok' | 'fail',
  voices: [] as Array<{ name: string; lang: string }>,
}));

vi.mock('../lib/edge-tts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/edge-tts')>();
  return {
    ...actual,
    edgeEndpointsDead: () => false,
    speakEdge: vi.fn(async (text: string, opts: Record<string, unknown>) => {
      h.edgeCalls.push({ text, opts });
      if (h.edgeMode === 'fail') throw new Error('relay unreachable');
      // Real Edge reports sound through onPlaying; doing it here takes the
      // speaker claim exactly as the live path does.
      (opts.onPlaying as (() => void) | undefined)?.();
    }),
    stopEdge: vi.fn(),
    resetEdgeHealth: vi.fn(),
  };
});

vi.mock('../lib/gtts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/gtts')>();
  return {
    ...actual,
    speakGtts: vi.fn(async (text: string, opts: Record<string, unknown>) => {
      h.gttsCalls.push({ text, opts });
      throw new Error('gtts blocked (Referer 404)');
    }),
    stopGtts: vi.fn(),
  };
});

vi.mock('../lib/audio-output', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/audio-output')>();
  return {
    ...actual,
    micCommsRoutingLatchActive: () => false,
  };
});

class FakeUtterance {
  text: string;
  lang = '';
  pitch = 1;
  rate = 1;
  volume = 1;
  voice: { name: string; lang: string } | null = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

/** A device with EXACTLY ONE installed Cantonese female voice (the collapse). */
const TRACY = { name: 'Microsoft Tracy - Chinese (Traditional, Hong Kong S.A.R.)', lang: 'zh-HK' };

function installGlobals(voices: Array<{ name: string; lang: string }>) {
  const store = new Map<string, string>();
  const localStorageShim = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => store.clear(),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() { return store.size; },
  };
  const g = globalThis as unknown as Record<string, unknown>;
  g.localStorage = localStorageShim;
  g.window = globalThis;
  g.CustomEvent = class {
    type: string;
    detail: unknown;
    constructor(type: string, init?: { detail?: unknown }) { this.type = type; this.detail = init?.detail; }
  };
  g.addEventListener = () => undefined;
  g.dispatchEvent = () => true;
  g.SpeechSynthesisUtterance = FakeUtterance as unknown as typeof SpeechSynthesisUtterance;
  g.speechSynthesis = {
    getVoices: () => h.voices,
    speak(u: FakeUtterance) {
      h.synthUtterances.push(u as unknown as Record<string, unknown>);
      setTimeout(() => {
        try { u.onstart?.(); } catch { /* ignore */ }
        setTimeout(() => { try { u.onend?.(); } catch { /* ignore */ } }, 0);
      }, 0);
    },
    cancel: () => undefined,
    resume: () => undefined,
    pause: () => undefined,
    speaking: false,
    pending: false,
    paused: false,
    onvoiceschanged: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  };
  h.voices = voices;
  return store;
}

let voiceMod: typeof import('../lib/voice');
let picksMod: typeof import('../lib/voice-picks');
let extrasMod: typeof import('../lib/voice-extras');
let planMod: typeof import('../lib/voice-synth-plan');
let registryMod: typeof import('../lib/tts-button-registry');
let prosodyMod: typeof import('../lib/voice-speaker-prosody');
let speakTextMod: typeof import('../lib/speak-text');

const HIUMAAN = 'gtts:yue:f:mid';
const HIUGAAI = 'gtts:yue-HK:f:mid';

async function waitFor(check: () => boolean, ms = 1500): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error('waitFor timed out');
}

beforeAll(async () => {
  installGlobals([TRACY]);
  voiceMod = await import('../lib/voice');
  picksMod = await import('../lib/voice-picks');
  extrasMod = await import('../lib/voice-extras');
  planMod = await import('../lib/voice-synth-plan');
  registryMod = await import('../lib/tts-button-registry');
  prosodyMod = await import('../lib/voice-speaker-prosody');
  speakTextMod = await import('../lib/speak-text');
}, 30_000);

beforeEach(() => {
  h.edgeCalls.length = 0;
  h.gttsCalls.length = 0;
  h.synthUtterances.length = 0;
  h.edgeMode = 'ok';
  h.voices = [TRACY];
  voiceMod.stopSpeaking();
  picksMod.resetVoicePicks();
  extrasMod.resetVoiceExtras();
});

afterEach(() => {
  voiceMod.stopSpeaking();
  picksMod.resetVoicePicks();
  extrasMod.resetVoiceExtras();
});

describe('the two Cantonese female buttons resolve to two voice identities', () => {
  it('names two distinct Edge speakers, never one id twice', () => {
    const female = registryMod.selectTtsButtons('yue').filter((b) => b.deliveryGender === 'female');
    expect(female).toHaveLength(2);
    expect(female.map((b) => b.edgeVoiceId).sort()).toEqual([
      'zh-HK-HiuGaaiNeural',
      'zh-HK-HiuMaanNeural',
    ]);
  });

  it('owns two different device-prosody floors, both inside the clamp window', () => {
    const a = prosodyMod.synthProsodyForChoice('yue', HIUMAAN);
    const b = prosodyMod.synthProsodyForChoice('yue', HIUGAAI);
    expect(a, 'HiuMaan must never fall through to a shared default').not.toBeNull();
    expect(b, 'HiuGaai must never fall through to a shared default').not.toBeNull();
    expect(a).not.toEqual(b);
    // HiuGaai brighter / higher; HiuMaan calmer / lower.
    expect(b!.pitch).toBeGreaterThan(a!.pitch);
    expect(b!.rate).toBeGreaterThan(a!.rate);
    // The floor lives inside `clampBrowserProsody()`'s window, so the clamp
    // cannot squeeze the pair back together.
    const ca = speakTextMod.clampBrowserProsody(a!.pitch, a!.rate);
    const cb = speakTextMod.clampBrowserProsody(b!.pitch, b!.rate);
    expect(ca).not.toEqual(cb);
  });

  it('stays distinct even when the device hands BOTH buttons one voice', () => {
    // This is what a real iPhone / Android Chrome does: one Cantonese voice.
    const oneVoice = [TRACY] as const;
    const planA = planMod.planSynthFallbackForChoice(HIUMAAN, 'yue', 'female', {
      voices: oneVoice,
      platform: 'macos',
    });
    const planB = planMod.planSynthFallbackForChoice(HIUGAAI, 'yue', 'female', {
      voices: oneVoice,
      platform: 'macos',
    });
    // The collapse the owner heard: the same device speaker under both labels.
    expect(planA.voiceName).toBe(planB.voiceName);
    // ...and the floor is what makes the two renderings different.
    expect(prosodyMod.synthProsodyForChoice('yue', HIUMAAN)).not.toEqual(
      prosodyMod.synthProsodyForChoice('yue', HIUGAAI),
    );
  });
});

describe('the select-board greeting puts the neural relay first for both buttons', () => {
  it('speaks HiuMaan on her own Edge id and does NOT race the shared Google MP3', async () => {
    voiceMod.playVoiceGreeting('generic-girl-a', 'yue', HIUMAAN);
    await waitFor(() => h.edgeCalls.length > 0);
    expect(h.edgeCalls[0]!.opts.voiceId).toBe('zh-HK-HiuMaanNeural');
    // Old behaviour: gTTS started synchronously and won the claim.
    expect(h.gttsCalls).toHaveLength(0);
  });

  it('speaks HiuGaai on her own Edge id and still never starts gTTS', async () => {
    voiceMod.playVoiceGreeting('generic-girl-a', 'yue', HIUGAAI);
    await waitFor(() => h.edgeCalls.length > 0);
    expect(h.edgeCalls[0]!.opts.voiceId).toBe('zh-HK-HiuGaaiNeural');
    expect(h.gttsCalls).toHaveLength(0);
  });
});

describe('with the relay unreachable and ONE device voice, neither button is silent and the pair differs', () => {
  it('renders HiuMaan and HiuGaai at different pitch/rate instead of one identical voice', async () => {
    h.edgeMode = 'fail';

    voiceMod.playVoiceGreeting('generic-girl-a', 'yue', HIUMAAN);
    await waitFor(() => h.synthUtterances.some((u) => String(u.text).trim().length > 0));
    const maan = h.synthUtterances
      .filter((u) => String(u.text).trim().length > 0)
      .map((u) => ({ pitch: Number(u.pitch), rate: Number(u.rate) }));
    expect(maan.length).toBeGreaterThan(0);
    // HiuMaan never uses the shared Google `tl=yue` speaker as a rescue?
    // She MAY (she owns it) — what must not happen is HiuGaai using it.

    h.synthUtterances.length = 0;
    h.edgeMode = 'fail';
    voiceMod.playVoiceGreeting('generic-girl-a', 'yue', HIUGAAI);
    await waitFor(() => h.synthUtterances.some((u) => String(u.text).trim().length > 0));
    const gaai = h.synthUtterances
      .filter((u) => String(u.text).trim().length > 0)
      .map((u) => ({ pitch: Number(u.pitch), rate: Number(u.rate) }));
    expect(gaai.length, 'HiuGaai must never be silent').toBeGreaterThan(0);
    // The two renderings are not the same voice at the same pitch and rate.
    expect(gaai[0]).not.toEqual(maan[0]);
    expect(gaai[0]!.pitch).toBeGreaterThan(maan[0]!.pitch);
    expect(gaai[0]!.rate).toBeGreaterThan(maan[0]!.rate);
    // Rule 3 still holds: the shared Google MP3 is never HiuGaai's fallback.
    expect(h.gttsCalls.every((c) => c.opts.tl !== 'yue-HK')).toBe(true);
  });

  it('the Settings preview follows the same two rules', async () => {
    h.edgeMode = 'fail';
    await voiceMod.previewVoiceChoice('yue', HIUGAAI);
    await waitFor(() => h.synthUtterances.some((u) => String(u.text).trim().length > 0));
    // Never gTTS for her, always an audible device rendering with her floor.
    expect(h.gttsCalls).toHaveLength(0);
    expect(h.edgeCalls[0]!.opts.voiceId).toBe('zh-HK-HiuGaaiNeural');
  });

  it('J-016: a long comma-less female line moves in pitch and rate on the device tier', async () => {
    // edge + gtts both fail, so chat lands on speechSynthesis. Before J-016
    // the line was ONE utterance at ONE pitch (and any lift clipped at 1.18).
    h.edgeMode = 'fail';
    const line = '我今日真係好開心呀';
    voiceMod.speak(line, 'generic-girl-a', 'yue', { joy: 0.8 });
    await waitFor(
      () => h.synthUtterances.some((u) => String(u.text).includes('真係好開心呀')),
      3000,
    );
    const spoken = h.synthUtterances.filter((u) => String(u.text).trim().length > 0);
    // A short emotional lead tic ('好嘢') may be queued first; the reply itself
    // is the pieces whose text comes from the line (split at a safe boundary).
    const reply = spoken.filter((u) => line.includes(String(u.text).trim()));
    const delivered = reply.map((u) => ({ text: String(u.text), pitch: Number(u.pitch), rate: Number(u.rate) }));
    expect(delivered).toHaveLength(2);
    expect(delivered.map((d) => d.text).join('')).toBe(line);
    for (const d of delivered) {
      expect(d.pitch).toBeLessThanOrEqual(1.24);
      expect(d.pitch).toBeGreaterThanOrEqual(0.9);
      expect(d.rate).toBeLessThanOrEqual(1.12);
      expect(d.rate).toBeGreaterThanOrEqual(0.92);
    }
    expect(Math.abs(delivered[0]!.pitch - delivered[1]!.pitch)).toBeGreaterThan(0.05);
    expect(Math.abs(delivered[0]!.rate - delivered[1]!.rate)).toBeGreaterThan(0.015);
  });
});
