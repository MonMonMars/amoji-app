import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isLiveFactsOnlyTurn, planTools } from '../lib/live-tools';
import { speechLeadDiverged, speechRemainder } from '../lib/speech-queue';

const panel = readFileSync(join(__dirname, '../components/ChatPanel.tsx'), 'utf8');
const liveTools = readFileSync(join(__dirname, '../lib/live-tools.ts'), 'utf8');

describe('no double speak on one turn', () => {
  it('J-211: never speaks a speculative streamed first sentence before the final reply', () => {
    const send = panel.slice(panel.indexOf('const send = async'), panel.indexOf('const endVoiceMode'));
    const partialStart = send.indexOf('onPartial: (partial) => {');
    const partialEnd = send.indexOf('setStreamDraft(clean', partialStart);
    expect(partialStart).toBeGreaterThan(-1);
    expect(partialEnd).toBeGreaterThan(partialStart);
    const partialBlock = send.slice(partialStart, partialEnd);
    // No speculative TTS from a partial that a retry/scrub can replace.
    expect(partialBlock).not.toMatch(/\bspeak\(/);
    expect(partialBlock).not.toContain('notifySpeaking(');
    expect(panel).toContain('speechLeadDiverged');
  });

  it('cuts a diverged streamed lead instead of stacking a second full answer', () => {
    // r292: the old diverged branch could never run — `firstLive` already
    // required `leadMatched`, so a reshaped final reply fell through to
    // `speak(reply)` and the answer was heard twice. The branch now keys on
    // `!leadMatched` + a live lead, cuts it, and says only the unheard tail.
    expect(panel).toContain('speechLeadDiverged');
    expect(panel).toContain('stopSpeaking()');
    const speakReply = panel.slice(
      panel.indexOf('const speakReply ='),
      panel.indexOf('// t794/t796 + Pixel entry'),
    );
    expect(speakReply).toMatch(/leadLive && alreadySpoken && !leadMatched/);
    expect(speakReply).toMatch(/stopSpeaking\(\)/);
    expect(speakReply).toMatch(/speechTailAfterLead\(reply, alreadySpoken\.text\)/);
    expect(speakReply).not.toMatch(/firstLive && alreadySpoken && speechLeadDiverged/);
  });

  it('news is summarised by the model, never spoken as fetched feed facts', () => {
    const news = planTools('what is the latest news?');
    // Old behaviour spoke 「From the news: …」 straight from the feed; owner
    // 2026-12-08 heard page furniture because the model never touched it.
    expect(isLiveFactsOnlyTurn(news, 'From the news: Cat parade brightens the city.')).toBe(false);
    // Prompt builder must not join multiple headlines with "; ".
    expect(liveTools).toMatch(/One headline per tap/);
    expect(liveTools).not.toMatch(/ordered\.map.*join\('; '\)/);
  });

  it('showcase news yes uses clientLiveContext + sayLocal (same as weather — no send/LLM)', () => {
    const newsBlock = panel.slice(
      panel.indexOf("if (kind === 'news')"),
      panel.indexOf("if (kind === 'story')"),
    );
    expect(newsBlock).toContain('clientLiveContext(ask, lang)');
    expect(newsBlock).toContain('sayLocal');
    expect(newsBlock).not.toMatch(/void send\(ask\)/);
    const weatherBlock = panel.slice(
      panel.indexOf("if (kind === 'weather')"),
      panel.indexOf("if (kind === 'news')"),
    );
    expect(weatherBlock).toContain('clientLiveContext(ask, lang)');
  });

  it('sayLocal owns history — quota / content-stop must not append the same assistant line twice', () => {
    const sayLocal = panel.slice(
      panel.indexOf('const sayLocal ='),
      panel.indexOf('const showTrack ='),
    );
    expect(sayLocal).toMatch(/tail\?\.role === 'assistant'/);
    expect(sayLocal).toMatch(/tail\.content\.trim\(\) === gated\.trim\(\)/);

    const stopBlock = panel.slice(
      panel.indexOf('if (contTurn.stopped)'),
      panel.indexOf('if (contTurn.session)'),
    );
    expect(stopBlock).toContain('sayLocal(line');
    expect(stopBlock).not.toMatch(/setHistory\(\(h\) => \[\.\.\.h, \{ role: 'assistant'/);

    const quotaBlock = panel.slice(
      panel.indexOf('if (!plan.chatAllowed)'),
      panel.indexOf('if (plan.plan === \'free\')'),
    );
    expect(quotaBlock).toContain('sayLocal(line');
    expect(quotaBlock).not.toMatch(/setHistory\(\(h\) => \[\.\.\.h, \{ role: 'assistant'/);
  });

  it('caption seal waits for speech idle so lead+remainder do not lock a partial history body', () => {
    expect(panel).toContain('captionSealAccRef');
    expect(panel).toContain('whenSpeechIdle(flushCaptionSeal)');
    // J-111 moved the accumulator append (and its consecutive-dedupe) into the
    // caption module so the clamp and the dedupe are one tested function.
    expect(panel).toContain('appendCaptionSeal');
    // Streaming tail stays hidden while the queue still has the remainder.
    expect(panel).toMatch(/speechPending\(\)/);
  });

  it('treats closer-only punctuation drift as the same lead (no re-speak of sentence one)', () => {
    expect(speechLeadDiverged('Hello there! How are you?', 'Hello there.')).toBe(false);
    expect(speechRemainder('Hello there! How are you?', 'Hello there.')).toBe('How are you?');
    expect(speechLeadDiverged('你好！今天怎樣？', '你好。')).toBe(false);
    expect(speechRemainder('你好！今天怎樣？', '你好。')).toBe('今天怎樣？');
    expect(speechLeadDiverged('Totally different answer.', 'Hello there.')).toBe(true);
    expect(speechRemainder('Totally different answer.', 'Hello there.')).toBe('');
  });
});
