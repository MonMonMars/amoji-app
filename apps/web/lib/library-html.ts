// Renders the owner library browser from collectLibraryCatalog().
// Full text is in the HTML itself so every item is readable without JS.

import {
  collectLibraryCatalog,
  libraryCatalogCounts,
  type LibraryCatalogItem,
} from './library-catalog';

const TYPE_LABEL: Record<string, string> = {
  story: 'Stories 童話',
  joke: 'Jokes 笑話',
  song: 'Songs 歌',
  music: 'Music 音樂',
  tip: 'Tips 貼士',
  funFact: 'Fun facts 冷知識',
  funScience: 'Fun science 科學趣聞',
  poem: 'Poems 小詩',
  personalTalk: 'Personal talk 心裡話',
  secretTalk: 'Secret talk 小秘密',
  eat: 'Eat 一齊食',
  jog: 'Jog 慢跑',
  piano: 'Piano 鋼琴',
  violin: 'Violin 小提琴',
  chat: 'Chat 傾偈',
  learn: 'Learn 學習',
  recipe: 'Recipe 食譜',
  trip: 'Trip 出遊',
  book: 'Books 書單',
  waiting: 'Waiting lines 等待句',
  loading: 'Loading lines 載入句',
};

const LANG_LABEL: Record<string, string> = {
  any: 'All languages / 無語言',
  yue: '廣東話',
  zh: '繁體中文',
  ja: '日本語',
  en: 'English',
};

const LENGTH_LABEL: Record<string, string> = {
  short: 'short 短',
  medium: 'medium 中',
  long: 'long 長',
};

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function countList(map: Record<string, number>, labels: Record<string, string>): string {
  return Object.keys(map)
    .sort()
    .map((key) => `<li><strong>${esc(labels[key] ?? key)}</strong> ${map[key]}</li>`)
    .join('');
}

/** short / medium / long counts for one category in one language. */
function lengthCell(
  items: readonly LibraryCatalogItem[],
  type: string,
  lang: string,
): string {
  const row = items.filter((item) => item.type === type && item.lang === lang);
  const s = row.filter((item) => item.length === 'short').length;
  const m = row.filter((item) => item.length === 'medium').length;
  const l = row.filter((item) => item.length === 'long').length;
  return `${s} / ${m} / ${l}`;
}

/** Rows have short / medium / long in all four spoken languages. */
function spokenCoverageGaps(items: readonly LibraryCatalogItem[]): string[] {
  const spokenTypes = [...new Set(items.map((item) => item.type))].filter((type) => type !== 'music');
  const gaps: string[] = [];
  for (const type of spokenTypes) {
    for (const lang of ['yue', 'zh', 'ja', 'en']) {
      for (const length of ['short', 'medium', 'long']) {
        if (!items.some((item) => item.type === type && item.lang === lang && item.length === length)) {
          gaps.push(`${type}:${lang}:${length}`);
        }
      }
    }
  }
  return gaps;
}

function renderCoverageTable(items: readonly LibraryCatalogItem[]): string {
  const types = [...new Set(items.map((item) => item.type))];
  const hasAny = items.some((item) => item.lang === 'any');
  const headers = ['yue', 'zh', 'ja', 'en', ...(hasAny ? ['any'] : [])]
    .map((lang) => `<th>${esc(LANG_LABEL[lang] ?? lang)}<br><small>短 / 中 / 長</small></th>`)
    .join('');
  const rows = types
    .map((type) => {
      const cells = ['yue', 'zh', 'ja', 'en', ...(hasAny ? ['any'] : [])]
        .map((lang) => `<td>${esc(lengthCell(items, type, lang))}</td>`)
        .join('');
      return `<tr data-coverage-type="${esc(type)}"><th scope="row">${esc(TYPE_LABEL[type] ?? type)}</th>${cells}</tr>`;
    })
    .join('\n');
  const gaps = spokenCoverageGaps(items);
  const statement = gaps.length === 0
    ? 'Coverage complete: every spoken category has short, medium, and long content in 廣東話, 繁體中文, 日本語, and English (0 gaps). Music is language-neutral (無語言).'
    : `Coverage gaps: ${gaps.join(', ')}`;
  return `<section id="language-coverage" class="coverage">
    <h2>Language coverage / 語言覆蓋</h2>
    <p class="lede">${esc(statement)}</p>
    <div class="table-wrap"><table>
      <thead><tr><th>Category</th>${headers}</tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
    <p class="lede">Each cell shows counts for <strong>short / medium / long</strong>.</p>
  </section>`;
}

