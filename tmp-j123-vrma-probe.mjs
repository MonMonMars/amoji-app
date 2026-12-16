// J-123 probe 3: which bones does each idle VRMA animate? Look for eye/lid.
import { readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';

const dir = process.argv[2];
const files = readdirSync(dir).filter((n) => n.endsWith('.vrma'));

for (const f of files) {
  const buf = readFileSync(join(dir, f));
  if (buf.readUInt32LE(0) !== 0x46546c67) continue;
  let off = 12, gltf = null;
  while (off < buf.length) {
    const len = buf.readUInt32LE(off);
    const type = buf.readUInt32LE(off + 4);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) gltf = JSON.parse(data.toString('utf8'));
    off += 8 + len;
  }
  const nodes = gltf.nodes ?? [];
  const hit = new Set();
  for (const anim of gltf.animations ?? []) {
    for (const ch of anim.channels ?? []) {
      const n = nodes[ch.target?.node];
      const name = n?.name ?? '?';
      if (/eye|lid|blink|face|jaw|head|neck/i.test(name)) hit.add(name + ':' + ch.target.path);
    }
  }
  if (hit.size) console.log(f, '->', [...hit].sort().join(', '));
}
