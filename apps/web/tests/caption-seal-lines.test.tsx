/**
 * J-111 — the finished reply keeps the caption's line shape.
 *
 * Owner (2026-12-13): 「now it show the chat history like caption, one by one
 * sentence, but after the voice out, the caption will combine into a huge
 * paragraph … show it as it was.」
 *
 * The live caption roll is the authority for how a reply is broken up. These
 * tests render the REAL ChatMessage and compare the FINISHED bubble's line
 * array with the lines the roll dispatched while speaking — they must be the
 * same, in the same order. A reply reloaded from stored text (no live roll)
 * must render line by line too, and a real paragraph break must survive as a
 * gap rather than one run or a fine-comb list.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ChatMessage from '../components/ChatMessage';
import {
  appendCaptionSeal,
  captionLinesForReply,
  captionParagraphFlagsForSealed,
  commitCaptionLines,
  clearSpeechCaption,
  rollCaptionsForLine,
  takeCaptionSeal,
} from '../lib/speech-caption';
import { loadHistory, saveHistory } from '../lib/companion-store';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

/** Every line the room would paint while speaking ('' = clear). */
const captions: string[] = [];

class FakeCustomEvent<T = unknown> {
  type: string;
  detail?: T;
  constructor(type: string, init?: { detail?: T }) {
    this.type = type;
    this.detail = init?.detail;
  }
}

const store = new Map<string, string>();
let localStorageStub: Storage;

beforeEach(() => {
  captions.length = 0;
  store.clear();
  localStorageStub = {
    get length() { return store.size; },
    clear: () => store.clear(),
    getItem: (k: string) => store.get(k) ?? null,
    key: (i: number) => [...store.keys()][i] ?? null,
    removeItem: (k: string) => { store.delete(k); },
    setItem: (k: string, v: string) => { store.set(k, v); },
  };
  vi.stubGlobal('localStorage', localStorageStub);
  vi.stubGlobal('CustomEvent', FakeCustomEvent);
  vi.stubGlobal('window', {
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: (e: Event) => {
      const ev = e as unknown as { type: string; detail?: { line?: string } };
      if (ev.type === 'amoji:speech-caption') captions.push(ev.detail?.line ?? '');
      return true;
    },
  });
  vi.useFakeTimers();
});

