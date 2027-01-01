'use client';
// Browser-direct chat for static hosting (GitHub Pages): no server route, so we
// call OpenAI-compatible endpoints straight from the browser.
//
// r2026-10-03.05 — brain router:
//  · Provider/key resolved by ../lib/brain (localStorage only, never in code)
//  · One shared streaming path (SSE) for every provider — first tokens arrive
//    fast; the [emotion:{...}] tag is parsed after the full reply lands
//  · On failure, falls back once to keyless Pollinations so the app never dies
// r2026-10-03.27 — out-of-credit resilience:
//  · A gateway that answers HTTP 200 with an out-of-credit message as content
//    (or an error body that says credit/balance/quota) is treated as a FAILED
//    provider, not spoken aloud as her reply
//  · The failed brain is parked for the session (brain.ts) so the next
//    messages go straight to the free lane instead of timing out for 30s
//    on a dead key every time; the user gets one small note in the history
// r2026-10-04.46 — the fast-brain pass ("replies feel slow"):
//  · PROMPT HISTORY CAP: only the most recent turns are sent — an
//    ever-growing history made every call slower for everyone; memory of
//    older topics still rides the separate memory block
//  · FREE-LANE RACE: two Pollinations models (openai + mistral) stream the
//    SAME prompt in parallel — the first one to emit a token wins and the
//    loser is aborted, so a busy shared queue can't hold her hostage
//  · TIGHT BUDGETS: 14s per racer / 20s per keyed provider, then fail fast
//  · INSTANT LOCAL LANE: if every brain is slow or down she still answers
//    immediately — a warm line in her own language that ends with a
//    question (continuity rule), wearing the emotion read from your words
// r2026-10-04.68 — race models re-aligned with the live free lane:
//  · text.pollinations.ai/models (checked 2026-10-04) now serves the
//    anonymous tier as `openai-fast` (GPT-OSS-20B reasoning) with aliases
//    openai / gpt-oss / gpt-oss-20b / ovh-reasoning — the old `mistral`
//    racer was failing instantly, silently shrinking the race to ONE model
//  · RACE_MODELS now lists every alias we know: dead aliases fail fast and
//    cost nothing, live ones race in parallel — first token still wins
// r2026-10-05.97 — first-token latency:
//  · openai-fast now LEADS the race (it is the anonymous tier's primary
//    model); the plain `openai` alias follows as backup
//  · PROMPT_HISTORY_CAP 12 → 8 — every extra streamed turn costs
//    time-to-first-token on the free shared queue; older topics still ride
//    the separate memory block
// r2026-10-06.126 — speed tier (Master Simon: "the LLM seems loading very
// slow… make conversations reply much faster"):
//  · PRECONNECT + WARM LANE: the layout preconnects text.pollinations.ai and
//    warmLane() pings its /models list once at chat-room mount, so DNS+TLS+
//    a live connection are ready BEFORE the first message — the first turn
//    no longer eats the ~1s handshake stall
//  · NO DEAD PROBE: static hosts (GitHub Pages) have no /api/chat; the first
//    send of a session still probes it, but the 404 is remembered in
//    sessionStorage and every later message goes straight to the browser
//    lane instead of wasting a round-trip per message
//  · TAIL CAP: max_tokens 240 on every request — her replies are 1-3 cozy
//    sentences by design (r97/r106), so capping the tail shaves the last
//    seconds off reasoning-prone free models without ever biting real text
// r2026-10-06.136 — keyless third racer (Master Simon: "free and fast and
// can access all around the world"):
//  · Puter.ai joins the free lane — puter.ai.chat needs NO API key, works
//    worldwide, and streams tokens the same way; its script loads lazily on
//    the first call and races Pollinations alongside the other models,
//    first token wins
//  · If Puter shows its "user pays" gate, the 14s race budget absorbs it —
//    the racer just loses that round and Pollinations carries the reply
// r2026-11-08.142 — the free lane races HOSTS, not aliases (see the
// RACER_COOLDOWN_MS block below for the evidence). One Pollinations request,
// one OVHcloud request, one Puter call.
// r2026-11-08.143 — two premises corrected, capacity 3x higher:
//  · NOT three companies. Pollinations' only anonymous model is literally
//    described as "GPT-OSS 20B Reasoning LLM (OVH)", so Pollinations is a
//    SECOND QUOTA on OVH's upstream, not a second host. Puter is the only
//    genuinely independent third. Quota separation is still worth racing for;
//    upstream diversity is not what we get from those two.
//  · OVH's budget is per-IP PER MODEL, not per-IP (measured below), so one
//    model id was throwing away ~5/6 of the capacity. OVH now rotates across
//    a small verified-working model set with a per-(host, model) cooldown — a
//    second message inside 30s still reaches OVH through a DIFFERENT model.
import { analyzeText } from '@amoji/emotion-core';
import { danceReplyLine } from './dance-reply';
import { expectsConcreteAnswer } from './fallback-intent';
import { concreteWaitLine } from './fallback-lines';
import { nextLibraryJoke } from './joke-deck';
import { detectLibraryLength } from './library-length';
import { serveLocalLibraryTurn } from './companion-reply';
import { ADULT_SAFETY_PROMPT, adultProfilePrompt, serveAdultProfileTurn } from './adult-character-profiles';
import { isProfileDeflection, plainProfileRefusal, profileStrictAppendix } from './profile-refusal';
import { serveCompanionLocalTurn } from './companion-local-asks';
import { serveBookRecommendationTurn } from './book-recommendations';
import { pickSongForLength } from './songs';
import { formatTaleForSpeech, pickClassicFairyTaleForLength, talesForLength } from './classic-fairy-tales';
import { answerTimeAsk, spokenWorldClock } from './world-clock';
import { BASE_SYSTEM, buildFastChatSystemPrompt, buildMidChatSystemPrompt, languageBlock, parseEmotionHints, type ChatMessage } from './llm';
import { productionApiBase } from './backend-client';
import {
  chooseReplyLanes,
  trimLaneHistory,
  type ReplyLaneConfig,
  type ReplyLaneId,
} from './reply-lanes';
import {
  chooseReplyRoles,
  createRoleArbiterState,
  resolveRoleModels,
  roleArbiterAccept,
  roleArbiterFail,
  ROLE_MODEL_DEFAULTS,
  ROLE_MODEL_FALLBACKS,
  ROLE_MODEL_GLOBAL_FALLBACKS,
  ROLE_TURN_BUDGET_MS,
  type ReplyRoleId,
  type ReplyRoleStage,
  type RoleArbiterState,
  type RoleModelPlan,
  type RoleModelRef,
} from './reply-roles';
export {
  chooseReplyRoles,
  resolveRoleModels,
  roleReplyDuplicate,
  shouldVoiceRoleStage,
  ROLE_FAST,
  ROLE_MID,
  ROLE_DEEP,
  ROLE_MODEL_DEFAULTS,
  ROLE_TURN_BUDGET_MS,
} from './reply-roles';

export {
  chooseReplyLanes,
  shouldUseDeepLane,
  decideLaneWinner,
  buildFastChatSystemPrompt,
  FAST_BASE_SYSTEM,
  FAST_LANE,
  DEEP_LANE,
  FAST_HISTORY_CAP,
  FAST_MAX_TOKENS,
  FAST_BUDGET_MS,
  DEEP_HISTORY_CAP,
  DEEP_MAX_TOKENS,
  DEEP_BUDGET_MS,
  HEDGE_DELAY_MS,
} from './reply-lanes';
import { brainBodyExtras, brainSpec, isBrainDead, markBrainDead, pickBrain, type BrainSpec } from './brain';
import { cleanForDisplay, scrubLiveFactsSpoken, stripLaughTokens } from './speak-text';
import {
  brainFailureLine,
  brainFailureNote,
  classifyBrainFailure,
  type ReplyFailureReason,
} from './reply-failure';
import { replyTimeoutLine } from './reply-timeout';
import { withQuestion } from './follow-up';
import {
  capCompanionReplyQuestions,
  capSpokenQuestions,
  scrubCompanionSpoken,
  scrubHistoryResumeAsks,
  scrubTopicMenuAsks,
  stripQuestionReadBack,
} from './spoken-line-sanity';
import {
  contentContinuationSystemBlock,
  contentReplyIsTeaser,
  type ContentContinuationSession,
  wantsContentContinuationTurn,
} from './content-continuation';
import { liveToolsEnabled, preferLiveReply, worldBlock } from './live-tools';
import {
  isSearchOnlyWorld,
  isWebSearchWorld,
  joinWorld,
  mergeSearchWorld,
  parseSearchRequest,
  resolveLlmWebSearch,
  sanitizeStreamText,
  stripSearchDirectives,
  webSearchRefusal,
  worldHasSearchMiss,
  WEB_SEARCH_STRICT_APPENDIX,
  WEB_SEARCH_TOOL_PROMPT,
  type LlmWebSearchOutcome,
  type WebSearchLookupFn,
} from './llm-web-search';
import { guardSpokenSummary, newsSourceFromWorld, newsSummaryFailedLine, searchSourceFromWorld } from './web-summary';
import {
  SEARCH_SUMMARIZE_POLICY,
  createSearchSummarizer,
  searchWorkMayInjectFacts,
  summarizeWorldSearchFacts,
  type SearchSummarizerPort,
} from './search-summarize';
import { userAsksForRecipe } from './recipe-reply';
import { replyLooksNonsense, STRICT_REPLY_APPENDIX } from './reply-sanity';
import { shapeCompanionReply } from './reply-shape';
import { fitAssistantReply } from './spoken-lang';
import { preferSelectedScript } from './cjk-script';
import { commercialSongRefusalLine, guardCommercialSongReply, isCommercialSongAsk, isCommercialSongOffer } from './music-copyright';
import { deniesOwnVoice, MODALITY_STRICT_APPENDIX } from './self-modality';
import { detectExercise, type ExLang } from './exercises';
import {
  martialFlowClipArmed,
  martialLlmSystemAppendix,
  scrubUnsyncedMartialProse,
  type MartialFlowKind,
} from './martial-speak-guard';
import { wantsLongCompanionReply } from './topic-suggestions';
import { wantsStoryTurn } from './story-reply';
import {
  detectLongTalkKind,
  type LongTalkKind,
} from './long-talk';
import {
  maxTokensForReplyMode,
  replyModeSystemBlock,
  resolveReplyMode,
} from './reply-mode';
import { mustStayOneTopic, stripOffTopicAbilityTacks } from './topic-mixture';
import {
  asksForAnother,
  asksSameQuestionAgain,
  isAdditiveRepeat,
  isRepeatReply,
  priorAssistantReplies,
  repeatRefusalLine,
  stripRepeatedFromReply,
  variationSystemBlock,
} from './reply-variation';

export interface ClientChatResult {
  reply: string;
  emotionHints: Record<string, number>;
  /** Set when there was no model answer — the reply is an honest apology. */
  failed?: ReplyFailureReason;
}

export interface ClientChatOptions {
  language?: string;
  persona?: string;
  memory?: string;
  /** live weather / news / search facts for the system prompt */
  world?: string;
  /** spoken fallback already in `language`, used only if every brain fails */
  worldSpoken?: string;
  /** fired with the accumulated text as stream chunks arrive */
  onPartial?: (text: string) => void;
  /** Live Story Mode session — long narrative budget for every turn. */
  storySession?: boolean;
  /** Same-topic elaboration until the user says stop. */
  contentContinuation?: ContentContinuationSession | null;
  /** Cast id — picks a home OVH model and keys conversation sticky. */
  characterId?: string;
  /** Demo-phase chip id — seeds reply-mode chart when the prompt is ambiguous. */
  demoPhaseId?: string;
  /** J-217: injected web lookup for model-requested searches (tests). */
  webSearch?: WebSearchLookupFn;
  /** J-218: injected dedicated summarizer LLM pass (tests; defaults to a background model hop). */
  webSearchSummarize?: SearchSummarizerPort;
  /**
   * J-222: caller cancellation (ChatPanel's 12 s reply ceiling). Aborts every
   * in-flight lane / retry / search hop so a timed-out turn stops promptly.
   */
  signal?: AbortSignal;
  /**
   * J-235: run the explicit three-role pipeline (FAST temporary reply → MID
   * reply → DEEP long-analysis final) instead of J-212's dual-lane race.
   * Default false so existing dual-lane callers/tests keep their exact
   * semantics; ChatPanel (the live product path) turns it on.
   */
  rolePipeline?: boolean;
  /** J-235: fired for each accepted role stage (interim fast/mid, final deep/mid/fast). */
  onRoleReply?: (stage: ReplyRoleStage) => void;
  /** J-235: role→model override (tests / settings); defaults to existing keyless models. */
  roleModels?: RoleModelPlan;
}

/** only the most recent turns go into the prompt — old topics live in memory.
 *  r97: 12 → 8 — every extra streamed turn costs time-to-first-token on the
 *  free shared queue; older topics still ride the separate memory block. */
export const PROMPT_HISTORY_CAP = 8;
export function trimHistoryForPrompt(messages: ChatMessage[], cap: number = PROMPT_HISTORY_CAP): ChatMessage[] {
  const n = Math.max(1, Math.floor(cap));
  return messages.length > n ? messages.slice(-n) : messages;
}

// r2026-11-08.142 — the free lane races HOSTS, not aliases:
//  · `GET text.pollinations.ai/models` (checked live) lists exactly one
//    anonymous model — openai-fast, "GPT-OSS 20B Reasoning LLM (OVH)" — with
//    aliases openai / gpt-oss / gpt-oss-20b / ovh-reasoning. The old
//    RACE_MODELS = ['openai-fast', 'openai'] therefore sent TWO requests to
//    the SAME model at the SAME provider: two slots spent on one IP budget
//    for zero diversity. A 5-request burst 402s from the third request on.
//  · The race is now `{ id, host, buildRequest, parseChunk }` specs: exactly
//    ONE Pollinations request, the freshest OVHcloud model requests and one
//    Puter call per turn (r143 raised OVH to one racer per model).
//  · Anonymous budgets are respected with a cooldown: a (host, model) that
//    just answered is skipped, so one user's rapid messages don't drain it.
// r2026-11-08.143 — what is actually true about the three racers:
//  · OVHcloud is THE upstream. Pollinations resells the same GPT-OSS 20B
//    weights behind its own queue, so it is a second QUOTA on that upstream,
//    not an independent company. That is still useful — two queues, two
//    budget counters, two places one reply can come from — but a single OVH
//    outage takes BOTH of them out together.
//  · Puter is the only genuinely independent third: its own infra, its own
//    budget, unaffected by anything OVH does.
//  · OVH's anonymous budget is per-IP PER MODEL (see OVH_MODELS), so racing
//    one model id there was leaving most of the capacity unused.
//  · Kilo Gateway (api.kilocode.ai) answers anonymously from here but sends
//    NO `Access-Control-Allow-Origin` and `Cross-Origin-Resource-Policy:
//    same-origin`, so a browser can never read its reply — left out on
//    purpose rather than shipped as a racer that always throws.
// r2026-12-10.409 (J-089) — the free lane is widened again, and one lane is
// our own Worker:
//  · llm7.io (api.llm7.io) is a genuinely independent keyless host with CORS
//    `*` and SSE streaming. Its anonymous models `gemma4:31b` and `gpt-oss:20b`
//    answered in ~0.6 s from Hong Kong on 2026-12-10. Its free token allowance
//    is small and answers 429 with `retry-after`, so one model races per turn
//    and a refusal parks that (host, model) — never a dead turn.
//  · `amoji-cast-cdn.monmonmars.workers.dev/llm/chat/completions` is our own
//    Cloudflare Worker proxy (also the VRM CDN). Upstreams see Cloudflare's
//    egress IP instead of the phone's, and the Worker rotates 429/402/5xx
//    server-side inside one request. Keyless, CORS `*`, SSE passed through
//    unbuffered. It is one racer beside the direct lanes, never a gate.
//  · The race now carries one slot per host — Puter, our proxy, llm7,
//    Pollinations, one OVH model — so a wider lane list does not starve the
//    old ones. First token still wins; losers are still aborted.
//  · Rejected after probing (do not re-add): api.airforce (401/402, auth
//    required even for its "free" models), api.navy and free.v36.cm (401),
//    api.paxsenix/cably/electronhub (DNS/tunnel dead), api.zukijourney
//    (Cloudflare tunnel 530), aihubmix/openrouter (key required).

