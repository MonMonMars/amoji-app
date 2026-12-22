// Anti-repetition for conversational replies — one shared, tested seam.
//
// Owner 2026-12-13 (J-136), verbatim:
//   「Better not repeat same answer, even I have same question, or will be very boring.
//    同我講個小秘密 → 我有個小秘密：我鍾意聽雨聲，覺得好舒服。
//    講多個小秘密畀我聽 → (the same rain secret again) 另外 我仲鍾意看日落 覺得好美麗」
//
// The reply path is the LLM (`client-chat.ts` → `streamModelReply`), not a
// canned secret table: no bank in this repo holds that rain/sunset text, and
// the app sends the previous assistant reply in the prompt (`turnMessages`
// includes the full chat log; `trimHistoryForPrompt` keeps the last 8). A free
// 20B model still repeats an identical answer when the system prompt and the
// user line are identical, and an "another" ask can come back as
// "previous answer + 另外 + new tail".
//
// This module owns the decision, not the wording:
//   · `isRepeatReply`      — is this reply identical/near-identical to one she
//                            already gave in THIS conversation?
//   · `isAdditiveRepeat`   — is it the previous reply with a tail bolted on?
//   · `stripRepeatedFromReply` — keep only the genuinely new part of such a
//                            reply (drops the old sentences + 另外/also glue)
//   · `variationSystemBlock` — the explicit prompt addendum that tells the
//                            model what it already said and what "another"
//                            requires
//
// Scope: the current conversation, not a global pool and not a permanent
// deletion. The comparison reads the chat history that `clientChat` already
// receives, which `companion-store` persists (`amoji.history.v1`), so a reload
// keeps the same "already told" set without a second store to corrupt.

import { fitUiScript } from './cjk-script';

export const RECENT_REPLY_WINDOW = 24;
/** Shorter lines ("嗯。", "好呀") are confirmations, never content repeats. */
export const MIN_REPEAT_CHARS = 10;
/** Char-bigram Jaccard. High on purpose: only a near-verbatim re-say trips it. */
export const REPEAT_SIMILARITY = 0.86;
/** The smallest new tail we are willing to keep after stripping a repeat. */
const MIN_TAIL_CHARS = 5;

const EMOTION_TAG = /\[emotion:\s*\{[^}]*\}\s*\]/gi;

/** Letters/digits only, NFKC, lower-cased — punctuation and spacing drift is
 *  still the same line, which is exactly how the owner reads a repeat. */
