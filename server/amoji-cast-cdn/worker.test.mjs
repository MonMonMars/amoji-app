import test from 'node:test';
import assert from 'node:assert/strict';

import worker, {
  handleLlm, LLM_HEALTH_PATH, LLM_PATH, LLM_UPSTREAMS, parseRange, sliceStream,
} from './worker.js';

const GLB = new Uint8Array(1000);
GLB.set([0x67, 0x6c, 0x54, 0x46]); // "glTF"
for (let i = 4; i < GLB.length; i += 1) GLB[i] = i % 256;
const ETAG = '"0123456789abcdef0123456789abcdef"';

function makeEnv({ bytes = GLB, status = 200, declareLength = false, etag = ETAG } = {}) {
  return {
    ASSETS: {
      async fetch(request) {
        const url = new URL(request.url);
        if (url.pathname.includes('missing')) {
          return new Response(null, { status: 404, headers: { etag: '"404"' } });
        }
        const headers = { etag, 'content-type': 'model/gltf-binary' };
        if (declareLength) headers['content-length'] = String(bytes.byteLength);
        return new Response(status === 200 ? bytes : null, { status, headers });
      },
    },
  };
}

const call = (path, init = {}, env = makeEnv()) =>
  worker.fetch(new Request(`https://cdn.test${path}`, init), env);

async function bodyBytes(response) {
  return new Uint8Array(await response.arrayBuffer());
}

test('parseRange: RFC 9110 single ranges', () => {
  assert.deepEqual(parseRange('bytes=0-15', 1000), { start: 0, end: 15 });
  assert.deepEqual(parseRange('bytes=500-', 1000), { start: 500, end: 999 });
  assert.deepEqual(parseRange('bytes=-16', 1000), { start: 984, end: 999 });
  assert.deepEqual(parseRange('bytes=-5000', 1000), { start: 0, end: 999 });
  assert.deepEqual(parseRange('bytes=900-9999', 1000), { start: 900, end: 999 });
  assert.equal(parseRange('bytes=1000-', 1000), 'unsatisfiable');
  assert.equal(parseRange('bytes=500-400', 1000), null);
  assert.equal(parseRange('bytes=0-1,4-5', 1000), null);
  assert.equal(parseRange('items=0-1', 1000), null);
  assert.equal(parseRange('bytes=-0', 1000), 'unsatisfiable');
});

test('sliceStream cuts to the requested window', async () => {
  const stream = new Blob([GLB]).stream();
  const sliced = new Uint8Array(await new Response(sliceStream(stream, 100, 115)).arrayBuffer());
  assert.equal(sliced.byteLength, 16);
  assert.deepEqual([...sliced], [...GLB.slice(100, 116)]);
});

test('HEAD advertises a real length and byte ranges', async () => {
  const res = await call('/vrm/head.vrm', { method: 'HEAD' });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-length'), '1000');
  assert.equal(res.headers.get('accept-ranges'), 'bytes');
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  assert.match(res.headers.get('access-control-expose-headers'), /Content-Range/);
  assert.match(res.headers.get('access-control-expose-headers'), /Accept-Ranges/);
  assert.equal((await bodyBytes(res)).byteLength, 0);
});

test('Range: bytes=0-15 returns 206, 16 bytes, glTF prefix', async () => {
  const res = await call('/vrm/first.vrm', { headers: { Range: 'bytes=0-15' } });
  assert.equal(res.status, 206);
  assert.equal(res.headers.get('content-range'), 'bytes 0-15/1000');
  assert.equal(res.headers.get('content-length'), '16');
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  assert.deepEqual([...(await bodyBytes(res))], [...GLB.slice(0, 16)]);
  assert.equal(new TextDecoder().decode(GLB.slice(0, 4)), 'glTF');
});

test('mid-file range returns the right content-range and bytes', async () => {
  const res = await call('/vrm/mid.vrm', { headers: { Range: 'bytes=500-509' } });
  assert.equal(res.status, 206);
  assert.equal(res.headers.get('content-range'), 'bytes 500-509/1000');
  assert.deepEqual([...(await bodyBytes(res))], [...GLB.slice(500, 510)]);
});

