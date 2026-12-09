#!/usr/bin/env node
/**
 * REAL-BROWSER PROOF for the microphone's recorder path — no stubs.
 *
 * WHY THIS FILE EXISTS
 * --------------------
 * 4 500 green unit tests did not catch the owner's iPhone failure, because
 * every one of them stubbed `MediaRecorder`. The owner deserves at least one
 * test that runs the actual browser API:
 *
 *   「I tested in iPhone chrome. If I keep pressing the mic button in the chat
 *    room. It will turn off immediately. But I have a very short period of time
 *    to speak on mic. And mic button and mic turned off again.」
 *
 * Honest scope, stated up front:
 *
 *   PROVES  that this machine's Chromium, with a fake audio device attached,
 *           can take the EXACT sequence the app's `recorder-plain` rung takes —
 *           `getUserMedia({audio: true})` → `new MediaRecorder(stream)` (no
 *           options) → `start(1000)` → `stop()` — and that the recorder really
 *           enters `'recording'` and yields a NON-EMPTY blob. It prints the
 *           full `MediaRecorder.state` timeline, so a machine where `start()`
 *           is accepted but the state never leaves `inactive` (the WebKit
 *           "ghost stream") FAILS here instead of on the owner's phone.
 *
 *   DOES NOT PROVE  the app's own TypeScript runtime in that page (the modules
 *           import React-free browser code, but no bundler is installed here),
 *           nor iOS WebKit behaviour (Apple forces WebKit on every iOS
 *           browser; this is Chromium), nor anything about a real phone's
 *           audio route. Those remain `docs/PHONE_SMOKE.md` rows.
 *
 * USAGE
 *   node scripts/verify-recorder-real.mjs            # auto-detect Chrome
 *   node scripts/verify-recorder-real.mjs --chrome "C:\...\chrome.exe"
 *   node scripts/verify-recorder-real.mjs --seconds 2 --keep
 *
 * Flags: --chrome <path>  --seconds <n>  --keep  --json  --headed
 * Exit code: 0 only when every pass reached `recording` and produced bytes.
 *
 * No dependencies: Chrome DevTools Protocol over Node's built-in WebSocket.
 */

import { spawn, spawnSync } from 'node:child_process';
import { createServer as createHttpServer } from 'node:http';
import { createServer } from 'node:net';
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/* ------------------------------------------------------------------ *
 * tiny CLI
 * ------------------------------------------------------------------ */

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const value = (name) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};

const DURATION_MS = Math.max(800, Number(value('seconds') ?? 2) * 1000);
const KEEP = flag('keep');
const JSON_OUT = flag('json');

const CHROME_CANDIDATES = [
  value('chrome'),
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  `${process.env.LOCALAPPDATA ?? ''}\\Google\\Chrome\\Application\\chrome.exe`,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

function findChrome() {
  for (const candidate of CHROME_CANDIDATES) {
    try {
      if (statSync(candidate).isFile()) return candidate;
    } catch { /* next */ }
  }
  return null;
}

const chromePath = findChrome();
if (!chromePath) {
  console.error('[verify-recorder-real] No Chrome found. Pass --chrome <path> or set CHROME_PATH.');
  process.exit(2);
}

/* ------------------------------------------------------------------ *
 * a WAV for the fake microphone
 * ------------------------------------------------------------------ */

/** 48 kHz, mono, 16-bit PCM: a 440 Hz tone with a slow tremolo (real audio). */
function makeWav(path, seconds = 4) {
  const rate = 48_000;
  const frames = Math.floor(rate * seconds);
  const data = Buffer.alloc(frames * 2);
  for (let i = 0; i < frames; i++) {
    const t = i / rate;
    const envelope = 0.35 + 0.25 * Math.sin(2 * Math.PI * 3 * t);
    const sample = Math.sin(2 * Math.PI * 440 * t) * envelope;
    data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(sample * 32767))), i * 2);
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
  writeFileSync(path, Buffer.concat([header, data]));
}

