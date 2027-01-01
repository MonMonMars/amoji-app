// J-235 — three-role LLM reply pipeline.
//
// Owner request (Pixel / Designer, 2026-12-31 ~19:25 HKT), verbatim:
//   "make the reply faster using few LLM , one for long analysis final answer,
//    one for fast tempory response, one for mid reply."
//
// These tests pin:
//   · role selection (FAST temporary + MID reply, DEEP added for complex asks);
//   · default models use only existing repo racers (Pollinations openai-fast,
//     OVH Mistral-Small-3.2-24B, OVH Qwen2.5-VL-72B) and are configurable;
//   · fast-first ordering: FAST interim is emitted early, MID upgrades it,
//     DEEP final replaces/continues without duplicate captions/speech;
//   · failure/timeout fallback: fast/mid/deep failure degrades to the next
//     usable role/final and never blocks the final answer;
//   · ChatPanel wiring: one locked voice pin, interim cut cleanly before the
//     final answer, single history row replacement, interruption cancels all
//     in-flight role requests, and the waiting phase stays LLM-free (J-233).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clientChat, resetRacerCooldowns } from '../lib/client-chat';
import { resetBrainDead } from '../lib/brain';
import {
  chooseReplyRoles,
  createRoleArbiterState,
  normalizeRoleReply,
  orderRoleModelCandidates,
  parseRoleModelSpec,
  resolveRoleModels,
  roleArbiterAccept,
  roleArbiterFail,
  roleReplyDuplicate,
  shouldVoiceRoleStage,
  ROLE_DEEP,
  ROLE_FAST,
  ROLE_MID,
  ROLE_MODEL_DEFAULTS,
  ROLE_TURN_BUDGET_MS,
  type ReplyRoleId,
  type ReplyRoleStage,
} from '../lib/reply-roles';
import { buildFastChatSystemPrompt, buildMidChatSystemPrompt } from '../lib/llm';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const panelSrc = read('components/ChatPanel.tsx');
const waitingLlmSrc = read('lib/waiting-llm.ts');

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
const bodyOf = (init?: { body?: unknown }): { model?: string; max_tokens?: number } => {
  try { return JSON.parse(String(init?.body ?? '{}')) as { model?: string; max_tokens?: number }; } catch { return {}; }
};

const isFastSystem = (s: string) => s.includes('Reply rules (fast lane)');
const isMidSystem = (s: string) => s.includes('Reply rules (mid reply)');
const isDeepSystem = (s: string) => s.includes('Non-negotiable reply rules');

const COMPLEX_ASK = 'Explain how photosynthesis works step by step';
const SIMPLE_ASK = 'hi there';

