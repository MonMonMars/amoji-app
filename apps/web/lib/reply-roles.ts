// J-235 — explicit three-role reply pipeline.
//
// Owner request (2026-12-31, Pixel / Designer):
//   "make the reply faster using few LLM , one for long analysis final answer,
//    one for fast tempory response, one for mid reply."
//
// This module is the pure, testable policy half of the pipeline; the network
// orchestration lives in `client-chat.ts` (`attemptRoleTurn`) and the stage
// playback lives in `components/ChatPanel.tsx`. It extends J-212's dual-lane
// model with a third explicit role:
//
//   · FAST  — temporary response: low-latency model (Pollinations openai-fast
//     by default), lean prompt, short history, 160-token cap, 4.5s budget.
//     The first usable reply is spoken immediately so the owner hears a real
//     answer to their question right away (NOT a meta "let me think" line).
//   · MID   — mid reply: medium model (OVHcloud Mistral-Small-3.2-24B by
//     default), 2–4 sentence answer. On ordinary turns it is the final answer;
//     on complex turns it is a useful spoken update while DEEP runs.
//   · DEEP  — long analysis final: deep model (OVHcloud Qwen2.5-VL-72B by
//     default), full prompt/history, 900-token cap, 10s budget. On complex
//     turns (story / science / recipe / how-to / detailed continuation / web
//     search) it replaces or continues the interim replies as the final answer.
//
// Rules that this module enforces (reconciled with J-232 / J-233 / J-234):
//   · Waiting/loading phase stays LLM-free — these roles only produce REAL
//     replies to the user's question, never loading chatter.
//   · Interim replies can be upgraded (fast → mid → deep) but a lower role
//     never overwrites a higher one, and identical text is never re-emitted.
//   · Every role failure/timeout degrades to the next usable role/final and
//     never blocks the final answer.
//   · All three roles share the one locked character voice (J-213) — that is
//     enforced in ChatPanel, not here.
//
// No DOM, no network, no storage — safe to import from tests/Node. Browser
// env/localStorage reads are guarded.

import {
  chooseReplyLanes,
  type DeepLaneHints,
} from './reply-lanes';

export type ReplyRoleId = 'fast' | 'mid' | 'deep';
export type ReplyRoleKind = 'temporary' | 'mid' | 'final';
export type RolePromptStyle = 'lean' | 'mid' | 'rich';

export interface ReplyRoleConfig {
  id: ReplyRoleId;
  kind: ReplyRoleKind;
  /** Most recent messages sent to the model (must include the user turn). */
  historyCap: number;
  /** Hard cap on generated tokens for this role. */
  maxTokensCap: number;
  /** Per-role wall-clock budget in ms (bounded by the turn deadline). */
  budgetMs: number;
  promptStyle: RolePromptStyle;
  launch: 'immediate' | 'parallel';
}

export interface RoleModelRef {
  /** Existing keyless racer host name (pollinations / ovhcloud / llm7 / amoji-proxy / puter), or '' for model-only override. */
  host: string;
  /** Existing provider model name, never an invented one. */
  model: string;
}

export type RoleModelPlan = Record<ReplyRoleId, RoleModelRef>;

/** FAST temporary response: lean prompt, 4 recent messages (~2 exchanges), 160-token tail, 4.5s. */
export const ROLE_FAST: Readonly<ReplyRoleConfig> = {
  id: 'fast',
  kind: 'temporary',
  historyCap: 4,
  maxTokensCap: 160,
  budgetMs: 4_500,
  promptStyle: 'lean',
  launch: 'immediate',
};

/** MID reply: useful intermediate/everyday answer, 6 recent messages, 300-token cap, 8s. */
export const ROLE_MID: Readonly<ReplyRoleConfig> = {
  id: 'mid',
  kind: 'mid',
  historyCap: 6,
  maxTokensCap: 300,
  budgetMs: 8_000,
  promptStyle: 'mid',
  launch: 'parallel',
};

/** DEEP long-analysis final: full prompt/history, 900-token cap, 10s. */
export const ROLE_DEEP: Readonly<ReplyRoleConfig> = {
  id: 'deep',
  kind: 'final',
  historyCap: 8,
  maxTokensCap: 900,
  budgetMs: 10_000,
  promptStyle: 'rich',
  launch: 'parallel',
};

/** Hard ceiling for one three-role turn, even if DEEP is slow. */
export const ROLE_TURN_BUDGET_MS = 11_000;

