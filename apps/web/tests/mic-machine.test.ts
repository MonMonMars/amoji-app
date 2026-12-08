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
  type MicFailureReason,
  type MicState,
} from '../lib/mic-machine';
import type { MicIssue } from '../lib/mic-recovery';

/**
 * The rules of the chat mic, tested directly.
 *
 * ChatPanel used to hold four independent booleans (`listening`, `micDismissed`,
 * `micIssue`, `micModeRef`). Nothing kept them consistent, which is how the orb
 * could glow over a dead recognizer and how a failure could latch the button
 * off. The union in `lib/mic-machine.ts` is supposed to make those states
 * unrepresentable — these tests hold it to that, and to the "a late callback
 * cannot resurrect a session" rule that iOS backgrounding needed.
 */

const failed = (issue: MicIssue): Extract<MicState, { phase: 'failed' }> => ({
  phase: 'failed',
  reason: micFailureReason(issue),
  issue,
});

describe('mic lifecycle transitions', () => {
  it('walks off → requesting → armed → listening → armed', () => {
    const requesting = transitionMic(MIC_OFF, { type: 'request' });
    expect(requesting.phase).toBe('requesting');

    const armed = transitionMic(requesting, { type: 'opened' });
    expect(armed.phase).toBe('armed');
    expect(isMicLive(armed)).toBe(true);

    const speaking = transitionMic(armed, { type: 'speech-start' });
    expect(speaking.phase).toBe('listening');

    const quiet = transitionMic(speaking, { type: 'speech-end' });
    expect(quiet.phase).toBe('armed');
  });

  it('never lights the orb before the session actually opened', () => {
    // The old bug: the glow was set on the tap. `requesting` must stay dark.
    expect(isMicLive(MIC_OFF)).toBe(false);
    expect(isMicLive({ phase: 'requesting' })).toBe(false);
    expect(isMicRequesting({ phase: 'requesting' })).toBe(true);
    expect(isMicLive({ phase: 'armed' })).toBe(true);
  });

  it('cannot reach `armed` without a request', () => {
    // A probe that resolves out of nowhere must not turn the mic on.
    expect(transitionMic(MIC_OFF, { type: 'opened' })).toBe(MIC_OFF);
    expect(isMicLive(transitionMic({ phase: 'failed', reason: 'busy', issue: 'busy' }, { type: 'opened' }))).toBe(false);
  });

  it('ignores speech events outside a live session', () => {
    expect(transitionMic(MIC_OFF, { type: 'speech-start' })).toBe(MIC_OFF);
    expect(transitionMic({ phase: 'requesting' }, { type: 'speech-start' }).phase).toBe('requesting');
    expect(transitionMic({ phase: 'armed' }, { type: 'speech-end' }).phase).toBe('armed');
  });

  it('ignores a second request while one is in flight or a session is live', () => {
    const requesting = { phase: 'requesting' } as const;
    const armed = { phase: 'armed' } as const;
    const listening = { phase: 'listening' } as const;
    expect(transitionMic(requesting, { type: 'request' })).toBe(requesting);
    expect(transitionMic(armed, { type: 'request' })).toBe(armed);
    expect(transitionMic(listening, { type: 'request' })).toBe(listening);
  });

  it('lets a tap retry from a failed state', () => {
    expect(transitionMic(failed('denied'), { type: 'request' }).phase).toBe('requesting');
  });

  it('cannot be live and failed at the same time', () => {
    const bad = failed('busy');
    expect(isMicLive(bad)).toBe(false);
    expect(isMicFailed(bad)).toBe(true);
    expect(micNeedsAttention(bad)).toBe(true);
    expect(micFailedIssue(bad)).toBe('busy');
    // …and the inverse holds: a live state carries no failure copy.
    expect(micFailedIssue({ phase: 'armed' })).toBeNull();
    expect(micFailedIssue({ phase: 'listening' })).toBeNull();
    expect(micNeedsAttention({ phase: 'listening' })).toBe(false);
  });

  it('records a failure from any phase, including mid-session', () => {
    const fromListening = transitionMic({ phase: 'listening' }, { type: 'fail', issue: 'denied' });
    expect(fromListening).toEqual({ phase: 'failed', reason: 'denied', issue: 'denied' });
    expect(isMicLive(fromListening)).toBe(false);
  });

  it('turns off from every phase and lands on the shared MIC_OFF identity', () => {
    const states: MicState[] = [
      { phase: 'off' },
      { phase: 'requesting' },
      { phase: 'armed' },
      { phase: 'listening' },
      failed('no-device'),
    ];
    for (const state of states) {
      expect(transitionMic(state, { type: 'turn-off' })).toBe(MIC_OFF);
      expect(transitionMic(state, { type: 'reset' })).toBe(MIC_OFF);
    }
    // Reusing one object lets ChatPanel's setState skip a no-op re-render.
    expect(transitionMic(MIC_OFF, { type: 'turn-off' })).toBe(MIC_OFF);
  });

  it('a callback from an abandoned session cannot resurrect it', () => {
    // The iOS shape: the user taps off (or the page hides) mid-request, then
    // the old probe resolves. `opened` is dropped, so the mic stays off.
    const off = transitionMic({ phase: 'requesting' }, { type: 'turn-off' });
    expect(off.phase).toBe('off');
    expect(transitionMic(off, { type: 'opened' })).toBe(off);
    expect(transitionMic(off, { type: 'speech-start' })).toBe(off);
    expect(isMicLive(off)).toBe(false);

    // Same for an onEnd that arrives after the user already turned it off.
    expect(transitionMic(off, { type: 'fail', issue: 'error' }).phase).toBe('failed');
    expect(transitionMic(off, { type: 'turn-off' })).toBe(MIC_OFF);
  });
});

describe('failure reasons the UI branches on', () => {
  const table: Array<[MicIssue, MicFailureReason]> = [
    ['denied', 'denied'],
    ['service-blocked', 'denied'],
    ['busy', 'busy'],
    ['no-device', 'no-device'],
    ['constraint', 'constraint'],
    ['service-unreachable', 'network'],
    ['insecure', 'unsupported'],
    ['no-media-devices', 'unsupported'],
    ['no-speech-api', 'unsupported'],
    ['error', 'error'],
  ];

  it.each(table)('%s → %s', (issue, reason) => {
    expect(micFailureReason(issue)).toBe(reason);
    expect(failed(issue).reason).toBe(reason);
  });

  it('keeps the detailed issue so the copy can stay actionable', () => {
    // A coarse bucket alone would flatten "service off" into "blocked".
    const state = transitionMic(MIC_OFF, { type: 'fail', issue: 'service-blocked' });
    expect(state).toEqual({ phase: 'failed', reason: 'denied', issue: 'service-blocked' });
  });
});
