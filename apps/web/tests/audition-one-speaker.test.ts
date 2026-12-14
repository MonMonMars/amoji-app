/**
 * ONE BUTTON, ONE WOMAN — owner report 2026-12-10, verbatim:
 *
 *   "during the sound testing page, the voice test always voice out different
 *    kind of female voices, both old and new and some unuse voices will show
 *    together."
 *
 * What was actually true: `previewVoiceChoice` (Settings) and
 * `playVoiceGreeting` (select board) started the Google MP3 tier and the Edge
 * relay tier IN PARALLEL and let whichever element fired `onPlaying` first
 * claim the speaker. They are different women — `tl=yue` is the Google woman,
 * the button's Edge id is HiuMaan/HiuGaai — so the same button spoke a
 * different person per tap, decided purely by network timing. A temp probe
 * reproduced it: with gTTS the faster tier one run and Edge the faster tier the
 * next, the winner (and therefore the woman) changed.
 *
 * The rule this file pins, for BOTH audition surfaces:
 *   - the tapped button's own neural id leads whenever the relay can carry it,
 *     and the Google MP3 tier is not started at all;
 *   - a tap therefore starts at most ONE tier, so timing cannot choose anyone;
 *   - a rule-3 female (HiuGaai) never falls to the shared Google MP3, even when
 *     the relay fails — fail closed to her own device rendering, never the
 *     other button's woman;
 *   - nothing unwired (`shipping: false` catalogue rows) can be reached from an
 *     audition path.
 *
 * Latency trade: with the relay up gTTS is never started, so the normal case is
 * not slower; the only added cost is when Edge FAILS — the user waits for that
 * failure before gTTS salvages, instead of gTTS sometimes winning the race.
 * Determinism over a sometimes-faster-but-random speaker.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  edge: [] as Array<{ at: number; text: string; voiceId: string }>,
  gtts: [] as Array<{ at: number; text: string; tl: string }>,
  synth: [] as Array<Record<string, unknown>>,
  /** Simulated network/relay cost, so either tier can be made "the fast one". */
  edgeDelay: 5,
  gttsDelay: 5,
  edgeMode: 'ok' as 'ok' | 'fail',
  voices: [] as Array<{ name: string; lang: string }>,
}));

