/**
 * Owner 2026-12-06 (verbatim):
 *   "no need to have the poke response phase every time the user poke, may be
 *    around 5 pokes result one poke response phase. never one poke one
 *    response. around 5 continue poke result in one response phase. and it
 *    count again after 20 seconds."
 *
 * This pins the spoken-poke cadence only. The right-rail SFX chips and the body
 * recoil are explicitly NOT throttled: the rail stays one-tap-one-sound and the
 * canvas still reacts to every poke.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  EMPTY_POKE_RESPONSE_CADENCE,
  POKE_RESPONSE_EVERY,
  POKE_RESPONSE_RESET_MS,
  advancePokeResponseCadence,
  readPokeResponseCadence,
  resetPokeResponseCadence,
  shouldSpeakPokeResponse,
  type PokeResponseCadenceState,
} from '../lib/poke-response-cadence';
import { pokeRailSfxPath } from '../lib/poke-rail-sfx';
import { POKE_VOICE_CHIPS } from '../lib/poke-speech';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(path.join(here, rel), 'utf8');

/** Drive the pure reducer through a list of poke timestamps. */
function runPokes(
  times: readonly number[],
  start: Readonly<PokeResponseCadenceState> = EMPTY_POKE_RESPONSE_CADENCE,
): { spoken: number[]; state: PokeResponseCadenceState } {
  const spoken: number[] = [];
  let state: PokeResponseCadenceState = { ...start };
  for (const now of times) {
    const step = advancePokeResponseCadence(state, now);
    state = step.state;
    if (step.speak) spoken.push(now);
  }
  return { spoken, state };
}

beforeEach(() => resetPokeResponseCadence());

