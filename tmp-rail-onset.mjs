// Throwaway measurement: per-10ms RMS onset for every right-rail poke take.
// Decodes each MP3 with ffmpeg to mono s16le @48k and reports the first window
// whose RMS crosses -35/-30/-25 dBFS.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const DIR = 'apps/web/public/voice-clips/cma-reaction';
const files = [
  ['2 female', 'CMA00480_universal_female_oh.mp3'],
  ['2 male', 'CMA00560_universal_male_oh.mp3'],
  ['6 female', 'CMA00496_universal_female_huh.mp3'],
  ['6 male', 'CMA00498_universal_male_huh.mp3'],
  ['7 female', 'CMA00483_universal_female_gasp.mp3'],
  ['8 female', 'CMA00557_universal_female_ah.mp3'],
  ['9 female', 'CMA00624_universal_female_grunt.mp3'],
  ['10 male', 'CMA00645_universal_male_argh.mp3'],
  ['11 male', 'CMA00561_universal_male_ow.mp3'],
];

const WIN = 0.01;
const SR = 48000;

function db(amp) {
  return 20 * Math.log10(Math.max(amp, 1e-9));
}

for (const [label, file] of files) {
  const pcm = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', `${DIR}/${file}`, '-ac', '1', '-ar', String(SR), '-f', 's16le', '-'],
    { maxBuffer: 64 * 1024 * 1024 },
  );
  const samples = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.byteLength / 2));
  const total = samples.length / SR;
  const windowLen = Math.round(WIN * SR);
  const onsets = { '-35': null, '-30': null, '-25': null };
  let peak = 0;
  let firstAudible = null;
  for (let start = 0; start + windowLen <= samples.length; start += windowLen) {
    let sum = 0;
    for (let i = 0; i < windowLen; i++) {
      const v = samples[start + i] / 32768;
      sum += v * v;
      if (Math.abs(v) > peak) peak = Math.abs(v);
    }
    const wdb = db(Math.sqrt(sum / windowLen));
    const t = start / SR;
    for (const th of ['-35', '-30', '-25']) {
      if (onsets[th] == null && wdb > Number(th)) onsets[th] = t;
    }
    if (firstAudible == null && wdb > -50) firstAudible = t;
  }
  console.log(
    `${label.padEnd(10)} ${file.padEnd(38)} dur=${total.toFixed(3)}s ` +
      `onset(-35)=${onsets['-35']?.toFixed(3) ?? 'n/a'} ` +
      `(-30)=${onsets['-30']?.toFixed(3) ?? 'n/a'} ` +
      `(-25)=${onsets['-25']?.toFixed(3) ?? 'n/a'} ` +
      `first>-50=${firstAudible?.toFixed(3) ?? 'n/a'} peak=${db(peak).toFixed(1)}dB`,
  );
}
const size = readFileSync(`${DIR}/CMA00480_universal_female_oh.mp3`).length;
console.log(`chip2 female bytes=${size}`);
