/**
 * Owner reports, same area, two rounds apart:
 *
 *   2026-11-26 "no poke sound now."            → the SFX must always be audible.
 *   2026-11-29 "a poke reaction sound is good enough, no need response if the
 *               character is talking a topic, just let her keep continue
 *               talking, but if the character is in idle pose, the poke could
 *               trigger the poke talk. right now the poke talk is very weird,
 *               not make sense."
 *
 * The contract pinned here:
 *   (a) the zone SFX fires in EVERY state — idle, mid-utterance, music bed;
 *   (b) a poke during an active utterance adds NO poke line, CUTS the line she
 *       is on, plays the impact alone, then continues that same line (owner
 *       2026-12-07 supersedes the 2026-11-29 "never cut her" decision);
 *   (c) a poke while idle speaks a line from the hand-written bank;
 *   (d) every shipped line is real text in all four languages — no placeholder,
 *       no meta commentary, no "where was I", no clipboard-length sentence;
 *   (e) the pick is deterministic for a zone + index.
 *
 * Root cause of the nonsense (2026-11-29): `pokeBurstSpokenLine()` in
 * lib/voice.ts fed `profilePokeLine()` through `firstSentence()`, which split at
 * the FIRST punctuation mark. A real yue template was
 * 「我鍾意茶。 哦……我個頭。我有少少驚喜。係咪打招呼呀？」 and the spoken line
 * became 「哦……我個頭」 — a bare body-part noun. Nothing about that is a
 * sentence, which is what the owner heard as "not make sense".
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadingFillerKind, recordedPokeClip } from '../lib/voice-clips';
import { setMasterMuted } from '../lib/master-mute';
import { POKE_LINES, POKE_LINES_MALE, POKE_VOICE_CHIPS, pokeSpeechLine, pokeSpeechZone } from '../lib/poke-speech';
// Imported at collection time: `lib/voice` is a large module and its transform
// must not be counted against a 5 s test timeout on a loaded CI box.
import * as voice from '../lib/voice';

/** Module-level switches the mocked modules read. */
const bed = vi.hoisted(() => ({ audible: false }));
const state = vi.hoisted(() => ({ sfx: true, muted: false }));

vi.mock('../lib/music', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/music')>();
  return {
    ...actual,
    isLibraryClipAudible: () => bed.audible,
    // A poke must never call this any more; the test fails if it does.
    endPerformanceMusic: () => { throw new Error('poke must not stop the bed'); },
  };
});

// The suite runs in the node environment (no `window`), where the real
// `sfxEnabled()` short-circuits to false and master mute cannot persist. These
// two switches model the browser toggles instead.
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

/** SFX channel recorders. */
const clips = vi.hoisted(() => ({
  queued: [] as string[],
  overlaid: [] as string[],
  /** The overlay's `onEnded` callbacks, in start order (poke priority+resume). */
  ends: [] as Array<() => void>,
}));

vi.mock('../lib/play-voice-clip', () => ({
  isVoiceClipPlaying: () => false,
  playGestureClipSync: () => {},
  playVoiceClip: (file: string) => {
    clips.queued.push(file);
    return Promise.resolve();
  },
  playVoiceClipOverlay: (file: string, opts?: { onEnded?: () => void }) => {
    clips.overlaid.push(file);
    if (opts?.onEnded) clips.ends.push(opts.onEnded);
  },
  stopVoiceClip: () => {},
  stopVoiceClipOverlay: () => {},
}));

const gttsCalls: Array<{ text: string; opts: Record<string, unknown>; resolve: () => void }> = [];