describe('J-235 role policy — pure helpers', () => {
  it('FAST is temporary/lean/cheapest, MID sits between, DEEP is the long final', () => {
    const simple = chooseReplyRoles(SIMPLE_ASK);
    expect(simple.deepPlanned).toBe(false);
    expect(simple.launch).toEqual(['fast', 'mid']);
    expect(simple.fast.kind).toBe('temporary');
    expect(simple.mid.kind).toBe('mid');
    expect(simple.deep.kind).toBe('final');
    expect(simple.fast.promptStyle).toBe('lean');
    expect(simple.mid.promptStyle).toBe('mid');
    expect(simple.deep.promptStyle).toBe('rich');
    expect(simple.fast.historyCap).toBeLessThan(simple.mid.historyCap);
    expect(simple.mid.historyCap).toBeLessThan(simple.deep.historyCap);
    expect(simple.fast.maxTokensCap).toBeLessThan(simple.mid.maxTokensCap);
    expect(simple.mid.maxTokensCap).toBeLessThan(simple.deep.maxTokensCap);
    expect(simple.fast.budgetMs).toBeLessThan(simple.mid.budgetMs);
    expect(simple.mid.budgetMs).toBeLessThan(simple.deep.budgetMs);
  });

  it('adds DEEP long-analysis only for complex asks (story/science/recipe/how-to)', () => {
    for (const ask of [
      COMPLEX_ASK,
      'Tell me a story about a brave little cat',
      'How do I fix my phone that keeps restarting?',
      '點解天空係藍色？詳細解釋一下',
      'Give me a detailed recipe for tomato soup',
    ]) {
      const plan = chooseReplyRoles(ask);
      expect(plan.deepPlanned, ask).toBe(true);
      expect(plan.launch, ask).toEqual(['fast', 'mid', 'deep']);
      expect(plan.deepReason, ask).toBeTruthy();
    }
    expect(chooseReplyRoles(SIMPLE_ASK).deepPlanned).toBe(false);
    expect(chooseReplyRoles('同我講個小秘密').deepPlanned).toBe(false);
  });

  it('defaults map to existing repo racer models and stay distinct', () => {
    expect(ROLE_MODEL_DEFAULTS.fast).toEqual({ host: 'pollinations', model: 'openai-fast' });
    expect(ROLE_MODEL_DEFAULTS.mid).toEqual({ host: 'ovhcloud', model: 'Mistral-Small-3.2-24B-Instruct-2506' });
    expect(ROLE_MODEL_DEFAULTS.deep).toEqual({ host: 'ovhcloud', model: 'Qwen2.5-VL-72B-Instruct' });
    const keys = new Set(Object.values(ROLE_MODEL_DEFAULTS).map((m) => `${m.host}::${m.model}`));
    expect(keys.size).toBe(3);
    // Candidate lists include only specs that exist in client-chat FREE_RACERS.
    const chatSrc = read('lib/client-chat.ts');
    for (const role of ['fast', 'mid', 'deep'] as ReplyRoleId[]) {
      for (const ref of orderRoleModelCandidates(role, ROLE_MODEL_DEFAULTS)) {
        expect(chatSrc, `${role} ${ref.host}::${ref.model}`).toContain(`'${ref.model}'`);
      }
    }
  });

  it('role models are configurable by env/localStorage overrides and fall back to defaults', () => {
    const parsed = parseRoleModelSpec('ovhcloud::Qwen2.5-VL-72B-Instruct');
    expect(parsed).toEqual({ host: 'ovhcloud', model: 'Qwen2.5-VL-72B-Instruct' });
    expect(parseRoleModelSpec('openai-fast')).toEqual({ host: '', model: 'openai-fast' });
    expect(parseRoleModelSpec('')).toBeNull();

    const models = resolveRoleModels(
      { AMOJI_FAST_MODEL: 'llm7::gpt-oss:20b', AMOJI_DEEP_MODEL: 'ovhcloud::Meta-Llama-3_3-70B-Instruct' },
      { getItem: (k) => (k === 'amoji.role.model.mid' ? 'ovhcloud::Qwen2.5-VL-72B-Instruct' : null) },
    );
    expect(models.fast).toEqual({ host: 'llm7', model: 'gpt-oss:20b' });
    expect(models.mid).toEqual({ host: 'ovhcloud', model: 'Qwen2.5-VL-72B-Instruct' });
    expect(models.deep).toEqual({ host: 'ovhcloud', model: 'Meta-Llama-3_3-70B-Instruct' });

    const defaults = resolveRoleModels({}, null);
    expect(defaults).toEqual(ROLE_MODEL_DEFAULTS);

    // Next.js only exposes NEXT_PUBLIC_* env vars to the browser.
    const prefixed = resolveRoleModels(
      { NEXT_PUBLIC_AMOJI_FAST_MODEL: 'ovhcloud::Qwen2.5-VL-72B-Instruct' },
      null,
    );
    expect(prefixed.fast).toEqual({ host: 'ovhcloud', model: 'Qwen2.5-VL-72B-Instruct' });
    expect(prefixed.mid).toEqual(ROLE_MODEL_DEFAULTS.mid);
  });

  it('FAST/MID prompts are distinct and keep the same voice guardrails', () => {
    const fast = buildFastChatSystemPrompt({ language: 'yue', persona: 'Saori' });
    const mid = buildMidChatSystemPrompt({ language: 'yue', persona: 'Saori' });
    expect(fast).not.toContain('Reply rules (mid reply)');
    expect(mid).toContain('Reply rules (mid reply)');
    expect(mid).not.toContain('Reply rules (fast lane)');
    expect(mid).not.toContain('Non-negotiable reply rules');
    expect(fast).toContain('Persona: Saori');
    expect(mid).toContain('Persona: Saori');
    expect(mid).toContain('[emotion:');
    expect(mid.length).toBeGreaterThan(fast.length);
  });
});

