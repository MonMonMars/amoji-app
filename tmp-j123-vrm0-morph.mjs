// J-123 probe 4: VRM0 (or any) — find the face mesh and print lid deltas for
// each authored morph target vs Blink.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const f = process.argv[2];
const buf = readFileSync(f);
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
      if (a.componentType === 5126) out[k*comps+c] = bin.readFloatLE(o);
      else if (a.componentType === 5123) out[k*comps+c] = bin.readUInt16LE(o)/65535;
      else if (a.componentType === 5121) out[k*comps+c] = bin.readUInt8(o)/255;
      else if (a.componentType === 5125) out[k*comps+c] = bin.readUInt32LE(o);
      else if (a.componentType === 5122) out[k*comps+c] = bin.readInt16LE(o);
      else out[k*comps+c] = bin.readInt8(o);
    }
  }
  return out;
}
console.log('\n=== ' + basename(f) + ' ===');
for (let mi = 0; mi < gltf.meshes.length; mi++) {
  const mesh = gltf.meshes[mi];
  for (const p of mesh.primitives) {
    const names = p.extras?.targetNames ?? mesh.extras?.targetNames;
    if (!names || !p.targets) continue;
    const bi = names.findIndex((n) => /Fcl_EYE_Close$/i.test(n));
    if (bi < 0) continue;
    const posAcc = p.attributes.POSITION;
    const pos = accessor(posAcc);
    const posInfo = gltf.accessors[posAcc];
    const blinkRef = p.targets[bi];
    if (!blinkRef?.POSITION) continue;
    const blink = accessor(blinkRef.POSITION);
    let maxB = 0, bestK = 0;
    for (let k = 0; k < posInfo.count; k++) {
      const d = Math.hypot(blink[k*3], blink[k*3+1], blink[k*3+2]);
      if (d > maxB) { maxB = d; bestK = k; }
    }
    console.log(`mesh ${mi} prim verts ${posInfo.count} names ${names.length} blink target ${bi}=${names[bi]} maxDelta ${maxB.toFixed(5)}`);
    console.log('  verts', names.length, 'targets:', names.map((n,i)=>`${i}:${n}`).join(' '));
    for (let ti = 0; ti < names.length; ti++) {
      const ref = p.targets[ti];
      if (!ref?.POSITION || ti === bi) continue;
      const d = accessor(ref.POSITION);
      if (!d) continue;
      let sum = 0, n = 0, mx = 0;
      for (let k = 0; k < posInfo.count; k++) {
        const db = Math.hypot(blink[k*3], blink[k*3+1], blink[k*3+2]);
        if (db < maxB * 0.2) continue;
        const dr = Math.hypot(d[k*3], d[k*3+1], d[k*3+2]);
        sum += dr/db; mx = Math.max(mx, dr/db); n++;
      }
      console.log(`  ${names[ti]}: mean ${(sum/n).toFixed(3)} max ${mx.toFixed(3)}`);
    }
    break;
  }
}
