import { execSync } from 'node:child_process';

const g = (a) => execSync(`git ${a}`, { maxBuffer: 1 << 28 }).toString();
const n = (s, r) => (s.match(r) ?? []).length;

const markerFiles = [
  'apps/web/lib/revision.ts', 'apps/web/public/sw.js', 'apps/web/public/revision.txt',
  'docs/OWNER_JOB_LEDGER.md', 'docs/PHONE_SMOKE.md', 'apps/web/lib/prefs.ts',
  'apps/web/lib/castNo.ts', 'apps/web/lib/want-roster.json', 'scripts/generate-want-cast.mjs',
];
for (const f of markerFiles) {
  const s = g(`show HEAD:${f}`);
  if (n(s, /^(<<<<<<<|=======|>>>>>>>)/gm)) throw new Error(`markers in ${f}`);
}

const rev = g('show HEAD:apps/web/lib/revision.ts');
const led = g('show HEAD:docs/OWNER_JOB_LEDGER.md');
const smoke = g('show HEAD:docs/PHONE_SMOKE.md');
const cn = g('show HEAD:apps/web/lib/castNo.ts');
const prefs = g('show HEAD:apps/web/lib/prefs.ts');
const ros = JSON.parse(g('show HEAD:apps/web/lib/want-roster.json'));

console.log('APP_REVISION', (rev.match(/export const APP_REVISION = '(r[^']+)'/) ?? [])[1], 'count', n(rev, /export const APP_REVISION/g));
for (const v of ['431', '432', '435', '437', '438']) {
  console.log(`rev note .${v}`, n(rev, new RegExp(`r2026-12-13\\.${v} —`, 'g')));
}
console.log('ledger lines', led.split('\n').length, 'J-119', n(led, /### J-119 — /g), 'J-120', n(led, /### J-120 — /g), 'placeholder119', n(led, /### J-119 — \[PLACEHOLDER/g));
console.log('smoke J-119', n(smoke, /## J-119 cast prune:/g), 'tip438', smoke.includes('r2026-12-13.438'));
console.log('retired ids in castNo', n(cn, /retired — removed from the live roster/g));

for (const id of ['a281-boy-piyachato', 'a265-rein41-salopette', 'a438-shinojisan', 'a134-fuyutsuki-casual-dress', 'a111-showa-yukiko', 'a141-azusa-komiko']) {
  if (!cn.includes(`'${id}'`)) throw new Error(`missing retired id ${id}`);
}
for (const pair of ["'a281-boy-piyachato': 'a277-casualmale'", "'a265-rein41-salopette': 'a269-hoodieboy'"]) {
  if (!prefs.includes(pair)) throw new Error(`missing map ${pair}`);
}

const live = ros.characters.filter((c) => !c.retired);
console.log('roster count', ros.count, 'live', live.length, 'retired', ros.characters.filter((c) => c.retired).length,
  'female', live.filter((c) => c.gender === 'female').length, 'male', live.filter((c) => c.gender === 'male').length);

if (n(rev, /export const APP_REVISION/g) !== 1) throw new Error('APP_REVISION duplicated');
if (!rev.includes("APP_REVISION = 'r2026-12-13.438'")) throw new Error('revision not .438');
if (n(led, /### J-119 — /g) !== 1) throw new Error('J-119 not exactly once');
if (n(smoke, /## J-119 cast prune:/g) !== 1) throw new Error('smoke J-119 not exactly once');
if (ros.count !== 175 || live.length !== 175) throw new Error('roster count wrong');
console.log('AUDIT OK');
