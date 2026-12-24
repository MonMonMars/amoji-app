// J-218 — server /api/chat route filters + summarizes pre-fetched data-question
// web facts through a dedicated summarizer LLM call before answering.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetWebSearchRuntimeForTests } from '../lib/web-search';

const seenCalls: Array<{ opts: Record<string, unknown>; messages: Array<{ role?: string; content?: string }> }> = [];
let summaryShouldThrow = false;

vi.mock('../lib/llm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/llm')>();
  return {
    ...actual,
    createLlm: () => ({
      chat: async (messages: Array<{ role?: string; content?: string }>, opts?: Record<string, unknown>) => {
        seenCalls.push({ opts: opts ?? {}, messages });
        const extra = String(opts?.extraSystem ?? '');
        if (extra.includes('SEARCH DATA SUMMARIZER (J-218)')) {
          if (summaryShouldThrow) throw new Error('summarizer down');
          return { reply: 'Bitcoin is $60,000 as of 2026-12-20. Source: BBC News.', emotionHints: {} };
        }
        return { reply: 'Bitcoin has slipped under sixty thousand dollars today.', emotionHints: {} };
      },
    }),
  };
});

vi.mock('../lib/live-tools', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/live-tools')>();
  return {
    ...actual,
    serverLiveContext: async () => ({ prompt: '', spoken: '' }),
  };
});

const post = async (body: unknown) => {
  const { POST } = await import('../app/api/chat/route');
  const res = await POST(new Request('http://localhost/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }));
  return { status: res.status, json: await res.json() as Record<string, unknown> };
};

describe('J-218 /api/chat dedicated summarizer for data-question web facts', () => {
  beforeEach(() => {
    seenCalls.length = 0;
    summaryShouldThrow = false;
    resetWebSearchRuntimeForTests();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('summarizes pre-fetched raw Web facts with a separate LLM call before answering', async () => {
    const rawWorld = [
      'Web: Advertisement — Click here to subscribe now! | Bitcoin fell below $60,000 on 2026-12-20 — Source: BBC News | Best banana bread recipe with 3 ripe bananas.',
      'Web facts rule: use only names, numbers and dates that appear in the facts above.',
    ].join('\n');
    const { status, json } = await post({
      message: 'what is the bitcoin price today?',
      language: 'en',
      world: rawWorld,
    });
    expect(status).toBe(200);
    // Call 1 = dedicated summarizer; call 2 = answering model.
    expect(seenCalls).toHaveLength(2);
    const summarizerExtra = String(seenCalls[0]?.opts.extraSystem ?? '');
    expect(summarizerExtra).toContain('SEARCH DATA SUMMARIZER (J-218)');
    const summarizerUser = String(seenCalls[0]?.messages?.[0]?.content ?? '');
    expect(summarizerUser).toContain('$60,000');
    expect(summarizerUser).not.toMatch(/Click here|subscribe|banana bread/i);
    const answerWorld = String(seenCalls[1]?.opts.world ?? '');
    expect(answerWorld).toContain('Bitcoin is $60,000 as of 2026-12-20');
    expect(answerWorld).not.toMatch(/Click here|subscribe|banana bread/i);
    expect(answerWorld).not.toContain('technology shares weakened');
    expect(String(json.reply)).toContain('sixty thousand');
    expect(String(json.reply)).not.toContain('[[SEARCH');
  });

  it('degrades to filtered facts when the summarizer throws, without junk or a failure disclaimer', async () => {
    summaryShouldThrow = true;
    const rawWorld = 'Web: Advertisement — Click here to subscribe now! | Bitcoin fell below $60,000 on 2026-12-20 — Source: BBC News';
    const { status, json } = await post({
      message: 'what is the bitcoin price today?',
      language: 'en',
      world: rawWorld,
    });
    expect(status).toBe(200);
    expect(seenCalls).toHaveLength(2);
    const answerWorld = String(seenCalls[1]?.opts.world ?? '');
    expect(answerWorld).toContain('$60,000');
    expect(answerWorld).not.toMatch(/Click here|subscribe/i);
    expect(String(json.reply)).toBe('Bitcoin has slipped under sixty thousand dollars today.');
    expect(String(json.reply)).not.toMatch(/ scraps of page text|i found something on that/i);
  });
});
