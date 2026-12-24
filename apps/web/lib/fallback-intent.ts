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
import { userAsksForStory } from './story-reply';
import { detectTimeAsk } from './world-clock';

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

/** "What time is it" in every language the app speaks — including the
 *  particles ("而家係咩時間") and named-city forms ("而家東京係咩時間"). */
function isTimeAsk(text: string): boolean {
  return detectTimeAsk(text) !== null;
}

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

/** Points at a feeling or a greeting — the only lines presence may answer. */
const PRESENCE_ONLY_RE =
  /(?:開心|开心|唔開心|唔开心|不開心|不开心|好傷心|伤心|難過|难过|想喊|喊咗|嬲|生氣|生气|攰|累|辛苦|痛|寂寞|孤單|孤單|驚|惊|sad|happy|unhappy|tired|exhausted|angry|lonely|scared|upset|hello|hi\b|hey\b|你好|妳好|哈囉|哈啰|早晨|早晨呀|午安|晚安|早唞|bye|goodbye|再見|再见|多謝|多谢|thank|thanks|love you|愛你|爱你|愛してる|おはよう|こんにちは|こんばんは|おやすみ)/i;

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

  // J-199: only an explicit story ask is a story performance. 「再講多啲」 after
  // an explanation must not make the fallback lane serve a random fairy tale.
  if (userAsksForStory(text)) return { kind: 'performance', performance: 'story' };

  // Live facts she can answer locally (time) or only after a lookup.
  if (WEATHER_ASK_RE.test(text)) {
    return { kind: 'information', information: 'weather' };
  }
  if (NEWS_ASK_RE.test(text)) {
    return { kind: 'information', information: 'news' };
  }
  if (isTimeAsk(text)) {
    return { kind: 'information', information: 'time' };
  }

  if (TELL_ME_RE.test(text) || QUESTION_MARK_RE.test(text) || QUESTION_OPENER_RE.test(text)) {
    return { kind: 'question', information: 'question' };
  }

  // A bare feeling or greeting is the one case warmth may answer (J-069).
  if (PRESENCE_ONLY_RE.test(text)) return { kind: 'none' };

  // Everything else wants a reply, not comfort. This is where the 2026-12-08
  // defect lived: 「講你叫咩名呀」, 「你把聲又好似轉咗喎」 and
  // 「你識得做啲咩嘢呀」 all fell through to `none` and were answered with
  // 「我喺度㗎 慢慢嚟 唔使急」. Presence now answers only the line above.
  return { kind: 'question', information: 'question' };
}
