// J-123: MToon params on EYE materials. A toony eye material with a dark
// shadeColorFactor and shadingShift ~0 paints the upper half of the eye in
// shade colour — that reads as a half-lowered lid even at rest.
import fs from 'node:fs';
import path from 'node:path';

const EYE_RE = /iris|pupil|瞳|eyewhite|eye_white|eye-white|白目|sclera|highlight|catchlight|ハイライト|eyeextra|eye_extra|eyeline|eyelash|まつ|まぶた/i;

function parseGLB(p) {
  const b = fs.readFileSync(p);
  let off = 12, g = null;
  while (off + 8 <= b.length) {
    const l = b.readUInt32LE(off), t = b.readUInt32LE(off + 4);
    if (t === 0x4e4f534a) g = JSON.parse(b.subarray(off + 8, off + 8 + l).toString());
    off += 8 + l;
    if (!l) break;
  }
  return g;
}

const dir = process.argv[2];
const rows = [];
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.vrm')) continue;
  const g = parseGLB(path.join(dir, f));
  const ext = g.extensions || {};
  const v1 = ext.VRMC_materials_mtoon !== undefined || ext.VRMC_vrm;
  const mats = g.materials || [];
  const eye = [];
  mats.forEach((m) => {
    const name = m.name || '';
    if (!EYE_RE.test(name)) return;
    const mp = (m.extensions && (m.extensions.VRM && m.extensions.VRM.materialProperties)) || (m.extensions && m.extensions.VRMC_materials_mtoon) || null;
    if (!mp) { eye.push(`${name}:no-mtoon`); return; }
    const shade = mp.shadeColorFactor || mp.shadeColor;
    const sc = Array.isArray(shade) ? Math.max(...shade.slice(0, 3)).toFixed(2) : '?';
    const sh = typeof mp.shadingShiftFactor === 'number' ? mp.shadingShiftFactor.toFixed(2) : '?';
    const toony = typeof mp.shadingToonyFactor === 'number' ? mp.shadingToonyFactor.toFixed(2) : (typeof mp.shadingToony === 'number' ? mp.shadingToony.toFixed(2) : '?');
    eye.push(`${name.slice(0, 22)} shade=${sc} shift=${sh} toony=${toony}`);
  });
  if (eye.length) rows.push(`${f} [${v1 ? 'mtoonx' : 'vrm0'}]\n    ${eye.join('\n    ')}`);
}
console.log(rows.join('\n'));