/** Pollinations' origin; preconnected in the layout and warmed by warmLane()
 *  so the first real turn starts on a hot connection. */
export const LANE_ORIGIN = 'https://text.pollinations.ai';
/** OVHcloud's public "kepler" OpenAI-compatible endpoint — no key, CORS `*`. */
export const OVH_ORIGIN = 'https://oai.endpoints.kepler.ai.cloud.ovh.net';
/** Puter's keyless browser SDK (loaded lazily by its racer). */
export const PUTER_SDK_URL = 'https://js.puter.com/v2/';
/** llm7.io — a keyless OpenAI-compatible host with CORS `*` and SSE. Its free
 *  allowance is small (token-metered per IP), so the racers below use a real
 *  cooldown and only one model is tried per turn. */
export const LLM7_ORIGIN = 'https://api.llm7.io';
export const LLM7_MODELS = ['gemma4:31b', 'gpt-oss:20b'] as const;
export type Llm7ModelId = (typeof LLM7_MODELS)[number];
/** Our own Cloudflare Worker (the VRM CDN) also proxies the free lane. It is
 *  public and keyless: upstreams see the Worker's egress IP, and it rotates
 *  429/402/5xx server-side instead of costing the turn. */
export const LLM_PROXY_ORIGIN = 'https://amoji-cast-cdn.monmonmars.workers.dev';
export const LLM_PROXY_URL = `${LLM_PROXY_ORIGIN}/llm/chat/completions`;
export const LLM_PROXY_HEALTH_URL = `${LLM_PROXY_ORIGIN}/llm/health`;

/** The ONE model Pollinations' anonymous tier serves (plus dead aliases).
 *  Pollinations describes it as "GPT-OSS 20B Reasoning LLM (OVH)" — the same
 *  weights OVH serves as `gpt-oss-20b`. That is why this racer buys a second
 *  QUOTA, not a second upstream (see the r143 note above). */
export const POLLINATIONS_MODEL = 'openai-fast';

/**
 * OVH's keyless chat models we are willing to ask, in preference order.
 * Ranked by the 2026-11-09 multi-language A/B (yue/zh/en/ja × companion+ability+reason):
 *   Qwen2.5-VL-72B      overall 90.2 · med TTFC 932ms · lang 85.0 · reason 90 · 0 empty
 *   Mistral-Small-3.2   overall 88.4 · med TTFC 982ms · lang 84.2 · reason 82.5 · 0 empty
 *   Meta-Llama-3_3-70B  overall 80.5 · med TTFC 5028ms · lang 85.0 · reason 81.2 · 0 empty
 *     (Llama language quality still strong; TTFC spikes 16–100s+ tanked overall)
 * Earlier same-day shallow bench had Llama ahead (91.7) — deeper multi-lang retest
 * flipped the primary to Qwen for stable first-token latency across all 4 locales.
 * Pollinations openai-fast kept as a separate thin-quota racer only.
 * gpt-oss / Qwen3.8 — often EMPTY `content` (reasoning-only) → excluded.
 *
 * Only models that emit `delta.content` may be listed. Reasoning-only empties
 * burn the 14s race budget for nothing.
 *
 * Ordering: multi-lang quality + stable TTFC first. All are $0 (2 req/min per
 * IP per model). No `Authorization` header — `Bearer no-key` returns HTTP 403.
 * Do not send `reasoning_effort` (OVH 400 on Llama/Mistral).
 */
export const OVH_MODELS = [
  'Qwen2.5-VL-72B-Instruct',
  'Mistral-Small-3.2-24B-Instruct-2506',
  'Meta-Llama-3_3-70B-Instruct',
] as const;

export type OvhModelId = (typeof OVH_MODELS)[number];

/** Catalog default — also the fallback home when no character is set. */
export const OVH_MODEL = OVH_MODELS[0];

const STICKY_STORAGE_KEY = 'amoji.ovhSticky.v1';
/** In-memory sticky OVH model per conversation (character). Keeps reasoning
 *  aligned across turns; sessionStorage mirrors so a refresh keeps the same
 *  brain. Failover (dead / cooling / timed-out lane) rewrites the sticky. */
const stickyMemory = new Map<string, OvhModelId>();

function hashCharacter(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Conversation key for sticky brain — one cast member, one thread. */
export function conversationBrainKey(characterId?: string): string {
  return (characterId?.trim() || 'default').toLowerCase();
}

/** Stable home OVH model for a character — spreads the cast across the three. */
export function preferOvhForCharacter(characterId?: string): OvhModelId {
  const id = conversationBrainKey(characterId);
  return OVH_MODELS[hashCharacter(id) % OVH_MODELS.length]!;
}

function readStickyStore(): Record<string, string> {
  try {
    if (typeof sessionStorage === 'undefined') return {};
    const raw = sessionStorage.getItem(STICKY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? parsed as Record<string, string> : {};
  } catch {
    return {};
  }
}

function writeStickyStore(all: Record<string, string>): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(STICKY_STORAGE_KEY, JSON.stringify(all));
  } catch { /* in-memory only */ }
}

export function getStickyOvh(conversationKey: string): OvhModelId | null {
  const mem = stickyMemory.get(conversationKey);
  if (mem && (OVH_MODELS as readonly string[]).includes(mem)) return mem;
  const stored = readStickyStore()[conversationKey];
  if (stored && (OVH_MODELS as readonly string[]).includes(stored)) {
    const model = stored as OvhModelId;
    stickyMemory.set(conversationKey, model);
    return model;
  }
  return null;
}

/** Pin (or re-pin after failover) the OVH model for this conversation. */
export function setStickyOvh(conversationKey: string, model: OvhModelId): void {
  stickyMemory.set(conversationKey, model);
  const all = readStickyStore();
  all[conversationKey] = model;
  writeStickyStore(all);
}

/** Test / character-switch hook. */
export function clearStickyOvh(conversationKey?: string): void {
  if (!conversationKey) {
    stickyMemory.clear();
    writeStickyStore({});
    return;
  }
  stickyMemory.delete(conversationKey);
  const all = readStickyStore();
  delete all[conversationKey];
  writeStickyStore(all);
}

export type PreferOvhOpts = {
  characterId?: string;
  /** defaults to conversationBrainKey(characterId) */
  conversationKey?: string;
};

/**
 * OVH order for this turn: sticky (same conversation) → character home → siblings.
 * Failover walks the list when the lead is cooling or dead in this region.
 */
export function preferOvhModels(opts: PreferOvhOpts | string = {}): OvhModelId[] {
  // string form kept for older call sites / tests that pass a conversation key
  const normalized: PreferOvhOpts = typeof opts === 'string' ? { conversationKey: opts } : opts;
  const key = normalized.conversationKey ?? conversationBrainKey(normalized.characterId);
  const home = preferOvhForCharacter(normalized.characterId);
  const sticky = getStickyOvh(key);
  const primary = sticky ?? home;
  return [primary, ...OVH_MODELS.filter((m) => m !== primary)];
}

/** Per-(host, model) anonymous-budget cooldown, in ms.
 *
 *  What the OVH budget actually is (measured 2026-11-08, from one IP):
 *   · per-IP PER MODEL, not per-IP. Two quick calls to ONE model succeed, the
 *     third is HTTP 429; the same two calls to a DIFFERENT model succeed
 *     again straight away. Rotating 3 models gave 6 successful calls back to
 *     back where one model allowed 2, and a 20-request burst across 5 models
 *     landed exactly 10 OK (2 per model) in 4.7s.
 *   · the window is ~25s, not 60s. After 2 calls, one more succeeded again
 *     at 25s and was still refused at 15s and 20s.
 *  So the old "2 requests per 60s, 30s per host" rule was spending about a
 *  ninth of the real allowance. A model that just answered now rests 25s
 *  while its siblings carry the next turn — a second message 5s later still
 *  reaches OVH, on a different model, instead of being told to wait.
 *
 *  The budget is enforced per (host, model), which is why the map is keyed by
 *  `host::model`: same host + different model is a DIFFERENT budget.
 *
 *   · pollinations — ~1 request / 30-45s per IP; 35s sits inside that
 *   · ovhcloud     — 2 requests / 25s per (IP, model), re-checked below
 *   · puter        — no anonymous per-IP budget to protect
 */
export const RACER_COOLDOWN_MS = {
  pollinations: 35_000,
  ovhcloud: 25_000,
  puter: 0,
  llm7: 30_000,
  // Our proxy rotates upstreams server-side and its 429 handling is internal;
  // it has no per-IP budget of its own to protect.
  'amoji-proxy': 0,
} as const;

/** How many dispatches one (host, model) slot may spend inside its window.
 *  Measured on OVH: two quick calls to one model both succeed and only the
 *  THIRD is refused, so a single-shot window per 25s would leave half of each
 *  model's allowance on the table. The cap exists so a hot retry loop cannot
 *  burst straight into a 429. */
export const RACER_MAX_SENDS = {
  pollinations: 1,
  ovhcloud: 2,
  puter: Number.POSITIVE_INFINITY,
  llm7: 1,
  'amoji-proxy': Number.POSITIVE_INFINITY,
} as const;

export const RACER_BUDGET_MS = 14_000;
const KEYED_BUDGET_MS = 16_000;

/** Hard ceiling for one chat turn (owner 2026-12-08: "super slow").
 *  The old chain could spend 20s on a keyed brain + 14s on the free race + a
 *  second 14s "spare" attempt before the canned line (≈48s). One turn now
 *  gives every attempt only what is left of this budget, then says the
 *  failure honestly instead of making the owner wait through another lane.
 *  A slow-but-working model still streams: this bounds the TURN, not the
 *  length of a reply that has already started. */
export const TURN_BUDGET_MS = 20_000;

/** A news turn that lost its summary gets one more model attempt, but only
 *  while this much of the turn's budget is left — a retry must never turn a
 *  slow turn into a slower one (owner 2026-12-08: "super slow"). */
export const NEWS_SUMMARY_RETRY_MIN_MS = 5_000;

/** Attempt budget left in the turn, capped by the per-attempt ceiling. */
function attemptBudgetMs(deadline?: number, cap = RACER_BUDGET_MS): number {
  if (!deadline) return cap;
  return Math.max(0, Math.min(cap, deadline - Date.now()));
}

/** What every racer is asked to generate. */
export interface RacerRequestContext {
  system: string;
  messages: ChatMessage[];
  maxTokens: number;
}

/** How a racer reaches its host: an OpenAI-compatible POST, or an SDK call
 *  (Puter hands us an async iterator instead of a stream of bytes). */
export type RacerRequest =
  | { transport: 'http'; url: string; headers: Record<string, string>; body: Record<string, unknown> }
  | { transport: 'sdk'; sdk: 'puter'; messages: Array<{ role: string; content: string }> };

/** One racer = one (host, model) budget slot. Two racers may share a `host`
 *  when that host meters quota PER MODEL (OVH does); they must never share a
 *  `host` + `model` pair, because that spends one budget twice for nothing. */
export interface RacerSpec {
  id: string;
  /** owning endpoint. NOTE: a shared host does not mean an independent
   *  upstream — Pollinations and OVHcloud both land on OVH's inference, so
   *  they are two quotas on one upstream, not two companies. Puter is the
   *  only genuinely independent third. */
  host: string;
  /** model id sent to that host. `host::model` is the budget key, so it must
   *  be globally unique. */
  model: string;
  /** ms to wait after a dispatch to this (host, model) before dispatching
   *  again — the anonymous quota is counted per pair, not per host */
  cooldownMs: number;
  /** dispatches allowed per window; the measured allowance, so a fast retry
   *  cannot waste it and cannot burst past it either */
  maxSends: number;
  buildRequest: (ctx: RacerRequestContext) => RacerRequest;
  /** the spoken delta inside one stream part (SSE `data:` JSON or SDK chunk) */
  parseChunk: (payload: unknown) => string;
}

interface StreamChunk {
  choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
}

/** Speech delta from one OpenAI-compatible SSE payload — shared by every
 *  racer that speaks that shape, so nobody re-implements the parse. */
export function openAiDelta(payload: unknown): string {
  const j = payload as StreamChunk | null;
  return j?.choices?.[0]?.delta?.content ?? j?.choices?.[0]?.message?.content ?? '';
}

const chatBody = (
  model: string,
  { system, messages, maxTokens }: RacerRequestContext,
  extra: Record<string, unknown> = {},
): Record<string, unknown> => ({
  model,
  messages: [{ role: 'system', content: system }, ...messages],
  temperature: 0.7,
  // Tail cap: her replies are 1-3 cozy sentences, so the last seconds of a
  // reasoning-prone free model never bite real text.
  max_tokens: maxTokens,
  stream: true,
  ...extra,
});

const withSystem = (system: string, messages: ChatMessage[]) =>
  [{ role: 'system', content: system }, ...messages];

/** The free lane. One request per racer per turn, first token wins.
 *  r143 — OVH is expanded into one racer PER MODEL: its anonymous quota is
 *  metered per (IP, model), so N model racers give ~N x the turns before any
 *  of them is refused. The list below is therefore ordered "best Cantonese
 *  first, then speed", and `selectRacers` walks it in that order. */
export const FREE_RACERS: RacerSpec[] = [
  {
    id: 'pollinations',
    host: 'pollinations',
    model: POLLINATIONS_MODEL,
    cooldownMs: RACER_COOLDOWN_MS.pollinations,
    maxSends: RACER_MAX_SENDS.pollinations,
    buildRequest: (ctx) => ({
      transport: 'http',
      url: `${LANE_ORIGIN}/openai`,
      headers: { 'Content-Type': 'application/json' },
      // `reasoning_effort: low` skips the hidden chain so the first spoken
      // token arrives sooner. Pollinations accepts it; OVH answers 400, so
      // no OVH racer below may set it.
      body: chatBody(POLLINATIONS_MODEL, ctx, { reasoning_effort: 'low' }),
    }),
    parseChunk: openAiDelta,
  },
  // llm7.io — independent keyless host, CORS `*`, SSE. Two models = two
  // budgets, but `oneLlm7Max` lets only ONE of them race per turn: the free
  // allowance is token-metered, so firing both would spend it on one line.
  ...LLM7_MODELS.map((model, i): RacerSpec => ({
    id: i === 0 ? 'llm7' : `llm7-${model}`,
    host: 'llm7',
    model,
    cooldownMs: RACER_COOLDOWN_MS.llm7,
    maxSends: RACER_MAX_SENDS.llm7,
    buildRequest: (ctx) => ({
      transport: 'http',
      url: `${LLM7_ORIGIN}/v1/chat/completions`,
      headers: { 'Content-Type': 'application/json' },
      body: chatBody(model, ctx),
    }),
    parseChunk: openAiDelta,
  })),
  // Our own Cloudflare Worker proxy: a different egress IP and server-side
  // rotation for the same keyless upstreams. The body's `model` is ignored
  // there (the Worker picks the upstream); it still travels so the request
  // shape is the ordinary OpenAI one.
  {
    id: 'amoji-proxy',
    host: 'amoji-proxy',
    model: 'amoji-free-race',
    cooldownMs: RACER_COOLDOWN_MS['amoji-proxy'],
    maxSends: RACER_MAX_SENDS['amoji-proxy'],
    buildRequest: (ctx) => ({
      transport: 'http',
      url: LLM_PROXY_URL,
      headers: { 'Content-Type': 'application/json' },
      body: chatBody('amoji-free-race', ctx),
    }),
    parseChunk: openAiDelta,
  },
  // One OVH racer per verified-working model, best Cantonese first. Each has
  // its own quota, so they race side by side instead of queueing.
  ...OVH_MODELS.map((model, i): RacerSpec => ({
    id: i === 0 ? 'ovhcloud' : `ovhcloud-${model}`,
    host: 'ovhcloud',
    model,
    cooldownMs: RACER_COOLDOWN_MS.ovhcloud,
    maxSends: RACER_MAX_SENDS.ovhcloud,
    buildRequest: (ctx) => ({
      transport: 'http',
      url: `${OVH_ORIGIN}/v1/chat/completions`,
      // No Authorization header at all — the trial tier is anonymous, and a
      // placeholder (`Bearer no-key`) is answered with 403, so an SDK that
      // injects a dummy key silently kills this whole host.
      headers: { 'Content-Type': 'application/json' },
      body: chatBody(model, ctx),
    }),
    parseChunk: openAiDelta,
  })),
  {
    id: 'puter',
    host: 'puter',
    model: 'puter-auto',
    cooldownMs: RACER_COOLDOWN_MS.puter,
    maxSends: RACER_MAX_SENDS.puter,
    buildRequest: ({ system, messages }) => ({
      transport: 'sdk',
      sdk: 'puter',
      messages: withSystem(system, messages),
    }),
    parseChunk: (payload) => (payload as { text?: string } | null)?.text ?? '',
  },
];

