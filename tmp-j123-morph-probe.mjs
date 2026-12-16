// J-123 probe 2: how far does each eye morph move the lids compared to a full
// blink on a VRM rig? Reads morph-target deltas from the GLB.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const f = process.argv[2];
const MESH = Number(process.argv[3] ?? 114);
const buf = readFileSync(f);
if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not glb');
let off = 12, gltf = null, bin = null;
while (off < buf.length) {
  const len = buf.readUInt32LE(off);
  const type = buf.readUInt32LE(off + 4);
  const data = buf.subarray(off + 8, off + 8 + len);
  if (type === 0x4e4f534a) gltf = JSON.parse(data.toString('utf8'));
  if (type === 0x004e4942) bin = data;
  off += 8 + len;
}

function accessor(i) {
  const a = gltf.accessors[i];
  if (!a) return null;
  const bv = gltf.bufferViews[a.bufferView];
  const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  const bytes = { 5126: 4, 5123: 2, 5121: 1, 5125: 4, 5122: 2, 5120: 1 }[a.componentType];
  const base = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const stride = bv.byteStride ?? comps * bytes;
  const out = new Float32Array(a.count * comps);
  for (let k = 0; k < a.count; k++) {
    const p = base + k * stride;
    for (let c = 0; c < comps; c++) {
      const o = p + c * bytes;
      if (a.componentType === 5126) out[k * comps + c] = bin.readFloatLE(o);
      else if (a.componentType === 5123) out[k * comps + c] = bin.readUInt16LE(o) / 65535;
      else if (a.componentType === 5121) out[k * comps + c] = bin.readUInt8(o) / 255;
      else if (a.componentType === 5125) out[k * comps + c] = bin.readUInt32LE(o);
      else if (a.componentType === 5122) out[k * comps + c] = bin.readInt16LE(o);
      else out[k * comps + c] = bin.readInt8(o);
    }
  }
  return { arr: out, comps, count: a.count };
}

const node = gltf.nodes[MESH];
const mesh = gltf.meshes[node.mesh];
console.log(`\n=== ${basename(f)} node ${MESH} mesh ${node.mesh} prims ${mesh.primitives.length} ===`);
console.log('mesh targets:', (mesh.extras?.targetNames ?? []).length ? 'mesh.extras' : 'none');

// Pick the primitive carrying the most morph targets that has POSITION.
let prim = null, names = null;
for (const p of mesh.primitives) {
  const n = p.extras?.targetNames ?? mesh.extras?.targetNames ?? [];
  if ((p.targets?.length ?? 0) > 0 && (!prim || n.length > names.length)) { prim = p; names = n; }
}
if (!prim) { console.log('no morph targets'); process.exit(0); }
// The face may live on a later primitive; pick the one where the blink target
// actually resolves to a real accessor.
{
  const blinkName = 'Fcl_EYE_Close';
  const i = names.findIndex((n) => n === blinkName);
  const usable = mesh.primitives.find((p) => p.targets?.[i]?.POSITION !== undefined && gltf.accessors[p.targets[i].POSITION]);
  if (usable) prim = usable;
}
console.log('prim target slots:', prim.targets.length, 'names:', names.length);

const pos = accessor(prim.attributes.POSITION);
const idx = (name) => names.findIndex((n) => n === name);
const delta = (name) => {
  const i = idx(name);
  const ref = prim.targets[i];
  if (i < 0 || !ref || ref.POSITION === undefined) return null;
  const a = accessor(ref.POSITION);
  return a ? a.arr : null;
};

const blink = delta('Fcl_EYE_Close');
if (!blink) { console.log('no Fcl_EYE_Close'); process.exit(0); }
let maxB = 0, bestK = 0;
for (let k = 0; k < pos.count; k++) {
  const d = Math.hypot(blink[k*3], blink[k*3+1], blink[k*3+2]);
  if (d > maxB) { maxB = d; bestK = k; }
}
console.log(`Fcl_EYE_Close max delta ${maxB.toFixed(6)} at vert ${bestK}`);

for (const name of ['Fcl_EYE_Natural','Fcl_EYE_Angry','Fcl_EYE_Fun','Fcl_EYE_Joy','Fcl_EYE_Sorrow','Fcl_EYE_Surprised','Fcl_EYE_Spread','Fcl_ALL_Fun','Fcl_ALL_Joy','Fcl_ALL_Neutral']) {
  const d = delta(name);
  if (!d) { console.log(`  ${name}: absent`); continue; }
  let sum = 0, n = 0, mx = 0;
  for (let k = 0; k < pos.count; k++) {
    const db = Math.hypot(blink[k*3], blink[k*3+1], blink[k*3+2]);
    if (db < maxB * 0.2) continue;
    const dr = Math.hypot(d[k*3], d[k*3+1], d[k*3+2]);
    sum += dr / db; mx = Math.max(mx, dr / db); n++;
  }
  console.log(`  ${name}: lid relax/blink mean ${(sum/n).toFixed(3)} max ${mx.toFixed(3)}`);
}