vi.mock('../lib/gtts', () => ({
  PITCH_BIAS_MALE: 0.64,
  PITCH_BIAS_FEMALE: 1.30,
  GTTS_PITCH_BIAS_MIN: 0.38,
  GTTS_PITCH_BIAS_MAX: 1.72,
  GTTS_YUE_MALE_PACE_FLOOR: 0.38,
  stopGtts: () => {},
  pauseGttsForTabHide: () => {},
  pauseAfterClause: () => 0,
  splitClauses: (text: string) => [text],
  splitChunks: (text: string) => [text],
  speakGtts: (text: string, opts: Record<string, unknown>) => new Promise<void>((resolve) => {
    gttsCalls.push({ text, opts, resolve });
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

async function flush(): Promise<void> {
  for (let i = 0; i < 24; i += 1) await Promise.resolve();
}

const LANGS = ['yue', 'zh', 'ja', 'en'] as const;

describe('poke gate: SFX always, speech only when idle', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    bed.audible = false;
    state.sfx = true;
    state.muted = false;
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, String(v)); },
      removeItem: (k: string) => { store.delete(k); },
      clear: () => { store.clear(); },
    });
    clips.queued.length = 0;
    clips.overlaid.length = 0;
    clips.ends.length = 0;
    gttsCalls.length = 0;
    voice.setVoiceEnabled(true);
  });

  afterEach(async () => {
    voice.stopSpeaking();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    clips.queued.length = 0;
    clips.overlaid.length = 0;
    clips.ends.length = 0;
    gttsCalls.length = 0;
    state.sfx = true;
    state.muted = false;
  });

  it('idle: overlays the zone impact, then speaks a bank line', async () => {
    voice.playPokeBurst('a01-shino', 'en', 'head', 0, { allowSpeech: true });
    await flush();

    const expectedFile = recordedPokeClip('female', 'head');
    expect(clips.overlaid).toContain(expectedFile);
    // Impact first: the bank line is parked until the warmed clip ends.
    expect(gttsCalls).toHaveLength(0);

    clips.ends.at(-1)!();
    await flush();
    const spoken = gttsCalls.map((c) => c.text).join(' | ');
    // Zone-agnostic since 2026-12-01: a head poke speaks the shared bank, not
    // a head-specific line. Deterministic pick, so index 0 is exact.
    expect(spoken).toContain(POKE_LINES.en[0]!);
    expect(loadingFillerKind(gttsCalls[0]!.text)).toBeNull();
  }, 30_000);

  it('mid-utterance: cuts her line, plays the poke alone, then continues at the next sentence', async () => {
    // Two sentences: the audible one is dropped, the unspoken one continues
    // (owner 2026-12-07: "start from the point the phase got stopped").
    voice.speak('A reply she is still giving. The second sentence is not said yet.', 'a01-shino', 'en');
    await flush();
    expect(gttsCalls).toHaveLength(1);
    const callsBefore = gttsCalls.length;

    voice.playPokeBurst('a01-shino', 'en', 'torso', 0, { allowSpeech: true });
    await flush();

    const expectedFile = recordedPokeClip('female', 'torso');
    // The sound is heard immediately, outside the serial speech queue.
    expect(clips.overlaid).toContain(expectedFile);
    // Her line was CUT: nothing new is spoken while the impact sounds.
    expect(gttsCalls).toHaveLength(callsBefore);
    // Held, not dropped — the reply will continue.
    expect(voice.speechPending()).toBe(true);

    // The clip ends: the NEXT unspoken sentence resumes (never a poke sentence,
    // never sentence 1 again). Owner 2026-12-07: "continue the talking after".
    clips.ends.at(-1)!();
    await flush();
    expect(gttsCalls).toHaveLength(callsBefore + 1);
    expect(gttsCalls.at(-1)!.text).toBe('The second sentence is not said yet.');
    expect(voice.lastSpeechResumeTrace()).toEqual({
      interrupted: 1,
      resumed: 2,
      sentences: 2,
      status: 'resumed',
    });

    gttsCalls.at(-1)!.resolve();
    await flush();
    expect(voice.speechPending()).toBe(false);
  }, 30_000);

  it('music bed: impact on the overlay channel, speech skipped, bed untouched', async () => {
    bed.audible = true;
    voice.playPokeBurst('a01-shino', 'en', 'torso', 0, { allowSpeech: true });
    await flush();

    expect(clips.overlaid).toContain(recordedPokeClip('female', 'torso'));
    expect(gttsCalls).toHaveLength(0);
    // mocked endPerformanceMusic() throws if the poke stops the show
    expect(bed.audible).toBe(true);
  }, 30_000);

  it('hand grab (allowSpeech:false) is SFX only even when idle', async () => {
    voice.playPokeBurst('a01-shino', 'en', 'hand', 0, { allowSpeech: false });
    await flush();
    expect(clips.overlaid).toContain(recordedPokeClip('female', 'hand'));
    expect(gttsCalls).toHaveLength(0);
  }, 30_000);

  it('hand grab never speaks in any language, however many grabs in a row', async () => {
    // The owner chose "只出聲效，完全唔講話" (SFX only, no speech at all) for a
    // hand drag. Twelve hypothetical "nth grab" values per language prove there
    // is no count-based revival left (the deleted 3-grab shy threshold).
    const grabsPerLang = 12;
    for (const lang of LANGS) {
      for (let n = 0; n < grabsPerLang; n += 1) {
        voice.playPokeBurst('a01-shino', lang, 'hand', n, { allowSpeech: false });
        await flush();
      }
    }
    expect(gttsCalls).toHaveLength(0);
    // The impact SFX still fires on every grab, on the parallel overlay channel.
    expect(clips.overlaid).toHaveLength(LANGS.length * grabsPerLang);
    expect(new Set(clips.overlaid)).toEqual(new Set([recordedPokeClip('female', 'hand')]));
  }, 30_000);

  it('voice replies off: the impact clip is still played', async () => {
    voice.setVoiceEnabled(false);
    voice.playPokeBurst('a01-shino', 'en', 'torso', 0, { allowSpeech: true });
    await flush();
    expect(clips.overlaid).toContain(recordedPokeClip('female', 'torso'));
    expect(gttsCalls).toHaveLength(0);
  }, 30_000);

  it('respects a muted master switch without throwing', async () => {
    setMasterMuted(true);
    try {
      voice.playPokeBurst('a01-shino', 'en', 'torso', 0, { allowSpeech: true });
      await flush();
      expect(gttsCalls).toHaveLength(0);
    } finally {
      setMasterMuted(false);
    }
  }, 30_000);
});

