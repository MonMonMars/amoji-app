/**
 * Bake J-214 emotion-express vocal bursts through the same Edge TTS worker the
 * app uses (same voices as public/voice-clips/{locale}/{gender} and waiting/).
 *
 * Kinds written: chuckle, gasp, aww, sigh, think
 * Output: public/voice-clips/{locale}/{gender}/{kind}.mp3
 *
 * Existing smile.mp3 / laugh.mp3 / giggle.mp3 / wow.mp3 / oh.mp3 / ha.mp3 /
 * um.mp3 stay the recorded or previously baked takes. `think.mp3` is refreshed
 * here from the espeak "let me think" sentence to a short nonverbal thinking
 * sound so it belongs to emotion express, not loading filler.
 *
 * Run from apps/web: node scripts/generate-emotion-express-clips.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROXY = 'https://amoji-voice.monmonmars.workers.dev';

const VOICES = {
  yue: { female: ['zh-HK-HiuMaanNeural', 'zh-HK'], male: ['zh-HK-WanLungNeural', 'zh-HK'] },
  zh: { female: ['zh-CN-XiaoxiaoNeural', 'zh-CN'], male: ['zh-CN-YunjianNeural', 'zh-CN'] },
  ja: { female: ['ja-JP-NanamiNeural', 'ja-JP'], male: ['ja-JP-KeitaNeural', 'ja-JP'] },
  en: { female: ['en-US-JennyNeural', 'en-US'], male: ['en-US-GuyNeural', 'en-US'] },
};

/** Short, nonverbal expressions. Keep them natural and language-appropriate. */
const LINES = {
  chuckle: { yue: '呵呵', zh: '呵呵', ja: 'ふふっ', en: 'heh heh' },
  gasp: { yue: '啊！', zh: '啊！', ja: 'あっ！', en: 'ah!' },
  aww: { yue: '哎呀…', zh: '哎呀…', ja: 'あら…', en: 'aww...' },
  sigh: { yue: '唉…', zh: '唉…', ja: 'はあ…', en: 'haa...' },
  think: { yue: '嗯…', zh: '嗯…', ja: 'うーん…', en: 'hmm...' },
};

const KINDS = Object.keys(LINES);

// Keep existing human takes (see ATTRIBUTION.md); only generate missing files.
const PRESERVE = new Set(['en/male/sigh', 'ja/female/sigh']);

function escapeXml(s) {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

async function bake(text, voice, ssmlLang, dest) {
  const ssml =
    `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${ssmlLang}'>` +
    `<voice name='${voice}'><prosody pitch='+0.0%' rate='-4.0%' volume='+0.0dB'>${escapeXml(text)}</prosody></voice></speak>`;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const res = await fetch(PROXY, {
        method: 'POST',
        headers: { 'Content-Type': 'application/ssml+xml' },
        body: ssml,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 800) throw new Error(`tiny mp3 ${buf.length}`);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, buf);
      return buf.length;
    } catch (err) {
      if (attempt === 4) throw err;
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }
}

const jobs = [];
for (const locale of ['yue', 'zh', 'ja', 'en']) {
  for (const gender of ['female', 'male']) {
    const [voice, ssmlLang] = VOICES[locale][gender];
    for (const kind of KINDS) {
      const label = `${locale}/${gender}/${kind}`;
      if (PRESERVE.has(label)) continue;
      const dest = path.join(ROOT, 'public/voice-clips', locale, gender, `${kind}.mp3`);
      jobs.push({ text: LINES[kind][locale], voice, ssmlLang, dest, label });
    }
  }
}

console.log(`jobs ${jobs.length}`);
let done = 0;
const failed = [];
async function worker() {
  for (;;) {
    const job = jobs.shift();
    if (!job) return;
    try {
      const bytes = await bake(job.text, job.voice, job.ssmlLang, job.dest);
      done += 1;
      console.log(`[${done}] ${job.label} ${bytes}b`);
    } catch (err) {
      failed.push({ label: job.label, error: String(err) });
      console.error(`FAIL ${job.label}: ${err}`);
    }
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
if (failed.length) {
  console.error(`failed ${failed.length}`);
  process.exit(1);
}
console.log(`done ${done}`);
