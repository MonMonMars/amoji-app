// Route C (/stt) — the phone microphone path that iPhone Safari needs.
//
// Run: node --test server/amoji-proxy/stt.test.mjs
//
// The owner's 2026-12-07 report ("both voice and mic not working in my iphone
// safari, but both working in my PC chrome") is a missing recogniser on iOS:
// Safari has no Web Speech API worth using, so the app records and posts here.
// These tests pin the three answers this route owes the client:
//   200 { text }      — words
//   200 { text: '' }  — it listened and heard nothing (the room says "empty")
//   501               — nothing is configured (the room says "no service")
// Anything else would leave the mic looking alive and doing nothing.

import test from 'node:test';
import assert from 'node:assert/strict';

import worker from './worker.js';

const post = (path, body = 'AAAA', headers = {}) =>
  new Request(`https://amoji-voice.example.workers.dev${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'audio/mp4', ...headers },
    body,
  });

test('POST /stt answers 501 when neither Workers AI nor a key is configured', async () => {
  const res = await worker.fetch(post('/stt'), {});
  assert.equal(res.status, 501);
  const body = await res.json();
  assert.equal(body.error, 'stt-unconfigured');
  assert.match(body.hint, /\[ai\] binding/);
});

test('POST /stt transcribes through Workers AI and echoes the model', async () => {
  const seen = [];
  const env = {
    AI: {
      run: async (model, input) => {
        seen.push({ model, input });
        return { text: '  你好，我係 Pixel  ' };
      },
    },
  };
  const res = await worker.fetch(post('/stt?lang=yue'), env);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { text: '你好，我係 Pixel', model: '@cf/openai/whisper-large-v3-turbo' });
  assert.equal(res.headers.get('X-Amoji-Stt-Model'), '@cf/openai/whisper-large-v3-turbo');
  // J-178: selected 廣東話 asks Whisper `yue`, not Mandarin `zh`.
  assert.equal(res.headers.get('X-Amoji-Stt-Language'), 'yue');
  assert.equal(seen.length, 1);
  assert.equal(seen[0].input.language, 'yue');
  assert.equal(seen[0].input.task, 'transcribe');
  assert.notEqual(seen[0].input.language, 'zh');
  assert.equal(typeof seen[0].input.audio, 'string');
  assert.ok(seen[0].input.audio.length > 0);
});

test('POST /stt?lang=yue asks yue once per model and never falls back to auto/zh/en', async () => {
  // J-180: selected 廣東話 is one request. A rejected `yue` token must not
  // retry auto-detect (that path produced English/Mandarin captions).
  const seen = [];
  const env = {
    AI: {
      run: async (model, input) => {
        seen.push({ model, input });
        throw new Error('unsupported language: yue');
      },
    },
  };
  const res = await worker.fetch(post('/stt?lang=yue'), env);
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error, 'stt-failed');
  assert.equal(seen.length, 2);
  for (const call of seen) {
    assert.equal(call.input.language, 'yue');
    assert.equal(call.input.task, 'transcribe');
    assert.notEqual(call.input.language, 'zh');
    assert.notEqual(call.input.language, 'en');
    assert.equal('prompt' in call.input, false);
    assert.equal('initial_prompt' in call.input, false);
  }
});

test('POST /stt?lang=zh asks zh once and never falls back to auto', async () => {
  const seen = [];
  const env = {
    AI: {
      run: async (model, input) => {
        seen.push({ model, input });
        return { text: '今天天氣' };
      },
    },
  };
  const res = await worker.fetch(post('/stt?lang=zh'), env);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('X-Amoji-Stt-Language'), 'zh');
  assert.equal(seen.length, 1);
  assert.equal(seen[0].input.language, 'zh');
  assert.equal(seen[0].input.task, 'transcribe');
});

test('POST /stt reports silence as 200 with an empty transcript', async () => {
  const env = { AI: { run: async () => ({ text: '   ' }) } };
  const res = await worker.fetch(post('/stt?lang=en'), env);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { error: 'no-speech', text: '' });
});

test('POST /stt retries the smaller model when the first one throws', async () => {
  const models = [];
  const env = {
    AI: {
      run: async (model) => {
        models.push(model);
        if (model === '@cf/openai/whisper-large-v3-turbo') throw new Error('model overloaded');
        return { text: 'hello from the fallback' };
      },
    },
  };
  const res = await worker.fetch(post('/stt'), env);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).text, 'hello from the fallback');
  assert.deepEqual(models, ['@cf/openai/whisper-large-v3-turbo', '@cf/openai/whisper']);
});

test('POST /stt with an unknown language sends no language hint', async () => {
  let input = null;
  const env = { AI: { run: async (_model, i) => { input = i; return { text: 'ok' }; } } };
  await worker.fetch(post('/stt?lang=klingon'), env);
  assert.ok(input);
  assert.equal('language' in input, false);
});

test('POST /stt rejects an empty body before spending a model call', async () => {
  let called = false;
  const env = { AI: { run: async () => { called = true; return { text: 'x' }; } } };
  const res = await worker.fetch(post('/stt', ''), env);
  assert.equal(res.status, 400);
  assert.equal(called, false);
});

test('GET is refused and lists every route', async () => {
  const res = await worker.fetch(new Request('https://amoji-voice.example.workers.dev/stt'), {});
  assert.equal(res.status, 405);
  const text = await res.text();
  assert.match(text, /\/stt/);
  assert.match(text, /\/v1\/audio\/speech/);
});

test('OPTIONS /stt answers the CORS preflight', async () => {
  const res = await worker.fetch(
    new Request('https://amoji-voice.example.workers.dev/stt', { method: 'OPTIONS' }),
    {},
  );
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), '*');
});

/* ------------------------------------------------------------------ *
 * J-145 — the owner's hallucination report, verbatim
 * ------------------------------------------------------------------ */

/**
 * 「Actually it is Llm illusion : 有說話嗎? 字幕志愿者 杨茜茜 感谢观看」
 *
 * Every string below is boilerplate Whisper invents when the clip has no
 * speech in it. A hit must be `no-speech` with empty text — NEVER a line the
 * room will treat as his words. The last two are the owner's own line and the
 * combined shape that used to slip through whole-utterance equality.
 */
const HALLUCINATIONS = [
  '字幕志愿者 杨茜茜',
  '字幕志愿者',
  '中文字幕志愿者 李宗盛',
  '感谢观看',
  '感謝觀看',
  '有說話嗎? 字幕志愿者 杨茜茜 感谢观看',
  '请不吝点赞 订阅 转发 打赏支持明镜与点点栏目',
  '請不吝點贊，訂閱，轉發，打賞支持明鏡與點點欄目。',
  'Please subscribe',
  'Thanks for watching',
  'Thanks for watching, please subscribe.',
  'ご視聴ありがとうございました',
  '字幕by 杨茜茜',
  '字幕制作 李宗盛',
  '下集再見',
];

for (const line of HALLUCINATIONS) {
  test(`POST /stt never returns the hallucination ${JSON.stringify(line)}`, async () => {
    let calls = 0;
    const env = { AI: { run: async () => { calls += 1; return { text: line }; } } };
    const res = await worker.fetch(post('/stt?lang=yue'), env);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { error: 'no-speech', text: '' });
    assert.equal(calls, 1, 'a filtered artifact must not be re-asked of another model');
    assert.equal(res.headers.get('X-Amoji-Stt-Filtered'), '1');
  });
}

test('POST /stt trims a credit tail but keeps the real words', async () => {
  const env = { AI: { run: async () => ({ text: 'hello 字幕志愿者 杨茜茜 感谢观看' }) } };
  const res = await worker.fetch(post('/stt?lang=en'), env);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.text, 'hello');
  assert.equal(res.headers.get('X-Amoji-Stt-Filtered'), null);
});

test('POST /stt keeps a genuine sentence that merely contains 訂閱', async () => {
  const env = { AI: { run: async () => ({ text: '我想睇下訂閱人數' }) } };
  const res = await worker.fetch(post('/stt?lang=yue'), env);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).text, '我想睇下訂閱人數');
});

test('POST /stt sends NO prompt — a prompt is a hallucination trigger', async () => {
  const inputs = [];
  const env = { AI: { run: async (_model, input) => { inputs.push(input); return { text: 'hello' }; } } };
  await worker.fetch(post('/stt?lang=yue'), env);
  assert.ok(inputs.length >= 1);
  for (const input of inputs) {
    assert.equal('prompt' in input, false);
    assert.equal('initial_prompt' in input, false);
  }
});

test('POST /stt skips the model entirely when the client measured silence', async () => {
  let called = false;
  const env = { AI: { run: async () => { called = true; return { text: '感谢观看' }; } } };
  const res = await worker.fetch(
    post('/stt', 'AAAA', { 'X-Amoji-Audio-Peak': '0.0002' }),
    env,
  );
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { error: 'no-speech', text: '' });
  assert.equal(called, false, 'silence must not spend a Whisper call');
  assert.equal(res.headers.get('X-Amoji-Stt-Silent'), '1');
});

test('POST /stt reads the peak out of a silent 16-bit PCM WAV', async () => {
  let called = false;
  const env = { AI: { run: async () => { called = true; return { text: '感谢观看' }; } } };
  const res = await worker.fetch(post('/stt', silentWav(), { 'Content-Type': 'audio/wav' }), env);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { error: 'no-speech', text: '' });
  assert.equal(called, false);
  assert.equal(res.headers.get('X-Amoji-Stt-Silent'), '1');
});

test('POST /stt asks the model for a WAV that actually has samples', async () => {
  let called = false;
  const env = { AI: { run: async () => { called = true; return { text: 'hello' }; } } };
  const res = await worker.fetch(post('/stt', loudWav(), { 'Content-Type': 'audio/wav' }), env);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).text, 'hello');
  assert.equal(called, true);
});

test('POST /stt filters hallucinated text on the OpenAI-key relay too', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ text: '感谢观看' }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
  try {
    const res = await worker.fetch(
      post('/stt?lang=en', 'AAAA', { Authorization: 'Bearer sk-test' }),
      {},
    );
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { error: 'no-speech', text: '' });
    assert.equal(res.headers.get('X-Amoji-Stt-Filtered'), '1');
  } finally {
    globalThis.fetch = realFetch;
  }
});

/** A 16-bit mono PCM WAV of `samples` (default: 400 zeros). */
function wavWith(samples) {
  const dataBytes = samples.length * 2;
  const bytes = new Uint8Array(44 + dataBytes);
  const view = new DataView(bytes.buffer);
  const ascii = (offset, text) => { for (let i = 0; i < text.length; i += 1) bytes[offset + i] = text.charCodeAt(i); };
  ascii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  ascii(8, 'WAVE');
  ascii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, 16000, true);
  view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(36, 'data');
  view.setUint32(40, dataBytes, true);
  samples.forEach((value, i) => view.setInt16(44 + i * 2, value, true));
  return bytes;
}
const silentWav = () => wavWith(new Array(400).fill(0));
const loudWav = () => wavWith(new Array(400).fill(6000));
