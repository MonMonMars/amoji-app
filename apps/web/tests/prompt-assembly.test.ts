// Prompt assembly — one pure place, so the decisions are assertable.
//
// Owner 2026-12-09: "please make the LLM smarter and faster response", after
// an angrier report of the same symptom:
//
//   Q: 講你叫咩名呀      A: 我喺度㗎 慢慢嚟 唔使急
//   Q: 你把聲又好似轉咗喎 A: 我喺度㗎 慢慢嚟 唔使急
//   Q: 你識得做啲咩嘢呀  A: 唔使急 我有的是時間陪你
//
// Three unrelated questions, one comfort bank. That bank was `FALLBACK_BANKS`
// in client-chat.ts, chosen by `(msg.length % 3)` — which is why three of the
// four answers were identical and the fourth was the same bank's third line.
// The intent gate (`fallback-intent.ts`, 2026-12-08) now sends every one of
// those questions to the honest failure line instead. These tests pin that,
// and pin the shape of the assembled system prompt.
import { describe, expect, it } from 'vitest';
import { buildChatSystemPrompt, localFallbackReply } from '../lib/client-chat';
import { expectsConcreteAnswer } from '../lib/fallback-intent';
import { COMPANION_MODALITY_RULES } from '../lib/self-modality';
import { REPLY_MODE_CHART, replyModeSystemBlock, resolveReplyMode } from '../lib/reply-mode';

/** The exact four lines from the owner's report. */
const OWNER_QUESTIONS = [
  '講你叫咩名呀',
  '聽唔聽到講嘢',
  '你把聲又好似轉咗喎',
  '你識得做啲咩嘢呀',
];

/** The comfort bank the owner heard, verbatim. */
const CANNED = ['我喺度㗎', '慢慢嚟', '唔使急', '我陪住你', '我有的是時間陪你'];

describe('the owner\'s four questions are never answered with the comfort bank', () => {
  it('classifies every one of them as wanting a real answer', () => {
    for (const q of OWNER_QUESTIONS) {
      expect(expectsConcreteAnswer(q).kind, q).not.toBe('none');
    }
  });

  it('has no fallback reply that repeats a comfort line across those questions', () => {
    const replies = OWNER_QUESTIONS.map((q) => localFallbackReply(q, 'yue'));
    for (const [i, r] of replies.entries()) {
      for (const comfort of CANNED) {
        expect(r.reply, `${OWNER_QUESTIONS[i]} → ${r.reply}`).not.toContain(comfort);
      }
      // A failed turn may share one line across questions — it is allowed to,
      // because it is flagged as a failure (`failed`) and the UI attributes
      // it, so it is never read as her opinion. What it may not be is comfort.
      expect(r.failed, OWNER_QUESTIONS[i]).toBe('unreachable');
    }
  });
});

describe('buildChatSystemPrompt — her channels survive assembly', () => {
  const assembled = buildChatSystemPrompt({
    language: 'yue',
    persona: 'Saori Kamiya Llunne — warm, playful Cantonese companion.',
    modeBlock: `\n${replyModeSystemBlock(REPLY_MODE_CHART.casual, 'yue')}`,
  });

  it('contains the whole modality block, not a clipped copy', () => {
    expect(assembled).toContain(COMPANION_MODALITY_RULES);
    expect(assembled).toContain('do not argue about your own abilities');
  });

  it('places it before the language rules and the persona', () => {
    const at = assembled.indexOf(COMPANION_MODALITY_RULES);
    expect(at).toBeGreaterThan(-1);
    expect(at).toBeLessThan(assembled.indexOf('Language: ALWAYS reply in natural Hong Kong Cantonese'));
    expect(at).toBeLessThan(assembled.indexOf('Persona: Saori'));
  });

  it('keeps the Cantonese rules and the emotion tag that were already there', () => {
    expect(assembled).toContain('Language: ALWAYS reply in natural Hong Kong Cantonese');
    expect(assembled).toContain('never Mandarin 的/了/吗/呢/吧');
    expect(assembled).toContain('[emotion:{"<emotion>":0..1,...}]');
    expect(assembled).toContain('REPLY MODE / 回覆模式：casual');
  });

  it('stays inside its prompt-size budget', () => {
    // Every prompt word rides every free-lane request and the shared queue
    // prices first token by prompt size (see the r97 note in llm.ts). The
    // budget is a tripwire against silent bloat, not an optimisation target:
    // the modality paragraph costs ~830 chars and buys self-knowledge.
    expect(assembled.length).toBeLessThan(10_200);
    expect(assembled.length).toBeGreaterThan(8_000);
    expect(assembled).toContain('age 21 or older');
  });

  it('does not put the modality claim inside a per-turn addendum', () => {
    // It must be a base-prompt fact: a story/science addendum can override
    // length rules, and a channel rule that can be overridden is not a rule.
    const withAddenda = buildChatSystemPrompt({
      language: 'yue',
      oneTopicAppendix: '\nTOPIC MIXTURE: stay on one topic.',
      martialBlock: '\nMARTIAL: prose only.',
    });
    expect(withAddenda).toContain(COMPANION_MODALITY_RULES);
  });
});

describe('reply mode is resolved from the question, not from a chip', () => {
  it('answers a direct question in the casual short mode', () => {
    const mode = resolveReplyMode('講你叫咩名呀', {});
    expect(mode.id).toBe('casual');
    expect(mode.maxTokens).toBeGreaterThanOrEqual(280);
  });
});
