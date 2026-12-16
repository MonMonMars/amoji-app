// 16 kHz mono 16-bit PCM WAV, ~2 s, 440 Hz tone at -18 dBFS with a short swell.
const fs = require('fs');
const path = require('path');
const rate = 16000;
const seconds = 2.2;
const n = Math.round(rate * seconds);
const data = Buffer.alloc(n * 2);
for (let i = 0; i < n; i++) {
  const t = i / rate;
  const env = Math.min(1, t / 0.08) * Math.min(1, (seconds - t) / 0.1);
  const s = 0.32 * env * (Math.sin(2 * Math.PI * 440 * t) + 0.35 * Math.sin(2 * Math.PI * 880 * t));
  data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(s * 32767))), i * 2);
}
const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + data.length, 4);
header.write('WAVE', 8);
header.write('fmt ', 12);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(1, 22);
header.writeUInt32LE(rate, 24);
header.writeUInt32LE(rate * 2, 28);
header.writeUInt16LE(2, 32);
header.writeUInt16LE(16, 34);
header.write('data', 36);
header.writeUInt32LE(data.length, 40);
const out = path.join(__dirname, 'fake-mic.wav');
fs.writeFileSync(out, Buffer.concat([header, data]));
console.log(out, fs.statSync(out).size, 'bytes');
