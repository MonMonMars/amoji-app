/**
 * J-138 — the decision table for a held capture that died.
 *
 * Owner (2026-12-13): 「the mic in iphone still not stable, sometimes can work,
 * but most of the time not working, and it stoppes very soon even it works」,
 * and when asked when it stops: 「no pattern」.
 *
 * The rule must be one explicit model (Bible rule 16), not an `if` per call
 * site, and it must make the two failure modes the owner has already lived
 * through impossible:
 *
 *   - a transient platform hiccup must be reopened WITHOUT a tap (J-101's
 *     permanent latch is what made one hiccup look like a broken phone);
 *   - a capture that cannot be cured by retrying must stop, visibly, so the
 *     orb is never lit over a microphone that cannot hear.
 */
import { describe, expect, it } from 'vitest';

import {
  MAX_CAPTURE_RESTARTS,
  captureLossCause,
  decideCaptureRecovery,
} from '../lib/mic-capture-recovery';

describe('J-138 a dead held capture is decided once', () => {
  it('reopens a track the platform ended, without a tap, up to the budget', () => {
    for (let spent = 0; spent < MAX_CAPTURE_RESTARTS; spent += 1) {
      const decision = decideCaptureRecovery({ note: 'track-ended', restartsSoFar: spent });
      expect(decision).toEqual({ action: 'restart', attempt: spent + 1, cause: 'track-ended' });
    }
    // The budget is spent: no third automatic attempt.
    expect(decideCaptureRecovery({ note: 'track-ended', restartsSoFar: MAX_CAPTURE_RESTARTS }))
      .toEqual({ action: 'fallback', cause: 'track-ended' });
  });

  it('never retries what a retry cannot cure', () => {
    for (const note of [
      'NotAllowedError',
      'SecurityError',
      'denied',
      'busy',
      'no-track',
      'no-recorder',
      'pcm-dead',
      'graph-suspended',
      '',
    ]) {
      expect(decideCaptureRecovery({ note, restartsSoFar: 0 })).toMatchObject({ action: 'fallback' });
    }
  });

  it('a negative or malformed budget can never loop', () => {
    expect(decideCaptureRecovery({ note: 'track-ended', restartsSoFar: -5 }))
      .toMatchObject({ action: 'restart', attempt: 1 });
    // A NaN budget is not a licence to retry: fail safe, no restart.
    expect(decideCaptureRecovery({ note: 'track-ended', restartsSoFar: Number.NaN }))
      .toMatchObject({ action: 'fallback' });
  });

  it('names the cause the copy and the trace will show', () => {
    expect(captureLossCause('track-ended')).toBe('track-ended');
    expect(captureLossCause(' no-track ')).toBe('no-track');
    expect(captureLossCause('capture-busy')).toBe('busy');
    expect(captureLossCause('NotAllowedError')).toBe('denied');
    expect(captureLossCause('pcm-dead')).toBe('pcm-dead');
    expect(captureLossCause('pcm-silent')).toBe('pcm-dead');
    expect(captureLossCause('OverconstrainedError')).toBe('other');
  });

  it('the budget is small enough to stay honest', () => {
    expect(MAX_CAPTURE_RESTARTS).toBeGreaterThanOrEqual(1);
    expect(MAX_CAPTURE_RESTARTS).toBeLessThanOrEqual(3);
  });
});