test('suffix and open-ended ranges', async () => {
  const suffix = await call('/vrm/suffix.vrm', { headers: { Range: 'bytes=-16' } });
  assert.equal(suffix.status, 206);
  assert.equal(suffix.headers.get('content-range'), 'bytes 984-999/1000');
  assert.deepEqual([...(await bodyBytes(suffix))], [...GLB.slice(984)]);

  const open = await call('/vrm/open.vrm', { headers: { Range: 'bytes=990-' } });
  assert.equal(open.status, 206);
  assert.equal(open.headers.get('content-range'), 'bytes 990-999/1000');
  assert.deepEqual([...(await bodyBytes(open))], [...GLB.slice(990)]);
});

test('unsatisfiable range returns 416 with bytes */total', async () => {
  const res = await call('/vrm/over.vrm', { headers: { Range: 'bytes=5000-' } });
  assert.equal(res.status, 416);
  assert.equal(res.headers.get('content-range'), 'bytes */1000');
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
});

test('multi-range falls back to a full 200', async () => {
  const res = await call('/vrm/multi.vrm', { headers: { Range: 'bytes=0-1,4-5' } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-length'), '1000');
});

test('plain GET is 200 and byte length equals content-length', async () => {
  const res = await call('/vrm/full.vrm');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-length'), '1000');
  const bytes = await bodyBytes(res);
  assert.equal(bytes.byteLength, 1000);
  assert.equal(new TextDecoder().decode(bytes.slice(0, 4)), 'glTF');
});

test('declared-length streaming path also serves 200 and 206', async () => {
  const env = makeEnv({ declareLength: true });
  const full = await call('/vrm/stream-full.vrm', {}, env);
  assert.equal(full.status, 200);
  assert.equal(full.headers.get('content-length'), '1000');
  assert.equal((await bodyBytes(full)).byteLength, 1000);

  const part = await call('/vrm/stream-part.vrm', { headers: { Range: 'bytes=10-25' } }, env);
  assert.equal(part.status, 206);
  assert.equal(part.headers.get('content-range'), 'bytes 10-25/1000');
  assert.deepEqual([...(await bodyBytes(part))], [...GLB.slice(10, 26)]);
});

test('If-Range with a stale validator falls back to the full body', async () => {
  const res = await call('/vrm/ifrange.vrm', {
    headers: { Range: 'bytes=0-15', 'If-Range': '"stale-etag"' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-length'), '1000');
});

test('If-Range with the current validator still serves 206', async () => {
  const res = await call('/vrm/ifrange-ok.vrm', {
    headers: { Range: 'bytes=0-15', 'If-Range': ETAG },
  });
  assert.equal(res.status, 206);
  assert.equal(res.headers.get('content-range'), 'bytes 0-15/1000');
});

test('OPTIONS preflight is 204 with CORS headers', async () => {
  const res = await call('/vrm/x.vrm', {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://monmonmars.github.io',
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'range',
    },
  });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  assert.equal(res.headers.get('access-control-allow-methods'), 'GET, HEAD, OPTIONS');
  assert.match(res.headers.get('access-control-expose-headers'), /Content-Range/);
});

test('missing asset keeps 404 and CORS', async () => {
  const res = await call('/vrm/missing.vrm');
  assert.equal(res.status, 404);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
});

test('non-GET/HEAD method is 405 with an allow header', async () => {
  const res = await call('/vrm/x.vrm', { method: 'PUT' });
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'GET, HEAD, OPTIONS');
});

// ---------------------------------------------------------------------------
// /llm/chat/completions — keyless proxy
// ---------------------------------------------------------------------------
const enc = new TextEncoder();
const delta = (text) => `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`;

function sseBody(...texts) {
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const t of texts) controller.enqueue(enc.encode(delta(t)));
        controller.enqueue(enc.encode('data: [DONE]\n\n'));
        controller.close();
      },
    }),
    { status: 200, headers: { 'content-type': 'text/event-stream' } },
  );
}

