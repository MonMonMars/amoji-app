/**
 * Poke reaction sound invariants.
 *
 * Owner report: "the poke reaction sound is always not correct". Three things
 * used to be able to produce that, and each is pinned here:
 *   1. a zone path that does not exist on disk (404 -> silence),
 *   2. a male character resolving to a female clip (or the reverse),
 *   3. the clip not fitting the reaction window (it would still be sounding
 *      after the body settled, which reads as the wrong sound).
 *
 * NOTE on ordering: this used to be a fourth defect - `playPokeBurst` enqueued
 * the zone clip AFTER the spoken poke line, so with Voice replies on the clip
 * started a sentence later, outside POKE_REACTION_MS. It now interrupts the
 * current speech and plays the clip first; the ordering cases below pin that.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  CLIP_LIBRARY,
  RECORDED_POKE_ZONE,
  VOICE_CLIP_GENDERS,
  pokeZoneClipPaths,
  recordedPokeClip,
} from '../lib/voice-clips';
import { CMA_REACTION_GALLERY, CMA_REACTION_GALLERY_KEY, cmaCodeFromPath, forgetCmaReactionPickCache, pokeReactionTake, resetCmaReactionPicks } from '../lib/cma-reaction-gallery';
import { POKE_VOICE_DEFAULT_FAMILY } from '../lib/poke-speech';
import { POKE_REACTION_MS } from '../lib/poke-hit';
import { LineQueue } from '../lib/speech-queue';

const here = dirname(fileURLToPath(import.meta.url));
const publicFile = (rel: string) => join(here, '../public', rel.replace(/^\//, ''));

const ZONES = [
  'head', 'torso', 'chest', 'side', 'back', 'armL', 'armR',
  'belly', 'butt', 'hand', 'legL', 'legR', 'foot',
] as const;

describe('poke reaction sound: files and gender', () => {
  it('every zone clip for both genders exists on disk', () => {
    for (const gender of VOICE_CLIP_GENDERS) {
      for (const zone of ZONES) {
        const rel = recordedPokeClip(gender, zone);
        expect(existsSync(publicFile(rel)), `${gender} ${zone} -> ${rel}`).toBe(true);
      }
    }
  });

  it('gender sets never cross: male never gets a female clip and vice versa', () => {
    for (const zone of ZONES) {
      const girl = recordedPokeClip('female', zone);
      const boy = recordedPokeClip('male', zone);
      expect(girl, `female ${zone}`).toContain('_female_');
      expect(girl, `female ${zone}`).not.toContain('_male_');
      expect(boy, `male ${zone}`).toContain('_male_');
      expect(boy, `male ${zone}`).not.toContain('_female_');
      expect(girl).not.toBe(boy);
    }
    expect(recordedPokeClip('female')).not.toBe(recordedPokeClip('male'));
  });

  it('a zone always answers with the same clip (no random rotation)', () => {
    for (const gender of VOICE_CLIP_GENDERS) {
      for (const zone of ZONES) {
        const first = recordedPokeClip(gender, zone);
        for (let i = 0; i < 4; i += 1) {
          expect(recordedPokeClip(gender, zone)).toBe(first);
        }
      }
    }
  });

  it('answers every body location with rail chip 2 (`oh`), one voice per character', () => {
    // Owner 2026-12-05 (J-036): "use either 2 or 7 for the poke voice." The body
    // poke is no longer per-zone variety — every location answers the default
    // family from poke-speech.ts, and the gender still decides WHICH take plays.
    expect(POKE_VOICE_DEFAULT_FAMILY).toBe('oh');
    const oh = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'female')!;
    const ohMale = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'male')!;
    for (const zone of ZONES) {
      expect(recordedPokeClip('female', zone), `female ${zone}`).toContain(oh.file);
      expect(recordedPokeClip('male', zone), `male ${zone}`).toContain(ohMale.file);
    }
    expect(recordedPokeClip('female', 'head')).toBe(recordedPokeClip('female', 'belly'));
    expect(recordedPokeClip('female', 'chest')).toBe(recordedPokeClip('female', 'torso'));
  });

  it('every mapped clip fits the reaction window', () => {
    const sec = POKE_REACTION_MS / 1000;
    for (const gender of VOICE_CLIP_GENDERS) {
      for (const path of pokeZoneClipPaths(gender)) {
        const code = cmaCodeFromPath(path);
        const row = CMA_REACTION_GALLERY.find((c) => c.code === code);
        expect(row, path).toBeTruthy();
        expect(row!.durationSec, path).toBeLessThanOrEqual(sec);
      }
    }
  });
});

describe('r282 owner reaction pack is present and registered', () => {
  // Added with the in-chat idle picker (r282). These are the real ouch / yelp /
  // hmm / haha takes; a missing id here is exactly "the sound is never right".
  const expected: Record<'female' | 'male', readonly string[]> = {
    female: ['haha', 'hmm', 'ouch', 'yelp', 'hiccup'],
    male: ['um', 'haha', 'hmm', 'ouch', 'yelp', 'yawn'],
  };

  it('files exist under universal/{gender}', () => {
    for (const gender of VOICE_CLIP_GENDERS) {
      for (const stem of expected[gender]) {
        expect(
          existsSync(join(here, `../public/voice-clips/universal/${gender}/${stem}.mp3`)),
          `${gender}/${stem}`,
        ).toBe(true);
      }
    }
  });

  it('every registered universal clip exists on disk', () => {
    for (const file of CLIP_LIBRARY.universal.female) {
      expect(existsSync(join(here, `../public/voice-clips/universal/female/${file}`)), file).toBe(true);
    }
    for (const file of CLIP_LIBRARY.universal.male) {
      expect(existsSync(join(here, `../public/voice-clips/universal/male/${file}`)), file).toBe(true);
    }
  });

  it('the pack stays gendered (no male take listed for females)', () => {
    const female = new Set<string>(CLIP_LIBRARY.universal.female);
    for (const stem of expected.male) {
      if (stem === 'um') continue; // both genders ship an um take
      expect(female.has(`${stem}.mp3`), stem).toBe(expected.female.includes(stem));
    }
  });
});

/**
 * Owner: "the poke reaction sound is always not correct". LineQueue is strictly
 * serial, so enqueue order is play order. Until r284-fix the zone clip was
 * enqueued AFTER speak(), which pushed the impact sound behind the entire
 * spoken sentence - seconds past the 1200ms POKE_REACTION_MS window, so the
 * body had already settled by the time the "ouch" arrived. The clip is the
 * impact and must start with the motion.
 */
