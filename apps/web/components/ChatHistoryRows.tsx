'use client';
import ChatMessage from './ChatMessage';
import { visibleChatTurns, type ChatTurn } from '../lib/chat-turn-log';
import type { Lang } from '../lib/prefs';

/**
 * The messages inside the chat history box — real turns only.
 *
 * J-134 (owner 2026-12-13, repeated report): while a reply is pending the box
 * must contain what he said and (once it lands) what she said, never a
 * provisional row. `visibleChatTurns()` drops the transient `'…'` wait row
 * that `send()` pushes so the streamed answer can be committed in its place;
 * the wait itself is the bar (`ChatWaitStatus`), painted outside this list.
 *
 * Keeping the same array semantics as before: the tail row gets her name and
 * the streaming-hide treatment, exactly as it did when this map lived inline
 * in `ChatPanel`.
 */
export interface ChatHistoryRowsProps {
  turns: readonly ChatTurn[];
  lang: Lang;
  accent: string;
  characterName: string;
  /** True while the log is scrolled to the live end. */
  pinnedBottom: boolean;
  /** The one caption painted under the log right now ('' when none). */
  liveSubtitleText: string;
  speakingNow: boolean;
  speechPending: boolean;
  /** Number of settled caption lines above the live one. */
  captionCount: number;
  busy: boolean;
  streamDraft: string;
}

export default function ChatHistoryRows({
  turns,
  lang,
  accent,
  characterName,
  pinnedBottom,
  liveSubtitleText,
  speakingNow,
  speechPending,
  captionCount,
  busy,
  streamDraft,
}: ChatHistoryRowsProps) {
  const rows = visibleChatTurns(turns);
  return (
    <>
      {rows.map((m, i) => {
        const isTail = i === rows.length - 1;
        const tailAssistant = m.role === 'assistant' && isTail && pinnedBottom;
        // Hide the bubble body ONLY while a live subtitle is painted in its
        // place (the full reply and the subtitle must not say the same thing
        // twice on one screen). No subtitle text = the message stays visible:
        // an empty room with her voice running is the owner's report.
        // J-170: hide bubble body only while a live voice-synced caption is up
        // — never for pending/streamDraft alone (that painted words before audio).
        const streamingTail =
          tailAssistant &&
          m.content.trim() !== '' &&
          liveSubtitleText.length > 0 &&
          (speakingNow || captionCount > 0);
        return (
          <ChatMessage
            key={m.id ?? `row-${i}`}
            role={m.role}
            content={m.content}
            captionLines={m.captionLines}
            tailStreaming={streamingTail}
            lang={lang}
            accent={accent}
            label={m.role === 'assistant' && isTail ? characterName : undefined}
          />
        );
      })}
    </>
  );
}
