import fs from 'node:fs';

const buf = fs.readFileSync('tmp-a289.vrm');
const magic = buf.readUInt32LE(0);
const version = buf.readUInt32LE(4);
const total = buf.readUInt32LE(8);
let off = 12;
let json = null;
const chunks = [];
while (off < total) {
  const len = buf.readUInt32LE(off);
  const type = buf.readUInt32LE(off + 4);
  const data = buf.subarray(off + 8, off + 8 + len);
  chunks.push({ len, type: '0x' + type.toString(16) });
  if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8').replace(/\u0000+$/, ''));
  off += 8 + len;
}
console.log('magic', magic.toString(16), 'version', version, 'chunks', chunks.map((c) => c.type));
const g = json;
console.log('generator', g.asset);
console.log('extensions', Object.keys(g.extensions ?? {}), Object.keys(g.extensionsUsed ?? {}));
console.log('\n== materials ==');
(g.materials ?? []).forEach((m, i) => {
  const pbr = m.pbrMetallicRoughness ?? {};
  console.log(
    String(i).padStart(3),
    JSON.stringify(m.name ?? '(unnamed)'),
    '| alphaMode:',
    m.alphaMode ?? 'OPAQUE',
    '| baseColor:',
    JSON.stringify(pbr.baseColorFactor ?? null),
    '| tex:',
    pbr.baseColorTexture ? 'yes' : 'no',
    '| mtoon:',
    m.extensions?.VRMC_materials_mtoon ? JSON.stringify(Object.keys(m.extensions.VRMC_materials_mtoon)) : '-',
  );
});
console.log('\n== meshes ==');
(g.meshes ?? []).forEach((m, i) => {
  console.log(String(i).padStart(3), JSON.stringify(m.name ?? '(unnamed)'), 'prims:', m.primitives.length, 'mats:', m.primitives.map((p) => p.material));
});
console.log('\n== nodes (named) ==');
(g.nodes ?? []).forEach((n, i) => {
  if (n.name) console.log(String(i).padStart(3), JSON.stringify(n.name), n.mesh !== undefined ? `mesh=${n.mesh}` : '');
});