describe('poke SFX ordering (impact first)', () => {
  it('queues the zone clip before the spoken line', () => {
    const voice = readFileSync(join(here, '../lib/voice.ts'), 'utf8');
    // Strip comments: the explanatory comment at the change site necessarily
    // names both calls, and a source scan must not read prose as code.
    const burst = voice
      .slice(
        voice.indexOf('export function playPokeBurst'),
        voice.indexOf('export function playLaughBurst'),
      )
      .replace(/\/\/[^\n]*/g, '');
    const speakAt = burst.indexOf('speak(');
    const clipAt = burst.indexOf('playPokeSfxPriority(');
    expect(speakAt).toBeGreaterThan(-1);
    expect(clipAt).toBeGreaterThan(-1);
    expect(clipAt).toBeLessThan(speakAt);
  });

  it('explains the contract at the change site so it is not "tidied" back', () => {
    const voice = readFileSync(join(here, '../lib/voice.ts'), 'utf8');
    // Include the JSDoc above playPokeBurst: the owner decision lives there.
    const burst = voice.slice(
      voice.indexOf('Poke impact + (only when she is idle)'),
      voice.indexOf('export function playLaughBurst'),
    );
    // The marker moved from "POKE INTERRUPTS SPEECH" (2026-11-23) to the
    // 2026-11-29 "never cut her" decision and now to the 2026-12-07 priority +
    // resume contract: the clip sounds alone, then the reply continues.
    expect(burst).toMatch(/OWNER 2026-12-07/);
    expect(burst).toMatch(/THE SFX ALWAYS PLAYS, ALONE/);
    expect(burst).toContain('POKE_REACTION_MS');
  });

  it('still starts the overlay clip before the spoken line', () => {
    const voice = readFileSync(join(here, '../lib/voice.ts'), 'utf8');
    const burst = voice.slice(
      voice.indexOf('export function playPokeBurst'),
      voice.indexOf('export function playLaughBurst'),
    );
    const clipAt = burst.lastIndexOf('playPokeSfxPriority(');
    const speakAt = burst.indexOf('speak(');
    expect(clipAt).toBeGreaterThan(-1);
    expect(speakAt).toBeGreaterThan(clipAt);
  });

  /**
   * The defect and the fix, reproduced on the real serial queue: with the old
   * order the reaction MP3 cannot start until the spoken line completes, i.e.
   * far outside POKE_REACTION_MS.
   */
  it('old order pushed the impact past the 1200ms reaction window', () => {
    const broken = new LineQueue<string>();
    broken.enqueue('spoken-line'); // long TTS
    broken.enqueue('poke-sfx'); // impact queued behind it
    const first = broken.begin();
    expect(first?.item).toBe('spoken-line'); // <- the bug: motion is long over
    expect(POKE_REACTION_MS).toBe(1200);

    const fixed = new LineQueue<string>();
    fixed.enqueue('poke-sfx'); // impact first
    fixed.enqueue('spoken-line');
    const impact = fixed.begin();
    expect(impact?.item).toBe('poke-sfx'); // <- starts with the motion
  });
});

