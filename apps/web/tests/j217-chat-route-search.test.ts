// J-217 — server /api/chat route supports model-requested web data search.
//
// Verifies the full route contract with a stubbed LLM and mocked provider
// fetch: the model emits `[[SEARCH: query]]`, the route runs the lookup,
// injects the facts into the next model call, and returns the clean answer
// (never the control tag and never the web-summary failure disclaimer).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetWebSearchRuntimeForTests } from '../lib/web-search';
import { recapFailedLine } from '../lib/web-summary';

const seenOpts: Array<Record<string, unknown>> = [];
let call = 0;

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

vi.mock('../lib/llm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/llm')>();
  return {
    ...actual,
    createLlm: () => ({
      chat: async (_messages: unknown, opts?: Record<string, unknown>) => {
        seenOpts.push(opts ?? {});
        call += 1;
        const extra = String(opts?.extraSystem ?? '');
        const world = String(opts?.world ?? '');
        // J-218: separate summarizer LLM hop (own system marker) runs between
        // the model's search request and its final answer.
        if (extra.includes('SEARCH DATA SUMMARIZER (J-218)')) {
          return { reply: 'Bitcoin is below $60,000 as of 2026-12-20. Source: BBC News.', emotionHints: {} };
        }
        if (extra.includes('Answer from them') || world.includes('Bitcoin is below $60,000')) {
          return { reply: 'Bitcoin has slipped under sixty thousand dollars today.', emotionHints: {} };
        }
        if (call === 1) return { reply: '[[SEARCH: Bitcoin price today]]', emotionHints: {} };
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

describe('J-217 /api/chat model-requested web search', () => {
  beforeEach(() => {
    seenOpts.length = 0;
    call = 0;
    resetWebSearchRuntimeForTests();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('answers a data question from fetched facts and suppresses internal disclaimers', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: unknown) => {
      const url = String(input);
      calls.push(url);
      if (url.includes('api.rss2json.com')) {
        if (url.includes('bing.com%2Fnews') || url.includes('bing.com/news')) {
          return jsonRes({
            status: 'ok',
            items: [{
              title: 'Bitcoin slips below $60,000',
              description: 'Bitcoin fell below sixty thousand dollars on Friday as technology shares weakened.',
              link: 'https://www.bing.com/news/apiclick.aspx?url=example',
              pubDate: '2026-12-20 10:00:00',
            }],
          });
        }
        return jsonRes({ status: 'error' }, 404);
      }
      return jsonRes({}, 404);
    }));

    const { status, json } = await post({
      message: 'what is the bitcoin price today?',
      language: 'en',
      world: 'Web: nothing useful came back.',
      worldSpoken: recapFailedLine('en'),
    });

    expect(status).toBe(200);
    // J-218: call 1 = model requests search, call 2 = dedicated summarizer
    // LLM on filtered raw results, call 3 = answering LLM with summarized facts.
    expect(call).toBe(3);
    expect(calls.some((u) => u.includes('api.rss2json.com'))).toBe(true);
    // First call saw the original world; final answer saw summarized facts.
    expect(String(seenOpts[0]?.world ?? '')).toBe('Web: nothing useful came back.');
    expect(String(seenOpts[1]?.extraSystem ?? '')).toContain('SEARCH DATA SUMMARIZER (J-218)');
    expect(String(seenOpts[2]?.world ?? '')).toContain('Bitcoin is below $60,000');
    expect(String(seenOpts[2]?.world ?? '')).not.toContain('technology shares weakened');
    expect(String(seenOpts[2]?.world ?? '')).not.toContain('nothing useful came back');
    expect(String(seenOpts[2]?.extraSystem ?? '')).toMatch(/Answer from them/i);
    expect(json.reply).toBe('Bitcoin has slipped under sixty thousand dollars today.');
    expect(String(json.reply)).not.toContain('[[SEARCH');
    expect(String(json.reply)).not.toBe(recapFailedLine('en'));
  });

  it('stopped using a search tag if live tools are disabled', async () => {
    const prev = process.env.NEXT_PUBLIC_AMOJI_TOOLS;
    process.env.NEXT_PUBLIC_AMOJI_TOOLS = '0';
    try {
      const fetchSpy = vi.fn(async () => jsonRes({}, 404));
      vi.stubGlobal('fetch', fetchSpy);
      const { status, json } = await post({
        message: 'what is the bitcoin price today?',
        language: 'en',
        world: 'Web: nothing useful came back.',
      });
      expect(status).toBe(200);
      expect(call).toBe(1);
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(String(json.reply)).not.toContain('[[SEARCH');
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_AMOJI_TOOLS;
      else process.env.NEXT_PUBLIC_AMOJI_TOOLS = prev;
    }
  });
});