/** Default models — every entry exists in the repo's keyless FREE_RACERS. */
export const ROLE_MODEL_DEFAULTS: Readonly<RoleModelPlan> = {
  fast: { host: 'pollinations', model: 'openai-fast' },
  mid: { host: 'ovhcloud', model: 'Mistral-Small-3.2-24B-Instruct-2506' },
  deep: { host: 'ovhcloud', model: 'Qwen2.5-VL-72B-Instruct' },
};

/** Per-role fallbacks, all existing FREE_RACERS specs. */
export const ROLE_MODEL_FALLBACKS: Readonly<Record<ReplyRoleId, readonly RoleModelRef[]>> = {
  fast: [
    { host: 'amoji-proxy', model: 'amoji-free-race' },
    { host: 'llm7', model: 'gpt-oss:20b' },
    { host: 'puter', model: 'puter-auto' },
  ],
  mid: [
    { host: 'amoji-proxy', model: 'amoji-free-race' },
    { host: 'ovhcloud', model: 'Meta-Llama-3_3-70B-Instruct' },
    { host: 'puter', model: 'puter-auto' },
    { host: 'llm7', model: 'gemma4:31b' },
  ],
  deep: [
    { host: 'amoji-proxy', model: 'amoji-free-race' },
    { host: 'ovhcloud', model: 'Meta-Llama-3_3-70B-Instruct' },
    { host: 'puter', model: 'puter-auto' },
    { host: 'llm7', model: 'gemma4:31b' },
  ],
};

/** General fallbacks across existing specs, used after role-specific fallbacks. */
export const ROLE_MODEL_GLOBAL_FALLBACKS: readonly RoleModelRef[] = [
  { host: 'pollinations', model: 'openai-fast' },
  { host: 'ovhcloud', model: 'Mistral-Small-3.2-24B-Instruct-2506' },
  { host: 'ovhcloud', model: 'Qwen2.5-VL-72B-Instruct' },
  { host: 'ovhcloud', model: 'Meta-Llama-3_3-70B-Instruct' },
  { host: 'amoji-proxy', model: 'amoji-free-race' },
  { host: 'llm7', model: 'gemma4:31b' },
  { host: 'llm7', model: 'gpt-oss:20b' },
  { host: 'puter', model: 'puter-auto' },
];

const ROLE_MODEL_ENV: Record<ReplyRoleId, string> = {
  fast: 'AMOJI_FAST_MODEL',
  mid: 'AMOJI_MID_MODEL',
  deep: 'AMOJI_DEEP_MODEL',
};

const ROLE_MODEL_STORAGE: Record<ReplyRoleId, string> = {
  fast: 'amoji.role.model.fast',
  mid: 'amoji.role.model.mid',
  deep: 'amoji.role.model.deep',
};

export interface RoleStorageLike {
  getItem(key: string): string | null;
}

/** Parse "host::model" or a bare existing model name (host left blank → matched against existing racers). */
export function parseRoleModelSpec(raw?: string | null): RoleModelRef | null {
  const text = String(raw ?? '').trim();
  if (!text) return null;
  const parts = text.split('::');
  if (parts.length === 2 && parts[0].trim() && parts[1].trim()) {
    return { host: parts[0].trim(), model: parts[1].trim() };
  }
  if (parts.length === 1) {
    return { host: '', model: text };
  }
  return null;
}

function sameModelRef(a: RoleModelRef, b: RoleModelRef): boolean {
  return a.host === b.host && a.model === b.model;
}

function refKey(ref: RoleModelRef): string {
  return `${ref.host}::${ref.model}`;
}

export function roleModelKey(ref: RoleModelRef): string {
  return refKey(ref);
}

/** Resolve role models from env/localStorage overrides, falling back to tested defaults. */
export function resolveRoleModels(
  env?: Record<string, string | undefined>,
  storage?: RoleStorageLike | null,
): RoleModelPlan {
  const envObj = env ?? (typeof process !== 'undefined' ? process.env as Record<string, string | undefined> : {});
  const ls = storage !== undefined
    ? storage
    : (typeof localStorage !== 'undefined' ? localStorage as unknown as RoleStorageLike : null);
  const out: RoleModelPlan = { ...ROLE_MODEL_DEFAULTS };
  for (const role of ['fast', 'mid', 'deep'] as ReplyRoleId[]) {
    // Browser builds only expose NEXT_PUBLIC_* env vars; accept the plain name
    // too for Node/tests, then a per-browser localStorage override.
    const envKeys = [`NEXT_PUBLIC_${ROLE_MODEL_ENV[role]}`, ROLE_MODEL_ENV[role]];
    let raw: string | null | undefined = envKeys
      .map((k) => envObj[k])
      .find((v) => typeof v === 'string' && v.trim().length > 0);
    if (!raw && ls) {
      try { raw = ls.getItem(ROLE_MODEL_STORAGE[role]); } catch { raw = null; }
    }
    const parsed = parseRoleModelSpec(raw);
    if (parsed) out[role] = parsed;
  }
  return out;
}

