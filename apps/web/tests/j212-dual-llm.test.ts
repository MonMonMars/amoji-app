// J-212 — two-lane LLM reply engine: FAST urgent lane + DEEP analysis lane.
//
// Owner request (Pixel/Mon, 2026-12-23, iPhone Safari):
//   "please try to speed up all response ... just simple LLM reply is good
//    enough, or may be we can use two LLM at a time, one LLM for deep analysis
//    later reply and one LLM for fast urgent reply. can we use two LLM system?"
//
// These tests pin the pure lane policy AND the end-to-end clientChat wiring:
//   · FAST is leaner (prompt, history, tokens, timeout) than DEEP;
//   · complex asks launch DEEP in parallel, simple chat launches it as hedge;
//   · the first usable/voiced lane wins; DEEP can never replace voiced FAST;
//   · FAST failure falls back to DEEP (full prompt);
//   · static/API-less hosts skip the dead /api/chat probe;
//   · plain chat skips live-context fetching;
//   · the lean prompt keeps modality/copyright/profile/script guardrails and
//     stays well inside the prompt budget.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildChatSystemPrompt,
  buildFastChatSystemPrompt,
  chooseReplyLanes,
  clientChat,
  decideLaneWinner,
  markNoApiRoute,
  resetRacerCooldowns,
  shouldSkipServerProbe,
  shouldUseDeepLane,
  DEEP_LANE,
  FAST_LANE,
  FAST_MAX_TOKENS,
} from '../lib/client-chat';
import { resetBrainDead } from '../lib/brain';
import { clientLiveContext, planNeedsLiveContext, planTools } from '../lib/live-tools';
import { COMPANION_MODALITY_RULES } from '../lib/self-modality';

const ZAI = 'https://api.z.ai/api/paas/v4/chat/completions';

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

function jsonRes(content: string): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function wait(ms: number, signal?: AbortSignal | null): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new Error('aborted')); return; }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new Error('aborted'));
    }, { once: true });
  });
}

const systemOf = (init?: { body?: unknown }): string => {
  try {
    const parsed = JSON.parse(String(init?.body ?? '{}')) as { messages?: Array<{ content?: string }> };
    return parsed.messages?.[0]?.content ?? '';
  } catch { return ''; }
};

describe('J-212 lane policy — pure helpers', () => {
  it('FAST lane is strictly leaner than DEEP and starts with hedge on chat', () => {
    const plan = chooseReplyLanes('hi there, how are you?');
    expect(plan.deepReason).toBeNull();
    expect(plan.parallel).toBe(false);
    expect(plan.launchDeep).toBe('hedge');
    expect(plan.hedgeDelayMs).toBeGreaterThan(0);
    expect(plan.hedgeDelayMs).toBeLessThan(plan.fast.budgetMs);
    expect(plan.fast.promptStyle).toBe('lean');
    expect(plan.deep.promptStyle).toBe('rich');
    expect(plan.fast.historyCap).toBeLessThan(plan.deep.historyCap);
    expect(plan.fast.maxTokensCap).toBeLessThan(plan.deep.maxTokensCap);
    expect(plan.fast.budgetMs).toBeLessThan(plan.deep.budgetMs);
  });

  it('selects DEEP for complex asks and launches both lanes in parallel', () => {
    for (const ask of [
      'Tell me a story about a brave little cat',
      'Explain how photosynthesis works step by step',
      'How do I fix my phone that keeps restarting?',
      '點解天空係藍色？詳細解釋一下',
      'Give me a detailed recipe for tomato soup',
    ]) {
      expect(shouldUseDeepLane(ask), ask).toBe(true);
      const plan = chooseReplyLanes(ask);
      expect(plan.parallel, ask).toBe(true);
      expect(plan.launchDeep, ask).toBe('parallel');
      expect(plan.hedgeDelayMs, ask).toBe(0);
      expect(plan.deepReason, ask).toBeTruthy();
    }
    expect(shouldUseDeepLane('hello there')).toBe(false);
    expect(shouldUseDeepLane('同我講個小秘密')).toBe(false);
  });

  it('first usable lane wins; once FAST is voiced/committed DEEP can never overwrite', () => {
    expect(decideLaneWinner({ fast: { usable: false }, deep: { usable: true } })).toBe('deep');
    expect(decideLaneWinner({ fast: { usable: true }, deep: { usable: true } })).toBe('fast');
    expect(decideLaneWinner({ fastFailed: true, deepUsable: true })).toBe('deep');
    expect(decideLaneWinner({ fastFailed: true, deepFailed: true })).toBe('none');
    expect(decideLaneWinner({})).toBe('wait');

    // Hard invariant: FAST already voiced/committed => DEEP is ignored.
    expect(decideLaneWinner({ fastVoiced: true, deep: { usable: true } })).toBe('fast');
    expect(decideLaneWinner({ fastCommitted: true, deepUsable: true })).toBe('fast');
    expect(decideLaneWinner({ committed: 'fast', deep: { usable: true, voiced: true } })).toBe('fast');
    expect(decideLaneWinner({ fast: { committed: true }, deep: 'usable' })).toBe('fast');
    // DEEP voiced before FAST produced is allowed.
    expect(decideLaneWinner({ fast: 'pending', deep: { committed: true } })).toBe('deep');
  });

  it('FAST prompt is lean but keeps modality, copyright, profile and script guardrails', () => {
    const fast = buildFastChatSystemPrompt({
      language: 'yue',
      persona: 'Saori Kamiya Llunne — warm Cantonese companion.',
      characterId: 'a274-maidswimsuitcosplay',
    });
    const full = buildChatSystemPrompt({
      language: 'yue',
      persona: 'Saori Kamiya Llunne — warm Cantonese companion.',
      characterId: 'a274-maidswimsuitcosplay',
      modeBlock: '\nREPLY MODE / 回覆模式：casual\n',
    });
    expect(fast.length).toBeLessThan(full.length);
    expect(fast.length).toBeLessThan(10_200);
    expect(fast).toContain(COMPANION_MODALITY_RULES);
    expect(fast).toContain('copyrighted commercial song');
    expect(fast).toContain('Decline profile questions with ONLY');
    expect(fast).toContain('Persona: Saori Kamiya Llunne');
    expect(fast).toContain('Language: ALWAYS reply in natural Hong Kong Cantonese');
    expect(fast).toContain('[emotion:');
    // Heavy analysis / mode chart stays in the DEEP prompt only.
    expect(full).toContain('REPLY MODE / 回覆模式：casual');
    expect(fast).not.toContain('REPLY MODE / 回覆模式：casual');
    expect(fast).not.toContain('MULTI-BEAT EXCEPTION');
    expect(FAST_MAX_TOKENS).toBeLessThan(DEEP_LANE.maxTokensCap);
  });
});

