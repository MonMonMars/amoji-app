// J-089 (2026-12-10) — the free lane now carries our own Worker proxy and a
// genuinely independent keyless host (llm7.io), without starving the lanes
// that already answered in production.
//
// Owner-approved change: a rate-limited upstream must be retried/rotated
// server-side instead of costing a dead turn, and broadening the race is the
// fix for the measured 0.5 s ↔ 7.9 s free-queue variance. These tests pin the
// wiring: the proxy is public and keyless, llm7 is keyless and capped to one
// model per turn, one slot per host is launched, and first-token-wins still
// holds while every other lane is still tried.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FREE_RACERS, LLM7_MODELS, LLM7_ORIGIN, LLM_PROXY_URL, RACERS_PER_TURN,
  eligibleRacers, markRacerSent, racerCoolingDown, racerKey, raceFreeLanes,
  resetRacerCooldowns, selectRacers,
} from '../lib/client-chat';
import type { ChatMessage } from '../lib/llm';

const userMsg: ChatMessage[] = [{ role: 'user', content: '今日返工好攰呀' }];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function sse(text: string): Response {
  const chunk = JSON.stringify({ choices: [{ index: 0, delta: { content: text } }] });
  return new Response(`data: ${chunk}\n\ndata: [DONE]\n\n`, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

const bodyOf = (spec: (typeof FREE_RACERS)[number]) => {
  const req = spec.buildRequest({ system: 's', messages: userMsg, maxTokens: 100 });
  if (req.transport !== 'http') throw new Error('expected http');
  return req;
};

describe('the Worker proxy is wired as its own racer', () => {
  it('races a public, keyless URL on our own domain', () => {
    const proxy = FREE_RACERS.filter((r) => r.id === 'amoji-proxy');
    expect(proxy).toHaveLength(1);
    expect(LLM_PROXY_URL).toBe('https://amoji-cast-cdn.monmonmars.workers.dev/llm/chat/completions');
    const req = bodyOf(proxy[0]!);
    expect(req.url).toBe(LLM_PROXY_URL);
    expect(req.body).toMatchObject({ stream: true });
    expect(Object.keys(req.headers).map((h) => h.toLowerCase())).not.toContain('authorization');
    // no per-IP budget of its own: the Worker rotates upstreams server-side
    expect(proxy[0]!.cooldownMs).toBe(0);
  });

  it('gives every racer a unique host::model budget key', () => {
    const keys = FREE_RACERS.map(racerKey);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('llm7.io is a keyless independent lane with a real budget', () => {
  it('has one racer per free model, no Authorization header', () => {
    const llm7 = FREE_RACERS.filter((r) => r.host === 'llm7');
    expect(llm7.map((r) => r.model)).toEqual([...LLM7_MODELS]);
    for (const spec of llm7) {
      const req = bodyOf(spec);
      expect(req.url).toBe(`${LLM7_ORIGIN}/v1/chat/completions`);
      expect(Object.keys(req.headers).map((h) => h.toLowerCase())).not.toContain('authorization');
      expect(spec.cooldownMs).toBeGreaterThan(0);
      expect(spec.maxSends).toBe(1);
    }
  });

  it('races at most ONE llm7 model per turn, even when both are fresh', () => {
    const picked = selectRacers(1_000_000).filter((r) => r.host === 'llm7');
    expect(picked).toHaveLength(1);
  });

  it('moves to the sibling model when the first is cooling', () => {
    const t0 = 1_000_000;
    markRacerSent('llm7', t0);
    const picked = selectRacers({ at: t0 + 1_000 });
    const llm7 = picked.filter((r) => r.host === 'llm7');
    expect(llm7).toHaveLength(1);
    expect(llm7[0]!.model).toBe('gpt-oss:20b');
  });
});

describe('one slot per host keeps the old lanes in the round', () => {
  beforeEach(() => resetRacerCooldowns());
  afterEach(() => { vi.unstubAllGlobals(); resetRacerCooldowns(); });

  it('launches Puter, the proxy, llm7, Pollinations and one OVH model', () => {
    expect(RACERS_PER_TURN).toBe(5);
    const picked = selectRacers(2_000_000);
    expect(picked).toHaveLength(RACERS_PER_TURN);
    const hosts = picked.map((r) => r.host);
    expect(hosts.filter((h) => h === 'puter')).toHaveLength(1);
    expect(hosts.filter((h) => h === 'amoji-proxy')).toHaveLength(1);
    expect(hosts.filter((h) => h === 'llm7')).toHaveLength(1);
    expect(hosts.filter((h) => h === 'pollinations')).toHaveLength(1);
    expect(hosts.filter((h) => h === 'ovhcloud')).toHaveLength(1);
  });

  it('the proxy can win the race while every other HTTP lane is still tried', async () => {
    vi.stubGlobal('window', undefined);
    const calls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: unknown) => {
      const url = String(input);
      calls.push(url);
      if (url === LLM_PROXY_URL) return sse('代理答到。');
      await wait(40);
      return sse('慢線。');
    }));

    const text = await raceFreeLanes('s', userMsg, undefined, 64);
    expect(text).toBe('代理答到。');
    // first-token-wins must not mean "only one lane is tried"
    expect(calls.some((u) => u.startsWith(LLM_PROXY_URL))).toBe(true);
    expect(calls.some((u) => u.startsWith('https://text.pollinations.ai'))).toBe(true);
    expect(calls.some((u) => u.startsWith('https://oai.endpoints.kepler.ai.cloud.ovh.net'))).toBe(true);
    expect(calls.some((u) => u.startsWith(LLM7_ORIGIN))).toBe(true);
  });

  it('a proxy 502 still leaves the direct lanes to answer', async () => {
    vi.stubGlobal('window', undefined);
    vi.stubGlobal('fetch', vi.fn(async (input: unknown) => {
      const url = String(input);
      if (url === LLM_PROXY_URL) return new Response('{"error":"all free upstreams failed"}', { status: 502 });
      if (url.startsWith('https://text.pollinations.ai')) return sse('直接線路答到。');
      await wait(200);
      return new Response('{}', { status: 429 });
    }));

    const text = await raceFreeLanes('s', userMsg, undefined, 64);
    expect(text).toBe('直接線路答到。');
  });

  it('eligibleRacers still lists every budget slot, not just the per-turn cap', () => {
    expect(eligibleRacers(3_000_000).length).toBe(FREE_RACERS.length);
    expect(FREE_RACERS.length).toBeGreaterThan(RACERS_PER_TURN);
  });

  it('an exhausted llm7 model cools only itself', () => {
    const t0 = 4_000_000;
    const gemma = FREE_RACERS.find((r) => r.host === 'llm7' && r.model === 'gemma4:31b')!;
    const gptoss = FREE_RACERS.find((r) => r.host === 'llm7' && r.model === 'gpt-oss:20b')!;
    markRacerSent(gemma.id, t0, true);
    expect(racerCoolingDown(gemma, t0 + 1_000)).toBe(true);
    expect(racerCoolingDown(gptoss, t0 + 1_000)).toBe(false);
  });
});