describe('spoken poke cadence — five pokes, one response', () => {
  it('states the owner numbers as constants', () => {
    expect(POKE_RESPONSE_EVERY).toBe(5);
    expect(POKE_RESPONSE_RESET_MS).toBe(20_000);
  });

  it('pokes 1–4 are silent and poke 5 speaks exactly once', () => {
    const { spoken, state } = runPokes([100, 200, 300, 400, 500]);
    expect(spoken).toEqual([500]);
    // The response reset the run, so the next poke starts at 1.
    expect(state.count).toBe(0);
    expect(state.lastPokeAt).toBe(500);
  });

  it('after poke 5 the counter resets: pokes 6–9 silent, poke 10 speaks', () => {
    const { spoken } = runPokes([100, 200, 300, 400, 500, 600, 700, 800, 900, 1000]);
    expect(spoken).toEqual([500, 1000]);
  });

  it('never speaks on two consecutive pokes, however they are spaced under 20 s', () => {
    // Deterministic irregular gaps (all < 20 s), so this is not only the
    // perfectly-paced happy path.
    const times: number[] = [];
    let now = 0;
    for (let i = 0; i < 50; i++) {
      now += 1200 + ((i * 7919) % 9000);
      times.push(now);
    }
    const { spoken } = runPokes(times);
    expect(spoken).toHaveLength(10);
    const indices = spoken.map((t) => times.indexOf(t));
    for (let i = 1; i < indices.length; i++) {
      expect(indices[i]! - indices[i - 1]!).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('spoken poke cadence — the 20 s run window', () => {
  it('keeps the count at 19_999 ms and resets at exactly 20_000 ms', () => {
    const kept: PokeResponseCadenceState = { count: 3, lastPokeAt: 0 };
    const keptStep = advancePokeResponseCadence(kept, 19_999);
    expect(keptStep.state.count).toBe(4);
    expect(keptStep.speak).toBe(false);

    const resetStep = advancePokeResponseCadence(kept, 20_000);
    expect(resetStep.state.count).toBe(1);
    expect(resetStep.speak).toBe(false);
  });

  it('does not speak the old run’s 5th poke when the window has expired', () => {
    const oneAway: PokeResponseCadenceState = { count: 4, lastPokeAt: 0 };
    expect(advancePokeResponseCadence(oneAway, 19_999).speak).toBe(true);
    expect(advancePokeResponseCadence(oneAway, 20_000).speak).toBe(false);
  });

  it('measures the window from the last poke, not from the last response', () => {
    // t=0 is the state the 5th poke leaves: a response just happened.
    // Silent pokes 10 s apart would each reset if the clock ran from the
    // response (0), so the run could never reach 5. Measuring from the last
    // poke lets the four silent pokes accumulate and the fifth one speak.
    const { spoken } = runPokes([10_000, 20_000, 30_000, 40_000, 41_000], {
      count: 0,
      lastPokeAt: 0,
    });
    expect(spoken).toEqual([41_000]);
  });
});

describe('spoken poke cadence — module session state', () => {
  it('a 50-poke rapid burst yields exactly 10 responses, never adjacent', () => {
    const spokenAt: number[] = [];
    for (let i = 1; i <= 50; i++) {
      if (shouldSpeakPokeResponse(i * 10)) spokenAt.push(i);
    }
    expect(spokenAt).toEqual([5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
    for (let i = 1; i < spokenAt.length; i++) {
      expect(spokenAt[i]! - spokenAt[i - 1]!).toBeGreaterThanOrEqual(2);
    }
  });

  it('resetPokeResponseCadence() clears both the count and the clock', () => {
    shouldSpeakPokeResponse(100);
    shouldSpeakPokeResponse(200);
    shouldSpeakPokeResponse(300);
    expect(readPokeResponseCadence()).toEqual({ count: 3, lastPokeAt: 300 });

    resetPokeResponseCadence();
    expect(readPokeResponseCadence()).toEqual({ count: 0, lastPokeAt: null });

    // The next poke is a fresh run: silent #1, not the old #4.
    expect(shouldSpeakPokeResponse(20_000)).toBe(false);
    expect(readPokeResponseCadence()).toEqual({ count: 1, lastPokeAt: 20_000 });
  });
});

describe('rail chip SFX is not throttled', () => {
  it('the rail and its player never import the spoken cadence', () => {
    expect(read('../components/ChatIdlePokeRails.tsx')).not.toContain('poke-response-cadence');
    expect(read('../lib/poke-rail-sfx.ts')).not.toContain('poke-response-cadence');
    // The chat page keeps the rail callback direct: one tap, one rail clip.
    expect(read('../app/chat/page.tsx')).toContain(
      'playPokeRailSfx(variant, rosterGender(character.id))',
    );
  });

  it('every chip still resolves its SFX before and after a cadence run', () => {
    resetPokeResponseCadence();
    const before = POKE_VOICE_CHIPS.map((chip) => pokeRailSfxPath(chip.variant, 'female'));
    // Advance the spoken cadence through a full silent + response cycle.
    for (let i = 0; i < 5; i++) shouldSpeakPokeResponse(i * 100);
    const after = POKE_VOICE_CHIPS.map((chip) => pokeRailSfxPath(chip.variant, 'female'));
    expect(after).toEqual(before);
    expect(before.some((p) => p !== null)).toBe(true);
  });
});

describe('poke motion is not throttled', () => {
  it('ChatPanel always calls playPokeBurst; only allowSpeech is gated', () => {
    const panel = read('../components/ChatPanel.tsx');
    const block = panel.slice(
      panel.indexOf('const lastPokeRef = useRef(pokeCount)'),
      panel.indexOf('const lastHandRef = useRef(handHoldCount)'),
    );
    // The burst (impact SFX + recoil hand-off) runs on every poke event.
    expect(block).toContain('playPokeBurst(characterId, lang, pokeZone');
    // No early return that would skip the burst for a throttled poke.
    expect(block).not.toMatch(/if\s*\([^)]*shouldSpeakPokeResponse[^)]*\)\s*return/);
    // The cadence result reaches ONLY the speak flag.
    expect(block).toContain('shouldSpeakPokeResponse(Date.now())');
    expect(block).toMatch(/allowSpeech:\s*speaks/);
    // The canvas drives the recoil itself and never reads this cadence.
    expect(read('../components/CompanionCanvas.tsx')).not.toContain('poke-response-cadence');
  });
});
