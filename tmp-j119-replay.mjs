// Deterministic replay of J-119 onto origin/main (da8b5641).
// main carries a J-119 PLACEHOLDER row written by J-120; this replaces that
// section with the real record instead of appending a second one.
import { execSync } from 'node:child_process';
import fs from 'node:fs';

const git = (args) => execSync(`git ${args}`, { maxBuffer: 1 << 28 }).toString('utf8');
const show = (rev, path) => git(`show ${rev}:${path}`);
const MINE = '43e1a27e';
const UP = 'origin/main';

// --- revision.ts: upstream notes + our .437/.438 blocks, constant .438 ------
const myRev = show(MINE, 'apps/web/lib/revision.ts');
const upRev = show(UP, 'apps/web/lib/revision.ts');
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
if ((mergedRev.match(/export const APP_REVISION/g) ?? []).length !== 1) {
  throw new Error('revision.ts: duplicated APP_REVISION');
}

// --- ledger: replace main's J-119 placeholder with our real section ----------
const myLed = show(MINE, 'docs/OWNER_JOB_LEDGER.md');
const upLed = show(UP, 'docs/OWNER_JOB_LEDGER.md');
const myStart = myLed.indexOf('### J-119 — ');
if (myStart < 0) throw new Error('ledger: our J-119 section not found');
const mySection = myLed.slice(myStart).replace(/\s*$/, '\n');

const phStart = upLed.indexOf('### J-119 — ');
const j120 = upLed.indexOf('### J-120 — ', phStart);
if (phStart < 0 || j120 < 0) throw new Error('ledger: placeholder/J-120 anchor missing');
const mergedLed = upLed.slice(0, phStart) + mySection + '\n' + upLed.slice(j120);
if ((mergedLed.match(/### J-119 — /g) ?? []).length !== 1) throw new Error('ledger: J-119 must be exactly 1');
if ((mergedLed.match(/### J-120 — /g) ?? []).length !== 1) throw new Error('ledger: J-120 must be exactly 1');
if (mergedLed.includes('### J-119 — [PLACEHOLDER')) throw new Error('ledger: placeholder left behind');
if (!mergedLed.includes('**Status:** in progress')) throw new Error('ledger: status word missing');

// --- PHONE_SMOKE: upstream + our tip/purpose + our J-119 section -------------
const mySmoke = show(MINE, 'docs/PHONE_SMOKE.md');
const upSmoke = show(UP, 'docs/PHONE_SMOKE.md');
const smokeStart = mySmoke.indexOf('## J-119 cast prune:');
const smokeRow = mySmoke.indexOf('`ROW: retire-cast-prune DEVICE: <model>`', smokeStart);
if (smokeStart < 0 || smokeRow < 0) throw new Error('PHONE_SMOKE: our J-119 section not found');
const smokeEnd = mySmoke.indexOf('\n', smokeRow);
const mySmokeSection = mySmoke.slice(smokeStart, smokeEnd + 1).replace(/\s*$/, '\n');
let mergedSmoke = upSmoke;
mergedSmoke = mergedSmoke.replace(/(\*\*Tip on main:\*\* `)r[^`]+(`)/, '$1r2026-12-13.438$2');
mergedSmoke = mergedSmoke.replace(
  /\*\*Purpose:\*\*[^\n]*/,
  '**Purpose:** Human-only checks after #419–#438 + #458 + #607–#610 + #619–#621 + the r271 to `.390` train; the newest rounds are **J-119 at `r2026-12-13.438`** (row **retire-cast-prune**), **J-120 at `r2026-12-13.435`**, **J-111 at `r2026-12-13.433`** and **J-108 at `r2026-12-13.430`** (rows **shy-openings**, **caption-lines-after-voice**, **cast-batch-b**, **bust-bounce**, **male-cast-swap**, **camera-drag-reach**, **her-voice-zero**, **J-103** below; the `.390` round is **R16–R19**, still awaiting a phone). Agent Vitest / CI green on tip. **Merged ≠ Done.**  ',
);
if (!mergedSmoke.includes('r2026-12-13.438')) throw new Error('PHONE_SMOKE: tip not stamped');
const anchor = '## J-111 the finished reply keeps its caption lines';
if (!mergedSmoke.includes(anchor)) throw new Error('PHONE_SMOKE: J-111 anchor missing');
mergedSmoke = mergedSmoke.replace(anchor, `${mySmokeSection}\n${anchor}`);
if ((mergedSmoke.match(/## J-119 cast prune:/g) ?? []).length !== 1) throw new Error('PHONE_SMOKE: J-119 duplicated');

const files = {
  'apps/web/lib/revision.ts': mergedRev,
  'apps/web/public/sw.js': show(MINE, 'apps/web/public/sw.js'),
  'apps/web/public/revision.txt': show(MINE, 'apps/web/public/revision.txt'),
  'docs/OWNER_JOB_LEDGER.md': mergedLed,
  'docs/PHONE_SMOKE.md': mergedSmoke,
};
for (const [p, content] of Object.entries(files)) {
  fs.writeFileSync(p, content);
  console.log('wrote', p, content.length, 'bytes');
}
console.log('OK');
