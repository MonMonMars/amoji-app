// J-217 — Allow LLM web search for data.
//
// Owner request (verbatim): `Allow LLM web search for data`.
//
// What this pins:
//   1. Data / factual / current-info questions are recognised and routed into
//      the existing keyless web lookup path (without hijacking weather/time).
//   2. A model can request one lookup itself with `[[SEARCH: query]]`; the
//      lookup result is injected into the next prompt and the control tag is
//      never shown or spoken.
//   3. Search failures/no-key/timeouts degrade honestly: no fabricated facts
//      and no internal web-summary failure disclaimer (recapFailedLine /
//      webSearchMissLine) overriding the model's answer.
//   4. Existing deterministic weather/news paths keep their contracts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  WEB_SEARCH_STRICT_APPENDIX,
  WEB_SEARCH_TOOL_PROMPT,
  WEB_SEARCH_UNAVAILABLE_RULE,
  dataSearchQuery,
  isDataQuestion,
  isSearchOnlyWorld,
  joinWorld,
  mergeSearchWorld,
  parseSearchRequest,
  resolveLlmWebSearch,
  runModelWithWebSearch,
  sanitizeStreamText,
  stripSearchDirectives,
  webSearchRefusal,
  worldHasSearchMiss,
} from '../lib/llm-web-search';
import { planTools, preferLiveReply, worldBlock } from '../lib/live-tools';
import { WEB_SEARCH_RULE, resetWebSearchRuntimeForTests } from '../lib/web-search';
import { clientChat, resetRacerCooldowns } from '../lib/client-chat';
import { recapFailedLine, webSearchMissLine } from '../lib/web-summary';

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const BING_LEDE =
  'Bitcoin fell below sixty thousand dollars on Friday as technology shares weakened.';

function bingFetch(calls: string[]): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url.includes('api.rss2json.com')) {
      if (url.includes('bing.com%2Fnews') || url.includes('bing.com/news')) {
        return jsonRes({
          status: 'ok',
          items: [{
            title: 'Bitcoin slips below $60,000 as tech shares weaken',
            description: BING_LEDE,
            link: 'https://www.bing.com/news/apiclick.aspx?url=example',
            pubDate: '2026-12-20 10:00:00',
          }],
        });
      }
      return jsonRes({ status: 'error' }, 404);
    }
    if (url.includes('wikipedia.org')) {
      return jsonRes({ query: { pages: { '1': { index: 1, title: 'Bitcoin', extract: BING_LEDE } } } });
    }
    if (url.includes('api.duckduckgo.com')) {
      return jsonRes({ Heading: 'Bitcoin', AbstractText: BING_LEDE, RelatedTopics: [] });
    }
    return jsonRes({}, 404);
  }) as typeof fetch;
}

const failingFetch: typeof fetch = (async () => jsonRes({}, 404)) as typeof fetch;

describe('J-217 data intent gating', () => {
  it('recognises prices, exchange rates, scores, populations and current data', () => {
    for (const q of [
      '比特幣幾錢？',
      "what's the exchange rate USD to HKD?",
      'Who leads the Premier League?',
      'What is the population of Iceland?',
      'latest version of iOS',
      '恆生指數最新是多少',
    ]) {
      expect(isDataQuestion(q), q).toBe(true);
      expect(dataSearchQuery(q), q).toBeTruthy();
    }
  });

  it('does not hijack clock time, weather, or ordinary chit-chat', () => {
    for (const q of [
      'what time is it?',
      '而家幾點？',
      "what's the weather in Tokyo?",
      '東京の天気は？',
      'how are you?',
      'tell me about yourself',
    ]) {
      expect(dataSearchQuery(q), q).toBeUndefined();
    }
  });

  it('routes data questions through planTools into the web lookup path', () => {
    expect(planTools('比特幣幾錢？').searchQuery).toContain('比特幣');
    expect(planTools("what's the population of Iceland?").searchQuery).toMatch(/population|iceland/i);
    expect(planTools('who leads the Premier League').searchQuery).toMatch(/premier|leads/i);
    // Existing deterministic paths win for weather/time.
    expect(planTools("what's the weather in Tokyo?").searchQuery).toBeUndefined();
    expect(planTools("what's the weather in Tokyo?").weather).toBe(true);
    expect(planTools('而家幾點').searchQuery).toBeUndefined();
  });
});

