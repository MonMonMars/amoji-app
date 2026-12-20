import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  WAITING_FIRST_LINE_MS,
  WAITING_SECOND_LINE_MS,
  WAITING_THIRD_LINE_MS,
  waitingPhaseLabel,
  waitingPhaseStage,
  waitingLineFor,
} from '../lib/waiting-phase';

/**
 * Owner 2026-12-12:
 *
 *  > "When I asked questions. The caption show many many words as loading. And
 *  >  these words then disappear. Please don't display these loading words. You
 *  >  can replace it by a loading bar or loading icon. And if the loading too
 *  >  long. Please use the loading phases, such as, please wait, I am searching
 *  >  the web, or please wait for a moment, I am loading, or I am thinking. Let
 *  >  me think. Um… let me think."
 *
 * Two separate faults made that happen:
 *  1. every waiting line is enqueued as a normal `speak` job, so `voice.ts`
 *     painted its opening clause as a SUBTITLE and each tier rolled the whole
 *     line clause-by-clause — wait words in the caption area, promoted into
 *     the ladder, then wiped when the answer landed;
 *  2. the transient placeholder bubble ('…') was rendered as a message and
 *     replaced by the answer — same "words that disappear".
 *
 * Fix: a waiting job mutes captions for its whole life (one owner, in
 * `speech-caption.ts`), the wait is a bar/dot, and ONE short phase line appears
 * only once the wait runs long — replaced, never appended.
 */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const voice = read('lib/voice.ts');
const caption = read('lib/speech-caption.ts');
const panel = read('components/ChatPanel.tsx');
// J-134: the wait markup moved out of ChatPanel into the component the room
// mounts. The component is still the thing painted inside the history box.
const wait = read('components/ChatWaitStatus.tsx');
const css = read('app/globals.css');

