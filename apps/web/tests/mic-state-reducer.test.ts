/**
 * THE MICROPHONE MODEL — the pure reducer (`.391` rewrite, Bible rule 16).
 *
 * Owner, 2026-12-07 (the instruction this file answers):
 * 「the mic working fine now, so that next time we better rewrite the program
 * rather than fix the old program for weeks. rewrite only takes few hours.
 * fixing takes few weeks. keep this in record」
 *
 * Owner, 2026-12-08, after `.390` shipped: 「Mic Still not working」 /
 * 「I suggest rewrite the mic program」.
 *
 * These tests pin the MODEL, not a device: every phase, every deadline, every
 * named failure, and the two properties the old callback soup could not hold —
 * a settled turn can never be reopened by a late callback, and no deadline can
 * fire for a phase that is no longer current.
 */
import { describe, expect, it } from 'vitest';

import {
  MIC_CAPTURE_PROOF_MS,
  MIC_MAX_TURN_MS,
  MIC_PHASE_DEADLINES,
  MIC_SESSION_OFF,
  micDeadlineFor,
  micFailureDetail,
  micIssueForCode,
  micSessionSettled,
  reduceMicSession,
  type MicFailureCode,
  type MicSessionEvent,
  type MicSessionState,
} from '../lib/mic-state';

const run = (events: MicSessionEvent[], from: MicSessionState = MIC_SESSION_OFF) =>
  events.reduce(reduceMicSession, from);

describe('the phases are one ladder, in order', () => {
  it('off → requesting → opening → live → stopping → transcribing → off', () => {
    const requesting = reduceMicSession(MIC_SESSION_OFF, { type: 'request', strategy: 'recorder-plain' });
    expect(requesting).toMatchObject({ phase: 'requesting', strategy: 'recorder-plain', captured: false });

    const opening = reduceMicSession(requesting, { type: 'stream-open' });
    expect(opening.phase).toBe('opening');

    const live = reduceMicSession(opening, { type: 'recorder-start' });
    expect(live.phase).toBe('live');

    const stopping = reduceMicSession(live, { type: 'stop' });
    expect(stopping.phase).toBe('stopping');

    const transcribing = reduceMicSession(stopping, { type: 'blob' });
    expect(transcribing.phase).toBe('transcribing');

    const off = reduceMicSession(transcribing, { type: 'transcribed' });
    expect(off.phase).toBe('off');
    expect(micSessionSettled(off)).toBe(true);
  });

  it('each request is a NEW turn id, so late events are identifiable', () => {
    const first = reduceMicSession(MIC_SESSION_OFF, { type: 'request', strategy: 'a' });
    const second = reduceMicSession(
      reduceMicSession(first, { type: 'fail', code: 'error' }),
      { type: 'request', strategy: 'b' },
    );
    expect(first.turn).toBe(1);
    expect(second.turn).toBe(2);
  });

  it('refuses an out-of-order phase change instead of trusting it', () => {
    // A recorder that starts after a cancel must not open the microphone.
    const cancelled = reduceMicSession(
      reduceMicSession(MIC_SESSION_OFF, { type: 'request', strategy: 'x' }),
      { type: 'cancel' },
    );
    expect(cancelled.phase).toBe('off');
    expect(reduceMicSession(cancelled, { type: 'stream-open' }).phase).toBe('off');
    expect(reduceMicSession(cancelled, { type: 'recorder-start' }).phase).toBe('off');
    expect(reduceMicSession(cancelled, { type: 'proven' }).captured).toBe(false);
    // A blob after a failure is not an upload.
    const failed = reduceMicSession(
      reduceMicSession(MIC_SESSION_OFF, { type: 'request', strategy: 'x' }),
      { type: 'fail', code: 'track-ended' },
    );
    expect(reduceMicSession(failed, { type: 'blob' }).phase).toBe('failed');
  });

  it('`captured` is only ever set by an explicit liveness proof', () => {
    const live = run([
      { type: 'request', strategy: 'recorder-plain' },
      { type: 'stream-open' },
      { type: 'recorder-start' },
    ]);
    expect(live.phase).toBe('live');
    // Reaching `live` is what we ASKED for, not what the device gave us.
    expect(live.captured).toBe(false);
    expect(reduceMicSession(live, { type: 'proven' }).captured).toBe(true);
    // …and proof is meaningless outside a live capture.
    expect(reduceMicSession(MIC_SESSION_OFF, { type: 'proven' }).captured).toBe(false);
  });
});

