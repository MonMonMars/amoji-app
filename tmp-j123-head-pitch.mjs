// J-123: what head/neck angle does the rail-10 idle hold, and is key 0 a
// downward (eyes-look-lowered) pose? Prints Euler degrees of the rotation
// tracks relative to the clip's own bind (identity).
import fs from 'node:fs';

/** quaternion → YXZ euler degrees (pitch=x, yaw=y, roll=z), no deps. */
function toEuler(p, q, r, w) {
  const sinp = 2 * (w * p + q * r);
  const cosp = 1 - 2 * (p * p + q * q);
  const pitch = Math.atan2(sinp, cosp);
  let yaw = Math.asin(Math.max(-1, Math.min(1, 2 * (w * q - r * p))));
  let roll = Math.atan2(2 * (w * r + p * q), 1 - 2 * (q * q + r * r));
  const D = 180 / Math.PI;
  return { pitch: pitch * D, yaw: yaw * D, roll: roll * D };
}

const file = process.argv[2];
const b = fs.readFileSync(file);
let off = 12, g = null, bin = null;
while (off + 8 <= b.length) {
  const l = b.readUInt32LE(off), t = b.readUInt32LE(off + 4);
  const chunk = b.subarray(off + 8, off + 8 + l);
  if (t === 0x4e4f534a) g = JSON.parse(chunk.toString());
  else if (t === 0x004e4942) bin = chunk;
  off += 8 + l;
  if (!l) break;
}
const COMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function acc(idx) {
  const a = g.accessors[idx];
  const bv = g.bufferViews[a.bufferView];
  const n = a.count * COMP[a.type];
  const start = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = bin.readFloatLE(start + i * 4);
  return out;
}
const nodes = g.nodes || [];
const anim = g.animations[0];
const byTarget = new Map();
for (const c of anim.channels) {
  const nm = (nodes[c.target.node] && nodes[c.target.node].name) || '';
  if (!/head|neck/i.test(nm)) continue;
  if (c.target.path !== 'rotation') continue;
  const s = anim.samplers[c.sampler];
  const times = acc(s.input);
  const vals = acc(s.output);
  byTarget.set(nm, { times, vals });
}
for (const [nm, { times, vals }] of byTarget) {
  const samples = [];
  for (let i = 0; i < Math.min(times.length, vals.length / 4); i += Math.max(1, Math.floor(times.length / 6))) {
    const e = toEuler(vals[i * 4], vals[i * 4 + 1], vals[i * 4 + 2], vals[i * 4 + 3]);
    samples.push(`t=${times[i].toFixed(1)} p=${e.pitch.toFixed(1)} y=${e.yaw.toFixed(1)} r=${e.roll.toFixed(1)}`);
  }
  const e0 = toEuler(vals[0], vals[1], vals[2], vals[3]);
  console.log(`${nm} keys=${times.length} duration=${times[times.length - 1].toFixed(2)}s KEY0 p=${e0.pitch.toFixed(2)} y=${e0.yaw.toFixed(2)} r=${e0.roll.toFixed(2)}`);
  console.log('   ' + samples.join(' | '));
}
