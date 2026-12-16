// J-123: which rig nodes are eye-ish but authored HIDDEN (zero / tiny scale),
// and which rigs would be resurrected to scale 1 + visible by
// captureEyeRestScales()/stabilizeEyeMaterials()?
import fs from 'node:fs';
import path from 'node:path';

const EYE_RE = /iris|pupil|瞳|eyewhite|eye_white|eye-white|白目|sclera|highlight|catchlight|ハイライト|eyeextra|eye_extra|eyeline|eyelash|まつ|まぶた|eye/i;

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
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.vrm')) continue;
  const g = parseGLB(path.join(dir, f));
  const nodes = g.nodes || [];
  const meshes = g.meshes || [];
  const mats = g.materials || [];
  const hits = [];
  nodes.forEach((n) => {
    if (n.mesh == null) return;
    const mesh = meshes[n.mesh];
    if (!mesh) return;
    const matNames = mesh.primitives.map((pr) => (pr.material != null ? (mats[pr.material]?.name || '') : '')).join('|');
    const label = `${n.name || ''} ${mesh.name || ''} ${matNames}`;
    if (!EYE_RE.test(label)) return;
    const s = n.scale || [1, 1, 1];
    const max = Math.max(Math.abs(s[0]), Math.abs(s[1]), Math.abs(s[2]));
    if (max < 0.05) hits.push(`HIDDEN scale=${s.map((v) => +v.toFixed(3)).join(',')} "${label.slice(0, 70)}"`);
    else if (Math.abs(max - 1) > 0.15) hits.push(`offscale=${s.map((v) => +v.toFixed(2)).join(',')} "${label.slice(0, 70)}"`);
  });
  if (hits.length) console.log(`== ${f}\n   ${hits.join('\n   ')}`);
}
console.log('done');
