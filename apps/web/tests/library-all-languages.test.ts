import { describe, expect, it } from 'vitest';
import { collectLibraryCatalog, type LibraryCatalogItem } from '../lib/library-catalog';
import { S2T_CHARS } from '../lib/s2t-chars.generated';

const LANGS = ['yue', 'zh', 'ja', 'en'] as const;
const LENGTHS = ['short', 'medium', 'long'] as const;

// Characters that are valid in Hong Kong Cantonese writing even though a
// simple-vs-traditional table lists a formal variant.
const HK_ALLOWED = new Set([
  '吃', '秘', '游', '床', '后', '里', '面', '台', '才', '布', '占', '舍', '采', '系', '着',
  '郁', '晒', '吓', '伙', '周', '吊', '欲', '線', '隻',
]);

function simplifiedLeaks(text: string): string[] {
  const leaks: string[] = [];
  for (const ch of text) {
    if (HK_ALLOWED.has(ch)) continue;
    const trad = S2T_CHARS[ch];
    if (trad && trad !== ch) leaks.push(ch);
  }
  return leaks;
}

const items = collectLibraryCatalog();

describe('companion library language coverage', () => {
  it('gives every spoken category short, medium, and long in all four languages', () => {
    const spokenTypes = [...new Set(items.map((row) => row.type))].filter((type) => type !== 'music');
    const gaps: string[] = [];
    for (const type of spokenTypes) {
      for (const lang of LANGS) {
        for (const length of LENGTHS) {
          const rows = items.filter(
            (row) => row.type === type && row.lang === lang && row.length === length,
          );
          if (rows.length === 0) gaps.push(`${type}:${lang}:${length}`);
        }
      }
    }
    expect(gaps).toEqual([]);
  });

  it('keeps every non-English spoken body free of leaked simplified Chinese', () => {
    const leaks: string[] = [];
    for (const row of items) {
      if (row.lang !== 'zh' && row.lang !== 'yue') continue;
      const found = simplifiedLeaks(row.title + '\n' + row.body);
      if (found.length) leaks.push(`${row.id}: ${found.join('')}`);
    }
    expect(leaks).toEqual([]);
  });

  it('does not leak long English prose into CJK entries', () => {
    const leaks: string[] = [];
    const latinWord = /[A-Za-z]{3,}/g;
    for (const row of items) {
      if (row.lang !== 'zh' && row.lang !== 'yue' && row.lang !== 'ja') continue;
      if (row.type === 'music') continue;
      const words = row.body.match(latinWord);
      if (words?.length) leaks.push(`${row.id}: ${words.slice(0, 4).join(', ')}`);
    }
    expect(leaks).toEqual([]);
  });

  it('writes yue entries in Cantonese rather than copying zh', () => {
    const yueBodies = new Set(
      items.filter((row) => row.lang === 'yue').map((row) => row.body),
    );
    const zhBodies = new Set(
      items.filter((row) => row.lang === 'zh').map((row) => row.body),
    );
    const meaningful = (body: string) => body.replace(/[…\s嗯唉]/g, '');
    const shared = [...yueBodies].filter((body) => zhBodies.has(body) && meaningful(body).length > 2);
    expect(shared).toEqual([]);
    const cantonese = /嘅|咗|喺|唔|佢|係|睇|嗌|啲|咁|俾|同埋|點知|而家|搵|吓|諗|喇|咩|噉|嗰|冇|嘢|傾|靚|攞|啱|唔使/;
    const yueRows = items.filter((row) => row.lang === 'yue' && row.type !== 'music');
    const withCantonese = yueRows.filter((row) => cantonese.test(row.body));
    expect(withCantonese.length / yueRows.length).toBeGreaterThan(0.7);
  });

  it('waiting and loading rows map to short, medium, and long lengths', () => {
    for (const type of ['waiting', 'loading'] as const) {
      for (const lang of LANGS) {
        for (const length of LENGTHS) {
          const found: LibraryCatalogItem[] = items.filter(
            (row) => row.type === type && row.lang === lang && row.length === length,
          );
          expect(found.length, `${type}:${lang}:${length}`).toBeGreaterThan(0);
        }
      }
    }
  });
});