/* ------------------------------------------------------------------ *
 * the page-side capture (the app's `recorder-plain` rung, then `tuned`)
 * ------------------------------------------------------------------ */

/**
 * Runs INSIDE Chromium. Returns the whole observed timeline so a failure here
 * says which step failed, not just that something did.
 *
 * Parameter names are prefixed `__` so the bundler-free `toString()` below
 * cannot capture anything from this file's scope by accident.
 */
async function pageCapture(__durationMs) {
  const timeline = [];
  const t0 = performance.now();
  const mark = (label, extra) => {
    timeline.push({ t: Math.round(performance.now() - t0), label, ...(extra || {}) });
  };

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function onePass(name, withOptions) {
    const pass = {
      name,
      mime: '',
      reachedRecordingAtMs: null,
      bytes: 0,
      blobType: '',
      stateAtStart: 'missing',
      onstop: false,
      dataEvents: 0,
      track: [],
      stopSettledWithinMs: null,
      error: null,
    };
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const track = stream.getAudioTracks()[0];
      mark(`${name}: getUserMedia resolved`, {
        readyState: track ? track.readyState : 'no-track',
        muted: track ? Boolean(track.muted) : null,
      });
      if (!track) throw new Error('stream carried no audio track');
      pass.track.push({ t: 0, readyState: track.readyState, muted: Boolean(track.muted) });

      let recorder;
      const supported = typeof MediaRecorder.isTypeSupported === 'function';
      const mime = supported
        ? (['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((m) => MediaRecorder.isTypeSupported(m)) || '')
        : '';
      if (withOptions) {
        // The `recorder-tuned` rung: platform mime. If the browser refuses it,
        // that is a real fact worth seeing, not a reason to skip the pass.
        pass.mime = mime;
        try {
          recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        } catch (thrown) {
          mark(`${name}: constructor refused ${mime}`, { error: String(thrown && thrown.name) });
          recorder = new MediaRecorder(stream);
          pass.mime = '';
        }
      } else {
        // The `recorder-plain` rung: NO options object at all.
        recorder = new MediaRecorder(stream);
        pass.mime = recorder.mimeType || '';
      }

      const chunks = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunks.push(event.data);
          pass.dataEvents += 1;
          mark(`${name}: dataavailable`, { bytes: event.data.size });
        }
      };
      recorder.onerror = (event) => {
        mark(`${name}: recordererror`, {
          error: String((event && event.error && event.error.name) || 'MediaRecorderError'),
        });
      };
      const stopped = new Promise((resolve) => {
        recorder.onstop = () => { pass.onstop = true; resolve(true); };
      });

      recorder.start(1000);
      pass.stateAtStart = recorder.state;
      mark(`${name}: start(1000) returned`, { state: recorder.state });

      const startedAt = performance.now();
      // Sample the state the way the app's 200 ms heartbeat does. THIS is the
      // timeline the owner can read.
      while (performance.now() - startedAt < __durationMs) {
        await sleep(100);
        if (recorder.state === 'recording' && pass.reachedRecordingAtMs === null) {
          pass.reachedRecordingAtMs = Math.round(performance.now() - startedAt);
        }
        pass.track.push({
          t: Math.round(performance.now() - t0),
          readyState: track.readyState,
          muted: Boolean(track.muted),
          recorder: recorder.state,
        });
        mark(`${name}: state`, { state: recorder.state, track: track.readyState, muted: Boolean(track.muted) });
      }

      recorder.stop();
      mark(`${name}: stop() returned`, { state: recorder.state });
      // WebKit may accept stop() and never fire onstop. Bound it.
      await Promise.race([stopped, sleep(2000)]);
      pass.stopSettledWithinMs = pass.onstop ? 2000 : null;
      const blob = new Blob(chunks, { type: pass.mime || (chunks[0] && chunks[0].type) || 'audio/mp4' });
      pass.bytes = blob.size;
      pass.blobType = blob.type;
      mark(`${name}: settled`, { bytes: blob.size, onstop: pass.onstop, type: blob.type });
    } catch (thrown) {
      pass.error = `${(thrown && thrown.name) || 'Error'}: ${(thrown && thrown.message) || String(thrown)}`;
      mark(`${name}: threw`, { error: pass.error });
    } finally {
      try { if (stream) stream.getTracks().forEach((track) => track.stop()); } catch { /* ignore */ }
    }
    return pass;
  }

  const plain = await onePass('recorder-plain', false);
  await sleep(200);
  const tuned = await onePass('recorder-tuned', true);

  return {
    ok: [plain, tuned].every((p) => p.reachedRecordingAtMs !== null && p.bytes > 0 && p.onstop),
    userAgent: navigator.userAgent,
    passes: [plain, tuned],
    timeline,
  };
}

