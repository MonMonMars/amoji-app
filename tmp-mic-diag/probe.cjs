/**
 * DIAGNOSIS ONLY — throwaway harness. Does not modify app code.
 *
 * Scenario "ios": spoof an iPhone UA so the app's capability detection chooses
 * the recorder family (lib/audio-capability.ts), then press the real gate mic
 * button and observe the app's MediaRecorder path with fake audio.
 * Scenario "desktop": no UA spoof (baseline: which family does PC Chrome use?).
 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const scenario = (process.argv.find((a) => a.startsWith('--scenario=')) || '--scenario=ios').split('=')[1];
const base = (process.argv.find((a) => a.startsWith('--base=')) || '--base=http://192.168.0.141:3100').split('=').slice(1).join('=');
const latency = Number((process.argv.find((a) => a.startsWith('--latency=')) || '--latency=0').split('=')[1]);
const quick = process.argv.includes('--quick');
const tag = (process.argv.find((a) => a.startsWith('--tag=')) || '--tag=run').split('=')[1];
const WAV = path.join(__dirname, 'fake-mic.wav');
const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

const INIT = () => {
  const D = (window.__micDiag = {
    logs: [],
    gum: [],
    recorders: [],
    fetches: [],
    clock: performance.now(),
  });
  const now = () => Math.round(performance.now() - D.clock);

  // time every /stt round-trip (the app's own upload)
  if (typeof window.fetch === 'function') {
    const origFetch = window.fetch.bind(window);
    window.fetch = async function (input, init) {
      const url = typeof input === 'string' ? input : input && input.url;
      if (typeof url === 'string' && url.includes('/stt')) {
        const t0 = now();
        try {
          const res = await origFetch(input, init);
          let body = '';
          try {
            body = (await res.clone().text()).slice(0, 300);
          } catch {}
          D.fetches.push({ t0, t1: now(), ms: now() - t0, status: res.status, url, body });
          return res;
        } catch (e) {
          D.fetches.push({ t0, t1: now(), ms: now() - t0, error: String(e), url });
          throw e;
        }
      }
      return origFetch(input, init);
    };
  }

  const md = navigator.mediaDevices;
  if (md && typeof md.getUserMedia === 'function') {
    const orig = md.getUserMedia.bind(md);
    md.getUserMedia = async (constraints) => {
      const t0 = now();
      const entry = { t: t0, constraints: constraints ? JSON.parse(JSON.stringify(constraints)) : null };
      D.gum.push(entry);
      try {
        const stream = await orig(constraints);
        const track = stream.getAudioTracks()[0];
        entry.ok = true;
        entry.ms = now() - t0;
        entry.track = track
          ? {
              label: track.label,
              readyState: track.readyState,
              muted: track.muted,
              enabled: track.enabled,
              settings: typeof track.getSettings === 'function' ? track.getSettings() : null,
            }
          : null;
        // Watch what the track does 400 ms later (iOS ghost-stream shape).
        if (track) {
          setTimeout(() => {
            entry.trackAt400 = { readyState: track.readyState, muted: track.muted };
          }, 400);
        }
        return stream;
      } catch (e) {
        entry.ok = false;
        entry.ms = now() - t0;
        entry.name = e && e.name;
        entry.message = e && e.message;
        throw e;
      }
    };
  }

  const Orig = window.MediaRecorder;
  if (typeof Orig === 'function') {
    class DiagMediaRecorder extends Orig {
      constructor(stream, options) {
        super(stream, options);
        const rec = this;
        const track = stream && stream.getAudioTracks ? stream.getAudioTracks()[0] : null;
        const entry = {
          t: now(),
          options: options ? { ...options } : null,
          ctorMime: rec.mimeType,
          track: track
            ? { label: track.label, readyState: track.readyState, muted: track.muted }
            : null,
          events: [],
          blobs: [],
          samples: [],
          startArg: undefined,
          stopArg: undefined,
        };
        D.recorders.push(entry);
        const t0 = performance.now();
        const iv = setInterval(() => {
          const dt = Math.round(performance.now() - t0);
          entry.samples.push({ dt, state: rec.state, muted: track ? track.muted : null });
          if (dt > 3400) clearInterval(iv);
        }, 50);
        rec.addEventListener('start', () => entry.events.push({ dt: Math.round(performance.now() - t0), type: 'start' }));
        rec.addEventListener('stop', () => entry.events.push({ dt: Math.round(performance.now() - t0), type: 'stop' }));
        rec.addEventListener('dataavailable', (e) =>
          entry.blobs.push({
            dt: Math.round(performance.now() - t0),
            size: e.data ? e.data.size : -1,
            type: e.data ? e.data.type : '',
          }),
        );
        rec.addEventListener('error', (e) =>
          entry.events.push({
            dt: Math.round(performance.now() - t0),
            type: 'error',
            name: e.error && e.error.name,
            message: e.error && e.error.message,
          }),
        );
        const origStart = rec.start.bind(rec);
        rec.start = function (timeslice) {
          entry.startArg = timeslice === undefined ? null : timeslice;
          entry.events.push({ dt: Math.round(performance.now() - t0), type: 'start-call', arg: entry.startArg, state: rec.state });
          return origStart(timeslice);
        };
        const origStop = rec.stop.bind(rec);
        rec.stop = function () {
          entry.events.push({ dt: Math.round(performance.now() - t0), type: 'stop-call', state: rec.state });
          return origStop();
        };
      }
    }
    window.MediaRecorder = DiagMediaRecorder;
  }
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const DIRECT_PROBE = async (timeslice) => {
  const ctx = new AudioContext();
  const osc = ctx.createOscillator();
  const dest = ctx.createMediaStreamDestination();
  osc.frequency.value = 440;
  osc.connect(dest);
  osc.start();
  if (ctx.state === 'suspended') await ctx.resume();
  const stream = dest.stream;
  const track = stream.getAudioTracks()[0];
  const rec = new MediaRecorder(stream);
  const samples = [];
  const events = [];
  const blobs = [];
  const t0 = performance.now();
  rec.addEventListener('start', () => events.push({ dt: Math.round(performance.now() - t0), type: 'start' }));
  rec.addEventListener('stop', () => events.push({ dt: Math.round(performance.now() - t0), type: 'stop' }));
  rec.addEventListener('error', (e) =>
    events.push({ dt: Math.round(performance.now() - t0), type: 'error', name: e.error && e.error.name }),
  );
  rec.addEventListener('dataavailable', (e) =>
    blobs.push({ dt: Math.round(performance.now() - t0), size: e.data.size, type: e.data.type }),
  );
  let startErr = null;
  try {
    if (timeslice === null) rec.start();
    else rec.start(timeslice);
  } catch (e) {
    startErr = { name: e.name, message: e.message };
  }
  const iv = setInterval(() => {
    samples.push({ dt: Math.round(performance.now() - t0), state: rec.state, track: track.readyState, muted: track.muted });
  }, 50);
  await new Promise((r) => setTimeout(r, 1500));
  let stopErr = null;
  try {
    rec.stop();
  } catch (e) {
    stopErr = { name: e.name, message: e.message };
  }
  await new Promise((r) => setTimeout(r, 900));
  clearInterval(iv);
  const last = blobs.length ? rec.mimeType : '';
  // keep the final blob for a POST test
  const finalBlob = window.__lastProbeBlob;
  try {
    osc.stop();
    ctx.close();
  } catch {}
  return {
    timeslice,
    mimeType: rec.mimeType,
    startErr,
    stopErr,
    contextStateBefore: ctx.state,
    track: { readyState: track.readyState, muted: track.muted, label: track.label },
    samples,
    events,
    blobs,
    finalBlobInfo: finalBlob ? { size: finalBlob.size, type: finalBlob.type } : null,
    last,
  };
};

function pickBlobForPost() {
  // capture the newest blob from any recorder we wrapped
  const recs = window.__micDiag.recorders;
  return null;
}

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--use-file-for-fake-audio-capture=' + WAV,
      '--autoplay-policy=no-user-gesture-required',
      '--no-sandbox',
    ],
  });

  const context = await browser.newContext({
    userAgent: scenario === 'ios' ? IPHONE_UA : undefined,
    hasTouch: scenario === 'ios',
    viewport: scenario === 'ios' ? { width: 390, height: 844 } : { width: 1280, height: 900 },
    permissions: ['microphone', 'geolocation'],
  });

  const consoleLines = [];
  const pageErrors = [];
  const sttRequests = [];
  const sttResponses = [];

  const page = await context.newPage();
  page.on('console', (m) => consoleLines.push(`[console.${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => pageErrors.push(String(e && e.stack ? e.stack : e)));
  page.on('request', async (req) => {
    if (req.url().includes('/stt')) {
      let size = null;
      try {
        const buf = req.postDataBuffer();
        size = buf ? buf.length : null;
      } catch {}
      sttRequests.push({
        url: req.url(),
        method: req.method(),
        headers: req.headers(),
        bodySize: size,
      });
    }
  });
  page.on('response', async (res) => {
    if (res.url().includes('/stt')) {
      let body = null;
      try {
        body = await res.text();
      } catch {}
      sttResponses.push({ url: res.url(), status: res.status(), body: (body || '').slice(0, 500) });
    }
  });

  await context.addInitScript(INIT);

  const result = { scenario, base, latency, url: base + '/gate/audio', consoleLines, pageErrors };
  await page.goto(result.url, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForSelector('[data-testid="pre-chat-audio-gate"]', { timeout: 180000 });
  // The SSR HTML cannot know the device (no window), so it renders the
  // "unsupported" branch. The mic button only exists after the client render;
  // waiting for it proves hydration finished before we read or click anything.
  await page.waitForSelector('[data-testid="pre-chat-mic-allow"]', { timeout: 60000 }).catch(() => {});
  await sleep(800);

  result.baseline = await page.evaluate(() => ({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    hasSpeechRecognition: !!(window.SpeechRecognition || window.webkitSpeechRecognition),
    hasMediaRecorder: typeof window.MediaRecorder === 'function',
    hasWrappedMediaRecorder: !!(window.MediaRecorder && window.MediaRecorder.name === 'DiagMediaRecorder'),
    hasGetUserMedia: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    audioSession: navigator.audioSession ? { type: navigator.audioSession.type } : 'unsupported',
    mimeSupport: window.MediaRecorder
      ? ['audio/mp4', 'audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].reduce(
          (acc, m) => ((acc[m] = window.MediaRecorder.isTypeSupported(m)), acc),
          {},
        )
      : null,
  }));

  result.micButtonVisible = await page.locator('[data-testid="pre-chat-mic-allow"]').count();
  result.micButtonText = result.micButtonVisible
    ? await page.locator('[data-testid="pre-chat-mic-allow"]').innerText().catch(() => null)
    : null;

  // ---- press the real mic button -------------------------------------------
  if (result.micButtonVisible) {
    if (latency > 0) {
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency,
        downloadThroughput: (10 * 1024 * 1024) / 8,
        uploadThroughput: (10 * 1024 * 1024) / 8,
        connectionType: 'cellular3g',
      });
      console.log('network latency emulation:', latency, 'ms');
    }
    result.clickAtPageClock = await page.evaluate(() => Math.round(performance.now()));
    await page.locator('[data-testid="pre-chat-mic-allow"]').click({ timeout: 30000 });
    await page
      .waitForFunction(() => !!document.querySelector('[data-testid="pre-chat-mic-detail"]'), { polling: 50, timeout: quick ? 9000 : 25000 })
      .catch(() => {});
    result.detailShownAtPageClock = await page.evaluate(() => Math.round(performance.now()));
    // wait for the self-test verdict to leave "checking"
    await page
      .waitForFunction(
        () => {
          const el = document.querySelector('[data-testid="pre-chat-speech-result"]');
          if (!el) return false;
          const s = el.getAttribute('data-state');
          return s !== 'checking' && s !== null;
        },
        { timeout: 30000 },
      )
      .catch(() => {});
    await sleep(1500);
  }

  result.ui = await page.evaluate(() => {
    const g = (id, attr) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      return {
        text: (el.textContent || '').trim(),
        attrs: Object.fromEntries((attr || []).map((a) => [a, el.getAttribute(a)])),
      };
    };
    return {
      micResult: g('pre-chat-mic-result', ['data-outcome', 'data-issue']),
      speechResult: g('pre-chat-speech-result', ['data-state', 'data-reason']),
      micDetail: g('pre-chat-mic-detail', ['data-mic-detail']),
      micHint: g('pre-chat-mic-hint'),
      storedStrategy: window.localStorage.getItem('amoji.micStrategy.v1'),
    };
  });

  result.instrumentation = await page.evaluate(() => JSON.parse(JSON.stringify(window.__micDiag)));
  result.sttRequests = sttRequests;
  result.sttResponses = sttResponses;

  // ---- direct MediaRecorder probe, independent of the app ------------------
  if (!quick) {
    result.directBare = await page.evaluate(DIRECT_PROBE, null).catch((e) => ({ error: String(e) }));
    result.directTimeslice = await page.evaluate(DIRECT_PROBE, 1000).catch((e) => ({ error: String(e) }));

    // POST a direct-probe blob (recorded fresh) to the worker from the page.
    result.directPost = await page
      .evaluate(async () => {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const dest = ctx.createMediaStreamDestination();
      osc.connect(dest);
      osc.start();
      if (ctx.state === 'suspended') await ctx.resume();
      const rec = new MediaRecorder(dest.stream);
      const chunks = [];
      rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
      const stopped = new Promise((r) => (rec.onstop = r));
      rec.start(1000);
      await new Promise((r) => setTimeout(r, 1500));
      rec.stop();
      await stopped;
      const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
      osc.stop();
      ctx.close();
      const info = { size: blob.size, type: blob.type, chunks: chunks.length };
      try {
        const res = await fetch('https://amoji-voice.monmonmars.workers.dev/stt?lang=yue', {
          method: 'POST',
          headers: { 'Content-Type': blob.type },
          body: blob,
        });
        const body = await res.text();
        return { info, status: res.status, body: body.slice(0, 400) };
      } catch (e) {
        return { info, error: String(e) };
      }
    })
    .catch((e) => ({ error: String(e) }));
  }

  const outFile = path.join(__dirname, `result-${scenario}${tag ? '-' + tag : ''}.json`);
  fs.writeFileSync(outFile, JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ scenario, latency, baseline: result.baseline, ui: result.ui, micButtonVisible: result.micButtonVisible }, null, 2));
  console.log('wrote', outFile);
  await browser.close();
})().catch((e) => {
  console.error('HARNESS FAILED', e);
  process.exit(1);
});