describe('every waiting phase owns a deadline', () => {
  it('the numbers are the ones the owner can expect on screen', () => {
    expect(MIC_PHASE_DEADLINES.requesting).toBe(12_000);
    expect(MIC_PHASE_DEADLINES.opening).toBe(2_500);
    expect(MIC_PHASE_DEADLINES.stopping).toBe(2_000);
    expect(MIC_PHASE_DEADLINES.transcribing).toBe(15_000);
    expect(MIC_CAPTURE_PROOF_MS).toBe(400);
    // The turn ceiling is the recorder's own 25 s, not a hidden extra 2 s
    // watchdog: `MIC_TURN_TIMEOUT_MS` (45 s) leaves room for 25 s of audio
    // plus the 15 s transcribe deadline.
    expect(MIC_MAX_TURN_MS).toBe(25_000);
    expect(micDeadlineFor('live')).toBe(MIC_MAX_TURN_MS);
    expect(micDeadlineFor('off')).toBeNull();
    expect(micDeadlineFor('failed')).toBeNull();
  });

  it('a permission prompt that never answers names `open-timeout`', () => {
    const failed = run([
      { type: 'request', strategy: 'recorder-plain' },
      { type: 'timeout', deadline: 'requesting' },
    ]);
    expect(failed.phase).toBe('failed');
    expect(failed.phase === 'failed' && failed.failure.code).toBe('open-timeout');
    expect(failed.phase === 'failed' && failed.failure.detail).toContain('waited:12000ms');
  });

  it('a recorder that never starts names `start-timeout`', () => {
    const failed = run([
      { type: 'request', strategy: 'recorder-plain' },
      { type: 'stream-open' },
      { type: 'timeout', deadline: 'opening' },
    ]);
    expect(failed.phase === 'failed' && failed.failure.code).toBe('start-timeout');
  });

  it('a `stop()` that is never acknowledged names the missing `onstop`', () => {
    const failed = run([
      { type: 'request', strategy: 'recorder-plain' },
      { type: 'stream-open' },
      { type: 'recorder-start' },
      { type: 'stop' },
      { type: 'timeout', deadline: 'stopping' },
    ]);
    expect(failed.phase === 'failed' && failed.failure.code).toBe('inactive-no-data');
    expect(failed.phase === 'failed' && failed.failure.detail).toContain('no-onstop');
  });

  it('a relay that never answers names `transcribe-timeout`', () => {
    const failed = run([
      { type: 'request', strategy: 'recorder-plain' },
      { type: 'stream-open' },
      { type: 'recorder-start' },
      { type: 'stop' },
      { type: 'blob' },
      { type: 'timeout', deadline: 'transcribing' },
    ]);
    expect(failed.phase === 'failed' && failed.failure.code).toBe('transcribe-timeout');
  });

  it('the live deadline is the turn ceiling: it STOPS, it does not fail', () => {
    const stopped = run([
      { type: 'request', strategy: 'recorder-plain' },
      { type: 'stream-open' },
      { type: 'recorder-start' },
      { type: 'proven' },
      { type: 'timeout', deadline: 'live' },
    ]);
    expect(stopped.phase).toBe('stopping');
    expect(stopped.captured).toBe(true);
  });

  it('an unproven live turn names `inactive-no-data` with the observed state', () => {
    const failed = run([
      { type: 'request', strategy: 'recorder-plain' },
      { type: 'stream-open' },
      { type: 'recorder-start' },
      {
        type: 'timeout',
        deadline: 'proof',
        evidence: 'recorder:inactive · track:live,muted=false · after:400ms',
      },
    ]);
    expect(failed.phase === 'failed' && failed.failure.code).toBe('inactive-no-data');
    expect(failed.phase === 'failed' && failed.failure.detail).toContain('recorder:inactive');
  });

  it('NO deadline can fire once the turn has settled', () => {
    const failed = run([
      { type: 'request', strategy: 'recorder-plain' },
      { type: 'fail', code: 'track-ended' },
    ]);
    const deadlines = [
      'requesting',
      'opening',
      'live',
      'proof',
      'stopping',
      'transcribing',
    ] as const;
    for (const deadline of deadlines) {
      // Not merely "does not change": the very same object comes back, so a
      // late timer is a no-op rather than a new failure with a new reason.
      expect(reduceMicSession(failed, { type: 'timeout', deadline })).toBe(failed);
    }
  });

  it('a deadline for a phase that is no longer current is dropped', () => {
    const live = run([
      { type: 'request', strategy: 'x' },
      { type: 'stream-open' },
      { type: 'recorder-start' },
    ]);
    // The `requesting` and `opening` timers are stale now; only `live` counts.
    expect(reduceMicSession(live, { type: 'timeout', deadline: 'requesting' })).toBe(live);
    expect(reduceMicSession(live, { type: 'timeout', deadline: 'opening' })).toBe(live);
    expect(reduceMicSession(live, { type: 'timeout', deadline: 'transcribing' })).toBe(live);
  });
});

