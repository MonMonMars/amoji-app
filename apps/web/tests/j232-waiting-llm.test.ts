/**
 * J-232 — role-split small LLMs for the loading wait.
 *
 * Owner (Pixel, 2026-12-29):
 *   "I mean other LLM can help to think the loading phase and some for funny
 *    waiting phase and one for comforting phase and finally LLM give the
 *    answer. Since the answer requires loading and searching and summarizing
 *    but comforting and loading and funny phase no need long prob"
 *
 * The answer LLM stays the slow main lane; three tiny role LLM calls write
 * the loading / funny / comforting waiting chatter in parallel. Missing/late
 * lines fall back to the existing pre-recorded waiting clips.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildWaitingLlmPrompt,
  pickWaitingLlmLine,
  prepareWaitingLlmLines,
  sanitizeWaitingLlmLine,
  WAITING_LLM_MAX_TOKENS,
  WAITING_LLM_ROLES,
  WAITING_LLM_SLOT_PATTERN,
  waitingLlmRoleForSlot,
} from '../lib/waiting-llm';
import {
  createWaitingPhase,
  WAITING_FIRST_LINE_MS,
  WAITING_GAP_MS,
  type WaitingSpeakContext,
} from '../lib/waiting-phase';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const voiceSrc = fs.readFileSync(path.join(ROOT, 'lib/voice.ts'), 'utf8');
const panelSrc = fs.readFileSync(path.join(ROOT, 'components/ChatPanel.tsx'), 'utf8');

describe('J-232 waiting-llm — pure prompts / parse / schedule', () => {
  it('rotates slot → role: loading, then funny and comforting alternate', () => {
    expect(WAITING_LLM_ROLES).toEqual(['loading', 'funny', 'comforting']);
    expect(waitingLlmRoleForSlot(0)).toBe('loading');
    expect(waitingLlmRoleForSlot(1)).toBe('funny');
    expect(waitingLlmRoleForSlot(2)).toBe('comforting');
    expect(waitingLlmRoleForSlot(3)).toBe('funny');
    expect(waitingLlmRoleForSlot(4)).toBe('comforting');
    expect(waitingLlmRoleForSlot(5)).toBe(WAITING_LLM_SLOT_PATTERN[0]);
    // Negative / NaN slots never throw.
    expect(waitingLlmRoleForSlot(-3)).toBe('loading');
    expect(waitingLlmRoleForSlot(Number.NaN)).toBe('loading');
  });

  it('builds tiny, role-specific, language-locked prompts', () => {
    for (const role of WAITING_LLM_ROLES) {
      const p = buildWaitingLlmPrompt(role, {
        lang: 'yue',
        action: 'search',
        userText: '幫我搵下今晚食咩好',
        characterName: '岡本 麻由',
      });
      expect(p.system).toContain('Cantonese');
      expect(p.system).toContain('ROLE:');
      expect(p.system).toContain('岡本 麻由');
      expect(p.system.length).toBeLessThan(900);
      expect(p.user).toContain('幫我搵下今晚食咩好');
      expect(p.user).toContain('searching');
    }
    expect(buildWaitingLlmPrompt('funny', { lang: 'en' }).system).toContain('FUNNY');
    expect(buildWaitingLlmPrompt('comforting', { lang: 'ja' }).system).toContain('Japanese');
    expect(buildWaitingLlmPrompt('loading', { lang: 'zh', action: 'think' }).system).toContain('Mandarin');
    // User text is truncated so the tiny prompt stays tiny.
    const long = buildWaitingLlmPrompt('loading', { lang: 'en', userText: 'x'.repeat(500) });
    expect(long.user.length).toBeLessThan(260);
  });

  it('sanitizes one short spoken sentence and rejects junk', () => {
    expect(sanitizeWaitingLlmLine('“等我幫你上網搵下先～”')).toBe('等我幫你上網搵下先～');
    expect(sanitizeWaitingLlmLine('Line: 唔使急，我喺度陪住你。仲有其他嘢想講。')).toBe('唔使急，我喺度陪住你。');
    expect(sanitizeWaitingLlmLine('- Let me peek online! Extra second sentence.')).toBe('Let me peek online!');
    expect(sanitizeWaitingLlmLine('   ')).toBe('');
    expect(sanitizeWaitingLlmLine('see https://example.com')).toBe('');
    expect(sanitizeWaitingLlmLine('[emotion:{"joy":0.8}] 等我搵下')).toBe('等我搵下');
    expect(sanitizeWaitingLlmLine('a'.repeat(200))).toBe('');
    expect(sanitizeWaitingLlmLine('word '.repeat(40))).toBe('');
    expect(sanitizeWaitingLlmLine('assistant: hello there')).toBe('');
  });

  it('picks the LLM line matching the slot role and falls back to null when missing', () => {
    const lines = { loading: '等我搵下先～', funny: '我個腦轉緊喇！', comforting: null };
    expect(pickWaitingLlmLine(lines, 0)).toBe('等我搵下先～');
    expect(pickWaitingLlmLine(lines, 1)).toBe('我個腦轉緊喇！');
    expect(pickWaitingLlmLine(lines, 2)).toBeNull();
    expect(pickWaitingLlmLine(null, 0)).toBeNull();
    expect(pickWaitingLlmLine({ loading: '  ' }, 0)).toBeNull();
  });
});

describe('J-232 waiting-llm — tiny parallel role calls', () => {
  it('fires the three roles in parallel with the tiny token cap', async () => {
    const calls: Array<{ role?: string; maxTokens: number }> = [];
    const lines = await prepareWaitingLlmLines({
      lang: 'yue',
      action: 'think',
      userText: '你食咗飯未呀',
      startDelayMs: { loading: 0, funny: 0, comforting: 0 },
      complete: async (_system, _user, maxTokens, _signal, role) => {
        calls.push({ role, maxTokens });
        return role === 'loading' ? '等我諗下先～' : role === 'funny' ? '我個腦火速轉緊！' : '唔使急，我陪你。';
      },
    });
    expect(calls.map((c) => c.role).sort()).toEqual(['comforting', 'funny', 'loading']);
    expect(calls.every((c) => c.maxTokens === WAITING_LLM_MAX_TOKENS)).toBe(true);
    expect(lines.loading).toBe('等我諗下先～');
    expect(lines.funny).toBe('我個腦火速轉緊！');
    expect(lines.comforting).toBe('唔使急，我陪你。');
  });

  it('a failing or slow role resolves null without blocking the others', async () => {
    const lines = await prepareWaitingLlmLines({
      lang: 'en',
      startDelayMs: { loading: 0, funny: 0, comforting: 0 },
      timeoutMs: 220,
      complete: async (_s, _u, _m, signal, role) => {
        if (role === 'funny') throw new Error('boom');
        if (role === 'comforting') {
          return new Promise<string>((_resolve, reject) => {
            signal?.addEventListener('abort', () => reject(new Error('timeout')));
          });
        }
        return 'One sec, looking that up!';
      },
    });
    expect(lines.loading).toBe('One sec, looking that up!');
    expect(lines.funny).toBeNull();
    expect(lines.comforting).toBeNull();
  });

  it('aborting the turn cancels the tiny calls', async () => {
    const ctl = new AbortController();
    let called = 0;
    const pending = prepareWaitingLlmLines({
      lang: 'en',
      signal: ctl.signal,
      startDelayMs: { loading: 0, funny: 0, comforting: 0 },
      complete: async () => {
        called += 1;
        ctl.abort();
        return 'never used';
      },
    });
    const lines = await pending;
    expect(called).toBeGreaterThanOrEqual(1);
    expect(lines.loading).toBeNull();
    expect(lines.funny).toBeNull();
    expect(lines.comforting).toBeNull();
  });
});

describe('J-232 waiting-phase controller — LLM lines with clip fallback', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  function harness() {
    let now = 1_000;
    const spoken: Array<{ text: string; ctx: WaitingSpeakContext }> = [];
    let pendingResolve: (() => void) | null = null;
    const deps = {
      now: () => now,
      floorHeld: () => false,
      speak: (text: string, ctx: WaitingSpeakContext) => {
        spoken.push({ text, ctx });
        return new Promise<void>((resolve) => { pendingResolve = resolve; });
      },
      cutLine: vi.fn(),
      setTimer: (fn: () => void, ms: number) => setTimeout(fn, ms),
      clearTimer: (id: unknown) => clearTimeout(id as ReturnType<typeof setTimeout>),
    };
    const phase = createWaitingPhase(deps);
    const advance = (ms: number) => { now += ms; vi.advanceTimersByTime(ms); };
    const finishLine = async () => {
      const r = pendingResolve;
      pendingResolve = null;
      r?.();
      for (let i = 0; i < 6; i += 1) await Promise.resolve();
    };
    return { phase, spoken, deps, advance, finishLine };
  }

  it('speaks the LLM loading line first, then the clip when that role is missing', async () => {
    const h = harness();
    h.phase.start({
      locale: 'yue',
      characterId: 'okamoto',
      action: 'search',
      llmLines: { loading: '等我幫你搵下先～', funny: null, comforting: null },
    });
    h.advance(WAITING_FIRST_LINE_MS - 1);
    expect(h.spoken.length).toBe(0);
    h.advance(1);
    expect(h.spoken.length).toBe(1);
    expect(h.spoken[0]!.text).toBe('等我幫你搵下先～');
    expect(h.spoken[0]!.ctx.source).toBe('llm');
    expect(h.spoken[0]!.ctx.voicePin).toBeUndefined();

    // Line ends; next slot has no funny LLM line -> pre-recorded clip covers it.
    await h.finishLine();
    h.advance(WAITING_GAP_MS + 1);
    expect(h.spoken.length).toBe(2);
    expect(h.spoken[1]!.ctx.source).toBe('clip');
    expect(h.spoken[1]!.text.length).toBeGreaterThan(0);
    h.phase.stop('answer');
  });

  it('provideLlmLines attaches late-arriving role lines to the active wait', async () => {
    const h = harness();
    h.phase.start({ locale: 'en', characterId: 'c', action: 'think' });
    // First slot already due before the LLM answers -> clip.
    h.advance(WAITING_FIRST_LINE_MS);
    expect(h.spoken.length).toBe(1);
    expect(h.spoken[0]!.ctx.source).toBe('clip');
    await h.finishLine();
    h.phase.provideLlmLines({ loading: 'Thinking it over!', funny: 'My brain is doing zoomies!', comforting: 'Nearly there, relax.' });
    h.advance(WAITING_GAP_MS + 1);
    expect(h.spoken.length).toBe(2);
    expect(h.spoken[1]!.text).toBe('My brain is doing zoomies!');
    expect(h.spoken[1]!.ctx.source).toBe('llm');
    await h.finishLine();
    h.advance(WAITING_GAP_MS + 1);
    expect(h.spoken[2]!.text).toBe('Nearly there, relax.');
    expect(h.spoken[2]!.ctx.source).toBe('llm');
    h.phase.stop('answer');
  });

  it('the answer cuts an LLM waiting line and retires the session', async () => {
    const h = harness();
    h.phase.start({
      locale: 'en',
      characterId: 'c',
      llmLines: { loading: 'Let me look that up!', funny: 'funny', comforting: 'comfy' },
    });
    h.advance(WAITING_FIRST_LINE_MS);
    expect(h.spoken.length).toBe(1);
    h.phase.stop('answer');
    expect(h.deps.cutLine).toHaveBeenCalledTimes(1);
    expect(h.phase.isActive()).toBe(false);
    h.advance(WAITING_GAP_MS + 5_000);
    expect(h.spoken.length).toBe(1);
    // A late feed after the answer is a harmless no-op.
    h.phase.provideLlmLines({ funny: 'late joker' });
    h.advance(5_000);
    expect(h.spoken.length).toBe(1);
  });
});

describe('J-232 wiring — voice + ChatPanel', () => {
  it('voice speaks LLM waiting lines as locked-voice waiting jobs and feeds late lines', () => {
    expect(voiceSrc).toContain('function enqueueWaitingTtsLine');
    expect(voiceSrc).toContain("if (ctx.source === 'llm') return enqueueWaitingTtsLine(text, ctx);");
    expect(voiceSrc).toContain('waitingLine: ctx.sessionId');
    expect(voiceSrc).toContain('voicePin: waitPin');
    // Must NOT set filler: true (performSpeak hard-drops filler before TTS).
    const fn = voiceSrc.slice(voiceSrc.indexOf('function enqueueWaitingTtsLine'), voiceSrc.indexOf('function enqueueWaitingLine'));
    expect(fn).not.toMatch(/\bfiller:\s*true/);
    expect(voiceSrc).toContain('export function feedWaitingLlmLines');
    expect(voiceSrc).toContain('llmLines: opts.llmLines ?? null');
  });

  it('ChatPanel primes the role LLMs in parallel with the answer and aborts on answer', () => {
    expect(panelSrc).toContain('prepareWaitingLlmLines');
    expect(panelSrc).toContain('feedWaitingLlmLines(lines)');
    expect(panelSrc).toContain('waitLlmAbortRef.current?.abort()');
    // The filler call must not be awaited before clientChat (never delays it).
    const primeAt = panelSrc.indexOf('void prepareWaitingLlmLines');
    expect(primeAt).toBeGreaterThan(0);
    const between = panelSrc.slice(primeAt, panelSrc.indexOf('const r = await clientChat'));
    expect(between).not.toMatch(/await prepareWaitingLlmLines/);
  });
});