describe('loading wait — no words, then one phase line (J-099)', () => {
  it('a waiting line never paints a subtitle', () => {
    // Single owner: the mute lives in speech-caption so the tier-level
    // rollCaptionsForLine (which does not know the job) is covered too.
    expect(caption).toContain('export function muteSpeechCaption(');
    expect(caption).toMatch(/export function dispatchSpeechCaption\([\s\S]{0,120}?if \(captionMuted\) return;/);
    expect(caption).toMatch(/export function rollCaptionsForLine\([\s\S]{0,120}?if \(captionMuted\) return;/);
    // voice.ts mutes for the whole life of a waiting job and releases on the
    // single exit every end/cut/watchdog path shares.
    expect(voice).toMatch(/const waitingJob = typeof job\.waitingLine === 'number';/);
    expect(voice).toContain('muteSpeechCaption(waitingJob);');
    // J-103: the opening clause is ARMED on a grace timer, not painted at once
    // (owner 2026-12-13: the subtitle led his voice by a gTTS round trip). The
    // waiting-job guard that J-099 pinned is the same one, now written as the
    // early-return that decides whether there is anything to arm at all.
    expect(voice).toMatch(/job\.kind !== 'speak' \|\| waitingJob/);
    expect(voice).toMatch(/const release = \(\): void => \{[\s\S]{0,600}?muteSpeechCaption\(false\)/);
  });

  it('a short wait shows the bar only — no words at all', () => {
    for (const action of ['search', 'think'] as const) {
      for (const lang of ['en', 'yue', 'zh', 'ja']) {
        expect(waitingPhaseLabel(lang, 0, 0, action)).toBe('');
        expect(waitingPhaseLabel(lang, WAITING_FIRST_LINE_MS - 1, 0, action)).toBe('');
        expect(waitingPhaseStage(WAITING_FIRST_LINE_MS - 1, action, lang)).toBe(-1);
      }
    }
    // Never negative / NaN / infinite input — an unusable clock shows the bar.
    expect(waitingPhaseLabel('en', -1)).toBe('');
    expect(waitingPhaseLabel('en', Number.NaN)).toBe('');
    expect(waitingPhaseLabel('en', Number.POSITIVE_INFINITY)).toBe('');
  });

  it('a long wait shows ONE phase line, and the same line she speaks', () => {
    for (const action of ['search', 'think'] as const) {
      for (const lang of ['en', 'yue', 'zh', 'ja']) {
        const first = waitingPhaseLabel(lang, WAITING_FIRST_LINE_MS, 0, action);
        expect(first).toBe(waitingLineFor(lang, 0, 0, action));
        expect(first.trim().length).toBeGreaterThan(0);
        // Still stage 0 anywhere between the two boundaries.
        expect(waitingPhaseLabel(lang, WAITING_SECOND_LINE_MS - 1, 0, action)).toBe(first);
        // Stage 1 is a different line (it admits it is still going).
        const second = waitingPhaseLabel(lang, WAITING_SECOND_LINE_MS, 0, action);
        expect(second).toBe(waitingLineFor(lang, 1, 0, action));
        expect(second).not.toBe(first);
        const third = waitingPhaseLabel(lang, WAITING_THIRD_LINE_MS, 0, action);
        expect(third).toBe(waitingLineFor(lang, 2, 0, action));
        expect(third).not.toBe(second);
        // Bounded: no fourth stage, no growth, no loop.
        expect(waitingPhaseLabel(lang, 10 * WAITING_THIRD_LINE_MS, 0, action)).toBe(third);
      }
    }
  });

  it('the phase line names the action (search vs think), not one generic word', () => {
    const search = waitingPhaseLabel('yue', WAITING_FIRST_LINE_MS, 0, 'search');
    const think = waitingPhaseLabel('yue', WAITING_FIRST_LINE_MS, 0, 'think');
    expect(search).not.toBe(think);
    // The owner's own examples: a lookup must name the lookup.
    expect(waitingPhaseLabel('en', WAITING_FIRST_LINE_MS, 0, 'search').toLowerCase()).toMatch(/look|search|check/);
    // The think bank offers a thinking line among its variants (rotated by
    // request seq), so every variant must be a real sentence, never a bare sound.
    for (let seq = 0; seq < 3; seq += 1) {
      const line = waitingPhaseLabel('en', WAITING_FIRST_LINE_MS, seq, 'think');
      expect(line.trim().length).toBeGreaterThan(12);
    }
    expect(waitingPhaseLabel('en', WAITING_FIRST_LINE_MS, 2, 'think').toLowerCase()).toMatch(/think|thought|second|moment/);
  });

  it('the room paints a bar/icon, and the long-wait phase line is not painted (J-134)', () => {
    // J-134 — this test used to require `data-testid="wait-phase"` and
    // `{waitPhaseLabel ? (` here: it encoded the very words the owner asked us
    // to remove. The bar/dot stay; the words are gone.
    expect(panel).toContain('<ChatWaitStatus');
    expect(wait).toContain('data-testid="thinking-status"');
    expect(wait).toContain('ui-thinking-bar');
    expect(wait).toContain('ui-wait-dot');
    expect(wait).not.toContain('data-testid="wait-phase"');
    // The clock is per-send and the label is cleared when the wait ends.
    expect(panel).toMatch(/waitSinceRef\.current = Date\.now\(\);/);
    expect(panel).toMatch(/waitActionRef\.current = waitAction;/);
    expect(panel).toMatch(/if \(!busy\) \{\s*setWaitPhaseLabel\(''\);/);
    expect(panel).toContain('waitingPhaseLabel(');
  });

  it('the old generic words line is gone from the wait block', () => {
    // It used to print t(lang,'typing') as the visible wait text; now that text
    // is only the accessibility label (a screen reader needs something).
    expect(wait).not.toMatch(/data-testid="thinking-status"[\s\S]{0,400?}<p className="text-white\/45">\{t\(/);
    expect(wait).toMatch(/aria-label=\{label \|\| t\(lang, 'typing'/);
  });

  it('the transient placeholder bubble is not rendered as a message', () => {
    // J-134: the filter is now one named authority (`visibleChatTurns`) used by
    // the row list `ChatPanel` mounts, so the rule can be unit-tested too.
    expect(read('components/ChatHistoryRows.tsx')).toContain('visibleChatTurns(turns)');
    expect(read('lib/chat-turn-log.ts')).toMatch(
      /export function isProvisionalChatTurn[\s\S]{0,400}?m\.content\.trim\(\) === '…'/,
    );
    expect(panel).toContain('<ChatHistoryRows');
  });

  it('the wait dot has motion defined', () => {
    expect(css).toContain('.ui-wait-dot');
    expect(css).toContain('@keyframes fx-wait-dot');
  });
});
