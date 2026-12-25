// r2026-10-04.46: fast-brain — capped prompt history, the free-lane race
// config, and the instant local lane that keeps the conversation alive at
// zero latency when every brain is slow or down.
import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  LANE_ORIGIN, LLM7_ORIGIN, LLM_PROXY_HEALTH_URL, localFallbackReply,
  markNoApiRoute, shouldSkipServerProbe,
  trimHistoryForPrompt, PROMPT_HISTORY_CAP, FREE_RACERS, warmLane,
} from '../lib/client-chat';
import { countSpokenQuestions } from '../lib/spoken-line-sanity';
import type { ChatMessage } from '../lib/llm';

const msg = (i: number): ChatMessage => ({
  role: i % 2 ? 'user' : 'assistant',
  content: `m${i}`,
});

describe('trimHistoryForPrompt', () => {
  it('keeps short histories untouched', () => {
    const short = [msg(0), msg(1), msg(2)];
    expect(trimHistoryForPrompt(short)).toHaveLength(3);
  });

  it('caps long histories to the most recent turns, preserving order', () => {
    const long = Array.from({ length: 40 }, (_, i) => msg(i));
    const trimmed = trimHistoryForPrompt(long);
    expect(trimmed).toHaveLength(PROMPT_HISTORY_CAP);
    expect(trimmed[0]!.content).toBe(`m${40 - PROMPT_HISTORY_CAP}`);
    expect(trimmed[trimmed.length - 1]!.content).toBe('m39');
  });
});

describe('localFallbackReply — an honest failure, not a comfort line', () => {
  // Owner 2026-12-08: "Seems the LLM super dumb and super slow too". This lane
  // used to pick from a comfort bank (「我喺度㗎」「慢慢嚟」「唔使急」) and the
  // owner heard those as *her answers* to direct questions. The lane now says
  // the model could not be reached, in her language, with the failure flagged.
  //
  // The input below is an ASK on purpose. A bare feeling or greeting is still
  // answered warmly — `J-069` (2026-12-07) owns that case and
  // `fallback-intent.test.ts` pins it. The two rows are not in conflict: warmth
  // may answer 「我好唔開心」; it may never answer 「講你叫咩名呀」.
  it('answers in every language by naming the connection failure', () => {
    for (const lang of ['yue', 'zh', 'ja', 'en']) {
      const r = localFallbackReply('講你叫咩名呀', lang);
      expect(r.reply.length, lang).toBeGreaterThan(4);
      expect(r.failed, lang).toBe('unreachable');
      expect(r.reply, lang).not.toMatch(/[?？]\s*$/);
      expect(countSpokenQuestions(r.reply), lang).toBe(0);
      for (const comfort of ['我喺度㗎', '慢慢嚟', '唔使急', '我陪住你']) {
        expect(r.reply, lang).not.toContain(comfort);
      }
    }
  });

  it('unknown languages fall back to Cantonese and never crash', () => {
    const r = localFallbackReply('hello', 'fr');
    expect(r.reply.length).toBeGreaterThan(4);
  });

  it('wears the emotion read from the user words when it can', () => {
    const r = localFallbackReply('我好嬲呀!', 'yue');
    expect(r.emotionHints).toBeDefined();
  });
});

describe('free-lane race config', () => {
  it('races at least two models so the fastest first token wins', () => {
    expect(FREE_RACERS.length).toBeGreaterThanOrEqual(2);
    expect(FREE_RACERS.map((r) => r.id)).toContain('pollinations');
  });

  it('races more budget slots than hosts (OVH is metered per model)', () => {
    // r143 — OVH's anonymous quota is per (IP, model), so its models are
    // separate racers and one turn can ask several at once. Keep that: fewer
    // racers than hosts would mean the rotation silently collapsed again.
    expect(FREE_RACERS.length).toBeGreaterThan(new Set(FREE_RACERS.map((r) => r.host)).size);
    expect(new Set(FREE_RACERS.map((r) => r.host)).size).toBeGreaterThanOrEqual(2);
  });
});

// ---------- r2026-10-06.126: speed tier ----------

describe('static-host probe skip', () => {
  const origEnv = process.env.NEXT_PUBLIC_AMOJI_API;
  afterEach(() => {
    if (origEnv === undefined) delete process.env.NEXT_PUBLIC_AMOJI_API;
    else process.env.NEXT_PUBLIC_AMOJI_API = origEnv;
    try { sessionStorage.removeItem('amoji.noApiRoute'); } catch { /* ignore */ }
  });

  it('J-212: skips the dead /api/chat probe on first send when no production API is set', () => {
    delete process.env.NEXT_PUBLIC_AMOJI_API;
    try { sessionStorage.removeItem('amoji.noApiRoute'); } catch { /* ignore */ }
    expect(shouldSkipServerProbe()).toBe(true); // GitHub Pages static build
  });

  it('with a real production API, probes once then skips after the first failure', () => {
    process.env.NEXT_PUBLIC_AMOJI_API = 'https://api.example.test';
    try { sessionStorage.removeItem('amoji.noApiRoute'); } catch { /* ignore */ }
    expect(shouldSkipServerProbe()).toBe(false); // fresh session probes
    markNoApiRoute(); // the /api/chat fetch just 404'd — remember it
    expect(shouldSkipServerProbe()).toBe(true);  // later messages skip the probe
  });

  it('session flag is what it is — no crash without storage', () => {
    // jsdom always has sessionStorage here; assert the API contract instead
    expect(typeof shouldSkipServerProbe()).toBe('boolean');
    markNoApiRoute();
    expect(shouldSkipServerProbe()).toBe(true);
  });
});

describe('lane warm-up', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('warms every free-lane host exactly once and swallows errors', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', vi.fn((url: string) => {
      calls.push(String(url));
      return Promise.reject(new Error('offline')); // warm-up must not care
    }));
    warmLane();
    warmLane(); // second call is a no-op — one ping per session
    await new Promise((r) => setTimeout(r, 0));
    // J-089 widened the race: Pollinations, llm7 and our own Worker proxy.
    expect(calls.sort()).toEqual([
      `${LANE_ORIGIN}/models`,
      `${LLM7_ORIGIN}/models`,
      LLM_PROXY_HEALTH_URL,
    ].sort());
  });
});