// ---------- per-(host, model) cooldown ----------
// r2026-10-06.136 — keyless Puter racer plumbing (one of the FREE_RACERS
// above); declared here so the cooldown reset can clear the cached promise.
type PuterPart = { text?: string };
type PuterAI = { chat: (messages: unknown[], opts?: Record<string, unknown>) => Promise<AsyncIterable<PuterPart>> };
type PuterSDK = { ai: PuterAI };

/** The anonymity budget key. Quota is counted per model, so OVH sharing one
 *  host across three racers still gets three separate windows. */
export function racerKey(spec: Pick<RacerSpec, 'host' | 'model'>): string {
  return `${spec.host}::${spec.model}`;
}

/** Dispatch timestamps inside each (host, model)'s current window. A list,
 *  not one number, because OVH's allowance is TWO requests per window — a
 *  single timestamp could only enforce one, or none. */
const racerSends = new Map<string, number[]>();
// Puter's SDK promise, reset alongside the windows so a retry really retries.
let puterLoader: Promise<PuterSDK> | null = null;

/** The window this key is currently in, pruned to `cooldownMs` of history. */
function sendsInWindow(key: string, cooldownMs: number, at: number): number[] {
  const sends = racerSends.get(key) ?? [];
  const live = cooldownMs > 0 ? sends.filter((t) => at - t < cooldownMs) : sends;
  if (live.length !== sends.length) {
    if (live.length) racerSends.set(key, live); else racerSends.delete(key);
  }
  return live;
}

/** True while this (host, model) has spent its allowance for the window. */
export function racerCoolingDown(
  spec: Pick<RacerSpec, 'id' | 'host' | 'model' | 'cooldownMs' | 'maxSends'>,
  at: number = Date.now(),
): boolean {
  if (spec.cooldownMs <= 0) return false;
  const sends = sendsInWindow(racerKey(spec), spec.cooldownMs, at);
  return sends.length >= (spec.maxSends ?? 1);
}

/** Record a dispatch — or a 402/429, which spends the window's whole
 *  allowance — for this (host, model). Accepts a racer id for convenience;
 *  ids are unique per racer. */
export function markRacerSent(id: string, at: number = Date.now(), exhausted = false): void {
  const spec = FREE_RACERS.find((r) => r.id === id);
  const key = spec ? racerKey(spec) : id;
  if (exhausted && spec) {
    // A refusal means the rest of the allowance is gone too, so stamp the
    // window full instead of letting the next turn walk into another 429.
    const max = Number.isFinite(spec.maxSends) ? spec.maxSends : 1;
    racerSends.set(key, Array.from({ length: Math.max(max, 1) }, () => at));
    return;
  }
  const sends = (racerSends.get(key) ?? []).filter((t) => spec ? at - t < spec.cooldownMs : true);
  sends.push(at);
  racerSends.set(key, sends);
}

/** Test hook: clear every window (and conversation sticky brains). */
export function resetRacerCooldowns(): void {
  racerSends.clear();
  puterLoader = null;
  clearStickyOvh();
}

/** How many racers one turn should launch at once. One slot per HOST —
 *  Puter, our own proxy, llm7, Pollinations and one OVH model — so the wider
 *  lane list actually gets tried instead of the new hosts crowding the old
 *  ones out. Aliases on one host are still capped below (OVH, llm7), so this
 *  is five dispatches, not every budget slot the file knows about. */
export const RACERS_PER_TURN = 5;

/** Which racers may fire right now, best-first. */
export function eligibleRacers(at: number = Date.now()): RacerSpec[] {
  return FREE_RACERS.filter((r) => !racerCoolingDown(r, at));
}

export type SelectRacersOpts = {
  at?: number;
  /** Preferred OVH model order for this turn's situation. */
  preferOvh?: readonly OvhModelId[];
};

/**
 * The lanes this turn should actually race: the best few racers that are not
 * cooling down. Cooling lanes are skipped so their budget refills.
 *
 * Puter stays in the round when fresh (only independent racer). OVH is capped
 * to ONE model per turn — sticky / character home when fresh, otherwise the
 * next sibling — so a conversation does not hop brains mid-thread. Sibling
 * OVH models are the failover when the preferred lane is cooling, dead, or
 * slow in this region. llm7 is likewise capped to one model per turn because
 * its free allowance is token-metered, not per model.
 */
export function selectRacers(atOrOpts: number | SelectRacersOpts = Date.now()): RacerSpec[] {
  const opts: SelectRacersOpts = typeof atOrOpts === 'number' ? { at: atOrOpts } : atOrOpts;
  const at = opts.at ?? Date.now();
  const prefer = opts.preferOvh ?? preferOvhModels();
  const fresh = oneLlm7Max(oneOvhMax(rankForTurn(eligibleRacers(at), prefer), prefer));
  if (fresh.length >= RACERS_PER_TURN) return fresh.slice(0, RACERS_PER_TURN);
  // Already have a viable set (e.g. Puter + sticky OVH). Do not pull cooling
  // Pollinations / sibling OVH back in — that broke per-IP windows and could
  // hop the conversation onto another brain. Only when EVERY lane is cooling
  // do we fall through to the longest-idle spare.
  if (fresh.length > 0) return fresh;
  return [longestIdleRacer(at) ?? FREE_RACERS[0]!];
}

/** Newest dispatch to this slot, or -Infinity if it has never been asked. */
function lastSendOf(spec: Pick<RacerSpec, 'host' | 'model'>): number {
  const sends = racerSends.get(racerKey(spec));
  return sends?.length ? sends[sends.length - 1]! : -Infinity;
}

/** Index in the preference list; unknown models sort last. */
function ovhPreferRank(model: string, prefer: readonly OvhModelId[]): number {
  const i = prefer.indexOf(model as OvhModelId);
  return i < 0 ? prefer.length + 1 : i;
}

/** Best-first: Puter first (independent), then non-OVH, then OVH by preference. */
function rankForTurn(specs: RacerSpec[], prefer: readonly OvhModelId[]): RacerSpec[] {
  const puter = specs.filter((r) => r.host === 'puter');
  const ovh = specs
    .filter((r) => r.host === 'ovhcloud')
    .sort((a, b) => ovhPreferRank(a.model, prefer) - ovhPreferRank(b.model, prefer));
  const other = specs.filter((r) => r.host !== 'puter' && r.host !== 'ovhcloud');
  return [...puter, ...other, ...ovh];
}

/** At most one OVH racer: preferred when fresh, else the first sibling in order. */
export function oneOvhMax(specs: RacerSpec[], prefer: readonly OvhModelId[]): RacerSpec[] {
  const preferred = prefer[0];
  const preferredFresh = preferred
    ? specs.find((r) => r.host === 'ovhcloud' && r.model === preferred)
    : undefined;
  let keptOvh = false;
  const out: RacerSpec[] = [];
  for (const r of specs) {
    if (r.host !== 'ovhcloud') {
      out.push(r);
      continue;
    }
    if (preferredFresh) {
      if (r.model === preferred) out.push(r);
      continue;
    }
    if (!keptOvh) {
      out.push(r);
      keptOvh = true;
    }
  }
  return out;
}

/** At most one llm7 model per turn: its anonymous allowance is token-metered,
 *  not per model, so asking both would spend one turn's free tokens twice. */
export function oneLlm7Max(specs: RacerSpec[]): RacerSpec[] {
  let kept = false;
  const out: RacerSpec[] = [];
  for (const r of specs) {
    if (r.host !== 'llm7') {
      out.push(r);
      continue;
    }
    if (!kept) {
      out.push(r);
      kept = true;
    }
  }
  return out;
}

/** The cooling (host, model) that has been waiting longest — last resort. */
export function longestIdleRacer(at: number = Date.now()): RacerSpec | undefined {
  const cooling = FREE_RACERS.filter((r) => racerCoolingDown(r, at));
  if (!cooling.length) return FREE_RACERS[0];
  return cooling.reduce((oldest, r) => (lastSendOf(r) < lastSendOf(oldest) ? r : oldest));
}

let laneWarmed = false;
/** Fire-and-forget lane warm-up: GET /models keeps DNS+TLS+connection hot
 *  without touching the LLM queue. The proxy and llm7 get the same head start
 *  they would otherwise lose to Pollinations on the first turn. Best-effort;
 *  every ping aborts quietly at 6s and a failure is ignored. */
export function warmLane(): void {
  if (laneWarmed || typeof fetch === 'undefined') return;
  laneWarmed = true;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 6_000);
  const pings = [
    `${LANE_ORIGIN}/models`,
    `${LLM7_ORIGIN}/models`,
    LLM_PROXY_HEALTH_URL,
  ];
  void Promise.all(pings.map((url) =>
    fetch(url, { signal: ctl.signal, cache: 'no-store', mode: 'cors' })
      .catch(() => { /* warm-up is best-effort */ })
  )).finally(() => clearTimeout(timer));
}

// r126 — static hosts have no /api/chat. J-212: when no production API base is
// configured (GitHub Pages static export), skip the dead /api/chat probe on the
// very FIRST send instead of paying a guaranteed 404 round-trip. When a real
// server API is configured, probe once per session and remember a failure.
const NO_ROUTE_KEY = 'amoji.noApiRoute';
/** in-memory mirror for environments with no sessionStorage (private-mode
 *  quirks, tests) — the skip must hold for the session either way */
const noRouteMemory = { set: false };
export function shouldSkipServerProbe(): boolean {
  if (!productionApiBase()) return true;
  try { return sessionStorage.getItem(NO_ROUTE_KEY) === '1'; } catch { return noRouteMemory.set; }
}
export function markNoApiRoute(): void {
  noRouteMemory.set = true;
  try { sessionStorage.setItem(NO_ROUTE_KEY, '1'); } catch { /* in-memory only */ }
}

/**
 * J-211 — the static GitHub Pages build (and the app-store static export)
 * ships no `/api/chat` route at all. On those hosts the FIRST message used to
 * pay a dead network round-trip (`POST /api/chat` -> SW/404 on iPhone) before
 * falling back to the browser lane, which the owner felt as "the response is
 * super slow". Detect the static export upfront so the probe is skipped from
 * message one; a real Node host (no basePath, not github.io) still probes so a
 * live server keeps winning when one exists.
 */
export function isStaticPagesHost(): boolean {
  try {
    const host = typeof window !== 'undefined' ? String(window.location?.hostname ?? '').toLowerCase() : '';
    if (host.endsWith('.github.io')) return true;
  } catch { /* no window */ }
  return (process.env.NEXT_PUBLIC_BASE_PATH ?? '') === '/amoji-app';
}

/** True when `/api/chat` is known to be absent (static host or learned 404). */
export function shouldSkipApiProbeNow(): boolean {
  return shouldSkipServerProbe() || isStaticPagesHost();
}

/** Gateways (and the free shared queue) phrase money trouble a few ways. */
const CREDIT_RE = /not enough credit|insufficient (credit|balance|quota)|out of credit|quota exceeded|credit balance|余额不足|额度不足|額度不足/i;

/** The one-line history note shown when her brain degrades to the free lane. */
function degradedNote(spec: BrainSpec, lang?: string, credit = true): string {
  const name = spec.label;
  if (lang === 'zh') return fitAssistantReply(credit
    ? `（${name} 的额度用完了，我先自动切换到免费通道，之后你可以在设置里换回来。）`
    : `（${name} 连不上，我先自动切换到免费通道，之后你可以在设置里换回来。）`, 'zh');
  if (lang === 'ja') return credit
    ? `（${name}のクレジットが不足したため、無料チャンネルに切り替えました。設定で元に戻せます。）`
    : `（${name}に接続できないため、無料チャンネルに切り替えました。設定で元に戻せます。）`;
  if (lang === 'en') return credit
    ? `(${name} is out of credit — I've switched to the free lane. You can switch back in Settings.)`
    : `(${name} is unreachable — I've switched to the free lane. You can switch back in Settings.)`;
  return credit
    ? `（${name} 嘅額度用晒喇，我自動轉咗去免費通道，之後你可以喺設定度換返。）`
    : `（${name} 連唔上，我自動轉咗去免費通道，之後你可以喺設定度換返。）`;
}

/** The one-line note when the free lane itself is too slow and she goes local. */
function slowLaneNote(lang?: string): string {
  if (lang === 'zh') return fitAssistantReply('（免费通道这会儿有点慢，我先用最快速度陪你聊着——之后会自动恢复。）', 'zh');
  if (lang === 'ja') return '（無料チャンネルが少し混んでいるみたい、いまは最速でおしゃべりするね——あとで自動的に戻るよ。）';
  if (lang === 'en') return '(The free lane is a bit slow right now — I\'m answering at full speed instead; it recovers on its own.)';
  return '（免費通道而家有啲慢，我先用最快速度陪住你傾——之後會自動回復㗎。）';
}

let slowLaneNoted = false;
function noteSlowLane(lang?: string): void {
  if (slowLaneNoted) return;
  slowLaneNoted = true;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('amoji:brain-degraded', { detail: slowLaneNote(lang) }));
  }
}

/**
 * The instant local lane's DEAD-BRAIN bank — one honest line per locale,
 * spoken register, statement-only, never an interview.
 *
 * Owner 2026-12-10: the lane answered a dead model with 「我喺度㗎，慢慢嚟——
 * 唔使急。」 — canned comfort that sounds like her opinion, for a turn where
 * nothing was thinking. A failed turn must say it failed. The old bank was
 * also what owner 2026-12-07 heard for 講個笑話 / 跳隻舞; that gate is
 * `expectsConcreteAnswer()` (still: these lines only answer `kind: 'none'`).
 *
 * J-089: the words now name the connection failure in the owner's voice —
 * short, no blame, no repeated apology, and never a claim that she is merely
 * being patient or waiting. The bank/modulo mechanism is unchanged; the
 * `failed: '<reason>'` metadata still rides the result.
 */
export const FALLBACK_BANKS: Record<string, string[]> = {
  yue: [
    '我而家連唔到大腦，等一陣再問我。',
  ],
  zh: [
    '我現在連不上大腦，等一下再問我。',
  ],
  ja: [
    'いま頭につながらないの。ちょっと待ってから聞いてね。',
  ],
  en: [
    "Can't reach my brain — ask me again in a bit.",
  ],
};

type FallbackLang = 'yue' | 'zh' | 'ja' | 'en';

function asFallbackLang(lang?: string): FallbackLang {
  if (lang === 'zh' || lang === 'ja' || lang === 'en') return lang;
  return 'yue';
}

