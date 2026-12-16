import fs from 'node:fs';

function read(p) {
  const s = fs.readFileSync(p, 'utf8');
  return { s, eol: s.includes('\r\n') ? '\r\n' : '\n' };
}

// revision.txt
{
  const { eol } = read('apps/web/public/revision.txt');
  fs.writeFileSync('apps/web/public/revision.txt', 'r2026-12-13.438' + eol, 'utf8');
  console.log('revision.txt ok');
}

// sw.js
{
  const { s, eol } = read('apps/web/public/sw.js');
  const L = s.split(/\r?\n/);
  const i = L.findIndex((l) => l.startsWith('<<<<<<< HEAD'));
  const j = L.findIndex((l, k) => k > i && l === '=======');
  const k2 = L.findIndex((l, k) => k > j && l.startsWith('>>>>>>>'));
  const out = [...L.slice(0, i), "var CACHE = 'amoji-r2026-12-13.438';", ...L.slice(k2 + 1)];
  fs.writeFileSync('apps/web/public/sw.js', out.join(eol), 'utf8');
  console.log('sw.js ok', i, j, k2);
}

// ledger
{
  const { s, eol } = read('docs/OWNER_JOB_LEDGER.md');
  const L = s.split(/\r?\n/);
  const i = L.findIndex((l) => l.startsWith('<<<<<<< HEAD'));
  const j = L.findIndex((l, k) => k > i && l === '=======');
  const k2 = L.findIndex((l, k) => k > j && l.startsWith('>>>>>>>'));
  const j113 = L.findIndex((l, k) => k > j && l.startsWith('### J-113'));
  const out = [...L.slice(0, i), ...L.slice(i + 1, j), '', ...L.slice(j113, k2), ...L.slice(k2 + 1)];
  fs.writeFileSync('docs/OWNER_JOB_LEDGER.md', out.join(eol), 'utf8');
  console.log('ledger ok', i, j, j113, k2);
}
