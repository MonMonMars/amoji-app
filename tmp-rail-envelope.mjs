import { execFileSync } from 'node:child_process';

const DIR = 'apps/web/public/voice-clips/cma-reaction';
const files = process.argv.slice(2);
const SR = 48000;

function db(amp) {
  return 20 * Math.log10(Math.max(amp, 1e-9));
}

for (const file of files) {
  const pcm = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', `${DIR}/${file}`, '-ac', '1', '-ar', String(SR), '-f', 's16le', '-'],
    { maxBuffer: 64 * 1024 * 1024 },
  );
  const samples = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.byteLength / 2));
  const win = Math.round(0.01 * SR);
  const out = [];
  for (let start = 0, k = 0; start + win <= samples.length && k < 40; start += win, k++) {
    let sum = 0;
    for (let i = 0; i < win; i++) {
      const v = samples[start + i] / 32768;
      sum += v * v;
    }
    out.push(`${(start / SR * 1000).toFixed(0)}ms:${db(Math.sqrt(sum / win)).toFixed(1)}`);
  }
  console.log(`${file}\n  ${out.join(' ')}`);
}
