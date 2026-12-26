/**
 * J-222 — reply ceiling + loading-phase window.
 *
 * Owner request (Pixel, 2026-12-26):
 *   "Sometimes it load the response forever. Please make everything load
 *    faster. If the replay load too long. First five to ten second can play
 *    the default loading phase. Play the Pre recorded loading phase. Second.
 *    More than twelve second. It should stop the loading and just say not
 *    working. Please ask again the question or another new question"
 *
 * Pins:
 *   1. the pre-recorded loading phase covers the 5-10 s wait window with
 *      baked MP3s (starts at ~2 s, rotates through 5-10 s);
 *   2. a hard 12 s reply ceiling exists in pure policy + ChatPanel wiring:
 *      it aborts in-flight work, cuts the loading phase, hides the wait bar,
 *      commits and SPEAKS the timeout line (never the old unvoiced hiccup);
 *   3. the timeout line exists in yue/zh/ja/en, says it is not working, and
 *      asks the user to ask again or ask a new question;
 *   4. clientChat accepts an external AbortSignal and cancels in-flight lanes;
 *   5. lane/hedge budgets are tighter so slow lanes fail within the ceiling.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clientChat, localFallbackReply, markNoApiRoute, resetRacerCooldowns } from '../lib/client-chat';
import { resetBrainDead } from '../lib/brain';
import { brainFailureLine, classifyBrainFailure } from '../lib/reply-failure';
import {
  REPLY_LOADING_PHASE_END_MS,
  REPLY_LOADING_PHASE_START_MS,
  REPLY_TIMEOUT_MS,
  replyTimeoutLine,
  replyTimedOut,
} from '../lib/reply-timeout';
import {
  DEEP_BUDGET_MS,
  FAST_BUDGET_MS,
  HEDGE_DELAY_MS,
} from '../lib/reply-lanes';
import {
  WAITING_FIRST_LINE_MS,
  WAITING_LOCALES,
  createWaitingPhase,
  type WaitingPhaseDeps,
} from '../lib/waiting-phase';
import { waitingClipForSpokenLine } from '../lib/waiting-clips';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const panelSrc = read('components/ChatPanel.tsx');
const historyRowsSrc = read('components/ChatHistoryRows.tsx');
const clientChatSrc = read('lib/client-chat.ts');

describe('J-222 12 s reply ceiling — pure policy', () => {
  it('uses 12 s as the hard ceiling and exposes the 5-10 s loading window', () => {
    expect(REPLY_TIMEOUT_MS).toBe(12_000);
    expect(replyTimedOut(0)).toBe(false);
    expect(replyTimedOut(REPLY_TIMEOUT_MS - 1)).toBe(false);
    expect(replyTimedOut(REPLY_TIMEOUT_MS)).toBe(true);
    expect(replyTimedOut(Number.NaN)).toBe(false);
    expect(REPLY_LOADING_PHASE_START_MS).toBe(2_000);
    expect(REPLY_LOADING_PHASE_END_MS).toBe(10_000);
    expect(REPLY_LOADING_PHASE_START_MS).toBeLessThanOrEqual(5_000);
    expect(REPLY_LOADING_PHASE_END_MS).toBeLessThan(REPLY_TIMEOUT_MS);
    expect(WAITING_FIRST_LINE_MS).toBe(REPLY_LOADING_PHASE_START_MS);
  });

  it('says "not working" + "ask again" + "new question" in every locale', () => {
    const expected: Record<string, { notWorking: RegExp; again: RegExp; newQ: RegExp }> = {
      yue: { notWorking: /用唔到/, again: /再問一次/, newQ: /新問題/ },
      zh: { notWorking: /用不了|用唔到/, again: /再問一次/, newQ: /新問題/ },
      ja: { notWorking: /動いてない/, again: /もう一度/, newQ: /別の新しい質問/ },
      en: { notWorking: /not working/i, again: /ask again/i, newQ: /new question/i },
    };
    for (const lang of WAITING_LOCALES) {
      const line = replyTimeoutLine(lang);
      expect(line, lang).toBeTruthy();
      expect(line, lang).not.toBe(brainFailureLine(lang));
      expect(line, lang).not.toMatch(/connection hiccup|…/);
      expect(line, `${lang} not-working`).toMatch(expected[lang]!.notWorking);
      expect(line, `${lang} ask-again`).toMatch(expected[lang]!.again);
      expect(line, `${lang} new-question`).toMatch(expected[lang]!.newQ);
    }
    // Unknown / missing locale falls back to Cantonese (the owner default).
    expect(replyTimeoutLine(undefined)).toBe(replyTimeoutLine('yue'));
  });

  it('a timed-out question uses the timeout line; other failures stay on the model-failure apology', () => {
    for (const lang of WAITING_LOCALES) {
      expect(localFallbackReply('講你叫咩名呀', lang, 'timeout').reply, lang).toBe(replyTimeoutLine(lang));
      expect(localFallbackReply('講你叫咩名呀', lang, 'unreachable').reply, lang).toBe(brainFailureLine(lang));
    }
  });

  it('classifies a timed-out lane race AggregateError as timeout, not unreachable', () => {
    // Promise.any / launchRace rejects with AggregateError whose own message is
    // empty; the real budget reasons live in .errors. Without this, a hung
    // network at the 11 s lane budget spoke the old model-failure line.
    const race = new AggregateError(
      [new Error('ovh too slow'), new Error('llm7 too slow'), new Error('aborted')],
      '',
    );
    expect(classifyBrainFailure(race)).toBe('timeout');
    expect(localFallbackReply('點解天空係藍色？詳細解釋一下', 'yue', classifyBrainFailure(race)).reply)
      .toBe(replyTimeoutLine('yue'));
    // Ordinary mixed/empty/offline races keep their old classification.
    expect(classifyBrainFailure(new AggregateError([new Error('pollinations empty')], ''))).toBe('empty');
    expect(classifyBrainFailure(new AggregateError([new Error('offline')], ''))).toBe('unreachable');
  });
});

describe('J-222 loading phase covers 5-10 s with pre-recorded MP3s', () => {
  it('plays baked waiting clips during the 5-10 s window and stops at the 12 s ceiling', async () => {
    let now = 0;
    let timerId = 1;
    const timers = new Map<number, { at: number; fn: () => void }>();
    const spoken: Array<{ at: number; text: string }> = [];
    const active = { finish: null as (() => void) | null };
    const deps: WaitingPhaseDeps = {
      now: () => now,
      floorHeld: () => false,
      speak: (text) => {
        spoken.push({ at: now, text });
        return new Promise<void>((resolve) => {
          active.finish = resolve;
        });
      },
      cutLine: () => {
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

    // Each clip is short (~0.5 s in this simulation) so many play in 10 s.
    for (let step = 0; step < 40; step += 1) {
      active.finish?.();
      active.finish = null;
      await Promise.resolve();
      if (now >= 10_000) break;
      advance(500);
    }
    expect(spoken.length).toBeGreaterThanOrEqual(3);
    const window5to10 = spoken.filter((s) => s.at >= 5_000 && s.at <= 10_000);
    expect(window5to10.length, 'clips must still be playing in 5-10s').toBeGreaterThanOrEqual(1);
    // Every line maps to a real pre-recorded MP3 in the waiting bank.
    for (const { text } of spoken) {
      const clip = waitingClipForSpokenLine('yue', 'a01-shino', text);
      expect(clip, text).not.toBeNull();
      expect(fs.existsSync(path.join(ROOT, 'public', clip!.file.replace(/^\//, '')))).toBe(true);
    }

    // 12 s ceiling: cutting the phase stops loading audio immediately.
    phase.stop('answer');
    const count = spoken.length;
    advance(10_000);
    expect(spoken).toHaveLength(count);
  });
});

describe('J-222 ChatPanel wiring — stop loading at 12 s and speak the timeout line', () => {
  it('arms a 12 s watchdog, aborts the turn, cuts waiting, hides the bar, and speaks the line', () => {
    expect(panelSrc).toContain("import { REPLY_TIMEOUT_MS, replyTimeoutLine } from '../lib/reply-timeout';");
    const send = panelSrc.slice(panelSrc.indexOf('const send = async'), panelSrc.indexOf('const endVoiceMode'));
    expect(send).toContain('armReplyWatchdog();');
    expect(send).toContain('REPLY_TIMEOUT_MS - (Date.now() - startedAt)');
    expect(send).toContain('turnAbort?.abort()');
    expect(send).toContain('endWaitingPhase(\'answer\')');
    expect(send).toContain('speakFailureLine(replyTimeoutLine(lang))');
    expect(send).toContain('hideWaitBar();');
    // The old unvoiced English hiccup placeholder must be gone.
    expect(send).not.toContain('connection hiccup');
    // The watchdog must invalidate late lane/live results after committing.
    const timeoutBlock = send.slice(send.indexOf('armReplyWatchdog = ()'), send.indexOf('armReplyWatchdog();'));
    expect(timeoutBlock.indexOf('speakFailureLine(replyTimeoutLine(lang))'))
      .toBeLessThan(timeoutBlock.indexOf('sendGenRef.current += 1'));
    // Signal is passed to browser lanes, production chat and /api/chat.
    expect(send).toContain('signal: turnAbort?.signal');
    expect(send).toContain('productionChat(payload, turnAbort?.signal)');
    expect(send).toContain('...(turnAbort ? { signal: turnAbort.signal } : {})');
    // A failed/timed-out browser-lane result speaks the failure line directly
    // (bypassing content motion) and retires the wait bar immediately.
    expect(send).toContain('if (r.failed) {');
    expect(send).toContain("r.failed === 'timeout'");
    expect(send).toContain('speakFailureLine(failedLine);');
    const failureBlock = send.slice(send.indexOf('const speakFailureLine ='), send.indexOf('const armReplyWatchdog ='));
    // The failure row is shown in full the instant it commits, even while TTS
    // is still fetching or stalled; only sound is awaited, never readability.
    expect(failureBlock).toContain('commitReply(line, { instantFull: true });');
    expect(failureBlock).toContain('hideWaitBar();');
    expect(panelSrc).toContain('instantFullRowId={instantFullRowId}');
    expect(historyRowsSrc).toContain('instantFullRowId = null');
    expect(historyRowsSrc).toContain('voicing: activeVoiced && m.id !== instantFullRowId');
    // An aborted lane wait means "not working / ask again", never the generic
    // "can't reach the language model" line.
    expect(clientChatSrc).toContain("if (outcome.status === 'aborted') return failReply('timeout');");
  });

  it('clears the watchdog on real replies, supersede and finally', () => {
    const commit = panelSrc.slice(panelSrc.indexOf('const commitReply ='), panelSrc.indexOf('const personaForBrain'));
    expect(commit).toContain('clearReplyWatchdog();');
    const supersede = panelSrc.slice(panelSrc.indexOf('const supersedeStaleTurn ='), panelSrc.indexOf('const companionLinesForEcho'));
    expect(supersede).toContain('clearReplyWatchdog();');
    expect(supersede).toContain('turnAbortRef.current?.abort()');
    const send = panelSrc.slice(panelSrc.indexOf('const send = async'), panelSrc.indexOf('const endVoiceMode'));
    const finallyBlock = send.slice(send.indexOf('} finally {'));
    expect(finallyBlock).toContain('clearReplyWatchdog();');
    expect(finallyBlock).toContain('speakFailureLine(replyTimeoutLine(lang))');
  });
});

describe('J-222 faster lane + hedge budgets', () => {
  it('keeps FAST/DEEP budgets and hedge inside the 12 s ceiling', () => {
    expect(HEDGE_DELAY_MS).toBeGreaterThan(0);
    expect(HEDGE_DELAY_MS).toBeLessThan(FAST_BUDGET_MS);
    expect(FAST_BUDGET_MS).toBeLessThan(DEEP_BUDGET_MS);
    expect(DEEP_BUDGET_MS).toBeLessThan(REPLY_TIMEOUT_MS);
    expect(FAST_BUDGET_MS).toBeLessThanOrEqual(7_000);
    expect(DEEP_BUDGET_MS).toBeLessThanOrEqual(11_000);
    expect(HEDGE_DELAY_MS).toBeLessThanOrEqual(700);
  });
});

describe('J-222 clientChat external AbortSignal', () => {
  function swapLs(data: Record<string, string>): () => void {
    const g = globalThis as { localStorage?: Storage };
    const prev = g.localStorage;
    const map = new Map(Object.entries(data));
    g.localStorage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => { map.set(k, v); },
      removeItem: (k: string) => { map.delete(k); },
      clear: () => map.clear(),
      key: () => null,
      length: 0,
    } as Storage;
    return () => {
      if (prev === undefined) delete g.localStorage;
      else g.localStorage = prev;
    };
  }

  let restoreLs: (() => void) | null = null;

  beforeEach(() => {
    restoreLs = swapLs({ 'amoji.brain.provider': 'zai', 'amoji.brain.key.zai': 'sk-test' });
    resetBrainDead();
    resetRacerCooldowns();
    markNoApiRoute();
  });

  afterEach(() => {
    restoreLs?.();
    restoreLs = null;
    vi.unstubAllGlobals();
    resetBrainDead();
    resetRacerCooldowns();
    try { sessionStorage.removeItem('amoji.noApiRoute'); } catch { /* ignore */ }
  });

  it('aborts in-flight model requests promptly when the caller signal fires', async () => {
    const ctl = new AbortController();
    const seen: AbortSignal[] = [];
    vi.stubGlobal('fetch', vi.fn((input: unknown, init?: { signal?: AbortSignal | null }) => {
      const url = String(input);
      if (url.endsWith('/models') || url.includes('health')) {
        return Promise.resolve(new Response('{}', { status: 200 }));
      }
      const signal = init?.signal ?? undefined;
      if (signal) seen.push(signal);
      return new Promise<Response>((_resolve, reject) => {
        const fail = () => reject(new Error('aborted by watchdog'));
        if (signal?.aborted) { fail(); return; }
        signal?.addEventListener('abort', fail, { once: true });
      });
    }));

    const pending = clientChat([{ role: 'user', content: 'hi there' }], {
      language: 'en',
      signal: ctl.signal,
    });
    setTimeout(() => ctl.abort(), 15);
    // clientChat settles promptly with its classified failure (ChatPanel's
    // bumped turn generation discards it); what matters is the in-flight
    // request was actually aborted rather than left running.
    const result = await pending;
    expect(result.failed).toBeDefined();
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.some((s) => s.aborted)).toBe(true);
  });

  it('refuses to start a new turn when the caller signal is already aborted', async () => {
    const ctl = new AbortController();
    ctl.abort();
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    await expect(clientChat([{ role: 'user', content: 'hi' }], {
      language: 'en',
      signal: ctl.signal,
    })).rejects.toThrow();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