/* ------------------------------------------------------------------ *
 * Chrome + CDP plumbing
 * ------------------------------------------------------------------ */

const freePort = () => new Promise((resolve, reject) => {
  const server = createServer();
  server.once('error', reject);
  server.listen(0, '127.0.0.1', () => {
    const { port } = server.address();
    server.close(() => resolve(port));
  });
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForVersion(port, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (res.ok) return await res.json();
    } catch (err) { lastError = err; }
    await sleep(150);
  }
  throw new Error(`Chrome devtools endpoint never answered on :${port} (${lastError ?? 'timeout'})`);
}

async function openTarget(port, url) {
  const res = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
  if (!res.ok) throw new Error(`could not open a page target: HTTP ${res.status}`);
  return res.json();
}

function cdp(wsUrl) {
  const socket = new WebSocket(wsUrl);
  const pending = new Map();
  let seq = 0;
  const ready = new Promise((resolve, reject) => {
    socket.onopen = () => resolve();
    socket.onerror = () => reject(new Error('CDP socket failed to open'));
  });
  socket.onmessage = (event) => {
    let message;
    try { message = JSON.parse(event.data); } catch { return; }
    if (!message.id || !pending.has(message.id)) return;
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(`${message.error.message} (${message.error.code})`));
    else resolve(message.result);
  };
  return {
    ready,
    send(method, params = {}) {
      const id = ++seq;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        socket.send(JSON.stringify({ id, method, params }));
      });
    },
    close() { try { socket.close(); } catch { /* ignore */ } },
  };
}

function killTree(child) {
  if (!child || child.killed) return;
  try {
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      child.kill('SIGKILL');
    }
  } catch { /* ignore */ }
}

/* ------------------------------------------------------------------ *
 * main
 * ------------------------------------------------------------------ */

