/**
 * THE UNCONDITIONAL CLOSE (owner, 2026-12-09).
 *
 * 「感覺上在聊天室中那個咪很快便自己關掉，我再開他又自己關掉」
 * 「在電腦PC沒有問題，這問題只出現在iPhone的瀏覽器上面」
 *
 * A close that reproduces on EVERY re-open with the same short life is a rule
 * firing unconditionally. The room had one iPhone-only rule of exactly that
 * shape: `document.hidden` ended the session on the spot. On iOS Safari that
 * flag flips for a single frame for events that do not kill a capture.
 *
 * These tests drive the shipped watcher with an injected clock, so the numbers
 * are the ones the app will see: a blip must HOLD, a sustained hide must END
 * once, a LATE timer tick must re-read the document instead of believing its
 * own lateness, and `pagehide` must still end immediately.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  MIC_HIDDEN_GRACE_MS,
  createMicLifecycleWatch,
  decideMicLifecycleEnd,
  lifecycleBlipsArePhoneShaped,
} from '../lib/mic-lifecycle';

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1';

function harness(startHidden = false) {
  let now = 0;
  let hidden = startHidden;
  let seq = 0;
  const queue: Array<{ id: number; at: number; fn: () => void }> = [];
  const ended: number[] = [];
  const pageHides: number[] = [];
  const events: string[] = [];
  const watch = createMicLifecycleWatch({
    isHidden: () => hidden,
    now: () => now,
    graceMs: MIC_HIDDEN_GRACE_MS,
    onEvent: (tag, note) => events.push(note ? `${tag}:${note}` : tag),
    onHiddenSettled: (hiddenMs) => ended.push(hiddenMs),
    onPageHide: () => pageHides.push(now),
    setTimeout: (fn, ms) => {
      const id = ++seq;
      queue.push({ id, at: now + ms, fn });
      return id;
    },
    clearTimeout: (handle) => {
      const i = queue.findIndex((t) => t.id === handle);
      if (i >= 0) queue.splice(i, 1);
    },
  });
  const advance = (ms: number) => {
    const target = now + ms;
    for (;;) {
      queue.sort((a, b) => a.at - b.at);
      const next = queue[0];
      if (!next || next.at > target) break;
      queue.shift();
      now = next.at;
      next.fn();
    }
    now = target;
  };
  /** A truly backgrounded page: time passes but NO timer is ever delivered. */
  const advanceSuspended = (ms: number) => { now += ms; };
  return {
    watch,
    advance,
    advanceSuspended,
    ended,
    pageHides,
    events,
    setHidden: (value: boolean) => { hidden = value; },
    /** The real sequence: flip the flag, then deliver the event. */
    hide: () => { hidden = true; watch.visibility(); },
    show: () => { hidden = false; watch.visibility(); },
  };
}

describe('the pure rule', () => {
  it('a single-frame hide does not end a session', () => {
    expect(decideMicLifecycleEnd({ hidden: true, hiddenSince: 1_000, now: 1_020 }).end).toBe(false);
    expect(decideMicLifecycleEnd({ hidden: true, hiddenSince: 1_000, now: 1_000 }).end).toBe(false);
  });

  it('a hide that persists past the grace does', () => {
    const decision = decideMicLifecycleEnd({
      hidden: true,
      hiddenSince: 1_000,
      now: 1_000 + MIC_HIDDEN_GRACE_MS,
    });
    expect(decision).toMatchObject({ end: true, reason: 'hidden', hiddenMs: MIC_HIDDEN_GRACE_MS });
  });

  it('a visible page never ends, however long it was hidden', () => {
    expect(decideMicLifecycleEnd({ hidden: false, hiddenSince: 0, now: 60_000 }).end).toBe(false);
    expect(decideMicLifecycleEnd({ hidden: false, hiddenSince: null, now: 60_000 }).end).toBe(false);
  });

  it('pagehide ends immediately — the document is going away', () => {
    expect(decideMicLifecycleEnd({ pageHide: true, hidden: false, hiddenSince: null, now: 5 }))
      .toEqual({ end: true, reason: 'pagehide', hiddenMs: 0 });
  });

  it('the grace is long enough for a sheet, short enough to be safe', () => {
    expect(MIC_HIDDEN_GRACE_MS).toBeGreaterThanOrEqual(1_000);
    expect(MIC_HIDDEN_GRACE_MS).toBeLessThanOrEqual(2_000);
  });
});