function renderItem(item: LibraryCatalogItem): string {
  const audio = item.audioUrl
    ? `<audio controls preload="none" src="${esc(item.audioUrl)}"></audio>`
    : '';
  const source = item.sourceUrl
    ? `<a href="${esc(item.sourceUrl)}" rel="noreferrer">${esc(item.sourceUrl)}</a>`
    : '';
  return `<article class="card" id="${esc(item.id)}" data-type="${esc(item.type)}" data-lang="${esc(item.lang)}" data-length="${esc(item.length)}">
  <header>
    <p class="meta">${esc(TYPE_LABEL[item.type] ?? item.type)} · ${esc(LANG_LABEL[item.lang] ?? item.lang)} · ${esc(item.lengthLabel)}</p>
    <h3>${esc(item.title)}</h3>
  </header>
  <pre class="body">${esc(item.body)}</pre>
  ${audio}
  <dl class="license">
    <div><dt>License</dt><dd>${esc(item.license)}</dd></div>
    <div><dt>Origin</dt><dd>${esc(item.origin)}</dd></div>
    <div><dt>Credit</dt><dd>${esc(item.credit)}</dd></div>
    ${source ? `<div><dt>Source</dt><dd>${source}</dd></div>` : ''}
    <div><dt>Id</dt><dd><code>${esc(item.id)}</code></dd></div>
  </dl>
</article>`;
}