describe('every failure is named, and the name is the visible detail', () => {
  const codes: MicFailureCode[] = [
    'denied',
    'busy',
    'no-device',
    'constraint',
    'insecure',
    'unsupported',
    'no-recorder',
    'capture-refused',
    'dead-stream',
    'open-timeout',
    'start-timeout',
    'inactive-no-data',
    'track-ended',
    'track-muted',
    'recorder-error',
    'empty',
    'too-long',
    'service',
    'network',
    'transcribe-timeout',
    'error',
  ];

  it('each code yields a non-empty, recognisable detail and an actionable issue', () => {
    for (const code of codes) {
      const detail = micFailureDetail(code, 'evidence:1');
      expect(detail.trim(), code).not.toBe('');
      // A code either leads the line or (for platform-named events) the raw
      // evidence does — never a generic word with nothing recognisable.
      const recognisable = detail.includes(code) || /evidence:1/.test(detail);
      expect(recognisable, code).toBe(true);
      expect(micIssueForCode(code), code).toBeTruthy();
    }
  });

  it('the owner\'s existing vocabulary survives the rewrite', () => {
    expect(micFailureDetail('inactive-no-data', 'recorder:inactive')).toBe(
      'inactive-no-data · recorder:inactive',
    );
    expect(micFailureDetail('track-ended', 'track:ended,muted=false')).toBe(
      'track-ended · track:ended,muted=false',
    );
    expect(micFailureDetail('track-muted', 'muted-for:600ms')).toBe(
      'track-muted · muted-for:600ms',
    );
    // A platform-named refusal leads with its own name, exactly as before.
    expect(micFailureDetail('capture-refused', 'NotAllowedError')).toBe('NotAllowedError');
    expect(micFailureDetail('dead-stream', 'DeadStream · track:ended,muted=false')).toBe(
      'DeadStream · track:ended,muted=false',
    );
  });

  it('a failure never coexists with `captured` being trusted', () => {
    const failed = run([
      { type: 'request', strategy: 'recorder-plain' },
      { type: 'stream-open' },
      { type: 'recorder-start' },
      { type: 'fail', code: 'inactive-no-data', evidence: 'recorder:inactive' },
    ]);
    expect(failed.phase).toBe('failed');
    expect(micSessionSettled(failed)).toBe(true);
    if (failed.phase === 'failed') {
      expect(failed.failure.detail).toBe('inactive-no-data · recorder:inactive');
      expect(failed.failure.issue).toBe('error');
    }
  });

  it('a first failure is not overwritten by a second one', () => {
    const once = run([
      { type: 'request', strategy: 'recorder-plain' },
      { type: 'fail', code: 'track-ended', evidence: 'track:ended,muted=false' },
    ]);
    const twice = reduceMicSession(once, { type: 'fail', code: 'track-muted', evidence: 'x' });
    expect(twice).toBe(once);
  });
});

describe('the terminal states are the only place an outcome lives', () => {
  it('cancel is silent: no failure, no notice, back to off', () => {
    const cancelled = run([
      { type: 'request', strategy: 'recorder-plain' },
      { type: 'stream-open' },
      { type: 'cancel' },
    ]);
    expect(cancelled.phase).toBe('off');
    expect(cancelled.captured).toBe(false);
  });

  it('a closed turn cannot carry a stale strategy or proof', () => {
    const off = run([
      { type: 'request', strategy: 'recorder-tuned' },
      { type: 'stream-open' },
      { type: 'recorder-start' },
      { type: 'proven' },
      { type: 'stop' },
      { type: 'blob' },
      { type: 'transcribed' },
    ]);
    expect(off).toMatchObject({ phase: 'off', captured: false, strategy: null });
  });
});
