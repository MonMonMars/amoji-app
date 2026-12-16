import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.vrma')) continue;
  const p = path.join(dir, f);
  try {
    const b = fs.readFileSync(p);
    const magic = b.readUInt32LE(0);
    if (magic !== 0x46546c67) { console.log(f, '| not a GLB, magic', magic.toString(16)); continue; }
    let off = 12, g = null;
    while (off + 8 <= b.length) {
      const l = b.readUInt32LE(off), t = b.readUInt32LE(off + 4);
      if (t === 0x4e4f534a) g = JSON.parse(b.subarray(off + 8, off + 8 + l).toString());
      off += 8 + l;
      if (l === 0) break;
    }
    if (!g) { console.log(f, '| no JSON chunk'); continue; }
    const anims = g.animations || [];
    const nodes = g.nodes || [];
    let weightTracks = [];
    for (let ai = 0; ai < anims.length; ai++) {
      for (const c of anims[ai].channels || []) {
        if (c.target && c.target.path === 'weights') {
          const n = nodes[c.target.node];
          weightTracks.push(`anim${ai}:${(n && n.name) || 'node' + c.target.node}`);
        }
      }
    }
    const paths = new Set();
    for (const c of (anims[0] && anims[0].channels) || []) paths.add(c.target.path);
    console.log(`${f} | anims=${anims.length} | paths=${[...paths].join('/')} | morphTracks=${weightTracks.length}${weightTracks.length ? ' -> ' + weightTracks.slice(0, 6).join(',') : ''}`);
  } catch (e) {
    console.log(f, '| ERROR', e.message);
  }
}
