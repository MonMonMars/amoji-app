/**
 * THE ENDING LINE (owner, 2026-12-09).
 *
 * Nine reports said "the mic turns off" and each round of work guessed which
 * rule did it. One line now answers that — `mic#3 · tap→close 1180ms ·
 * rule:… · route:…` — and these tests pin its shape, because a diagnostic that
 * drifts is worse than none.
 */
import { afterEach, describe, expect, it } from 'vitest';

import {
  createMicTrace,
  createMicTraceHistory,
  publishMicTrace,
  type MicTraceSink,
} from '../lib/mic-diag';

describe('the one line', () => {
  it('measures tap → close and names the rule and the route', () => {
    const trace = createMicTrace();
    trace.start(3, 1_000, 'iPhone咪高風');
    trace.mark(1_300, 'live');
    const line = trace.close(2_180, 'lifecycle-hidden', 'hidden:1240ms');
    expect(line).toBe(
      'mic#3 · tap→close 1180ms · rule:lifecycle-hidden · hidden:1240ms · route:iPhone咪高風',
    );
    expect(trace.snapshot().events.map((e) => e.tag)).toEqual(['tap', 'live']);
  });

  it('the FIRST close wins: a later teardown is a consequence, not a cause', () => {
    const trace = createMicTrace();
    trace.start(1, 0);
    expect(trace.close(1_500, 'result:silence')).toContain('rule:result:silence');
    expect(trace.close(9_999, 'unmount')).toContain('rule:result:silence');
    expect(trace.snapshot().ms).toBe(1_500);
  });

  it('an open turn says `tap→open` instead of inventing a duration', () => {
    const trace = createMicTrace();
    trace.start(2, 0);
    expect(trace.isOpen()).toBe(true);
    expect(trace.line()).toBe('mic#2 · tap→open · rule:open');
  });

  it('nothing is recorded before a turn starts', () => {
    const trace = createMicTrace();
    trace.mark(10, 'stray');
    expect(trace.close(20, 'stray')).toBe('');
    expect(trace.line()).toBe('');
    expect(trace.snapshot().events).toEqual([]);
  });

  it('the route can arrive after the tap (iOS reveals it after the grant)', () => {
    const trace = createMicTrace();
    trace.start(1, 0);
    trace.route('OHR687 Acer Rose Gold Ear Ring');
    trace.close(2_000, 'result:silence');
    expect(trace.line()).toContain('route:OHR687 Acer Rose Gold Ear Ring');
  });

  it('a very long note is shortened, not printed as a wall', () => {
    const trace = createMicTrace();
    trace.start(1, 0);
    const line = trace.close(10, 'fail', 'x'.repeat(400));
    expect(line.length).toBeLessThan(200);
    expect(line).toContain('…');
  });
});

describe('the history, so "it happened twice" is visible', () => {
  it('keeps distinct lines in order and drops the oldest past eight', () => {
    const history = createMicTraceHistory();
    for (let i = 1; i <= 10; i += 1) history.record(`mic#${i} · tap→close ${i}ms · rule:open`);
    const lines = history.lines();
    expect(lines).toHaveLength(8);
    expect(lines[0]).toContain('mic#3');
    expect(lines.at(-1)).toContain('mic#10');
  });

  it('does not repeat an identical line (the owner tapped twice, same rule)', () => {
    const history = createMicTraceHistory();
    history.record('mic#1 · tap→close 900ms · rule:lifecycle-hidden');
    history.record('mic#1 · tap→close 900ms · rule:lifecycle-hidden');
    expect(history.lines()).toHaveLength(1);
  });
});

describe('the browser sink', () => {
  afterEach(() => {
    const g = globalThis as unknown as { __amojiMicDiag?: MicTraceSink };
    delete g.__amojiMicDiag;
  });

  it('publishes the line, the history and the events for the next report', () => {
    publishMicTrace({
      line: 'mic#1 · tap→close 900ms · rule:lifecycle-hidden',
      lines: ['mic#1 · tap→close 900ms · rule:lifecycle-hidden'],
      events: [{ at: 0, tag: 'tap' }],
      turn: 1,
    });
    const g = globalThis as unknown as { __amojiMicDiag?: MicTraceSink };
    expect(g.__amojiMicDiag?.line).toContain('rule:lifecycle-hidden');
    expect(g.__amojiMicDiag?.turn).toBe(1);
  });
});
