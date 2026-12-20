/**
 * Owner 2026-12-07 (verbatim):
 *   "if drag the hand, say something showing the character is shy, very shy"
 *
 * A hand DRAG is a deliberate gesture, distinct from a poke and from a camera
 * orbit. These tests pin:
 *   · the drag/poke/off-hand classifier;
 *   · the escalating shy bank in all four languages (never a fallback line);
 *   · that the 1-in-5 poke cadence cannot suppress the shy line;
 *   · that the camera contract (Bible rule 4) still owns every other one-finger
 *     drag, and only a grab that STARTED on a hand can emit the shy event.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  EMPTY_SHY_HAND_DRAG,
  SHY_HAND_DRAG_HOLD_MS,
  SHY_HAND_DRAG_MOVE_PX,
  SHY_HAND_DRAG_RESET_MS,
  SHY_HAND_LINES,
  SHY_HAND_MOOD,
  advanceShyHandDrag,
  classifyHandTouch,
  shouldShyHandDrag,
  shyHandDragLine,
  shyHandTierFor,
} from '../lib/shy-hand-drag';
import {
  readPokeResponseCadence,
  resetPokeResponseCadence,
  shouldSpeakPokeResponse,
} from '../lib/poke-response-cadence';
import { POKE_LINES } from '../lib/poke-speech';
import { safeIdleFallback } from '../lib/spoken-line-sanity';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(path.join(here, rel), 'utf8');
const LANGS = ['en', 'yue', 'zh', 'ja'] as const;
type Lang = (typeof LANGS)[number];

beforeEach(() => resetPokeResponseCadence());

describe('hand drag vs hand poke vs camera orbit', () => {
  it('a drag on the hand is the shy gesture', () => {
    expect(SHY_HAND_DRAG_MOVE_PX).toBe(18);
    expect(shouldShyHandDrag({ onHand: true, movedPx: 0, heldMs: 120 })).toBe(false);
    expect(shouldShyHandDrag({ onHand: true, movedPx: SHY_HAND_DRAG_MOVE_PX, heldMs: 120 })).toBe(true);
    expect(classifyHandTouch({ onHand: true, movedPx: 40, heldMs: 120 })).toBe('drag');
  });

  it('a quick poke on the hand is still a tap, not a shy drag', () => {
    expect(classifyHandTouch({ onHand: true, movedPx: 2, heldMs: 120 })).toBe('tap');
    expect(shouldShyHandDrag({ onHand: true, movedPx: 2, heldMs: 120 })).toBe(false);
    // The ordinary poke path is untouched: quick (<350 ms) + still (≤8 px).
    const canvas = read('../components/CompanionCanvas.tsx');
    expect(canvas).toContain('performance.now() - p.t < 350');
    expect(canvas).toContain('Math.hypot(e.clientX - p.sx, e.clientY - p.sy) <= 8');
    expect(canvas).toContain('onPokeRef.current?.(pokeZone, pokeDirection, pokeSection.id)');
  });

  it('a long hold on the hand is reachable without a precise drag', () => {
    expect(SHY_HAND_DRAG_HOLD_MS).toBe(600);
    expect(shouldShyHandDrag({ onHand: true, movedPx: 0, heldMs: SHY_HAND_DRAG_HOLD_MS })).toBe(true);
    expect(shouldShyHandDrag({ onHand: true, movedPx: 0, heldMs: SHY_HAND_DRAG_HOLD_MS - 1 })).toBe(false);
    expect(classifyHandTouch({ onHand: true, movedPx: 0, heldMs: SHY_HAND_DRAG_HOLD_MS })).toBe('drag');
  });

  it('a drag that did not start on a hand can never be shy', () => {
    expect(shouldShyHandDrag({ onHand: false, movedPx: 0, heldMs: 0 })).toBe(false);
    expect(shouldShyHandDrag({ onHand: false, movedPx: 900, heldMs: 9_000 })).toBe(false);
    expect(classifyHandTouch({ onHand: false, movedPx: 900, heldMs: 9_000 })).toBe('none');
  });

  it('Bible rule 4: one-finger orbit is untouched and emits no shy line', () => {
    const canvas = read('../components/CompanionCanvas.tsx');
    // The ONE camera mapping still owns one-pointer movement.
    expect(canvas).toContain('resolveCameraGesture(pointers.size)');
    expect(canvas).toContain("gesture === 'orbit' && p.moved > 6");
    // The shy probe exists only inside the hand-drag branch, which returns
    // before the camera mapping — the camera never rotates while a hand is held.
    const move = canvas.slice(
      canvas.indexOf('const onPointerMove'),
      canvas.indexOf('const onPointerUp'),
    );
    const handBranch = move.indexOf('handDrag && e.pointerId === handDrag.pointerId && handDrag.released < 0');
    const shyProbe = move.indexOf('shouldShyHandDrag');
    const cameraMapping = move.indexOf('const gesture = resolveCameraGesture');
    expect(handBranch).toBeGreaterThan(-1);
    expect(shyProbe).toBeGreaterThan(handBranch);
    expect(cameraMapping).toBeGreaterThan(shyProbe);
    expect(move.slice(handBranch, cameraMapping)).toContain('return;');
    // The event fires through ONE one-shot helper, never from the orbit path.
    expect(canvas.match(/onHandDragRef\.current\?\.\(\)/g)).toHaveLength(1);
    expect(canvas).toContain('handDrag.shyFired = true');
  });
});

describe('shy hand-drag bank — escalation', () => {
  it('tiers: 1st flustered, 2nd more bashful, 3rd+ very shy', () => {
    expect(shyHandTierFor(1)).toBe(1);
    expect(shyHandTierFor(2)).toBe(2);
    expect(shyHandTierFor(3)).toBe(3);
    expect(shyHandTierFor(9)).toBe(3);
  });

  it('1st, 2nd and 3rd drags produce three different sentences in every language', () => {
    for (const lang of LANGS) {
      const [first, second, third] = [1, 2, 3].map((n) => shyHandDragLine(lang, n));
      expect(first).toBeTruthy();
      expect(second).toBeTruthy();
      expect(third).toBeTruthy();
      expect(new Set([first, second, third]).size).toBe(3);
      expect(first).not.toBe(second);
      expect(second).not.toBe(third);
    }
  });

  it('no two consecutive drags ever repeat — including tier 3 cycling', () => {
    for (const lang of LANGS) {
      for (let n = 1; n <= 12; n += 1) {
        expect(shyHandDragLine(lang, n)).not.toBe(shyHandDragLine(lang, n + 1));
      }
    }
  });

  it('a run expires 20 s after the last drag and starts flustered again', () => {
    expect(SHY_HAND_DRAG_RESET_MS).toBe(20_000);
    let state = EMPTY_SHY_HAND_DRAG;
    for (const now of [0, 100, 200]) state = advanceShyHandDrag(state, now).state;
    expect(state.count).toBe(3);
    expect(advanceShyHandDrag(state, 200 + SHY_HAND_DRAG_RESET_MS - 1).tier).toBe(3);
    const expired = advanceShyHandDrag(state, 200 + SHY_HAND_DRAG_RESET_MS);
    expect(expired.tier).toBe(1);
    expect(expired.count).toBe(1);
  });
});

describe('shy hand-drag bank — language quality', () => {
  it('every language has nine non-empty, distinct shy lines', () => {
    for (const lang of LANGS) {
      const all = [1, 2, 3].flatMap((n) => SHY_HAND_LINES[lang][n as 1 | 2 | 3]);
      expect(all).toHaveLength(9);
      for (const line of all) expect(line.trim().length).toBeGreaterThan(0);
      expect(new Set(all).size).toBe(all.length);
    }
  });

  it('the same escalation step reads differently in all four languages', () => {
    for (const n of [1, 2, 3, 4, 5]) {
      const lines = LANGS.map((lang) => shyHandDragLine(lang, n));
      expect(new Set(lines).size).toBe(LANGS.length);
    }
  });

  it('never falls back to the poke or generic presence lines', () => {
    for (const lang of LANGS as readonly Lang[]) {
      const fallbacks = new Set<string>([
        ...POKE_LINES[lang],
        ...[0, 1, 2, 3, 4, 5].map((n) => safeIdleFallback(lang, n)),
      ]);
      const shy = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => shyHandDragLine(lang, n));
      for (const line of shy) {
        expect(fallbacks.has(line)).toBe(false);
        expect(line).not.toMatch(/我喺度|我在这里|I'm here|待って/);
      }
    }
  });

  it('uses the existing embarrassment expression, not a new mood id', () => {
    expect(SHY_HAND_MOOD).toEqual({ embarrassment: 0.95 });
  });
});

describe('shy line vs the 1-in-5 poke cadence', () => {
  it('two drags speak while the poke run is at 1, and pokes keep their cadence', () => {
    // A real poke moved the run to 1/5 and stayed silent.
    expect(shouldSpeakPokeResponse(100)).toBe(false);
    expect(readPokeResponseCadence()).toEqual({ count: 1, lastPokeAt: 100 });

    // Two deliberate drags both produce a line. The cadence is not consulted.
    const first = advanceShyHandDrag(EMPTY_SHY_HAND_DRAG, 200);
    const second = advanceShyHandDrag(first.state, 300);
    expect(shyHandDragLine('en', first.count)).toBeTruthy();
    expect(shyHandDragLine('en', second.count)).toBeTruthy();
    expect(readPokeResponseCadence()).toEqual({ count: 1, lastPokeAt: 100 });

    // Pokes 2–4 remain silent; poke 5 still speaks exactly once.
    expect(shouldSpeakPokeResponse(200)).toBe(false);
    expect(shouldSpeakPokeResponse(300)).toBe(false);
    expect(shouldSpeakPokeResponse(400)).toBe(false);
    expect(shouldSpeakPokeResponse(500)).toBe(true);
  });

  it('the shy module and wiring never import/consult the poke cadence', () => {
    expect(read('../lib/shy-hand-drag.ts')).not.toMatch(/from ['"][^'"]*poke-response-cadence['"]/);
    const panel = read('../components/ChatPanel.tsx');
    const dragBlock = panel.slice(
      panel.indexOf('const lastHandDragRef = useRef(handDragCount)'),
      panel.indexOf('// Quiet-period BODY motion'),
    );
    expect(dragBlock).not.toContain('shouldSpeakPokeResponse');
    expect(dragBlock).not.toContain('playPokeBurst');
  });
});

describe('shy hand-drag wiring', () => {
  it('chat page threads the drag counter into ChatPanel', () => {
    const page = read('../app/chat/page.tsx');
    expect(page).toContain('onHandDrag={handleHandDrag}');
    expect(page).toContain('setHandDrag((c) => c + 1)');
    expect(page).toContain('handDragCount={handDrag}');
    expect(page).toContain('const [handDrag, setHandDrag] = useState(0)');
  });

  it('canvas exposes the event and ChatPanel speaks the line with the shy face', () => {
    const canvas = read('../components/CompanionCanvas.tsx');
    expect(canvas).toContain('onHandDrag?: () => void');
    expect(canvas).toContain('onHandDragRef.current = onHandDrag');
    const panel = read('../components/ChatPanel.tsx');
    expect(panel).toContain('handDragCount = 0');
    expect(panel).toContain('advanceShyHandDrag(shyHandDragRef.current, Date.now())');
    expect(panel).toContain('shyHandDragLine(lang, step.count)');
    expect(panel).toContain('applyContentMood({ ...SHY_HAND_MOOD })');
    expect(panel).toMatch(/\bspeak\s*\(\s*line,/);
    // Touch reaction only: it must not paint chat history or interrupt-ordering
    // internals (voice.ts resume stays untouched).
    expect(panel).not.toContain('setHistory([...history, { role: \'assistant\', content: line');
  });
});
