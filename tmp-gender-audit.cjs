// scratch: audit every roster gender against the source folder's README Gender
const fs = require('node:fs');
const path = require('node:path');

const LIB = 'D:/Blender/projects/mon-character/free-library/characters/anime';
const ROSTER = 'D:/AI app development/amoji-app/apps/web/lib/want-roster.json';

const roster = JSON.parse(fs.readFileSync(ROSTER, 'utf8'));
const rows = [];
for (const c of roster.characters) {
  let readme = '';
  const folder = c.sourceFolder;
  if (folder) {
    for (const p of [path.join(LIB, folder, 'README.txt'), path.join(LIB, folder, 'README.md')]) {
      try { readme = fs.readFileSync(p, 'utf8'); break; } catch {}
    }
  }
  const folderGender = (readme.match(/^\s*Gender:\s*(\w+)/im) ?? [])[1] ?? '';
  const folderId = (readme.match(/^\s*ID:\s*(A\d+)/im) ?? [])[1] ?? '';
  rows.push({
    castNo: c.castNo,
    id: c.id,
    libraryId: c.libraryId || folderId,
    name: c.name,
    gender: c.gender,
    folder,
    folderGender: folderGender.toLowerCase(),
    hasReadme: !!readme,
    yue: c.voiceHint && c.voiceHint.yue,
    en: c.voiceHint && c.voiceHint.en,
    retired: !!c.retired,
  });
}

const mismatched = rows.filter((r) => r.folderGender && r.folderGender !== 'unknown' && r.folderGender !== r.gender);
const unknowns = rows.filter((r) => !r.folderGender || r.folderGender === 'unknown');
console.log(`roster rows: ${rows.length}`);
console.log(`readme gender found: ${rows.filter((r) => r.folderGender).length}`);
console.log(`readme gender missing/unknown: ${unknowns.length}`);
console.log(`MISMATCH roster vs README: ${mismatched.length}`);
for (const r of mismatched) console.log(`  badge ${r.castNo}  ${r.id}  "${r.name}"  roster=${r.gender}  readme=${r.folderGender}  [${r.libraryId}]  folder=${r.folder}`);
if (unknowns.length) {
  console.log('--- no README gender ---');
  for (const r of unknowns) console.log(`  badge ${r.castNo}  ${r.id}  "${r.name}"  roster=${r.gender}  folder=${r.folder}  yue=${r.yue} en=${r.en}`);
}

const WANLUNG = 'zh-HK-WanLungNeural';
const maleYue = rows.filter((r) => r.yue === WANLUNG);
const femaleLabelMaleYue = maleYue.filter((r) => r.gender === 'female');
const maleLabelNotMaleYue = rows.filter((r) => r.gender === 'male' && r.yue !== WANLUNG);
console.log(`\nvoiceHint sanity (Cantonese has exactly one male neural WanLung):`);
console.log(`  female-labelled with male yue: ${femaleLabelMaleYue.length}`);
for (const r of femaleLabelMaleYue) console.log(`    badge ${r.castNo}  ${r.id}  "${r.name}"  yue=${r.yue} en=${r.en}`);
console.log(`  male-labelled with non-male yue: ${maleLabelNotMaleYue.length}`);
for (const r of maleLabelNotMaleYue) console.log(`    badge ${r.castNo}  ${r.id}  "${r.name}"  yue=${r.yue} en=${r.en}`);

fs.writeFileSync('tmp-gender-audit.json', JSON.stringify(rows, null, 1));
