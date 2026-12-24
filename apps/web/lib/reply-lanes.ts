// J-212 — explicit dual-lane reply engine.
//
// Owner request (2026-12-23, iPhone Safari):
//   "please try to speed up all response ... just simple LLM reply is good
//    enough, or may be we can use two LLM at a time, one LLM for deep analysis
//    later reply and one LLM for fast urgent reply. can we use two LLM system?"
//
// This module owns the pure, testable lane policy:
//   · FAST — starts immediately, lean system prompt, fewer recent turns,
//     short token cap, tight per-attempt budget. First complete usable
//     sentence streams/speaks (client-chat gates the partial stream).
//   · DEEP — richer prompt + higher token cap + wider history. Starts in
//     parallel for genuinely complex asks (story / science / recipe / how-to
//     / detailed continuation), or as a background hedge after a short delay
//     on ordinary chat if FAST is slow/fails.
//
// Arbitration is explicit (`decideLaneWinner`): the first usable/committed
// lane wins; once FAST has voiced/committed anything, DEEP can NEVER replace
// it (no duplicate bubble, no double speech, no reload/churn).
//
// No DOM, no network, no storage — safe to import from tests/Node.

import { userWantsHelp, userWantsScience } from './long-talk';
import {
  buildFastChatSystemPrompt,
  FAST_BASE_SYSTEM,
  type ChatMessage,
  type FastSystemParts,
} from './llm';
import { userAsksForRecipe } from './recipe-reply';
import { wantsStoryTurn } from './story-reply';

export { buildFastChatSystemPrompt, FAST_BASE_SYSTEM };
export type { FastSystemParts };

export type ReplyLaneId = 'fast' | 'deep';

export type LaneStatus =
  | 'pending'
  | 'ready'
  | 'usable'
  | 'committed'
  | 'voiced'
  | 'failed'
  | 'none';

export interface LaneOutcome {
  usable?: boolean;
  committed?: boolean;
  voiced?: boolean;
  failed?: boolean;
  ready?: boolean;
}

export type LaneDecision = ReplyLaneId | 'none' | 'wait';

export interface ReplyLaneConfig {
  id: ReplyLaneId;
  role: 'urgent' | 'analysis';
  /** Most recent messages sent to the model (must include the user turn). */
  historyCap: number;
  /** Hard cap on generated tokens for this lane. */
  maxTokensCap: number;
  /** Per-attempt wall-clock budget in ms (bounded by the turn deadline). */
  budgetMs: number;
  /** lean = trimmed prompt; rich = full buildChatSystemPrompt stack. */
  promptStyle: 'lean' | 'rich';
  /** The first acceptable sentence may stream/speak while the reply runs. */
  streamFirstSentence: boolean;
}

export interface ReplyLanePlan {
  fast: ReplyLaneConfig;
  deep: ReplyLaneConfig;
  /** true = both lanes launch together (complex ask); false = hedge timer. */
  parallel: boolean;
  launchDeep: 'parallel' | 'hedge';
  /** Delay before the hedge DEEP lane launches on a simple ask. */
  hedgeDelayMs: number;
  /** Why DEEP was selected; null means ordinary conversational turn. */
  deepReason: string | null;
}

export interface DeepLaneHints {
  /** Client already classified the turn as detailed (recipe/story/etc.). */
  detailed?: boolean;
  story?: boolean;
  contentContinuing?: boolean;
  /** Live-news turns are a multi-sentence summary, never a one-liner. */
  news?: boolean;
  replyMode?: string;
  longKind?: string | null;
  world?: string;
  persona?: string;
  storySession?: boolean;
}

/** FAST lane: lean prompt, 4 recent messages (~2 exchanges), 160-token tail. */
export const FAST_HISTORY_CAP = 4;
export const FAST_MAX_TOKENS = 160;
export const FAST_BUDGET_MS = 8_000;
/** DEEP lane: full prompt + history, longer answer, bounded later reply. */
export const DEEP_HISTORY_CAP = 8;
export const DEEP_MAX_TOKENS = 900;
export const DEEP_BUDGET_MS = 14_000;
/** Simple-turn hedge: if FAST has not committed in ~1.1s, DEEP starts too. */
export const HEDGE_DELAY_MS = 1_100;

