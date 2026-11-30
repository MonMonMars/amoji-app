import { describe, expect, it } from 'vitest';
import {
  cleanSnippet,
  decodeHtmlEntities,
  extractArticle,
  htmlToPlainText,
  isArticleBoilerplate,
} from '../lib/web-extract';

const PAGE = `<!doctype html>
<html>
  <head>
    <title>Bitcoin slips below $60,000 - Example News</title>
  </head>
  <body>
    <header><nav><a href="/">Home</a> <a href="/markets">Markets</a></nav></header>
    <div class="cookie-banner">We use cookies to improve your experience. <button>Accept all cookies</button></div>
    <main>
      <article>
        <h1>Bitcoin slips below $60,000</h1>
        <p>Bitcoin fell below sixty thousand dollars on Friday as technology shares weakened.</p>
        <p>Analysts said the move was a normal pullback after a strong month.</p>
        <div class="share">Share this article</div>
        <div class="related">Related articles: five charts to watch</div>
      </article>
    </main>
    <aside>Recommended for you</aside>
    <footer>© 2026 Example News. All rights reserved. Privacy policy</footer>
  </body>
</html>`;

const CJK_PAGE = `<!doctype html>
<html><head><title>比特幣跌穿六萬美元 - 示例新聞</title></head>
<body>
  <nav>首頁 財經 體育</nav>
  <article>
    <p>比特幣價格星期五跌穿六萬美元，跟隨科技股走弱。</p>
    <p>分析師認為這次回落屬於正常調整。</p>
  </article>
  <footer>版權所有 不得轉載</footer>
</body></html>`;

describe('web-extract', () => {
  it('decodes numeric and named entities', () => {
    expect(decodeHtmlEntities('A &amp; B &#39;quoted&#39; &#x2014; ok')).toBe("A & B 'quoted' — ok");
  });

  it('turns block markup into readable lines', () => {
    expect(htmlToPlainText('<p>One.</p><p>Two.</p>')).toBe('One.\nTwo.');
    expect(htmlToPlainText('<script>alert(1)</script><p>Safe</p>')).not.toContain('alert');
  });

  it('extracts the article body and strips nav, cookies, share and footer chrome', () => {
    const article = extractArticle(PAGE, { url: 'https://www.example.com/story', maxChars: 600 });
    expect(article.text).toContain('Bitcoin fell below sixty thousand dollars');
    expect(article.text).toContain('normal pullback');
    expect(article.text).not.toContain('cookies');
    expect(article.text).not.toContain('Home');
    expect(article.text).not.toContain('Share this article');
    expect(article.text).not.toContain('Related articles');
    expect(article.text).not.toContain('All rights reserved');
    expect(article.text).not.toContain('Recommended for you');
    expect(article.title).toBe('Bitcoin slips below $60,000');
    expect(article.site).toBe('example.com');
  });

  it('keeps CJK article text and drops CJK chrome', () => {
    const article = extractArticle(CJK_PAGE, { maxChars: 400 });
    expect(article.text).toContain('比特幣價格星期五跌穿六萬美元');
    expect(article.text).toContain('正常調整');
    expect(article.text).not.toContain('首頁');
    expect(article.text).not.toContain('版權所有');
  });

  it('caps extracted text so it cannot blow the context/TTS budget', () => {
    const long = `<article><p>${'A sentence with real words. '.repeat(200)}</p></article>`;
    const article = extractArticle(long, { maxChars: 300 });
    expect(article.text.length).toBeLessThanOrEqual(301);
  });

  it('cleanSnippet strips markup, links and entities', () => {
    expect(cleanSnippet('<a href="https://x.test/a">Headline</a> &amp; <b>more</b> text')).toBe(
      'Headline & more text',
    );
    expect(cleanSnippet('See https://example.com/very/long/path for details')).not.toContain('http');
  });

  it('recognises boilerplate lines without dropping a short factual line', () => {
    expect(isArticleBoilerplate('Read more')).toBe(true);
    expect(isArticleBoilerplate('We use cookies')).toBe(true);
    expect(isArticleBoilerplate('Home | News | Sport | Weather')).toBe(true);
    expect(isArticleBoilerplate('Bitcoin falls 2%')).toBe(false);
  });
});