/** Stable seed so the same ask picks the same local joke / story / ditty. */
function fallbackSeed(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) {
    h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/** A real tale from the bundled public-domain bank (no parallel copy). */
function localStory(lastUser: string, lang: FallbackLang): string {
  const named = detectLibraryLength(lastUser);
  const seed = fallbackSeed(lastUser);
  if (named) {
    return formatTaleForSpeech(pickClassicFairyTaleForLength(named, seed), lang);
  }
  const pool = talesForLength('medium');
  const tale = pool[seed % pool.length] ?? pool[0]!;
  return formatTaleForSpeech(tale, lang);
}

/**
 * Last-resort reply that keeps the conversation alive at zero latency.
 *
 * Owner 2026-12-07 (third report of this shape): a content ask must never be
 * answered with presence. Order:
 *   1. performance → real local content (joke / dance / ditty / short tale)
 *   2. information → real local time, or an honest line when live data is out
 *   3. question    → an honest failure line, because nothing is thinking
 *   4. none        → `FALLBACK_BANKS`, one honest dead-brain line per locale
 *                    (never comfort that pretends she is merely waiting)
 *
 *  Owner 2026-12-08: "Seems the LLM super dumb and super slow too" — enough
 *  back-to-back turns came back as 「我喺度㗎 / 慢慢嚟 / 唔使急」 that it read
 *  as her opinion. A canned comfort bank is never an answer to a question,
 *  so the failure is now said plainly (brief apology) and attributed in the
 *  chat via `amoji:brain-degraded`. Dance is still answered as a dance.
 *  J-089 (2026-12-10) removed the comfort wording from the last bank too; even
 *  a greeting now hears that the brain could not be reached.
 */
function localFallbackReplyRaw(
  lastUser: string,
  lang?: string,
  failure: ReplyFailureReason = 'unreachable',
): ClientChatResult {
  const hints = analyzeText(lastUser) as Record<string, number>;
  const L = asFallbackLang(lang);
  const intent = expectsConcreteAnswer(lastUser);
  const seed = fallbackSeed(lastUser);
  const profileTurn = serveAdultProfileTurn({ text: lastUser, lang: L });
  if (profileTurn) {
    return { reply: profileTurn.line, emotionHints: { ...hints, ...profileTurn.hints } };
  }
  const localTurn = serveCompanionLocalTurn({ text: lastUser, lang: L });
  if (localTurn) {
    return { reply: localTurn.line, emotionHints: { ...hints, ...localTurn.hints } };
  }
  const localLib = serveLocalLibraryTurn({ text: lastUser, lang: L, rotationIndex: seed });
  if (localLib) {
    return { reply: localLib.line, emotionHints: { ...hints, ...localLib.hints } };
  }
  const bookLine = serveBookRecommendationTurn(lastUser, L, seed);
  if (bookLine) {
    return { reply: bookLine, emotionHints: { ...hints, joy: 0.42 } };
  }

  if (intent.kind === 'performance' && intent.performance) {
    switch (intent.performance) {
      case 'joke':
        return {
          // Length from the user's words; unspecified asks default to medium.
          // Shuffled per-length deck so a joke does not repeat until that
          // length's bank has been told.
          reply: nextLibraryJoke(L, lastUser),
          emotionHints: { ...hints, joy: Math.max(hints.joy ?? 0, 0.72) },
        };
      // Owner 2026-12-07: 跳隻舞 must never answer 我喺度㗎 / 慢慢嚟.
      case 'dance':
        return { reply: danceReplyLine(L), emotionHints: hints };
      case 'sing':
        return {
          reply: pickSongForLength(L, seed, lastUser).join(' '),
          emotionHints: { ...hints, joy: Math.max(hints.joy ?? 0, 0.8) },
        };
      case 'story':
        return {
          reply: localStory(lastUser, L),
          emotionHints: { ...hints, love: Math.max(hints.love ?? 0, 0.65) },
        };
    }
  }

  if (intent.kind === 'information') {
    if (intent.information === 'time') {
      return { reply: answerTimeAsk(lastUser, L) ?? spokenWorldClock(L), emotionHints: hints };
    }
    return { reply: concreteWaitLine(intent.information === 'news' ? 'news' : 'weather', L), emotionHints: hints };
  }

  // J-069 (2026-12-07) still owns a greeting or a feeling: warmth is the right
  // answer there. J-073 (2026-12-08) owns everything else — a question with no
  // model answer says the model failed instead of borrowing that warmth, which
  // is what made the same three lines read as her opinion.
  if (intent.kind === 'question') {
    // J-222 (owner 2026-12-26): a slow/timed-out turn says it is not working
    // and asks him to ask again or ask a new question; other failures keep the
    // established honest model-failure apology.
    return {
      reply: failure === 'timeout' ? replyTimeoutLine(lang) : brainFailureLine(lang),
      emotionHints: hints,
      failed: failure,
    };
  }

  const bank = FALLBACK_BANKS[L] ?? FALLBACK_BANKS.yue!;
  const line = bank[(lastUser.length + bank.length) % bank.length]!;
  return { reply: line, emotionHints: hints, failed: failure };
}

export function localFallbackReply(
  lastUser: string,
  lang?: string,
  failure: ReplyFailureReason = 'unreachable',
): ClientChatResult {
  const out = localFallbackReplyRaw(lastUser, lang, failure);
  // zh banks are authored in Simplified, so fit their script; yue banks are
  // already authored in Traditional Cantonese (伙記 / 吓) and must stay verbatim.
  return { ...out, reply: lang === 'zh' ? fitAssistantReply(out.reply, 'zh') : out.reply };
}

/** Per-turn failure note cadence — one visible note per reason per window. */
const FAILURE_NOTE_WINDOW_MS = 45_000;
let lastFailureNoteAt = 0;
let lastFailureNoteReason: ReplyFailureReason | null = null;
/** Test hook: forget the note cadence between cases. */
export function resetBrainFailureNotes(): void {
  lastFailureNoteAt = 0;
  lastFailureNoteReason = null;
}

/** Attribute a failed turn: one visible note (same language) + a console log.
 *  The note is de-duplicated per reason inside a short window so five failed
 *  turns don't stack five identical notes, but a failure is never silent. */
function noteBrainFailure(reason: ReplyFailureReason, lang?: string): void {
  if (typeof console !== 'undefined') {
    console.warn(`[amoji] brain failure: ${reason}`);
  }
  const now = Date.now();
  if (lastFailureNoteReason === reason && now - lastFailureNoteAt < FAILURE_NOTE_WINDOW_MS) return;
  lastFailureNoteAt = now;
  lastFailureNoteReason = reason;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('amoji:brain-degraded', { detail: brainFailureNote(lang) }));
  }
}

interface Racer {
  /** resolves on the first content token; rejects if the stream errors first */
  first: Promise<void>;
  /** resolves with the full accumulated text (rejects on mid-stream errors) */
  finish: () => Promise<string>;
  abort: () => void;
}

// r2026-10-06.136 — keyless Puter racer: puter.ai.chat needs NO API key and
// works worldwide; the SDK script loads lazily on the first call (8s ceiling).
// r142 — it is now just one of the FREE_RACERS and its request comes from its
// spec's buildRequest, so the loader only has to hand back the SDK.
export function loadPuter(): Promise<PuterSDK> {
  if (puterLoader) return puterLoader;
  puterLoader = new Promise<PuterSDK>((resolve, reject) => {
    const w = typeof window === 'undefined' ? undefined : window as unknown as { puter?: PuterSDK };
    if (w?.puter) { resolve(w.puter); return; }
    if (typeof document === 'undefined') { puterLoader = null; reject(new Error('no dom')); return; }
    const s = document.createElement('script');
    s.src = PUTER_SDK_URL;
    const timer = setTimeout(() => { puterLoader = null; reject(new Error('puter sdk timeout')); }, 8_000);
    s.onload = () => {
      clearTimeout(timer);
      const sdk = (window as unknown as { puter?: PuterSDK }).puter;
      if (sdk) resolve(sdk); else { puterLoader = null; reject(new Error('puter sdk missing')); }
    };
    s.onerror = () => { clearTimeout(timer); puterLoader = null; reject(new Error('puter sdk failed')); };
    document.head.appendChild(s);
  });
  return puterLoader;
}

/**
 * One streaming attempt for one racer spec. Both transports share the same
 * contract (`first` on the first token, `finish` with the full text) so a race
 * can treat them identically. `gate` decides whether an emit may reach the UI
 * (the race uses it so a losing racer can't scribble into the winner's bubble
 * after the decision). Aborts cleanly on `abort()` and on the budget timer;
 * every rejection is funnelled into `first` so a race can observe failures.
 */
function launchSpecRacer(
  spec: RacerSpec,
  ctx: RacerRequestContext,
  gate: (emit: () => void) => void,
  budgetMs: number,
  onPartial?: (text: string) => void,
): Racer {
  const req = spec.buildRequest(ctx);
  // Only a real dispatch spends an anonymous slot, and it spends the slot of
  // this (host, model) — a sibling model on the same host keeps its own.
  markRacerSent(spec.id);
  const ctl = new AbortController();
  let abortedByCaller = false;
  let fired = false;
  let report: (e?: Error) => void = () => {};
  const first = new Promise<void>((resolve, reject) => {
    report = (e?: Error) => {
      if (fired) return;
      fired = true;
      if (e) reject(e); else resolve();
    };
  });
  // silenced here; a race attaches its own handlers (or doesn't care)
  void first.catch(() => {});
  const timer = setTimeout(() => {
    ctl.abort();
    report(new Error(`${spec.id} too slow`));
  }, budgetMs);
  let text = '';
  const note = (delta: string) => {
    if (!delta) return;
    text += delta;
    gate(() => onPartial?.(text));
    report();
  };
  const done = (async () => {
    try {
      if (req.transport === 'sdk') {
        const sdk = await loadPuter();
        if (ctl.signal.aborted) throw new Error(`${spec.id} aborted`);
        const res = await sdk.ai.chat(req.messages, { stream: true });
        // Manual next() so no tsconfig async-iteration flag is required.
        const iter = res[Symbol.asyncIterator]();
        for (;;) {
          if (ctl.signal.aborted) throw new Error(`${spec.id} aborted`);
          const step = await iter.next();
          if (step.done) break;
          note(spec.parseChunk(step.value));
        }
      } else {
        const res = await fetch(req.url, {
          method: 'POST',
          headers: req.headers,
          signal: ctl.signal,
          body: JSON.stringify(req.body),
        });
        if (!res.ok) {
          // r.27 — read the error body: an out-of-credit gateway gets a clear
          // signal instead of a bare status code. 402/429 mean this slot's
          // anonymous allowance is gone, so its window restarts from now —
          // and it is stamped FULL, because a refusal promises nothing about
          // the rest of the allowance.
          let body = '';
          try { body = await res.text(); } catch { /* unreadable — ignore */ }
          if (res.status === 402 || res.status === 429) markRacerSent(spec.id, Date.now(), true);
          if (CREDIT_RE.test(body)) throw new Error(`${spec.id} out of credit`);
          throw new Error(`${spec.id} ${res.status}`);
        }
        // Some endpoints ignore `stream` and answer with plain JSON.
        if (!(res.headers.get('content-type') ?? '').includes('text/event-stream') || !res.body) {
          const data = (await res.json()) as { choices?: Array<{ message: { content: string } }> };
          const content = data.choices?.[0]?.message.content ?? '';
          if (!content.trim()) throw new Error(`${spec.id} empty`);
          note(content);
          return content;
        }
        await readEventStream(res, spec.parseChunk, (accumulated) => {
          text = accumulated;
          gate(() => onPartial?.(text));
          report();
        });
      }
      if (!text.trim()) throw new Error(`${spec.id} empty`);
      return text;
    } catch (e) {
      if (!abortedByCaller) report(e instanceof Error ? e : new Error(`${spec.id} failed`));
      throw e;
    } finally {
      clearTimeout(timer);
    }
  })();
  // silenced here; finish() re-awaits it for the winner, losers drop it
  void done.catch(() => {});
  return {
    first,
    finish: () => done,
    abort: () => {
      abortedByCaller = true;
      ctl.abort();
      report(new Error(`${spec.id} aborted`));
    },
  };
}

/** Pump an OpenAI-compatible SSE body through `onText` (which receives the
 *  text accumulated so far), returning the whole reply. Shared by the keyed
 *  brains and the host racers so the parse lives in exactly one place. */
async function readEventStream(
  res: Response,
  parse: (payload: unknown) => string,
  onText: (accumulated: string) => void,
): Promise<string> {
  let text = '';
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let eof = false;
  while (!eof) {
    const chunk = await reader.read();
    eof = chunk.done;
    if (chunk.value) buf += decoder.decode(chunk.value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') { eof = true; break; }
      try {
        const delta = parse(JSON.parse(payload));
        if (delta) { text += delta; onText(text); }
      } catch { /* partial JSON line — keep buffering */ }
    }
  }
  return text;
}

/**
 * One streaming attempt for one model. `gate` decides whether an emit may
 * reach the UI (the race uses it so a losing racer can't scribble into the
 * winner's bubble after the decision). Aborts cleanly on `abort()` and on
 * the budget timer; all rejections are funnelled into `first` as well so a
 * race can observe failures.
 */