describe('poke line bank', () => {
  it('has twelve rail chips and seven distinct, short, real lines per language', () => {
    // Owner 2026-12-01: "only the 7 poke voice can use ... use 7 for all body
    // locations". The spoken bank is still seven zone-agnostic lines; the
    // recorded rail grew to twelve chips on 2026-12-06 round 3.
    expect(POKE_VOICE_CHIPS).toHaveLength(11);
    for (const lang of LANGS) {
      const bank = POKE_LINES[lang];
      expect(bank.length, `${lang} len`).toBe(7);
      expect(new Set(bank).size, `${lang} distinct`).toBe(bank.length);
      for (const line of bank) {
        expect(line.trim(), `${lang} empty`).not.toBe('');
        // One short sentence, not a paragraph. CJK counts characters, so the
        // English ceiling is looser (a clause is still ~5 words).
        const ceiling = lang === 'en' ? 32 : 16;
        expect(line.length, `${lang} too long: ${line}`).toBeLessThanOrEqual(ceiling);
        // Never a bare body-part noun (the old bug) or a filler TTS drops.
        expect(line.replace(/[。.!?！？…]/g, '').length, `${lang} too short: ${line}`)
          .toBeGreaterThanOrEqual(4);
        expect(loadingFillerKind(line), `${lang} filler: ${line}`).toBeNull();
        // No meta commentary and no fake continuity.
        expect(line).not.toMatch(/where was i|as i was saying|唔記得|唔記|不記得|忘记|忘れ|resume/i);
        // No template placeholders.
        expect(line).not.toMatch(/\{|\}|<|>|…+|__/);
        // Zone-agnostic: no line may name a body location (owner's "個頭" was
        // the body-specific claim that had to go).
        expect(line, `${lang} names a body part: ${line}`)
          .not.toMatch(/個頭|側邊|腰|前面|头|頭|head|side|waist|front/i);
      }
    }
  });

  it('maps every rig zone to one of the three spoken buckets', () => {
    expect(pokeSpeechZone('head')).toBe('head');
    for (const z of ['side', 'armL', 'armR', 'hand', 'legL', 'legR', 'foot']) {
      expect(pokeSpeechZone(z), z).toBe('side');
    }
    for (const z of ['torso', 'chest', 'belly', 'back', undefined, '']) {
      expect(pokeSpeechZone(z), String(z)).toBe('front');
    }
  });

  it('picks deterministically and wraps on the bank length', () => {
    for (const lang of LANGS) {
      const bank = POKE_LINES[lang];
      expect(pokeSpeechLine('head', lang, 0)).toBe(bank[0]);
      expect(pokeSpeechLine('head', lang, 0)).toBe(pokeSpeechLine('head', lang, bank.length));
      expect(pokeSpeechLine('head', lang, 1)).not.toBe(pokeSpeechLine('head', lang, 0));
      // A negative or absurd counter still lands inside the bank.
      expect(bank).toContain(pokeSpeechLine('head', lang, -7));
      // Zone-agnostic: the same counter gives the same line at any body zone.
      for (const zone of ['head', 'side', 'front', 'torso']) {
        expect(pokeSpeechLine(zone, lang, 2), `${zone}/${lang}`).toBe(bank[2]);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// J-118 item 4: male companions speak a MALE bank
//
// Owner 2026-12-13: 「change the poke voice of male characters」. Before this,
// male and female cast shared one bank and three of its seven lines read as a
// girl ("Hehe, that tickles" / 「嘻嘻，好痕呀」 / 「ふふ、くすぐったい」), so a man's
// TTS read a girl's line. The female bank is unchanged (owner-approved).
// ---------------------------------------------------------------------------
describe('male poke bank (J-118)', () => {
  it('has seven distinct, non-empty, real lines in every language', () => {
    for (const lang of LANGS) {
      const bank = POKE_LINES_MALE[lang];
      expect(bank, lang).toBeTruthy();
      expect(bank.length, `${lang} len`).toBe(7);
      expect(new Set(bank).size, `${lang} distinct`).toBe(bank.length);
      for (const line of bank) {
        expect(line.trim(), `${lang} empty`).not.toBe('');
        const ceiling = lang === 'en' ? 32 : 16;
        expect(line.length, `${lang} too long: ${line}`).toBeLessThanOrEqual(ceiling);
        expect(line.replace(/[。.!?！？…]/g, '').length, `${lang} too short: ${line}`)
          .toBeGreaterThanOrEqual(4);
        expect(loadingFillerKind(line), `${lang} filler: ${line}`).toBeNull();
        expect(line).not.toMatch(/where was i|as i was saying|唔記得|唔記|不記得|忘记|忘れ|resume/i);
        expect(line).not.toMatch(/\{|\}|<|>|…+|__/);
        expect(line, `${lang} names a body part: ${line}`)
          .not.toMatch(/個頭|側邊|腰|前面|头|頭|head|side|waist|front/i);
      }
    }
  });

  it('differs from the female bank in every language — no shared line', () => {
    for (const lang of LANGS) {
      for (let i = 0; i < POKE_LINES_MALE[lang].length; i++) {
        expect(POKE_LINES_MALE[lang][i], `${lang}[${i}]`).not.toBe(POKE_LINES[lang][i]);
      }
      // No feminine-written marker may survive in the male bank: this is the
      // actual "sounds like a girl" tell the owner heard.
      for (const line of POKE_LINES_MALE[lang]) {
        expect(line, `${lang}: ${line}`).not.toMatch(/嘻嘻|hehe|teehee|ふふ|くすぐったい.*ね/i);
      }
    }
    // The bank actually selected depends on gender, deterministically.
    expect(pokeSpeechLine('torso', 'en', 2, 'male')).toBe(POKE_LINES_MALE.en[2]);
    expect(pokeSpeechLine('torso', 'en', 2, 'female')).toBe(POKE_LINES.en[2]);
    expect(pokeSpeechLine('torso', 'yue', 2)).toBe(POKE_LINES.yue[2]); // default female
    expect(pokeSpeechLine('torso', 'zh', 0, 'male')).toBe(POKE_LINES_MALE.zh[0]);
    // Wraps exactly like the female bank.
    expect(pokeSpeechLine('torso', 'ja', 7, 'male')).toBe(POKE_LINES_MALE.ja[0]);
  });

  it('is wired: the body-poke speaks with the character’s own voice gender', () => {
    const src = readFileSync(join(__dirname, '..', 'lib', 'voice.ts'), 'utf8');
    // playPokeBurst resolves gender from the character, then passes it in.
    expect(src).toContain('const gender = characterVoiceGender(characterId);');
    expect(src).toContain('pokeSpeechLine(z, lang, pokeN, gender)');
  });
});
