// Build a tiny, VALID 16-bit mono WAV (a soft sine) so we can probe /stt with
// real audio instead of one garbage byte.
const fs = require('node:fs');

const sr = 16000;
const secs = 1.5;
const n = Math.floor(sr * secs);
const data = Buffer.alloc(n * 2);
for (let i = 0; i < n; i += 1) {
  const t = i / sr;
  const env = Math.min(1, t * 8) * Math.min(1, (secs - t) * 8);
  const v = Math.round(Math.sin(2 * Math.PI * 220 * t) * 8000 * env);
  data.writeInt16LE(v, i * 2);
}

const hdr = Buffer.alloc(44);
hdr.write('RIFF', 0);
hdr.writeUInt32LE(36 + data.length, 4);
hdr.write('WAVE', 8);
hdr.write('fmt ', 12);
hdr.writeUInt32LE(16, 16);
hdr.writeUInt16LE(1, 20);
hdr.writeUInt16LE(1, 22);
hdr.writeUInt32LE(sr, 24);
hdr.writeUInt32LE(sr * 2, 28);
hdr.writeUInt16LE(2, 32);
hdr.writeUInt16LE(16, 34);
hdr.write('data', 36);
hdr.writeUInt32LE(data.length, 40);

const out = Buffer.concat([hdr, data]);
fs.writeFileSync(process.argv[2], out);
console.log('wrote ' + out.length + ' bytes');
