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
  assert.equal(seen.length, 1);
  // Cantonese has no Whisper model; the hint must be Chinese, not "yue".
  assert.equal(seen[0].input.language, 'zh');
  assert.equal(typeof seen[0].input.audio, 'string');
  assert.ok(seen[0].input.audio.length > 0);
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