afterEach(() => {
  clearSpeechCaption();
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Run the caption roll to the end; return the lines it showed (no clears). */
async function rollLines(reply: string): Promise<string[]> {
  clearSpeechCaption();
  captions.length = 0;
  rollCaptionsForLine(reply);
  await vi.runAllTimersAsync();
  return captions.filter(Boolean);
}

const decode = (s: string) => s
  .replace(/&#x27;/g, "'")
  .replace(/&quot;/g, '"')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&amp;/g, '&');

/** The line array a finished bubble actually paints. */
function renderedLines(html: string): string[] {
  return [...html.matchAll(/data-testid="speech-caption-line"[^>]*>(.*?)<\/p>/g)]
    .map((m) => decode(m[1]!));
}

function finishedBubble(reply: string, captionLines?: string[]): string {
  return renderToStaticMarkup(
    <ChatMessage
      role="assistant"
      content={reply}
      captionLines={captionLines}
      lang="en"
      accent="#f9a8d4"
    />,
  );
}

describe('J-111 seal — the finished bubble is the speaking lines', () => {
  it('THE BUG: a streamed lead sealed before the reply commits is not thrown away', () => {
    // The normal streamed turn speaks the first sentence while the history row
    // is still the `…` placeholder. The old seal emptied the accumulator on
    // every clear, so those clauses died; the remainder alone never covered
    // the reply, no sealed lines were attached, and the finished bubble fell
    // back to the raw body as ONE paragraph.
    const firstSentence = 'I made tea.';
    const lead = commitCaptionLines(['I made tea'], '');
    expect(lead).toEqual(['I made tea']);

    const early = takeCaptionSeal(appendCaptionSeal([], lead), '…');
    expect(early.lines).toBeNull();
    // This assertion is the bug: the old seam returned rest: [] and lost the
    // already-spoken sentence.
    expect(early.rest).toEqual(['I made tea']);

    // The remainder arrives after the reply row commits (content keeps the
    // punctuation; the roll's shown lines drop it).
    const reply = `${firstSentence} The kettle is still warm. Sit with me a minute.`;
    const rest = commitCaptionLines(['The kettle is still warm', 'Sit with me a minute'], '');
    const sealed = takeCaptionSeal(appendCaptionSeal(early.rest, rest), reply);
    expect(sealed.lines).toEqual([
      'I made tea',
      'The kettle is still warm',
      'Sit with me a minute',
    ]);
  });

  it('after the roll: finished line array equals the speaking line array', async () => {
    const reply = 'I made tea. The kettle is still warm. Sit with me a minute.';
    const speaking = await rollLines(reply);
    expect(speaking).toEqual([
      'I made tea',
      'The kettle is still warm',
      'Sit with me a minute',
    ]);

    // Sealed the way ChatPanel now does: accumulate (including the streamed
    // lead), then consume against the committed reply.
    let acc = appendCaptionSeal([], commitCaptionLines(speaking.slice(0, 1), ''));
    const pending = takeCaptionSeal(acc, '…');
    acc = pending.rest;
    acc = appendCaptionSeal(acc, commitCaptionLines(speaking.slice(1), ''));
    const taken = takeCaptionSeal(acc, reply);
    expect(taken.lines).toEqual(speaking);

    const html = finishedBubble(reply, taken.lines!);
    expect(renderedLines(html)).toEqual(speaking);
    // Three lines, not one paragraph.
    expect(html.match(/data-testid="speech-caption-line"/g)).toHaveLength(3);
    expect(html).toContain('data-testid="speech-caption-history"');
  });

  it('a single-sentence reply is one line before and after', async () => {
    const reply = 'Just one short line.';
    const speaking = await rollLines(reply);
    expect(speaking).toHaveLength(1);
    expect(renderedLines(finishedBubble(reply, speaking))).toEqual(speaking);
    // Reload path (no sealed lines) also renders exactly one line.
    const reloaded = renderedLines(finishedBubble(reply));
    expect(reloaded).toHaveLength(1);
  });

  it('an explicit paragraph break survives the seal as a caption gap', async () => {
    const reply = 'First paragraph line one. First paragraph line two.\n\nSecond paragraph line one.';
    const derived = captionLinesForReply(reply);
    expect(derived.map((l) => l.text)).toEqual([
      'First paragraph line one.',
      'First paragraph line two.',
      'Second paragraph line one.',
    ]);
    expect(derived.map((l) => !!l.paragraph)).toEqual([false, false, true]);
    expect(captionParagraphFlagsForSealed(
      ['First paragraph line one', 'First paragraph line two', 'Second paragraph line one'],
      reply,
    )).toEqual([false, false, true]);

    const speaking = await rollLines(reply);
    expect(speaking).toEqual([
      'First paragraph line one',
      'First paragraph line two',
      'Second paragraph line one',
    ]);

    // Sealed bubble: two lines then a real gap then the second paragraph —
    // never one squashed run and never a blank fine-comb break.
    const sealedHtml = finishedBubble(reply, speaking);
    expect(renderedLines(sealedHtml)).toEqual(speaking);
    expect(sealedHtml.match(/data-testid="caption-paragraph-gap"/g)).toHaveLength(1);

    // Reload path (no seal) keeps the same shape from the stored text alone.
    const reloadedHtml = finishedBubble(reply);
    expect(renderedLines(reloadedHtml)).toEqual(derived.map((l) => l.text));
    expect(reloadedHtml.match(/data-testid="caption-paragraph-gap"/g)).toHaveLength(1);
  });

  it('a reply reloaded from persisted history renders line by line; stored text is untouched', () => {
    const reply = 'Stored first line. Stored second line. Stored third line.';
    saveHistory([{ role: 'assistant', content: reply }]);
    const [stored] = loadHistory();
    expect(stored?.content).toBe(reply);

    const html = finishedBubble(stored!.content);
    expect(renderedLines(html)).toEqual([
      'Stored first line.',
      'Stored second line.',
      'Stored third line.',
    ]);
    // Storage was not rewritten by rendering.
    expect(loadHistory()[0]?.content).toBe(reply);
  });

  it('ChatPanel keeps the seal until a committed reply can take it', () => {
    const panel = read('components/ChatPanel.tsx');
    expect(panel).toContain('takeCaptionSeal');
    expect(panel).toContain('takeCaptionSeal(captionSealAccRef.current');
    // The old discard-on-clear seam must be gone; it is the bug.
    expect(panel).not.toMatch(
      /const final = dedupeConsecutiveCaptions\(captionSealAccRef\.current\);\s*captionSealAccRef\.current = \[\];/,
    );
  });
});