export const FAST_LANE: Readonly<ReplyLaneConfig> = {
  id: 'fast',
  role: 'urgent',
  historyCap: FAST_HISTORY_CAP,
  maxTokensCap: FAST_MAX_TOKENS,
  budgetMs: FAST_BUDGET_MS,
  promptStyle: 'lean',
  streamFirstSentence: true,
};

export const DEEP_LANE: Readonly<ReplyLaneConfig> = {
  id: 'deep',
  role: 'analysis',
  historyCap: DEEP_HISTORY_CAP,
  maxTokensCap: DEEP_MAX_TOKENS,
  budgetMs: DEEP_BUDGET_MS,
  promptStyle: 'rich',
  streamFirstSentence: true,
};

/** Extra ask shapes that clearly benefit from the rich lane even when the
    reply-mode detector did not already flag them. Kept conservative: ordinary
    small talk stays on the FAST lane with a delayed hedge. */
const COMPLEX_ASK_RE = new RegExp(
  [
    '\\b(?:step[- ]by[- ]step|in[- ]depth|detailed\\s+(?:explanation|answer|guide|steps?)|troubleshoot(?:ing)?|debug(?:ging)?|walk\\s+me\\s+through|teach\\s+me|explain\\s+(?:how|why|the\\s+(?:science|process|difference))|compare\\s+.+\\s+(?:and|with|vs\\.?)\\s+.+|how\\s+to\\s+\\w+|how\\s+do\\s+i\\s+\\w+|write\\s+(?:me\\s+)?a\\s+(?:story|essay|poem|plan|recipe)|tell\\s+me\\s+a\\s+story|give\\s+me\\s+(?:a\\s+)?recipe)\\b',
    '(?:詳細|详细|一步一步|步驟|步骤|教我|解釋|解释|點解會|为什么会|為什麼會|講個故事|讲个故事|說個故事|说个故事|寫個故事|写个故事|幫我寫|帮我写|寫篇|写篇|整嘢食|整嘢食譜|食譜|食谱|點樣整|怎么弄|怎麼做|點樣做|做法|比較.+同|对比.+和)',
  ].join('|'),
  'i',
);

/** Corrected/unusual replies that should trigger a story/recipe deep pass. */
const RECIPE_ASK_RE = /(?:整|煮|食譜|食谱|recipe|cook|bake|煮飯|煮饭|炒|蒸|炆|煲)/i;

/** True when this turn deserves the DEEP lane configured. Pure. */
export function shouldUseDeepLane(message: string, hints: DeepLaneHints = {}): boolean {
  const text = String(message ?? '').trim();
  if (!text) return false;
  if (hints.detailed || hints.story || hints.contentContinuing || hints.news) return true;
  if (hints.longKind) return true;
  if (hints.replyMode && ['story', 'science', 'help', 'recipe', 'news'].includes(hints.replyMode)) {
    return true;
  }
  if (hints.world && /(?:^|\n)\s*(?:Recipe|Learn|Light news|Recent news|Web)\s*:/i.test(hints.world)) {
    return true;
  }
  if (wantsStoryTurn(text, { persona: hints.persona, storySession: hints.storySession })) return true;
  if (userWantsScience(text) || userWantsHelp(text)) return true;
  if (userAsksForRecipe(text)) return true;
  if (COMPLEX_ASK_RE.test(text)) return true;
  // A long, multi-clause question usually wants structure, not a quip.
  if (text.length >= 90 && /[?？]/.test(text)) return true;
  // Short explicit cooking asks ("煮個湯食譜") without the full recipe detector.
  if (text.length >= 6 && text.length <= 40 && RECIPE_ASK_RE.test(text) && /(?:點|点|怎|如何|教|help|want|想)/i.test(text)) {
    return true;
  }
  return false;
}

/** Choose lane configs + launch mode for one turn. Pure and testable. */
export function chooseReplyLanes(message: string, hints: DeepLaneHints = {}): ReplyLanePlan {
  const deep = shouldUseDeepLane(message, hints);
  return {
    fast: { ...FAST_LANE },
    deep: { ...DEEP_LANE },
    parallel: deep,
    launchDeep: deep ? 'parallel' : 'hedge',
    hedgeDelayMs: deep ? 0 : HEDGE_DELAY_MS,
    deepReason: deep ? classifyDeepReason(message, hints) : null,
  };
}

