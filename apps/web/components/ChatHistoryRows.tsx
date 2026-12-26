'use client';
import ChatMessage from './ChatMessage';
import { visibleChatTurns, type ChatTurn } from '../lib/chat-turn-log';
import { resolveVoiceSyncedDisplay } from '../lib/reply-display';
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
 * J-211 (owner 2026-12-23): while the tail reply row owns the voice, it paints
 * ONLY the clauses the voice has announced — the full committed body stays
 * hidden across caption gaps too, so the bubble never flashes/reloads the
 * whole reply between clauses. Once speech settles it becomes the normal final
 * bubble (sealed clauses, or the stored full text for a cut reply).
 */
export interface ChatHistoryRowsProps {
  turns: readonly ChatTurn[];
  lang: Lang;
  accent: string;
  characterName: string;
  /** True while the log is scrolled to the live end. */
  pinnedBottom: boolean;
  /** J-211: the committed reply row that currently owns the reply voice. */
  voicedRowId?: string | null;
  /** J-222: failure/timeout row shown in full immediately (never withheld). */
  instantFullRowId?: string | null;
  /** J-211: clauses the voice has actually announced for that row. */
  spokenLines?: readonly string[];
}

export default function ChatHistoryRows({
  turns,
  lang,
  accent,
  characterName,
  pinnedBottom,
  voicedRowId = null,
  instantFullRowId = null,
  spokenLines = [],
}: ChatHistoryRowsProps) {
  const rows = visibleChatTurns(turns);
  return (
    <>
      {rows.map((m, i) => {
        const isTail = i === rows.length - 1;
        const activeVoiced = !!voicedRowId && m.role === 'assistant' && m.id === voicedRowId;
        const display = resolveVoiceSyncedDisplay({
          content: m.content,
          sealedLines: m.captionLines,
          spokenLines: activeVoiced ? spokenLines : undefined,
          voicing: activeVoiced && m.id !== instantFullRowId,
        });
        return (
          <ChatMessage
            key={m.id ?? `row-${i}`}
            role={m.role}
            content={m.content}
            captionLines={display.lines}
            hideBody={display.hideFullBody}
            tailStreaming={false}
            lang={lang}
            accent={accent}
            label={m.role === 'assistant' && isTail && pinnedBottom ? characterName : undefined}
          />
        );
      })}
    </>
  );
}