describe('J-235 role arbiter — fast-first, upgrade, final replace, fallback', () => {
  const complex = chooseReplyRoles(COMPLEX_ASK);
  const simple = chooseReplyRoles(SIMPLE_ASK);

  it('complex turn: FAST interim → MID interim update → DEEP final', () => {
    let state = createRoleArbiterState();
    let tr = roleArbiterAccept(complex, state, 'fast', 'Plants make food from sunlight.');
    state = tr.state;
    expect(tr.emission).toMatchObject({ kind: 'interim', role: 'fast', duplicate: false });

    tr = roleArbiterAccept(complex, state, 'mid', 'Plants turn sunlight and carbon dioxide into sugar.');
    state = tr.state;
    expect(tr.emission).toMatchObject({ kind: 'interim', role: 'mid', duplicate: false });

    tr = roleArbiterAccept(complex, state, 'deep', 'Photosynthesis has light reactions and the Calvin cycle.');
    state = tr.state;
    expect(tr.emission).toMatchObject({ kind: 'final', role: 'deep', duplicate: false });
    expect(tr.final).toBe(true);
    expect(tr.done).toBe(true);
  });

  it('ordinary turn: FAST temporary interim → MID final answer', () => {
    let state = createRoleArbiterState();
    let tr = roleArbiterAccept(simple, state, 'fast', 'Good to see you.');
    state = tr.state;
    expect(tr.emission).toMatchObject({ kind: 'interim', role: 'fast' });
    expect(tr.final).toBe(false);

    tr = roleArbiterAccept(simple, state, 'mid', 'Good to see you today, hope your day is going well.');
    expect(tr.emission).toMatchObject({ kind: 'final', role: 'mid', duplicate: false });
    expect(tr.final).toBe(true);
  });

  it('a lower role never overwrites a higher interim and duplicate text is not re-emitted', () => {
    let state = createRoleArbiterState();
    let tr = roleArbiterAccept(complex, state, 'mid', 'Plants convert light into chemical energy.');
    state = tr.state;
    expect(tr.emission?.kind).toBe('interim');

    // Late FAST after MID: recorded as usable fallback but never voiced over MID.
    tr = roleArbiterAccept(complex, state, 'fast', 'Plants make food from sunlight.');
    state = tr.state;
    expect(tr.emission).toBeNull();

    // Identical MID upgrade text: no duplicate caption/speech.
    const dupMsg = chooseReplyRoles(COMPLEX_ASK);
    let dupState = createRoleArbiterState();
    let first = roleArbiterAccept(dupMsg, dupState, 'fast', 'Plants make food from sunlight.');
    dupState = first.state;
    const second = roleArbiterAccept(dupMsg, dupState, 'mid', 'Plants make food from sunlight!');
    expect(second.emission).toBeNull();
    expect(second.state.usable.mid).toContain('Plants make food');
  });

  it('duplicate detection ignores emotion tag, punctuation, case and spacing', () => {
    expect(roleReplyDuplicate('Hello there!', 'hello   there')).toBe(true);
    expect(roleReplyDuplicate('Hello [emotion:{"joy":0.5}]', 'Hello')).toBe(true);
    expect(roleReplyDuplicate('Hello there', 'Hello there friend')).toBe(false);
    expect(normalizeRoleReply('  Hi!! ')).toBe('hi');
    expect(shouldVoiceRoleStage('Hello there', 'Hello there')).toBe(false);
    expect(shouldVoiceRoleStage('Hello there', 'A different answer')).toBe(true);
  });

  it('MID failure degrades to MID-less final fallback (FAST) instead of blocking', () => {
    const plan = chooseReplyRoles(SIMPLE_ASK);
    let state = createRoleArbiterState();
    let tr = roleArbiterAccept(plan, state, 'fast', 'A quick temporary answer.');
    state = tr.state;
    tr = roleArbiterFail(plan, state, 'mid');
    expect(tr.final).toBe(true);
    expect(tr.emission).toMatchObject({ kind: 'final', role: 'fast', duplicate: true });
  });

  it('DEEP failure degrades to the MID interim as final; MID then FAST if needed', () => {
    const plan = chooseReplyRoles(COMPLEX_ASK);
    let state = createRoleArbiterState();
    let tr = roleArbiterAccept(plan, state, 'fast', 'Quick fast answer.');
    state = tr.state;
    tr = roleArbiterAccept(plan, state, 'mid', 'A solid mid answer.');
    state = tr.state;
    tr = roleArbiterFail(plan, state, 'deep');
    expect(tr.final).toBe(true);
    expect(tr.emission).toMatchObject({ kind: 'final', role: 'mid', duplicate: true });

    // No MID usable: DEEP fails -> FAST interim becomes the final.
    let s2 = createRoleArbiterState();
    let t2 = roleArbiterAccept(plan, s2, 'fast', 'Only fast answered.');
    s2 = t2.state;
    t2 = roleArbiterFail(plan, s2, 'deep');
    expect(t2.emission).toMatchObject({ kind: 'final', role: 'fast', reply: 'Only fast answered.' });
  });

  it('timeout of fast/mid is bounded and degrades to the next role or final without blocking', () => {
    expect(ROLE_TURN_BUDGET_MS).toBeGreaterThanOrEqual(ROLE_DEEP.budgetMs);
    const plan = chooseReplyRoles(COMPLEX_ASK);
    // FAST and MID time out while DEEP is still running -> DEEP final lands.
    let state = createRoleArbiterState();
    let tr = roleArbiterFail(plan, state, 'fast');
    expect(tr.final).toBe(false);
    state = tr.state;
    tr = roleArbiterFail(plan, state, 'mid');
    expect(tr.final).toBe(false);
    expect(tr.done).toBe(false);
    state = tr.state;
    tr = roleArbiterAccept(plan, state, 'deep', 'The deep model completed the full analysis.');
    expect(tr.final).toBe(true);
    expect(tr.emission).toMatchObject({ kind: 'final', role: 'deep' });

    // FAST times out, MID answers midway, DEEP then times out -> MID becomes final.
    let s2 = roleArbiterAccept(plan, createRoleArbiterState(), 'mid', 'The mid model gave a useful complete answer.');
    s2 = roleArbiterFail(plan, s2.state, 'fast');
    const deepTimeout = roleArbiterFail(plan, s2.state, 'deep');
    expect(deepTimeout.final).toBe(true);
    expect(deepTimeout.emission).toMatchObject({ kind: 'final', role: 'mid' });
  });

  it('all roles failing marks the pipeline done with no emission', () => {
    const plan = chooseReplyRoles(SIMPLE_ASK);
    let state = createRoleArbiterState();
    let tr = roleArbiterFail(plan, state, 'fast');
    state = tr.state;
    expect(tr.done).toBe(false);
    tr = roleArbiterFail(plan, state, 'mid');
    expect(tr.done).toBe(true);
    expect(tr.emission).toBeNull();
    expect(tr.final).toBe(false); // final stays false on total failure; done signals exhaustion
  });
});

