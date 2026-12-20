/**
 * J-181 — the always-on close rule is one model.
 *
 * Live `.496` iPhone trace:
 *   mic#10 · tap→close 756ms · rule:always-on:closed · stop
 * A tap must not tear the held session down, and a `stop` clip is not a turn.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  alwaysOnSegmentMayUpload,
  alwaysOnSessionMayClose,
  decideAlwaysOnTap,
} from '../lib/mic-always-on-close';

const web = join(__dirname, '..');
const chat = readFileSync(join(web, 'components/ChatPanel.tsx'), 'utf8');

describe('J-181 always-on tap never closes the held session', () => {
  it('starts only when no engine exists; every live/preparing tap keeps listening', () => {
    expect(decideAlwaysOnTap({ hasEngine: false, isOn: false })).toBe('start');
    expect(decideAlwaysOnTap({ hasEngine: true, isOn: true })).toBe('keep');
    expect(decideAlwaysOnTap({ hasEngine: true, isOn: false })).toBe('keep');
  });

  it('a tap is not a legal session close; leave-room and lifecycle still are', () => {
    expect(alwaysOnSessionMayClose('tap')).toBe(false);
    expect(alwaysOnSessionMayClose('leave-room')).toBe(true);
    expect(alwaysOnSessionMayClose('lifecycle-hidden')).toBe(true);
    expect(alwaysOnSessionMayClose('lifecycle-pagehide')).toBe(true);
    expect(alwaysOnSessionMayClose('unrecoverable')).toBe(true);
  });

  it('a session-stop clip is not uploaded; a finished speech segment is', () => {
    expect(alwaysOnSegmentMayUpload({ cause: 'stop', ms: 756 })).toBe(false);
    expect(alwaysOnSegmentMayUpload({ cause: 'speech-end', ms: 2400 })).toBe(true);
    expect(alwaysOnSegmentMayUpload({ cause: 'segment-max', ms: 15_000 })).toBe(true);
  });

  it('ChatPanel always-on tap uses the close model and never stopAlwaysOn on tap', () => {
    const mic = chat.slice(chat.indexOf('const mic = () => {'), chat.indexOf('// ONE decision table for every path'));
    expect(mic).toContain('decideAlwaysOnTap');
    expect(mic).toContain("tap === 'keep'");
    expect(mic).not.toContain("startMicTrace('tap:always-on-off')");
    expect(mic).not.toContain("recordMicTrace('always-on:off')");
    const micCode = mic.replace(/\/\/.*$/gm, '');
    expect(micCode).not.toContain('stopAlwaysOn()');
    expect(chat).toContain('alwaysOnSegmentMayUpload');
    expect(chat).toContain("alwaysOnSessionMayClose('leave-room')");
  });
});