async function main() {
  const dir = mkdtempSync(join(tmpdir(), 'amoji-recorder-real-'));
  const wav = join(dir, 'fake-mic.wav');
  makeWav(wav, Math.ceil(DURATION_MS / 1000) + 3);
  const profile = join(dir, 'chrome-profile');
  const port = await freePort();

  const args = [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--autoplay-policy=no-user-gesture-required',
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    `--use-file-for-fake-audio-capture=${wav}`,
    'about:blank',
  ];
  if (flag('headed')) args.splice(0, 1);

  const chrome = spawn(chromePath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  chrome.stderr.on('data', (chunk) => { stderr += String(chunk); });

  // `navigator.mediaDevices` only exists in a SECURE CONTEXT. `about:blank` is
  // not one, and `http://127.0.0.1` is (localhost is treated as secure), so the
  // page is served from a throwaway local server rather than a data: URL.
  const pagePort = await freePort();
  const pageServer = createHttpServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    res.end('<!doctype html><meta charset="utf-8"><title>amoji recorder probe</title><p>probe</p>');
  });
  await new Promise((resolve) => pageServer.listen(pagePort, '127.0.0.1', resolve));

  let client;
  try {
    await waitForVersion(port);
    const target = await openTarget(port, `http://127.0.0.1:${pagePort}/`);
    client = cdp(target.webSocketDebuggerUrl);
    await client.ready;
    await client.send('Runtime.enable');
    await client.send('Page.enable');

    // Wait for the document, so `navigator.mediaDevices` is really there.
    for (let i = 0; i < 100; i++) {
      const state = await client.send('Runtime.evaluate', {
        expression: 'document.readyState + ":" + (typeof navigator.mediaDevices)',
        returnByValue: true,
      });
      if (state.result?.value === 'complete:object') break;
      await sleep(50);
    }

    const expression = `(${pageCapture.toString()})(${DURATION_MS})`;    const result = await client.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (result.exceptionDetails) {
      throw new Error(
        result.exceptionDetails.exception?.description
        ?? result.exceptionDetails.text
        ?? 'the page script threw',
      );
    }
    return present(result.result.value);
  } finally {
    client?.close();
    try { pageServer.close(); } catch { /* ignore */ }
    killTree(chrome);
    if (!KEEP) {
      try { rmSync(dir, { recursive: true, force: true }); } catch { /* windows lock */ }
    } else {
      console.error(`[verify-recorder-real] kept ${dir}`);
    }
  }

  function present(report) {
    if (JSON_OUT) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(`[verify-recorder-real] chrome: ${chromePath}`);
      console.log(`[verify-recorder-real] UA: ${report.userAgent}`);
      console.log(`[verify-recorder-real] fake audio: ${wav}`);
      console.log('');
      for (const pass of report.passes) {
        console.log(`— ${pass.name}${pass.mime ? ` (${pass.mime})` : ' (no options object)'}`);
        console.log(`  start() state:         ${pass.stateAtStart}`);
        console.log(`  reached "recording":   ${pass.reachedRecordingAtMs === null ? 'NEVER' : `${pass.reachedRecordingAtMs} ms`}`);
        console.log(`  dataavailable events:  ${pass.dataEvents}`);
        console.log(`  blob:                  ${pass.bytes} bytes ${pass.blobType}`);
        console.log(`  onstop delivered:      ${pass.onstop ? 'yes' : 'NO'}`);
        if (pass.error) console.log(`  error:                 ${pass.error}`);
        console.log('');
      }
      console.log('  MediaRecorder.state timeline (recorder-plain):');
      const plainTimeline = report.timeline.filter((row) => row.label.startsWith('recorder-plain'));
      for (const row of plainTimeline) {
        const bits = [row.state ? `state=${row.state}` : '', row.track ? `track=${row.track}` : '',
          row.muted === undefined ? '' : `muted=${row.muted}`,
          row.readyState ? `readyState=${row.readyState}` : '',
          row.bytes ? `bytes=${row.bytes}` : '', row.error ? `error=${row.error}` : '']
          .filter(Boolean).join(' ');
        console.log(`  ${String(row.t).padStart(5)} ms  ${row.label.padEnd(34)} ${bits}`);
      }
      console.log('');
    }

    const failed = report.passes.filter((p) => p.reachedRecordingAtMs === null || p.bytes === 0 || !p.onstop);
    if (failed.length) {
      console.error(`[verify-recorder-real] FAIL — ${failed.map((p) => p.name).join(', ')} did not record.`);
      if (stderr.trim()) console.error(stderr.trim().split('\n').slice(-12).join('\n'));
      process.exitCode = 1;
      return report;
    }
    console.log('[verify-recorder-real] PASS — the real MediaRecorder reached "recording" and produced audio.');
    console.log('[verify-recorder-real] Not covered here: iOS WebKit and a real phone. See docs/PHONE_SMOKE.md.');
    return report;
  }
}

main().catch((err) => {
  console.error(`[verify-recorder-real] ${err?.stack ?? err}`);
  process.exitCode = 1;
});
