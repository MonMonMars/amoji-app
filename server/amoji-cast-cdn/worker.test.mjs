import test from 'node:test';
import assert from 'node:assert/strict';

import worker, { parseRange, sliceStream } from './worker.js';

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