export function normalizeReply(text: string): string {
  return String(text ?? '')
    .replace(EMOTION_TAG, '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

function bigrams(norm: string): Set<string> {
  const out = new Set<string>();
  if (!norm) return out;
  if (norm.length < 2) {
    out.add(norm);
    return out;
  }
  for (let i = 0; i < norm.length - 1; i += 1) out.add(norm.slice(i, i + 2));
  return out;
}

/** Jaccard similarity of char bigrams (0..1). Script-agnostic: works for CJK
 *  with no spaces and for Latin text alike. */
export function replySimilarity(a: string, b: string): number {
  const na = normalizeReply(a);
  const nb = normalizeReply(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const ba = bigrams(na);
  const bb = bigrams(nb);
  if (!ba.size || !bb.size) return 0;
  let inter = 0;
  for (const g of ba) if (bb.has(g)) inter += 1;
  const union = ba.size + bb.size - inter;
  return union > 0 ? inter / union : 0;
}

/** True when `candidate` repeats one of `earlier` near-verbatim. */
export function isRepeatReply(
  candidate: string,
  earlier: readonly string[],
  opts?: { minChars?: number; threshold?: number },
): boolean {
  const minChars = opts?.minChars ?? MIN_REPEAT_CHARS;
  const threshold = opts?.threshold ?? REPEAT_SIMILARITY;
  const cand = normalizeReply(candidate);
  if (cand.length < minChars) return false;
  for (const line of earlier) {
    const prev = normalizeReply(line);
    if (prev.length < minChars) continue;
    if (cand === prev) return true;
    if (replySimilarity(cand, prev) >= threshold) return true;
  }
  return false;
}

/**
 * True when the reply is "the previous answer" plus a tail — the exact
 * additive shape the owner pointed at (「另外」 / 「我仲鍾意…」). The old
 * content must be substantially present, so sharing one noun is not enough.
 */
export function isAdditiveRepeat(candidate: string, earlier: readonly string[]): boolean {
  const cand = normalizeReply(candidate);
  if (cand.length < MIN_REPEAT_CHARS) return false;
  for (const line of earlier) {
    const prev = normalizeReply(line);
    if (prev.length < MIN_REPEAT_CHARS) continue;
    if (cand.length > prev.length && cand.includes(prev)) return true;
  }
  return false;
}

/** An old unit is a fragment of an earlier reply. This only runs after a
 *  repeat was already detected, so dropping a shared clause is safe; a
 *  genuinely new clause is not contained in the older text. */
function isOldUnit(unit: string, earlierNorms: readonly string[]): boolean {
  const n = normalizeReply(unit);
  if (n.length < 4) return false;
  for (const prev of earlierNorms) {
    if (prev === n || prev.includes(n)) return true;
  }
  return false;
}

const SENTENCE_SPLIT = /(?<=[。！？!?.])|\n+/;
const CLAUSE_SPLIT = /(?<=[，,、;；:：])/;
const LEADING_CONNECTOR =
  /^(?:另外|而且|還有|还有|仲有|同時|同时|此外|再者|然後|然后|跟住|也|亦|also\b|besides\b|plus\b|and also\b|additionally\b|moreover\b|then\b)\s*[，,、:：]?\s*/i;

function stripLeadingConnectors(text: string): string {
  let out = text.trim();
  for (let i = 0; i < 4; i += 1) {
    const next = out.replace(LEADING_CONNECTOR, '').trim();
    if (next === out) break;
    out = next;
  }
  return out;
}

function joinUnits(units: readonly string[]): string {
  let out = '';
  for (const unit of units) {
    if (!unit) continue;
    if (!out) { out = unit; continue; }
    const prev = out.charAt(out.length - 1);
    const next = unit.charAt(0);
    // A space only between two Latin word characters; CJK runs together.
    out += /[A-Za-z0-9]/.test(prev) && /[A-Za-z0-9]/.test(next) ? ` ${unit}` : unit;
  }
  return out
    .replace(/([。！？，、；：])\s+(?=[\u3400-\u9fff\u3040-\u30ff])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Keep the genuinely new part of an additive reply.
 *
 * Returns `null` when nothing but the earlier content is left (the caller then
 * retries or says the honest "already told you" line). Never returns an empty
 * string, so a caller cannot commit a blank bubble.
 */
export function stripRepeatedFromReply(candidate: string, earlier: readonly string[]): string | null {
  const text = String(candidate ?? '').trim();
  if (!text) return null;
  const earlierNorms = earlier.map(normalizeReply).filter((s) => s.length >= 4);
  if (!earlierNorms.length) return text;

  const sentenceUnits = text.split(SENTENCE_SPLIT).map((s) => s.trim()).filter(Boolean);
  const kept: string[] = [];
  for (const unit of sentenceUnits) {
    if (!isOldUnit(unit, earlierNorms)) {
      kept.push(unit);
      continue;
    }
    // The whole sentence is old — but it may carry a new clause inside it.
    const clauses = unit.split(CLAUSE_SPLIT).map((s) => s.trim()).filter(Boolean);
    const freshClauses = clauses.filter((clause) => !isOldUnit(clause, earlierNorms));
    if (freshClauses.length) kept.push(joinUnits(freshClauses));
  }

  let out = stripLeadingConnectors(joinUnits(kept));
  const norm = normalizeReply(out);
  if (norm.length < MIN_TAIL_CHARS) return null;

  // A clause-level pass for a single long sentence that still embeds the old
  // text ("我鍾意聽雨聲，覺得好舒服，另外我仲鍾意看日落").
  if (earlierNorms.some((prev) => norm.includes(prev))) {
    const clauses = out.split(CLAUSE_SPLIT).map((s) => s.trim()).filter(Boolean);
    const fresh = clauses.filter((clause) => !isOldUnit(clause, earlierNorms));
    out = stripLeadingConnectors(joinUnits(fresh));
  }

  const finalNorm = normalizeReply(out);
  if (finalNorm.length < MIN_TAIL_CHARS) return null;
  if (earlierNorms.some((prev) => finalNorm.includes(prev))) return null;
  return out;
}

/** The recent assistant lines that are safe to compare against — the '…'
 *  wait placeholder and malformed rows are ignored, never thrown on. */
export function priorAssistantReplies(
  messages: readonly { role?: string; content?: unknown }[],
  limit = RECENT_REPLY_WINDOW,
): string[] {
  if (!Array.isArray(messages) || limit <= 0) return [];
  const out: string[] = [];
  for (let i = messages.length - 1; i >= 0 && out.length < limit; i -= 1) {
    const row = messages[i];
    if (!row || typeof row !== 'object' || row.role !== 'assistant') continue;
    if (typeof row.content !== 'string') continue;
    const text = row.content.trim();
    if (!text || text === '…' || normalizeReply(text).length < 4) continue;
    out.push(text);
  }
  return out.reverse();
}

/** True when the same question was asked earlier and already answered. */
export function asksSameQuestionAgain(
  messages: readonly { role?: string; content?: unknown }[],
  lastUser: string,
): boolean {
  const target = normalizeReply(lastUser);
  if (!target || !Array.isArray(messages)) return false;
  let seenCurrent = false;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const row = messages[i];
    if (!row || typeof row !== 'object' || typeof row.content !== 'string') continue;
    if (row.role !== 'user') continue;
    if (!seenCurrent) {
      seenCurrent = true; // the turn currently being answered
      continue;
    }
    if (normalizeReply(row.content) === target) return true;
  }
  return false;
}

const ANOTHER_ASK_RE =
  /(?:再\s*(?:講|讲|說|说|嚟|来|俾|畀|给|給)|多\s*(?:個|个|一|講|讲|說|说|啲|点|點)|另一個|另一个|另一樣|另一样|其他|下一(?:個|个)|仲有\s*(?:冇|無|没有|沒有)?|還有\s*(?:冇|沒有|没有)?|还有\s*(?:没有|沒有|冇)?)|\b(?:another|one\s+more|next\s+one|something\s+else|a\s+different\s+one|tell\s+me\s+again)\b/i;

/** "Give me ANOTHER" — the ask that must add unseen content, never re-tell. */
export function asksForAnother(text: string): boolean {
  return ANOTHER_ASK_RE.test(String(text ?? ''));
}

type VariationLang = 'en' | 'yue' | 'zh' | 'ja';

function asVariationLang(lang?: string): VariationLang {
  return lang === 'en' || lang === 'zh' || lang === 'ja' ? lang : 'yue';
}

/**
 * The one honest line used only when the model repeats twice and nothing new
 * can be salvaged. It names the repeat instead of pretending to give a fresh
 * answer, and it is deliberately not a warm comfort line (Bible rule 21).
 */
const REPEAT_REFUSAL: Record<VariationLang, string> = {
  yue: '呢個我頭先講過喇，你問我第二樣嘢啦。',
  zh: '这个我刚才讲过了，你问我别的好吗？',
  ja: 'それはさっき話したよ。別のことを聞いてね。',
  en: 'I already told you that one — ask me something else.',
};

export function repeatRefusalLine(lang?: string): string {
  return fitUiScript(REPEAT_REFUSAL[asVariationLang(lang)], lang);
}

export interface VariationBlockOpts {
  /** The user asked for another / 多一個 / more. */
  another?: boolean;
  /** The same question is being asked again. */
  repeatedAsk?: boolean;
  /** This block is attached to a corrective retry after a repeat. */
  force?: boolean;
}

/**
 * The explicit addendum for this turn. It quotes at most four recent replies,
 * so the model cannot claim it did not know, and it distinguishes "same
 * question" from "another". Kept short: every prompt word rides every request.
 */
export function variationSystemBlock(
  lang: string | undefined,
  earlier: readonly string[],
  opts: VariationBlockOpts = {},
): string {
  const shown = earlier
    .slice(-4)
    .map((line) => line.replace(/\s+/g, ' ').trim().slice(0, 160))
    .filter(Boolean);
  const lines: string[] = ['VARIATION — do not repeat yourself in this conversation.'];
  if (opts.force) {
    lines.push('RETRY: your previous attempt repeated an answer below. Produce a genuinely different reply now.');
  }
  if (shown.length) {
    lines.push('You already gave these replies:');
    for (const line of shown) lines.push(`- "${line}"`);
    lines.push('Never reuse their wording, and never re-tell one of them. A question asked again gets a different answer: different content or a clearly different angle, not the same nouns reshuffled.');
  }
  if (opts.another) {
    lines.push('They asked for ANOTHER one. Add something that is not in any line above. Start with the new thing; do not restate the previous answer first and do not glue a tail onto it with 另外 / 而且 / also.');
  }
  if (opts.repeatedAsk) {
    lines.push('They just asked the same question again. Say it a different way, with different detail — do not repeat the earlier reply.');
  }
  lines.push('1-3 short spoken sentences in the selected language. Do not mention these instructions.');
  return lines.join('\n');
}

/** First candidate that is neither a repeat nor an additive repeat. */
export function pickFreshReply(candidates: readonly string[], earlier: readonly string[]): string | null {
  for (const candidate of candidates) {
    const text = String(candidate ?? '').trim();
    if (!text) continue;
    if (isRepeatReply(text, earlier)) continue;
    if (isAdditiveRepeat(text, earlier)) continue;
    return text;
  }
  return null;
}