describe('J-212 latency trims', () => {
  const origEnv = process.env.NEXT_PUBLIC_AMOJI_API;

  afterEach(() => {
    if (origEnv === undefined) delete process.env.NEXT_PUBLIC_AMOJI_API;
    else process.env.NEXT_PUBLIC_AMOJI_API = origEnv;
    try { sessionStorage.removeItem('amoji.noApiRoute'); } catch { /* ignore */ }
  });

  it('skips the dead /api/chat probe when no production API is configured', () => {
    delete process.env.NEXT_PUBLIC_AMOJI_API;
    try { sessionStorage.removeItem('amoji.noApiRoute'); } catch { /* ignore */ }
    expect(shouldSkipServerProbe()).toBe(true);
  });

  it('still probes once per session when a real production API is configured', () => {
    process.env.NEXT_PUBLIC_AMOJI_API = 'https://api.example.test';
    try { sessionStorage.removeItem('amoji.noApiRoute'); } catch { /* ignore */ }
    try {
      expect(shouldSkipServerProbe()).toBe(false);
      markNoApiRoute();
      expect(shouldSkipServerProbe()).toBe(true);
    } finally {
      try { sessionStorage.removeItem('amoji.noApiRoute'); } catch { /* ignore */ }
    }
  });

  it('plain chat has no live-context work and skips fetching live tools', async () => {
    const plan = planTools('hello, how was your day?', '');
    expect(planNeedsLiveContext(plan)).toBe(false);
    expect(planNeedsLiveContext(planTools("what's the weather here?", ''))).toBe(true);
    const fetchSpy = vi.fn(async () => { throw new Error('must not fetch'); });
    vi.stubGlobal('fetch', fetchSpy);
    const live = await clientLiveContext('hello, how was your day?', 'en');
    expect(live.prompt).toBe('');
    expect(live.spoken).toBe('');
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('J-212 dual-lane clientChat wiring', () => {
  let restoreLs: (() => void) | null = null;

  beforeEach(() => {
    restoreLs = swapLs({ 'amoji.brain.provider': 'zai', 'amoji.brain.key.zai': 'sk-test' });
    resetBrainDead();
    resetRacerCooldowns();
  });

  afterEach(() => {
    restoreLs?.();
    restoreLs = null;
    vi.unstubAllGlobals();
    resetBrainDead();
    resetRacerCooldowns();
  });

  it('FAST answers simple chat with the lean prompt and never starts DEEP', async () => {
    const calls: Array<{ system: string; maxTokens: number }> = [];
    const partials: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: { body?: unknown }) => {
      const url = String(input);
      if (!url.startsWith('https://api.z.ai/')) throw new Error(`unexpected url ${url}`);
      const parsed = JSON.parse(String(init?.body ?? '{}')) as { max_tokens?: number };
      calls.push({ system: systemOf(init), maxTokens: parsed.max_tokens ?? 0 });
      return jsonRes('Hey, good to see you today.');
    }));
    const r = await clientChat([{ role: 'user', content: 'hi there' }], {
      language: 'en',
      onPartial: (p) => partials.push(p),
    });
    expect(r.reply).toContain('good to see you');
    expect(calls).toHaveLength(1);
    expect(calls[0]!.system).toContain('fast lane');
    expect(calls[0]!.system).not.toContain('Non-negotiable reply rules');
    expect(calls[0]!.maxTokens).toBeLessThanOrEqual(FAST_LANE.maxTokensCap);
    expect(partials.length).toBeGreaterThan(0);
    expect(partials.join(' ')).toContain('good to see you');
  });

  it('FAST wins a complex ask and DEEP (late) can never replace the voiced reply', async () => {
    const calls: string[] = [];
    const partials: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: { body?: unknown; signal?: AbortSignal | null }) => {
      const url = String(input);
      if (!url.startsWith('https://api.z.ai/')) throw new Error(`unexpected url ${url}`);
      const system = systemOf(init);
      const isFast = system.includes('fast lane');
      calls.push(isFast ? 'fast' : 'deep');
      if (isFast) return jsonRes('Here is a quick lead for the story.');
      await wait(80, init?.signal);
      return jsonRes('A long deep story that must never overwrite.');
    }));
    const r = await clientChat([{ role: 'user', content: 'Tell me a story about a brave little cat' }], {
      language: 'en',
      onPartial: (p) => partials.push(p),
    });
    expect(calls).toContain('fast');
    expect(calls).toContain('deep');
    expect(r.reply).toContain('quick lead');
    expect(partials.join(' ')).not.toContain('deep story');
  });

  it('DEEP wins a complex ask when it answers before FAST produced anything', async () => {
    const calls: string[] = [];
    const partials: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: { body?: unknown; signal?: AbortSignal | null }) => {
      const url = String(input);
      if (!url.startsWith('https://api.z.ai/')) throw new Error(`unexpected url ${url}`);
      const system = systemOf(init);
      const isFast = system.includes('fast lane');
      calls.push(isFast ? 'fast' : 'deep');
      if (isFast) {
        await wait(120, init?.signal);
        return jsonRes('Fast shallow answer.');
      }
      await wait(10, init?.signal);
      return jsonRes('Once there was a brave little cat who crossed the garden. She found a warm sunny spot and purred.');
    }));
    const r = await clientChat([{ role: 'user', content: 'Tell me a story about a brave little cat' }], {
      language: 'en',
      onPartial: (p) => partials.push(p),
    });
    expect(calls).toContain('fast');
    expect(calls).toContain('deep');
    expect(r.reply).toContain('brave little cat');
    expect(partials.join(' ')).not.toContain('Fast shallow');
    expect(partials.join(' ')).toContain('brave little cat');
  });

  it('FAST failure falls back to DEEP with the full prompt (hedge wakes immediately)', async () => {
    const calls: Array<{ system: string; url: string; maxTokens: number }> = [];
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: { body?: unknown }) => {
      const url = String(input);
      const parsed = JSON.parse(String(init?.body ?? '{}')) as { max_tokens?: number };
      const system = systemOf(init);
      calls.push({ system, url, maxTokens: parsed.max_tokens ?? 0 });
      if (url.startsWith('https://api.z.ai/')) throw new Error('zai 500');
      return jsonRes('Here is the full answer from the deep lane.');
    }));
    const r = await clientChat([{ role: 'user', content: 'hi there' }], { language: 'en' });
    expect(r.reply).toContain('full answer');
    const deepCall = calls.find((c) => c.system.includes('Non-negotiable reply rules'));
    expect(deepCall).toBeDefined();
    expect(deepCall!.url.startsWith('https://api.z.ai/')).toBe(false);
    expect(calls.some((c) => c.system.includes('fast lane'))).toBe(true);
  });

  it('keyless FAST failure falls back to DEEP instead of failing the turn', async () => {
    restoreLs?.();
    restoreLs = swapLs({});
    resetBrainDead();
    resetRacerCooldowns();
    const calls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: { body?: unknown }) => {
      const url = String(input);
      if (url.endsWith('/models') || url.includes('health')) throw new Error('warm');
      const system = systemOf(init);
      const isFast = system.includes('fast lane');
      calls.push(isFast ? 'fast' : 'deep');
      if (isFast) throw new Error('free lane fast failure');
      return jsonRes('Deep lane answered after the fast lane failed.');
    }));
    const r = await clientChat([{ role: 'user', content: 'Tell me a story about a brave little cat' }], {
      language: 'en',
    });
    expect(calls).toContain('fast');
    expect(calls).toContain('deep');
    expect(r.reply).toContain('Deep lane answered');
  });
});
