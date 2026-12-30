/**
 * J-232 — staged role-LLM waiting lines (superseded by J-233).
 *
 * Owner (Pixel, 2026-12-29):
 *   "I mean other LLM can help to think the loading phase and some for funny
 *    waiting phase and one for comforting phase and finally LLM give the
 *    answer. Since the answer requires loading and searching and summarizing
 *    but comforting and loading and funny phase no need long prob"
 *
 * J-233 (Pixel, 2026-12-30): "As I said before. The loading phase should use
 * pre record or use TTS direct read without llm" — this supersedes the J-232
 * role-LLM calls. The wait must never send filler LLM requests: it uses the
 * fixed localized waiting bank (pre-recorded MP3 clip, or direct fixed TTS in
 * the locked voice). This file pins that the old role-LLM wiring is gone and
 * that the shared waiting-text guard still rejects stop/meta/"ha"/"he" junk.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sanitizeWaitingLlmLine } from '../lib/waiting-llm';
import {
  createWaitingPhase,
  WAITING_BANKS,
  WAITING_FIRST_LINE_MS,
  WAITING_GAP_MS,
  type WaitingSpeakContext,
} from '../lib/waiting-phase';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const voiceSrc = read('lib/voice.ts');
const panelSrc = read('components/ChatPanel.tsx');
const phaseSrc = read('lib/waiting-phase.ts');
const waitingLlmSrc = read('lib/waiting-llm.ts');

describe('J-232 superseded — no role-LLM waiting calls in the reply wait', () => {
  it('removed all J-232 role-LLM wiring from ChatPanel, waiting-phase, voice and waiting-llm', () => {
    for (const src of [panelSrc, phaseSrc, voiceSrc]) {
      expect(src, 'prepareWaitingLlmLines').not.toContain('prepareWaitingLlmLines');
      expect(src, 'feedWaitingLlmLines').not.toContain('feedWaitingLlmLines');
      expect(src, 'provideLlmLines').not.toContain('provideLlmLines');
      expect(src, 'llmLines').not.toContain('llmLines');
      expect(src, 'WAITING_LLM').not.toContain('WAITING_LLM');
    }
    expect(panelSrc).not.toContain('waitLlmAbortRef');
    expect(panelSrc).not.toMatch(/from ['"][^'"]*waiting-llm['"]/);
    // The waiting-llm module itself has no LLM client / role prompt / dispatch.
    expect(waitingLlmSrc).not.toMatch(/prepareWaitingLlmLines|defaultComplete|raceFreeLanes|client-chat|buildWaitingLlmPrompt|WaitingLlmLines|WAITING_LLM_MAX_TOKENS/);
    expect(waitingLlmSrc).not.toMatch(/import\s+.*client-chat/);
  });

  it('ChatPanel starts the fixed wait and goes straight to the answer lane', () => {
    const startAt = panelSrc.indexOf('startWaitingPhase({');
    expect(startAt).toBeGreaterThan(0);
    expect(panelSrc.slice(startAt, startAt + 220)).toContain('action: waitAction');
    const chatAt = panelSrc.indexOf('const r = await clientChat', startAt);
    expect(chatAt).toBeGreaterThan(startAt);
    const between = panelSrc.slice(startAt, chatAt);
    expect(between).not.toMatch(/raceFreeLanes|prepareWaiting|feedWaiting|waiting-llm|WAITING_LLM/);
  });

  it('waiting phase starts directly from the fixed bank and cuts on answer (no late LLM feed API)', async () => {
    vi.useFakeTimers();
    try {
      let now = 1_000;
      const spoken: Array<{ text: string; ctx: WaitingSpeakContext }> = [];
      const pending: { resolve?: () => void } = {};
      const cutLine = vi.fn();
      const phase = createWaitingPhase({
        now: () => now,
        floorHeld: () => false,
        speak: (text, ctx) => {
          spoken.push({ text, ctx });
          return new Promise<void>((resolve) => { pending.resolve = resolve; });
        },
        cutLine,
        setTimer: (fn, ms) => setTimeout(fn, ms),
        clearTimer: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
      });
      phase.start({ locale: 'yue', characterId: 'okamoto', action: 'search' });
      now += WAITING_FIRST_LINE_MS - 1;
      vi.advanceTimersByTime(WAITING_FIRST_LINE_MS - 1);
      expect(spoken.length).toBe(0);
      now += 1;
      vi.advanceTimersByTime(1);
      expect(spoken.length).toBe(1);
      expect(WAITING_BANKS.search.yue.flat()).toContain(spoken[0]!.text);
      expect(typeof (phase as unknown as { provideLlmLines?: unknown }).provideLlmLines).toBe('undefined');
      pending.resolve?.();
      pending.resolve = undefined;
      for (let i = 0; i < 8; i += 1) await Promise.resolve();
      now += WAITING_GAP_MS + 1;
      vi.advanceTimersByTime(WAITING_GAP_MS + 1);
      expect(spoken.length).toBe(2);
      expect(WAITING_BANKS.search.yue.flat()).toContain(spoken[1]!.text);
      phase.stop('answer');
      expect(cutLine).toHaveBeenCalledTimes(1);
      expect(phase.isActive()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('J-232 legacy sanitizer — keeps only meaningful waiting text', () => {
  it('keeps a useful loading line and rejects stop/meta/"ha"/"he" junk', () => {
    expect(sanitizeWaitingLlmLine('“等我幫你上網搵下先～”')).toBe('等我幫你上網搵下先～');
    expect(sanitizeWaitingLlmLine('Let me think...')).toBe('Let me think.');
    expect(sanitizeWaitingLlmLine('Let me search the web...')).toBe('Let me search the web.');
    for (const bad of ["Let's stop in here.", "Let's stop here.", 'Ha', 'He', 'Hehe!', 'Hmm', 'はあ……', '']) {
      expect(sanitizeWaitingLlmLine(bad), bad).toBe('');
    }
    expect(sanitizeWaitingLlmLine('see https://example.com')).toBe('');
    expect(sanitizeWaitingLlmLine('assistant: hello there')).toBe('');
    expect(sanitizeWaitingLlmLine('word '.repeat(40))).toBe('');
  });
});

describe('J-232 voice wiring — fixed waiting lines stay on the locked voice path', () => {
  it('voice direct fixed-bank TTS and pre-recorded clip paths carry the locked voicePin / waitingLine tag', () => {
    expect(voiceSrc).toContain('function enqueueWaitingDirectTtsLine');
    expect(voiceSrc).toContain('waitingLine: ctx.sessionId');
    expect(voiceSrc).toContain('voicePin: waitPin');
    const fn = voiceSrc.slice(voiceSrc.indexOf('function enqueueWaitingDirectTtsLine'), voiceSrc.indexOf('function enqueueWaitingLine'));
    expect(fn).not.toMatch(/\bfiller:\s*true/);
    expect(voiceSrc).not.toContain('export function feedWaitingLlmLines');
    expect(voiceSrc).toMatch(/export function startWaitingPhase\(opts: \{[\s\S]*?voicePin\?: string \| null;\s*\}\): void/);
  });
});
