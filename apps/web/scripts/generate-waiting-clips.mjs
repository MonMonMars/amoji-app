/**
 * Bake J-189 waiting-phase MP3s through the same Edge TTS worker the app uses.
 * Output: public/voice-clips/{locale}/{gender}/wait/{action}-{short|medium|long}-{variant}.mp3
 *
 * Run from apps/web: node scripts/generate-waiting-clips.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PHASE = fs.readFileSync(path.join(ROOT, 'lib/waiting-phase.ts'), 'utf8');
const PROXY = 'https://amoji-voice.monmonmars.workers.dev';

const VOICES = {
  yue: { female: ['zh-HK-HiuMaanNeural', 'zh-HK'], male: ['zh-HK-WanLungNeural', 'zh-HK'] },
  zh: { female: ['zh-CN-XiaoxiaoNeural', 'zh-CN'], male: ['zh-CN-YunjianNeural', 'zh-CN'] },
  ja: { female: ['ja-JP-NanamiNeural', 'ja-JP'], male: ['ja-JP-KeitaNeural', 'ja-JP'] },
  en: { female: ['en-US-JennyNeural', 'en-US'], male: ['en-US-GuyNeural', 'en-US'] },
};

const LENGTH = ['short', 'medium', 'long'];

function escapeXml(s) {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function extractBank(name) {
  const start = PHASE.indexOf(`const ${name}: WaitingBank = {`);
  if (start < 0) throw new Error(`missing ${name}`);
  const end = PHASE.indexOf('\n};', start);
  const body = PHASE.slice(start, end);
  const locales = {};
  for (const locale of ['yue', 'zh', 'ja', 'en']) {
    const locAt = body.indexOf(`  ${locale}: [`);
    if (locAt < 0) throw new Error(`missing ${name}.${locale}`);
    const next = ['yue', 'zh', 'ja', 'en']
      .map((other) => body.indexOf(`  ${other}: [`, locAt + 1))
      .filter((n) => n > locAt);
    const slice = body.slice(locAt, next.length ? Math.min(...next) : body.length);
    const stages = [];
    let depth = 0;
    let buf = '';
    for (const ch of slice) {
      if (ch === '[') {
        depth += 1;
        if (depth === 2) buf = '';
        continue;
      }
      if (ch === ']') {
        if (depth === 2) {
          const lines = [...buf.matchAll(/'((?:\\'|[^'])*)'/g)].map((hit) => hit[1].replace(/\\'/g, "'"));
          if (lines.length) stages.push(lines);
        }
        depth -= 1;
        continue;
      }
      if (depth >= 2) buf += ch;
    }
    if (stages.length !== 3) throw new Error(`${name}.${locale} stages=${stages.length}`);
    locales[locale] = stages;
  }
  return locales;
}

const BANKS = { search: extractBank('SEARCH_BANK'), think: extractBank('THINK_BANK') };

async function bake(text, voice, ssmlLang, dest) {
  const ssml =
    `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${ssmlLang}'>` +
    `<voice name='${voice}'><prosody pitch='+0.0%' rate='+0.0%' volume='+0.0dB'>${escapeXml(text)}</prosody></voice></speak>`;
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
    for (const action of ['search', 'think']) {
      BANKS[action][locale].forEach((variants, stage) => {
        variants.forEach((text, variant) => {
          const dest = path.join(
            ROOT,
            'public/voice-clips',
            locale,
            gender,
            'wait',
            `${action}-${LENGTH[stage]}-${variant}.mp3`,
          );
          jobs.push({ text, voice, ssmlLang, dest });
        });
      });
    }
  }
}

console.log(`jobs ${jobs.length}`);
let done = 0;
let skipped = 0;
const concurrency = 4;
let cursor = 0;

async function worker() {
  while (cursor < jobs.length) {
    const job = jobs[cursor];
    cursor += 1;
    if (fs.existsSync(job.dest) && fs.statSync(job.dest).size > 800) {
      skipped += 1;
      done += 1;
      continue;
    }
    const bytes = await bake(job.text, job.voice, job.ssmlLang, job.dest);
    done += 1;
    if (done % 20 === 0 || done === jobs.length) {
      console.log(`${done}/${jobs.length} last=${path.basename(job.dest)} ${bytes}B skipped=${skipped}`);
    }
  }
}

await Promise.all(Array.from({ length: concurrency }, () => worker()));
console.log(`baked ${done} skipped ${skipped}`);