export function renderLibraryHtml(
  items: readonly LibraryCatalogItem[] = collectLibraryCatalog(),
  revision = '',
): string {
  const counts = libraryCatalogCounts(items);
  const types = [...new Set(items.map((item) => item.type))];
  const sections = types
    .map((type) => {
      const rows = items.filter((item) => item.type === type);
      return `<section class="lib-section" data-section="${esc(type)}">
  <h2>${esc(TYPE_LABEL[type] ?? type)} <span>${rows.length}</span></h2>
  ${rows.map(renderItem).join('\n')}
</section>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>amoji library — see all, read all, access all</title>
  <style>
    :root { color-scheme: light; --bg:#f6f1e8; --ink:#241c16; --card:#fffdf8; --line:#d9cbb8; --accent:#9a4b2f; }
    * { box-sizing: border-box; }
    body { margin:0; font: 16px/1.55 "Segoe UI", "PingFang TC", "Noto Sans TC", sans-serif; background:var(--bg); color:var(--ink); }
    header.page, .toolbar, main { max-width: 980px; margin: 0 auto; padding: 16px; }
    h1 { margin: 0 0 8px; font-size: 1.6rem; }
    .lede { margin: 0 0 12px; }
    .counts { display:grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
    .counts ul { margin:0; padding-left: 18px; }
    .toolbar { position: sticky; top: 0; background: color-mix(in srgb, var(--bg) 92%, white); border-bottom: 1px solid var(--line); z-index: 2; display:flex; flex-wrap: wrap; gap: 10px; align-items: end; }
    label { display:flex; flex-direction: column; gap: 4px; font-size: 0.85rem; }
    select, input[type="search"] { min-width: 140px; padding: 8px; border: 1px solid var(--line); border-radius: 8px; background: white; }
    .shown { margin-left: auto; font-weight: 600; }
    .lib-section h2 { display:flex; justify-content: space-between; border-bottom: 1px solid var(--line); padding-bottom: 6px; }
    .card { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 14px; margin: 12px 0; }
    .card h3 { margin: 4px 0 10px; font-size: 1.05rem; }
    .meta { margin:0; color: #6a5848; font-size: 0.85rem; }
    pre.body { white-space: pre-wrap; word-break: break-word; margin: 0 0 10px; font: inherit; }
    audio { width: 100%; margin-bottom: 10px; }
    dl.license { display:grid; gap: 4px; margin:0; font-size: 0.9rem; }
    dl.license div { display:grid; grid-template-columns: 80px 1fr; gap: 8px; }
    dt { font-weight: 600; }
    dd { margin:0; }
    a { color: var(--accent); }
    .coverage { margin: 16px 0 8px; }
    .table-wrap { overflow-x: auto; }
    table { border-collapse: collapse; width: 100%; background: var(--card); }
    th, td { border: 1px solid var(--line); padding: 6px 8px; text-align: left; font-size: 0.9rem; }
    thead th { background: #efe5d6; }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <header class="page">
    <h1>amoji companion library</h1>
    <p class="lede">See all, read all, and access all. Every story, joke, song, music track, and canned companion line is listed in full. Generated from the product libraries${revision ? ` · ${esc(revision)}` : ''}.</p>
    <p class="lede"><strong>${counts.total}</strong> items. Full text is on this page. Music rows include a player.</p>
    <div class="counts">
      <div><h2>By type</h2><ul>${countList(counts.byType, TYPE_LABEL)}</ul></div>
      <div><h2>By language</h2><ul>${countList(counts.byLang, LANG_LABEL)}</ul></div>
      <div><h2>By length</h2><ul>${countList(counts.byLength, LENGTH_LABEL)}</ul></div>
    </div>
    ${renderCoverageTable(items)}
  </header>
  <form class="toolbar" id="filters">
    <label>Library
      <select id="type">
        <option value="all">All</option>
        ${types.map((type) => `<option value="${esc(type)}">${esc(TYPE_LABEL[type] ?? type)}</option>`).join('')}
      </select>
    </label>
    <label>Language
      <select id="lang">
        <option value="all">All</option>
        <option value="yue">廣東話</option>
        <option value="zh">繁體中文</option>
        <option value="ja">日本語</option>
        <option value="en">English</option>
        <option value="any">No language / music</option>
      </select>
    </label>
    <label>Length
      <select id="length">
        <option value="all">All</option>
        <option value="short">short 短</option>
        <option value="medium">medium 中</option>
        <option value="long">long 長</option>
      </select>
    </label>
    <label>Search
      <input id="q" type="search" placeholder="title, text, license">
    </label>
    <p class="shown" id="shown">${counts.total} shown</p>
  </form>
  <main>
    ${sections}
  </main>
  <script>
    const cards = Array.from(document.querySelectorAll('.card'));
    const sections = Array.from(document.querySelectorAll('.lib-section'));
    const typeEl = document.getElementById('type');
    const langEl = document.getElementById('lang');
    const lengthEl = document.getElementById('length');
    const qEl = document.getElementById('q');
    const shownEl = document.getElementById('shown');
    function apply() {
      const type = typeEl.value;
      const lang = langEl.value;
      const length = lengthEl.value;
      const q = qEl.value.trim().toLowerCase();
      let shown = 0;
      for (const card of cards) {
        const langOk = lang === 'all' || card.dataset.lang === lang || (lang !== 'any' && card.dataset.lang === 'any');
        const ok = (type === 'all' || card.dataset.type === type)
          && langOk
          && (length === 'all' || card.dataset.length === length)
          && (!q || card.textContent.toLowerCase().includes(q));
        card.classList.toggle('hidden', !ok);
        if (ok) shown += 1;
      }
      for (const section of sections) {
        const any = section.querySelector('.card:not(.hidden)');
        section.classList.toggle('hidden', !any);
      }
      shownEl.textContent = shown + ' shown';
    }
    document.getElementById('filters').addEventListener('input', apply);
    document.getElementById('filters').addEventListener('change', apply);
  </script>
</body>
</html>
`;
}
