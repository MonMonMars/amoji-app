'use client';
import { t, type Lang } from '../lib/prefs';

/**
 * The waiting state that sits inside the chat room's log while a reply is
 * being made.
 *
 * J-099 (owner 2026-12-12): the wait is a BAR, not a paragraph. A pulsing dot
 * beside the indeterminate bar carries "she is working" with no fake %.
 *
 * J-134 (owner 2026-12-13, repeated report): the box must show the bar only.
 * He reported the same thing twice —
 *   「when ask a question, it will loading and has some loading words showing
 *    and the loading words disappear, please don't show those loading words in
 *    chat history box.」
 * J-099 had already stopped the caption roll and the '…' bubble, but the long
 * wait still painted ONE phase line (「等我度下先。」 / "Let me think") in the
 * log at 2 s and replaced it at 8 s — words that appear and then vanish. They
 * are no longer painted: the box shows only the bar, exactly what he asked
 * for. The line still exists for a screen reader via `aria-label`, so the
 * waiting state stays announced without printing words into the history.
 */
export interface ChatWaitStatusProps {
  lang: Lang;
  characterName: string;
  /** Phase line due at 2 s / 8 s (J-099). Accessibility only — never painted (J-134). */
  label?: string;
}

export default function ChatWaitStatus({ lang, characterName, label }: ChatWaitStatusProps) {
  return (
    <div
      data-testid="thinking-status"
      className="flex flex-col items-start gap-1.5"
      role="status"
      aria-live="polite"
      aria-label={label || t(lang, 'typing', { name: characterName })}
    >
      <div className="flex items-center gap-2" aria-hidden>
        <span className="ui-wait-dot h-1.5 w-1.5 rounded-full bg-white/60" />
        {/* Indeterminate wait bar — no fake % (reply progress is unknown). */}
        <div className="ui-thinking-bar h-0.5 w-28 overflow-hidden rounded-full bg-white/10">
          <div className="ui-thinking-bar-fill h-full w-1/3 rounded-full bg-white/50" />
        </div>
      </div>
    </div>
  );
}
