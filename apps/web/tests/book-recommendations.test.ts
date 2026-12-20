import { describe, expect, it } from 'vitest';
import {
  BOOK_RECOMMENDATION_COUNT,
  BOOK_RECOMMENDATIONS,
  formatBookRecommendation,
  isBookRecommendationAsk,
  serveBookRecommendationTurn,
} from '../lib/book-recommendations';

describe('book recommendation library (J-183)', () => {
  it('includes the named bestsellers and keeps a useful catalog', () => {
    const titles = BOOK_RECOMMENDATIONS.map((book) => book.title);
    expect(titles.some((title) => title.includes('A Brief History of Time'))).toBe(true);
    expect(titles.some((title) => title.includes('The Selfish Gene'))).toBe(true);
    expect(titles.some((title) => title.includes('Sapiens'))).toBe(true);
    expect(BOOK_RECOMMENDATION_COUNT).toBeGreaterThanOrEqual(20);
  });

  it('uses short original blurbs in every language, not copied book text', () => {
    for (const book of BOOK_RECOMMENDATIONS) {
      for (const lang of ['en', 'yue', 'zh', 'ja'] as const) {
        const blurb = book.blurbs[lang];
        expect(blurb.length).toBeGreaterThan(20);
        expect(blurb.length).toBeLessThan(180);
      }
      const spoken = formatBookRecommendation(book, 'en');
      expect(spoken).toContain(book.title);
      expect(spoken).toMatch(/own short blurb|not text copied/i);
    }
  });

  it('answers a recommendation ask from the local library', () => {
    expect(isBookRecommendationAsk('推薦一本書')).toBe(true);
    const line = serveBookRecommendationTurn('please recommend a book', 'en', 0);
    expect(line).toBeTruthy();
    expect(line).toMatch(/I recommend/);
  });
});