/** Ordered, deduped candidate model specs for a role: role model → role fallbacks → global fallbacks. Pure. */
export function orderRoleModelCandidates(role: ReplyRoleId, models: RoleModelPlan): RoleModelRef[] {
  const list = [
    models[role],
    ...ROLE_MODEL_FALLBACKS[role],
    ...ROLE_MODEL_GLOBAL_FALLBACKS,
  ];
  const seen = new Set<string>();
  const out: RoleModelRef[] = [];
  for (const ref of list) {
    if (!ref?.model) continue;
    const key = refKey(ref);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...ref });
  }
  return out;
}

export interface ReplyRolePlan {
  fast: ReplyRoleConfig;
  mid: ReplyRoleConfig;
  deep: ReplyRoleConfig;
  /** Whether the long-analysis DEEP role is needed for this turn. */
  deepPlanned: boolean;
  /** Why DEEP was selected; null means ordinary turn (FAST + MID enough). */
  deepReason: string | null;
  /** Roles launched at turn start. */
  launch: ReplyRoleId[];
  models: RoleModelPlan;
}

/** Choose the three-role plan for one turn. Pure and testable. */
export function chooseReplyRoles(
  message: string,
  hints: DeepLaneHints = {},
  models: RoleModelPlan = { ...ROLE_MODEL_DEFAULTS },
): ReplyRolePlan {
  const lanePlan = chooseReplyLanes(message, hints);
  const deepPlanned = Boolean(lanePlan.parallel);
  const launch: ReplyRoleId[] = deepPlanned ? ['fast', 'mid', 'deep'] : ['fast', 'mid'];
  return {
    fast: { ...ROLE_FAST },
    mid: { ...ROLE_MID },
    deep: { ...ROLE_DEEP },
    deepPlanned,
    deepReason: lanePlan.deepReason,
    launch,
    models: { ...models },
  };
}

