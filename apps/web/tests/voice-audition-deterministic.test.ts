/**
 * OWNER 2026-12-10 — "during the sound testing page, the voice test always
 * voice out different kind of female voices, both old and new and some unuse
 * voices will show together."
 *
 * The audition surfaces (Settings `VoicePicker` → `previewVoiceChoice`, and the
 * select-board `TtsVoiceRow` → `playVoiceGreeting`) started BOTH the shared
 * Google Translate MP3 and the Edge relay INSIDE one tap, in parallel, for
 * every hosted female button. `lib/audition-claim.ts` then gave the speaker to
 * whichever tier fired `onPlaying` first. So the same button spoke gTTS's
 * woman on one tap and Edge's named woman on the next, decided by millisecond
 * network timing. The owner hears "different kind of female voices" from one
 * button.
 *
 * The fix moves the decision BEFORE playback: when the relay is configured and
 * the breaker is closed, the button's own Edge id speaks alone and gTTS never
 * starts (no race, no stale winner). When no relay is configured the Edge tier
 * is never started at all — the button speaks its Google `tl`, or for a male /
 * neural-only button, its own honest fallback. A relay female still fails
 * closed: never the shared Google woman.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  edgeCalls: [] as Array<{ text: string; opts: Record<string, unknown> }>,
  gttsCalls: [] as Array<{ text: string; opts: Record<string, unknown> }>,
  synthUtterances: [] as Array<Record<string, unknown>>,
  proxyOn: true,
  edgeMode: 'ok' as 'ok' | 'fail' | 'slow',
  voices: [] as Array<{ name: string; lang: string }>,
}));

vi.mock('../lib/edge-tts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/edge-tts')>();
  return {
    ...actual,
    // The real decision: is a relay URL configured at all?
    getTtsProxy: () => (h.proxyOn ? 'https://relay.test' : null),
    edgeEndpointsDead: () => false,
    speakEdge: vi.fn(async (text: string, opts: Record<string, unknown>) => {
      h.edgeCalls.push({ text, opts });
      if (h.edgeMode === 'fail') throw new Error('relay unreachable');
      if (h.edgeMode === 'slow') await new Promise((r) => setTimeout(r, 160));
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
      (opts.onPlaying as (() => void) | undefined)?.();
    }),
    stopGtts: vi.fn(),
  };
});

vi.mock('../lib/audio-output', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/audio-output')>();
  return { ...actual, micCommsRoutingLatchActive: () => false };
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

const TRACY = { name: 'Microsoft Tracy - Chinese (Traditional, Hong Kong S.A.R.)', lang: 'zh-HK' };
const TINGTING = { name: 'Microsoft Tingting - Chinese (Simplified)', lang: 'zh-CN' };
const NANAMI = { name: 'Microsoft Nanami - Japanese', lang: 'ja-JP' };
const SAMANTHA = { name: 'Samantha', lang: 'en-US' };

function installGlobals() {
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
}

let voiceMod: typeof import('../lib/voice');
let picksMod: typeof import('../lib/voice-picks');
let extrasMod: typeof import('../lib/voice-extras');
let registryMod: typeof import('../lib/tts-button-registry');
let capabilityMod: typeof import('../lib/voice-capability');
let prosodyMod: typeof import('../lib/voice-speaker-prosody');
let greetMod: typeof import('../lib/card-greet');

const LOCALES = ['yue', 'zh', 'ja', 'en'] as const;
const XIAOYI_ID = 'edge:zh-CN-XiaoyiNeural';
const WANLUNG_ID = 'edge:zh-HK-WanLungNeural';

async function waitFor(check: () => boolean, ms = 1500): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error('waitFor timed out');
}

function clearCalls() {
  h.edgeCalls.length = 0;
  h.gttsCalls.length = 0;
  h.synthUtterances.length = 0;
}

/**
 * The owner "repeats the test": the first sample has finished, then the same
 * button is tapped again. The shared gate debounces a same-key double-tap for
 * 600 ms, so release it the way the end of a real sample does.
 */
async function nextTap() {
  voiceMod.stopSpeaking();
  greetMod.cardGreetGate.resetForTests();
  await new Promise((r) => setTimeout(r, 15));
}

beforeAll(async () => {
  installGlobals();
  voiceMod = await import('../lib/voice');
  picksMod = await import('../lib/voice-picks');
  extrasMod = await import('../lib/voice-extras');
  registryMod = await import('../lib/tts-button-registry');
  capabilityMod = await import('../lib/voice-capability');
  prosodyMod = await import('../lib/voice-speaker-prosody');
  greetMod = await import('../lib/card-greet');
}, 30_000);

beforeEach(() => {
  clearCalls();
  h.proxyOn = true;
  h.edgeMode = 'ok';
  h.voices = [TRACY, TINGTING, NANAMI, SAMANTHA];
  voiceMod.stopSpeaking();
  picksMod.resetVoicePicks();
  extrasMod.resetVoiceExtras();
});

afterEach(() => {
  voiceMod.stopSpeaking();
  picksMod.resetVoicePicks();
  extrasMod.resetVoiceExtras();
});

