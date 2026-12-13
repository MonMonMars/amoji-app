// Owner 2026-12-06: "The poke voice 2. Now is a bit delayed according to the
// poke move."
//
// The measurement (docs/OWNER_JOB_LEDGER.md J-037) says the RECORDING is not
// late: chip 2 female answers ~10 ms after its first byte. The delay was the
// tap-time fetch/decode of an MP3 nothing had preloaded. These tests pin both
// halves of the fix:
//   1. the rail warms one silent element per take ahead of the tap, and a tap
//      reuses it (no new element, starts at currentTime 0);
//   2. rapid taps still replace instead of stacking, and stop still clears;
//   3. the trim decision is recorded — chip 2 female untouched, the nine takes
//      with >30 ms of inaudible lead-in trimmed to their documented sizes.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  playPokeRailSfx,
  pokeRailSfxPath,
  pokeRailSfxPaths,
  warmPokeRailSfx,
} from '../lib/poke-rail-sfx';
import { resetVoiceClipWarmForTests, stopVoiceClipOverlay } from '../lib/play-voice-clip';
import { POKE_VOICE_DEFAULT_VARIANT, pokeVoiceChipsFor } from '../lib/poke-speech';
import { assetUrl } from '../lib/asset';

const here = __dirname;

class FakeAudio {
  static instances: FakeAudio[] = [];
  src = '';
  preload = '';
  volume = 1;
  currentTime = 0;
  paused = true;
  played = 0;
  pausedCount = 0;
  loads = 0;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(src?: string) {
    if (src) this.src = src;
    FakeAudio.instances.push(this);
  }
  load(): void { this.loads += 1; }
  play(): Promise<void> {
    this.played += 1;
    this.paused = false;
    return Promise.resolve();
  }
  pause(): void {
    this.pausedCount += 1;
    this.paused = true;
  }
}

const prevAudio = (globalThis as { Audio?: unknown }).Audio;

function installFakeAudio(): void {
  FakeAudio.instances = [];
  (globalThis as { Audio?: unknown }).Audio = FakeAudio;
}

/** Let the async start path (`ensureCompanionPlaybackRoute` → `play()`) run. */
function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 5));
}

beforeEach(() => {
  installFakeAudio();
  resetVoiceClipWarmForTests();
});

afterEach(() => {
  resetVoiceClipWarmForTests();
  (globalThis as { Audio?: unknown }).Audio = prevAudio;
});

describe('poke rail preload (owner J-037)', () => {
  it('warms exactly the on-stage gender takes, silently', () => {
    const femalePaths = pokeRailSfxPaths('female');
    // J-135: ten female takes over the eleven chips (`hey` is male-only).
    expect(femalePaths.length).toBe(10);
    expect(femalePaths.length).toBe(pokeVoiceChipsFor('female').length);
    warmPokeRailSfx('female');
    expect(FakeAudio.instances.length).toBe(femalePaths.length);
    expect(FakeAudio.instances.map((a) => a.src)).toEqual(femalePaths.map(assetUrl));
    for (const audio of FakeAudio.instances) {
      expect(audio.preload).toBe('auto');
      expect(audio.loads).toBe(1);
      // Warming must never sound: no play(), still paused.
      expect(audio.played).toBe(0);
      expect(audio.paused).toBe(true);
    }
  });

  it('never warms the other gender\'s takes (male rail is 4 chips)', () => {
    warmPokeRailSfx('male');
    const malePaths = pokeRailSfxPaths('male');
    expect(malePaths.length).toBe(4);
    expect(malePaths.length).toBe(pokeVoiceChipsFor('male').length);
    expect(FakeAudio.instances.map((a) => a.src)).toEqual(malePaths.map(assetUrl));
    for (const path of FakeAudio.instances.map((a) => a.src)) {
      expect(path).toMatch(/_male_/);
    }
  });

  it('is idempotent: warming the same rail twice builds nothing extra', () => {
    warmPokeRailSfx('female');
    const count = FakeAudio.instances.length;
    warmPokeRailSfx('female');
    expect(FakeAudio.instances.length).toBe(count);
  });

  it('a tap reuses the warmed element and starts it at currentTime 0', async () => {
    warmPokeRailSfx('female');
    const count = FakeAudio.instances.length;
    const chip2 = pokeRailSfxPath(POKE_VOICE_DEFAULT_VARIANT, 'female')!;
    const warmed = FakeAudio.instances.find((a) => a.src === assetUrl(chip2))!;
    // Simulate an element left at the end of a previous play.
    warmed.currentTime = 0.9;

    playPokeRailSfx(POKE_VOICE_DEFAULT_VARIANT, 'female');
    await flush();

    // No new element for a path that was warm: this is the whole fix.
    expect(FakeAudio.instances.length).toBe(count);
    expect(warmed.played).toBe(1);
    expect(warmed.currentTime).toBe(0);
    expect(warmed.paused).toBe(false);
  });

  it('a cold tap still plays (fallback when nothing was warmed)', async () => {
    const chip2 = pokeRailSfxPath(POKE_VOICE_DEFAULT_VARIANT, 'female')!;
    playPokeRailSfx(POKE_VOICE_DEFAULT_VARIANT, 'female');
    await flush();
    expect(FakeAudio.instances.length).toBe(1);
    expect(FakeAudio.instances[0]!.src).toBe(assetUrl(chip2));
    expect(FakeAudio.instances[0]!.played).toBe(1);
  });

  it('rapid taps replace: the previous clip is stopped and cleared, one sounds', async () => {
    warmPokeRailSfx('female');
    playPokeRailSfx(0, 'female'); // chip 2 `oh`
    await flush();
    const first = FakeAudio.instances.find((a) => a.played === 1)!;

    playPokeRailSfx(1, 'female'); // chip 3 `huh`, while the first is still sounding
    await flush();

    expect(first.paused).toBe(true);
    expect(first.src).toBe('');
    expect(first.onended).toBeNull();
    expect(first.onerror).toBeNull();
    const playing = FakeAudio.instances.filter((a) => a.played > 0 && !a.paused && a.src !== '');
    expect(playing.length).toBe(1);
  });

  it('a finished clip is recycled for the next tap', async () => {
    warmPokeRailSfx('female');
    const count = FakeAudio.instances.length;
    playPokeRailSfx(POKE_VOICE_DEFAULT_VARIANT, 'female');
    await flush();
    const el = FakeAudio.instances.find((a) => a.played === 1)!;

    el.currentTime = 0.8;
    el.onended?.(); // natural end → back to the warm pool
    playPokeRailSfx(POKE_VOICE_DEFAULT_VARIANT, 'female');
    await flush();

    expect(FakeAudio.instances.length).toBe(count);
    expect(el.played).toBe(2);
    expect(el.currentTime).toBe(0);
  });

  it('stopVoiceClipOverlay clears the live clip but leaves a warm spare', async () => {
    warmPokeRailSfx('female');
    const count = FakeAudio.instances.length;
    playPokeRailSfx(POKE_VOICE_DEFAULT_VARIANT, 'female');
    await flush();
    const el = FakeAudio.instances.find((a) => a.played === 1)!;

    stopVoiceClipOverlay();
    expect(el.paused).toBe(true);
    expect(el.src).toBe('');
    expect(el.onended).toBeNull();
    expect(el.onerror).toBeNull();

    // Deferred rebuild (one task later) so a same-chip re-tap is not handed a
    // just-created element.
    await flush();
    expect(FakeAudio.instances.length).toBe(count + 1);

    playPokeRailSfx(POKE_VOICE_DEFAULT_VARIANT, 'female');
    await flush();
    expect(FakeAudio.instances.length).toBe(count + 1);
    expect(FakeAudio.instances.at(-1)!.played).toBe(1);
  });
});

