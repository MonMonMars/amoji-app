// What did the user actually ask for? — the zero-latency fallback lane's gate.
//
// Owner 2026-12-07, third report of the same shape:
//   跳隻舞嚟睇下   → 我喺度㗎 / 慢慢嚟      (no dance)
//   講個笑話嚟聽下 → 聽到喇 / 我陪住你      (no joke)
// Both turns expected concrete content, but `localFallbackReply` in
// client-chat.ts only had presence lines and picked one by the LENGTH of the
// message. It never asked what the user wanted. This module is the one place
// that answers that question before a presence line may be spoken.
//
// It is deliberately pure (no DOM, no storage) and reuses the intent helpers
// that already own each verb instead of copying their regexes:
//   moves.ts        — dance / sing
//   story-reply.ts  — story
//   reply-mode.ts   — joke / weather / news (regexes exported for this seam)

import { detectMove } from './moves';
import { JOKE_ASK_RE, NEWS_ASK_RE, WEATHER_ASK_RE } from './reply-mode';
import { userWantsStory } from './story-reply';

export type ConcretePerformance = 'joke' | 'dance' | 'sing' | 'story';
export type ConcreteInformation = 'weather' | 'news' | 'time' | 'question';
export type ConcreteAnswerKind = 'none' | 'performance' | 'information' | 'question';

export interface ConcreteAnswerIntent {
  kind: ConcreteAnswerKind;
  /** Set when `kind === 'performance'`. */
  performance?: ConcretePerformance;
  /** Set when `kind` is `information` / `question`. */
  information?: ConcreteInformation;
}

/** "What time is it" in every language the app speaks. */
const TIME_ASK_RE =
  /(?:而家|依家|现在|現在|今日|今天)?\s*(?:幾點|几点|幾點鐘|几点钟|咩時間|什么时间|什麼時間|現在時間|现在时间)|\bwhat(?:'s| is)?\s+the\s+time\b|\bwhat\s+time\s+is\s+it\b|\btime\s+now\b|今何時|いま何時|何時ですか/i;

/**
 * An explicit "tell me X" that is not a yes/no question and may come without
 * a question mark ("話我知", "講俾我聽", "tell me about…").
 */
const TELL_ME_RE =
  /\b(?:tell|show|explain|teach)\s+me\b|講(?:我知|俾我聽|给我听|給我聽)|讲(?:我知|给我听|給我聽)|話我知|话我知|告訴我|告诉我|教我|同我講|同我讲|解釋|解释/i;

/** A direct question, with or without a trailing question mark. */
const QUESTION_MARK_RE = /[?？]\s*$/;
const QUESTION_OPENER_RE =
  /^(?:點解|点解|為什麼|为什么|點樣|点样|幾時|几时|邊度|边度|邊個|边个|係咪|系咪|有冇|有没有|可唔可以|可不可以|點算|点算|乜嘢|咩嘢|什麼|什么|why|how|what|when|where|who|whose|which|can you|could you|would you|do you|does |did |is it|are you|will you|tell me|explain|teach me|話我知|话我知|講我知|讲我知|告訴我|告诉我|教我)/i;

/**
 * Classify a user line for the fallback lane.
 *
 * `none` is the ONLY result that may be answered with a warm presence line.
 * Everything else expects content: a performance, live information, or a
 * direct answer. Callers must never swap those for "I'm here" / "take your
 * time" — that is exactly the 2026-12-07 defect.
 */
export function expectsConcreteAnswer(lastUser: string): ConcreteAnswerIntent {
  const text = (lastUser ?? '').trim();
  if (!text) return { kind: 'none' };

  // Performance first: "講個笑話" must not be read as a generic tell-me.
  if (JOKE_ASK_RE.test(text)) {
    return { kind: 'performance', performance: 'joke' };
  }

  const move = detectMove(text);
  if (move === 'dance') return { kind: 'performance', performance: 'dance' };
  if (move === 'sing') return { kind: 'performance', performance: 'sing' };

  if (userWantsStory(text)) return { kind: 'performance', performance: 'story' };

  // Live facts she can answer locally (time) or only after a lookup.
  if (WEATHER_ASK_RE.test(text)) {
    return { kind: 'information', information: 'weather' };
  }
  if (NEWS_ASK_RE.test(text)) {
    return { kind: 'information', information: 'news' };
  }
  if (TIME_ASK_RE.test(text)) {
    return { kind: 'information', information: 'time' };
  }

  if (TELL_ME_RE.test(text) || QUESTION_MARK_RE.test(text) || QUESTION_OPENER_RE.test(text)) {
    return { kind: 'question', information: 'question' };
  }

  return { kind: 'none' };
}
