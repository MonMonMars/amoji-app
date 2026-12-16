// scratch: reconcile the owner's 2026-12-13 full list against the live roster
const fs = require('node:fs');
const path = require('node:path');

const LIB = 'D:/Blender/projects/mon-character/free-library/characters/anime';
const ROSTER = 'D:/AI app development/amoji-app/apps/web/lib/want-roster.json';

// folder names exactly as pasted by the owner (order preserved, dups kept for reporting)
const ASKED = `Hypeventure
Shunin
TokuraHiromasa
KeiKatsuragi
KengoSakamoto
TatsuoParka
PinkOniisan
MaiMommyShiranui
Actor3Casual
KimuraSakura
SeisoOnepiece
Konon
NatsumiKun
TakedaEmi
BasicBoy
FemBase56
Nano
SalzYouth
AyrComm
KeiKatsuragi
TokuraHiromasa
KengoSakamoto
NankiKyoka
KireinaAbon
Joushi
Nona
KuroBikini
MsMiami
CoolBoyKen
M58
MobuMale01
CasualRockPerson
YuiBoy
MobuA_Summer
Tsumiko
ShortHair
LillithSwimsuit
OujiBoy
Brown
SidetailSwim
RoaUniform
SuitVer
LeopardSwimsuit
BeachSideWear
TowadapaHotLimit
Boy_Piyachato
LeatherMiniSkirt
OriginalAvatar0006Uniform
InamoriKeisuke
MobStudentGlasses
DrayMale
Hayato_Vest
IsekaiSummonBoy
OratsukiOtsukao
Towadapa_SimpleSwimsuit
Mire_Swimsuit
Saegusa_MaleIdol
Shinya_MaleMono
Rein41_Salopette
Rein41_Salopette
TowadapaMelonSwimsuit
HoodieBoy
VRC02Male
MaidSwimsuitCosplay
KurachiYosuke
CasualMale
Shinya_MaleMono
MaleModel_Sajiro
CenterPart_Male
HouraiKun
FloralBikini
Terao
Denise_Swimsuit
MobuA1_Swimwear2025
Ryutoku
TowadapaCuteSwimsuit
Rinna_OL
Miyuka_OL
Hinase_OL
Zip_Pee_Overalls
Rei_Cardigan
Satomi_TankTopSkirt
BasicBlackHoodie
Kanon_Blazer
Chika
InnerColorGirl
AniVRoid
Riana
Mef2
Boy_GratiaXJuan
Akeno_PurpleSwimsuit
Rikuya
DaisyDress
Watanuki_Alice
Miho_ShirtJeans
SchoolGirl_GoldenFox
CuteGirl_St4rzy
BowwieRemake
SchoolUniformGirl_Summer_D
Hana_Casual
Momoji
Chinatsu_Shifuku
POCKY_EATER
Moyu_OL
Rizu_OL
Fuyutsuki_Casual_Dress
Rurina
Riona
Showa_Yukiko
Himekawa_Mayu_Shifuku
Mamika
Koede_Sumire_Chef
Azusa_KoMiko
ShoujoA
Salty_Prototype
Akiya_Kasumi_Casual
Iinchou_JK
Cozygirly
Yukochan_Sweater
Mayu
Tsumi_SummerUniform
SchoolUniformGirl_Summer_A`
  .split(/\r?\n/)
  .map((s) => s.trim())
  .filter(Boolean);

const asked = [...new Set(ASKED)];
const roster = JSON.parse(fs.readFileSync(ROSTER, 'utf8'));
const haveFolders = new Set(roster.characters.map((c) => c.sourceFolder).filter(Boolean));
const haveIds = new Set(roster.characters.map((c) => c.id));

const rows = [];
for (const folder of asked) {
  const dir = path.join(LIB, folder);
  let readme = '';
  let vrm = '';
  let png = '';
  try {
    readme = fs.readFileSync(path.join(dir, 'README.txt'), 'utf8');
  } catch {}
  try {
    const files = fs.readdirSync(dir);
    vrm = files.find((f) => f.endsWith('.vrm')) ?? '';
    png = files.find((f) => f === `companion-${folder.toLowerCase()}.png`) ?? files.find((f) => f.endsWith('.png')) ?? '';
  } catch {}
  const id = (readme.match(/^ID:\s*(A\d+)/m) ?? [])[1] ?? '';
  const gender = (readme.match(/^Gender:\s*(\w+)/m) ?? [])[1] ?? 'unknown';
  const vrmBytes = vrm ? fs.statSync(path.join(dir, vrm)).size : 0;
  rows.push({
    folder,
    libraryId: id,
    gender,
    vrm,
    mb: +(vrmBytes / 1048576).toFixed(1),
    png,
    inRosterByFolder: haveFolders.has(folder),
    inRosterById: id ? haveIds.has(id.toLowerCase()) : false,
    dirExists: fs.existsSync(dir),
  });
}

const missingDir = rows.filter((r) => !r.dirExists);
const missingVrm = rows.filter((r) => r.dirExists && !r.vrm);
const already = rows.filter((r) => r.inRosterByFolder || r.inRosterById);
const fresh = rows.filter((r) => !r.inRosterByFolder && !r.inRosterById && r.dirExists && r.vrm);

console.log(`pasted paths: ${ASKED.length}, unique folders: ${asked.length}`);
console.log(`already in roster: ${already.length}`);
console.log(`NEW to add: ${fresh.length}  (male ${fresh.filter((r) => r.gender === 'male').length}, female ${fresh.filter((r) => r.gender === 'female').length}, unknown ${fresh.filter((r) => r.gender !== 'male' && r.gender !== 'female').length})`);
console.log(`missing folder: ${missingDir.length} ${missingDir.map((r) => r.folder).join(', ')}`);
console.log(`missing vrm: ${missingVrm.length} ${missingVrm.map((r) => r.folder).join(', ')}`);
const overCap = fresh.filter((r) => r.mb > 25);
console.log(`over 25MiB CDN cap: ${overCap.length} ${overCap.map((r) => `${r.folder}(${r.mb}MB)`).join(', ')}`);
console.log('');
console.log('--- ALREADY PRESENT (skip) ---');
console.log(already.map((r) => `${r.folder} [${r.libraryId} ${r.gender}]`).join('\n'));
console.log('');
console.log('--- NEW ---');
for (const r of fresh.sort((a, b) => a.gender.localeCompare(b.gender) || a.folder.localeCompare(b.folder))) {
  console.log(`${r.libraryId}\t${r.gender}\t${r.folder}\t${r.mb}MB\t${r.vrm}\t${r.png}`);
}
fs.writeFileSync('tmp-male-female-plan.json', JSON.stringify({ asked, fresh, already, missingDir, missingVrm }, null, 2));