vi.mock('../lib/edge-tts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/edge-tts')>();
  return {
    ...actual,
    edgeEndpointsDead: () => false,
    speakEdge: vi.fn(async (text: string, opts: Record<string, unknown>) => {
      h.edge.push({ at: Date.now(), text, voiceId: String(opts.voiceId ?? '') });
      await sleep(h.edgeDelay);
      if (h.edgeMode === 'fail') throw new Error('relay unreachable');
      // Real Edge reports sound through onPlaying; calling it here exercises
      // the same speaker claim the live path uses.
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
      h.gtts.push({ at: Date.now(), text, tl: String(opts.tl ?? '') });
      await sleep(h.gttsDelay);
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

const YUE_FEMALE = {
  name: 'Microsoft Tracy - Chinese (Traditional, Hong Kong S.A.R.)',
  lang: 'zh-HK',
};
const EN_FEMALE = { name: 'Microsoft Jenny Online', lang: 'en-US' };
const ZH_FEMALE = { name: 'Microsoft Huihui - Chinese (Simplified)', lang: 'zh-CN' };
const JA_FEMALE = { name: 'Microsoft Haruka', lang: 'ja-JP' };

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
    constructor(type: string, init?: { detail?: unknown }) {
      this.type = type;
      this.detail = init?.detail;
    }
  };
  g.addEventListener = () => undefined;
  g.dispatchEvent = () => true;
  g.SpeechSynthesisUtterance = FakeUtterance as unknown as typeof SpeechSynthesisUtterance;
  g.speechSynthesis = {
    getVoices: () => h.voices,
    speak(u: FakeUtterance) {
      h.synth.push(u as unknown as Record<string, unknown>);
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
}

let voiceMod: typeof import('../lib/voice');
let picksMod: typeof import('../lib/voice-picks');
let extrasMod: typeof import('../lib/voice-extras');
let gateMod: typeof import('../lib/card-greet');
let edgeMod: typeof import('../lib/edge-tts');
let registryMod: typeof import('../lib/tts-button-registry');
let catalogMod: typeof import('../lib/voice-catalog');
let picksDataMod: typeof import('../lib/tts-app-picks');
let capabilityMod: typeof import('../lib/voice-capability');

/** The two Cantonese female buttons: one Google MP3 speaker, two Edge women. */
const HIUMAAN = 'gtts:yue:f:mid';
const HIUGAAI = 'gtts:yue-HK:f:mid';
const HIUMAAN_EDGE = 'zh-HK-HiuMaanNeural';
const HIUGAAI_EDGE = 'zh-HK-HiuGaaiNeural';

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const flush = () => sleep(60);

async function waitFor(check: () => boolean, ms = 2000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return;
    await sleep(10);
  }
  throw new Error('waitFor timed out');
}

type AuditionCalls = { edge: string[]; gtts: string[] };

/** One tap of the Settings preview, with the counters scoped to that tap. */
async function preview(locale: 'yue' | 'zh' | 'ja' | 'en', choiceId: string): Promise<AuditionCalls> {
  const edgeFrom = h.edge.length;
  const gttsFrom = h.gtts.length;
  gateMod.cardGreetGate.resetForTests();
  await voiceMod.previewVoiceChoice(locale, choiceId);
  await flush();
  return {
    edge: h.edge.slice(edgeFrom).map((c) => c.voiceId),
    gtts: h.gtts.slice(gttsFrom).map((c) => c.tl),
  };
}

/** One tap of the select-board greeting, with the counters scoped to that tap. */
async function greet(locale: 'yue' | 'zh' | 'ja' | 'en', choiceId: string): Promise<AuditionCalls> {
  const edgeFrom = h.edge.length;
  const gttsFrom = h.gtts.length;
  const synthFrom = h.synth.length;
  gateMod.cardGreetGate.resetForTests();
  voiceMod.playVoiceGreeting('generic-girl-a', locale, choiceId);
  await waitFor(() => h.edge.length > edgeFrom || h.gtts.length > gttsFrom || h.synth.length > synthFrom);
  await flush();
  return {
    edge: h.edge.slice(edgeFrom).map((c) => c.voiceId),
    gtts: h.gtts.slice(gttsFrom).map((c) => c.tl),
  };
}

beforeAll(async () => {
  installGlobals([YUE_FEMALE, EN_FEMALE, ZH_FEMALE, JA_FEMALE]);
  voiceMod = await import('../lib/voice');
  picksMod = await import('../lib/voice-picks');
  extrasMod = await import('../lib/voice-extras');
  gateMod = await import('../lib/card-greet');
  edgeMod = await import('../lib/edge-tts');
  registryMod = await import('../lib/tts-button-registry');
  catalogMod = await import('../lib/voice-catalog');
  picksDataMod = await import('../lib/tts-app-picks');
  capabilityMod = await import('../lib/voice-capability');
}, 30_000);

beforeEach(() => {
  h.edge.length = 0;
  h.gtts.length = 0;
  h.synth.length = 0;
  h.edgeDelay = 5;
  h.gttsDelay = 5;
  h.edgeMode = 'ok';
  h.voices = [YUE_FEMALE, EN_FEMALE, ZH_FEMALE, JA_FEMALE];
  voiceMod.stopSpeaking();
  picksMod.resetVoicePicks();
  extrasMod.resetVoiceExtras();
  gateMod.cardGreetGate.resetForTests();
});

afterEach(() => {
  voiceMod.stopSpeaking();
  picksMod.resetVoicePicks();
  extrasMod.resetVoiceExtras();
  edgeMod.setTtsProxy(edgeMod.DEFAULT_TTS_PROXY);
});

describe('one tap starts exactly one tier — the button’s own Edge id', () => {
  it('each Cantonese female audition starts her neural id and NOT the Google woman', async () => {
    const maan = await preview('yue', HIUMAAN);
    expect(maan.gtts.length + maan.edge.length, 'one tap = one tier').toBe(1);
    expect(maan.gtts).toEqual([]);
    expect(maan.edge).toEqual([HIUMAAN_EDGE]);

    const gaai = await preview('yue', HIUGAAI);
    expect(gaai.gtts.length + gaai.edge.length, 'one tap = one tier').toBe(1);
    expect(gaai.gtts).toEqual([]);
    expect(gaai.edge).toEqual([HIUGAAI_EDGE]);
  });

  it('five taps in a row are five auditions of the SAME woman', async () => {
    const speakers: string[] = [];
    for (let tap = 0; tap < 5; tap += 1) {
      // `preview()` resets the 600 ms same-key gate, i.e. taps spread out in
      // time exactly as a person re-tapping a button does.
      const calls = await preview('yue', HIUGAAI);
      expect(calls.gtts.length + calls.edge.length, `tap ${tap + 1}`).toBe(1);
      expect(calls.gtts, `tap ${tap + 1}`).toEqual([]);
      speakers.push(...calls.edge);
    }
    expect(speakers).toHaveLength(5);
    expect(new Set(speakers), 'every tap is the same Edge speaker').toEqual(new Set([HIUGAAI_EDGE]));
  });

  it('a rapid double-tap is one audition, never two speakers', async () => {
    gateMod.cardGreetGate.resetForTests();
    const first = voiceMod.previewVoiceChoice('yue', HIUMAAN);
    const second = voiceMod.previewVoiceChoice('yue', HIUMAAN);
    await Promise.all([first, second]);
    await flush();
    expect(h.edge.map((c) => c.voiceId)).toEqual([HIUMAAN_EDGE]);
    expect(h.gtts).toEqual([]);
  });
});

describe('the old network race cannot choose the woman any more', () => {
  it('gTTS-fast and Edge-fast resolve to the SAME speaker on HiuMaan', async () => {
    h.edgeDelay = 40;
    h.gttsDelay = 1; // Google "wins" the race in the old code
    const gttsFast = await preview('yue', HIUMAAN);

    h.edge.length = 0;
    h.gtts.length = 0;
    h.edgeDelay = 1;
    h.gttsDelay = 40; // Edge "wins" the race
    const edgeFast = await preview('yue', HIUMAAN);

    expect(gttsFast).toEqual({ edge: [HIUMAAN_EDGE], gtts: [] });
    expect(edgeFast).toEqual(gttsFast);
  });

  it('gTTS-fast and Edge-fast resolve to the SAME speaker on HiuGaai', async () => {
    h.edgeDelay = 40;
    h.gttsDelay = 1;
    const gttsFast = await preview('yue', HIUGAAI);

    h.edge.length = 0;
    h.gtts.length = 0;
    h.edgeDelay = 1;
    h.gttsDelay = 40;
    const edgeFast = await preview('yue', HIUGAAI);

    expect(gttsFast).toEqual({ edge: [HIUGAAI_EDGE], gtts: [] });
    expect(edgeFast).toEqual(gttsFast);
  });

  it('the settings surface never even starts gTTS for a hosted female', async () => {
    // Timing is irrelevant if the tier is never started; this is the structural
    // half of the two assertions above.
    await preview('yue', HIUGAAI);
    expect(h.gtts).toHaveLength(0);
    expect(h.edge).toHaveLength(1);
  });
});

describe('relay down: fail closed, never another woman', () => {
  it('a failing relay never sends HiuGaai to the shared Google MP3', async () => {
    h.edgeMode = 'fail';
    const calls = await preview('yue', HIUGAAI);
    await waitFor(() => h.synth.some((u) => String(u.text).trim().length > 0));

    expect(calls.gtts).toEqual([]);
    expect(calls.edge).toEqual([HIUGAAI_EDGE]);
    const voiced = h.synth.filter((u) => String(u.text).trim().length > 0);
    expect(voiced.length, 'HiuGaai must never be silent').toBeGreaterThan(0);
  });

  it('HiuMaan may use her OWN Google tl — never the other button’s code', async () => {
    h.edgeMode = 'fail';
    const calls = await preview('yue', HIUMAAN);
    await waitFor(() => h.gtts.length > 0);

    expect(calls.edge).toEqual([HIUMAAN_EDGE]);
    expect(calls.gtts).toEqual(['yue']);
    expect(calls.gtts).not.toContain('yue-HK');
  });

  it('no relay configured: HiuMaan speaks her tl at once, HiuGaai fails closed to her device floor', async () => {
    edgeMod.setTtsProxy(null);

    const maan = await preview('yue', HIUMAAN);
    await waitFor(() => h.gtts.length > 0);
    expect(maan.edge).toEqual([]);
    expect(maan.gtts).toEqual(['yue']);

    h.edge.length = 0;
    h.gtts.length = 0;
    h.synth.length = 0;
    const gaai = await preview('yue', HIUGAAI);
    await waitFor(() => h.synth.some((u) => String(u.text).trim().length > 0));
    expect(gaai.edge).toEqual([]);
    expect(gaai.gtts, 'rule 3: no Google MP3 for HiuGaai, even with no relay').toEqual([]);
    const deviceLine = h.synth.filter((u) => String(u.text).trim().length > 0)[0]!;
    expect(String(deviceLine.text).trim().length, 'her own device rendering, not silence').toBeGreaterThan(0);
  });
});

describe('the select-board greeting is the same rule (second surface)', () => {
  it('greets HiuMaan on one tier: her own Edge id, not the Google woman', async () => {
    const calls = await greet('yue', HIUMAAN);
    expect(calls.gtts.length + calls.edge.length, 'one greeting = one tier').toBe(1);
    expect(calls.gtts).toEqual([]);
    expect(calls.edge).toEqual([HIUMAAN_EDGE]);
  });

  it('greets HiuGaai on one tier: her own Edge id', async () => {
    const calls = await greet('yue', HIUGAAI);
    expect(calls.gtts.length + calls.edge.length, 'one greeting = one tier').toBe(1);
    expect(calls.gtts).toEqual([]);
    expect(calls.edge).toEqual([HIUGAAI_EDGE]);
  });

  it('with the relay failing, the greeting still never gives HiuGaai the Google MP3', async () => {
    h.edgeMode = 'fail';
    const calls = await greet('yue', HIUGAAI);
    await waitFor(() => h.synth.some((u) => String(u.text).trim().length > 0));
    expect(calls.gtts).toEqual([]);
    expect(calls.edge).toEqual([HIUGAAI_EDGE]);
    expect(h.synth.filter((u) => String(u.text).trim().length > 0).length).toBeGreaterThan(0);
  });
});

describe('nothing unwired can be reached from an audition', () => {
  /** The six `shipping: false` / not-bundled catalogue rows the owner named. */
  const UNWIRED = [
    ['TTS-004', 'Fun-CosyVoice'],
    ['TTS-005', 'Ming-3.0'],
    ['TTS-009', 'canto-tts-nano'],
    ['TTS-012', 'Ekho'],
    ['TTS-020', 'jmtl'],
    ['TTS-021', 'Sambert'],
  ] as const;

  it('every one is a link-only row with no audition control', () => {
    for (const [id, name] of UNWIRED) {
      const row = picksDataMod.ttsAppPickById(id);
      expect(row, id).toBeDefined();
      expect(row!.name.toLowerCase(), id).toContain(name.toLowerCase());
      expect(row!.kind, `${id} must never be an Edge audition row`).toBe('link');
      for (const locale of ['yue', 'zh'] as const) {
        expect(
          picksDataMod.ttsAppPickHasAudition(row!, registryMod.pickerEdgeVoiceIds(locale)),
          `${id}/${locale}`,
        ).toBe(false);
      }
      // Its engine is not offerable at all (engine audit gate), so it cannot
      // become a button through any selector.
      expect(capabilityMod.engineIsOffered(row!.engine), `${id} engine gate`).toBe(false);
      expect(capabilityMod.voiceChoiceById(row!.id), `${id} is not a VoiceChoice`).toBeUndefined();
      expect(registryMod.ttsButtonById(row!.id), `${id} is not a button`).toBeUndefined();
    }
  });

  // J-128 appends ~40 library chips; two full locale sweeps need more than the
  // default 5s (≈57 buttons × 2 passes). Timeout only — the assertion is unchanged.
  it('sweeping every rendered button starts only shipping Edge ids and shipped tl codes', async () => {
    const locales = ['yue', 'zh', 'ja', 'en'] as const;
    const shippedTls = new Set(capabilityMod.VOICE_CHOICES.map((c) => c.tl));
    const buttonsFor = (locale: (typeof locales)[number]) => [
      ...registryMod.selectTtsButtons(locale),
      ...registryMod.selectRelayFemaleButtons(locale),
      ...registryMod.selectRelayVoiceButtons(locale),
      // J-128 library speakers audition through the same one-speaker chain.
      ...registryMod.selectRelayLibraryButtons(locale),
    ];

    // Relay up: every button must speak its own SHIPPING Edge id, nothing else.
    const usedEdge: string[] = [];
    const usedGtts: string[] = [];
    for (const locale of locales) {
      for (const button of buttonsFor(locale)) {
        const calls = await preview(locale, button.id);
        usedEdge.push(...calls.edge);
        usedGtts.push(...calls.gtts);
      }
    }
    expect(usedEdge.length).toBeGreaterThan(0);
    expect(usedGtts, 'with the relay up no button starts the Google tier').toEqual([]);
    for (const id of usedEdge) {
      expect(catalogMod.isShippingEdgeVoice(id), `${id} must be a shipping Edge row`).toBe(true);
      expect(catalogMod.isFemaleNeuralVoice(id) || catalogMod.isMaleNeuralVoice(id), id).toBe(true);
    }

    // Relay absent: the gTTS fallbacks that do run must name shipped codes only.
    edgeMod.setTtsProxy(null);
    h.edge.length = 0;
    h.gtts.length = 0;
    const fallbackGtts: string[] = [];
    const fallbackEdge: string[] = [];
    for (const locale of locales) {
      for (const button of buttonsFor(locale)) {
        const calls = await preview(locale, button.id);
        fallbackEdge.push(...calls.edge);
        fallbackGtts.push(...calls.gtts);
      }
    }
    expect(fallbackEdge, 'no relay = no Edge tier started').toEqual([]);
    expect(fallbackGtts.length).toBeGreaterThan(0);
    for (const tl of fallbackGtts) {
      expect(shippedTls.has(tl), `${tl} must be a shipped tl`).toBe(true);
    }

    const used = [...usedEdge, ...usedGtts, ...fallbackEdge, ...fallbackGtts].join(' ').toLowerCase();
    for (const [, name] of UNWIRED) {
      expect(used, `${name} must never speak`).not.toContain(name.toLowerCase());
    }
  }, 30_000);

  it('an unknown catalogue id falls to a shipping Edge speaker, not an unwired engine', async () => {
    const calls = await preview('yue', 'TTS-009');
    expect(calls.gtts).toEqual([]);
    expect(calls.edge).toHaveLength(1);
    expect(catalogMod.isShippingEdgeVoice(calls.edge[0]!)).toBe(true);
  });
});