describe('J-217 search protocol parsing', () => {
  it('parses double- and single-bracket search requests', () => {
    expect(parseSearchRequest('[[SEARCH: Bitcoin price today]]')).toEqual({ query: 'Bitcoin price today' });
    expect(parseSearchRequest('[SEARCH: USD to HKD rate]')).toEqual({ query: 'USD to HKD rate' });
    expect(parseSearchRequest('normal answer with no tag')).toBeNull();
  });

  it('strips complete, single and trailing search tags from speech/display', () => {
    expect(stripSearchDirectives('[[SEARCH: gold price]]')).toBe('');
    expect(stripSearchDirectives('Sure. [SEARCH: gold price]')).toBe('Sure.');
    expect(stripSearchDirectives('[[SEARCH: gold price')).toBe('');
  });

  it('never leaks a streaming search-tag prefix to the bubble', () => {
    expect(sanitizeStreamText('[[SEA')).toBe('');
    expect(sanitizeStreamText('[SEARCH: gold')).toBe('');
    expect(sanitizeStreamText('Gold is around $2,600.')).toBe('Gold is around $2,600.');
  });

  it('detects a refusal to use facts that are already in the prompt', () => {
    expect(webSearchRefusal("I can't access live data right now.")).toBe(true);
    expect(webSearchRefusal('我搵唔到即時資料。')).toBe(true);
    expect(webSearchRefusal('Bitcoin slipped below sixty thousand dollars today.')).toBe(false);
  });
});

describe('J-217 lookup + model tool loop', () => {
  beforeEach(() => resetWebSearchRuntimeForTests());

  it('calls the keyless provider chain with mocked fetch and builds injectable facts', async () => {
    const calls: string[] = [];
    const outcome = await resolveLlmWebSearch('Bitcoin price today', {
      lang: 'en',
      fetch: bingFetch(calls),
      cache: new Map(),
      now: 1_000_000,
    });
    expect(outcome.found).toBe(true);
    expect(outcome.snippets.join(' ')).toContain('sixty thousand dollars');
    expect(outcome.worldAddition).toContain('Web:');
    expect(outcome.worldAddition).toContain(WEB_SEARCH_RULE);
    expect(outcome.promptAddition).toContain('sixty thousand dollars');
    expect(calls.some((u) => u.includes('api.rss2json.com'))).toBe(true);
    expect(calls.some((u) => u.includes('api.search.brave.com'))).toBe(false);
  });

  it('degrades gracefully on provider failure with no fabricated facts or throw', async () => {
    const outcome = await resolveLlmWebSearch('Bitcoin price today', {
      lang: 'en',
      fetch: failingFetch,
      cache: new Map(),
    });
    expect(outcome.found).toBe(false);
    expect(outcome.snippets).toEqual([]);
    expect(outcome.worldAddition).toBe('Web: nothing useful came back.');
    expect(outcome.promptAddition).toContain(WEB_SEARCH_UNAVAILABLE_RULE);
    expect(outcome.promptAddition).not.toContain('sixty thousand');
  });

  it('lets the model request a lookup, injects results, and strips the tag', async () => {
    const seenSystems: string[] = [];
    let n = 0;
    const loop = await runModelWithWebSearch({
      system: `BASE SYSTEM\n${WEB_SEARCH_TOOL_PROMPT}`,
      language: 'en',
      lookup: async (query) => {
        expect(query).toBe('Bitcoin price today');
        return {
          found: true,
          provider: 'mock',
          snippets: [BING_LEDE],
        };
      },
      callModel: async (system) => {
        seenSystems.push(system);
        n += 1;
        if (n === 1) return '[[SEARCH: Bitcoin price today]]';
        return 'Bitcoin has slipped under sixty thousand dollars today after tech shares weakened.';
      },
    });
    expect(loop.searched).toBe(true);
    expect(loop.found).toBe(true);
    expect(loop.queries).toEqual(['Bitcoin price today']);
    expect(loop.modelCalls).toBe(2);
    expect(loop.reply).not.toContain('[[SEARCH');
    expect(loop.reply).toContain('sixty thousand');
    expect(seenSystems[1]).toContain('sixty thousand dollars');
    // At most one model-requested search even if the second answer asks again.
    const capped = await runModelWithWebSearch({
      system: 'BASE',
      lookup: async () => ({ found: true, provider: 'mock', snippets: ['Fact one.'] }),
      callModel: async () => '[[SEARCH: another query]]',
    });
    expect(capped.queries).toEqual(['another query']);
    expect(capped.modelCalls).toBe(2);
  });

  it('injects the unavailable rule after a miss so the model answers honestly', async () => {
    const seen: string[] = [];
    let n = 0;
    const loop = await runModelWithWebSearch({
      system: 'BASE',
      language: 'en',
      lookup: async () => ({ found: false, provider: 'none', snippets: [] }),
      callModel: async (system) => {
        seen.push(system);
        n += 1;
        return n === 1
          ? '[[SEARCH: population of Atlantis]]'
          : 'I am not sure of an exact figure for that.';
      },
    });
    expect(loop.searched).toBe(true);
    expect(loop.found).toBe(false);
    expect(seen[1]).toContain('Web: nothing useful came back.');
    expect(seen[1]).toContain(WEB_SEARCH_UNAVAILABLE_RULE);
    expect(loop.reply).not.toContain('[[SEARCH');
  });

  it('does nothing when disabled, only stripping stray tags', async () => {
    let called = 0;
    const loop = await runModelWithWebSearch({
      system: 'BASE',
      enabled: false,
      lookup: async () => { called += 1; return { found: true, provider: 'mock', snippets: ['x'] }; },
      callModel: async () => 'Answer [[SEARCH: should not run]]',
    });
    expect(called).toBe(0);
    expect(loop.searched).toBe(false);
    expect(loop.reply).toBe('Answer');
  });
});