describe('J-235 clientChat three-role wiring', () => {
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

  it('complex ask: starts FAST + MID + DEEP, emits fast first, mid update, deep final', async () => {
    const calls: Array<{ role: ReplyRoleId; system: string; maxTokens: number }> = [];
    const events: Array<{ role: ReplyRoleId; final: boolean; reply: string }> = [];
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: { body?: unknown; signal?: AbortSignal | null }) => {
      const url = String(input);
      if (!url.startsWith('https://api.z.ai/')) throw new Error(`unexpected url ${url}`);
      const system = systemOf(init);
      const role: ReplyRoleId = isFastSystem(system) ? 'fast' : isMidSystem(system) ? 'mid' : 'deep';
      const parsed = bodyOf(init);
      calls.push({ role, system, maxTokens: parsed.max_tokens ?? 0 });
      if (role === 'fast') {
        await wait(5, init?.signal);
        return jsonRes('Plants make food from sunlight.');
      }
      if (role === 'mid') {
        await wait(25, init?.signal);
        return jsonRes('Plants turn sunlight, water and carbon dioxide into sugar and oxygen.');
      }
      await wait(55, init?.signal);
      return jsonRes('Photosynthesis has two main stages: the light reactions capture sunlight to make energy, and the Calvin cycle builds sugar from carbon dioxide.');
    }));
    const r = await clientChat([{ role: 'user', content: COMPLEX_ASK }], {
      language: 'en',
      rolePipeline: true,
      onRoleReply: (stage: ReplyRoleStage) => events.push({ role: stage.role, final: stage.final, reply: stage.reply }),
    });

    expect(calls.map((c) => c.role).sort()).toEqual(['deep', 'fast', 'mid']);
    expect(calls.find((c) => c.role === 'fast')!.system).toContain('Reply rules (fast lane)');
    expect(calls.find((c) => c.role === 'mid')!.system).toContain('Reply rules (mid reply)');
    expect(calls.find((c) => c.role === 'deep')!.system).toContain('Non-negotiable reply rules');
    expect(calls.find((c) => c.role === 'fast')!.maxTokens).toBeLessThanOrEqual(ROLE_FAST.maxTokensCap);
    expect(calls.find((c) => c.role === 'mid')!.maxTokens).toBeLessThanOrEqual(ROLE_MID.maxTokensCap);
    expect(calls.find((c) => c.role === 'deep')!.maxTokens).toBeLessThanOrEqual(ROLE_DEEP.maxTokensCap);
    expect(calls.find((c) => c.role === 'deep')!.maxTokens).toBeGreaterThan(calls.find((c) => c.role === 'mid')!.maxTokens);

    expect(events.map((e) => `${e.role}:${e.final ? 'final' : 'interim'}`)).toEqual([
      'fast:interim',
      'mid:interim',
      'deep:final',
    ]);
    expect(events[0]!.reply).toContain('sunlight');
    expect(events[1]!.reply).toContain('carbon dioxide');
    expect(r.reply).toContain('Calvin cycle');
  });

  it('ordinary turn: FAST temporary reply, then MID final answer; DEEP never starts', async () => {
    const calls: ReplyRoleId[] = [];
    const events: Array<{ role: ReplyRoleId; final: boolean }> = [];
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: { body?: unknown; signal?: AbortSignal | null }) => {
      const url = String(input);
      if (!url.startsWith('https://api.z.ai/')) throw new Error(`unexpected url ${url}`);
      const system = systemOf(init);
      const role: ReplyRoleId = isFastSystem(system) ? 'fast' : isMidSystem(system) ? 'mid' : 'deep';
      calls.push(role);
      if (role === 'fast') {
        await wait(5, init?.signal);
        return jsonRes('Good to see you.');
      }
      await wait(25, init?.signal);
      return jsonRes('Good to see you today, hope your day is going well.');
    }));
    const r = await clientChat([{ role: 'user', content: SIMPLE_ASK }], {
      language: 'en',
      rolePipeline: true,
      onRoleReply: (stage) => events.push({ role: stage.role, final: stage.final }),
    });

    expect(calls.sort()).toEqual(['fast', 'mid']);
    expect(events[0]).toEqual({ role: 'fast', final: false });
    expect(events[1]).toEqual({ role: 'mid', final: true });
    expect(r.reply).toContain('Good to see you today');
  });

  it('FAST failure/unusable reply falls back to MID without blocking the final answer', async () => {
    const calls: ReplyRoleId[] = [];
    const events: Array<{ role: ReplyRoleId; final: boolean }> = [];
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: { body?: unknown; signal?: AbortSignal | null }) => {
      const url = String(input);
      if (!url.startsWith('https://api.z.ai/')) throw new Error(`unexpected url ${url}`);
      const system = systemOf(init);
      const role: ReplyRoleId = isFastSystem(system) ? 'fast' : isMidSystem(system) ? 'mid' : 'deep';
      calls.push(role);
      if (role === 'fast') return jsonRes('he'); // rejected by replyLooksNonsense (also on correction retry)
      await wait(25, init?.signal);
      return jsonRes('The mid model answered this one directly.');
    }));
    const r = await clientChat([{ role: 'user', content: SIMPLE_ASK }], {
      language: 'en',
      rolePipeline: true,
      onRoleReply: (stage) => events.push({ role: stage.role, final: stage.final }),
    });

    expect(calls).not.toContain('deep');
    expect(calls.filter((c) => c === 'fast').length).toBeGreaterThanOrEqual(1);
    expect(r.reply).toContain('mid model answered');
    expect(r.failed).toBeUndefined();
    expect(events).toEqual([{ role: 'mid', final: true }]);
  });

  it('MID failure keeps the FAST reply as final instead of surfacing a failure line', async () => {
    const events: Array<{ role: ReplyRoleId; final: boolean }> = [];
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: { body?: unknown; signal?: AbortSignal | null }) => {
      const url = String(input);
      if (!url.startsWith('https://api.z.ai/')) throw new Error(`unexpected url ${url}`);
      const system = systemOf(init);
      if (isFastSystem(system)) {
        await wait(5, init?.signal);
        return jsonRes('A quick temporary answer that stands.');
      }
      await wait(25, init?.signal); // FAST lands first; MID then fails
      return jsonRes('he'); // mid junk
    }));
    const r = await clientChat([{ role: 'user', content: SIMPLE_ASK }], {
      language: 'en',
      rolePipeline: true,
      onRoleReply: (stage) => events.push({ role: stage.role, final: stage.final }),
    });

    expect(r.failed).toBeUndefined();
    expect(r.reply).toContain('quick temporary answer');
    expect(events[0]).toEqual({ role: 'fast', final: false });
    expect(events[events.length - 1]).toEqual({ role: 'fast', final: true });
  });

  it('DEEP failure degrades to the MID interim reply (never blocks, never loses it)', async () => {
    const events: Array<{ role: ReplyRoleId; final: boolean }> = [];
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: { body?: unknown; signal?: AbortSignal | null }) => {
      const url = String(input);
      if (!url.startsWith('https://api.z.ai/')) throw new Error(`unexpected url ${url}`);
      const system = systemOf(init);
      if (isFastSystem(system)) {
        await wait(5, init?.signal);
        return jsonRes('Plants make food from sunlight.');
      }
      if (isMidSystem(system)) {
        await wait(20, init?.signal);
        return jsonRes('Plants turn sunlight, water and carbon dioxide into sugar and oxygen.');
      }
      await wait(40, init?.signal);
      return jsonRes('he'); // deep junk on both attempts
    }));
    const r = await clientChat([{ role: 'user', content: COMPLEX_ASK }], {
      language: 'en',
      rolePipeline: true,
      onRoleReply: (stage) => events.push({ role: stage.role, final: stage.final }),
    });

    expect(r.failed).toBeUndefined();
    expect(r.reply).toContain('carbon dioxide');
    expect(events[0]).toEqual({ role: 'fast', final: false });
    expect(events[1]).toEqual({ role: 'mid', final: false });
    expect(events[events.length - 1]).toEqual({ role: 'mid', final: true });
  });

  it('DEEP answering before MID settles wins; late FAST/MID never emit after the final', async () => {
    const events: Array<{ role: ReplyRoleId; final: boolean }> = [];
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: { body?: unknown; signal?: AbortSignal | null }) => {
      const url = String(input);
      if (!url.startsWith('https://api.z.ai/')) throw new Error(`unexpected url ${url}`);
      const system = systemOf(init);
      if (isDeepSystem(system)) {
        await wait(5, init?.signal);
        return jsonRes('The deep model finished first with the complete explanation.');
      }
      await wait(90, init?.signal);
      return jsonRes('A slower interim answer that must not overwrite.');
    }));
    const r = await clientChat([{ role: 'user', content: COMPLEX_ASK }], {
      language: 'en',
      rolePipeline: true,
      onRoleReply: (stage) => events.push({ role: stage.role, final: stage.final }),
    });
    await wait(110);

    expect(r.reply).toContain('deep model finished first');
    expect(events).toEqual([{ role: 'deep', final: true }]);
  });

  it('keyless defaults route FAST→Pollinations openai-fast, MID→OVH Mistral, DEEP→OVH Qwen', async () => {
    restoreLs?.();
    restoreLs = swapLs({});
    resetBrainDead();
    resetRacerCooldowns();
    const seen: Array<{ url: string; model: string; system: string }> = [];
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: { body?: unknown; signal?: AbortSignal | null }) => {
      const url = String(input);
      if (url.endsWith('/models') || url.includes('health')) throw new Error('warm');
      const body = bodyOf(init);
      const system = systemOf(init);
      seen.push({ url, model: body.model ?? '', system });
      if (isFastSystem(system)) {
        await wait(5, init?.signal);
        return jsonRes('Fast default model says plants use sunlight.');
      }
      if (isMidSystem(system)) {
        await wait(25, init?.signal);
        return jsonRes('Mid default model says plants make sugar and oxygen.');
      }
      if (isDeepSystem(system)) {
        await wait(55, init?.signal);
        return jsonRes('Deep default model gives the full two-stage photosynthesis explanation with light reactions and the Calvin cycle.');
      }
      throw new Error(`unexpected system ${system.slice(0, 60)}`);
    }));
    const events: Array<{ role: ReplyRoleId; final: boolean }> = [];
    const r = await clientChat([{ role: 'user', content: COMPLEX_ASK }], {
      language: 'en',
      rolePipeline: true,
      onRoleReply: (stage) => events.push({ role: stage.role, final: stage.final }),
    });

    const fastCall = seen.find((c) => isFastSystem(c.system));
    const midCall = seen.find((c) => isMidSystem(c.system));
    const deepCall = seen.find((c) => isDeepSystem(c.system));
    expect(fastCall).toMatchObject({
      url: 'https://text.pollinations.ai/openai',
      model: 'openai-fast',
    });
    expect(midCall).toMatchObject({ model: 'Mistral-Small-3.2-24B-Instruct-2506' });
    expect(midCall!.url).toContain('oai.endpoints.kepler.ai.cloud.ovh.net');
    expect(deepCall).toMatchObject({ model: 'Qwen2.5-VL-72B-Instruct' });
    expect(deepCall!.url).toContain('oai.endpoints.kepler.ai.cloud.ovh.net');
    expect(events.map((e) => `${e.role}:${e.final ? 'final' : 'interim'}`)).toEqual([
      'fast:interim',
      'mid:interim',
      'deep:final',
    ]);
    expect(r.reply).toContain('Calvin cycle');
  });

  it('an invalid role model override falls back to the default existing racer', async () => {
    restoreLs?.();
    restoreLs = swapLs({});
    resetBrainDead();
    resetRacerCooldowns();
    const models = {
      fast: { host: 'not-a-provider', model: 'not-a-model' },
      mid: ROLE_MODEL_DEFAULTS.mid,
      deep: ROLE_MODEL_DEFAULTS.deep,
    };
    const seen: Array<{ url: string; model: string }> = [];
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: { body?: unknown; signal?: AbortSignal | null }) => {
      const url = String(input);
      const body = bodyOf(init);
      seen.push({ url, model: body.model ?? '' });
      const system = systemOf(init);
      if (isFastSystem(system)) {
        await wait(5, init?.signal);
        return jsonRes('Fallback fast answer.');
      }
      await wait(20, init?.signal);
      return jsonRes('Fallback mid answer.');
    }));
    const r = await clientChat([{ role: 'user', content: SIMPLE_ASK }], {
      language: 'en',
      rolePipeline: true,
      roleModels: models,
    });
    expect(seen.find((c) => c.url.includes('pollinations'))).toMatchObject({ model: 'openai-fast' });
    expect(r.reply).toContain('Fallback mid answer');
  });
});

