import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const LEDGER = 'docs/OWNER_JOB_LEDGER.md';
const raw = fs.readFileSync(LEDGER, 'utf8');
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
const ours = raw.split(/\r?\n/);

const j112 = ours.findIndex((l) => l.startsWith('### J-112 — [PLACEHOLDER'));
const j113 = ours.findIndex((l, k) => k > j112 && l.startsWith('### J-113'));
if (j112 < 0 || j113 < 0) throw new Error(`bad ours boundaries j112=${j112} j113=${j113}`);

const mainText = execFileSync('git', ['show', '6d64584c:docs/OWNER_JOB_LEDGER.md'], {
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
});
const mainLines = mainText.split(/\r?\n/);
const m112 = mainLines.findIndex((l) => l.startsWith('### J-112 — Pose 10'));
if (m112 < 0) throw new Error('main J-112 row not found');
let mainBlock = mainLines.slice(m112);
while (mainBlock.length && mainBlock[mainBlock.length - 1] === '') mainBlock.pop();

const out = [...ours.slice(0, j112), ...mainBlock, '', ...ours.slice(j113)];
fs.writeFileSync(LEDGER, out.join(eol), 'utf8');
console.log('ledger spliced', { j112, j113, mainBlockLines: mainBlock.length });
