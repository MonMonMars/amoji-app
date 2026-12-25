/**
 * J-211 — owner report (Pixel/Mon, 2026-12-23, iPhone Safari):
 *
 *   「the response is super slow, I can see it loading many many times, and
 *    reload the reply message many times, and it always show the reload
 *    messages and loading message in the chat history box, actually please
 *    don't need to show the words that will not voice out, please only show
 *    the words that will voice out, hide all the loading words and only show a
 *    loading bar. and while the loading bar is loading, as I request before,
 *    please show some demo loading phase, pre recorded loading phase mp3,
 *    please pre record many and some are long and some are short.」
 *
 * Pins:
 *   1. the wait box paints ONE stable bar and zero loading words;
 *   2. the waiting phase plays pre-recorded clips continuously (short/medium/
 *      long variety, no back-to-back repeats) and every bank line has a baked
 *      MP3 (many more clips than before);
 *   3. a reply row paints only voiced clauses while its voice runs, never
 *      flashes the unvoiced full body, never duplicates words, and never shows
 *      speculative stream text;
 *   4. static GitHub Pages skips the dead `/api/chat` probe from message one.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import ChatHistoryRows from '../components/ChatHistoryRows';
import ChatWaitStatus from '../components/ChatWaitStatus';
import { isStaticPagesHost, shouldSkipApiProbeNow } from '../lib/client-chat';
import { isLoadingCaptionLine, visibleChatTurns, type ChatTurn } from '../lib/chat-turn-log';
import {
  appendSpokenClause,
  resolveVoiceSyncedDisplay,
} from '../lib/reply-display';
import {
  WAITING_BANKS,
  WAITING_FIRST_LINE_MS,
  WAITING_LOCALES,
  WAITING_STAGE_PATTERN,
  createWaitingPhase,
  decideWaitingMove,
  waitingSlotFor,
  type WaitingPhaseDeps,
} from '../lib/waiting-phase';
import {
  listWaitingClipPaths,
  preloadWaitingPaths,
  waitingClipForSpokenLine,
  waitingClipPath,
} from '../lib/waiting-clips';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const panelSrc = read('components/ChatPanel.tsx');
const voiceSrc = read('lib/voice.ts');
const rowsSrc = read('components/ChatHistoryRows.tsx');

const visibleText = (html: string): string =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&[a-zA-Z#0-9]+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const user = (content: string): ChatTurn => ({ id: `u-${content}`, role: 'user', content });
const assistant = (id: string, content: string, captionLines?: string[]): ChatTurn => ({
  id,
  role: 'assistant',
  content,
  ...(captionLines ? { captionLines } : {}),
});

const rowsHtml = (turns: readonly ChatTurn[], overrides: Record<string, unknown> = {}) =>
  renderToStaticMarkup(
    createElement(ChatHistoryRows as unknown as ComponentType<Record<string, unknown>>, {
      turns,
      lang: 'en',
      accent: '#ffd166',
      characterName: '小雨',
      pinnedBottom: true,
      ...overrides,
    }),
  );

describe('J-211 clicking wait box: ONE loading bar, zero loading words', () => {
  it('renders no visible words for any bank line/label — only the bar + dot', () => {
    for (const action of ['search', 'think'] as const) {
      for (const locale of WAITING_LOCALES) {
        for (const stages of WAITING_BANKS[action][locale]) {
          for (const line of stages) {
            const html = renderToStaticMarkup(
              createElement(ChatWaitStatus, { lang: locale, characterName: '小雨', label: line }),
            );
            expect(visibleText(html), line).toBe('');
            expect(html).toContain('data-testid="thinking-status"');
            expect(html).toContain('ui-thinking-bar');
            expect(html).toContain('ui-thinking-bar-fill');
            expect(html.split('data-testid="thinking-status"').length - 1).toBe(1);
          }
        }
      }
    }
  });

  it('waiting/loading lines can never appear as history rows', () => {
    for (const action of ['search', 'think'] as const) {
      for (const locale of WAITING_LOCALES) {
        for (const line of WAITING_BANKS[action][locale].flat()) {
          expect(isLoadingCaptionLine(line), line).toBe(true);
          const turns = [user('hi'), assistant('a-wait', line)];
          expect(visibleChatTurns(turns)).toHaveLength(1);
          const html = rowsHtml(turns);
          expect(visibleText(html)).toBe('hi');
        }
      }
    }
    // The temporary '…' wait row is never painted either.
    expect(visibleText(rowsHtml([user('hi'), { role: 'assistant', content: '…' }]))).toBe('hi');
  });

  it('the panel uses one stable wait-bar state, not a caption/busy toggling condition', () => {
    expect(panelSrc).toContain('showWaitBar();');
    expect(panelSrc).toContain('hideWaitBar();');
    expect(panelSrc).toContain('{waitBarVisible && (');
    expect(panelSrc).not.toContain('busy && !speechCaption.trim() && captionLadder.length === 0');
    // Loading words are never painted in history rows or the wait component.
    expect(rowsSrc).not.toContain('wait-phase');
    expect(read('components/ChatWaitStatus.tsx')).not.toContain('data-testid="wait-phase"');
  });
});

describe('J-211 waiting phase: continuous short/medium/long pre-recorded clips', () => {
  const base = {
    answerReady: false,
    floorHeld: false,
    linesSpoken: 0,
    lineSpeaking: false,
    requestSeq: 0,
    locale: 'yue',
  };

  it('is silent for a short wait (< 2 s): no clip for fast replies', () => {
    for (const elapsedMs of [0, 500, WAITING_FIRST_LINE_MS - 1]) {
      expect(decideWaitingMove({ ...base, elapsedMs }).action).toBe('none');
    }
  });

  it('mixes short, medium and long stages and rotates through every variant of each stage', () => {
    for (const action of ['search', 'think'] as const) {
      for (const locale of WAITING_LOCALES) {
        const byStage = new Map<number, Set<number>>();
        let previous = '';
        for (let slot = 0; slot < 48; slot += 1) {
          const pick = waitingSlotFor(locale, slot, 0, action);
          expect(pick, `${action}/${locale}/${slot}`).not.toBeNull();
          if (!pick) continue;
          expect(pick.stage).toBe(WAITING_STAGE_PATTERN[slot % WAITING_STAGE_PATTERN.length]);
          expect(pick.length).toBe(pick.stage === 0 ? 'short' : pick.stage === 1 ? 'medium' : 'long');
          expect(pick.text).not.toBe(previous);
          previous = pick.text;
          const seen = byStage.get(pick.stage) ?? new Set<number>();
          seen.add(pick.variant);
          byStage.set(pick.stage, seen);
        }
        // Short/medium/long each cover their full bank pool before repeating.
        expect(byStage.get(0)?.size, `${action}/${locale} short`).toBe(WAITING_BANKS[action][locale][0]!.length);
        expect(byStage.get(1)?.size, `${action}/${locale} medium`).toBe(WAITING_BANKS[action][locale][1]!.length);
        expect(byStage.get(2)?.size, `${action}/${locale} long`).toBe(WAITING_BANKS[action][locale][2]!.length);
      }
    }
  });

  it('keeps playing past the old 3-line cap until the answer or a held floor cuts it', async () => {
    let now = 0;
    let timerId = 1;
    const timers = new Map<number, { at: number; fn: () => void }>();
    const texts: string[] = [];
    const active = { finish: null as (() => void) | null };
    let cut = 0;
    const deps: WaitingPhaseDeps = {
      now: () => now,
      floorHeld: () => false,
      speak: (text) => {
        texts.push(text);
        return new Promise<void>((resolve) => {
          active.finish = resolve;
        });
      },
      cutLine: () => {
        cut += 1;
        active.finish?.();
        active.finish = null;
      },
      setTimer: (fn, ms) => {
        const id = timerId++;
        timers.set(id, { at: now + ms, fn });
        return id;
      },
      clearTimer: (id) => {
        if (typeof id === 'number') timers.delete(id);
      },
    };
    const advance = (ms: number) => {
      const target = now + ms;
      for (;;) {
        let next: [number, { at: number; fn: () => void }] | null = null;
        for (const [id, t] of timers) {
          if (t.at <= target && (!next || t.at < next[1].at)) next = [id, t];
        }
        if (!next) break;
        timers.delete(next[0]);
        now = next[1].at;
        next[1].fn();
      }
      now = target;
    };
    const phase = createWaitingPhase(deps);
    phase.start({ locale: 'yue', characterId: 'a01-shino', action: 'think' });
    advance(WAITING_FIRST_LINE_MS);
    expect(texts).toHaveLength(1);
    for (let i = 0; i < 9; i += 1) {
      active.finish?.();
      active.finish = null;
      await Promise.resolve();
      advance(500);
    }
    expect(texts.length).toBeGreaterThanOrEqual(9);
    for (let i = 1; i < texts.length; i += 1) expect(texts[i]).not.toBe(texts[i - 1]);
    const clipLengths = texts.map((text) => waitingClipForSpokenLine('yue', 'a01-shino', text)?.file ?? '');
    expect(clipLengths.some((file) => file.includes('-short-'))).toBe(true);
    expect(clipLengths.some((file) => file.includes('-medium-'))).toBe(true);
    expect(clipLengths.some((file) => file.includes('-long-'))).toBe(true);
    // Every spoken line maps to an existing baked MP3.
    for (const file of clipLengths) {
      expect(file.length).toBeGreaterThan(0);
      const abs = path.join(ROOT, 'public', file.replace(/^\//, ''));
      expect(fs.existsSync(abs), file).toBe(true);
      expect(fs.statSync(abs).size, file).toBeGreaterThan(800);
    }
    phase.stop('answer');
    expect(cut).toBeGreaterThan(0);
    const count = texts.length;
    advance(60_000);
    expect(texts).toHaveLength(count);
  });

  it('has MANY baked clips: every bank line exists for both genders and all locales', () => {
    let total = 0;
    for (const lang of WAITING_LOCALES) {
      for (const gender of ['female', 'male'] as const) {
        const paths = listWaitingClipPaths(lang, gender);
        // 2 actions × (20 short + 8 medium + 8 long) = 72 clips per locale/gender.
        expect(paths.length, `${lang}/${gender}`).toBeGreaterThanOrEqual(72);
        total += paths.length;
        for (const rel of paths) {
          expect(waitingClipForSpokenLine, 'clip helper is wired').toBeTypeOf('function');
          const abs = path.join(ROOT, 'public', rel.replace(/^\//, ''));
          expect(fs.existsSync(abs), rel).toBe(true);
          expect(fs.statSync(abs).size, rel).toBeGreaterThan(800);
        }
      }
    }
    expect(total).toBeGreaterThanOrEqual(576);
    // Newly added tail variants are no longer empty / stale old files only.
    expect(fs.existsSync(path.join(ROOT, 'public', waitingClipPath('yue', 'female', 'think', 0, 19).replace(/^\//, '')))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'public', waitingClipPath('en', 'male', 'search', 2, 7).replace(/^\//, '')))).toBe(true);
  });

  it('iPhone preload warms only a small short-stage set, desktop warms the whole bank', () => {
    try {
      // Desktop (node default): the whole bank.
      expect(preloadWaitingPaths('yue', 'female').length).toBe(listWaitingClipPaths('yue', 'female').length);
      // iPhone Safari: bounded eager warm (8 short clips), not ~70 fetches.
      vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', maxTouchPoints: 5 });
      const iphone = preloadWaitingPaths('yue', 'female');
      expect(iphone).toHaveLength(8);
      expect(iphone.every((p) => p.includes('-short-'))).toBe(true);
      expect(iphone.some((p) => p.includes('/search-'))).toBe(true);
      expect(iphone.some((p) => p.includes('/think-'))).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('J-211 reply display: only voiced clauses while speaking, stable, no reload', () => {
  const reply = 'One. Two. Three.';

  it('pure policy: hidden before first clause, progressive while voicing, final after', () => {
    const idle = resolveVoiceSyncedDisplay({ content: reply, voicing: true, spokenLines: [] });
    expect(idle).toEqual({ lines: [], hideFullBody: true, phase: 'hidden' });

    const first = resolveVoiceSyncedDisplay({ content: reply, voicing: true, spokenLines: ['One.'] });
    expect(first).toEqual({ lines: ['One.'], hideFullBody: true, phase: 'progressive' });

    const two = resolveVoiceSyncedDisplay({ content: reply, voicing: true, spokenLines: ['One.', 'Two.'] });
    expect(two.lines).toEqual(['One.', 'Two.']);
    expect(two.hideFullBody).toBe(true);

    // Duplicate caption dispatches do not duplicate words.
    const deduped = resolveVoiceSyncedDisplay({ content: reply, voicing: true, spokenLines: ['One.', 'One.', 'Two.'] });
    expect(deduped.lines).toEqual(['One.', 'Two.']);

    // Settled: sealed full clause list becomes the final row.
    const settled = resolveVoiceSyncedDisplay({
      content: reply,
      voicing: false,
      sealedLines: ['One.', 'Two.', 'Three.'],
    });
    expect(settled).toEqual({ lines: ['One.', 'Two.', 'Three.'], hideFullBody: false, phase: 'final' });

    // Cut reply with partial/absent seal: stored full text rule (J-111).
    // The helper withholds the partial seal (no sealed lines) and lets
    // ChatMessage paint the stored full body because hideFullBody is false.
    const cut = resolveVoiceSyncedDisplay({ content: reply, voicing: false, sealedLines: ['One.'] });
    expect(cut.hideFullBody).toBe(false);
    expect(cut.lines).toEqual([]);
  });

  it('appendSpokenClause is monotonic and returns the same reference on repeats/empty', () => {
    const a0: readonly string[] = [];
    const a1 = appendSpokenClause(a0, 'One.');
    expect(a1).toEqual(['One.']);
    expect(appendSpokenClause(a1, 'One.')).toBe(a1);
    expect(appendSpokenClause(a1, '   ')).toBe(a1);
    const a2 = appendSpokenClause(a1, 'Two.');
    expect(a2).toEqual(['One.', 'Two.']);
    expect((a2 as string[]).slice(0, a1.length)).toEqual([...a1]);
  });

  it('history row hides full body before the first clause, then reveals spoken lines only', () => {
    const turns = [user('hi'), assistant('a1', reply)];
    // Waiting for the first clause: row body stays hidden (no unvoiced words).
    const hidden = rowsHtml(turns, { voicedRowId: 'a1', spokenLines: [] });
    expect(visibleText(hidden)).toBe('hi');

    // First clause only: no remainder leaks into the bubble.
    const one = rowsHtml(turns, { voicedRowId: 'a1', spokenLines: ['One.'] });
    expect(visibleText(one)).toContain('One.');
    expect(visibleText(one)).not.toContain('Two.');
    expect(visibleText(one)).not.toContain('Three.');
    expect(visibleText(one).split('One.').length - 1).toBe(1);

    // Second clause: first clause remains (monotonic, no reload/flash).
    const two = rowsHtml(turns, { voicedRowId: 'a1', spokenLines: ['One.', 'Two.'] });
    expect(visibleText(two)).toContain('One.');
    expect(visibleText(two)).toContain('Two.');
    expect(visibleText(two)).not.toContain('Three.');
    expect(visibleText(two).split('One.').length - 1).toBe(1);

    // Caption gap (speechPending but no caption): still hidden, never the full body.
    const gap = rowsHtml(turns, {
      voicedRowId: 'a1',
      spokenLines: ['One.', 'Two.'],
      speechPending: true,
      liveSubtitleText: '',
    });
    expect(visibleText(gap)).toContain('One.');
    expect(visibleText(gap)).not.toContain('Three.');
  });

  it('settled row shows sealed clauses once; cut row shows stored full text once', () => {
    const sealedTurns = [user('hi'), assistant('a1', reply, ['One.', 'Two.', 'Three.'])];
    const sealed = rowsHtml(sealedTurns, { voicedRowId: null });
    expect(visibleText(sealed).split('One.').length - 1).toBe(1);
    expect(visibleText(sealed)).toContain('Three.');
    expect(visibleText(sealed)).toContain('Two.');

    const cutTurns = [user('hi'), assistant('a2', reply)];
    const cut = rowsHtml(cutTurns, { voicedRowId: null });
    expect(visibleText(cut).split('One.').length - 1).toBe(1);
    expect(visibleText(cut)).toContain('Three.');
  });

  it('never paints speculative streamDraft or live captions twice while the row owns voice', () => {
    const turns = [user('hi'), assistant('a1', reply)];
    const html = rowsHtml(turns, {
      voicedRowId: 'a1',
      spokenLines: ['One.'],
      streamDraft: 'Speculative unvoiced draft.',
      liveSubtitleText: 'One.',
      captionLadder: ['One.'],
    });
    expect(visibleText(html)).not.toContain('Speculative');
    expect(visibleText(html).split('One.').length - 1).toBe(1);
    // The rows component does not read streamDraft into markup.
    expect(rowsSrc).not.toMatch(/streamDraft/);
    // Panel hides the separate live caption blocks while a row owns the voice
    // so the same words are not painted in two places.
    expect(panelSrc).toContain('!voicedRowId && captionLadder.map');
    expect(panelSrc).toContain('!voicedRowId && liveSubtitleText');
  });

  it('no speculative streamed first-sentence speech in onPartial (only final reply speaks)', () => {
    const send = panelSrc.slice(panelSrc.indexOf('const send = async'), panelSrc.indexOf('const endVoiceMode'));
    const start = send.indexOf('onPartial: (partial) => {');
    const end = send.indexOf('setStreamDraft(clean', start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const block = send.slice(start, end);
    expect(block).toContain("endWaitingPhase('answer')");
    expect(block).not.toMatch(/\bspeak\(/);
    expect(block).not.toContain('notifySpeaking(');
    expect(voiceSrc).toContain('muteSpeechCaption(waitingJob)');
  });
});

describe('J-211 speed: static GitHub Pages skips the dead /api/chat probe upfront', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('treats github.io as a static host with no API route', () => {
    vi.stubGlobal('window', { location: { hostname: 'monmonmars.github.io' } });
    expect(isStaticPagesHost()).toBe(true);
    expect(shouldSkipApiProbeNow()).toBe(true);
  });

  it('does not misclassify a localhost dev server as static', () => {
    vi.stubGlobal('window', { location: { hostname: 'localhost' } });
    const prev = process.env.NEXT_PUBLIC_BASE_PATH;
    delete process.env.NEXT_PUBLIC_BASE_PATH;
    try {
      expect(isStaticPagesHost()).toBe(false);
    } finally {
      if (prev !== undefined) process.env.NEXT_PUBLIC_BASE_PATH = prev;
    }
  });

  it('panel checks shouldSkipApiProbeNow before the /api/chat fetch fallback', () => {
    expect(panelSrc).toContain('shouldSkipApiProbeNow()');
    const skipAt = panelSrc.indexOf('shouldSkipApiProbeNow()');
    const fetchAt = panelSrc.indexOf("fetch(assetUrl('/api/chat')");
    expect(skipAt).toBeGreaterThan(0);
    expect(fetchAt).toBeGreaterThan(skipAt);
    // Real server probe still remembers a 404 for the session.
    expect(panelSrc).toContain('markNoApiRoute();');
  });
});