describe('one tap names one speaker, every time (relay up)', () => {
  for (const locale of LOCALES) {
    it(`${locale}: each shipped female button repeats on its own Edge id, zero gTTS`, async () => {
      const females = registryMod.selectTtsButtons(locale).filter((b) => b.deliveryGender === 'female');
      expect(females.length, `${locale} has shipped female buttons`).toBeGreaterThan(0);
      for (const button of females) {
        clearCalls();
        // Tap 1 — select-board greeting.
        voiceMod.playVoiceGreeting('generic-girl-a', locale, button.id);
        await waitFor(() => h.edgeCalls.length === 1);
        await nextTap();
        // Tap 2 — the same button again, after the sample ended.
        voiceMod.playVoiceGreeting('generic-girl-a', locale, button.id);
        await waitFor(() => h.edgeCalls.length === 2);
        // Both taps named the same, real Edge speaker; gTTS never raced it.
        expect(h.edgeCalls.map((c) => c.opts.voiceId), `${locale} ${button.id}`).toEqual([
          button.edgeVoiceId,
          button.edgeVoiceId,
        ]);
        expect(h.gttsCalls, `${locale} ${button.id} must not race gTTS`).toHaveLength(0);

        // Tap 3/4 — the Settings picker, same button.
        await nextTap();
        clearCalls();
        await voiceMod.previewVoiceChoice(locale, button.id);
        await nextTap();
        await voiceMod.previewVoiceChoice(locale, button.id);
        expect(h.edgeCalls.map((c) => c.opts.voiceId), `preview ${locale} ${button.id}`).toEqual([
          button.edgeVoiceId,
          button.edgeVoiceId,
        ]);
        expect(h.gttsCalls, `preview ${locale} ${button.id}`).toHaveLength(0);
      }
    });
  }

  it('the relay female Xiaoyi repeats on her own id, never Xiaoxiao', async () => {
    clearCalls();
    await voiceMod.previewVoiceChoice('zh', XIAOYI_ID);
    await nextTap();
    await voiceMod.previewVoiceChoice('zh', XIAOYI_ID);
    expect(h.edgeCalls.map((c) => c.opts.voiceId)).toEqual([
      'zh-CN-XiaoyiNeural',
      'zh-CN-XiaoyiNeural',
    ]);
    expect(h.gttsCalls).toHaveLength(0);
  });

  it('gTTS does not start while the Edge tier is still loading (no parallel race)', async () => {
    h.edgeMode = 'slow';
    const tap = voiceMod.previewVoiceChoice('en', 'gtts:en-US:f:mid');
    await new Promise((r) => setTimeout(r, 90));
    expect(h.edgeCalls).toHaveLength(1);
    expect(h.gttsCalls, 'gTTS started before Edge answered — speaker race is back').toHaveLength(0);
    await tap;
  });

  it('the greeting also holds gTTS until Edge decides', async () => {
    h.edgeMode = 'slow';
    voiceMod.playVoiceGreeting('generic-girl-a', 'yue', 'gtts:yue:f:mid');
    await new Promise((r) => setTimeout(r, 90));
    expect(h.edgeCalls).toHaveLength(1);
    expect(h.gttsCalls).toHaveLength(0);
    await waitFor(() => h.edgeCalls.length === 1);
  });
});

describe('no relay configured: never start a tier that can only fail', () => {
  beforeEach(() => {
    h.proxyOn = false;
  });

  it('hosted female speaks her own Google tl and never opens the Edge socket', async () => {
    for (const [locale, id] of [
      ['yue', 'gtts:yue:f:mid'],
      ['zh', 'gtts:zh-CN:f:mid'],
      ['ja', 'gtts:ja:f:mid'],
      ['en', 'gtts:en-US:f:mid'],
    ] as const) {
      clearCalls();
      await voiceMod.previewVoiceChoice(locale, id);
      expect(h.edgeCalls, `${locale} must not attempt Edge with no relay`).toHaveLength(0);
      expect(h.gttsCalls).toHaveLength(1);
      expect(h.gttsCalls[0]!.opts.tl).toBe(capabilityMod.voiceChoiceById(id)!.tl);
    }
  });

  it('the relay male still speaks his own fallback, not silence', async () => {
    voiceMod.playVoiceGreeting('generic-girl-a', 'yue', WANLUNG_ID);
    await waitFor(() => h.synthUtterances.length > 0);
    expect(h.edgeCalls).toHaveLength(0);
    expect(h.gttsCalls, 'WanLung is Edge-only').toHaveLength(0);
  });

  it('Xiaoyi fails closed: no gTTS woman, only her own device floor if any', async () => {
    await voiceMod.previewVoiceChoice('zh', XIAOYI_ID);
    // Fail-closed can be honest silence; give the device path a moment to run.
    await new Promise((r) => setTimeout(r, 250));
    expect(h.edgeCalls).toHaveLength(0);
    expect(h.gttsCalls, 'Xiaoyi must never borrow Xiaoxiao').toHaveLength(0);
    const floor = prosodyMod.synthProsodyForChoice('zh', XIAOYI_ID);
    if (floor && h.synthUtterances.length > 0) {
      expect(Number(h.synthUtterances[0]!.pitch)).toBeCloseTo(floor.pitch, 5);
    }
  });
});
