import { describe, expect, it } from 'vitest';
import {
  MIC_OFF,
  isMicFailed,
  isMicLive,
  isMicRequesting,
  micFailedIssue,
  micFailureReason,
  micNeedsAttention,
  transitionMic,
  type MicState,
} from '../lib/mic-machine';
import { micIssueCopy, type MicIssue } from '../lib/mic-recovery';

/**
 * The chat mic is ONE state machine (`lib/mic-machine.ts`), not four booleans.
 * `ChatPanel` derives `listening`, `micDismissed` and `micIssue` from it, so
 * these rules are what stop the two owner-visible shapes from coming back:
 *
 *   - an orb that glows (`listening`) over a recognizer that never attached;
 *   - a failure that latches the control off with no way back on.
 *
 * The union makes both impossible to express: `armed` and `failed` are
 * different branches, and the only path to `armed` is `request → opened`.
 */

const request = transitionMic(MIC_OFF, { type: 'request' });
const armed = transitionMic(request, { type: 'opened' });
const listening = transitionMic(armed, { type: 'speech-start' });
const failed = transitionMic(armed, { type: 'fail', issue: 'denied' });

const PHASES: Array<{ name: string; state: MicState }> = [
  { name: 'off', state: MIC_OFF },
  { name: 'requesting', state: request },
  { name: 'armed', state: armed },
  { name: 'listening', state: listening },
  { name: 'failed', state: failed },
];

describe('mic state machine — the only path to a lit orb', () => {
  it('reaches `armed` only through request → opened', () => {
    expect(MIC_OFF.phase).toBe('off');
    expect(request.phase).toBe('requesting');
    expect(armed.phase).toBe('armed');

    // A probe that resolves without a request cannot open anything.
    expect(transitionMic(MIC_OFF, { type: 'opened' })).toBe(MIC_OFF);
    // A second `opened` (two recognizers attaching) is a no-op.
    expect(transitionMic(armed, { type: 'opened' })).toBe(armed);
    // Tapping again while live must END the session, never restart it.
    expect(transitionMic(armed, { type: 'request' })).toBe(armed);
    expect(transitionMic(request, { type: 'request' })).toBe(request);
  });

  it('moves speech only between armed and listening', () => {
    expect(transitionMic(armed, { type: 'speech-start' })).toBe(listening);
    expect(transitionMic(listening, { type: 'speech-end' })).toBe(armed);
    // Out-of-order VAD callbacks cannot invent a live phase.
    expect(transitionMic(MIC_OFF, { type: 'speech-start' })).toBe(MIC_OFF);
    expect(transitionMic(request, { type: 'speech-start' })).toBe(request);
    expect(transitionMic(armed, { type: 'speech-end' })).toBe(armed);
  });

  it('never lets an in-flight probe resurrect a session the user turned off', () => {
    const off = transitionMic(request, { type: 'turn-off' });
    expect(off).toBe(MIC_OFF);
    // The slow probe then resolves — it must stay off.
    expect(transitionMic(off, { type: 'opened' })).toBe(MIC_OFF);
    expect(transitionMic(off, { type: 'speech-start' })).toBe(MIC_OFF);
  });

  it('turns off from every live/pending phase and is always retryable', () => {
    for (const { name, state } of PHASES) {
      const off = transitionMic(state, { type: 'turn-off' });
      expect(off.phase, name).toBe('off');
      // From off, another turn-off is a no-op, and a tap starts again.
      expect(transitionMic(off, { type: 'turn-off' }), name).toBe(MIC_OFF);
      expect(transitionMic(off, { type: 'request' }).phase, name).toBe('requesting');
    }
  });

  it('reset clears a pending/failed attempt without starting one', () => {
    expect(transitionMic(request, { type: 'reset' })).toBe(MIC_OFF);
    expect(transitionMic(failed, { type: 'reset' })).toBe(MIC_OFF);
  });
});

describe('mic state machine — a failure is its own branch', () => {
  it('cannot be both `armed` and `failed`', () => {
    // The union has no shape with both a live phase and a reason payload.
    expect(failed.phase).toBe('failed');
    expect(Object.keys(failed).sort()).toEqual(['issue', 'phase', 'reason']);
    expect(isMicLive(failed)).toBe(false);
    expect(isMicFailed(failed)).toBe(true);
    expect(micNeedsAttention(failed)).toBe(true);
    expect(micFailedIssue(failed)).toBe('denied');
    // The impossible predicate: this can never be true.
    expect(isMicLive(failed) && isMicFailed(failed)).toBe(false);

    // Every non-failed phase is not a failure; every phase can become one,
    // and the result is never live.
    for (const { name, state } of PHASES) {
      expect(isMicFailed(state), name).toBe(state.phase === 'failed');
      const next = transitionMic(state, { type: 'fail', issue: 'busy' });
      expect(next.phase, name).toBe('failed');
      expect(isMicLive(next), name).toBe(false);
      expect(isMicRequesting(next), name).toBe(false);
      expect(micFailedIssue(next), name).toBe('busy');
    }
  });

  it('a retry from `failed` is allowed; a late `opened` is not', () => {
    expect(transitionMic(failed, { type: 'request' }).phase).toBe('requesting');
    // Without a fresh request, an old `opened` cannot turn `failed` live.
    expect(transitionMic(failed, { type: 'opened' })).toBe(failed);
    expect(isMicLive(failed)).toBe(false);
  });

  it('maps every detailed issue onto a coarse reason', () => {
    const table: Array<[MicIssue, string]> = [
      ['denied', 'denied'],
      ['service-blocked', 'denied'],
      ['busy', 'busy'],
      ['no-device', 'no-device'],
      ['constraint', 'constraint'],
      ['service-unreachable', 'network'],
      ['no-speech-api', 'unsupported'],
      ['insecure', 'unsupported'],
      ['no-media-devices', 'unsupported'],
      ['error', 'error'],
    ];
    for (const [issue, reason] of table) {
      expect(micFailureReason(issue), issue).toBe(reason);
    }
  });

  it('gives each MicFailureReason distinct, actionable copy', () => {
    const samples: Record<ReturnType<typeof micFailureReason>, MicIssue> = {
      denied: 'denied',
      busy: 'busy',
      'no-device': 'no-device',
      constraint: 'constraint',
      network: 'service-unreachable',
      unsupported: 'no-speech-api',
      error: 'error',
    };
    const titles = new Set<string>();
    for (const [reason, issue] of Object.entries(samples)) {
      // The sample must actually classify into the reason under test.
      expect(micFailureReason(issue), reason).toBe(reason);
      const copy = micIssueCopy(issue, 'en', { platform: 'chrome-desktop' });
      expect(copy.title.trim().length, reason).toBeGreaterThan(3);
      expect(copy.body.trim().length, reason).toBeGreaterThan(10);
      titles.add(copy.title);
      // Everything except a missing speech API can plausibly be retried.
      if (reason !== 'unsupported') expect(copy.retry, reason).not.toBeNull();
    }
    expect(titles.size).toBe(Object.keys(samples).length);
  });
});