describe('J-217 no web-summary disclaimer leakage', () => {
  const world = `Place: Hong Kong.\nWeb: ${BING_LEDE}\n${WEB_SEARCH_RULE}`;

  it('identifies a search-only world even when a Place line is present', () => {
    expect(isSearchOnlyWorld(world)).toBe(true);
    expect(isSearchOnlyWorld('Place: Hong Kong.\nWeb: nothing useful came back.')).toBe(true);
    expect(isSearchOnlyWorld('Weather: 29°C, drizzling.\nWeb: something')).toBe(false);
    expect(isSearchOnlyWorld('Light news (HK): “Story” — Summary: text.')).toBe(false);
  });

  it('keeps the model answer instead of substituting recapFailedLine/webSearchMissLine', () => {
    const recap = recapFailedLine('en');
    const miss = webSearchMissLine('en');
    const answer = 'Bitcoin has slipped under sixty thousand dollars today.';
    expect(preferLiveReply(answer, world, recap, 'en')).toBe(answer);
    expect(preferLiveReply(answer, 'Web: nothing useful came back.', miss, 'en')).toBe(answer);
    // Never speak the internal disclaimer when the model gave nothing.
    expect(preferLiveReply('', world, recap, 'en')).toBe('');
    expect(preferLiveReply('', 'Web: nothing useful came back.', miss, 'en')).toBe('');
  });

  it('worldBlock tells the model how to answer a miss without mentioning errors', () => {
    const block = worldBlock('Web: nothing useful came back.');
    expect(block).toMatch(/never mention a search failure/i);
    expect(block).toMatch(/general knowledge/i);
  });

  it('keeps weather deterministic substitution intact', () => {
    const weatherWorld = 'Place: Hong Kong.\nWeather: 29°C, drizzling.\nWeb: unrelated';
    const spoken = '香港而家大約29度，落毛毛雨。';
    expect(preferLiveReply('It is 29° and drizzly.', weatherWorld, spoken, 'yue')).toBe(spoken);
  });

  it('retains strict retry guidance for a refusal after facts were injected', () => {
    expect(WEB_SEARCH_STRICT_APPENDIX).toMatch(/facts are already in the prompt/i);
    expect(WEB_SEARCH_STRICT_APPENDIX).toMatch(/Never say you cannot search/i);
  });

  it('replaces an older miss line when a later lookup finds facts', () => {
    const miss = 'Web: nothing useful came back.';
    expect(worldHasSearchMiss(miss)).toBe(true);
    expect(worldHasSearchMiss(world)).toBe(false);
    const merged = mergeSearchWorld(miss, `Web: ${BING_LEDE}\n${WEB_SEARCH_RULE}`);
    expect(merged).not.toContain('nothing useful came back');
    expect(merged).toContain('sixty thousand dollars');
    expect(worldHasSearchMiss(merged)).toBe(false);
    expect(worldHasSearchMiss(joinWorld('Place: Hong Kong.', miss))).toBe(true);
  });
});