describe('J-235 ChatPanel integration — same voice, clean replacement, interruption, no wait LLM', () => {
  const send = panelSrc.slice(panelSrc.indexOf('const send = async'), panelSrc.indexOf('const endVoiceMode'));

  it('live browser lane opts into the three-role pipeline and receives interim stages', () => {
    expect(send).toContain('rolePipeline: true');
    expect(send).toContain('onRoleReply: applyRoleStage');
    expect(send).toContain('const applyRoleStage = (stage: ReplyRoleStage) => {');
  });

  it('interim + final replies share the one locked voice utterance pin (J-213 same voice)', () => {
    const start = send.indexOf('const applyRoleStage = (stage: ReplyRoleStage)');
    const apply = send.slice(start, start + 3200);
    expect(send).toContain('const replyUtterance = beginSpeechUtterance(lang)');
    // Interim speech goes through the same pin captured at turn start.
    expect(apply).toContain('replyUtterance');
    expect(apply).toMatch(/speakReply\([\s\S]*?replyUtterance/);
    // Final speech in browserLane also uses that same pin.
    const browserStart = send.indexOf('const browserLane = async');
    const browser = send.slice(browserStart, send.indexOf('const commitServer ='));
    expect(browser).toMatch(/speakReply\([\s\S]*?replyUtterance/);
    // The pipeline never captures a second utterance pin mid-turn.
    expect((send.match(/beginSpeechUtterance\(/g) ?? []).length).toBe(1);
  });

  it('replacement cuts the old interim speech cleanly and upgrades one history row in place', () => {
    const apply = send.slice(
      send.indexOf('const applyRoleStage = (stage: ReplyRoleStage)'),
      send.indexOf('const claimLiveStory ='),
    );
    // Duplicate interim text is skipped (no duplicate speech/captions).
    expect(apply).toContain('roleReplyDuplicate(interim.content, content)');
    // Superseded interim speech is cut before the newer reply speaks (no talk-over).
    expect(apply).toContain('stopSpeaking()');
    expect(apply).toContain('replaceRowId');
    // Final commit replaces the interim row instead of stacking a second bubble.
    const browser = send.slice(send.indexOf('const browserLane = async'), send.indexOf('const commitServer ='));
    expect(browser).toContain('roleReplyDuplicate(currentInterim.content, cleanedReply)');
    expect(browser).toContain('if (isSpeaking() || speechPending()) stopSpeaking()');
    expect(browser).toContain('replaceRowId: interimRowId');
    // Interim stages never write turn memory/auto-idle (only final/settle does), so no duplicate history.
    expect(apply).not.toContain('noteTurn(');
    expect(apply).not.toContain('pushAutoIdle(');
    expect(panelSrc).toContain('commitReply(spoken, interimRowId ? { replaceRowId: interimRowId } : undefined)');
  });

  it('interim reply survives a final failure/timeout instead of being replaced by a failure line', () => {
    expect(send).toContain('const settleInterimAsAnswer = (): boolean => {');
    const watchdog = send.slice(send.indexOf('const armReplyWatchdog = () => {'), send.indexOf('const applyRoleStage'));
    expect(watchdog).toContain('if (settleInterimAsAnswer()) return;');
    const browser = send.slice(send.indexOf('const browserLane = async'), send.indexOf('const commitServer ='));
    expect(browser).toContain('if (r.failed) {');
    expect(browser).toContain('if (interim)');
    // Finally keeps the interim answer and never speaks the timeout line over it.
    const finallyBlock = send.slice(send.indexOf('} finally {'), send.indexOf('// ChatGPT-style hero mic'));
    expect(finallyBlock).toContain('if (interim)');
    expect(finallyBlock).toContain('else if (roleInterrupted)');
  });

  it('interruption/barge-in cancels in-flight fast/mid/deep role requests (J-234 preserved)', () => {
    expect(panelSrc).toContain('const cancelRoleTurnRef = useRef<(() => void) | null>(null);');
    expect(send).toContain('const cancelRoleTurn = () => {');
    expect(send).toContain('try { turnAbort?.abort(); } catch');
    // Barge-in sites call the role cancel hook.
    expect(panelSrc).toMatch(/onBargeIn:[\s\S]*?cancelRoleTurnRef\.current\?\.\(\)/);
    expect(panelSrc).toMatch(/route === 'stop'[\s\S]{0,120}cancelRoleTurnRef\.current\?\.\(\)/);
    expect(panelSrc).toMatch(/route === 'barge-continue-keep-words'[\s\S]{0,160}cancelRoleTurnRef\.current\?\.\(\)/);
    expect(panelSrc).toMatch(/supersedeStaleTurn = \(\) => \{[\s\S]{0,260}cancelRoleTurnRef\.current\?\.\(\)/);
    // Existing J-234 cut mechanics remain intact.
    expect(panelSrc).toContain('preserveCutNow();');
    expect(panelSrc).toContain('stopSpeakingForInterrupt();');
    // Interrupted turns do not speak a failure line over the cut.
    expect(send).toContain('else if (roleInterrupted)');
  });

  it('waiting/loading phase stays LLM-free (J-233): roles only answer via clientChat after the wait starts', () => {
    for (const forbidden of ['prepareWaitingLlmLines', 'feedWaitingLlmLines', 'provideLlmLines', 'llmLines', 'WAITING_LLM']) {
      expect(panelSrc).not.toContain(forbidden);
    }
    expect(panelSrc).not.toContain('waitLlmAbortRef');
    expect(waitingLlmSrc).not.toMatch(/prepareWaitingLlmLines|defaultComplete|raceFreeLanes|client-chat/);
    const waitStart = panelSrc.indexOf('startWaitingPhase({');
    const chatCall = panelSrc.indexOf('const r = await clientChat', waitStart);
    expect(chatCall).toBeGreaterThan(waitStart);
    const between = panelSrc.slice(waitStart, chatCall);
    expect(between).not.toMatch(/prepareWaiting|feedWaiting|WAITING_LLM|waiting-llm|raceFreeLanes/);
    // applyRoleStage only plays accepted fast/mid answers; it never starts waiting-phase speech or an LLM call itself.
    const apply = send.slice(
      send.indexOf('const applyRoleStage = (stage: ReplyRoleStage)'),
      send.indexOf('const claimLiveStory ='),
    );
    expect(apply).not.toContain('startWaitingPhase');
    expect(apply).not.toContain('clientChat');
    expect(apply).not.toContain('raceFreeLanes');
  });
});
