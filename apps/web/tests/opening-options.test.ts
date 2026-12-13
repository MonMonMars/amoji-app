/**
 * J-109 / J-120 — the shy opening, now 60 owner-selectable options.
 *
 * The owner reported the shipped line as nonsense:
 *   「我有少少怕醜，不過我鍾意茶。你嚟咗就好，唔使趕。」
 * and set three rules: keep the shyness, make 「不過」 a real turn (never pair
 * it with the hobby noun), and delete the trailing filler. These tests pin the
 * rules so a later agent cannot quietly re-introduce 「不過我鍾意茶」.
 *
 * J-120 (2026-12-13): he picked #9 and asked for a larger menu, so 31–60 were
 * added. Every assertion below now covers the whole 60, not the first 30.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SHY_OPENING_ID,
  SHY_OPENING_OPTIONS,
  shyOpeningOption,
  voiceOpening,
} from '../lib/personality-voice';
import { LANGS } from '../lib/prefs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** The real shipped count: 30 from J-109, 30 more from J-120. */
const OPTION_COUNT = 60;

/** New options authored by J-120, in addition to the original 1–30. */
const NEW_NUMBERS = Array.from({ length: 30 }, (_, i) => i + 31);

/** Fill like the runtime does, with a deliberately long cast name. */
function fill(line: string, name = 'Towadapa Simple Swimsuit', noun = '茶'): string {
  return line.replace(/\{name\}/g, name).replace(/\{noun\}/g, noun);
}

