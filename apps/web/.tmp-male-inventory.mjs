import fs from 'node:fs';

function parse(file) {
  const src = fs.readFileSync(file, 'utf8');
  const blocks = src.split(/(?=\{)/).filter(b => b.includes("code: 'CMA"));
  const rows = [];
  for (const b of blocks) {
    const code = /code: '(CMA\d+)'/.exec(b)?.[1];
    if (!code) continue;
    rows.push({
      code,
      file: /file: '([^']+)'/.exec(b)?.[1],
      gender: /gender: '(female|male)'/.exec(b)?.[1],
      burst: /burst: '([^']+)'/.exec(b)?.[1],
      source: /source: '([^']*)'/.exec(b)?.[1],
      dur: Number(/durationSec: ([\d.]+)/.exec(b)?.[1]),
    });
  }
  return rows;
}
const rows = [...parse('lib/cma-reaction-gallery.ts'), ...parse('lib/cma-poke-batch.ts')];
const seen = new Set();
const all = rows.filter(r => (seen.has(r.code) ? false : seen.add(r.code)));
const files = new Set(fs.readdirSync('public/voice-clips/cma-reaction'));
const male = all.filter(r => r.gender === 'male' && files.has(r.file));
for (const r of male.sort((a,b)=>a.code.localeCompare(b.code))) {
  console.log(`${r.code} ${String(r.dur).padEnd(6)} ${r.burst.padEnd(7)} ${r.file.padEnd(46)} ${r.source}`);
}
