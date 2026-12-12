/**
 * J-102 — the mic failure notice has to be EARNED.
 *
 * Owner, 2026-12-12: 「Still have those mic not working pop up. Delete them if
 * they are useless. Keep them or modify them if useful.」
 *
 * The panel stays (it is the only surface that names the iPhone Settings path
 * and offers Retry), but it may no longer be painted for a transient blip or
 * for a capture the owner never asked for.
 */
import { describe, expect, it } from 'vitest';
import { MIC_TRANSIENT_STRIKES, micIssueIsTransient, micNoticeWanted } from '../lib/mic-notice-policy';
import type { MicIssue } from '../lib/mic-recovery';

const STICKY: MicIssue[] = [
  'denied',
  'no-speech-api',
  'insecure',
  'no-media-devices',
  'no-device',
  'no-recorder',
  'service-blocked',
  'constraint',
];
const TRANSIENT: MicIssue[] = [
  'busy',
  'error',
  'service-unreachable',
  'heard-nothing',
  'silent-route',
  'transcribe-unavailable',
];

describe('a transient failure never pops on the first try', () => {
  it.each(TRANSIENT)('%s stays quiet after ONE tap failure', (issue) => {
    expect(micNoticeWanted(issue, { fromUserTap: true, consecutiveFailures: 1 })).toBe(false);
  });

  it.each(TRANSIENT)('%s is shown after %i consecutive tap failures', (issue) => {
    expect(
      micNoticeWanted(issue, { fromUserTap: true, consecutiveFailures: MIC_TRANSIENT_STRIKES }),
    ).toBe(true);
  });

  it.each(TRANSIENT)('%s never appears for an automatic (untapped) attempt', (issue) => {
    expect(micNoticeWanted(issue, { fromUserTap: false, consecutiveFailures: 5 })).toBe(false);
  });

  it('every transient issue is classified as transient', () => {
    for (const issue of TRANSIENT) expect(micIssueIsTransient(issue)).toBe(true);
    for (const issue of STICKY) expect(micIssueIsTransient(issue)).toBe(false);
  });
});

describe('a sticky failure is actionable the moment the owner taps', () => {
  it.each(STICKY)('%s is shown after one tap failure', (issue) => {
    expect(micNoticeWanted(issue, { fromUserTap: true, consecutiveFailures: 1 })).toBe(true);
  });

  it.each(STICKY)('%s is NOT shown for a single automatic attempt', (issue) => {
    expect(micNoticeWanted(issue, { fromUserTap: false, consecutiveFailures: 1 })).toBe(false);
  });

  it.each(STICKY)('%s is shown for an environment FACT (nothing to tap)', (issue) => {
    expect(
      micNoticeWanted(issue, { fromUserTap: false, consecutiveFailures: 1, envFact: true }),
    ).toBe(true);
  });
});

describe('the policy cannot be talked into noise', () => {
  it('negative/NaN streaks are treated as zero', () => {
    expect(micNoticeWanted('error', { fromUserTap: true, consecutiveFailures: -4 })).toBe(false);
    expect(micNoticeWanted('denied', { fromUserTap: true, consecutiveFailures: Number.NaN })).toBe(true);
  });

  it('an unknown issue is treated as transient, never on the first blip', () => {
    const unknown = 'brand-new-issue' as MicIssue;
    expect(micNoticeWanted(unknown, { fromUserTap: true, consecutiveFailures: 1 })).toBe(false);
    expect(
      micNoticeWanted(unknown, { fromUserTap: true, consecutiveFailures: MIC_TRANSIENT_STRIKES }),
    ).toBe(true);
  });

  it('an environment fact does not make a TRANSIENT issue appear', () => {
    // A fact is only ever used by the sticky branch: `busy` on arrival is still
    // a race that clears, not something to warn about.
    expect(
      micNoticeWanted('busy', { fromUserTap: false, consecutiveFailures: 1, envFact: true }),
    ).toBe(false);
  });
});
