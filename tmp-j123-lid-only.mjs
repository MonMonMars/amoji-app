// J-123 probe v2: LID-ONLY travel. Anchors on the vertices the Blink morph
// moves most, then measures how far OTHER morphs move THOSE SAME vertices.
// This separates lid motion from brow/cheek motion in the Fcl_ALL_* morphs.
import fs from 'node:fs';
import path from 'node:path';

function parseGLB(p) {
  const b = fs.readFileSync(p);
  let off = 12, g = null, bin = null;
  while (off + 8 <= b.length) {
    const l = b.readUInt32LE(off), t = b.readUInt32LE(off + 4);
    const chunk = b.subarray(off + 8, off + 8 + l);
    if (t === 0x4e4f534a) g = JSON.parse(chunk.toString());
    else if (t === 0x004e4942) bin = chunk;
    off += 8 + l;
    if (!l) break;
  }
  return { g, bin };
}

const COMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function accessorFloats(g, bin, idx) {
  const a = g.accessors[idx];
  const bv = g.bufferViews[a.bufferView];
  const n = a.count * COMP[a.type];
  const start = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = bin.readFloatLE(start + i * 4);
  return out;
}

function nodeMesh(g, nodeIdx) {
  const n = g.nodes[nodeIdx];
  return n && n.mesh != null ? n.mesh : -1;
}

// returns { ratio, anchorCount, n } for morph `morphIdx` on `meshIdx`, using the
// given anchor vertex set (indices into the morph's vertex arrays).
function blinkAnchors(g, bin, meshIdx, morphIdx) {
  const mesh = g.meshes[meshIdx];
  let best = null;
  for (const prim of mesh.primitives) {
    const acc = prim.targets && prim.targets[morphIdx] && prim.targets[morphIdx].POSITION;
    if (acc == null) continue;
    const d = accessorFloats(g, bin, acc);
    // dominant vertical sign = the lid drop
    let down = 0, up = 0;
    for (let i = 1; i < d.length; i += 3) { if (d[i] < 0) down -= d[i]; else up += d[i]; }
    const sign = down >= up ? -1 : 1;
    let max = 0;
    for (let i = 1; i < d.length; i += 3) max = Math.max(max, d[i] * sign);
    if (!max) continue;
    const anchors = [];
    for (let v = 0; v < d.length / 3; v++) if (d[v * 3 + 1] * sign >= max * 0.5) anchors.push(v);
    if (!best || anchors.length > best.anchors.length) best = { anchors, max, sign, prim };
  }
  return best;
}

function travelOnAnchors(g, bin, prim, morphIdx, anchors, sign) {
  const acc = prim.targets && prim.targets[morphIdx] && prim.targets[morphIdx].POSITION;
  if (acc == null) return null;
  const d = accessorFloats(g, bin, acc);
  let sum = 0;
  for (const v of anchors) sum += d[v * 3 + 1] * sign;
  return sum / Math.max(1, anchors.length);
}

function run(p) {
  const { g, bin } = parseGLB(p);
  const x = g.extensions || {};
  const v1 = x.VRMC_vrm, v0 = x.VRM;
  const exprs = new Map();
  if (v1) {
    const groups = { ...(v1.expressions && v1.expressions.preset), ...(v1.expressions && v1.expressions.custom) };
    for (const [k, e] of Object.entries(groups || {})) {
      const binds = (e && e.morphTargetBinds) || [];
      if (binds.length) exprs.set(k.toLowerCase(), binds.map((b) => ({ mesh: b.node != null ? nodeMesh(g, b.node) : -1, index: b.index, weight: b.weight ?? 1 })));
    }
  } else if (v0) {
    const groups = (v0.blendShapeMaster && v0.blendShapeMaster.blendShapeGroups) || [];
    for (const gr of groups) {
      const nm = (gr.presetName && gr.presetName !== 'unknown') ? gr.presetName : (gr.name || '?');
      const binds = (gr.binds || []).map((b) => ({ mesh: b.mesh, index: b.index, weight: (b.weight ?? 100) / 100 }));
      if (binds.length) exprs.set(nm.toLowerCase(), binds);
    }
  }
  const blink = exprs.get('blink') || exprs.get('blink_l') || null;
  if (!blink) return null;
  const b0 = blink[0];
  const anchorInfo = blinkAnchors(g, bin, b0.mesh, b0.index);
  if (!anchorInfo) return null;
  const { anchors, max, sign, prim } = anchorInfo;
  const out = { file: path.basename(p), kind: v1 ? 'VRM1' : 'VRM0', anchors: anchors.length, blinkTravel: +max.toFixed(4), ratios: {} };
  for (const [k, binds] of exprs) {
    if (['blink', 'blink_l', 'blink_r', 'blinkleft', 'blinkright', 'neutral'].includes(k)) continue;
    let best = 0;
    for (const b of binds) {
      if (b.mesh !== b0.mesh) continue; // same face mesh only
      const t = travelOnAnchors(g, bin, prim, b.index, anchors, sign);
      if (t != null) best = Math.max(best, (t * b.weight) / max);
    }
    if (best) out.ratios[k] = +best.toFixed(3);
  }
  return out;
}

const dir = process.argv[2];
const want = process.argv.slice(3);
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.vrm')) continue;
  if (want.length && !want.includes(f)) continue;
  const r = run(path.join(dir, f));
  if (!r) { console.log(f, 'no blink'); continue; }
  const order = ['joy', 'fun', 'sorrow', 'angry', 'surprised'];
  const parts = order.filter((k) => r.ratios[k] != null).map((k) => `${k}=${r.ratios[k]}`);
  console.log(`${r.kind} ${r.file} anchors=${r.anchors} blink=${r.blinkTravel}m | ${parts.join(' ')} | rest(relaxed .2)=${((r.ratios.fun ?? 0) * 0.2 * 100).toFixed(1)}%`);
}
