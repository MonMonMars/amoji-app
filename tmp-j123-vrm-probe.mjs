// J-123 probe: dump VRM expression presets + morph-target names from a .vrm
// (GLB container). Read-only; used to prove what `relaxed` drives per rig.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const files = process.argv.slice(2);

function parseGlb(buf) {
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not glb');
  let off = 12;
  let json = null;
  while (off < buf.length) {
    const len = buf.readUInt32LE(off);
    const type = buf.readUInt32LE(off + 4);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8'));
    off += 8 + len + ((4 - (len % 4)) % 4 ? 0 : 0);
    // GLB chunks are already 4-byte aligned; len includes padding per spec.
  }
  return json;
}

for (const f of files) {
  const gltf = parseGlb(readFileSync(f));
  const exts = gltf.extensions || {};
  const vrm1 = exts.VRMC_vrm;
  const vrm0 = exts.VRM;
  console.log('\n=== ' + basename(f) + ' ===');
  console.log('spec:', vrm1 ? 'VRM1' : vrm0 ? 'VRM0' : 'none',
    '| generator:', gltf.asset?.generator || '?');

  const targets = [];
  for (const mesh of gltf.meshes || []) {
    const names = mesh.extras?.targetNames;
    if (names?.length) targets.push(...names);
  }
  const eyelike = [...new Set(targets.filter((n) => /eye|blink|lid|close|relax|wink/i.test(n)))];
  console.log('morph targets (eye-ish):', eyelike.join(', ') || '(none)');

  if (vrm1) {
    const expr = vrm1.expressions || {};
    for (const [kind, group] of [['preset', expr.preset], ['custom', expr.custom]]) {
      for (const [name, def] of Object.entries(group || {})) {
        const binds = (def.morphTargetBinds || []).map((b) => `${b.node}:${b.index}@${b.weight}`);
        const tex = (def.textureTransformBinds || []).length;
        console.log(`  ${kind}.${name}: morphs=[${binds.join(' ')}] tex=${tex}`);
      }
    }
  }
  if (vrm0) {
    const groups = vrm0.blendShapeMaster?.blendShapeGroups || [];
    for (const g of groups) {
      const binds = (g.binds || []).map((b) => `${b.mesh}:${b.index}@${b.weight}`);
      console.log(`  vrm0.${g.name} (${g.presetName || 'custom'}): [${binds.join(' ')}]`);
    }
  }
}
