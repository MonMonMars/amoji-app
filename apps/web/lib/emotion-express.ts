// J-214 — emotion express policy.
//
// Maps felt / content mood to short recorded vocal expressions (laugh, smile,
// giggle, chuckle, wow, gasp, oh, ha, aww, sigh, think) and decides WHEN one
// may lead a reply:
//   · only one vocal expression per character per cooldown window (no spam),
//   · never the same kind twice in a row when the pool has an alternative,
//   · a quiet thinking/curious reply may use the `think` hmm burst,
//   · the caller (voice.ts performSpeak) applies it only on sentenceLead, with
//     no caller leadOverride, no loading filler and no poke neutralPitch.
//
// The clips are nonverbal SFX: no text is injected into captions or history
// (rule J-211). `um` is deliberately NOT an express kind — that is the
// loading/wait cue, not an emotion.

import type { BurstClipKind } from './voice-clips';

export type ExpressKind = Exclude<BurstClipKind, 'um'>;

/** Minimum dominant emotion weight before a vocal expression may lead. */
export const EMOTION_EXPRESS_MIN = 0.55;

/** Minimum gap between two vocal expressions for the same companion. */
export const EMOTION_EXPRESS_COOLDOWN_MS = 12_000;

/**
 * Emotion / felt-mood key → expression pool. First entry is the favourite;
 * later entries give the anti-repeat rotation something different to say.
 */
export const EMOTION_EXPRESS_POOLS: Readonly<Record<string, readonly ExpressKind[]>> = {
  // Felt moods (lib/memory.ts detectMood / moodToHints)
  happy: ['laugh', 'smile', 'giggle', 'chuckle'],
  tired: ['sigh', 'aww', 'smile'],
  sad: ['sigh', 'aww'],
  angry: ['sigh', 'ha', 'oh'],
  anxious: ['gasp', 'sigh', 'think'],
  sick: ['sigh', 'aww'],
  // Core emotion ids (@amoji/emotion-core EMOTION_IDS)
  joy: ['laugh', 'smile', 'giggle', 'chuckle'],
  excitement: ['laugh', 'wow', 'giggle', 'smile'],
  pride: ['smile', 'chuckle', 'giggle'],
  love: ['smile', 'giggle', 'aww', 'chuckle'],
  contentment: ['smile', 'sigh', 'aww'],
  relief: ['sigh', 'smile', 'aww'],
  surprise: ['wow', 'gasp', 'oh'],
  fear: ['gasp', 'oh', 'aww'],
  sadness: ['sigh', 'aww'],
  shame: ['aww', 'sigh'],
  guilt: ['aww', 'sigh'],
  embarrassment: ['giggle', 'aww', 'smile'],
  anger: ['sigh', 'ha'],
  contempt: ['sigh', 'ha'],
  disgust: ['oh', 'sigh'],
  confusion: ['think', 'oh'],
  boredom: ['think', 'sigh'],
  jealousy: ['think', 'sigh'],
  // Curious / pondering (content cue or explicit caller hint)
  curious: ['think', 'oh', 'smile'],
  curiosity: ['think', 'oh', 'smile'],
  thinking: ['think', 'smile'],
  ponder: ['think', 'smile'],
};

/**
 * Reply text that sounds like she is thinking / curious / unsure. Kept narrow
 * so an ordinary answer does not get a "hmm" on every turn.
 */
const THINKING_CUE = /let\s+me\s+(?:think|see|check|figure)|i\s+wonder|just\s+wondering|\bcurious\b|唔知|不知道|唔確定|不确定|等我諗|諗下|想想|好奇|有趣|うーん|考えて|考え中|どうかな|気になる/i;

export function replySuggestsThinking(text: string): boolean {
  return THINKING_CUE.test(text);
}

interface ExpressState {
  lastKind: ExpressKind | null;
  lastAt: number;
  cursor: number;
}

const states = new Map<string, ExpressState>();

function stateFor(characterId: string): ExpressState {
  let state = states.get(characterId);
  if (!state) {
    state = { lastKind: null, lastAt: -Infinity, cursor: 0 };
    states.set(characterId, state);
  }
  return state;
}

export interface PickEmotionExpressionInput {
  characterId: string;
  hints?: Record<string, number>;
  /** Spoken reply text (used only for the quiet thinking cue). */
  text?: string;
  /** Injectable clock for tests. */
  now?: number;
  /** Injectable overrides for tests. */
  min?: number;
  cooldownMs?: number;
}

function bestEmotion(
  hints: Record<string, number> | undefined,
  min: number,
): { key: string; value: number; pool: readonly ExpressKind[] } | null {
  if (!hints) return null;
  let best: { key: string; value: number; pool: readonly ExpressKind[] } | null = null;
  for (const [rawKey, value] of Object.entries(hints)) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min) continue;
    const key = rawKey.toLowerCase();
    const pool = EMOTION_EXPRESS_POOLS[key];
    if (!pool || pool.length === 0) continue;
    if (!best || value > best.value) best = { key, value, pool };
  }
  return best;
}

/**
 * Pick one expression to lead this reply, or null when the mood is too softly
 * felt, no expressive clip maps to it, or the companion just expressed herself.
 * Updates the companion's rotation/cooldown when a clip is returned.
 */
export function chooseEmotionExpression(input: PickEmotionExpressionInput): ExpressKind | null {
  const now = input.now ?? Date.now();
  const min = input.min ?? EMOTION_EXPRESS_MIN;
  const cooldownMs = input.cooldownMs ?? EMOTION_EXPRESS_COOLDOWN_MS;
  const state = stateFor(input.characterId);
  if (now - state.lastAt < cooldownMs) return null;

  let pool: readonly ExpressKind[] | null = null;
  const dominant = bestEmotion(input.hints, min);
  if (dominant) {
    pool = dominant.pool;
  } else if (input.text && replySuggestsThinking(input.text)) {
    pool = EMOTION_EXPRESS_POOLS.thinking ?? null;
  }
  if (!pool || pool.length === 0) return null;

  let idx = ((state.cursor % pool.length) + pool.length) % pool.length;
  let kind = pool[idx]!;
  if (kind === state.lastKind && pool.length > 1) {
    idx = (idx + 1) % pool.length;
    kind = pool[idx]!;
  }
  state.lastKind = kind;
  state.lastAt = now;
  state.cursor = (idx + 1) % pool.length;
  return kind;
}

/**
 * Record an expression played outside the picker (e.g. the funny-path
 * playLaughBurst clip) so the same turn's reply does not stack a second one.
 */
export function noteEmotionExpression(
  characterId: string,
  kind: ExpressKind,
  now = Date.now(),
): void {
  const state = stateFor(characterId);
  state.lastKind = kind;
  state.lastAt = now;
}

/** Test helper — clear every companion's rotation and cooldown. */
export function resetEmotionExpressForTests(): void {
  states.clear();
}

/** Test helper — read-only snapshot of one companion's cooldown state. */
export function emotionExpressStateForTests(characterId: string): {
  lastKind: ExpressKind | null;
  lastAt: number;
  cursor: number;
} | null {
  const state = states.get(characterId);
  return state ? { ...state } : null;
}
