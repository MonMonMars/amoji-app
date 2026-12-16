import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
const want = process.argv.slice(3);
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.vrma')) continue;
  if (want.length && !want.includes(f)) continue;
  const b = fs.readFileSync(path.join(dir, f));
  let off = 12, g = null;
  while (off + 8 <= b.length) {
    const l = b.readUInt32LE(off), t = b.readUInt32LE(off + 4);
    if (t === 0x4e4f534a) g = JSON.parse(b.subarray(off + 8, off + 8 + l).toString());
    off += 8 + l;
    if (!l) break;
  }
  const nodes = g.nodes || [];
  const names = new Set();
  for (const c of g.animations[0].channels) {
    const n = nodes[c.target.node];
    names.add(((n && n.name) || 'node' + c.target.node) + ':' + c.target.path);
  }
  const eyed = [...names].filter((s) => /eye|lid|blink|face|brow|jaw|mouth/i.test(s));
  const head = [...names].filter((s) => /head|neck/i.test(s));
  console.log(`\n== ${f}  channels=${names.size}`);
  console.log('   headish:', head.join(', ') || '(none)');
  console.log('   faceish:', eyed.join(', ') || '(none)');
  // list bones whose name contains eye anywhere in the node list (rig-agnostic)
  const allEyeNames = nodes.map((n) => n.name).filter((n) => n && /eye|lid/i.test(n));
  console.log('   rig node names w/ eye|lid:', allEyeNames.slice(0, 10).join(', ') || '(none)');
}