function launchRacer(
  spec: BrainSpec,
  model: string,
  key: string,
  system: string,
  messages: ChatMessage[],
  gate: (emit: () => void) => void,
  budgetMs: number,
  onPartial?: (text: string) => void,
  maxTokens = 280,
): Racer {
  const ctl = new AbortController();
  let fired = false;
  let report: (e?: Error) => void = () => {};
  const first = new Promise<void>((resolve, reject) => {
    report = (e?: Error) => {
      if (fired) return;
      fired = true;
      if (e) reject(e); else resolve();
    };
  });
  // silenced here; a race attaches its own handlers (or doesn't care)
  void first.catch(() => {});
  const timer = setTimeout(() => {
    ctl.abort();
    report(new Error(`${model} too slow`));
  }, budgetMs);
  let text = '';
  const done = (async () => {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (key) headers.Authorization = `Bearer ${key}`;
      if (spec.id === 'openrouter') {
        headers['HTTP-Referer'] = 'https://amoji.app';
        headers['X-Title'] = 'Amoji';
      }
      const res = await fetch(`${spec.baseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        signal: ctl.signal,
        body: JSON.stringify({
          model,
          messages: [{ role: 'system', content: system }, ...messages],
          temperature: 0.7,
          // Provider-specific extras. The keyless lane is a reasoning model and
          // low effort skips the long hidden chain so the first spoken token
          // arrives sooner; Z.ai needs its documented thinking-off switch instead
          // (see brainBodyExtras) or the GLM-4.7 chain blows the keyed budget.
          ...brainBodyExtras(spec.id),
          // Tail cap. Recipes need room for numbered steps; ordinary replies stay short.
          max_tokens: maxTokens,
          stream: true,
        }),
      });
      if (!res.ok) {
        // r.27 — read the error body: an out-of-credit gateway gets a clear
        // signal (so it can be parked) instead of a bare status code
        let body = '';
        try { body = await res.text(); } catch { /* unreadable — ignore */ }
        if (CREDIT_RE.test(body)) throw new Error(`${model} out of credit`);
        throw new Error(`${model} ${res.status}`);
      }
      // Some endpoints ignore `stream` and answer with plain JSON.
      if (!(res.headers.get('content-type') ?? '').includes('text/event-stream') || !res.body) {
        const data = (await res.json()) as { choices?: Array<{ message: { content: string } }> };
        const content = data.choices?.[0]?.message.content ?? '';
        if (!content.trim()) throw new Error(`${model} empty`);
        gate(() => onPartial?.(content));
        report();
        return content;
      }
      text = await readEventStream(res, openAiDelta, (accumulated) => { gate(() => onPartial?.(accumulated)); report(); });
      if (!text.trim()) throw new Error(`${model} empty`);
      return text;
    } catch (e) {
      report(e instanceof Error ? e : new Error(`${model} failed`));
      throw e;
    } finally {
      clearTimeout(timer);
    }
  })();
  // silenced here; finish() re-awaits it for the winner, losers drop it
  void done.catch(() => {});
  return { first, finish: () => done, abort: () => ctl.abort() };
}

/** Keyed providers: one stream, tight budget, fail fast. */
async function streamCompletion(
  spec: BrainSpec,
  key: string,
  system: string,
  messages: ChatMessage[],
  onPartial?: (text: string) => void,
  maxTokens = 280,
  deadline?: number,
  signal?: AbortSignal,
): Promise<string> {
  if (signal?.aborted) throw new Error(`${spec.model} aborted`);
  const budget = attemptBudgetMs(deadline, KEYED_BUDGET_MS);
  if (budget <= 0) throw new Error(`${spec.model} too slow`);
  const racer = launchRacer(spec, spec.model, key, system, messages, (emit) => emit(), budget, onPartial, maxTokens);
  const onAbort = () => racer.abort();
  if (signal) signal.addEventListener('abort', onAbort, { once: true });
  try {
    await racer.first;
    return await racer.finish();
  } finally {
    signal?.removeEventListener('abort', onAbort);
  }
}

/** Free lane: race the freshest few racers, first token wins, losers aborted.
 *  r142 — no longer takes a BrainSpec: the racers are host specs, so this can
 *  no longer accidentally fire two requests at one provider's budget.
 *  r143 — a racer is one (host, model) budget slot, not one company, so a
 *  turn can legitimately include several OVH models at once. */
export type RaceFreeLanesOpts = {
  characterId?: string;
  conversationKey?: string;
  /** Epoch ms after which this turn must stop trying lanes. */
  deadline?: number;
  /** J-212: caller cancellation (the other lane won or the turn went stale). */
  signal?: AbortSignal;
};

export async function raceFreeLanes(
  system: string,
  messages: ChatMessage[],
  onPartial?: (text: string) => void,
  maxTokens = 280,
  raceOpts?: RaceFreeLanesOpts,
): Promise<string> {
  const ctx: RacerRequestContext = { system, messages, maxTokens };
  const signal = raceOpts?.signal;
  if (signal?.aborted) throw new Error('aborted');
  const conversationKey = raceOpts?.conversationKey ?? conversationBrainKey(raceOpts?.characterId);
  const preferOvh = preferOvhModels({ characterId: raceOpts?.characterId, conversationKey });
  // One OVH brain per conversation when healthy; siblings only on failover
  // (cooling / dead / slow in this region). Puter + Pollinations still race
  // as independent quotas beside that sticky OVH slot.
  const lanes = selectRacers({ preferOvh });
  if (!lanes.length) throw new Error('no free lane available');
  const budget = attemptBudgetMs(raceOpts?.deadline);
  if (budget <= 0) throw new Error('every free lane too slow');
  try {
    return await launchRace(lanes, ctx, onPartial, conversationKey, budget, signal);
  } catch (err) {
    if (signal?.aborted) throw err;
    // Every FRESH lane failed. Borrow the (host, model) that has been cooling
    // longest only when the turn still has time left — a second full timeout
    // is what made a failed reply feel "super slow" (owner 2026-12-08).
    const spareBudget = attemptBudgetMs(raceOpts?.deadline);
    const tried = new Set(lanes.map((r) => r.id));
    const spare = longestIdleRacer();
    if (!spare || tried.has(spare.id) || !(err instanceof Error) || spareBudget < 4_000) throw err;
    return launchRace([spare], ctx, onPartial, conversationKey, spareBudget, signal);
  }
}

/** One round: launch these lanes, first token wins, losers are aborted. */
async function launchRace(
  lanes: RacerSpec[],
  ctx: RacerRequestContext,
  onPartial?: (text: string) => void,
  conversationKey?: string,
  budgetMs = RACER_BUDGET_MS,
  signal?: AbortSignal,
): Promise<string> {
  if (signal?.aborted) throw new Error('aborted');
  // gate: before the decision everyone may paint (a loser delta gets
  // overwritten by the winner's own accumulation on the next token);
  // after it, only the winner's tokens reach the bubble
  let leader = -1;
  const racers = lanes.map((lane, i) =>
    launchSpecRacer(lane, ctx, (emit) => {
      if (leader === -1 || leader === i) emit();
    }, budgetMs, onPartial),
  );
  const onAbort = () => racers.forEach((r) => r.abort());
  if (signal) {
    if (signal.aborted) {
      onAbort();
      throw new Error('aborted');
    }
    signal.addEventListener('abort', onAbort, { once: true });
  }
  let winIdx: number;
  try {
    winIdx = await Promise.any(racers.map((r, i) => r.first.then(() => i)));
  } catch (err) {
    racers.forEach((r) => r.abort());
    signal?.removeEventListener('abort', onAbort);
    throw err instanceof Error ? err : new Error('every free lane failed');
  }
  leader = winIdx;
  racers.forEach((r, j) => { if (j !== winIdx) r.abort(); });
  const winner = lanes[winIdx]!;
  // Pin the conversation to the OVH model that actually answered — including
  // failover onto a sibling when the home / sticky lane was dead or slow.
  if (conversationKey && winner.host === 'ovhcloud'
    && (OVH_MODELS as readonly string[]).includes(winner.model)) {
    setStickyOvh(conversationKey, winner.model as OvhModelId);
  }
  try {
    const text = await racers[winIdx]!.finish();
    if (!text.trim()) throw new Error(`${winner.id} empty`);
    return text;
  } finally {
    signal?.removeEventListener('abort', onAbort);
  }
}

/** J-235 — resolve a role model ref against the existing free racers only. */
function matchRoleRacer(ref: RoleModelRef | undefined, role: ReplyRoleId): RacerSpec | null {
  if (!ref?.model) return null;
  if (ref.host) {
    return FREE_RACERS.find((r) => r.host === ref.host && r.model === ref.model) ?? null;
  }
  const matches = FREE_RACERS.filter((r) => r.model === ref.model);
  if (!matches.length) return null;
  const defaultHost = ROLE_MODEL_DEFAULTS[role]?.host;
  return matches.find((r) => r.host === defaultHost) ?? matches[0]!;
}

/** Ordered, deduped existing racers for one role (override → default → fallbacks). */
function roleRacersFor(role: ReplyRoleId, models: RoleModelPlan): RacerSpec[] {
  const refs: RoleModelRef[] = [
    models[role],
    ROLE_MODEL_DEFAULTS[role],
    ...ROLE_MODEL_FALLBACKS[role],
    ...ROLE_MODEL_GLOBAL_FALLBACKS,
  ];
  const seen = new Set<string>();
  const out: RacerSpec[] = [];
  for (const ref of refs) {
    const spec = matchRoleRacer(ref, role);
    if (!spec || seen.has(spec.id) || racerCoolingDown(spec)) continue;
    seen.add(spec.id);
    out.push(spec);
  }
  // If every candidate is cooling down, borrow the longest-idle existing racer.
  if (!out.length) {
    const spare = longestIdleRacer();
    if (spare) out.push(spare);
  }
  return out;
}

/**
 * J-235 — run one role on the keyless free lane. Unlike J-212's race, a role
 * sends ONE request to its primary model; a single fresh sibling is tried
 * only when that primary fails immediately (never a 5-racer stampede per role).
 */
async function roleFreeLane(
  role: ReplyRoleId,
  system: string,
  messages: ChatMessage[],
  onPartial: ((text: string) => void) | undefined,
  maxTokens: number,
  raceOpts: RaceFreeLanesOpts | undefined,
  models: RoleModelPlan,
): Promise<string> {
  const ctx: RacerRequestContext = { system, messages, maxTokens };
  const signal = raceOpts?.signal;
  if (signal?.aborted) throw new Error('aborted');
  const candidates = roleRacersFor(role, models);
  if (!candidates.length) throw new Error(`no ${role} role lane available`);
  const conversationKey = raceOpts?.conversationKey ?? conversationBrainKey(raceOpts?.characterId);
  let lastErr: unknown;
  for (const spec of candidates.slice(0, 2)) {
    if (signal?.aborted) throw new Error('aborted');
    const budget = attemptBudgetMs(raceOpts?.deadline, RACER_BUDGET_MS);
    if (budget <= 0) break;
    try {
      return await launchRace([spec], ctx, onPartial, conversationKey, budget, signal);
    } catch (err) {
      lastErr = err;
      if (signal?.aborted) throw err;
      // A slow primary already spent its role budget; only an immediate
      // failure leaves enough time for the one sibling retry.
      if (attemptBudgetMs(raceOpts?.deadline, RACER_BUDGET_MS) < 1_200) break;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(`${role} role lane failed`);
}

/** Strip the trailing emotion tag → final chat result. Exported for tests. */
export function finishReply(content: string, opts?: { detailed?: boolean; world?: string; language?: string; characterId?: string | null }): ClientChatResult {
  const hints = parseEmotionHints(content) as Record<string, number>;
  // Strip the machine tag, display chrome, then banned giggle tokens so neither
  // the bubble nor TTS can reintroduce hehe/haha/hey-hey (laughs = SFX only).
  const cleaned = stripLaughTokens(
    cleanForDisplay(content.replace(/\[emotion:\{[^}]*\}\]/g, '')),
  );
  const shaped = shapeCompanionReply(cleaned, {
    detailed: opts?.detailed,
    world: opts?.world,
    language: opts?.language,
  });
  // J-198 / Rule 49: a model promise to play commercial music never reaches
  // the bubble or TTS.
  const guarded = guardCommercialSongReply(shaped, {
    lang: opts?.language,
    characterId: opts?.characterId,
  });
  const reply = preferSelectedScript(guarded, opts?.language);
  return { reply: reply || '…', emotionHints: hints };
}

interface SanityContext {
  language?: string;
  persona?: string;
  characterId?: string | null;
  lastUser: string;
  detailed: boolean;
  contentContinuing?: boolean;
  martialKind?: MartialFlowKind | null;
  martialArmed?: boolean;
}

function sanityOpts(ctx: SanityContext) {
  return {
    language: ctx.language,
    persona: ctx.persona,
    lastUser: ctx.lastUser,
    detailed: ctx.detailed,
  };
}

async function streamModelReply(
  spec: ReturnType<typeof pickBrain>['spec'],
  key: string,
  system: string,
  messages: ChatMessage[],
  onPartial: ClientChatOptions['onPartial'],
  maxTokens: number,
  raceOpts?: RaceFreeLanesOpts,
): Promise<string> {
  return spec.id === 'pollinations'
    ? raceFreeLanes(system, messages, onPartial, maxTokens, raceOpts)
    : streamCompletion(spec, key, system, messages, onPartial, maxTokens, raceOpts?.deadline, raceOpts?.signal);
}

function packageReply(
  content: string,
  ctx: SanityContext & { world?: string; worldSpoken?: string; story?: boolean; contentContinuing?: boolean; webSummarized?: boolean },
): ClientChatResult {
  const done = finishReply(content, {
    detailed: ctx.detailed,
    world: ctx.world,
    language: ctx.language,
    characterId: ctx.characterId,
  });
  // Ability/showcase invites stay idle-only — strip offtopic tack-ons even on
  // rich/long paths (exception never authorizes dance-on-Jupiter).
  const cleaned = stripOffTopicAbilityTacks(done.reply, ctx.lastUser) || done.reply;
  const capped = ctx.story
    ? cleaned
    : ctx.contentContinuing
      ? capSpokenQuestions(cleaned, 0)
      : capCompanionReplyQuestions(cleaned, ctx.lastUser);
  // Owner 2026-11-23: "it will repeat my question before answering." A
  // free model read-back satisfies "acknowledge their last message" but sounds
  // broken aloud; drop a leading restatement of THEIR question so she answers
  // directly. Empathy that names a feeling/detail is not a read-back.
  const direct = stripQuestionReadBack(capped, ctx.lastUser);
  // Never reintroduce topic-menu / history-resume / filler-nonsense asks.
  const scrubbed = scrubCompanionSpoken(direct);
  // J-217: a web-lookup-only turn gets its answer from the LLM (or its own
  // graceful degradation). The old `worldSpoken` value there is the internal
  // web-summary failure disclaimer — never let it override/display.
  const worldSpoken = isSearchOnlyWorld(ctx.world) ? '' : (ctx.worldSpoken?.trim() ?? '');
  const factsTurn = Boolean(worldSpoken)
    || /\b(?:Weather|Light news|Recent news)\s*:/i.test(ctx.world ?? '')
    || isWebSearchWorld(ctx.world);
  const newsTurn = /\b(?:Light|Recent) news\b[^:\n]*:/i.test(ctx.world ?? '');
  const spoken = ctx.story || ctx.contentContinuing || factsTurn
    ? scrubbed
    : withQuestion(scrubbed, ctx.language);
  let reply = preferLiveReply(spoken, ctx.world, worldSpoken, ctx.language);
  if (factsTurn && worldSpoken) {
    // Owner 2026-12-08 / Rule 2: the deterministic news line is feed text,
    // not her summary. Never speak it as the answer to a news turn.
    reply = newsTurn ? scrubLiveFactsSpoken(reply || '') : scrubLiveFactsSpoken(reply || worldSpoken);
    if (!reply.trim()) reply = newsTurn ? newsSummaryFailedLine(ctx.language) : scrubLiveFactsSpoken(worldSpoken);
  } else {
    reply = scrubCompanionSpoken(reply);
  }
  if (contentReplyIsTeaser(reply, ctx.lastUser, ctx.world) && worldSpoken) {
    reply = newsTurn ? newsSummaryFailedLine(ctx.language) : scrubLiveFactsSpoken(worldSpoken);
  }
  if (ctx.martialKind) {
    reply = scrubUnsyncedMartialProse(
      reply,
      ctx.martialKind,
      ctx.martialArmed ?? false,
      (ctx.language ?? 'en') as ExLang,
    );
  }
  // Owner 2026-11-29: a live web lookup must be told in her own words. If the
  // model copied the page text (long verbatim run, bullets, nav/cookie tokens,
  // a domain), replace it with an honest "I couldn't summarise that" line —
  // never read the raw page aloud and never claim she cannot search.
  // A search miss carries no source text to guard against; keep the model's
  // natural graceful answer instead of letting the guard swap in recapFailedLine.
  const webSource = worldHasSearchMiss(ctx.world) ? '' : searchSourceFromWorld(ctx.world);
  // Widened Rule 2 (owner 2026-12-05) + owner 2026-12-08 ("LLM super dumb"):
  // a news fact line is fetched story text too. The guard now runs on EVERY
  // news turn (not only when `worldSpoken` is missing), because a model reply
  // that copies the feed must never be spoken as her summary either.
  const newsSource = newsSourceFromWorld(ctx.world);
  const guardSource = webSource || newsSource;
  // J-218: a second-pass LLM summary (or a pre-summarized world block) is
  // already clean, filtered speech-ready text — not raw scraped page text.
  // The anti-recitation guard exists to stop raw-page dumps; when the answer
  // echoes a cleaned summary, do not falsely reject it with `recapFailedLine`.
  if (guardSource && !ctx.webSummarized) {
    const guarded = guardSpokenSummary(
      reply,
      guardSource,
      ctx.language,
      newsSource ? newsSummaryFailedLine(ctx.language) : undefined,
    );
    if (guarded.rejected) reply = guarded.reply;
  }
  // J-200: a profile/look answer never ships as a software-companion / no-body dodge.
  if (isProfileDeflection(reply, ctx.lastUser)) reply = plainProfileRefusal(ctx.language);
  // Final Rule-49 belt: no post-processing step may leave a commercial-song
  // promise in the reply.
  reply = guardCommercialSongReply(reply, { lang: ctx.language, characterId: ctx.characterId });
  return { ...done, reply };
}


/** Keyed BYOK / capable brain (not the keyless free lane). */
export function isKeyedBrain(picked?: ReturnType<typeof pickBrain>): boolean {
  const p = picked ?? pickBrain();
  return !p.spec.keyless && !!p.key;
}

/**
 * The system prompt for one chat turn, assembled in ONE place.
 *
 * Pure and exported so the prompt itself is unit-testable: the tests assert
 * that her own-channel rules survive assembly (owner 2026-12-09 — she denied
 * having a voice while TTS was speaking her), that they come before the
 * language block, and that the whole prompt stays inside its size budget.
 */
export interface ChatSystemParts {
  language?: string;
  persona?: string;
  memory?: string;
  world?: string;
  characterId?: string;
  /** one-topic addendum (short/free turns) */
  oneTopicAppendix?: string;
  /** same-topic continuation block */
  continuationBlock?: string;
  /** kung-fu / taichi spoken guard */
  martialBlock?: string;
  /** reply-mode chart block (length + emotion + channel) */
  modeBlock?: string;
  /** anti-repetition addendum (same question again / ask for another) */
  variationBlock?: string;
}

export function buildChatSystemPrompt(parts: ChatSystemParts = {}): string {
  return `${BASE_SYSTEM}${parts.oneTopicAppendix ?? ''}${parts.continuationBlock ?? ''}${parts.martialBlock ?? ''}
Reply in speakable sentences only. NEVER show chain-of-thought, plans, analysis, markdown, code, or emotion labels in the prose. No "the user wants". Never type hehe/haha/hey-hey. The only machine tag is the final [emotion:{...}] line — weight real feelings 0.7–1.0 when strong so voice can carry them.
${languageBlock(parts.language)}${parts.modeBlock ?? ''}${parts.variationBlock ?? ''}${parts.persona ? `\nPersona: ${parts.persona}` : ''}${parts.characterId ? `\n${adultProfilePrompt(parts.characterId, parts.language)}` : `\n${ADULT_SAFETY_PROMPT}`}${parts.memory ? `\n${parts.memory}` : ''}${worldBlock(parts.world)}${liveToolsEnabled() ? WEB_SEARCH_TOOL_PROMPT : ''}`;
}

/** A cook-along / long companion turn legitimately needs more room than a chat turn. */
export function wantsDetail(world?: string, userText?: string): boolean {
  if (/\b(?:Recipe|Learn)\s*:/.test(world ?? '')) return true;
  if (userText && userAsksForRecipe(userText)) return true;
  return userText ? wantsLongCompanionReply(userText) : false;
}

/** Resolve story / science / help mode for budgets + system addenda. */
export function resolveLongTalkKind(
  lastUser: string,
  opts?: Pick<ClientChatOptions, 'persona' | 'storySession'>,
): LongTalkKind | null {
  return detectLongTalkKind(lastUser, {
    persona: opts?.persona,
    storySession: opts?.storySession,
  });
}

function resolveMartialFlowKind(lastUser: string, demoPhaseId?: string): MartialFlowKind | null {
  if (demoPhaseId === 'kungfu' || demoPhaseId === 'taichi') return demoPhaseId;
  const ex = detectExercise(lastUser);
  if (ex === 'kungfu' || ex === 'taichi') return ex;
  return null;
}

async function clientChatRaw(
  messages: ChatMessage[],
  opts?: ClientChatOptions,
): Promise<ClientChatResult> {
  if (opts?.signal?.aborted) throw new Error('aborted');
  const recent = trimHistoryForPrompt(messages);
  const lastUser = recent[recent.length - 1]?.content ?? '';
  // J-198 / Bible rule 49: a named commercial song/artist ask gets the short
  // copyright refusal immediately — never an LLM turn that could promise it.
  if (isCommercialSongAsk(lastUser)) {
    return {
      reply: commercialSongRefusalLine(opts?.characterId, opts?.language),
      emotionHints: { joy: 0.22, contentment: 0.2 },
    };
  }
  const profileTurn = serveAdultProfileTurn({
    text: lastUser,
    lang: opts?.language,
    characterId: opts?.characterId,
    demoPhaseId: opts?.demoPhaseId,
  });
  if (profileTurn) {
    return { reply: profileTurn.line, emotionHints: profileTurn.hints };
  }
  const localTurn = serveCompanionLocalTurn({
    text: lastUser,
    lang: opts?.language,
    characterId: opts?.characterId,
  });
  if (localTurn) {
    return { reply: localTurn.line, emotionHints: localTurn.hints };
  }
  const bookLine = serveBookRecommendationTurn(lastUser, opts?.language, lastUser.length);
  if (bookLine) {
    return { reply: bookLine, emotionHints: { joy: 0.42, contentment: 0.4 } };
  }
  const martialKind = resolveMartialFlowKind(lastUser, opts?.demoPhaseId);
  const martialArmed = martialKind ? martialFlowClipArmed(martialKind) : false;
  const longKind = resolveLongTalkKind(lastUser, opts);
  const replyMode = resolveReplyMode(lastUser, {
    persona: opts?.persona,
    storySession: opts?.storySession,
    world: opts?.world,
    demoPhaseId: opts?.demoPhaseId,
  });
  const story = longKind === 'story' || replyMode.id === 'story' || wantsStoryTurn(lastUser, {
    persona: opts?.persona,
    storySession: opts?.storySession,
  });
  const contentContinuing = wantsContentContinuationTurn(lastUser, opts?.contentContinuation);
  const recipeDetail = wantsDetail(opts?.world, lastUser);
  const detailed = recipeDetail || replyMode.detailed || longKind != null || story || contentContinuing;
  const raceOpts: RaceFreeLanesOpts = {
    characterId: opts?.characterId,
    conversationKey: conversationBrainKey(opts?.characterId),
    // One chat turn must not stack three full timeouts (owner 2026-12-08).
    deadline: Date.now() + TURN_BUDGET_MS,
    // J-222: caller's 12 s ceiling aborts every lane/retry/search hop.
    signal: opts?.signal,
  };
  const shapeLong = detailed;
  const keyedBrain = isKeyedBrain(pickBrain());
  // Free short / demo stays one-topic; story + keyed detailed get the multi-beat exception.
  const oneTopicAppendix = mustStayOneTopic({ story, detailed, keyedBrain })
    ? '\nTOPIC MIXTURE: Stay on ONE topic this turn. Never bolt dance/sing/music/weather/news/story invites onto an unrelated answer. Ability invites are idle-only.'
    : '';
  const continuationBlock = contentContinuing && opts?.contentContinuation
    ? `\n${contentContinuationSystemBlock(opts?.language, opts.contentContinuation)}`
    : '';
  // Length + emotion chart (reply-mode); embeds long-talk structure when needed.
  const modeBlock = `\n${replyModeSystemBlock(replyMode, opts?.language)}`;
  const martialBlock = martialKind
    ? `\n${martialLlmSystemAppendix(martialKind, martialArmed, opts?.language === 'yue')}`
    : '';
  // J-136 — the conversation's own replies are the anti-repeat memory. Live
  // facts, story/content continuation and the martial/demo fact chips keep
  // their existing deterministic or freshness contracts; ordinary chat varies.
  const earlierReplies = priorAssistantReplies(messages).filter(
    (line) => line !== brainFailureLine(opts?.language) && line !== newsSummaryFailedLine(opts?.language),
  );
  const anotherAsk = asksForAnother(lastUser);
  const repeatedAsk = asksSameQuestionAgain(messages, lastUser);
  const variationEligible = earlierReplies.length > 0
    && !(isSearchOnlyWorld(opts?.world) ? '' : opts?.worldSpoken?.trim())
    && !story
    && !contentContinuing
    && !martialKind
    && !['weather', 'news', 'aiNews', 'time'].includes(opts?.demoPhaseId ?? '');
  const variationBlock = variationEligible && (anotherAsk || repeatedAsk)
    ? `\n${variationSystemBlock(opts?.language, earlierReplies, { another: anotherAsk, repeatedAsk })}`
    : '';
  const newsTurn = /\b(?:Light|Recent) news\b[^:\n]*:/i.test(opts?.world ?? '');
  const first = pickBrain();
  // J-218: the dedicated summarizer LLM hop runs off the urgent voice path
  // (no onPartial, bounded by SEARCH_SUMMARIZE_POLICY.budgetMs). It is a
  // separate model call from the answering model, used both for pre-fetched
  // data-question facts and for model-requested `[[SEARCH: ...]]` lookups.
  const searchSummarizer = (): SearchSummarizerPort => opts?.webSearchSummarize ?? createSearchSummarizer(async (summarySystem, summaryUser) => {
    const summaryRace: RaceFreeLanesOpts = {
      ...raceOpts,
      deadline: Math.min(raceOpts.deadline ?? Infinity, Date.now() + SEARCH_SUMMARIZE_POLICY.budgetMs),
    };
    return streamModelReply(
      first.spec,
      first.key,
      summarySystem,
      [{ role: 'user', content: summaryUser }],
      undefined,
      SEARCH_SUMMARIZE_POLICY.summarizerMaxTokens,
      summaryRace,
    );
  });
  let initialWorld: string | undefined = opts?.world;
  let webSearchSummarized = false;
  if (opts?.world && isWebSearchWorld(opts.world) && !worldHasSearchMiss(opts.world)) {
    try {
      const prepared = await summarizeWorldSearchFacts(opts.world, {
        question: lastUser,
        language: opts?.language,
        summarize: searchSummarizer(),
      });
      if (prepared.summarized && prepared.world) {
        initialWorld = prepared.world;
        webSearchSummarized = true;
      }
    } catch { /* keep the filtered raw world if summarization fails */ }
  }
  const system = buildChatSystemPrompt({
    language: opts?.language,
    persona: opts?.persona,
    memory: opts?.memory,
    world: initialWorld,
    characterId: opts?.characterId,
    oneTopicAppendix,
    continuationBlock,
    martialBlock,
    modeBlock,
    variationBlock,
  });
  // J-212 — explicit two-lane policy: FAST starts now with a lean prompt and
  // 4-turn history; DEEP runs with the full prompt in parallel on complex
  // asks, or as a delayed hedge on simple chat if FAST is slow/fails.
  const laneHints = {
    detailed,
    story,
    contentContinuing,
    news: newsTurn,
    replyMode: replyMode.id,
    longKind,
    world: initialWorld,
    persona: opts?.persona,
    storySession: opts?.storySession,
  };
  const lanePlan = chooseReplyLanes(lastUser, laneHints);
  // J-235 — three-role plan: FAST temporary + MID reply + DEEP final on
  // complex asks. The waiting phase stays LLM-free; these are real answers.
  const roleModels = opts?.roleModels ?? resolveRoleModels();
  const rolePlan = chooseReplyRoles(lastUser, laneHints, roleModels);
  const fastRecent = trimLaneHistory(messages, lanePlan.fast.historyCap);
  const fastSystem = buildFastChatSystemPrompt({
    language: opts?.language,
    persona: opts?.persona,
    memory: opts?.memory,
    world: initialWorld,
    characterId: opts?.characterId,
    oneTopicAppendix,
    martialBlock,
    variationBlock,
    allowDetail: lanePlan.deepReason != null,
  });
  const midRecent = trimLaneHistory(messages, rolePlan.mid.historyCap);
  const midSystem = buildMidChatSystemPrompt({
    language: opts?.language,
    persona: opts?.persona,
    memory: opts?.memory,
    world: initialWorld,
    characterId: opts?.characterId,
    oneTopicAppendix,
    martialBlock,
    variationBlock,
  });
  const maxTokens = maxTokensForReplyMode(
    replyMode,
    (recipeDetail || contentContinuing) && replyMode.id === 'casual',
  );
  // FAST stays short for chat; on a deep ask it still gets enough room for
  // the real answer if it wins the race, while DEEP keeps the full budget.
  const fastMaxTokens = Math.max(
    60,
    Math.min(
      maxTokens,
      lanePlan.deepReason
        ? Math.min(Math.max(lanePlan.fast.maxTokensCap, 320), 420)
        : lanePlan.fast.maxTokensCap,
    ),
  );
  const deepMaxTokens = Math.max(60, Math.min(maxTokens, lanePlan.deep.maxTokensCap));
  // J-235 role caps: FAST stays genuinely short (temporary reply), MID has
  // room for a compact complete answer, DEEP gets the long-analysis budget on
  // complex turns (6–9 hundred tokens) even when reply-mode default is short.
  const roleFastTokens = Math.max(60, Math.min(maxTokens, rolePlan.fast.maxTokensCap));
  const roleMidTokens = Math.max(60, Math.min(maxTokens, rolePlan.mid.maxTokensCap));
  const roleDeepTokens = Math.max(
    60,
    Math.min(rolePlan.deep.maxTokensCap, rolePlan.deepPlanned ? Math.max(maxTokens, 600) : maxTokens),
  );
  // J-217/J-218: turnWorld grows when the model requests a web search; finalize
  // and the anti-recitation guard use it. One shared search slot and summarizer
  // budget span both lanes (at most one model-requested search per user turn);
  // `searchUsed` caps it across lanes and retries.
  let turnWorld = initialWorld;
  let searchUsed = false;
  let sharedSearchOutcome: LlmWebSearchOutcome | null = null;
  let sharedSearchPromise: Promise<LlmWebSearchOutcome | null> | null = null;
  const requestSharedSearch = async (query: string): Promise<LlmWebSearchOutcome | null> => {
    if (searchUsed) {
      if (sharedSearchPromise) return sharedSearchPromise;
      return null;
    }
    searchUsed = true;
    sharedSearchPromise = resolveLlmWebSearch(query, {
      lang: opts?.language,
      lookup: opts?.webSearch,
      summarize: searchSummarizer(),
      question: lastUser,
    }).catch(() => null);
    sharedSearchOutcome = await sharedSearchPromise;
    return sharedSearchOutcome ?? null;
  };
  const shapeStreamPartial = (partial: string): string => {
    // Never paint/speak the `[[SEARCH: …]]` control tag while streaming.
    const safePartial = sanitizeStreamText(partial);
    if (!safePartial) return '';
    const shaped = shapeCompanionReply(safePartial, {
      streaming: true,
      detailed: shapeLong,
      world: turnWorld,
      language: opts?.language,
    });
    // Guard the live stream too: never paint or speak a commercial-song
    // promise while the model is still streaming. Suppress the partial rather
    // than painting the refusal mid-stream, so the first sentence is not
    // spoken twice when the final guarded reply lands.
    if (isCommercialSongOffer(shaped)) return '';
    return preferSelectedScript(guardCommercialSongReply(shaped, {
      lang: opts?.language,
      characterId: opts?.characterId,
    }), opts?.language);
  };
  const factsReply = (): ClientChatResult | null => {
    // Rule 2 / owner 2026-12-08: the deterministic news line is feed text.
    // When the model could not summarise the story, admit that — never read
    // the feed aloud as her answer.
    if (newsTurn) {
      return {
        reply: newsSummaryFailedLine(opts?.language),
        emotionHints: analyzeText(opts?.worldSpoken ?? '') as Record<string, number>,
      };
    }
    const spoken = isSearchOnlyWorld(turnWorld) ? '' : opts?.worldSpoken?.trim();
    if (!spoken) return null;
    // Live weather facts are deterministic and safe to speak as-is.
    return { reply: spoken, emotionHints: analyzeText(spoken) as Record<string, number> };
  };
  const sanityCtx: SanityContext = {
    language: opts?.language,
    persona: opts?.persona,
    characterId: opts?.characterId,
    lastUser,
    detailed,
    contentContinuing,
    martialKind,
    martialArmed,
  };
  const finalize = (raw: string) =>
    packageReply(raw, {
      ...sanityCtx,
      world: turnWorld,
      worldSpoken: opts?.worldSpoken,
      story,
      contentContinuing,
      webSummarized: webSearchSummarized,
    });
  const rejectCreditBody = (specId: string, content: string) => {
    if (specId !== 'pollinations' && content.length < 160 && CREDIT_RE.test(content)) {
      throw new Error(`${specId} out of credit`);
    }
  };
  const failReply = (reason: ReplyFailureReason): ClientChatResult => {
    noteBrainFailure(reason, opts?.language);
    // A live weather line (or the honest "couldn't summarise the news" line)
    // is still worth saying; otherwise say the model failure plainly.
    return factsReply() ?? localFallbackReply(lastUser, opts?.language, reason);
  };
  /**
   * One corrective retry when the reply is junk AND when it denies a channel
   * she actually has. Owner 2026-12-09: TTS was audibly speaking her replies
   * while she told him she "only receives text" and "cannot make sound" —
   * a small model infers its own modality from the word "text" in the input
   * channel. `self-modality.ts` owns the true statement and this predicate;
   * a denial is repaired in the same one-retry slot the junk gate already uses.
   */
  const wrongReply = (reply: string) => ({
    junk: replyLooksNonsense(reply, sanityOpts(sanityCtx)),
    denied: deniesOwnVoice(reply),
    deflected: isProfileDeflection(reply, sanityCtx.lastUser),
    searchRefusal: !worldHasSearchMiss(turnWorld) && Boolean(searchSourceFromWorld(turnWorld).trim()) && webSearchRefusal(reply),
  });
  const correctionFor = (wrong: { junk: boolean; denied: boolean; deflected: boolean; searchRefusal?: boolean }): string | null => {
    if (wrong.searchRefusal) return WEB_SEARCH_STRICT_APPENDIX;
    if (wrong.denied) return MODALITY_STRICT_APPENDIX;
    if (wrong.deflected) return profileStrictAppendix(opts?.language);
    if (wrong.junk) return STRICT_REPLY_APPENDIX;
    return null;
  };
  type PickedBrain = ReturnType<typeof pickBrain>;
  type LaneWrong = { junk: boolean; denied: boolean; deflected: boolean; searchRefusal?: boolean };
  interface LaneOutcome {
    lane: ReplyLaneId;
    status: 'usable' | 'wrong' | 'failed' | 'aborted';
    result?: ClientChatResult;
    raw?: string;
    wrong?: LaneWrong;
    error?: unknown;
    keyedFailure?: boolean;
    brain: PickedBrain;
    /** Effective system prompt for this lane (includes injected search facts). */
    system?: string;
  }
  interface CommitClaim {
    lane: ReplyLaneId;
    via: 'partial' | 'final';
    result?: ClientChatResult;
    raw?: string;
  }
  interface LaneHandle {
    lane: ReplyLaneId;
    claim: Promise<CommitClaim>;
    final: Promise<LaneOutcome>;
    abort: () => void;
  }
  interface StartLaneOpts {
    system: string;
    messages: ChatMessage[];
    maxTokens: number;
    config: ReplyLaneConfig;
    forceBrain?: PickedBrain;
    skipHedge?: boolean;
  }

  let committedLane: ReplyLaneId | null = null;
  let fastLaneVoiced = false;
  let keyedFailureSeen = false;
  let freeAttempted = false;
  let degradedNoted = false;
  const laneHandles: Partial<Record<ReplyLaneId, LaneHandle>> = {};
  let wakeHedge!: () => void;
  const hedgeWake = new Promise<void>((resolve) => { wakeHedge = resolve; });
  // Default retry context (full/deep) until a lane actually wins. News retry
  // and anti-repeat retry use whichever lane's prompt/brain produced the reply.
  let winnerCtx: {
    lane: ReplyLaneId;
    system: string;
    messages: ChatMessage[];
    maxTokens: number;
    brain: PickedBrain;
  } = { lane: 'deep', system, messages: recent, maxTokens, brain: first };

  const setWinnerCtx = (lane: ReplyLaneId, brain: PickedBrain, sys: string, msgs: ChatMessage[], tokens: number) => {
    winnerCtx = { lane, system: sys, messages: msgs, maxTokens: tokens, brain };
  };

  const runCorrection = async (
    out: ClientChatResult,
    wrong: LaneWrong,
    lane: ReplyLaneId,
    laneSystem: string,
    laneMessages: ChatMessage[],
    laneTokens: number,
    brain: PickedBrain,
  ): Promise<ClientChatResult> => {
    const correction = correctionFor(wrong);
    if (!correction) return out;
    const strict = `${laneSystem}\n${correction}`;
    const retryDeadline = Math.min(raceOpts.deadline ?? Infinity, Date.now() + lanePlan[lane].budgetMs + 2_000);
    const retryRace: RaceFreeLanesOpts = { ...raceOpts, deadline: retryDeadline };
    try {
      const retry = stripSearchDirectives(await streamModelReply(brain.spec, brain.key, strict, laneMessages, undefined, laneTokens, retryRace));
      rejectCreditBody(brain.spec.id, retry);
      const retryOut = finalize(retry);
      const stillWrong = wrongReply(retryOut.reply);
      if (!stillWrong.junk && !stillWrong.denied && !stillWrong.deflected && !stillWrong.searchRefusal) return retryOut;
      if (stillWrong.deflected) return { ...retryOut, reply: plainProfileRefusal(opts?.language) };
      // Junk still gets the honest failure line. A remaining hedge about her
      // own voice is not something an apology improves, so keep the retry.
      // A remaining search refusal is not improved by an apology either.
      if (!wrong.junk && !stillWrong.junk && !stillWrong.searchRefusal) return retryOut;
    } catch {
      if (wrong.deflected) return { ...out, reply: plainProfileRefusal(opts?.language) };
      /* the failure is reported below */
    }
    return failReply('nonsense');
  };

  const startLane = (lane: ReplyLaneId, laneOpts: StartLaneOpts): LaneHandle => {
    const ctl = new AbortController();
    // J-222: link the caller's abort signal (12 s reply ceiling) to this lane.
    const externalSignal = raceOpts.signal;
    if (externalSignal) {
      if (externalSignal.aborted) ctl.abort();
      else externalSignal.addEventListener('abort', () => ctl.abort(), { once: true });
    }
    let brain = laneOpts.forceBrain ?? pickBrain();
    let laneSystem = laneOpts.system;
    const laneDeadline = Math.min(raceOpts.deadline ?? Infinity, Date.now() + laneOpts.config.budgetMs);
    const laneRace: RaceFreeLanesOpts = { ...raceOpts, deadline: laneDeadline, signal: ctl.signal };
    let claimSettled = false;
    let resolveClaim!: (c: CommitClaim) => void;
    let rejectClaim!: (e: unknown) => void;
    const claim = new Promise<CommitClaim>((res, rej) => { resolveClaim = res; rejectClaim = rej; });
    claim.catch(() => {});
    const handle: LaneHandle = {
      lane,
      claim,
      final: Promise.resolve({ lane, status: 'aborted', brain }),
      abort: () => ctl.abort(),
    };
    laneHandles[lane] = handle;
    const settleReject = (err: unknown) => {
      if (!claimSettled) {
        claimSettled = true;
        rejectClaim(err);
      }
    };
    const commitThisLane = (claimValue: CommitClaim) => {
      if (committedLane && committedLane !== lane) return false;
      committedLane = lane;
      claimSettled = true;
      resolveClaim(claimValue);
      for (const id of ['fast', 'deep'] as ReplyLaneId[]) {
        if (id !== lane) laneHandles[id]?.abort();
      }
      return true;
    };

    let firstSentenceEmitted = false;
    let lastPartialText = '';
    let hedgeTimer: ReturnType<typeof setTimeout> | undefined;
    const emitPartial = (partial: string) => {
      if (!opts?.onPartial || ctl.signal.aborted) return;
      if (committedLane && committedLane !== lane) return;
      const clean = shapeStreamPartial(partial);
      if (!clean) return;
      if (!firstSentenceEmitted) {
        const m = /^[^。！？.!?\n]+[。！？.!?]/.exec(clean);
        if (!m) return;
        const sentence = m[0].trim();
        if (!sentence) return;
        const sentenceWrong = wrongReply(sentence);
        if (sentenceWrong.denied || sentenceWrong.deflected) return;
        if (sentence.length >= 10 && sentenceWrong.junk) return;
        firstSentenceEmitted = true;
        if (lane === 'fast') fastLaneVoiced = true;
        if (!committedLane && !commitThisLane({ lane, via: 'partial' })) return;
      }
      if (committedLane !== lane) return;
      lastPartialText = clean;
      opts.onPartial?.(clean);
    };
    // Once this lane has voiced/committed its first sentence, it owns the
    // turn: a later stream error or junk tail must keep what was already
    // spoken instead of swapping in a failure/second line.
    const committedPartialResult = (): ClientChatResult | null => {
      if (!firstSentenceEmitted || committedLane !== lane || !lastPartialText.trim()) return null;
      return finalize(lastPartialText);
    };

    const recordFailure = (err: unknown, keyedFailure: boolean): LaneOutcome => {
      if (keyedFailure) {
        keyedFailureSeen = true;
        if (!degradedNoted) {
          degradedNoted = true;
          markBrainDead(brain.spec.id);
          const credit = /out of credit$/.test((err as Error)?.message ?? '');
          if (typeof window !== 'undefined' && !committedLane) {
            window.dispatchEvent(new CustomEvent('amoji:brain-degraded', { detail: degradedNote(brain.spec, opts?.language, credit) }));
          }
        }
        wakeHedge();
      } else if (lane === 'fast' && !committedLane) {
        wakeHedge();
      }
      settleReject(err);
      return { lane, status: 'failed', error: err, keyedFailure, brain, system: laneSystem };
    };

    // J-217/J-218: one model call for this lane, with credit guards and abort
    // checks; the caller handles the optional single-search re-prompt.
    const callLaneModel = async (sys: string, allowPartial: boolean): Promise<string> => {
      const content = await streamModelReply(
        brain.spec,
        brain.key,
        sys,
        laneOpts.messages,
        allowPartial ? emitPartial : undefined,
        laneOpts.maxTokens,
        laneRace,
      );
      if (ctl.signal.aborted || (committedLane && committedLane !== lane)) {
        settleReject(new Error('aborted'));
        throw new Error('aborted');
      }
      rejectCreditBody(brain.spec.id, content);
      if (brain.spec.id === 'pollinations' && content.length < 160 && CREDIT_RE.test(content)) {
        throw new Error('pollinations credit');
      }
      return content;
    };

    /**
     * J-217/J-218 lane loop: the model may request ONE real web lookup with
     * `[[SEARCH: query]]`. The lookup + dedicated summarizer hop is shared
     * across both lanes (`requestSharedSearch` caps the turn at one search);
     * the cleaned facts are injected into this lane's next prompt, and the
     * control tag never reaches the bubble. Once FAST has voiced/committed a
     * reply, background search work can never overwrite `turnWorld`.
     */
    const completeLaneWithSearch = async (
      baseSystem: string,
      allowPartial: boolean,
    ): Promise<{ content: string; system: string }> => {
      let systemUsed = baseSystem;
      let content = await callLaneModel(systemUsed, allowPartial);
      const request = liveToolsEnabled() ? parseSearchRequest(content) : null;
      if (request) {
        // J-212 × J-217/J-218: once this lane is already committed elsewhere,
        // or FAST has already voiced its first sentence, search+summarize must
        // not run and re-prompt over the voiced reply.
        if (ctl.signal.aborted || (committedLane && committedLane !== lane)) {
          settleReject(new Error('aborted'));
          throw new Error('aborted');
        }
        if (lane === 'fast' && fastLaneVoiced) {
          return { content: stripSearchDirectives(content), system: systemUsed };
        }
        const outcome = await requestSharedSearch(request.query);
        if (ctl.signal.aborted || (committedLane && committedLane !== lane)) {
          settleReject(new Error('aborted'));
          throw new Error('aborted');
        }
        if (outcome) {
          if (searchWorkMayInjectFacts({
            fastVoiced: fastLaneVoiced,
            fastCommitted: committedLane === 'fast',
            committedLane,
            aborted: ctl.signal.aborted,
          })) {
            turnWorld = mergeSearchWorld(turnWorld, outcome.worldAddition);
            if (outcome.summarized) webSearchSummarized = true;
          }
          systemUsed = `${baseSystem}${outcome.promptAddition}`;
          laneSystem = systemUsed;
          content = await callLaneModel(systemUsed, allowPartial);
        }
      }
      return { content: stripSearchDirectives(content), system: systemUsed };
    };

    const final = (async (): Promise<LaneOutcome> => {
      try {
        // Simple chat: DEEP waits as a hedge; it starts at once if FAST fails
        // or returns an unusable reply before the hedge timer fires.
        if (lane === 'deep' && !lanePlan.parallel && !laneOpts.skipHedge) {
          const abortWait = new Promise<never>((_, rej) => {
            const onAbort = () => rej(new Error('aborted'));
            if (ctl.signal.aborted) onAbort();
            else ctl.signal.addEventListener('abort', onAbort, { once: true });
          });
          abortWait.catch(() => {});
          await Promise.race([
            new Promise<void>((res) => { hedgeTimer = setTimeout(res, lanePlan.hedgeDelayMs); }),
            hedgeWake,
            abortWait,
          ]).catch(() => {});
          if (hedgeTimer) clearTimeout(hedgeTimer);
          if (ctl.signal.aborted || committedLane) {
            settleReject(new Error('aborted'));
            return { lane, status: 'aborted', brain };
          }
          // If FAST failed on a keyed brain and parked it, the hedge DEEP lane
          // re-picks (keyless) so it can actually answer with the full prompt.
          if (!laneOpts.forceBrain) brain = pickBrain();
        }
        if (ctl.signal.aborted || committedLane) {
          settleReject(new Error('aborted'));
          return { lane, status: 'aborted', brain };
        }
        if (brain.spec.id === 'pollinations') freeAttempted = true;
        const completed = await completeLaneWithSearch(laneOpts.system, true);
        const content = completed.content;
        if (ctl.signal.aborted || (committedLane && committedLane !== lane)) {
          settleReject(new Error('aborted'));
          return { lane, status: 'aborted', brain };
        }
        const out = finalize(content);
        const wrong = wrongReply(out.reply);
        if (wrong.junk || wrong.denied || wrong.deflected || wrong.searchRefusal) {
          const committedOut = committedPartialResult();
          if (committedOut) {
            if (!claimSettled) {
              claimSettled = true;
              resolveClaim({ lane, via: 'partial', result: committedOut });
            }
            return { lane, status: 'usable', result: committedOut, raw: lastPartialText, brain, system: completed.system };
          }
          settleReject(new Error('unusable reply'));
          if (lane === 'fast' && !committedLane) wakeHedge();
          return { lane, status: 'wrong', result: out, raw: content, wrong, brain, system: completed.system };
        }
        if (!committedLane) {
          commitThisLane({ lane, via: 'final', result: out, raw: content });
        } else if (committedLane !== lane) {
          return { lane, status: 'aborted', brain };
        } else if (!claimSettled) {
          claimSettled = true;
          resolveClaim({ lane, via: 'partial' });
        }
        return { lane, status: 'usable', result: out, raw: content, brain, system: completed.system };
      } catch (err) {
        if (ctl.signal.aborted || (committedLane && committedLane !== lane)) {
          settleReject(err);
          return { lane, status: 'aborted', error: err, brain };
        }
        const committedOut = committedPartialResult();
        if (committedOut) {
          if (!claimSettled) {
            claimSettled = true;
            resolveClaim({ lane, via: 'partial', result: committedOut });
          }
          return { lane, status: 'usable', result: committedOut, raw: lastPartialText, brain, system: laneSystem };
        }
        const keyedFailure = brain.spec.id !== 'pollinations';
        return recordFailure(err, keyedFailure);
      }
    })();
    handle.final = final;
    return handle;
  };

  const consumeLane = async (
    outcome: LaneOutcome,
    lane: ReplyLaneId,
    laneSystem: string,
    laneMessages: ChatMessage[],
    laneTokens: number,
  ): Promise<ClientChatResult> => {
    const brain = outcome.brain;
    const effectiveSystem = outcome.system ?? laneSystem;
    setWinnerCtx(lane, brain, effectiveSystem, laneMessages, laneTokens);
    if (outcome.status === 'usable' && outcome.result) return outcome.result;
    if (outcome.status === 'wrong' && outcome.result && outcome.wrong) {
      return runCorrection(outcome.result, outcome.wrong, lane, effectiveSystem, laneMessages, laneTokens, brain);
    }
    // J-222: an aborted lane wait (ceiling or budget) means the reply did not
    // arrive in time — say the timeout/retry line, not "can't reach the model".
    if (outcome.status === 'aborted') return failReply('timeout');
    return failReply(classifyBrainFailure(outcome.error));
  };

  /**
   * J-235 — explicit three-role reply pipeline (opt-in via `rolePipeline`):
   *  · FAST temporary: one low-latency model call (lean prompt, 4 turns, 160
   *    tokens, 4.5s). Its reply is emitted early as a REAL answer to the
   *    user's question (never loading chatter) so ChatPanel can speak it now.
   *  · MID reply: one medium model call (2–4 sentences, 6 turns, 300 tokens,
   *    8s). On ordinary turns it is the final answer; on complex turns it is a
   *    useful spoken update while DEEP finishes.
   *  · DEEP long analysis: one deep model call (full prompt/history, 900
   *    tokens, 10s) on complex asks; its answer replaces the interim cleanly.
   * All roles launch together; a role that fails or times out degrades to the
   * next usable role/final and never blocks the final answer. The caller's
   * abort signal cancels every in-flight role request (barge-in / new turn).
   */
  const attemptRoleTurn = async (): Promise<ClientChatResult> => {
    let roleState = createRoleArbiterState();
    let roleSettled = false;
    let roleResult: ClientChatResult | null = null;
    let resolveRoleDone!: () => void;
    const roleDone = new Promise<void>((res) => { resolveRoleDone = res; });
    const roleCtl: Partial<Record<ReplyRoleId, AbortController>> = {};
    const roleOutcomes: Partial<Record<ReplyRoleId, {
      out: ClientChatResult;
      sys: string;
      msgs: ChatMessage[];
      tokens: number;
      brain: PickedBrain;
    }>> = {};
    const roleErrors: unknown[] = [];
    let roleKeyedDead = false;
    const roleStartedAt = Date.now();

    const roleFreeBrain = (): PickedBrain => {
      const p = pickBrain();
      if (isKeyedBrain(p) && (roleKeyedDead || isBrainDead(p.spec.id))) {
        const poll = brainSpec('pollinations');
        if (poll) return { spec: poll, key: '' };
      }
      return p;
    };

    const finishRole = (result: ClientChatResult, role: ReplyRoleId) => {
      if (roleSettled) return;
      roleSettled = true;
      roleResult = result;
      for (const id of ['fast', 'mid', 'deep'] as ReplyRoleId[]) {
        if (id !== role) {
          try { roleCtl[id]?.abort(); } catch { /* ignore */ }
        }
      }
      resolveRoleDone();
    };

    const emitFinal = (
      role: ReplyRoleId,
      reply: string,
      out: ClientChatResult,
      ctx: { sys: string; msgs: ChatMessage[]; tokens: number; brain: PickedBrain },
    ) => {
      setWinnerCtx(role === 'fast' ? 'fast' : 'deep', ctx.brain, ctx.sys, ctx.msgs, ctx.tokens);
      const finalOut: ClientChatResult = { ...out, reply };
      opts?.onRoleReply?.({ role, reply, final: true, emotionHints: finalOut.emotionHints });
      finishRole(finalOut, role);
    };

    const markRoleFailed = (role: ReplyRoleId, aborted: boolean, err?: unknown) => {
      if (roleSettled || roleState.final || roleState.failed[role]) return;
      roleErrors.push(err ?? new Error(aborted ? 'aborted' : 'unusable reply'));
      const tr = roleArbiterFail(rolePlan, roleState, role);
      roleState = tr.state;
      if (tr.emission?.kind === 'final') {
        const fb = roleOutcomes[tr.emission.role];
        if (fb) {
          emitFinal(
            tr.emission.role,
            tr.emission.reply,
            { ...fb.out, reply: tr.emission.reply },
            { sys: fb.sys, msgs: fb.msgs, tokens: fb.tokens, brain: fb.brain },
          );
          return;
        }
      }
      if (tr.done) resolveRoleDone();
    };

    const markRoleUsable = (
      role: ReplyRoleId,
      out: ClientChatResult,
      sysUsed: string,
      msgs: ChatMessage[],
      tokens: number,
      brain: PickedBrain,
    ) => {
      if (roleSettled || roleState.final) return;
      roleOutcomes[role] = { out, sys: sysUsed, msgs, tokens, brain };
      const tr = roleArbiterAccept(rolePlan, roleState, role, out.reply);
      roleState = tr.state;
      if (!tr.emission) {
        if (tr.done) resolveRoleDone();
        return;
      }
      if (tr.emission.kind === 'final') {
        emitFinal(
          role,
          tr.emission.reply,
          { ...out, reply: tr.emission.reply },
          { sys: sysUsed, msgs, tokens, brain },
        );
      } else {
        opts?.onRoleReply?.({ role, reply: tr.emission.reply, final: false, emotionHints: out.emotionHints });
      }
    };

    const callRoleTransport = async (
      role: ReplyRoleId,
      sys: string,
      msgs: ChatMessage[],
      onPartial: ((text: string) => void) | undefined,
      tokens: number,
      deadline: number,
      signal: AbortSignal,
    ): Promise<{ content: string; specId: string; brain: PickedBrain }> => {
      const picked = pickBrain();
      if (isKeyedBrain(picked) && !isBrainDead(picked.spec.id) && !roleKeyedDead) {
        try {
          const content = await streamCompletion(picked.spec, picked.key, sys, msgs, onPartial, tokens, deadline, signal);
          return { content, specId: picked.spec.id, brain: picked };
        } catch (err) {
          if (signal.aborted) throw err;
          roleKeyedDead = true;
          keyedFailureSeen = true;
          if (!degradedNoted) {
            degradedNoted = true;
            markBrainDead(picked.spec.id);
            const credit = /out of credit$/.test(String((err as Error)?.message ?? ''));
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('amoji:brain-degraded', {
                detail: degradedNote(picked.spec, opts?.language, credit),
              }));
            }
          }
        }
      }
      if (attemptBudgetMs(deadline, RACER_BUDGET_MS) <= 0) throw new Error(`${role} too slow`);
      const freeRace: RaceFreeLanesOpts = { ...raceOpts, deadline, signal };
      const content = await roleFreeLane(role, sys, msgs, onPartial, tokens, freeRace, roleModels);
      return { content, specId: 'free', brain: roleFreeBrain() };
    };

    const completeRole = async (role: ReplyRoleId) => {
      const cfg = rolePlan[role];
      const msgs = role === 'fast' ? fastRecent : role === 'mid' ? midRecent : recent;
      const baseSystem = role === 'fast' ? fastSystem : role === 'mid' ? midSystem : system;
      const tokens = role === 'fast' ? roleFastTokens : role === 'mid' ? roleMidTokens : roleDeepTokens;
      const deadline = Math.min(
        raceOpts.deadline ?? Infinity,
        roleStartedAt + cfg.budgetMs,
        roleStartedAt + ROLE_TURN_BUDGET_MS,
      );
      const ctl = new AbortController();
      roleCtl[role] = ctl;
      const external = raceOpts.signal;
      if (external) {
        if (external.aborted) ctl.abort();
        else external.addEventListener('abort', () => ctl.abort(), { once: true });
      }
      let reported = false;
      const failThis = (aborted: boolean, err?: unknown) => {
        if (reported || roleSettled) return;
        reported = true;
        markRoleFailed(role, aborted, err);
      };
      const partial = role === 'fast' && opts?.onPartial
        ? (text: string) => {
          if (ctl.signal.aborted || roleState.final) return;
          const clean = shapeStreamPartial(text);
          if (clean) opts.onPartial?.(clean);
        }
        : undefined;
      try {
        let sysUsed = baseSystem;
        const call = async (sys: string) => {
          const res = await callRoleTransport(role, sys, msgs, partial, tokens, deadline, ctl.signal);
          if (res.content.length < 160 && CREDIT_RE.test(res.content)) throw new Error('out of credit');
          rejectCreditBody(res.specId, res.content);
          return res;
        };
        const firstCall = await call(sysUsed);
        let content = firstCall.content;
        let specId = firstCall.specId;
        let brain = firstCall.brain;
        const request = liveToolsEnabled() ? parseSearchRequest(content) : null;
        if (request && !ctl.signal.aborted && !roleState.final) {
          const outcome = await requestSharedSearch(request.query);
          if (!ctl.signal.aborted && !roleSettled && !roleState.final && outcome) {
            turnWorld = mergeSearchWorld(turnWorld, outcome.worldAddition);
            if (outcome.summarized) webSearchSummarized = true;
            sysUsed = `${baseSystem}${outcome.promptAddition}`;
            const second = await call(sysUsed);
            content = second.content;
            specId = second.specId;
            brain = second.brain;
          }
        }
        if (ctl.signal.aborted || roleSettled || roleState.final) {
          failThis(true, new Error('aborted'));
          return;
        }
        content = stripSearchDirectives(content);
        let out = finalize(content);
        let wrong = wrongReply(out.reply);
        if (wrong.junk || wrong.denied || wrong.deflected || wrong.searchRefusal) {
          const correction = correctionFor(wrong);
          if (correction) {
            try {
              const retry = await callRoleTransport(
                role,
                `${sysUsed}\n${correction}`,
                msgs,
                undefined,
                tokens,
                deadline,
                ctl.signal,
              );
              const retryRaw = stripSearchDirectives(retry.content);
              if (retryRaw.length < 160 && CREDIT_RE.test(retryRaw)) throw new Error('out of credit');
              rejectCreditBody(retry.specId, retryRaw);
              const retryOut = finalize(retryRaw);
              const still = wrongReply(retryOut.reply);
              if (!still.junk && !still.denied && !still.deflected && !still.searchRefusal) {
                out = retryOut;
                wrong = still;
                specId = retry.specId;
                brain = retry.brain;
              } else if (still.deflected) {
                out = { ...retryOut, reply: plainProfileRefusal(opts?.language) };
                wrong = wrongReply(out.reply);
              }
            } catch { /* role is marked failed below */ }
          }
        }
        if (ctl.signal.aborted || roleSettled || roleState.final) {
          failThis(true, new Error('aborted'));
          return;
        }
        if (wrong.junk || wrong.denied || wrong.deflected || wrong.searchRefusal) {
          failThis(false, new Error('unusable reply'));
          return;
        }
        reported = true;
        void specId;
        markRoleUsable(role, out, sysUsed, msgs, tokens, brain);
      } catch (err) {
        failThis(ctl.signal.aborted, err);
      }
    };

    for (const role of rolePlan.launch) {
      void completeRole(role);
    }
    await roleDone;
    if (roleResult) return roleResult;
    if (raceOpts.signal?.aborted) return failReply('timeout');
    const timedOut = roleErrors.some((e) => /aborted|too slow|timeout/i.test(String((e as Error)?.message ?? e)));
    return failReply(timedOut ? 'timeout' : classifyBrainFailure(roleErrors[roleErrors.length - 1]));
  };

  /**
   * J-212 — dual-lane race with explicit arbitration:
   *  · FAST starts immediately (lean prompt, 4-turn history, short tail).
   *  · DEEP runs in parallel on complex asks, or as a hedge after 1.1s on
   *    simple chat; it is woken immediately when FAST fails/returns junk.
   *  · First lane with a usable reply or an accepted streamed sentence wins;
   *    the loser is aborted. Once FAST has voiced anything, DEEP is aborted
   *    and can never overwrite/speak/replace it.
   *  · Keyed brain failure falls back ONCE to the keyless race (full prompt).
   */
  const attemptTurn = async (): Promise<ClientChatResult> => {
    if (opts?.rolePipeline) return attemptRoleTurn();
    const fastHandle = startLane('fast', {
      system: fastSystem,
      messages: fastRecent,
      maxTokens: fastMaxTokens,
      config: lanePlan.fast,
    });
    const deepHandle = startLane('deep', {
      system,
      messages: recent,
      maxTokens: deepMaxTokens,
      config: lanePlan.deep,
    });
    let claim: CommitClaim | null = null;
    try {
      claim = await Promise.any([fastHandle.claim, deepHandle.claim]);
    } catch {
      claim = null;
    }
    if (claim) {
      const winnerHandle = claim.lane === 'fast' ? fastHandle : deepHandle;
      if (claim.lane === 'fast') deepHandle.abort(); else fastHandle.abort();
      const outcome = await winnerHandle.final;
      if (claim.lane === 'fast') {
        return consumeLane(outcome, 'fast', fastSystem, fastRecent, fastMaxTokens);
      }
      return consumeLane(outcome, 'deep', system, recent, deepMaxTokens);
    }

    // No lane produced a usable/committed reply. Wait for both to settle.
    const outcomes = await Promise.all([fastHandle.final, deepHandle.final]);

    // Keyed brain failed: free fallback ONCE on the keyless lane (full prompt),
    // never overwriting anything already voiced.
    if (keyedFailureSeen && !committedLane && !freeAttempted) {
      const poll = brainSpec('pollinations');
      if (poll) {
        const fallbackBrain: PickedBrain = { spec: poll, key: '' };
        const fallback = startLane('deep', {
          system,
          messages: recent,
          maxTokens: deepMaxTokens,
          config: lanePlan.deep,
          forceBrain: fallbackBrain,
          skipHedge: true,
        });
        try { await fallback.claim; } catch { /* outcome below decides */ }
        const fbOut = await fallback.final;
        const fbSystem = fbOut.system ?? system;
        setWinnerCtx('deep', fallbackBrain, fbSystem, recent, deepMaxTokens);
        if (fbOut.status === 'usable' && fbOut.result) return fbOut.result;
        if (fbOut.status === 'wrong' && fbOut.result && fbOut.wrong) {
          return runCorrection(fbOut.result, fbOut.wrong, 'deep', fbSystem, recent, deepMaxTokens, fallbackBrain);
        }
        return failReply(fbOut.status === 'aborted'
          ? 'timeout'
          : classifyBrainFailure(fbOut.error ?? fbOut.result?.failed));
      }
    }

    // No usable lane: correct a wrong reply if one exists; else honest failure.
    const wrongOutcome = outcomes.find((o) => o.lane === 'fast' && o.status === 'wrong')
      ?? outcomes.find((o) => o.status === 'wrong');
    if (wrongOutcome?.result && wrongOutcome.wrong) {
      if (wrongOutcome.lane === 'fast') {
        return consumeLane(wrongOutcome, 'fast', fastSystem, fastRecent, fastMaxTokens);
      }
      return consumeLane(wrongOutcome, 'deep', system, recent, deepMaxTokens);
    }
    const failed = outcomes.find((o) => o.status === 'failed') ?? outcomes.find((o) => o.status === 'aborted');
    if (failed) {
      if (failed.lane === 'fast') {
        setWinnerCtx('fast', failed.brain, fastSystem, fastRecent, fastMaxTokens);
      } else {
        setWinnerCtx('deep', failed.brain, system, recent, deepMaxTokens);
      }
      return failReply(failed.status === 'aborted'
        ? 'timeout'
        : classifyBrainFailure(failed.error));
    }
    return failReply('unreachable');
  };

  /**
   * J-136 — one anti-repetition pass over the finished reply.
   *
   * A free model can return the sentence it already gave, and an "another"
   * ask can come back as "previous answer + 另外 + tail". The guard retries
   * ONCE with the exact earlier replies quoted and an explicit instruction;
   * if the retry still repeats, it keeps only the genuinely new part; if
   * nothing new survives, it says the honest "already told you" line rather
   * than emitting the same text again. Never runs on a failed reply, a live
   * fact line, a story/continuation, or a short confirmation.
   */
  const ensureFreshReply = async (out: ClientChatResult): Promise<ClientChatResult> => {
    if (!variationEligible || out.failed || !out.reply.trim()) return out;
    // The additive shape ("previous answer + 另外 + tail") is a repeat on ANY
    // turn, not only after "another": the owner's complaint is repeated
    // content within one conversation, and a same-question turn can come back
    // as the old answer with a fresh clause glued on just as easily.
    const repeats = (reply: string) =>
      isRepeatReply(reply, earlierReplies) || isAdditiveRepeat(reply, earlierReplies);
    if (!repeats(out.reply)) return out;
    const forceBlock = `\n${variationSystemBlock(opts?.language, earlierReplies, {
      another: anotherAsk,
      repeatedAsk,
      force: true,
    })}`;
    try {
      const retry = stripSearchDirectives(await streamModelReply(
        winnerCtx.brain.spec,
        winnerCtx.brain.key,
        `${winnerCtx.system}${forceBlock}`,
        winnerCtx.messages,
        undefined,
        winnerCtx.maxTokens,
        raceOpts,
      ));
      rejectCreditBody(winnerCtx.brain.spec.id, retry);
      const retryOut = finalize(retry);
      if (!repeats(retryOut.reply)) return retryOut;
      const repaired = stripRepeatedFromReply(retryOut.reply, earlierReplies);
      if (repaired) return { ...retryOut, reply: repaired };
    } catch { /* fall through to the repair / honest line */ }
    const repaired = stripRepeatedFromReply(out.reply, earlierReplies);
    if (repaired) return { ...out, reply: repaired };
    return { ...out, reply: repeatRefusalLine(opts?.language) };
  };

  // Owner 2026-12-09: the news was fetched, but one upstream hiccup (an empty
  // 200, a 429 on the only free lane) printed "I found today's news but I
  // can't summarise it". The story is already in hand, so a news turn is worth
  // ONE more attempt — never a loop, and never when the budget cannot afford it.
  const out = await retryLostNewsSummary(await attemptTurn(), async () => {
    if (!newsTurn || !opts?.worldSpoken?.trim()) return null;
    if (keyedFailureSeen || isBrainDead(winnerCtx.brain.spec.id)) return null;
    if (!raceOpts?.deadline || raceOpts.deadline - Date.now() < NEWS_SUMMARY_RETRY_MIN_MS) return null;
    try {
      const content = stripSearchDirectives(await streamModelReply(
        winnerCtx.brain.spec,
        winnerCtx.brain.key,
        winnerCtx.system,
        winnerCtx.messages,
        undefined,
        winnerCtx.maxTokens,
        raceOpts,
      ));
      rejectCreditBody(winnerCtx.brain.spec.id, content);
      return finalize(content);
    } catch {
      return null;
    }
  }, opts?.language);
  return ensureFreshReply(out);
}

export async function clientChat(
  messages: ChatMessage[],
  opts?: ClientChatOptions,
): Promise<ClientChatResult> {
  const out = await clientChatRaw(messages, opts);
  const reply = preferSelectedScript(out.reply, opts?.language);
  return reply === out.reply ? out : { ...out, reply };
}

/** True when the reply is the news read's honest failure, not a summary. */
export function isLostNewsSummary(reply: string, language?: string): boolean {
  return String(reply ?? '').trim() === newsSummaryFailedLine(language).trim();
}

/**
 * A news turn that lost its summary gets exactly ONE extra model attempt.
 *
 * The honest line stays the final answer if the retry also fails — this is a
 * second chance, not a promise, and the bound is one call (`attempt` is never
 * invoked twice). `attempt` returning null or throwing keeps the first reply.
 */
export async function retryLostNewsSummary(
  first: ClientChatResult,
  attempt: () => Promise<ClientChatResult | null>,
  language?: string,
): Promise<ClientChatResult> {
  if (!isLostNewsSummary(first.reply, language)) return first;
  const second = await attempt().catch(() => null);
  return second && !isLostNewsSummary(second.reply, language) ? second : first;
}