describe('the watcher the room actually ships', () => {
  it('THE OWNER\'S SHAPE: a 200 ms hidden blip on every tap keeps the session', () => {
    const h = harness();
    h.hide(); // hidden
    h.advance(200);
    h.show(); // visible again
    h.advance(10_000);
    expect(h.ended).toEqual([]);
    // The blip is VISIBLE in the trace (`visible:hidden:200ms`) — kept, not
    // silently ignored, so a phone report can show it.
    expect(h.events).toContain('visible:hidden:200ms');
  });

  it('a permission sheet held for 900 ms does not end the turn', () => {
    const h = harness();
    h.hide();
    h.advance(900);
    h.show();
    h.advance(5_000);
    expect(h.ended).toEqual([]);
  });

  it('a real backgrounding ends exactly once, with the measured duration', () => {
    const h = harness();
    h.hide();
    h.advance(1_500);
    expect(h.ended).toHaveLength(1);
    expect(h.ended[0]).toBeGreaterThanOrEqual(MIC_HIDDEN_GRACE_MS);
    // Further ticks (a stale timer, a second event) must not end it twice.
    h.advance(5_000);
    h.show();
    h.advance(5_000);
    expect(h.ended).toHaveLength(1);
  });

  it('a LATE timer tick after the page came back is not evidence', () => {
    const h = harness();
    h.hide(); // hidden at t=0
    h.advance(200);
    // The page is visible again, but the visibilitychange handler has not run:
    // a stalled main thread on a phone. The grace timer fires into this gap.
    h.setHidden(false);
    h.advance(1_200); // timer fires now, reading hidden === false
    expect(h.ended).toEqual([]);
    // …and when the event finally arrives, the state settles with no ending.
    h.show();
    h.advance(5_000);
    expect(h.ended).toEqual([]);
  });

  it('`pagehide` still ends immediately, even while visible', () => {
    const h = harness();
    h.watch.pageHide();
    expect(h.pageHides).toHaveLength(1);
    expect(h.ended).toEqual([]);
  });

  it('a suspended timer (a truly backgrounded iOS page) reconciles on return', () => {
    const h = harness();
    h.hide();
    // iOS suspends timers for a backgrounded page: the grace timer NEVER runs.
    h.advanceSuspended(4_000);
    h.show();
    expect(h.ended).toEqual([4_000]);
    // The stale timer, if it is ever delivered, cannot end it a second time.
    h.advance(5_000);
    expect(h.ended).toEqual([4_000]);
  });

  it('stop() cancels a pending end (unmount, new session)', () => {
    const h = harness();
    h.hide();
    h.advance(400);
    h.watch.stop();
    h.advance(10_000);
    expect(h.ended).toEqual([]);
  });

  it('repeated "still hidden" events do not push the deadline back', () => {
    const h = harness();
    h.hide();
    h.advance(700);
    h.hide(); // Safari re-fires while still hidden
    h.advance(600); // 1 300 ms since the FIRST observation
    expect(h.ended).toHaveLength(1);
  });

  it('only a phone-shaped user agent is treated as the blip platform', () => {
    expect(lifecycleBlipsArePhoneShaped(IPHONE_UA)).toBe(true);
    expect(lifecycleBlipsArePhoneShaped('Mozilla/5.0 (Windows NT 10.0) Chrome/131 Safari/537.36')).toBe(false);
  });
});

describe('the call site cannot bypass the rule (M-5)', () => {
  const chat = readFileSync(join(__dirname, '..', 'components/ChatPanel.tsx'), 'utf8');

  it('ChatPanel routes visibilitychange through the watcher, not a bare endVoiceMode', () => {
    expect(chat).toContain('createMicLifecycleWatch(');
    expect(chat).toContain('const onVis = () => watch.visibility()');
    // The old unconditional handler is gone: no `if (document.hidden)`
    // branch that ends the session on the spot.
    expect(chat).not.toMatch(/if \(document\.hidden\) endIfLive\(\)/);
    expect(chat).not.toMatch(/const onVis = \(\) => \{\s*if \(document\.hidden\)/);
  });

  it('every endVoiceMode call site names itself', () => {
    // A bare statement would produce an anonymous trace line. (The name also
    // appears inside prose comments, so match statements, not words.)
    expect(chat).not.toMatch(/^\s*endVoiceMode\(\);/m);
    expect(chat).toContain("endVoiceMode('tap-toggle')");
    expect(chat).toContain("endVoiceMode('lifecycle-hidden'");
    expect(chat).toContain("endVoiceMode('lifecycle-pagehide')");
  });

  it('the ending line is rendered for the phone, one selectable line', () => {
    expect(chat).toContain('data-testid="mic-turn-trace"');
    expect(chat).toContain('data-mic-turn={micTraceLine}');
    expect(chat).toMatch(/micTraceLine && isAppleTouchDevice\(\)/);
  });
});
