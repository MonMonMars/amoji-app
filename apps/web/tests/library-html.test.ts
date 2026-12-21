import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { APP_REVISION } from '../lib/revision';
import { collectLibraryCatalog, libraryCatalogCounts } from '../lib/library-catalog';
import { renderLibraryHtml } from '../lib/library-html';
import { CLASSIC_FAIRY_TALES } from '../lib/classic-fairy-tales';
import { JOKE_BANK, JOKE_LONG, JOKE_MEDIUM } from '../lib/joke-bank';
import { listCompanionLibraryItems } from '../lib/companion-libraries';
import { PERFORMANCE_CLIPS } from '../lib/performance-clips';
import { STREAM_TRACKS } from '../lib/music-catalog';
import { BOOK_RECOMMENDATIONS } from '../lib/book-recommendations';

const here = path.dirname(fileURLToPath(import.meta.url));
const HTML_PATH = path.resolve(here, '../public/library.html');

describe('owner library.html', () => {
  const items = collectLibraryCatalog();
  const html = renderLibraryHtml(items, APP_REVISION);

  it('lists every story, joke, companion line, clip, and stream', () => {
    const jokeCount =
      (['yue', 'zh', 'ja', 'en'] as const).reduce(
        (n, lang) => n + JOKE_BANK[lang].length + JOKE_MEDIUM[lang].length + JOKE_LONG[lang].length,
        0,
      );
    expect(items.filter((row) => row.type === 'story')).toHaveLength(CLASSIC_FAIRY_TALES.length * 4);
    expect(items.filter((row) => row.type === 'joke')).toHaveLength(jokeCount);
    expect(items.filter((row) => row.type === 'music' && row.id.startsWith('music:clip:'))).toHaveLength(
      PERFORMANCE_CLIPS.length,
    );
    expect(items.filter((row) => row.id.startsWith('music:stream:'))).toHaveLength(STREAM_TRACKS.length);
    expect(items.filter((row) => row.type === 'book')).toHaveLength(BOOK_RECOMMENDATIONS.length * 4 * 3);
    expect(listCompanionLibraryItems().every((row) => html.includes(row.text))).toBe(true);
    for (const type of ['chat', 'learn', 'recipe', 'trip'] as const) {
      expect(items.some((row) => row.type === type && row.lang === 'yue')).toBe(true);
      expect(items.some((row) => row.type === type && row.lang === 'zh')).toBe(true);
      expect(items.some((row) => row.type === type && row.lang === 'ja')).toBe(true);
      expect(items.some((row) => row.type === type && row.lang === 'en')).toBe(true);
    }
  });

  it('keeps full text, license, and filters on the page', () => {
    const firstTale = items.find((row) => row.type === 'story');
    const firstJoke = items.find((row) => row.type === 'joke');
    expect(firstTale && html.includes(firstTale.body)).toBe(true);
    expect(firstJoke && html.includes(firstJoke.body)).toBe(true);
    expect(html).toContain('廣東話');
    expect(html).toContain('繁體中文');
    expect(html).toContain('日本語');
    expect(html).toContain('English');
    expect(html).toContain('short 短');
    expect(html).toContain('medium 中');
    expect(html).toContain('long 長');
    expect(html).toContain('public-domain');
    expect(html).toContain('original');
    expect(html).toContain('Language coverage / 語言覆蓋');
    expect(html).toContain('Coverage complete');
    expect(html).toContain('data-coverage-type="story"');
    expect(html).not.toMatch(/api[_-]?key|client_secret|BEGIN PRIVATE/i);
  });

  it('matches the committed public/library.html generated from current banks', () => {
    expect(fs.existsSync(HTML_PATH)).toBe(true);
    const committed = fs.readFileSync(HTML_PATH, 'utf8');
    expect(committed).toBe(html);
    const counts = libraryCatalogCounts(items);
    expect(committed).toContain(`<strong>${counts.total}</strong> items`);
  });
});
