/**
 * J-177 — heard words must not vanish, and a quiet-room utterance is not a barge.
 *
 * Owner Pixel on live `.491`: misheard words appeared, then disappeared, and
 * the character replied with no phrase in the history box.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { appendUserTurn, visibleChatTurns, type ChatTurn } from '../lib/chat-turn-log';
import { decideInterruption } from '../lib/mic-interruption';
import { routeHeardTurn } from '../lib/heard-turn-route';
import { continueLaterLine } from '../lib/barge-continue-later';
import { planTools } from '../lib/live-tools';

const PANEL = readFileSync(join(__dirname, '../components/ChatPanel.tsx'), 'utf8');

describe('routeHeardTurn (J-177)', () => {
  it('a quiet-room sentence is send-now, even though the table says interrupt-switch', () => {
    const d = decideInterruption({
      playing: 'conversation',
      utterance: '今日天氣點呀',
    });
    expect(d.action).toBe('interrupt-switch');
    expect(routeHeardTurn({
      duringCompanion: false,
      playing: 'conversation',
      action: d.action,
    })).toBe('send-now');
  });

  it('continue-later is only for a real conversation barge', () => {
    const d = decideInterruption({
      playing: 'conversation',
      utterance: '今日天氣點呀',
    });
    expect(routeHeardTurn({
      duringCompanion: true,
      playing: 'conversation',
      action: d.action,
    })).toBe('barge-continue-then-send');
  });

  it('a backchannel while she talks keeps his words and does not become a new question', () => {
    const d = decideInterruption({
      playing: 'conversation',
      utterance: '嗯',
    });
    expect(d.action).toBe('interrupt-resume');
    expect(routeHeardTurn({
      duringCompanion: true,
      playing: 'conversation',
      action: d.action,
    })).toBe('barge-continue-keep-words');
  });

  it('an idle 嗯 is still a normal turn, not a vanished backchannel', () => {
    const d = decideInterruption({
      playing: 'conversation',
      utterance: '嗯',
    });
    expect(routeHeardTurn({
      duringCompanion: false,
      playing: 'conversation',
      action: d.action,
    })).toBe('send-now');
  });
});

describe('history never goes blank while a reply appears (J-177 state machine)', () => {
  it('J-175 idle path: clearing live caption before send leaves no user phrase', () => {
    const liveCaption = '完全唔相關嘅一句';
    const history: ChatTurn[] = [{ role: 'assistant', content: '你好' }];
    // The bug: live caption wiped, continue-later committed, user row not yet sent.
    const afterClear = { liveCaption: '', history: [...history, { role: 'assistant' as const, content: continueLaterLine('yue') }] };
    const visible = visibleChatTurns(afterClear.history);
    const userVisible = visible.some((m) => m.role === 'user') || Boolean(afterClear.liveCaption.trim());
    expect(liveCaption).toBeTruthy();
    expect(userVisible).toBe(false);
  });

  it('keeping the live caption until the user row commits never blanks his words', () => {
    let liveCaption = '完全唔相關嘅一句';
    let history: ChatTurn[] = [{ role: 'assistant', content: '你好' }];
    const showsUser = () =>
      Boolean(liveCaption.trim()) || visibleChatTurns(history).some((m) => m.role === 'user' && m.content.trim());
    expect(showsUser()).toBe(true);
    history = appendUserTurn(history, liveCaption);
    liveCaption = '';
    expect(showsUser()).toBe(true);
    history = [...history, { role: 'assistant', content: '我聽日再講。' }];
    expect(visibleChatTurns(history).some((m) => m.role === 'user')).toBe(true);
  });
});

describe('Pixel .491 iPhone phrases (J-177)', () => {
  it('spoken news ask would fetch news; the misheard 三百五 line would not', () => {
    expect(planTools('今日有什麼新聞？').news).toBe(true);
    expect(planTools('有什麼三百五').news).toBe(false);
    expect(planTools('有没有参照').news).toBe(false);
  });

  it('deformed weather caption still opens the weather path; latin mash does not', () => {
    expect(planTools('而家係咩時間及天氣？').weather).toBe(true);
    expect(planTools('什麼時間和天氣?').weather).toBe(true);
    expect(planTools('messitsxzaxs').weather).toBe(false);
  });
});

describe('ChatPanel wiring (J-177)', () => {
  it('always-on finals pass duringCompanion into the heard-turn router', () => {
    expect(PANEL).toContain('applyInterruption(verdict.text, cls, duringCompanion)');
    expect(PANEL).toContain("from '../lib/heard-turn-route'");
    expect(PANEL).toContain("route === 'send-now'");
  });

  it('does not wipe the live caption on an accepted final before send commits', () => {
    const from = PANEL.indexOf('onSegment: (segment) => {');
    const block = PANEL.slice(from, PANEL.indexOf('alwaysOnRef.current = engine;', from));
    const accept = block.indexOf('sttRecentRef.current = rememberTranscript');
    const apply = block.indexOf('applyInterruption(verdict.text, cls, duringCompanion)');
    expect(accept).toBeGreaterThan(0);
    expect(apply).toBeGreaterThan(accept);
    expect(block.slice(accept, apply)).not.toContain("setLiveText('')");
    expect(block.slice(accept, apply)).toContain('setLiveText(preferSelectedScript(commitHeardCaption(verdict.text), lang))');
  });

  it('iPhone late partials cannot paint after the segment closes', () => {
    expect(PANEL).toContain('partialAllowed(gen)');
    const partial = PANEL.slice(PANEL.indexOf('onPartial: (partial) => {'), PANEL.indexOf('onSegment: (segment) => {'));
    expect(partial).toContain('assessPartialTranscript({');
  });

  it('send() clears the live caption only after the user row is in history', () => {
    const send = PANEL.slice(PANEL.indexOf('const send = async'), PANEL.indexOf('const beginVoiceMode = async'));
    const append = send.indexOf('appendUserTurn(historyRef.current, text, {');
    const clear = send.indexOf("setLiveText('')", append);
    expect(append).toBeGreaterThan(0);
    expect(clear).toBeGreaterThan(append);
  });
});