/** Cantonese characters that actually get spoken, placeholders excluded. */
function spokenCjkLength(line: string): number {
  return line
    .replace(/\{name\}|\{noun\}/g, '')
    .replace(/[\s，。！？、；：—…,.!?;:'"「」『』（）()]/g, '')
    .length;
}

describe('J-109 / J-120 shy opening options', () => {
  it('offers exactly 60 numbered options with unique ids', () => {
    expect(SHY_OPENING_OPTIONS).toHaveLength(OPTION_COUNT);
    expect(new Set(SHY_OPENING_OPTIONS.map((o) => o.id)).size).toBe(OPTION_COUNT);
    expect(new Set(SHY_OPENING_OPTIONS.map((o) => o.n)).size).toBe(OPTION_COUNT);
  });

  it('maps the owner’s spoken number to the same key', () => {
    for (const option of SHY_OPENING_OPTIONS) {
      expect(option.id, `number ${option.n}`).toBe(`shy-${String(option.n).padStart(2, '0')}`);
    }
  });

  it('contains the 30 new J-120 numbers, 31–60, and still contains 1–30', () => {
    const numbers = new Set(SHY_OPENING_OPTIONS.map((o) => o.n));
    for (let n = 1; n <= OPTION_COUNT; n += 1) expect(numbers.has(n), `number ${n}`).toBe(true);
    expect(NEW_NUMBERS).toHaveLength(30);
  });

  it('has all four languages, non-empty, and names her in Cantonese', () => {
    for (const option of SHY_OPENING_OPTIONS) {
      for (const { id: lang } of LANGS) {
        expect(option.lines[lang]?.trim(), `${option.id}/${lang}`).toBeTruthy();
      }
      expect(option.lines.yue, option.id).toMatch(/^你好，我係\{name\}。/);
    }
  });

  it('keeps the shy register in every Cantonese opener', () => {
    // The owner explicitly asked to keep 「我有少少怕醜」; not every line must
    // use that exact phrase, but every one must still sound shy.
    for (const option of SHY_OPENING_OPTIONS) {
      expect(option.lines.yue, option.id).toMatch(/怕醜|面紅|唔敢|細聲|未敢|慢熱|靜|笑多過講/);
    }
  });

  it('never contains the deleted trailing filler', () => {
    for (const option of SHY_OPENING_OPTIONS) {
      for (const { id: lang } of LANGS) {
        const line = fill(option.lines[lang]!);
        expect(line, `${option.id}/${lang}`).not.toContain('唔使趕');
        expect(line, `${option.id}/${lang}`).not.toContain('不用赶');
        expect(line, `${option.id}/${lang}`).not.toMatch(/no rush|take your time|急がなくていい/i);
      }
    }
  });

  it('never pairs 「不過」 with the hobby noun', () => {
    for (const option of SHY_OPENING_OPTIONS) {
      for (const lang of ['yue', 'zh'] as const) {
        expect(option.lines[lang], `${option.id}/${lang}`).not.toMatch(/(?:不過|不过)[^。！？\n]*\{noun\}/);
      }
    }
  });

  it('leaves no unfilled placeholder and finishes cleanly once rendered', () => {
    for (const option of SHY_OPENING_OPTIONS) {
      for (const { id: lang } of LANGS) {
        const line = fill(option.lines[lang]!);
        expect(line, `${option.id}/${lang}`).not.toMatch(/\{\w+\}/);
        // Statements end in . / 。 / ! / ！; a deliberate question may end in ? / ？.
        expect(line.trim(), `${option.id}/${lang}`).toMatch(/[.。!！?？]$/);
      }
    }
  });

  it('keeps every Cantonese opener inside the short first-impression budget', () => {
    // ~6 seconds on a phone. The owner's rule is "short"; 30 CJK characters is
    // the ceiling for the whole 60-option menu.
    const longest = Math.max(...SHY_OPENING_OPTIONS.map((o) => spokenCjkLength(o.lines.yue)));
    for (const option of SHY_OPENING_OPTIONS) {
      expect(spokenCjkLength(option.lines.yue), `${option.id}: ${option.lines.yue}`).toBeLessThanOrEqual(30);
    }
    expect(longest).toBeLessThanOrEqual(30);
  });

  it('renders 60 distinct Cantonese lines for the same character', () => {
    const rendered = SHY_OPENING_OPTIONS.map((o) => fill(o.lines.yue));
    expect(new Set(rendered).size).toBe(OPTION_COUNT);
  });

  it('never reuses another option’s fully rendered line in any language', () => {
    for (const { id: lang } of LANGS) {
      const rendered = SHY_OPENING_OPTIONS.map((o) => fill(o.lines[lang]!));
      expect(new Set(rendered).size, `rendered duplicates in ${lang}`).toBe(OPTION_COUNT);
    }
  });

  it('ships #9 as the default, per the owner’s J-120 pick', () => {
    expect(DEFAULT_SHY_OPENING_ID).toBe('shy-09');
    const shipped = SHY_OPENING_OPTIONS.find((o) => o.id === DEFAULT_SHY_OPENING_ID);
    expect(shipped, DEFAULT_SHY_OPENING_ID).toBeDefined();
    expect(shyOpeningOption().id).toBe('shy-09');
    // The motif lexeme is localised: tea / 茶 / 茶 / お茶.
    const teaNoun = { en: 'tea', yue: '茶', zh: '茶', ja: 'お茶' } as const;
    for (const { id: lang } of LANGS) {
      expect(voiceOpening('shy', 'tea', 0, lang, 'Towadapa'))
        .toBe(fill(shipped!.lines[lang]!, 'Towadapa', teaNoun[lang]));
    }
  });

  it('the shipped default names her and contains no filler or broken 不過', () => {
    for (const { id: lang } of LANGS) {
      const line = voiceOpening('shy', 'tea', 0, lang, 'Towadapa');
      expect(line, lang).toContain('Towadapa');
      expect(line, lang).not.toContain('唔使趕');
      expect(line, lang).not.toMatch(/[不過不过][^。！？\n]*茶/);
    }
  });

  it('leaves the old broken strings nowhere in the shipping bank', () => {
    const src = fs.readFileSync(path.resolve(HERE, '../lib/personality-voice.ts'), 'utf8');
    // The rules comment above the table quotes the banned phrases on purpose;
    // only shipping code must be clean.
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(code).not.toContain('不過我鍾意{noun}');
    expect(code).not.toContain('不过我喜欢{noun}');
    expect(code).not.toContain('唔使趕');
  });
});
