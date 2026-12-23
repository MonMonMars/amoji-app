'use client';
import { type Lang } from '../lib/prefs';
import {
  captionLinesForReply,
  captionParagraphFlagsForSealed,
} from '../lib/speech-caption';
export interface ChatMessageProps {
  role: 'user' | 'assistant';
  content: string;
  lang: Lang;
  accent: string;
  label?: string;
  liveClause?: string;
  tailStreaming?: boolean;
  /**
   * J-211 — keep the full committed body hidden (even while `captionLines`
   * is empty) so a voice-synced row never flashes unvoiced reply text.
   */
  hideBody?: boolean;
  captionLines?: string[];
}
export default function ChatMessage({ role, content, accent, label, liveClause, tailStreaming, hideBody, captionLines }: ChatMessageProps) {
  const isUser = role === 'user';
  const clause = liveClause?.trim() ?? '';
  const sealed = (!isUser && captionLines?.length) ? captionLines.map((s) => s.trim()).filter(Boolean) : [];
  /**
   * J-111 — a finished reply is ONE list of lines, whether its spoken clause
   * list was sealed or not. A reloaded message (or a reply whose speech was cut
   * short) has no sealed lines, so it is split from the stored text with the
   * same clause authority the caption roll used. Stored text is never rewritten.
   */
  const derived = (!isUser && !sealed.length && !tailStreaming && !hideBody) ? captionLinesForReply(content) : [];
  const displayLines = sealed.length ? sealed : derived.map((line) => line.text);
  const paragraphFlags = sealed.length
    ? captionParagraphFlagsForSealed(sealed, content)
    : derived.map((line) => !!line.paragraph);
  // The finished body is the line list (both sources), never a paragraph blob.
  // J-211: progressive spoken lines may paint while hideBody is true; only the
  // full committed body is withheld.
  const showLines = !isUser && !clause && !tailStreaming && displayLines.length > 0;
  const visible = isUser ? content : clause || ((tailStreaming || hideBody) ? '' : (showLines ? '' : content));
  const showLabel = !isUser && !!label && (!hideBody || showLines || !!clause);
  return (
    <div className={isUser ? 'text-right' : 'text-left'}>
      {showLabel && (<p className="mb-0.5 pl-1 text-[10px] font-medium uppercase tracking-widest" style={{ color: `${accent}b0` }}>{label}</p>)}
      {showLines && (
        <div className="space-y-2.5" data-testid="speech-caption-history">{displayLines.map((line, i) => (
          <div key={`cap-hist-${i}-${line.slice(0, 12)}`}>
            {paragraphFlags[i] && <div className="h-2" data-testid="caption-paragraph-gap" aria-hidden />}
            <p className="text-white/95" data-testid="speech-caption-line">{line}</p>
          </div>
        ))}</div>
      )}
      {visible !== '' && (
        <p className={isUser ? '' : clause ? 'text-white/95 italic' : 'text-white/95'} style={isUser ? { color: accent } : undefined}
          data-testid={!isUser && clause ? 'speech-caption' : undefined} aria-live={!isUser && clause ? 'polite' : undefined} aria-atomic={!isUser && clause ? true : undefined}>{visible}</p>
      )}
    </div>
  );
}
