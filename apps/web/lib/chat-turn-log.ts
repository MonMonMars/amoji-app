// Chat log helpers — one guarded, idempotent append path for user turns.
//
// Owner 2026-11-25 (r298): "my message keeps looping on its own, it repeats
// and repeats on its own." The bubble was appended again for the SAME turn:
// the Web Speech recognizer re-delivers already-final results (see
// lib/speech-finals.ts), and send() had no per-message idempotency guard, so
// every re-delivery pushed the same user text into history again.
//
// Rules encoded here:
//   1. every appended user turn gets a stable, unique id (React key);
//   2. appending a turn equal to the last user turn WHILE IT IS STILL
//      UNANSWERED is a no-op — the repeat is dropped, not rendered.

import { continueLaterLine } from './barge-continue-later';
import { WAITING_BANKS } from './waiting-phase';

export interface ChatTurn {
  /** Stable unique id (React key). Older persisted rows may lack one. */
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  /** Sealed spoken clauses — prefer over replaying full `content` in the UI. */
  captionLines?: string[];
}

let idSeq = 0;

/** A stable unique id per turn — generated once at append, never in render. */
export function newMessageId(role: 'user' | 'assistant', now: number = Date.now()): string {
  idSeq += 1;
  return `${role}-${now.toString(36)}-${idSeq.toString(36)}`;
}

const norm = (s: string): string => s.replace(/[\s\u3000]+/g, ' ').trim();

/**
 * True when the tail of the log is this user message and no answer has landed
 * since (an empty row or the '…' wait placeholder is not an answer).
 */
export function hasPendingUserTurn(msgs: readonly ChatTurn[], text: string): boolean {
  const want = norm(text);
  if (!want) return false;
  for (let i = msgs.length - 1; i >= 0; i--) {
    const row = msgs[i]!;
    if (row.role === 'assistant') {
      const said = norm(row.content);
      if (said && said !== '…') return false; // answered → a repeat is a new turn
      continue;
    }
    return norm(row.content) === want;
  }
  return false;
}

/**
 * J-134 — is this row provisional state rather than something she said?
 *
 * `send()` pushes ONE transient assistant row (`content: '…'`) so the streamed
 * reply and `commitReply` could replace it in place. It is NOT a message: the
 * owner reported (twice) that words appear in the history box while a reply is
 * pending and then disappear. The room renders only real turns, so the log is
 * pixel-identical before the request and while it is pending. An empty
 * assistant row is the same thing — never a bubble.
 */
export function isProvisionalChatTurn(m: ChatTurn): boolean {
  if (m.role !== 'assistant') return false;
  if (m.captionLines?.length) return false; // sealed lines are real speech
  return !m.content.trim() || m.content.trim() === '…';
}

/**
 * Spoken wait / continue-later fillers are stalls, not conversation
 * (J-134 / J-181). They may be heard after 2 s; they must not sit in the
 * history box as if they were her reply.
 */
const LOADING_HISTORY_LINES = (() => {
  const lines = new Set<string>([
    continueLaterLine('yue'),
    continueLaterLine('zh'),
    continueLaterLine('en'),
    continueLaterLine('ja'),
    '好，呢段之後再繼續。我聽緊你。',
    '好，呢段之后再继续。我听紧你。',
  ]);
  for (const bank of Object.values(WAITING_BANKS)) {
    for (const stages of Object.values(bank)) {
      for (const stage of stages) {
        for (const line of stage) lines.add(line);
      }
    }
  }
  return lines;
})();

export function isLoadingHistoryTurn(m: ChatTurn): boolean {
  if (m.role !== 'assistant') return false;
  if (m.captionLines?.length) return false;
  return isLoadingCaptionLine(m.content);
}

/** Spoken wait / continue-later filler — never a chat-box caption. */
export function isLoadingCaptionLine(text: string): boolean {
  return LOADING_HISTORY_LINES.has((text ?? '').trim());
}

/**
 * The turns the chat history may render: real voice-in / voice-out only
 * (J-175 / ChatGPT·Grok conversation log). Drops the provisional `'…'` wait
 * row and spoken loading / continue-later fillers. Returns the SAME array
 * reference when there is nothing to drop, so a pending turn cannot cause a
 * pointless re-render of the whole log.
 *
 * Diary / memory affirmations are never appended here — they stay out of this
 * list (companion-diary is not rendered in the history box).
 */
export function visibleChatTurns(msgs: readonly ChatTurn[]): ChatTurn[] {
  const clean = msgs.filter((m) => !isProvisionalChatTurn(m) && !isLoadingHistoryTurn(m));
  return clean.length === msgs.length ? (msgs as ChatTurn[]) : clean;
}

/**
 * Append one user turn. Returns the SAME array (same reference) when the text
 * duplicates a still-unanswered turn, so callers can tell "dropped".
 * `replace` wipes the log first (r267 new-topic interrupt).
 */
export function appendUserTurn(
  msgs: readonly ChatTurn[],
  text: string,
  opts?: { replace?: boolean; force?: boolean; id?: string; now?: number },
): ChatTurn[] {
  const content = text.trim();
  if (!content) return msgs as ChatTurn[];
  // J-228: `force` is for a turn started from IDLE. The idempotency guard is
  // for an IN-FLIGHT duplicate (Web Speech re-delivery / queued final racing
  // a typed send), not for a leftover unanswered row from a turn that timed
  // out, failed or was interrupted — that row must never swallow his next ask.
  if (!opts?.replace && !opts?.force && hasPendingUserTurn(msgs, content)) return msgs as ChatTurn[];
  const turn: ChatTurn = {
    id: opts?.id ?? newMessageId('user', opts?.now),
    role: 'user',
    content,
  };
  return opts?.replace ? [turn] : [...msgs, turn];
}
