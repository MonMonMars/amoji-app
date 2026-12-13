/**
 * J-134 — the chat history box shows the BAR, then her reply. Never words.
 *
 * Owner, 2026-12-13 (repeated report — he had told us once already):
 *   「a problem I mention before, seems not fix yet, when ask a question, it
 *    will loading and has some loading words showing and the loading words
 *    disappear, please don't show those loading words in chat history box.」
 *   「in the chat history block, the loading words shows in the box and the
 *    loading words disappeared, and then show the loading bar, and then finally
 *    the caption together with the voice. actually you only need to show the
 *    loading bar and final caption together with caption voice. no need to show
 *    the loading words.」
 *
 * J-099 removed two earlier word sources (the caption roll of a waiting line
 * and the '…' bubble). One source was left: the long-wait PHASE line
 * (`data-testid="wait-phase"`, painted at 2 s, replaced at 8 s, cleared when the
 * answer lands) — words in the box that appear and then disappear.
 *
 * These tests render the two real production units: `ChatWaitStatus` (the wait
 * painted inside the log) and `ChatHistoryRows` (the message list).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

import ChatHistoryRows from '../components/ChatHistoryRows';
import ChatWaitStatus from '../components/ChatWaitStatus';
import { isProvisionalChatTurn, visibleChatTurns, type ChatTurn } from '../lib/chat-turn-log';
import { WAITING_SECOND_LINE_MS, waitingPhaseLabel } from '../lib/waiting-phase';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');
const panel = read('components/ChatPanel.tsx');

/** Visible text of a static-markup string: tags (and their attributes) removed. */
const visibleText = (html: string): string =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&[a-zA-Z#0-9]+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const waitHtml = (label: string, lang: 'en' | 'yue' | 'zh' | 'ja' = 'yue') =>
  renderToStaticMarkup(<ChatWaitStatus lang={lang} characterName="小雨" label={label} />);

const rowsHtml = (turns: readonly ChatTurn[], overrides: Partial<Parameters<typeof ChatHistoryRows>[0]> = {}) =>
  renderToStaticMarkup(
    <ChatHistoryRows
      turns={turns}
      lang="en"
      accent="#ffd166"
      characterName="小雨"
      pinnedBottom
      liveSubtitleText=""
      speakingNow={false}
      speechPending={false}
      captionCount={0}
      busy={false}
      streamDraft=""
      {...overrides}
    />,
  );

const user = (content: string): ChatTurn => ({ id: `u-${content}`, role: 'user', content });
const assistant = (content: string): ChatTurn => ({ id: `a-${content}`, role: 'assistant', content });

describe('the wait inside the history box paints the bar, never words (J-134)', () => {
  it('no visible text at any wait stage — including the long-wait phase line', () => {
    for (const lang of ['en', 'yue', 'zh', 'ja'] as const) {
      // The exact string the room used to paint at 2 s and 8 s.
      const phase = waitingPhaseLabel(lang, WAITING_SECOND_LINE_MS, 0, 'search');
      expect(phase.trim().length).toBeGreaterThan(0); // the line still exists…
      const html = waitHtml(phase, lang);
      expect(visibleText(html), `${lang} long wait`).toBe(''); // …but is not painted
    }
    // Below 2 s there was never a label; this is the same bar.
    expect(visibleText(waitHtml(''))).toBe('');
  });

  it('the loading bar (and its dot) is still shown — the fix is not "remove everything"', () => {
    const html = waitHtml(waitingPhaseLabel('en', WAITING_SECOND_LINE_MS, 0, 'think'));
    expect(html).toContain('data-testid="thinking-status"');
    expect(html).toContain('ui-thinking-bar');
    expect(html).toContain('ui-thinking-bar-fill');
    expect(html).toContain('ui-wait-dot');
    // role=status + aria-live stay: the wait is still announced, just not printed.
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toMatch(/aria-label="[^"]+"/);
  });

  it('the room mounts this component, and no wait-phase words remain in the panel', () => {
    expect(panel).toContain('<ChatWaitStatus');
    expect(panel).toContain('label={waitPhaseLabel}');
    expect(panel).not.toContain('data-testid="wait-phase"');
    // The bar cannot be deleted to "fix" the words — it lives in the component.
    const wait = read('components/ChatWaitStatus.tsx');
    expect(wait).toContain('ui-thinking-bar');
    expect(wait).not.toContain('data-testid="wait-phase"');
  });
});

describe('a pending reply adds no message to the history box (J-134)', () => {
  it('the provisional wait row is not a message and is not rendered', () => {
    expect(isProvisionalChatTurn(assistant('…'))).toBe(true);
    expect(isProvisionalChatTurn(assistant('   '))).toBe(true);
    expect(isProvisionalChatTurn(assistant('等我度下先。'))).toBe(false);
    expect(isProvisionalChatTurn(user('你叫咩名？'))).toBe(false);
    // No visible artefact of the placeholder anywhere in the rendered log.
    expect(visibleText(rowsHtml([user('hi'), assistant('…')]))).toBe('hi');
    expect(rowsHtml([user('hi'), assistant('…')])).not.toContain('…');
  });

  it('the rendered list is unchanged before the request and while it is pending', () => {
    const before = [user('你食咗飯未呀？'), assistant('食咗喇，你呢？')];
    const pending = [...before, assistant('…')];
    // Identical markup, byte for byte: nothing appears, nothing disappears.
    expect(rowsHtml(pending)).toBe(rowsHtml(before));
    // And the helper itself cannot churn React: same array when clean.
    expect(visibleChatTurns(before)).toBe(before);
    expect(visibleChatTurns(pending).length).toBe(before.length);
  });

  it('the real reply lands exactly once, with no placeholder left behind', () => {
    const reply = '好呀';
    // What commitReply produces: the '…' row is replaced in place.
    const committed = [user('今日做咗咩？'), assistant(reply)];
    const html = rowsHtml(committed);
    expect(visibleText(html).split(reply).length - 1).toBe(1);
    expect(html).not.toContain('…');
    expect(visibleChatTurns(committed)).toHaveLength(2);
    // A re-render of the same turns is the same markup — never a duplicate.
    expect(rowsHtml(committed)).toBe(html);
  });

  it('a genuine failure is still reported to him — not silently swallowed', () => {
    const hiccup = '… (connection hiccup — I’m still here)';
    const html = rowsHtml([user('講個故事'), assistant(hiccup)]);
    expect(visibleText(html)).toContain('connection hiccup');
    expect(visibleText(html)).toContain('still here');
    // Same for the honest news-summary failure line and a plain error line.
    expect(visibleText(rowsHtml([assistant('I could not summarise that story, sorry.')]))).toContain(
      'could not summarise',
    );
    // An assistant row that only *starts* with '…' is a real sentence, not a placeholder.
    expect(isProvisionalChatTurn(assistant(hiccup))).toBe(false);
  });
});
