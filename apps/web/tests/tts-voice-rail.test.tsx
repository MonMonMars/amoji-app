/**
 * The unboxed voice rail (owner 2026-12-08):
 *   "no need hide inside the button … release them out and easier for me to
 *    select."
 *
 * Two properties matter and both are asserted here:
 *  1. The rail is a real, permanent, vertically scrollable side column — not a
 *     grid inside the page flow and not a sheet.
 *  2. Its numbers are contiguous 1..N over exactly the buttons rendered, so
 *     "delete 3" names the third chip the owner can see (`lib/voice-rail`).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DEFAULT_TTS_PROXY, setTtsProxy } from '../lib/edge-tts';
import { voiceRailButtons, voiceRailEntries, shortVoiceLabel } from '../lib/voice-rail';
import TtsVoiceRow from '../components/TtsVoiceRow';

const read = (p: string) => readFileSync(join(__dirname, p), 'utf8');
const row = read('../components/TtsVoiceRow.tsx');
const board = read('../components/SelectionBoard.tsx');

const noop = () => undefined;

function railHtml(lang: 'yue' | 'zh' | 'ja' | 'en' = 'yue') {
  return renderToStaticMarkup(
    <TtsVoiceRow lang={lang} characterId="kizuna" companionGender="female" accent="#8b5cf6" onLang={noop} />,
  );
}

/** `data-voice-index` values in document order. */
function railIndices(html: string): number[] {
  return [...html.matchAll(/data-voice-index="(\d+)"/g)].map((m) => Number(m[1]));
}

beforeEach(() => {
  setTtsProxy(DEFAULT_TTS_PROXY);
});

afterEach(() => {
  setTtsProxy(DEFAULT_TTS_PROXY);
});

describe('rail placement: permanent side column, not a grid or a sheet', () => {
  it('is pinned to the right gutter with safe-area + composer clearances', () => {
    expect(row).toContain('fixed');
    expect(row).toContain("right: 'env(safe-area-inset-right, 0px)'");
    // Top clears the back / mute / board-mode bar, bottom clears the START bar.
    expect(row).toContain("env(safe-area-inset-top, 0px) + 5.5rem");
    expect(row).toContain("env(safe-area-inset-bottom, 0px) + 5.5rem");
    expect(row).toContain('VOICE_RAIL_WIDTH');
  });

  it('takes its width from the chat rail metrics so the columns read as one design', () => {
    const lib = read('../lib/voice-rail.ts');
    expect(lib).toContain('CHAT_RAIL_METRICS.hitMin');
    expect(lib).toContain('CHAT_RAIL_METRICS.hitVw');
    expect(lib).toContain('CHAT_RAIL_METRICS.hitMax');
    expect(lib).toContain('clamp(');
  });

  it('scrolls vertically with touch and wheel, using the shared rail scroll treatment', () => {
    expect(row).toContain('overflow-y-auto');
    expect(row).toContain('overscroll-contain');
    // Same hidden-scrollbar feel as the chat rails.
    expect(row).toContain('chat-rail-scroll');
    // No second wheel policy: lib/wheel-nav.ts stays the one wheel implementation.
    expect(row).not.toContain('handleRowWheel');
    expect(row).not.toContain('onWheel');
  });

  it('reserves its gutter on the board so it can never cover the character card', () => {
    expect(board).toContain('VOICE_RAIL_GUTTER');
    expect(board).toContain('paddingRight');
  });

  it('keeps the one-scroller rule for the board itself: the rail is not in the page flow', () => {
    // The old grid lived inside the board scroller. The rail is `fixed`, so the
    // board still owns the only page scroller while the rail owns its column.
    expect(row).not.toContain('max-h-[12rem]');
    expect(row).toContain('data-testid="tts-voice-grid"');
  });
});

describe('rail numbering is contiguous and stable', () => {
  it('numbers 1..N with no gaps for the buttons actually rendered', () => {
    const buttons = voiceRailButtons('yue', true);
    const entries = voiceRailEntries(buttons, 'yue');
    expect(entries.map((e) => e.index)).toEqual(entries.map((_, i) => i + 1));
    expect(entries.map((e) => e.badge)).toEqual(['#1', '#2', '#3']);
  });

  it('renumbers contiguously when the Rule-3 trim withholds a duplicate', () => {
    const withRelay = voiceRailEntries(voiceRailButtons('yue', true), 'yue');
    const withoutRelay = voiceRailEntries(voiceRailButtons('yue', false), 'yue');
    // Two Cantonese female labels collapse to one Google speaker without the
    // relay; the survivor keeps #1 and the male becomes #2 — never #1, #3.
    expect(withoutRelay.length).toBeLessThan(withRelay.length);
    expect(withoutRelay.map((e) => e.index)).toEqual(withoutRelay.map((_, i) => i + 1));
    expect(withoutRelay.map((e) => e.badge)).toEqual(withoutRelay.map((_, i) => `#${i + 1}`));
  });

  it('renders contiguous data-voice-index values in the real markup', () => {
    const html = railHtml('zh');
    const indices = railIndices(html);
    expect(indices.length).toBeGreaterThan(1);
    expect(indices).toEqual(indices.map((_, i) => i + 1));
    expect(html).toContain('data-voice-badge="1"');
    expect(html).toContain('data-testid="tts-voice-grid"');
  });

  it('still carries the registry number and one id per button', () => {
    const html = railHtml('yue');
    expect(html).toContain('data-voice-n="1"');
    expect(html).toContain('data-voice-id="gtts:yue:f:mid"');
    // One button per real speaker: no duplicate id in the markup.
    const ids = [...html.matchAll(/data-voice-id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('compacts a long region label to a chip-sized one', () => {
    expect(shortVoiceLabel('廣東話（明亮）', 'female')).toBe('廣東話♀');
    expect(shortVoiceLabel('WanLung', 'male')).toBe('WanLun♂');
  });
});

describe('rail marks the current pick and auditions from the rail itself', () => {
  it('marks exactly one chip per speaker gender as pressed (the saved voice)', () => {
    const html = railHtml('yue');
    const pressed = [...html.matchAll(/aria-pressed="true"[^>]*/g)].map((m) => m[0]);
    // yue has one female slot and one male slot; each resolves to its own chip.
    expect(pressed.length).toBe(2);
    expect((html.match(/data-voice-id="gtts:yue:f:mid"/g) ?? []).length).toBe(1);
  });

  it('selects AND auditions on tap through the shared helper', () => {
    expect(row).toContain('selectAndAuditionVoice(characterId, button.locale, button.id)');
    // Inside the gesture: no deferral in front of the call.
    const tap = row.slice(row.indexOf('const onTap = '), row.indexOf('const onAdd = '));
    expect(tap).not.toMatch(/\bawait\b/);
    expect(tap).not.toMatch(/\bsetTimeout\b/);
    expect(tap).not.toMatch(/queueMicrotask|requestAnimationFrame/);
  });
});
