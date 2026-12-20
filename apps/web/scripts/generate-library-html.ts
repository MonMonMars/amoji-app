import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_REVISION } from '../lib/revision';
import { collectLibraryCatalog, libraryCatalogCounts } from '../lib/library-catalog';
import { renderLibraryHtml } from '../lib/library-html';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const items = collectLibraryCatalog();
const html = renderLibraryHtml(items, APP_REVISION);
const out = path.join(webRoot, 'public', 'library.html');
fs.writeFileSync(out, html);
const counts = libraryCatalogCounts(items);
console.log('wrote', out);
console.log(JSON.stringify(counts, null, 2));