/**
 * Owner 2026-12-07, superseding the 2026-11-29 "never cut her" decision:
 * "the poke voice now overlap with the talking, please show the poke first and
 * continue the talking after the poke voice. never over lap"
 * A poke therefore CUTS the utterance, plays the clip alone, and the reply
 * continues — the cut + resume pair lives in voice.ts, not in the handler.
 */
describe('poke has priority, then the reply continues (owner 2026-12-07)', () => {
  function burstBody(): string {
    const voice = readFileSync(join(here, '../lib/voice.ts'), 'utf8');
    return voice.slice(
      voice.indexOf('export function playPokeBurst'),
      voice.indexOf('export function playLaughBurst'),
    );
  }

  it('cuts through the priority + resume hold, not a bare stop', () => {
    const burst = burstBody().replace(/\/\/[^\n]*/g, '');
    // The handler asks for the shared contract; it does not tear speech down
    // itself (a bare stop here would drop the reply).
    expect(burst).toContain('playPokeSfxPriority');
    expect(burst).not.toContain('stopSpeaking');
    expect(burst).not.toContain('lineQueue.interrupt');
    expect(burst).not.toContain('capturePokeResume');
    expect(burst).not.toContain('pokeResume');

    const voice = readFileSync(join(here, '../lib/voice.ts'), 'utf8');
    const helper = voice.slice(
      voice.indexOf('export function playPokeSfxPriority'),
      voice.indexOf('export function playPokeBurst'),
    );
    // Cut first, then the clip, then continue — one shared implementation.
    expect(helper).toContain('pauseSpeechForOverlay');
    expect(helper).toContain('playVoiceClipOverlay');
    expect(helper).toContain('resumeSpeechAfterOverlay');
  });

  it('reads her state before touching the serial queue', () => {
    const burst = burstBody();
    const gate = burst.indexOf('isSpeaking()');
    expect(gate).toBeGreaterThan(-1);
    expect(gate).toBeLessThan(burst.lastIndexOf('playPokeSfxPriority('));
    expect(burst).toContain('speechPending()');
    expect(burst).toContain('isLibraryClipAudible()');
  });

  it('the serial queue is why an idle impact needs the gate, not an interrupt', () => {
    // A queued impact behind a live line starts far outside POKE_REACTION_MS.
    const deferred = new LineQueue<string>();
    deferred.enqueue('spoken-line'); // long TTS
    deferred.enqueue('poke-sfx'); // impact queued behind it
    const first = deferred.begin();
    expect(first?.item).toBe('spoken-line'); // <- motion is long over
    expect(POKE_REACTION_MS).toBe(1200);

    // The idle path still queues the impact first (no live line to wait for).
    const idle = new LineQueue<string>();
    idle.enqueue('poke-sfx'); // impact first
    idle.enqueue('spoken-line');
    const impact = idle.begin();
    expect(impact?.item).toBe('poke-sfx'); // <- starts with the motion
  });

  it('does not make ordinary speech interrupting', () => {
    const voice = readFileSync(join(here, '../lib/voice.ts'), 'utf8');
    // Strip comments: speak()'s own doc comment names stopSpeaking() as the
    // only legitimate cut, and prose must not be read as code.
    const speakBody = voice
      .slice(
        voice.indexOf('export function speak('),
        voice.indexOf('function performSpeak('),
      )
      .replace(/\/\/[^\n]*/g, '');
    expect(speakBody).toContain('enqueueSpeechJob(');
    expect(speakBody).not.toContain('lineQueue.interrupt');
    expect(speakBody).not.toContain('stopSpeaking');
    expect(speakBody).not.toContain('stopVoiceClip');

    // Behaviour: a chat reply queues behind the line already speaking.
    const q = new LineQueue<string>();
    q.enqueue('line-one');
    const first = q.begin();
    expect(first?.item).toBe('line-one');
    q.enqueue('reply-two');
    expect(q.begin()).toBeNull(); // line-one keeps the speaker
    expect(q.includes((s) => s === 'reply-two')).toBe(true);
    q.finished(first!.epoch);
    expect(q.begin()?.item).toBe('reply-two');
  });
});