function llmRequest(body, headers = {}) {
  return new Request(`https://cdn.test${LLM_PATH}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body ?? {
      model: 'ignored',
      messages: [{ role: 'user', content: 'hi' }],
      max_tokens: 64,
      stream: true,
    }),
  });
}

async function withFetch(stub, fn) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), body: String(init?.body ?? ''), headers: init?.headers ?? {} });
    return stub(String(url), init, calls.length - 1);
  };
  try {
    return { result: await fn(), calls };
  } finally {
    globalThis.fetch = original;
  }
}

test('llm proxy: streams the upstream SSE body through without buffering', async () => {
  const upstreams = [{ id: 'probe-stream-a', url: 'https://u1.test/chat', model: 'm-one' }];
  const { result, calls } = await withFetch(
    () => sseBody('第一句', '第二句'),
    () => handleLlm(llmRequest(), { upstreams, firstByteMs: 500 }),
  );
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('access-control-allow-origin'), '*');
  assert.equal(result.headers.get('x-amoji-upstream'), 'probe-stream-a');
  assert.equal(result.headers.get('x-amoji-attempts'), '1');
  const text = await result.text();
  assert.match(text, /第一句/);
  assert.match(text, /第二句/);
  // the upstream request is keyless and overrides the client model
  assert.equal(calls.length, 1);
  assert.equal(JSON.parse(calls[0].body).model, 'm-one');
  assert.equal(Object.keys(calls[0].headers).map((h) => h.toLowerCase()).includes('authorization'), false);
});

test('llm proxy: a forced 429 on the first upstream rotates to the next', async () => {
  const upstreams = [
    { id: 'probe-429-first', url: 'https://u1.test/chat', model: 'm-one' },
    { id: 'probe-429-second', url: 'https://u2.test/chat', model: 'm-two' },
  ];
  const { result, calls } = await withFetch(
    () => sseBody('第二條路答到'),
    () => handleLlm(
      llmRequest(undefined, { 'x-amoji-probe-fail-first': '429' }),
      { upstreams, firstByteMs: 500 },
    ),
  );
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('x-amoji-upstream'), 'probe-429-second');
  assert.equal(result.headers.get('x-amoji-attempts'), '2');
  assert.match(await result.text(), /第二條路答到/);
  // the forced-failure upstream was never fetched
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /u2\.test/);
});

test('llm proxy: a real upstream 429 also rotates', async () => {
  const upstreams = [
    { id: 'probe-real-429-a', url: 'https://u1.test/chat', model: 'm-one' },
    { id: 'probe-real-429-b', url: 'https://u2.test/chat', model: 'm-two' },
  ];
  const { result, calls } = await withFetch(
    (url) => (url.includes('u1.test')
      ? new Response('{"message":"API rate limit exceeded"}', { status: 429, headers: { 'retry-after': '5' } })
      : sseBody('換咗另一條線')),
    () => handleLlm(llmRequest(), { upstreams, firstByteMs: 500 }),
  );
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('x-amoji-upstream'), 'probe-real-429-b');
  assert.equal(result.headers.get('x-amoji-attempts'), '2');
  assert.equal(calls.length, 2);
  assert.match(await result.text(), /換咗另一條線/);
});

test('llm proxy: a stalled upstream is abandoned and rotation still answers', async () => {
  const upstreams = [
    { id: 'probe-slow-a', url: 'https://slow.test/chat', model: 'm-one' },
    { id: 'probe-slow-b', url: 'https://fast.test/chat', model: 'm-two' },
  ];
  const { result } = await withFetch(
    (url, init) => {
      if (url.includes('slow.test')) {
        return new Promise((_, reject) => {
          init.signal.addEventListener('abort', () => reject(new Error('aborted')));
        });
      }
      return sseBody('慢嘅唔等喇');
    },
    () => handleLlm(llmRequest(), { upstreams, firstByteMs: 25, totalMs: 500 }),
  );
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('x-amoji-upstream'), 'probe-slow-b');
  assert.match(await result.text(), /慢嘅唔等喇/);
});

test('llm proxy: every upstream failing returns a clear non-2xx', async () => {
  const upstreams = [
    { id: 'probe-dead-a', url: 'https://u1.test/chat', model: 'm-one' },
    { id: 'probe-dead-b', url: 'https://u2.test/chat', model: 'm-two' },
  ];
  const { result } = await withFetch(
    (url) => new Response('{"error":"nope"}', { status: url.includes('u1.test') ? 429 : 500 }),
    () => handleLlm(llmRequest(), { upstreams, firstByteMs: 500 }),
  );
  assert.equal(result.status, 502);
  assert.equal(result.headers.get('access-control-allow-origin'), '*');
  const body = await result.json();
  assert.match(body.error, /all free upstreams failed/);
  assert.equal(body.attempts.length, 2);
  assert.deepEqual(body.attempts.map((a) => a.status), [429, 500]);
});

test('llm proxy: a non-streaming 200 is turned into one SSE delta', async () => {
  const upstreams = [{ id: 'probe-json-ok', url: 'https://json.test/chat', model: 'm-one' }];
  const { result } = await withFetch(
    () => new Response(JSON.stringify({ choices: [{ message: { content: '得喇。' } }] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
    () => handleLlm(llmRequest(), { upstreams, firstByteMs: 500 }),
  );
  assert.equal(result.status, 200);
  assert.match(result.headers.get('content-type'), /text\/event-stream/);
  assert.match(await result.text(), /得喇。/);
});

test('llm proxy: preflight, health and bad input stay CORS-clean', async () => {
  const pre = await worker.fetch(new Request(`https://cdn.test${LLM_PATH}`, {
    method: 'OPTIONS',
    headers: { Origin: 'https://monmonmars.github.io', 'Access-Control-Request-Method': 'POST' },
  }), makeEnv());
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('access-control-allow-origin'), '*');
  assert.match(pre.headers.get('access-control-allow-methods'), /POST/);

  const health = await worker.fetch(new Request(`https://cdn.test${LLM_HEALTH_PATH}`), makeEnv());
  assert.equal(health.status, 200);
  assert.equal(health.headers.get('access-control-allow-origin'), '*');
  const body = await health.json();
  assert.equal(body.ok, true);
  assert.ok(body.upstreams.includes('pollinations'));

  const bad = await worker.fetch(new Request(`https://cdn.test${LLM_PATH}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: 'not json',
  }), makeEnv());
  assert.equal(bad.status, 400);
  assert.equal(bad.headers.get('access-control-allow-origin'), '*');

  const empty = await worker.fetch(llmRequest({ messages: [] }), makeEnv());
  assert.equal(empty.status, 400);
});

test('llm proxy: the shipped upstream list is keyless and covers the free hosts', () => {
  const ids = LLM_UPSTREAMS.map((u) => u.id);
  assert.ok(ids.includes('workers-ai-llama'));
  assert.ok(ids.includes('workers-ai-mistral'));
  assert.ok(ids.includes('pollinations'));
  assert.ok(ids.some((id) => id.startsWith('ovh-')));
  assert.ok(ids.some((id) => id.startsWith('llm7-')));
  for (const u of LLM_UPSTREAMS) {
    if (u.kind !== 'ai') assert.equal(new URL(u.url).protocol, 'https:');
    assert.ok(u.model.length > 0);
  }
});

test('llm proxy: Workers AI streams through the OpenAI chunk shape', async () => {
  const upstreams = [{ id: 'probe-workers-ai', kind: 'ai', url: 'workers-ai', model: '@cf/test' }];
  const env = {
    AI: {
      async run() {
        return new ReadableStream({
          start(controller) {
            controller.enqueue(enc.encode('data: {"response":"你好"}\n\n'));
            controller.enqueue(enc.encode('data: {"response":"呀"}\n\n'));
            controller.enqueue(enc.encode('data: [DONE]\n\n'));
            controller.close();
          },
        });
      },
    },
  };
  const result = await handleLlm(llmRequest(), { upstreams, env, firstByteMs: 500 });
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('x-amoji-upstream'), 'probe-workers-ai');
  const text = await result.text();
  assert.match(text, /你好/);
  assert.match(text, /呀/);
  assert.match(text, /"choices"/);
  assert.match(text, /data: \[DONE\]/);
  assert.doesNotMatch(text, /"response"/);
});

test('llm proxy: no AI binding rotates instead of throwing', async () => {
  const upstreams = [
    { id: 'probe-ai-missing', kind: 'ai', url: 'workers-ai', model: '@cf/test' },
    { id: 'probe-ai-fallback', url: 'https://fallback.test/chat', model: 'm-two' },
  ];
  const { result } = await withFetch(
    () => sseBody('備用答到'),
    () => handleLlm(llmRequest(), { upstreams, env: {}, firstByteMs: 500 }),
  );
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('x-amoji-upstream'), 'probe-ai-fallback');
  assert.equal(result.headers.get('x-amoji-attempts'), '2');
  assert.match(await result.text(), /備用答到/);
});