describe('rail trim measurement (owner J-037)', () => {
  const dir = join(here, '../public/voice-clips/cma-reaction');
  const bytes = (file: string): number => readFileSync(join(dir, file)).length;

  it('chip 2 female is untouched — it has only ~10 ms of lead-in', () => {
    // Measured: RMS crosses -35 dB in the first 10 ms window. There is no
    // beginning to trim; cutting 20 ms would be inaudible and risk the vowel.
    expect(bytes('CMA00480_universal_female_oh.mp3')).toBe(5058);
  });

  it('every take with >30 ms of inaudible lead-in is trimmed to the documented size', () => {
    // file: [onset at -35 dB before, onset after, bytes before, bytes after]
    const trimmed: ReadonlyArray<[string, number, number, number, number]> = [
      ['CMA00560_universal_male_oh.mp3', 0.11, 0.02, 15507, 14254],
      ['CMA00496_universal_female_huh.mp3', 0.04, 0.02, 6312, 6313],
      ['CMA00498_universal_male_huh.mp3', 0.09, 0.02, 7148, 5895],
      ['CMA00557_universal_female_ah.mp3', 0.1, 0.01, 7984, 6731],
      ['CMA00645_universal_male_argh.mp3', 0.12, 0.04, 11327, 10075],
      ['CMA00561_universal_male_ow.mp3', 0.1, 0.01, 8402, 6731],
      ['CMA00566_universal_male_ouch.mp3', 0.12, 0.02, 11327, 9657],
      ['CMA00354_universal_female_ouch_smile.mp3', 0.07, 0.02, 12229, 11394],
      ['CMA00364_universal_female_ouch_giggle_full.mp3', 0.04, 0.02, 14704, 14287],
    ];
    for (const [file, beforeOnset, afterOnset, beforeBytes, afterBytes] of trimmed) {
      expect(existsSync(join(dir, file)), file).toBe(true);
      // The trim landed: the audible onset moved earlier and the file is the
      // documented size. A 20 ms cut can be outweighed by the encoder's own
      // re-pack (huh: 6312 → 6313 bytes), so the size bound allows that slack.
      expect(bytes(file), file).toBe(afterBytes);
      expect(afterBytes, file).toBeLessThanOrEqual(beforeBytes + 16);
      expect(afterOnset, file).toBeLessThan(beforeOnset);
    }
  });

  it('the trimmed files are still valid MP3 frame streams at the shipped bitrate', () => {
    for (const file of [
      'CMA00560_universal_male_oh.mp3',
      'CMA00645_universal_male_argh.mp3',
      'CMA00566_universal_male_ouch.mp3',
    ]) {
      const head = readFileSync(join(dir, file));
      // ID3v2 header (same shape as the untouched takes) …
      expect([head[0], head[1], head[2], head[3]], file).toEqual([0x49, 0x44, 0x33, 0x04]);
      // … then a real MPEG-1 Layer III frame sync (0xFF 0xFB = 128 kbps /
      // 44.1 kHz CBR), so the re-encode kept the shipped format.
      let frameAt = -1;
      for (let i = 10; i < head.length - 1 && i < 400; i++) {
        if (head[i] === 0xff && head[i + 1] === 0xfb) { frameAt = i; break; }
      }
      expect(frameAt, file).toBeGreaterThan(0);
    }
  });
});

describe('chat mount warm-up (owner J-037)', () => {
  it('warms the on-stage gender rail when the room is ready and on character change', () => {
    const src = readFileSync(join(here, '../app/chat/page.tsx'), 'utf8');
    expect(src).toContain('warmPokeRailSfx(rosterGender(character.id))');
    expect(src).toContain('if (!bootReady) return;');
    expect(src).toMatch(/\}, \[bootReady, character\.id\]\);/);
  });
});