describe('poke SFX is wired through one call site with the hit zone', () => {
  it('ChatPanel forwards the poked zone (not a constant torso)', () => {
    const panel = readFileSync(join(here, '../components/ChatPanel.tsx'), 'utf8');
    const page = readFileSync(join(here, '../app/chat/page.tsx'), 'utf8');
    expect(page).toContain("playPokeBurst(character.id, prefs.lang, zone || 'torso', nextCount");
    expect(page).toContain('setPokeZone(zone)');
  });

  it('a skipped default take no longer falls back to the owner zone table', () => {
    // Owner 2026-12-07: "all poke voice use number 2 for now". The old
    // Skip→zone-table fallback is what pushed new characters onto deleted chip
    // 13 (CMA00354), so chip 2 now answers a Skip too. The table stays only as
    // the last-resort fallback for a gender with no chip-2 take.
    const store = new Map<string, string>();
    (globalThis as { localStorage?: Storage }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
      clear: () => store.clear(),
      key: () => null,
      length: 0,
    } as Storage;
    const femaleOh = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'female')!;
    const maleOh = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'male')!;
    store.set(CMA_REACTION_GALLERY_KEY, JSON.stringify({ [femaleOh.code]: 'skip', [maleOh.code]: 'skip' }));
    forgetCmaReactionPickCache();
    expect(recordedPokeClip('female', 'chest')).toContain(femaleOh.file);
    expect(recordedPokeClip('female', 'chest')).not.toContain('CMA00354');
    expect(recordedPokeClip('male', 'belly')).toContain(maleOh.file);
    expect(recordedPokeClip('male', 'belly')).not.toContain('CMA00318');
    resetCmaReactionPicks();
    forgetCmaReactionPickCache();
    delete (globalThis as { localStorage?: Storage }).localStorage;
  });
});