/** Normalize reply text for duplicate detection (strips emotion tag + punctuation/case noise). Pure. */
export function normalizeRoleReply(reply?: string | null): string {
  return String(reply ?? '')
    .replace(/\[emotion:\{[^}]*\}\]/gi, '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s]+/g, ' ')
    .replace(/[.,!?;:，。！？；：、…"'“”‘’()（）\-–—]+/g, '')
    .trim();
}

export function roleReplyDuplicate(a?: string | null, b?: string | null): boolean {
  const na = normalizeRoleReply(a);
  const nb = normalizeRoleReply(b);
  return Boolean(na && nb && na === nb);
}

export type RoleEmissionKind = 'interim' | 'final';

export interface RoleEmission {
  kind: RoleEmissionKind;
  role: ReplyRoleId;
  reply: string;
  /** True when this stage's text equals the already-emitted interim text (never re-speak it). */
  duplicate: boolean;
}

/** Stage payload sent to ChatPanel for interim/final playback. */
export interface ReplyRoleStage {
  role: ReplyRoleId;
  reply: string;
  final: boolean;
  emotionHints: Record<string, number>;
}

export interface RoleArbiterState {
  interimRole: ReplyRoleId | null;
  interimReply: string;
  final: { role: ReplyRoleId; reply: string } | null;
  failed: Partial<Record<ReplyRoleId, true>>;
  usable: Partial<Record<ReplyRoleId, string>>;
}

export interface RoleTransition {
  state: RoleArbiterState;
  emission: RoleEmission | null;
  final: boolean;
  done: boolean;
}

export function createRoleArbiterState(): RoleArbiterState {
  return {
    interimRole: null,
    interimReply: '',
    final: null,
    failed: {},
    usable: {},
  };
}

const ROLE_RANK: Record<ReplyRoleId, number> = { fast: 0, mid: 1, deep: 2 };

function isFinalRole(role: ReplyRoleId, plan: ReplyRolePlan, state: RoleArbiterState): boolean {
  if (role === 'deep') return true;
  if (role === 'mid') {
    if (!plan.deepPlanned) return true;
    return Boolean(state.failed.deep);
  }
  // FAST can only be the final answer if both higher roles are unavailable.
  return Boolean(state.failed.mid) && (!plan.deepPlanned || Boolean(state.failed.deep));
}

function plannedRoles(plan: ReplyRolePlan): ReplyRoleId[] {
  return plan.deepPlanned ? ['fast', 'mid', 'deep'] : ['fast', 'mid'];
}

function allPlannedFailed(plan: ReplyRolePlan, state: RoleArbiterState): boolean {
  return plannedRoles(plan).every((r) => Boolean(state.failed[r]));
}

function finalEmission(state: RoleArbiterState, role: ReplyRoleId, reply: string): RoleTransition {
  const next: RoleArbiterState = { ...state, final: { role, reply } };
  return {
    state: next,
    emission: {
      kind: 'final',
      role,
      reply,
      duplicate: roleReplyDuplicate(next.interimReply, reply),
    },
    final: true,
    done: true,
  };
}

/**
 * Apply a usable reply from one role. Pure.
 * Returns what (if anything) should be voiced/committed next:
 *   · first usable reply before DEEP settles -> interim (fast or mid)
 *   · MID on ordinary turns -> final immediately
 *   · DEEP on complex turns -> final (replaces interim cleanly)
 *   · a lower role never overwrites a higher interim
 *   · identical text is never emitted a second time as an upgrade
 */
export function roleArbiterAccept(
  plan: ReplyRolePlan,
  prev: RoleArbiterState,
  role: ReplyRoleId,
  rawReply: string,
): RoleTransition {
  const reply = String(rawReply ?? '').trim();
  if (prev.final) return { state: prev, emission: null, final: true, done: true };
  if (!reply) return { state: prev, emission: null, final: false, done: false };

  const next: RoleArbiterState = {
    ...prev,
    usable: { ...prev.usable, [role]: reply },
  };
  const duplicate = roleReplyDuplicate(prev.interimReply, reply);

  if (isFinalRole(role, plan, next)) {
    return finalEmission(next, role, reply);
  }

  if (prev.interimRole && ROLE_RANK[role] < ROLE_RANK[prev.interimRole]) {
    return { state: next, emission: null, final: false, done: false };
  }

  const wasSameInterim = next.interimRole === role
    && roleReplyDuplicate(next.interimReply, reply);
  next.interimRole = role;
  next.interimReply = reply;
  if (duplicate || wasSameInterim) {
    return { state: next, emission: null, final: false, done: false };
  }
  return {
    state: next,
    emission: { kind: 'interim', role, reply, duplicate: false },
    final: false,
    done: false,
  };
}

/**
 * Mark a role failed/timed out. Pure.
 * Degrades to the next usable lower role as the final answer; never emits
 * anything for a still-pending higher role.
 */
export function roleArbiterFail(
  plan: ReplyRolePlan,
  prev: RoleArbiterState,
  role: ReplyRoleId,
): RoleTransition {
  if (prev.final) return { state: prev, emission: null, final: true, done: true };
  const next: RoleArbiterState = {
    ...prev,
    failed: { ...prev.failed, [role]: true },
  };

  if (role === 'fast') {
    return { state: next, emission: null, final: false, done: allPlannedFailed(plan, next) };
  }

  if (role === 'mid') {
    if (plan.deepPlanned && !next.failed.deep) {
      return { state: next, emission: null, final: false, done: false };
    }
    const fast = next.usable.fast;
    if (fast) return finalEmission(next, 'fast', fast);
    return { state: next, emission: null, final: false, done: allPlannedFailed(plan, next) };
  }

  // DEEP failed: converge on the best interim role that already answered.
  const mid = next.usable.mid;
  if (mid) return finalEmission(next, 'mid', mid);
  const fast = next.usable.fast;
  if (fast) return finalEmission(next, 'fast', fast);
  return { state: next, emission: null, final: false, done: allPlannedFailed(plan, next) };
}

/** True when an interim/final stage should be spoken (never re-speak identical text). */
export function shouldVoiceRoleStage(previousReply: string | null | undefined, nextReply: string | null | undefined): boolean {
  return Boolean(normalizeRoleReply(nextReply)) && !roleReplyDuplicate(previousReply, nextReply);
}
