/**
 * J-181 — chat history is voice-in / voice-out. Loading fillers may be spoken;
 * they must not appear as history rows. J-185: enter restores by character;
 * the mic tap path still never wipes the box.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { isLoadingHistoryTurn, visibleChatTurns, type ChatTurn } from '../lib/chat-turn-log';
import { continueLaterLine } from '../lib/barge-continue-later';

const panel = readFileSync(join(__dirname, '../components/ChatPanel.tsx'), 'utf8');

const user = (content: string): ChatTurn => ({ role: 'user', content });
const assistant = (content: string): ChatTurn => ({ role: 'assistant', content });

describe('J-181 history stays voice-only across mic turns', () => {
  it('drops continue-later and wait fillers from the rendered log', () => {
    expect(isLoadingHistoryTurn(assistant(continueLaterLine('yue')))).toBe(true);
    expect(isLoadingHistoryTurn(assistant('等我諗吓。'))).toBe(true);
    expect(isLoadingHistoryTurn(assistant('等我度下先。'))).toBe(true);
    expect(isLoadingHistoryTurn(user('今日咩天氣？'))).toBe(false);
    expect(isLoadingHistoryTurn(assistant('今日九龍有陽光。'))).toBe(false);

    const log = [
      user('今日咩天氣？'),
      assistant(continueLaterLine('yue')),
      assistant('等我諗吓。'),
      assistant('今日九龍有陽光。'),
    ];
    expect(visibleChatTurns(log).map((m) => m.content)).toEqual([
      '今日咩天氣？',
      '今日九龍有陽光。',
    ]);
  });

  it('ChatPanel restores history by character on enter, never from the mic tap path', () => {
    const mount = panel.slice(panel.indexOf('J-185: same character keeps'), panel.indexOf('settings sheet can wipe'));
    expect(mount).toContain('restoreHistoryForCharacter(characterId)');
    expect(mount).not.toContain('clearHistory()');
    const mic = panel.slice(panel.indexOf('const mic = () => {'), panel.indexOf('// ONE decision table for every path'));
    expect(mic).not.toContain('clearHistory()');
    expect(mic).not.toContain('setHistory([])');
    expect(panel).toContain("history: false");
    expect(panel).toContain('continueLaterLine(lang), undefined, undefined, { history: false }');
  });
});
