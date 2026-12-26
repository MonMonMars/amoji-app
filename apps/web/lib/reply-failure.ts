// Honest failure copy for a turn whose model call did not produce an answer.
//
// Owner 2026-12-08: "Seems the LLM super dumb and super slow too" — the same
// three comfort lines (我喺度㗎 / 慢慢嚟 / 唔使急) came back for different
// questions. Those lines were a canned bank spoken when every model lane
// failed, so a connection failure looked like her opinion and the owner could
// not tell "the model failed" from "this is her answer".
//
// A failure is now said plainly: one short apology, no question, and a
// separate attribution note that the UI can show. The old comfort banks are
// gone from the answer path entirely.

import { fitUiScript } from './cjk-script';

/** Why the turn could not be answered — for the note and for tests/logs. */
export type ReplyFailureReason = 'timeout' | 'unreachable' | 'empty' | 'nonsense';

const FAILURE_LINES: Record<'yue' | 'zh' | 'ja' | 'en', string> = {
  yue: '唔好意思，我而家連唔到語言模型，答你唔到。',
  zh: '不好意思，我现在连不上语言模型，回答不了你。',
  ja: 'ごめん、いま言語モデルにつながらなくて答えられない。',
  en: "Sorry — I can't reach my language model right now, so I can't answer that.",
};

const FAILURE_NOTES: Record<'yue' | 'zh' | 'ja' | 'en', string> = {
  yue: '（連唔到語言模型，呢句係連線問題嘅通知，唔係我嘅答案。可以再試一次。）',
  zh: '（连不上语言模型，这句是连接问题的通知，不是我的答案。可以再试一次。）',
  ja: '（言語モデルにつながらなかったので、これは接続の通知で、答えではないよ。もう一度ためしてね。）',
  en: "(I couldn't reach the language model — this note is a connection error, not her answer. You can try again.)",
};

function asLang(lang?: string): keyof typeof FAILURE_LINES {
  return lang === 'zh' || lang === 'ja' || lang === 'en' ? lang : 'yue';
}

/** The spoken apology. Short, finished, and never a question. */
export function brainFailureLine(lang?: string): string {
  return fitUiScript(FAILURE_LINES[asLang(lang)], lang);
}

/** The UI attribution line: says the model failed, in the same language. */
export function brainFailureNote(lang?: string): string {
  return fitUiScript(FAILURE_NOTES[asLang(lang)], lang);
}

/**
 * Classify a thrown model error without leaking HTTP detail into speech.
 *
 * J-222: a lane race rejects with an `AggregateError` whose own `.message` is
 * empty — the real reasons live in `.errors` (`'… too slow'`, `'aborted'`).
 * Reading only `.message` classified a budget-expired wait as 'unreachable',
 * so the owner heard the old "can't reach the model" line at 11 s instead of
 * the J-222 timeout line ("not working — ask again / ask a new question").
 */
export function classifyBrainFailure(err: unknown): ReplyFailureReason {
  if (err && typeof err === 'object' && 'errors' in err) {
    const nested = (err as { errors?: unknown }).errors;
    if (Array.isArray(nested) && nested.length > 0) {
      const reasons = nested.map(classifyBrainFailure);
      if (reasons.includes('timeout')) return 'timeout';
      if (reasons.includes('empty')) return 'empty';
      return 'unreachable';
    }
  }
  const message = err instanceof Error ? err.message : String(err ?? '');
  if (/\btoo slow\b|abort|timeout|timed out/i.test(message)) return 'timeout';
  if (/\bempty\b/i.test(message)) return 'empty';
  return 'unreachable';
}
