// One-shot J-119 rebase conflict resolver.
// Builds the four conflicted files deterministically from git objects:
//   revision.ts  = upstream (.432 note + everything) + our .437/.438 blocks + .438 constant
//   ledger       = upstream (ends with J-112) + our appended J-119 section
//   sw.js / revision.txt = our committed .438 versions
import { execSync } from 'node:child_process';
import fs from 'node:fs';

const git = (args) => execSync(`git ${args}`, { maxBuffer: 1 << 28 }).toString('utf8');
const show = (rev, path) => git(`show ${rev}:${path}`);

const ours = '1cd1dd3f';
const theirs = 'origin/main';

// --- revision.ts -----------------------------------------------------------
const myRev = show(ours, 'apps/web/lib/revision.ts');
const upRev = show(theirs, 'apps/web/lib/revision.ts');
const blockStart = myRev.indexOf('// r2026-12-13.437 ');
const blockEnd = myRev.indexOf('export const APP_REVISION');
if (blockStart < 0 || blockEnd < 0) throw new Error('revision.ts: our block not found');
const myBlock = myRev.slice(blockStart, blockEnd);
const upIdx = upRev.indexOf('export const APP_REVISION');
if (upIdx < 0) throw new Error('revision.ts: upstream constant not found');
let mergedRev = upRev.slice(0, upIdx) + myBlock + upRev.slice(upIdx);
mergedRev = mergedRev.replace(
  /export const APP_REVISION = 'r[^']+';/,
  "export const APP_REVISION = 'r2026-12-13.438';",
);
if (!mergedRev.includes('r2026-12-13.432')) throw new Error('revision.ts: lost the .432 note');
if (!mergedRev.includes('r2026-12-13.437')) throw new Error('revision.ts: lost the .437 note');
if (!mergedRev.includes('r2026-12-13.438')) throw new Error('revision.ts: lost the .438 note');
if ((mergedRev.match(/export const APP_REVISION/g) ?? []).length !== 1) {
  throw new Error('revision.ts: duplicated APP_REVISION');
}

// --- ledger ---------------------------------------------------------------
const myLed = show(ours, 'docs/OWNER_JOB_LEDGER.md');
const upLed = show(theirs, 'docs/OWNER_JOB_LEDGER.md');
const j119 = myLed.indexOf('### J-119 — ');
if (j119 < 0) throw new Error('ledger: our J-119 section not found');
let mergedLed = upLed.replace(/\s*$/, '\n\n') + myLed.slice(j119);
if (!mergedLed.includes('### J-112 — ')) throw new Error('ledger: lost the J-112 row');
if ((mergedLed.match(/### J-119 — /g) ?? []).length !== 1) {
  throw new Error('ledger: J-119 must appear exactly once');
}
if ((mergedLed.match(/### J-112 — /g) ?? []).length !== 1) {
  throw new Error('ledger: J-112 must appear exactly once');
}

// --- tiny files -----------------------------------------------------------
const mySw = show(ours, 'apps/web/public/sw.js');
const myTxt = show(ours, 'apps/web/public/revision.txt');

const files = {
  'apps/web/lib/revision.ts': mergedRev,
  'apps/web/public/sw.js': mySw,
  'apps/web/public/revision.txt': myTxt,
  'docs/OWNER_JOB_LEDGER.md': mergedLed,
};
for (const [p, content] of Object.entries(files)) {
  fs.writeFileSync(p, content);
  console.log('wrote', p, content.length, 'bytes');
}