describe('J-217 clientChat end-to-end with model-requested search', () => {
  const POLL = 'https://text.pollinations.ai';
  const OVH = 'https://oai.endpoints.kepler.ai.cloud.ovh.net';

  function sse(text: string): Response {
    const chunk = { choices: [{ index: 0, delta: { role: 'assistant', content: text } }] };
    const body = `data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`;
    return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  }

  const systemOf = (body: string): string => {
    try {
      const parsed = JSON.parse(body) as { messages?: Array<{ role?: string; content?: string }> };
      return parsed.messages?.[0]?.content ?? '';
    } catch { return ''; }
  };

  beforeEach(() => { resetRacerCooldowns(); });
  afterEach(() => { vi.unstubAllGlobals(); resetRacerCooldowns(); });

  it('runs the lookup, re-prompts, and never exposes the search tag or disclaimer', async () => {
    const seenSystems: string[] = [];
    const partials: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: { body?: unknown }) => {
      const url = String(input);
      const rawBody = String(init?.body ?? '');
      const system = systemOf(rawBody);
      // Include user messages so the dedicated summarizer prompt (which puts
      // the filtered raw facts in the user message) is visible to assertions.
      const allMessages = (() => {
        try {
          const parsed = JSON.parse(rawBody) as { messages?: Array<{ content?: string }> };
          return (parsed.messages ?? []).map((m) => String(m.content ?? '')).join('\n');
        } catch { return ''; }
      })();
      seenSystems.push(`${system}\n${allMessages}`);
      if (!url.startsWith(POLL) && !url.startsWith(OVH)) throw new Error(`unstubbed host: ${url}`);
      // J-218: the dedicated summarizer LLM sees the filtered raw facts (and
      // its own system marker); the answering LLM sees the cleaned summary.
      if (system.includes('SEARCH DATA SUMMARIZER (J-218)')) {
        return sse('比特幣今日跌穿六萬美元，因為科技股整體走弱。');
      }
      if (system.includes('Cleaned, summarized web facts')) {
        return sse('比特幣今日跌穿六萬美元，因為科技股整體走弱。');
      }
      return sse('[[SEARCH: 比特幣 價格 今日]]');
    }));

    const lookup = vi.fn(async (query: string) => {
      void query;
      return {
        found: true,
        provider: 'mock',
        snippets: [BING_LEDE],
      };
    });
    const r = await clientChat(
      [{ role: 'user', content: '比特幣今日價格係點呀？' }],
      {
        language: 'yue',
        webSearch: lookup,
        onPartial: (p) => partials.push(p),
      },
    );

    expect(lookup).toHaveBeenCalledTimes(1);
    expect(lookup.mock.calls[0]?.[0]).toBe('比特幣 價格 今日');
    expect(seenSystems.some((s) => s.includes('LIVE DATA SEARCH'))).toBe(true);
    expect(seenSystems.some((s) => s.includes('sixty thousand dollars'))).toBe(true);
    expect(r.reply).toContain('六萬美元');
    expect(r.reply).not.toContain('[[SEARCH');
    expect(r.reply).not.toContain('照讀');
    expect(r.reply).not.toContain('搵唔到');
    for (const p of partials) {
      expect(p).not.toContain('[[SEARCH');
      expect(p).not.toContain('[[SEA');
    }
  });

  it('degrades gracefully on lookup miss without speaking recapFailedLine', async () => {
    let searchRound = 0;
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: { body?: unknown }) => {
      const url = String(input);
      if (!url.startsWith(POLL) && !url.startsWith(OVH)) throw new Error(`unstubbed host: ${url}`);
      const system = systemOf(String(init?.body ?? ''));
      if (system.includes('nothing useful came back')) {
        return sse('我而家唔確定實際數字，唔想亂估畀你聽。');
      }
      searchRound += 1;
      return sse('[[SEARCH: unknown stat today]]');
    }));
    const lookup = vi.fn(async () => ({ found: false, provider: 'none', snippets: [] }));
    const r = await clientChat(
      [{ role: 'user', content: 'what is the current figure for that index?' }],
      {
        language: 'yue',
        webSearch: lookup,
        worldSpoken: recapFailedLine('yue'),
      },
    );
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(searchRound).toBeGreaterThan(0);
    expect(r.reply).toContain('唔確定');
    expect(r.reply).not.toContain(recapFailedLine('yue'));
    expect(r.reply).not.toContain(webSearchMissLine('yue'));
    expect(r.reply).not.toContain('[[SEARCH');
  });
});
