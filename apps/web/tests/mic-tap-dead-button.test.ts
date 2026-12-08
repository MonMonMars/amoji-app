/**
 * THE BUTTON MUST NEVER LATCH DEAD (owner 2026-12-08, iPhone Safari, `.385`).
 *
 * Owner, verbatim: 「但是問題是在手機上的Safari連按那個mic 的按鈕也按不到，
 * microphone的按鈕完全是死的，完全沒有反應，按鈕完全是死，那不是microphone
 * 的問題吧」 — "on iPhone Safari you cannot even press the mic button; it is
 * completely dead, no response at all. That is not a microphone problem."
 *
 * He was right. `ChatPanel.mic()` used to hold a recorder handle and, for any
 * phase that was not `recording`, call `handle.cancel()` and `return` — while
 * the only code that ever cleared that ref was the turn's own `onResult`, which
 * a cancelled turn never fires. So ONE tap that arrived while the capture was
 * still opening (the second press of 「連按」, a repeated press because nothing
 * seemed to happen) wedged the ref, and every later tap cancelled an already
 * cancelled handle and returned before any audio code ran. The button was dead
 * for the rest of the session with the microphone perfectly fine — which is why
 * three audio-internals rewrites never changed his report.
 *
 * These tests pin the decision table that replaced it. They are executed logic,
 * not string sniffing, except for the last block, which pins the two places a
 * future edit could re-introduce the wedge in the component itself.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  MIC_OPEN_TIMEOUT_MS,
  MIC_TURN_TIMEOUT_MS,
  micTurnOverrun,
  planMicTap,
  planRecorderTap,
} from '../lib/mic-tap';
import type { RecorderPhase } from '../lib/mic-recorder';

const PHASES: RecorderPhase[] = ['idle', 'requesting', 'recording', 'uploading', 'failed'];

const chatSource = () => readFileSync(join(__dirname, '..', 'components/ChatPanel.tsx'), 'utf8');

describe('a tap over a recorder handle is never a silent no-op', () => {
  it('a live recording is stopped by the next tap — one turn per tap', () => {
    expect(planRecorderTap({ hasHandle: true, recorderPhase: 'recording' })).toEqual({
      kind: 'stop',
    });
  });

  it('a handle that is still OPENING is discarded and this tap starts a turn', () => {
    // The exact row the owner hit: press, press again before the capture opens.
    expect(planRecorderTap({ hasHandle: true, recorderPhase: 'requesting' })).toEqual({
      kind: 'start',
      discardHandle: true,
    });
  });

  it('every non-recording phase with a handle asks the caller to discard it', () => {
    for (const recorderPhase of PHASES) {
      const plan = planRecorderTap({ hasHandle: true, recorderPhase });
      // Each plan is actionable: stop the live turn, or start a real attempt.
      expect(['stop', 'start']).toContain(plan.kind);
      if (recorderPhase === 'recording') {
        expect(plan).toEqual({ kind: 'stop' });
      } else {
        // Crucially `discardHandle` — a stale handle MUST be cancelled and the
        // ref cleared, or the button latches dead for the session.
        expect(plan).toEqual({ kind: 'start', discardHandle: true });
      }
    }
  });

  it('no handle at all is a plain fresh attempt', () => {
    for (const recorderPhase of PHASES) {
      expect(planRecorderTap({ hasHandle: false, recorderPhase })).toEqual({
        kind: 'start',
        discardHandle: false,
      });
    }
  });

  it('an idle handle never blocks starting: twice in a row still starts', () => {
    // After the first tap's turn ends badly, the second tap must still run.
    const first = planRecorderTap({ hasHandle: false, recorderPhase: 'idle' });
    expect(first).toEqual({ kind: 'start', discardHandle: false });
    const second = planRecorderTap({ hasHandle: true, recorderPhase: 'failed' });
    expect(second).toEqual({ kind: 'start', discardHandle: true });
  });
});

describe('the other paths keep their shipped behaviour', () => {
  it('PC Chrome (recogniser) is untouched: a tap is voice mode', () => {
    expect(
      planMicTap({ path: 'speech-recognition', hasHandle: false, recorderPhase: 'idle' }),
    ).toEqual({ kind: 'voice-mode' });
  });

  it('no capture at all names the honest issue, per capability', () => {
    expect(
      planMicTap({
        path: 'none',
        captureBlocked: 'no-capture',
        hasHandle: false,
        recorderPhase: 'idle',
      }),
    ).toEqual({ kind: 'unavailable', issue: 'no-media-devices' });
    expect(
      planMicTap({
        path: 'none',
        captureBlocked: 'no-transcriber',
        hasHandle: false,
        recorderPhase: 'idle',
      }),
    ).toEqual({ kind: 'unavailable', issue: 'no-speech-api' });
  });
});

describe('a wedged turn is bounded, so it can never look dead for ever', () => {
  it('the open budget is wide enough for a real phone, not a guess at zero', () => {
    expect(MIC_OPEN_TIMEOUT_MS).toBeGreaterThanOrEqual(8_000);
    // The whole-turn budget must exceed the recorder's own 20 s ceiling.
    expect(MIC_TURN_TIMEOUT_MS).toBeGreaterThan(20_000);
  });

  it('overrun is silent inside the budget and names the budget it blew', () => {
    expect(micTurnOverrun(0, false)).toBeNull();
    expect(micTurnOverrun(MIC_OPEN_TIMEOUT_MS - 1, false)).toBeNull();
    // The capture opened: only the longer budget applies, no early cut.
    expect(micTurnOverrun(MIC_OPEN_TIMEOUT_MS, true)).toBeNull();
    expect(micTurnOverrun(MIC_OPEN_TIMEOUT_MS, false)).toBe('open');
    expect(micTurnOverrun(MIC_TURN_TIMEOUT_MS - 1, true)).toBeNull();
    expect(micTurnOverrun(MIC_TURN_TIMEOUT_MS, true)).toBe('turn');
    expect(micTurnOverrun(MIC_TURN_TIMEOUT_MS, false)).toBe('turn');
  });
});

describe('ChatPanel executes the table (pins the seam that broke)', () => {
  const src = chatSource();

  it('mic() decides through planMicTap, not ad-hoc flags', () => {
    const mic = src.indexOf('const mic = () => {');
    expect(mic).toBeGreaterThan(-1);
    expect(src.indexOf('planMicTap({', mic)).toBeGreaterThan(mic);
  });

  it('the old silent cancel-and-return is gone', () => {
    // The exact shape that wedged the ref: cancel a non-live handle, then return.
    expect(src).not.toMatch(/isRecorderPhaseLive\(recorderPhaseRef\.current\)\)?\s*handle\.stop\(\);\s*else\s*handle\.cancel\(\);/);
    // And the ref is released on the retry path, never left holding a dead handle.
    expect(src).toContain('if (plan.discardHandle) {');
    const start = src.indexOf('if (plan.kind === \'start\') {');
    const block = src.slice(start, src.indexOf('if (plan.kind === \'unavailable\')'));
    expect(block).toContain('recorderRef.current?.cancel()');
    expect(block).toContain('recorderRef.current = null;');
    expect(block).toContain('recorderPhaseRef.current = \'idle\';');
  });

  it('a turn is bounded and the bounds are cleared by its own result', () => {
    expect(src).toContain('armTurnBounds();');
    expect(src).toContain('clearTurnBounds();');
    const onResult = src.indexOf('onResult: (result) => {');
    const bounds = src.indexOf('clearTurnBounds();', onResult);
    expect(bounds).toBeGreaterThan(onResult);
    // The timeout path releases the handle — otherwise the button latches dead.
    const tick = src.indexOf('const over: MicTurnWatchdog | null = micTurnOverrun(');
    expect(tick).toBeGreaterThan(-1);
    const after = src.slice(tick);
    expect(after).toContain('recorderRef.current?.cancel()');
    expect(after).toContain('recorderRef.current = null;');
    expect(after).toContain('open-timeout');
    expect(after).toContain('turn-timeout');
  });

  it('an accepted tap is VISIBLE immediately — ring, spinner, aria-busy', () => {
    // Requesting must never look like the off state; that is what made him
    // press again (and that press is what wedged the turn).
    expect(src).toContain('const micOpening = isMicRequesting(micState);');
    expect(src).toContain('data-mic-state={micState.phase}');
    expect(src).toContain('aria-busy={micOpening || undefined}');
    expect(src).toContain('data-testid="hero-mic-opening"');
    expect(src).toContain("t(lang, 'micOpening')");
  });
});
