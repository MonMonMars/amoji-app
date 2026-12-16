// scratch: correct the J-110 Japanese-name row for badge 111 (owner: female)
const fs = require('node:fs');

const namesPath = '.tmp-j110-names.ts';
const docPath = '.tmp-j110-doc.md';

const OLD_NAMES = "  'a369-kireinaabon': { libraryId: 'A369', gender: 'm', kanji: '高田 航', kana: 'たかだ わたる', romaji: 'Wataru Takada' },";
const NEW_NAMES = "  'a369-kireinaabon': { libraryId: 'A369', gender: 'f', kanji: '高田 早紀', kana: 'たかだ さき', romaji: 'Saki Takada' },";

const OLD_DOC = '| #111 | `a369-kireinaabon` | M | Kireina Abon | 高田 航 | たかだ わたる | Wataru Takada | 2 |';
const NEW_DOC = '| #111 | `a369-kireinaabon` | F | Kireina Abon | 高田 早紀 | たかだ さき | Saki Takada | 2 |';

let names = fs.readFileSync(namesPath, 'utf8');
if (!names.includes(OLD_NAMES)) throw new Error('names row not found');
names = names.replace(OLD_NAMES, NEW_NAMES);
fs.writeFileSync(namesPath, names);

let doc = fs.readFileSync(docPath, 'utf8');
if (!doc.includes(OLD_DOC)) throw new Error('doc row not found');
doc = doc.replace(OLD_DOC, NEW_DOC);
fs.writeFileSync(docPath, doc);

console.log('patched names table + doc for a369-kireinaabon -> 高田 早紀 / Saki Takada (f)');