function classifyDeepReason(message: string, hints: DeepLaneHints): string {
  if (hints.story || wantsStoryTurn(message, { persona: hints.persona, storySession: hints.storySession })) {
    return 'story';
  }
  if (hints.news || hints.replyMode === 'news' || hints.longKind === 'science' || userWantsScience(message)) {
    return 'science-or-news';
  }
  if (hints.longKind === 'help' || userWantsHelp(message) || hints.replyMode === 'help') return 'how-to';
  if (userAsksForRecipe(message) || hints.replyMode === 'recipe') return 'recipe';
  if (hints.contentContinuing || hints.detailed) return 'continuation';
  return 'complex-ask';
}

function normalizeLane(v?: LaneOutcome | LaneStatus | null): {
  usable: boolean;
  voiced: boolean;
  committed: boolean;
  failed: boolean;
  ready: boolean;
} {
  if (!v) return { usable: false, voiced: false, committed: false, failed: false, ready: false };
  if (typeof v === 'string') {
    return {
      usable: v === 'usable' || v === 'committed' || v === 'voiced' || v === 'ready',
      voiced: v === 'voiced' || v === 'committed',
      committed: v === 'committed',
      failed: v === 'failed' || v === 'none',
      ready: v === 'ready' || v === 'usable' || v === 'committed' || v === 'voiced',
    };
  }
  const usable = Boolean(v.usable || v.ready);
  const voiced = Boolean(v.voiced || v.committed);
  return {
    usable,
    voiced,
    committed: Boolean(v.committed),
    failed: Boolean(v.failed),
    ready: usable || voiced || Boolean(v.ready),
  };
}

export interface LaneDecisionInput {
  fast?: LaneOutcome | LaneStatus | null;
  deep?: LaneOutcome | LaneStatus | null;
  /** Lane whose content is already visible/committed/spoken. */
  committed?: ReplyLaneId | null;
  fastUsable?: boolean;
  deepUsable?: boolean;
  fastFailed?: boolean;
  deepFailed?: boolean;
  fastVoiced?: boolean;
  fastCommitted?: boolean;
  deepVoiced?: boolean;
  deepCommitted?: boolean;
}

/**
 * Decide which lane owns the visible reply. Pure.
 *
 * Invariants:
 *  · FAST voiced/committed -> ALWAYS fast; DEEP can never overwrite.
 *  · DEEP usable before FAST produced anything -> deep (DEEP won the race).
 *  · FAST usable -> fast (first usable lane; deep stays a discarded hedge).
 *  · Both failed -> none; otherwise wait.
 */
export function decideLaneWinner(input: LaneDecisionInput): LaneDecision {
  const fast = normalizeLane(input.fast);
  const deep = normalizeLane(input.deep);
  const committed = input.committed ?? null;

  const fastVoiced = committed === 'fast'
    || fast.voiced
    || Boolean(input.fastVoiced)
    || Boolean(input.fastCommitted);
  const deepVoiced = committed === 'deep'
    || deep.voiced
    || Boolean(input.deepVoiced)
    || Boolean(input.deepCommitted);

  // Hard invariant: once FAST has spoken/committed any content, DEEP is dead.
  if (fastVoiced) return 'fast';

  const fastUsable = fast.usable || Boolean(input.fastUsable);
  const deepUsable = deep.usable || Boolean(input.deepUsable) || deepVoiced;
  const fastFailed = fast.failed || Boolean(input.fastFailed);
  const deepFailed = deep.failed || Boolean(input.deepFailed);

  if (fastUsable && !fastFailed) return 'fast';
  if (deepUsable && !deepFailed) return 'deep';
  if (fastFailed && deepFailed) return 'none';
  return 'wait';
}

/** Trim a message list to the lane's recent-turn cap (always keeps the tail). */
export function trimLaneHistory(messages: ChatMessage[], cap: number): ChatMessage[] {
  const n = Math.max(1, Math.floor(cap));
  return messages.length > n ? messages.slice(-n) : messages;
}
