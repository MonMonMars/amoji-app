// J-123 probe: how much does each eye expression close the lid, in BLINK units?
// Rest weights come from the shipped pipeline: relaxed=0.2, happy=(mouthSmile),
// blink=0 at rest. Reports the geometric lid travel of each preset morph as a
// fraction of the Blink morph's travel on the same mesh (95th-pct |dy|).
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

function pct95(arr) {
  const s = [...arr].sort((a, b) => a - b);
  if (!s.length) return 0;
  return s[Math.min(s.length - 1, Math.floor(s.length * 0.95))];
}

function lidTravel(g, bin, meshIdx, morphIdx) {
  const mesh = g.meshes[meshIdx];
  let best = 0;
  for (const prim of mesh.primitives) {
    const acc = prim.targets && prim.targets[morphIdx] && prim.targets[morphIdx].POSITION;
    if (acc == null) continue;
    const d = accessorFloats(g, bin, acc);
    const ys = [];
    for (let i = 0; i < d.length; i += 3) if (Math.abs(d[i + 1]) > 1e-4) ys.push(Math.abs(d[i + 1]));
    best = Math.max(best, pct95(ys));
  }
  return best;
}

function targetNames(g, meshIdx) {
  const m = g.meshes[meshIdx];
  const tn = (m.extras && m.extras.targetNames) || (m.primitives[0].extras && m.primitives[0].extras.targetNames);
  return tn || null;
}

function run(p) {
  const { g, bin } = parseGLB(p);
  const name = path.basename(p);
  const x = g.extensions || {};
  const v1 = x.VRMC_vrm;
  const v0 = x.VRM;
  const out = { name, kind: v1 ? 'VRM1' : v0 ? 'VRM0' : '?', presets: {} };
  // expression name -> [{mesh, index (morph idx), weight}]
  const exprs = new Map();
  if (v1) {
    const groups = { ...(v1.expressions && v1.expressions.preset), ...(v1.expressions && v1.expressions.custom) };
    for (const [k, e] of Object.entries(groups || {})) {
      const binds = (e && e.morphTargetBinds) || [];
      if (binds.length) exprs.set(k, binds.map((b) => ({ mesh: b.node != null ? nodeMesh(g, b.node) : -1, index: b.index, weight: b.weight ?? 1 })));
    }
  } else if (v0) {
    const groups = (v0.blendShapeMaster && v0.blendShapeMaster.blendShapeGroups) || [];
    for (const gr of groups) {
      const nm = (gr.presetName && gr.presetName !== 'unknown') ? gr.presetName : (gr.name || '?');
      const binds = (gr.binds || []).map((b) => ({ mesh: b.mesh, index: b.index, weight: (b.weight ?? 100) / 100 }));
      if (binds.length) exprs.set(nm, binds);
    }
  }
  // find "blink" expression and its travel
  const find = (re) => [...exprs.keys()].find((k) => re.test(k));
  const blinkKey = find(/^(blink|Blink)$/);
  let base = 0;
  if (blinkKey) {
    for (const b of exprs.get(blinkKey)) {
      if (b.mesh < 0) continue;
      base = Math.max(base, lidTravel(g, bin, b.mesh, b.index) * b.weight);
    }
  }
  // If Blink_L/R only
  if (!base) {
    for (const k of exprs.keys()) if (/^blink/i.test(k)) for (const b of exprs.get(k)) if (b.mesh >= 0) base = Math.max(base, lidTravel(g, bin, b.mesh, b.index) * b.weight);
  }
  out.baseLid = base;
  const interesting = ['happy', 'joy', 'fun', 'relaxed', 'sad', 'sorrow', 'angry', 'surprised', 'surprise', 'neutral', 'extra'];
  for (const k of exprs.keys()) {
    if (!interesting.some((i) => i === k.toLowerCase())) continue;
    let travel = 0;
    const parts = [];
    for (const b of exprs.get(k)) {
      if (b.mesh < 0) continue;
      const t = lidTravel(g, bin, b.mesh, b.index) * b.weight;
      travel = Math.max(travel, t);
      const tn = targetNames(g, b.mesh);
      parts.push((tn ? tn[b.index] : `#${b.index}`) + (b.weight !== 1 ? `@${b.weight}` : ''));
    }
    out.presets[k] = { ratio: base ? +(travel / base).toFixed(3) : 0, targets: parts.slice(0, 3) };
  }
  return out;
}

function nodeMesh(g, nodeIdx) {
  const n = g.nodes[nodeIdx];
  return n && n.mesh != null ? n.mesh : -1;
}

const dir = process.argv[2];
const want = process.argv.slice(3);
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.vrm')) continue;
  if (want.length && !want.includes(f)) continue;
  try {
    const r = run(path.join(dir, f));
    const p = r.presets;
    const fmt = (k) => (p[k] ? `${k}=${p[k].ratio}${p[k].targets.length ? '[' + p[k].targets[0] + ']' : ''}` : '');
    const restDroop = (p.relaxed ? 0.2 * p.relaxed.ratio : 0) + (p.fun ? 0.2 * p.fun.ratio : 0);
    console.log(`${r.kind} ${r.name} baseLid=${r.baseLid.toFixed(4)} | ${[fmt('happy'), fmt('joy'), fmt('fun'), fmt('relaxed'), fmt('sad'), fmt('sorrow'), fmt('surprised'), fmt('extra')].filter(Boolean).join(' ')} | restDroop(relaxed=0.2)=${(restDroop * 100).toFixed(1)}%`);
  } catch (e) {
    console.log(f, 'ERR', e.message);
  }
}
